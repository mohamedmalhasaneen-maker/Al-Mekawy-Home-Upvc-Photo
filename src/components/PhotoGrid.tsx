import React, { useState } from 'react';
import { PhotoItem, CATEGORIES } from '../types/photo';
import { Eye, Image as ImageIcon, Trash2, Edit3, WifiOff, CheckCircle2 } from 'lucide-react';
import { cacheViewedImage } from '../services/offlineCacheService';

interface PhotoGridProps {
  photos: PhotoItem[];
  onSelectPhoto: (index: number) => void;
  isAdmin?: boolean;
  onDeletePhoto?: (photo: PhotoItem) => void;
  onEditPhoto?: (photo: PhotoItem) => void;
  showBadge?: boolean;
  isOnline?: boolean;
  cachedImageUrls?: Set<string>;
}

export const PhotoGrid: React.FC<PhotoGridProps> = ({
  photos,
  onSelectPhoto,
  isAdmin = false,
  onDeletePhoto,
  onEditPhoto,
  showBadge = true,
  isOnline = true,
  cachedImageUrls,
}) => {
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});

  if (photos.length === 0) {
    return (
      <div className="py-14 text-center px-4 rounded-3xl luxury-glass-panel">
        <div className="w-16 h-16 mx-auto rounded-2xl glass-icon-box flex items-center justify-center mb-4 text-slate-400">
          <ImageIcon className="w-8 h-8 glass-icon" />
        </div>
        <h3 className="text-lg font-bold text-slate-200 mb-1">
          لا توجد صور في هذا القسم حتى الآن
        </h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          {isAdmin
            ? 'يمكنك إضافة صور جديدة فوراً من خلال زر "رفع صور" أو لوحة التحكم.'
            : 'سيتم إضافة صور تصميمات جديدة قريباً من قبل إدارة Al-Mekawy Home UPVC.'}
        </p>
      </div>
    );
  }

  const handleImageLoaded = (photo: PhotoItem) => {
    setLoadedMap((prev) => ({ ...prev, [photo.id]: true }));
    if (isOnline && photo.imageUrl) {
      // Smartly cache viewed image in full quality (skips automatically if already cached)
      void cacheViewedImage(photo.imageUrl);
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
      {photos.map((photo, index) => {
        const isLoaded = loadedMap[photo.id];
        const hasError = errorMap[photo.id];
        const isCachedLocally = cachedImageUrls ? cachedImageUrls.has(photo.imageUrl) : false;
        const isUnavailableOffline = !isOnline && !isCachedLocally;

        const category = CATEGORIES[photo.category] || {
          id: photo.category,
          titleAr: 'منتج',
          titleEn: 'Product',
          icon: '',
          badgeColor: 'from-blue-600 to-indigo-600',
        };

        return (
          <div
            key={photo.id}
            className={`group relative overflow-hidden rounded-2xl luxury-glass-card transition-all duration-300 ease-out flex flex-col ${
              isUnavailableOffline
                ? 'opacity-75 cursor-default border-white/10'
                : 'hover:border-white/28 hover:shadow-[0_18px_40px_rgba(0,0,0,0.42)] hover:-translate-y-1 active:scale-[0.985] cursor-pointer'
            }`}
            onClick={() => {
              if (!isUnavailableOffline) {
                onSelectPhoto(index);
              }
            }}
          >
            {/* Crisp Image Aspect Box */}
            <div className="relative aspect-[4/3] sm:aspect-square w-full bg-[#070E1D] overflow-hidden">
              {isUnavailableOffline ? (
                /* Explicit Offline Uncached Card — never counts uncached images as available offline */
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091326]/90 text-slate-300 p-3 text-center">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-2">
                    <WifiOff className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-slate-200">
                    غير محفوظة بدون إنترنت
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    تتطلب اتصالاً للعرض
                  </span>
                </div>
              ) : (
                <>
                  {/* Skeleton placeholder while loading */}
                  {!isLoaded && !hasError && (
                    <div className="absolute inset-0 bg-gradient-to-r from-white/[0.03] via-white/[0.08] to-white/[0.03] animate-pulse flex items-center justify-center">
                      <ImageIcon className="w-7 h-7 text-slate-500/70" />
                    </div>
                  )}

                  {/* Graceful error fallback container */}
                  {hasError ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#091326] text-slate-500 p-4 text-center">
                      <ImageIcon className="w-8 h-8 mb-1.5 opacity-60" />
                      <span className="text-[11px]">تعذر تحميل الصورة</span>
                    </div>
                  ) : (
                    <img
                      src={photo.imageUrl}
                      alt={
                        photo.title
                          ? `${photo.title} - ${category.titleAr} UPVC من Al-Mekawy Home Photo`
                          : `تصميم ${category.titleAr} UPVC من معرض Al-Mekawy Home Photo`
                      }
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onLoad={() => handleImageLoaded(photo)}
                      onError={() => setErrorMap((prev) => ({ ...prev, [photo.id]: true }))}
                      className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] ${
                        isLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}

                  {/* Subtle Hover Overlay for Lightbox Preview */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060B16]/85 via-[#060B16]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 flex flex-col justify-end p-3 sm:p-4">
                    <div className="flex items-center justify-between text-white">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold text-white">
                        <Eye className="w-3.5 h-3.5 text-sky-300" />
                        <span>تكبير ومعاينة</span>
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Frosted Glass Footer Caption */}
            <div className="p-3 sm:p-3.5 bg-[#091224]/55 backdrop-blur-md border-t border-white/10 flex-1 flex flex-col justify-between gap-1.5">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-100 line-clamp-1 group-hover:text-sky-200 transition-colors">
                  {photo.title || category.titleAr}
                </h4>
                <div className="flex items-center justify-between gap-2 mt-1 text-[10px] sm:text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    {!isOnline && isCachedLocally && (
                      <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />
                    )}
                    <span>{category.titleAr}</span>
                  </span>
                  {showBadge && (
                    <span className="font-['Outfit',sans-serif] text-[#E4CA8D]/85 font-medium">
                      Al Mekawy
                    </span>
                  )}
                </div>
              </div>

              {/* Admin actions if enabled */}
              {isAdmin && (
                <div
                  className="mt-1.5 pt-2 border-t border-white/10 flex items-center justify-between gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {onEditPhoto && (
                    <button
                      type="button"
                      onClick={() => onEditPhoto(photo)}
                      className="flex-1 min-h-[36px] flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 hover:text-white text-[11px] font-semibold border border-white/10 transition-colors"
                      title="تعديل بيانات الصورة"
                    >
                      <Edit3 className="w-3 h-3 text-sky-300 glass-icon" />
                      <span>تعديل</span>
                    </button>
                  )}

                  {onDeletePhoto && (
                    <button
                      type="button"
                      onClick={() => onDeletePhoto(photo)}
                      className="flex-1 min-h-[36px] flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-200 hover:text-white text-[11px] font-semibold border border-red-400/30 transition-colors"
                      title="حذف الصورة من التخزين وقاعدة البيانات"
                    >
                      <Trash2 className="w-3 h-3 text-red-300 glass-icon" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
