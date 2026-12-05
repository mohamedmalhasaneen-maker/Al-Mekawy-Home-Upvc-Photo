import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { ensureAuthenticatedAdmin, AuthGuardError, getIsAdmin } from './adminAuth';
import { PhotoItem, PhotoCategory, ProductColor } from '../types/photo';

export const CLOUDINARY_CLOUD_NAME = 'obvb7rtp';
export const CLOUDINARY_UPLOAD_PRESET = 'Al-Mekawy Home';
export const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export const MAX_PHOTO_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
]);
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|avif|heic|heif)$/i;
const PENDING_RETRY_STORAGE_KEY = 'almekawy_pending_firestore_photos';

export interface UploadPhotoParams {
  file: File;
  category: PhotoCategory;
  color?: ProductColor;
  title: string;
  onProgress?: (percent: number, stepText?: string) => void;
}

export interface PendingFirestorePhoto {
  photo: PhotoItem;
  failedAt: string;
  errorReason: string;
  errorCode: string;
}

export type PhotoUploadStage = 'validation' | 'auth' | 'cloudinary' | 'firestore';

export class PhotoUploadError extends Error {
  public readonly stage: PhotoUploadStage;
  public readonly userMessage: string;
  public readonly cloudinaryMessage?: string;
  public readonly pendingPhoto?: PhotoItem;

  constructor(
    stage: PhotoUploadStage,
    userMessage: string,
    options?: {
      rawMessage?: string;
      cloudinaryMessage?: string;
      pendingPhoto?: PhotoItem;
    }
  ) {
    super(options?.rawMessage || userMessage);
    this.name = 'PhotoUploadError';
    this.stage = stage;
    this.userMessage = userMessage;
    this.cloudinaryMessage = options?.cloudinaryMessage;
    this.pendingPhoto = options?.pendingPhoto;
  }
}

