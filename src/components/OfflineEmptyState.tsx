import React from 'react';
import { WifiOff, RefreshCw, Layers } from 'lucide-react';

interface OfflineEmptyStateProps {
  title?: string;
  description?: string;
  hasAnyCachedPhotos?: boolean;
  onShowAllCategories?: () => void;
  onRetry?: () => void;
}

export const OfflineEmptyState: React.FC<OfflineEmptyStateProps> = ({
  title = 'لا تتوفر صور محفوظة في هذا القسم بدون إنترنت',
  description = 'لم يتم فتح أو تحميل صور هذا القسم أثناء الاتصال بالإنترنت مسبقاً. يمكنك تصفح الأقسام التي تم حفظ صورها، أو إعادة المحاولة فور عودة الإنترنت.',
  hasAnyCachedPhotos = false,
  onShowAllCategories,
  onRetry,
}) => {
  return (
    <div className="py-12 px-5 sm:px-8 text-center rounded-3xl luxury-glass-panel border-amber-400/25 my-4 animate-luxury-fade-up">
      <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-4">
        <WifiOff className="w-8 h-8" />
      </div>

      <h3 className="text-lg sm:text-xl font-extrabold text-white mb-2">
        {title}
      </h3>

      <p className="text-xs sm:text-sm text-slate-300/85 max-w-md mx-auto leading-relaxed mb-6">
        {description}
      </p>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        {hasAnyCachedPhotos && onShowAllCategories && (
          <button
            type="button"
            onClick={onShowAllCategories}
            className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/45 text-white text-xs sm:text-sm font-bold transition-all active:scale-[0.98]"
          >
            <Layers className="w-4 h-4 text-sky-200" />
            <span>عرض الصور المحفوظة محلياً</span>
          </button>
        )}

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/18 text-white text-xs sm:text-sm font-bold transition-all active:scale-[0.98]"
          >
            <RefreshCw className="w-4 h-4 text-[#E4CA8D]" />
            <span>تحديث حالة الاتصال</span>
          </button>
        )}
      </div>
    </div>
  );
};
