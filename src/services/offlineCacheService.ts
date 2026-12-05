import { PhotoItem } from '../types/photo';
import { PublishingSettings } from './settingsService';
import { ContactConfig } from './contactService';

export const IMAGE_CACHE_NAME = 'almekawy-gallery-images-v1';
const DB_NAME = 'almekawy-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const MAX_CACHED_IMAGES = 150;
const MAX_IMAGE_CACHE_BYTES = 120 * 1024 * 1024; // 120 MB safe ceiling

export interface CachedImageMeta {
  url: string;
  sizeBytes: number;
  cachedAt: string;
  lastAccessedAt: number;
}

export type SWState = 'activated' | 'installing' | 'waiting' | 'unregistered' | 'unsupported';

export interface OfflineDiagnostics {
  swSupported: boolean;
  swState: SWState;
  offlineReady: boolean;
  cachedImagesCount: number;
  trackedImagesBytes: number;
  estimatedUsedBytes: number | null;
  estimatedQuotaBytes: number | null;
  lastSyncAt: string | null;
  cachedPhotosMetadataCount: number;
}

const CACHE_EVENT = 'almekawy-cache-updated';
const SW_STATUS_KEY = 'almekawy_sw_offline_ready';

// In-flight deduplication so identical URLs aren't fetched simultaneously twice
const inFlightImageFetches = new Map<string, Promise<boolean>>();

function emitCacheUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CACHE_EVENT));
  }
}

export function subscribeToCacheChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CACHE_EVENT, callback);
  return () => window.removeEventListener(CACHE_EVENT, callback);
}

