import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'banner';
  onAfterAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onAfterAction,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never show when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Only show when browser supports install prompt or on iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAfterAction?.();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClasses =
    variant === 'drawer'
      ? 'w-full min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-l from-sky-500/25 to-[#C5A059]/20 hover:from-sky-500/35 hover:to-[#C5A059]/30 border border-sky-300/35 text-white text-sm font-bold transition-all active:scale-[0.98]'
      : variant === 'banner'
      ? 'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/45 text-white text-xs sm:text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap'
      : 'min-h-[42px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/40 text-sky-100 text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {isIOS && !isInstallable ? (
          <Smartphone className="w-4 h-4 text-sky-300 shrink-0" />
        ) : (
          <Download className="w-4 h-4 text-sky-300 shrink-0" />
        )}
        <span>تثبيت التطبيق</span>
      </button>

      {/* Luxury Glass iOS Safari Add-to-Home-Screen Guide Modal */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-md luxury-glass-modal rounded-3xl p-6 text-right animate-luxury-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl glass-icon-box-blue flex items-center justify-center text-sky-300">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    تثبيت التطبيق على iPhone / iPad
                  </h3>
                  <p className="text-[11px] text-slate-300/80">
                    لتشغيل المعرض كتطبيق مستقل ويعمل بدون إنترنت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-slate-300"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <Share className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-white">1. اضغط على زر المشاركة (Share)</span>
                  <p className="text-xs text-slate-300/80 mt-0.5">
                    ستجده في الشريط السفلي أو العلوي داخل متصفح Safari.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <PlusSquare className="w-5 h-5 text-[#E4CA8D] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-white">2. اختر «إضافة إلى الشاشة الرئيسية»</span>
                  <p className="text-xs text-slate-300/80 mt-0.5">
                    Add to Home Screen ثم اضغط على «إضافة» (Add) بالأعلى.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[46px] rounded-2xl bg-white/[0.12] hover:bg-white/[0.2] border border-white/20 text-white text-sm font-bold transition-colors"
            >
              فهمت، إغلاق
            </button>
          </div>
        </div>
      )}
    </>
  );
};
