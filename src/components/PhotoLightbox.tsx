import React, { useEffect, useState, useCallback } from 'react';
import { PhotoItem, CATEGORIES } from '../types/photo';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Download,
  ZoomIn,
  ZoomOut,
  Calendar,
  WifiOff,
} from 'lucide-react';
import { WhatsAppIcon } from './BrandIcons';
import { cacheViewedImage } from '../services/offlineCacheService';

interface PhotoLightboxProps {
  photos: PhotoItem[];
  currentIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (index: number) => void;
  isOnline?: boolean;
  cachedImageUrls?: Set<string>;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  currentIndex,
  isOpen,
  onClose,
  onNavigate,
  isOnline = true,
  cachedImageUrls,
}) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);

  const currentPhoto = photos[currentIndex];
  const isCachedLocally = currentPhoto && cachedImageUrls ? cachedImageUrls.has(currentPhoto.imageUrl) : false;
  const isUnavailableOffline = !isOnline && !isCachedLocally;

  // Ensure viewed full photo is cached cleanly when opened online
  useEffect(() => {
    if (isOpen && currentPhoto?.imageUrl && isOnline) {
      void cacheViewedImage(currentPhoto.imageUrl);
    }
  }, [isOpen, currentPhoto?.imageUrl, isOnline]);

  const handlePrev = useCallback(() => {
    if (photos.length <= 1) return;
    setImageLoaded(false);
    setIsZoomed(false);
    setDragOffsetX(0);
    if (currentIndex > 0) {
      onNavigate(currentIndex - 1);
    } else {
      onNavigate(photos.length - 1);
    }
  }, [currentIndex, photos.length, onNavigate]);

  const handleNext = useCallback(() => {
    if (photos.length <= 1) return;
    setImageLoaded(false);
    setIsZoomed(false);
    setDragOffsetX(0);
    if (currentIndex < photos.length - 1) {
      onNavigate(currentIndex + 1);
    } else {
      onNavigate(0);
    }
  }, [currentIndex, photos.length, onNavigate]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handlePrev();
      if (e.key === 'ArrowLeft') handleNext();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleNext, handlePrev]);

  // Prevent background scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen || !currentPhoto) return null;

  const category = CATEGORIES[currentPhoto.category] || {
    id: currentPhoto.category,
    titleAr: 'المنتج',
    titleEn: 'Product',
    icon: '',
    badgeColor: 'from-blue-600 to-indigo-600',
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isZoomed || e.touches.length > 1) return;
    setTouchStartX(e.touches[0].clientX);
    setDragOffsetX(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null || isZoomed || e.touches.length > 1) return;
    const diff = e.touches[0].clientX - touchStartX;
    setDragOffsetX(Math.max(-90, Math.min(90, diff)));
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;
    setDragOffsetX(0);

    if (Math.abs(diff) > 45) {
      if (diff > 0) {
        // Swiped left -> in RTL, next photo
        handleNext();
      } else {
        // Swiped right -> in RTL, previous photo
        handlePrev();
      }
    }
    setTouchStartX(null);
  };

  const shareViaWhatsApp = () => {
    const text = encodeURIComponent(
      `مرحباً، أود الاستفسار عن هذا التصميم من منتجات Al-Mekawy Home UPVC (${category.titleAr} - ${currentPhoto.title}):\n${currentPhoto.imageUrl}`
    );
    window.open(`https://wa.me/201141761261?text=${text}`, '_blank');
  };

  const handleDownload = async () => {
    try {
      const response = await fetch(currentPhoto.imageUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `AlMekawy_UPVC_${currentPhoto.category}_${currentPhoto.id}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(currentPhoto.imageUrl, '_blank');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050A14]/90 backdrop-blur-2xl select-none animate-luxury-fade-up"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Frosted Glass Top Action Bar with Mobile Safe-Area */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 pt-[max(0.75rem,env(safe-area-inset-top))] bg-[#091224]/70 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="px-3 py-1 rounded-xl text-xs font-bold bg-white/[0.08] border border-white/15 text-sky-200">
            {category.titleAr}
          </span>
          <span className="text-xs sm:text-sm text-slate-300 font-mono tabular-nums">
            {currentIndex + 1} / {photos.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsZoomed(!isZoomed)}
            disabled={isUnavailableOffline}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-slate-200 hover:text-white transition-all backdrop-blur-md border border-white/14 active:scale-95 disabled:opacity-40"
            title={isZoomed ? 'تصغير' : 'تكبير'}
            aria-label="تكبير أو تصغير الصورة"
          >
            {isZoomed ? <ZoomOut className="w-5 h-5 glass-icon" /> : <ZoomIn className="w-5 h-5 glass-icon" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isUnavailableOffline}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.08] hover:bg-white/[0.16] text-slate-200 hover:text-white transition-all backdrop-blur-md border border-white/14 active:scale-95 disabled:opacity-40"
            title="تحميل الصورة"
            aria-label="تحميل الصورة بجودة كاملة"
          >
            <Download className="w-5 h-5 glass-icon" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-red-500/20 hover:bg-red-500/35 text-red-100 hover:text-white transition-all backdrop-blur-md border border-red-400/30 active:scale-95"
            title="إغلاق (Esc)"
            aria-label="إغلاق نافذة العرض"
          >
            <X className="w-5 h-5 glass-icon" />
          </button>
        </div>
      </div>

      {/* Main Image Container with Live Swipe Feedback */}
      <div
        className="relative w-full h-full flex items-center justify-center px-3 py-20 sm:p-14"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {isUnavailableOffline ? (
          <div className="max-w-sm w-full luxury-glass-panel rounded-3xl p-6 text-center border-amber-400/30">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-3">
              <WifiOff className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-white mb-1.5">
              هذه الصورة غير محفوظة بدون إنترنت
            </h4>
            <p className="text-xs text-slate-300/80 leading-relaxed">
              يمكنك السحب يميناً أو يساراً لعرض الصور التي تم تحميلها مسبقاً.
            </p>
          </div>
        ) : (
          <>
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-11 h-11 border-3 border-white/15 border-t-sky-300 rounded-full animate-spin" />
              </div>
            )}

            <img
              key={currentPhoto.id}
              src={currentPhoto.imageUrl}
              alt={
                currentPhoto.title
                  ? `${currentPhoto.title} - ${category.titleAr} UPVC من Al-Mekawy Home Photo`
                  : `تصميم ${category.titleAr} UPVC من معرض Al-Mekawy Home Photo`
              }
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setImageLoaded(true)}
              style={
                !isZoomed && dragOffsetX !== 0
                  ? { transform: `translate3d(${dragOffsetX}px, 0, 0)` }
                  : undefined
              }
              className={`max-h-[72vh] sm:max-h-[78vh] max-w-[94vw] sm:max-w-[88vw] object-contain rounded-2xl border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.6)] transition-all duration-200 ${
                isZoomed ? 'scale-150 sm:scale-175 cursor-zoom-out' : 'cursor-zoom-in'
              } ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              onClick={() => setIsZoomed(!isZoomed)}
            />
          </>
        )}
      </div>

      {/* Glass Navigation Arrows (Desktop/Tablet + Touch-Friendly on Mobile) */}
      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 z-20 p-2.5 sm:p-3.5 rounded-full bg-white/[0.10] hover:bg-white/[0.2] text-white backdrop-blur-xl border border-white/20 hover:border-white/40 transition-all active:scale-95"
            aria-label="الصورة السابقة"
          >
            <ChevronRight className="w-6 h-6 glass-icon" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 z-20 p-2.5 sm:p-3.5 rounded-full bg-white/[0.10] hover:bg-white/[0.2] text-white backdrop-blur-xl border border-white/20 hover:border-white/40 transition-all active:scale-95"
            aria-label="الصورة التالية"
          >
            <ChevronLeft className="w-6 h-6 glass-icon" />
          </button>
        </>
      )}

      {/* Frosted Glass Bottom Info Banner with Mobile Safe-Area */}
      <div className="absolute bottom-0 inset-x-0 z-20 px-4 py-3 sm:px-6 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#091224]/75 backdrop-blur-xl border-t border-white/10">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-center sm:text-right">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-white line-clamp-1">
              {currentPhoto.title}
            </h4>
            <div className="flex items-center justify-center sm:justify-start gap-3 text-[11px] sm:text-xs text-slate-300/80 mt-0.5">
              <span>{category.titleAr} — Al Mekawy Home UPVC</span>
              {currentPhoto.createdAt && (
                <span className="flex items-center gap-1 font-mono text-slate-400">
                  <Calendar className="w-3 h-3 glass-icon" />
                  {new Date(currentPhoto.createdAt).toLocaleDateString('ar-EG')}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={shareViaWhatsApp}
            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.10] hover:bg-white/[0.18] border border-[#25D366]/50 text-white text-xs sm:text-sm font-bold transition-all active:scale-[0.98]"
          >
            <WhatsAppIcon className="w-5 h-5" />
            <span>طلب أو استفسار عن هذا التصميم</span>
          </button>
        </div>
      </div>
    </div>
  );
};