export function markSWOfflineReady(ready: boolean) {
  try {
    localStorage.setItem(SW_STATUS_KEY, ready ? '1' : '0');
    emitCacheUpdated();
  } catch {
    // Ignore storage errors
  }
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDB();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    try {
      const raw = localStorage.getItem(`idb_fallback_${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    try {
      localStorage.setItem(`idb_fallback_${key}`, JSON.stringify(value));
    } catch {
      // Ignore quota errors on fallback
    }
  }
}

// --- Structured App & Gallery Snapshot Storage ---

export async function saveOfflinePhotosSnapshot(photos: PhotoItem[]): Promise<void> {
  await idbSet('photos_snapshot', photos);
  await idbSet('last_sync_at', new Date().toISOString());
  emitCacheUpdated();
}

export async function getOfflinePhotosSnapshot(): Promise<PhotoItem[]> {
  return (await idbGet<PhotoItem[]>('photos_snapshot')) || [];
}

export async function saveOfflinePublishingSettings(settings: PublishingSettings): Promise<void> {
  await idbSet('publishing_settings', settings);
}

export async function getOfflinePublishingSettings(): Promise<PublishingSettings | null> {
  return await idbGet<PublishingSettings>('publishing_settings');
}

export async function saveOfflineContactConfig(config: ContactConfig): Promise<void> {
  await idbSet('contact_config', config);
}

export async function getOfflineContactConfig(): Promise<ContactConfig | null> {
  return await idbGet<ContactConfig>('contact_config');
}

export async function getLastSyncAt(): Promise<string | null> {
  return await idbGet<string>('last_sync_at');
}

export async function updateLastSyncTimestamp(): Promise<void> {
  await idbSet('last_sync_at', new Date().toISOString());
  emitCacheUpdated();
}

// --- Smart Cache Storage Manager for Gallery Images ---

export async function getCachedImageUrlsSet(): Promise<Set<string>> {
  const urls = new Set<string>();
  if (typeof caches === 'undefined') return urls;

  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const requests = await cache.keys();
    for (const req of requests) {
      urls.add(req.url);
    }
  } catch {
    // Cache Storage unavailable
  }

  return urls;
}

async function enforceImageCacheLimits(
  cache: Cache,
  metaMap: Record<string, CachedImageMeta>
): Promise<Record<string, CachedImageMeta>> {
  const entries = Object.values(metaMap).sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);
  let totalBytes = entries.reduce((sum, item) => sum + (item.sizeBytes || 0), 0);

  // Also check browser quota to stay safely under 70%
  let dynamicCapBytes = MAX_IMAGE_CACHE_BYTES;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (est.quota) {
        dynamicCapBytes = Math.min(MAX_IMAGE_CACHE_BYTES, Math.floor(est.quota * 0.7));
      }
    } catch {
      // Fallback to static cap
    }
  }

  while (
    (entries.length > MAX_CACHED_IMAGES || totalBytes > dynamicCapBytes) &&
    entries.length > 1
  ) {
    const oldest = entries.shift();
    if (!oldest) break;
    await cache.delete(oldest.url).catch(() => {});
    delete metaMap[oldest.url];
    totalBytes -= oldest.sizeBytes || 0;
  }

  return metaMap;
}

/**
 * Caches a viewed gallery image in Cache Storage at full original quality.
 * - Never downloads the same image again if already cached.
 * - Never degrades image quality.
 * - Safely enforces max entry & byte limits using LRU eviction.
 */
export async function cacheViewedImage(url: string): Promise<boolean> {
  if (!url || typeof caches === 'undefined') return false;

  const existingPromise = inFlightImageFetches.get(url);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const cache = await caches.open(IMAGE_CACHE_NAME);
      const cachedMatch = await cache.match(url);

      if (cachedMatch) {
        // Already cached — update access time only, do not re-download
        const metaMap = (await idbGet<Record<string, CachedImageMeta>>('image_meta')) || {};
        if (!metaMap[url]) {
          const blob = await cachedMatch.clone().blob().catch(() => null);
          metaMap[url] = {
            url,
            sizeBytes: blob?.size || 0,
            cachedAt: new Date().toISOString(),
            lastAccessedAt: Date.now(),
          };
        } else {
          metaMap[url].lastAccessedAt = Date.now();
        }
        await idbSet('image_meta', metaMap);
        return true;
      }

      // If offline and not in cache, do NOT mark as available offline
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return false;
      }

      // Fetch full-resolution original image cleanly
      const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!response.ok) return false;

      const clonedForSize = response.clone();
      const blob = await clonedForSize.blob();
      const sizeBytes = blob.size || 0;

      await cache.put(url, response);

      let metaMap = (await idbGet<Record<string, CachedImageMeta>>('image_meta')) || {};
      metaMap[url] = {
        url,
        sizeBytes,
        cachedAt: new Date().toISOString(),
        lastAccessedAt: Date.now(),
      };
      metaMap = await enforceImageCacheLimits(cache, metaMap);
      await idbSet('image_meta', metaMap);
      emitCacheUpdated();
      return true;
    } catch {
      return false;
    } finally {
      inFlightImageFetches.delete(url);
    }
  })();

  inFlightImageFetches.set(url, task);
  return task;
}

// --- Diagnostics & Cache Clearing for Developer Dashboard ---

export async function getOfflineDiagnostics(): Promise<OfflineDiagnostics> {
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  let swState: SWState = swSupported ? 'unregistered' : 'unsupported';

  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        if (reg.active) swState = 'activated';
        else if (reg.waiting) swState = 'waiting';
        else if (reg.installing) swState = 'installing';
      }
    } catch {
      swState = 'unregistered';
    }
  }

  let cachedImagesCount = 0;
  let trackedImagesBytes = 0;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(IMAGE_CACHE_NAME);
      const keys = await cache.keys();
      cachedImagesCount = keys.length;

      const metaMap = (await idbGet<Record<string, CachedImageMeta>>('image_meta')) || {};
      for (const req of keys) {
        const meta = metaMap[req.url];
        if (meta?.sizeBytes) {
          trackedImagesBytes += meta.sizeBytes;
        }
      }
    } catch {
      // Ignore
    }
  }

  let estimatedUsedBytes: number | null = null;
  let estimatedQuotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      estimatedUsedBytes = est.usage ?? null;
      estimatedQuotaBytes = est.quota ?? null;
    } catch {
      // Ignore
    }
  }

  const lastSyncAt = await getLastSyncAt();
  const photosSnapshot = await getOfflinePhotosSnapshot();
  const swReadyFlag = typeof localStorage !== 'undefined' && localStorage.getItem(SW_STATUS_KEY) === '1';
  const offlineReady =
    swState === 'activated' || swReadyFlag || (photosSnapshot.length > 0 && cachedImagesCount > 0);

  return {
    swSupported,
    swState,
    offlineReady,
    cachedImagesCount,
    trackedImagesBytes,
    estimatedUsedBytes,
    estimatedQuotaBytes,
    lastSyncAt,
    cachedPhotosMetadataCount: photosSnapshot.length,
  };
}

/**
 * Clears local browser Cache Storage (gallery images & runtime caches) and local offline metadata.
 * Never modifies or deletes original photos or data from Firebase Firestore or Cloudinary.
 */
export async function clearLocalCachesOnly(): Promise<void> {
  if (typeof caches !== 'undefined') {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames.map((name) => {
        // Keep precache shell if desired or clear image/runtime caches; clearing image + runtime caches keeps app working while resetting cached photos cleanly
        if (name === IMAGE_CACHE_NAME || name.startsWith('almekawy-')) {
          return caches.delete(name);
        }
        return Promise.resolve(false);
      })
    );
  }

  await idbSet('image_meta', {});
  await idbSet('photos_snapshot', []);
  emitCacheUpdated();
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
