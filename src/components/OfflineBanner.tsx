import React from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  justReconnected: boolean;
  isSyncing?: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  justReconnected,
  isSyncing = false,
}) => {
  if (isOnline && !justReconnected && !isSyncing) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:left-5 z-40 flex justify-center sm:justify-start pointer-events-none pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className={`pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl backdrop-blur-xl border shadow-[0_12px_32px_rgba(0,0,0,0.45)] text-xs sm:text-sm font-bold animate-luxury-fade-up ${
          !isOnline
            ? 'bg-[#18130B]/85 border-amber-400/40 text-amber-100'
            : 'bg-[#081C18]/85 border-emerald-400/40 text-emerald-100'
        }`}
      >
        {!isOnline ? (
          <>
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
            <span>وضع عدم الاتصال — عرض الصور والبيانات المحفوظة محلياً</span>
          </>
        ) : isSyncing ? (
          <>
            <RefreshCw className="w-4 h-4 text-sky-300 animate-spin shrink-0" />
            <span>جاري مزامنة أحدث الصور والبيانات...</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>تمت استعادة الاتصال وتحديث المعرض</span>
          </>
        )}
      </div>
    </div>
  );
};