export function validatePhotoFile(file: File): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'الملف غير صالح.' };
  }

  const mimeOk = file.type ? ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase()) : false;
  const extOk = ALLOWED_IMAGE_EXTENSIONS.test(file.name || '');

  if (!mimeOk && !extOk) {
    return {
      valid: false,
      error: `صيغة الملف "${file.name}" غير مدعومة. الصيغ المسموحة: JPG, PNG, WEBP, AVIF, HEIC.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `الملف "${file.name}" فارغ أو تالف.`,
    };
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `حجم الصورة "${file.name}" (${sizeMb} MB) يتجاوز الحد الأقصى المسموح به (15 MB).`,
    };
  }

  return { valid: true };
}

export function mapFirestoreErrorToArabic(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  const code = (error as any)?.code || '';

  if (error instanceof AuthGuardError) {
    return error.userMessage;
  }
  if (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  ) {
    if (!getIsAdmin()) {
      return 'يرجى تسجيل الدخول برمز الدخول الصحيح ثم إعادة المحاولة.';
    }
    return 'تم رفض العملية من قواعد Firestore. تحقق من صحة البيانات وحاول مجدداً.';
  }
  if (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('network')
  ) {
    return 'تعذر الوصول إلى قاعدة بيانات Firestore حالياً. تحقق من اتصال الإنترنت وحاول مجدداً.';
  }
  return 'حدث خطأ أثناء حفظ البيانات في قاعدة بيانات Firestore. يمكنك إعادة المحاولة.';
}

export function getPendingFirestorePhotos(): PendingFirestorePhoto[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_RETRY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingFirestorePhotos(items: PendingFirestorePhoto[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(PENDING_RETRY_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_RETRY_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function savePendingFirestorePhoto(entry: PendingFirestorePhoto): void {
  const existing = getPendingFirestorePhotos().filter((item) => item.photo.id !== entry.photo.id);
  writePendingFirestorePhotos([entry, ...existing]);
}

export function removePendingFirestorePhoto(photoId: string): void {
  const next = getPendingFirestorePhotos().filter((item) => item.photo.id !== photoId);
  writePendingFirestorePhotos(next);
}

function buildSeoUploadFilename(file: File, category: PhotoCategory): string {
  const extMatch = file.name.match(/\.(jpe?g|png|webp|avif|heic|heif)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  const rawBase = file.name.replace(/\.[^/.]+$/, '').toLowerCase();
  const slug = rawBase
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const meaningfulSlug = slug && !/^\d+$/.test(slug) ? slug : `${Date.now()}`;
  return `al-mekawy-home-upvc-${category}-${meaningfulSlug}.${ext}`;
}

/**
 * Uploads a validated image directly to Cloudinary using the verified unsigned upload preset.
 */
async function uploadToCloudinary(
  file: File,
  category: PhotoCategory,
  onProgress?: (percent: number, stepText?: string) => void
): Promise<{ secure_url: string; public_id: string }> {
  if (onProgress) onProgress(30, 'جاري رفع الصورة إلى سحابة Cloudinary...');

  const formData = new FormData();
  formData.append('file', file, buildSeoUploadFilename(file, category));
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(CLOUDINARY_UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data || !data.secure_url) {
    const cloudinaryMsg = data?.error?.message;
    const errorMsg = cloudinaryMsg
      ? `Cloudinary: ${cloudinaryMsg}`
      : `HTTP ${response.status}: ${response.statusText || 'Upload Failed'}`;

    const err = new Error(errorMsg);
    (err as any).cloudinaryData = data;
    (err as any).status = response.status;
    (err as any).cloudinaryMessage = cloudinaryMsg;
    throw err;
  }

  return {
    secure_url: data.secure_url as string,
    public_id: data.public_id as string,
  };
}

/**
 * Full safe upload lifecycle:
 * 1. Validate file locally (MIME type & max 15 MB size)
 * 2. Verify authenticated & authorized Firebase Admin session BEFORE Cloudinary upload
 * 3. Upload image to Cloudinary (if fails -> stop, do NOT touch Firestore)
 * 4. Re-verify Firebase Auth session & write metadata to Firestore
 * 5. If Firestore fails -> preserve uploaded Cloudinary metadata in retry queue
 */
export async function uploadProductPhoto({
  file,
  category,
  color = 'white',
  title,
  onProgress,
}: UploadPhotoParams): Promise<PhotoItem> {
  // 1. Validate file locally
  const validation = validatePhotoFile(file);
  if (!validation.valid) {
    throw new PhotoUploadError('validation', validation.error || 'ملف الصورة غير صالح.');
  }

  // 2. Check authenticated admin BEFORE uploading to Cloudinary
  if (onProgress) onProgress(10, 'جاري التحقق من جلسة المطور...');
  let adminUser;
  try {
    adminUser = await ensureAuthenticatedAdmin();
  } catch (authErr: any) {
    throw new PhotoUploadError(
      'auth',
      authErr instanceof AuthGuardError
        ? authErr.userMessage
        : 'يجب تسجيل الدخول بحساب المطور المصرح له قبل رفع الصور.',
      { rawMessage: authErr?.message }
    );
  }

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const docId = `photo_${timestamp}_${randomSuffix}`;

  // 3. Direct upload to Cloudinary
  if (onProgress) onProgress(25, 'جاري الاتصال بسحابة Cloudinary...');

  let cloudinaryResult: { secure_url: string; public_id: string };
  try {
    cloudinaryResult = await uploadToCloudinary(file, category, onProgress);
  } catch (uploadError: any) {
    console.error('Cloudinary Error during upload:', uploadError);
    const exactMessage =
      uploadError?.cloudinaryMessage || uploadError?.message || 'تعذر الاتصال بسحابة Cloudinary.';
    throw new PhotoUploadError(
      'cloudinary',
      `فشل رفع الصورة إلى Cloudinary (لم يتم حفظ أي سجل ناقص): ${exactMessage}`,
      {
        rawMessage: exactMessage,
        cloudinaryMessage: exactMessage,
      }
    );
  }

  if (onProgress) onProgress(75, 'تم الرفع إلى Cloudinary. جاري التحقق والحفظ في Firestore...');

  const safeTitle = (title.trim() || getDefaultTitle(category)).slice(0, 500);
  const nowIso = new Date().toISOString();

  const photoItem: PhotoItem = {
    id: docId,
    imageUrl: cloudinaryResult.secure_url,
    storagePath: cloudinaryResult.public_id,
    category,
    color,
    title: safeTitle,
    order: timestamp,
    published: true,
    uploadedBy: adminUser.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // 4. Re-verify auth right before writing to Firestore
  try {
    const freshUser = await ensureAuthenticatedAdmin();
    photoItem.uploadedBy = freshUser.uid;
  } catch (reAuthErr: any) {
    const userMessage =
      reAuthErr instanceof AuthGuardError
        ? `${reAuthErr.userMessage} تم الاحتفاظ برابط الصورة المرفوعة لإعادة الحفظ بعد تسجيل الدخول.`
        : 'انتهت جلسة المصادقة قبل حفظ الصورة في Firestore. أعد تسجيل الدخول ثم أعد المحاولة.';
    savePendingFirestorePhoto({
      photo: photoItem,
      failedAt: new Date().toISOString(),
      errorReason: userMessage,
      errorCode: reAuthErr?.code || 'session_expired',
    });
    throw new PhotoUploadError('auth', userMessage, {
      rawMessage: reAuthErr?.message,
      pendingPhoto: photoItem,
    });
  }

  // 5. Save document to Firebase Firestore
  try {
    await setDoc(doc(db, 'photos', docId), photoItem);
    removePendingFirestorePhoto(docId);
    if (onProgress) onProgress(100, 'تم رفع وحفظ الصورة بنجاح ✓');
    return photoItem;
  } catch (firestoreError: any) {
    console.error('Firestore save failed:', firestoreError);
    const arabicReason = mapFirestoreErrorToArabic(firestoreError);
    savePendingFirestorePhoto({
      photo: photoItem,
      failedAt: new Date().toISOString(),
      errorReason: arabicReason,
      errorCode: firestoreError?.code || 'firestore_write_failed',
    });

    try {
      handleFirestoreError(firestoreError, OperationType.CREATE, `photos/${docId}`);
    } catch (structuredErr: any) {
      throw new PhotoUploadError(
        'firestore',
        `تم رفع الصورة سحابياً، لكن فشل حفظها في Firestore: ${arabicReason}`,
        {
          rawMessage: structuredErr?.message,
          pendingPhoto: photoItem,
        }
      );
    }
  }
}

/**
 * Retries saving an already-uploaded Cloudinary photo metadata object into Firestore
 * without re-uploading the file to Cloudinary.
 */
export async function retryPendingFirestorePhoto(photo: PhotoItem): Promise<PhotoItem> {
  const adminUser = await ensureAuthenticatedAdmin();
  const nowIso = new Date().toISOString();
  const normalizedPhoto: PhotoItem = {
    ...photo,
    title: (photo.title || getDefaultTitle(photo.category)).slice(0, 500),
    published: photo.published ?? true,
    uploadedBy: adminUser.uid,
    createdAt: photo.createdAt || nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'photos', normalizedPhoto.id), normalizedPhoto);
    removePendingFirestorePhoto(normalizedPhoto.id);
    return normalizedPhoto;
  } catch (firestoreError: any) {
    const arabicReason = mapFirestoreErrorToArabic(firestoreError);
    savePendingFirestorePhoto({
      photo: normalizedPhoto,
      failedAt: new Date().toISOString(),
      errorReason: arabicReason,
      errorCode: firestoreError?.code || 'firestore_retry_failed',
    });

    try {
      handleFirestoreError(firestoreError, OperationType.CREATE, `photos/${normalizedPhoto.id}`);
    } catch (structuredErr: any) {
      throw new PhotoUploadError('firestore', arabicReason, {
        rawMessage: structuredErr?.message,
        pendingPhoto: normalizedPhoto,
      });
    }
  }
}

function getDefaultTitle(category: PhotoCategory): string {
  switch (category) {
    case 'windows':
      return 'شباك UPVC عازل عالي الجودة';
    case 'doors':
      return 'باب UPVC مودرن متميز';
    case 'balconies':
      return 'تقفيل بلكونة UPVC عصرية';
    default:
      return 'منتج UPVC متميز';
  }
}

/**
 * Deletes photo permanently from Firestore (requires verified admin auth)
 */
export async function deleteProductPhoto(photo: PhotoItem): Promise<void> {
  await ensureAuthenticatedAdmin();
  try {
    await deleteDoc(doc(db, 'photos', photo.id));
  } catch (error) {
    console.error('Firestore delete failed:', error);
    handleFirestoreError(error, OperationType.DELETE, `photos/${photo.id}`);
  }
}

/**
 * Updates metadata (title, category, color, order, published) in Firestore
 */
export async function updatePhotoMetadata(
  photoId: string,
  data: Partial<Pick<PhotoItem, 'title' | 'category' | 'color' | 'order' | 'published'>>
): Promise<void> {
  await ensureAuthenticatedAdmin();
  const payload: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (data.title !== undefined) payload.title = data.title.slice(0, 500);
  if (data.category !== undefined) payload.category = data.category;
  if (data.color !== undefined) payload.color = data.color;
  if (data.order !== undefined) payload.order = data.order;
  if (data.published !== undefined) payload.published = Boolean(data.published);

  try {
    await updateDoc(doc(db, 'photos', photoId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `photos/${photoId}`);
  }
}

/**
 * Atomically updates `published` status on multiple photo documents.
 */
export async function setPhotosPublicationBatch(
  photoIds: string[],
  published: boolean
): Promise<void> {
  if (photoIds.length === 0) return;
  await ensureAuthenticatedAdmin();
  const nowIso = new Date().toISOString();

  try {
    for (let i = 0; i < photoIds.length; i += 400) {
      const chunk = photoIds.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.update(doc(db, 'photos', id), {
          published,
          updatedAt: nowIso,
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'photos');
  }
}

/**
 * Ensures any legacy photos missing the `published` field are explicitly tagged
 * so Firestore rules and visitor queries return them consistently.
 */
export async function backfillLegacyPhotosPublished(
  photos: PhotoItem[],
  unpublishedIds: string[]
): Promise<number> {
  const legacyPhotos = photos.filter((p) => p.published === undefined);
  if (legacyPhotos.length === 0) return 0;

  await ensureAuthenticatedAdmin();
  const unpublishedSet = new Set(unpublishedIds);
  const nowIso = new Date().toISOString();

  try {
    for (let i = 0; i < legacyPhotos.length; i += 400) {
      const chunk = legacyPhotos.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const p of chunk) {
        batch.update(doc(db, 'photos', p.id), {
          published: !unpublishedSet.has(p.id),
          updatedAt: nowIso,
        });
      }
      await batch.commit();
    }
    return legacyPhotos.length;
  } catch (error) {
    console.warn('Legacy photos publication backfill notice:', error);
    return 0;
  }
}

/**
 * Subscribes in real-time to photos from Firestore.
 * - Authorized developer sessions receive all photos (published & unpublished).
 * - Visitors receive only published photos (`published !== false`).
 */
export function subscribeToPhotos(
  onUpdate: (photos: PhotoItem[]) => void,
  onError?: (error: Error) => void,
  options?: { isAdmin?: boolean }
): Unsubscribe {
  const isAdminQuery = Boolean(options?.isAdmin);
  const photosQuery = query(collection(db, 'photos'), orderBy('order', 'desc'), limit(200));

  return onSnapshot(
    photosQuery,
    (snapshot) => {
      const items: PhotoItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as PhotoItem;
        if (!isAdminQuery && data.published === false) {
          return;
        }
        items.push({
          ...data,
          id: docSnap.id,
        });
      });
      onUpdate(items);
    },
    (error) => {
      const isNetworkIssue =
        error.code === 'unavailable' ||
        error.message?.includes('the client is offline') ||
        error.message?.includes('Could not reach Cloud Firestore');

      if (isNetworkIssue) {
        console.warn('Firestore is temporarily offline or reconnecting. Using local cache.');
        if (onError) onError(error);
        return;
      }

      console.error('Real-time photos subscription error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'photos');
    }
  );
}
