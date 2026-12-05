import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { LuxuryBackdrop } from './components/LuxuryBackdrop';
import { CategoryHero } from './components/CategoryHero';
import { PhotoGrid } from './components/PhotoGrid';
import { PhotoGridSkeleton } from './components/PhotoGridSkeleton';
import { PhotoLightbox } from './components/PhotoLightbox';
import { AdminModal } from './components/AdminModal';
import { FirebaseInfoModal } from './components/FirebaseInfoModal';
import { ContactSection } from './components/ContactSection';
import { OfflineBanner } from './components/OfflineBanner';
import { OfflineEmptyState } from './components/OfflineEmptyState';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PhotoItem, PhotoCategory, CATEGORIES } from './types/photo';
import {
  subscribeToPhotos,
  deleteProductPhoto,
} from './services/photoService';
import {
  getIsAdmin,
  subscribeAdminAuthState,
  logoutAdmin,
} from './services/adminAuth';
import {
  PublishingSettings,
  DEFAULT_PUBLISHING_SETTINGS,
  subscribeToPublishingSettings,
} from './services/settingsService';
import { testConnection } from './firebase/config';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useDocumentSeo } from './hooks/useDocumentSeo';
import {
  getOfflinePhotosSnapshot,
  saveOfflinePhotosSnapshot,
  getOfflinePublishingSettings,
  saveOfflinePublishingSettings,
  getCachedImageUrlsSet,
  subscribeToCacheChanges,
  updateLastSyncTimestamp,
} from './services/offlineCacheService';
import heroUpvcImg from './assets/images/hero_upvc_luxury_1796467318257.jpg';
import {
  Sparkles,
  Search,
  Plus,
  Sliders,
  ArrowDownLeft,
  CheckCircle2,
} from 'lucide-react';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isOnline, justReconnected } = useOnlineStatus();

  useDocumentSeo({
    title: 'Al-Mekawy Home UPVC | معرض صور النوافذ والأبواب',
    description:
      'اكتشف معرض Al-Mekawy Home لأحدث تصميمات نوافذ وأبواب وبلكونات UPVC، وتصفح مجموعة متنوعة من الأعمال والتصميمات والألوان العصرية.',
    canonicalUrl: 'https://al-mekawy-home-upvc-photo.vercel.app/',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  });

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<PhotoCategory | 'all'>('windows');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  // Local Cache Storage URLs set (only genuinely cached images are considered available offline)
  const [cachedImageUrls, setCachedImageUrls] = useState<Set<string>>(new Set());

  // Publishing Settings state synced with Firestore + offline snapshot
  const [publishingSettings, setPublishingSettings] = useState<PublishingSettings>(DEFAULT_PUBLISHING_SETTINGS);

  // Lightbox
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Admin Modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => getIsAdmin());
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [photoToDelete, setPhotoToDelete] = useState<PhotoItem | null>(null);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);
  const [galleryNotice, setGalleryNotice] = useState<string | null>(null);

  // Firebase Info Modal
  const [firebaseInfoOpen, setFirebaseInfoOpen] = useState(false);

  // Refresh cached image URLs list from Cache Storage
  const refreshCachedImageUrls = useCallback(async () => {
    const urls = await getCachedImageUrlsSet();
    setCachedImageUrls(urls);
  }, []);

  useEffect(() => {
    void refreshCachedImageUrls();
    const unsubCache = subscribeToCacheChanges(() => {
      void refreshCachedImageUrls();
    });
    return () => unsubCache();
  }, [refreshCachedImageUrls]);

  // Subscribe to persistent Firebase Admin Auth state
  useEffect(() => {
    const unsubscribeAuth = subscribeAdminAuthState((state) => {
      setIsAdmin(state.isAdmin);
      setAuthReady(state.authReady);
    });
    return () => unsubscribeAuth();
  }, []);

  // Hydrate offline publishing settings first, then subscribe to real-time Firestore settings
  useEffect(() => {
    let mounted = true;
    void getOfflinePublishingSettings().then((cached) => {
      if (mounted && cached) {
        setPublishingSettings(cached);
      }
    });

    const unsubscribeSettings = subscribeToPublishingSettings((remoteSettings) => {
      setPublishingSettings(remoteSettings);
      void saveOfflinePublishingSettings(remoteSettings);
    });
    return () => {
      mounted = false;
      unsubscribeSettings();
    };
  }, []);

  // Open admin modal if URL requests it and user is admin
  useEffect(() => {
    if (isAdmin && (location.search.includes('admin=open') || location.search.includes('admin=true'))) {
      setAdminModalOpen(true);
    }
  }, [isAdmin, location.search]);

  // Hydrate cached photos on boot (for instant offline start), then subscribe to Firestore once authReady settles
  useEffect(() => {
    let mounted = true;

    void getOfflinePhotosSnapshot().then((cachedPhotos) => {
      if (mounted && cachedPhotos.length > 0) {
        setPhotos((prev) => (prev.length === 0 ? cachedPhotos : prev));
        setLoading(false);
      }
    });

    if (!authReady) {
      return () => {
        mounted = false;
      };
    }

    if (navigator.onLine) {
      void testConnection();
    }

    const unsubscribe = subscribeToPhotos(
      (items) => {
        if (!mounted) return;
        setPhotos(items);
        setLoading(false);
        if (items.length > 0 || navigator.onLine) {
          void saveOfflinePhotosSnapshot(items);
        }
      },
      (error) => {
        console.error('Subscription error in App:', error);
        if (mounted) {
          setLoading(false);
        }
      },
      { isAdmin }
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [authReady, isAdmin]);

  // Automatic sync when connectivity returns
  useEffect(() => {
    if (!justReconnected) return;
    setIsSyncing(true);
    void (async () => {
      await testConnection();
      await updateLastSyncTimestamp();
      await refreshCachedImageUrls();
      setIsSyncing(false);
    })();
  }, [justReconnected, refreshCachedImageUrls]);

  // Filtered photos based on category, search, and publishing settings
  const filteredPhotos = useMemo(() => {
    let result = photos;

    // Apply real-time publishing settings for public visitors
    if (!isAdmin) {
      if (!publishingSettings.isGalleryPublished) {
        return [];
      }

      result = result.filter((p) => {
        if (p.published === false) return false;
        if (p.category === 'windows' && !publishingSettings.publishWindows) return false;
        if (p.category === 'doors' && !publishingSettings.publishDoors) return false;
        if (p.category === 'balconies' && !publishingSettings.publishBalconies) return false;
        return true;
      });

      if (publishingSettings.unpublishedPhotoIds.length > 0) {
        const unpublishedSet = new Set(publishingSettings.unpublishedPhotoIds);
        result = result.filter((p) => !unpublishedSet.has(p.id));
      }
    }

    if (selectedCategory !== 'all') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          CATEGORIES[p.category]?.titleAr.includes(q) ||
          CATEGORIES[p.category]?.titleEn.toLowerCase().includes(q)
      );
    }

    return result;
  }, [photos, selectedCategory, searchQuery, isAdmin, publishingSettings]);

  // Determine truly cached photos when offline
  const cachedInFilteredCount = useMemo(() => {
    if (isOnline) return filteredPhotos.length;
    return filteredPhotos.filter((p) => cachedImageUrls.has(p.imageUrl)).length;
  }, [filteredPhotos, isOnline, cachedImageUrls]);

  const totalCachedPhotosCount = useMemo(() => {
    return photos.filter((p) => cachedImageUrls.has(p.imageUrl)).length;
  }, [photos, cachedImageUrls]);

  // Photo counts for main categories
  const counts = useMemo(() => {
    const activePhotos = isAdmin
      ? photos
      : (!publishingSettings.isGalleryPublished
          ? []
          : photos.filter((p) => {
              if (p.published === false) return false;
              if (p.category === 'windows' && !publishingSettings.publishWindows) return false;
              if (p.category === 'doors' && !publishingSettings.publishDoors) return false;
              if (p.category === 'balconies' && !publishingSettings.publishBalconies) return false;
              if (publishingSettings.unpublishedPhotoIds.includes(p.id)) return false;
              return true;
            }));

    return {
      all: activePhotos.length,
      windows: activePhotos.filter((p) => p.category === 'windows').length,
      doors: activePhotos.filter((p) => p.category === 'doors').length,
      balconies: activePhotos.filter((p) => p.category === 'balconies').length,
    };
  }, [photos, isAdmin, publishingSettings]);

  const handleSelectCategory = (category: PhotoCategory | 'all') => {
    setSelectedCategory(category);
    const galleryElement = document.getElementById('photo-gallery-section');
    if (galleryElement) {
      galleryElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleExploreGallery = () => {
    const galleryElement = document.getElementById('photo-gallery-section');
    if (galleryElement) {
      galleryElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenLightbox = (index: number) => {
    if (!isAdmin && !publishingSettings.allowLightboxViewing) {
      return;
    }
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const handleDeletePhoto = (photo: PhotoItem) => {
    if (!isOnline) {
      setGalleryNotice('يتطلب حذف الصورة اتصالاً نشطاً بالإنترنت.');
      return;
    }
    setGalleryNotice(null);
    setPhotoToDelete(photo);
  };

  const confirmDeletePhoto = async () => {
    if (!photoToDelete) return;
    setIsDeletingPhoto(true);
    try {
      await deleteProductPhoto(photoToDelete);
      setPhotoToDelete(null);
    } catch (err: any) {
      setGalleryNotice(err?.userMessage || 'تعذر حذف الصورة. تأكد من صلاحية جلسة المطور.');
      setPhotoToDelete(null);
    } finally {
      setIsDeletingPhoto(false);
    }
  };

  const showOfflineEmptyFallback =
    !isOnline && !loading && (filteredPhotos.length === 0 || cachedInFilteredCount === 0);

  return (
    <div id="top" className="min-h-screen text-slate-100 flex flex-col selection:bg-sky-500/40 selection:text-white relative">
      {/* Calm Dynamic Luxury Ambient Backdrop */}
      <LuxuryBackdrop />

      {/* Floating Glass Header (with Mobile-First Glass Drawer & PWA Install) */}
      <Header
        isAdmin={isAdmin}
        onOpenAdmin={() => navigate('/developer')}
        totalPhotosCount={photos.length}
        isOnline={isOnline}
      />

      {/* Main Container — Mobile-First Padding & Safe Areas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-14">
        {/* Architectural Luxury Glass Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.45)] mb-4 sm:mb-8 min-h-[260px] sm:min-h-[340px] md:min-h-[380px] flex items-center animate-luxury-fade-up">
          {/* UPVC Architectural Visual Backdrop */}
          <img
            src={heroUpvcImg}
            alt="تصميمات شبابيك وأبواب وبلكونات UPVC الحديثة من Al-Mekawy Home Photo"
            width={1600}
            height={900}
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />

          {/* Layered Glass Contrast Scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-l from-[#060B16]/95 via-[#091428]/82 to-[#060B16]/55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#060B16]/88 via-transparent to-[#060B16]/35"
          />

          {/* Top Hairline Champagne Accent */}
          <div
            aria-hidden="true"
            className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#E4CA8D]/50 to-transparent"
          />

          {/* Hero Foreground Glass Content */}
          <div className="relative z-10 w-full p-5 sm:p-10 md:p-14">
            <div className="max-w-2xl text-right">
              <div className="flex items-center gap-2 text-[11px] sm:text-sm font-semibold text-[#E4CA8D] mb-2.5 sm:mb-3 tracking-wide">
                <span className="w-5 sm:w-6 h-[1.5px] bg-[#C5A059] rounded-full shrink-0" />
                <span>قطاعات UPVC بأعلى المواصفات الأوروبية — UPVC Windows Egypt</span>
              </div>

              <h2 className="text-2xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-[1.18] mb-2.5 sm:mb-3 font-['Outfit',sans-serif]">
                Al-Mekawy Home{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-l from-sky-300 via-cyan-200 to-[#E4CA8D]">
                  Photo
                </span>
              </h2>

              <p className="text-xs sm:text-base md:text-lg text-slate-200/95 font-medium leading-relaxed mb-5 sm:mb-6">
                معرض صور UPVC الرسمي لأرقى تصميمات شبابيك UPVC (شبابيك PVC) وأبواب UPVC وتقفيل البلكونات العازلة للصوت والحرارة والأتربة في مصر.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handleExploreGallery}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/25 hover:border-[#E4CA8D]/60 text-white text-xs sm:text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-all duration-200 active:scale-[0.97]"
                >
                  <span>استكشاف معرض الصور</span>
                  <ArrowDownLeft className="w-4 h-4 text-[#E4CA8D]" />
                </button>

                {/* Mobile & Tablet Install App CTA inside Hero when installable */}
                <div className="md:hidden">
                  <PWAInstallButton variant="banner" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Main Category Cards & Switcher */}
        <section id="categories-section" className="scroll-mt-24">
          <CategoryHero
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
            counts={counts}
          />
        </section>

        {/* Search and Category Summary Bar */}
        <div
          id="photo-gallery-section"
          className="scroll-mt-24 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5 sm:mb-6 mt-2"
        >
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 text-sm text-slate-300">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-white">
                  {selectedCategory === 'all'
                    ? 'جميع صور معرض UPVC'
                    : `صور قسم ${CATEGORIES[selectedCategory]?.titleAr} UPVC`}
                </h3>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  ({filteredPhotos.length} صورة)
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                {selectedCategory === 'all'
                  ? 'تصفح أحدث تصميمات شبابيك UPVC وأبواب وبلكونات Al-Mekawy Home UPVC في مصر.'
                  : CATEGORIES[selectedCategory]?.description}
              </p>
            </div>

            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-200 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>{cachedInFilteredCount} محفوظة محلياً</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/14 text-xs font-bold text-slate-200 whitespace-nowrap transition-colors active:scale-95"
              >
                عرض الكل
              </button>
            )}

            <div className="flex-1 sm:w-72 relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في الصور..."
                className="w-full min-h-[44px] pr-10 pl-4 py-2 rounded-xl bg-white/[0.05] backdrop-blur-md border border-white/14 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-sky-400/60 focus:bg-white/[0.08] transition-all"
              />
            </div>
          </div>
        </div>

        {/* Photo Gallery Grid, Paused Notice, or Glass Offline View */}
        {!isAdmin && !publishingSettings.isGalleryPublished ? (
          <div className="py-16 px-6 text-center rounded-3xl luxury-glass-panel mb-12">
            <div className="w-16 h-16 mx-auto rounded-2xl glass-icon-box flex items-center justify-center text-sky-300 mb-4">
              <Sparkles className="w-8 h-8 glass-icon" />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
              معرض الصور قيد التحديث
            </h3>
            <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
              {publishingSettings.noticeMessage || 'معرض صور منتجات Al Mekawy Home UPVC قيد التحديث والتجديد وسيعود قريباً بأحدث الأعمال.'}
            </p>
          </div>
        ) : loading ? (
          <PhotoGridSkeleton />
        ) : showOfflineEmptyFallback ? (
          <OfflineEmptyState
            hasAnyCachedPhotos={totalCachedPhotosCount > 0}
            onShowAllCategories={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            onRetry={() => {
              void refreshCachedImageUrls();
              if (navigator.onLine) {
                void testConnection();
              }
            }}
          />
        ) : (
          <PhotoGrid
            photos={filteredPhotos}
            onSelectPhoto={handleOpenLightbox}
            isAdmin={isAdmin}
            onDeletePhoto={handleDeletePhoto}
            onEditPhoto={() => {
              setAdminModalOpen(true);
            }}
            showBadge={publishingSettings.watermarkOrBadgeVisible}
            isOnline={isOnline}
            cachedImageUrls={cachedImageUrls}
          />
        )}

        {/* Admin Quick Upload Shortcut Banner when in admin mode */}
        {isAdmin && (
          <div className="mt-10 p-4 sm:p-5 rounded-2xl luxury-glass-panel border-sky-400/25 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="w-10 h-10 rounded-xl glass-icon-box-blue flex items-center justify-center text-white shrink-0">
                <Plus className="w-5 h-5 glass-icon" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  أنت في وضع المشرف (Admin Mode)
                </h4>
                <p className="text-xs text-slate-300/80">
                  يمكنك إضافة المزيد من الصور إلى السحابة فوراً أو إدارة التخزين المحلي.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => navigate('/developer')}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-white text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <Sliders className="w-4 h-4 glass-icon" />
                <span>لوحة المطور والـ PWA</span>
              </button>
              <button
                onClick={() => setAdminModalOpen(true)}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 text-xs sm:text-sm font-bold border border-white/15 transition-all flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 glass-icon" />
                <span>رفع صور</span>
              </button>
              <button
                onClick={async () => {
                  await logoutAdmin();
                  setIsAdmin(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-red-500/20 text-slate-300 hover:text-red-200 border border-white/12 hover:border-red-400/40 text-xs sm:text-sm font-bold transition-all"
              >
                خروج
              </button>
            </div>
          </div>
        )}

        {/* Contact Section */}
        <ContactSection />
      </main>

      {/* Live Connectivity / Auto-Sync Glass Banner */}
      <OfflineBanner
        isOnline={isOnline}
        justReconnected={justReconnected}
        isSyncing={isSyncing}
      />

      {/* Lightbox Modal */}
      <PhotoLightbox
        photos={filteredPhotos}
        currentIndex={lightboxIndex}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        onNavigate={(newIndex) => setLightboxIndex(newIndex)}
        isOnline={isOnline}
        cachedImageUrls={cachedImageUrls}
      />

      {/* Admin Modal */}
      <AdminModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        photos={photos}
        isAdmin={isAdmin}
        setIsAdmin={setIsAdmin}
      />

      {/* Inline Gallery Notice Banner */}
      {galleryNotice && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-red-950/90 border border-red-400/40 text-red-100 text-xs font-bold shadow-xl flex items-center gap-3">
          <span>{galleryNotice}</span>
          <button
            type="button"
            onClick={() => setGalleryNotice(null)}
            className="text-red-300 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Glass Delete Confirmation Modal */}
      {photoToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl">
          <div className="max-w-md w-full luxury-glass-modal border-red-400/35 rounded-3xl p-6 text-right">
            <h4 className="text-lg font-bold text-white mb-2">تأكيد حذف الصورة</h4>
            <p className="text-xs sm:text-sm text-slate-300 mb-5">
              هل أنت متأكد من حذف صورة &quot;{photoToDelete.title || 'هذا المنتج'}&quot; نهائياً من المعرض؟
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPhotoToDelete(null)}
                disabled={isDeletingPhoto}
                className="px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-slate-200 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDeletePhoto}
                disabled={isDeletingPhoto}
                className="px-5 py-2 rounded-xl bg-red-500/25 hover:bg-red-500/40 border border-red-400/45 text-white text-xs font-bold"
              >
                {isDeletingPhoto ? 'جاري الحذف...' : 'نعم، احذف نهائياً'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Firebase Setup Info Modal */}
      <FirebaseInfoModal
        isOpen={firebaseInfoOpen}
        onClose={() => setFirebaseInfoOpen(false)}
      />
    </div>
  );
}
