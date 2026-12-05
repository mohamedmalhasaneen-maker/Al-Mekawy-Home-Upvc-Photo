import React, { useState, useEffect } from 'react';
import { Menu, X, Wifi, WifiOff, Layers, Images, PhoneCall } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

const OFFICIAL_LOGO_URL = '/assets/aistudio/491860561_122202906014188380_8332700486618369108_n_4374716b.jpg';

interface HeaderProps {
  isAdmin: boolean;
  onOpenAdmin: () => void;
  totalPhotosCount: number;
  isOnline?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ isOnline = true }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Close drawer on Escape key
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  return (
    <>
      <header className="sticky top-2 sm:top-3 z-40 w-full px-3 sm:px-6 lg:px-8 pt-[env(safe-area-inset-top)] transition-all">
        <div className="max-w-7xl mx-auto rounded-2xl luxury-glass-panel px-3 sm:px-6">
          <div className="flex items-center justify-between gap-2.5 h-16 sm:h-[72px]">
            {/* Logo and Brand Name — Exact Original Logo Preserved */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 sm:gap-3 min-w-0"
            >
              <div className="flex items-center justify-center w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-white/[0.06] backdrop-blur-md border border-white/20 shadow-[0_4px_14px_rgba(0,0,0,0.22)] flex-shrink-0 p-1">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt="الشعار الرسمي لـ Al-Mekawy Home Photo UPVC"
                  width={52}
                  height={52}
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-xl font-extrabold tracking-tight text-white font-['Outfit',sans-serif] truncate">
                    Al-Mekawy Home <span className="text-sky-300">Photo</span>
                  </h1>
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-[10px] sm:text-xs font-medium text-slate-300/80 truncate">
                    معرض صور Al-Mekawy Home UPVC للشبابيك والأبواب
                  </p>
                </div>
              </div>
            </a>

            {/* Desktop / Tablet Glass Navigation */}
            <nav
              aria-label="التنقل الرئيسي"
              className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => scrollToSection('categories-section')}
                className="min-h-[42px] inline-flex items-center px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap"
              >
                الأقسام
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('photo-gallery-section')}
                className="min-h-[42px] inline-flex items-center px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap"
              >
                المعرض
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('contact-us')}
                className="min-h-[42px] inline-flex items-center px-4 py-2 rounded-xl text-sm font-bold text-[#F3DFA8] bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 hover:border-[#C5A059]/50 transition-all whitespace-nowrap active:scale-[0.98]"
              >
                تواصل معنا
              </button>

              <PWAInstallButton variant="header" />
            </nav>

            {/* Mobile Controls: Quick Install + Touch-Friendly Drawer Toggle */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {!isOnline && (
                <span
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300"
                  title="وضع بدون إنترنت"
                  aria-label="وضع بدون إنترنت"
                >
                  <WifiOff className="w-4 h-4" />
                </span>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/18 text-white transition-all active:scale-95"
                aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Glassmorphism Slide-Down Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-[#040812]/70 backdrop-blur-md flex flex-col justify-start p-3 pt-[max(1rem,env(safe-area-inset-top))]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-w-md mx-auto luxury-glass-modal rounded-3xl p-4 space-y-3 animate-luxury-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/20 p-1 flex items-center justify-center shrink-0">
                  <img
                    src={OFFICIAL_LOGO_URL}
                    alt="الشعار الرسمي لـ Al-Mekawy Home Photo"
                    width={40}
                    height={40}
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white font-['Outfit',sans-serif]">
                    Al-Mekawy Home Photo
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                    {isOnline ? (
                      <>
                        <Wifi className="w-3.5 h-3.5 text-emerald-300" />
                        <span className="text-emerald-200">متصل بالإنترنت</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3.5 h-3.5 text-amber-300" />
                        <span className="text-amber-200">وضع بدون إنترنت</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.07] border border-white/14 text-slate-200 active:scale-95"
                aria-label="إغلاق القائمة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Touch-Friendly Navigation Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => scrollToSection('categories-section')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-white text-sm font-bold transition-all active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-sky-300" />
                  <span>أقسام المنتجات</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('photo-gallery-section')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-white text-sm font-bold transition-all active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Images className="w-4 h-4 text-cyan-300" />
                  <span>معرض الصور</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('contact-us')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-[#F3DFA8] text-sm font-bold transition-all active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <PhoneCall className="w-4 h-4 text-[#E4CA8D]" />
                  <span>تواصل معنا</span>
                </span>
              </button>
            </div>

            {/* In-App PWA Install Button inside Drawer */}
            <PWAInstallButton
              variant="drawer"
              onAfterAction={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
};
