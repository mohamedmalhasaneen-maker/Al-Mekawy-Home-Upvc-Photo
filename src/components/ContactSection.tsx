import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ContactConfig,
  DEFAULT_CONTACT_CONFIG,
  subscribeToContactConfig,
} from '../services/contactService';
import {
  GlassIconBadge,
  WhatsAppIcon,
  PhoneCallIcon,
  FacebookIcon,
  TikTokIcon,
  InstagramIcon,
} from './BrandIcons';
import { ExternalLink, Lock } from 'lucide-react';

import {
  getOfflineContactConfig,
  saveOfflineContactConfig,
} from '../services/offlineCacheService';

const OFFICIAL_LOGO_URL = '/assets/aistudio/491860561_122202906014188380_8332700486618369108_n_4374716b.jpg';

export const ContactSection: React.FC = () => {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ContactConfig>(DEFAULT_CONTACT_CONFIG);

  // Hydrate offline contact snapshot first, then subscribe to real-time Firestore updates
  useEffect(() => {
    let mounted = true;
    void getOfflineContactConfig().then((cached) => {
      if (mounted && cached) {
        setConfig(cached);
      }
    });

    const unsubscribe = subscribeToContactConfig((newConfig) => {
      setConfig(newConfig);
      void saveOfflineContactConfig(newConfig);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const formatWhatsAppUrl = (number: string) => {
    const cleanNum = (number || '').replace(/\D/g, '');
    const intl = cleanNum.startsWith('0') ? '20' + cleanNum.slice(1) : cleanNum;
    return `https://wa.me/${intl || '201141761261'}`;
  };

  const formatTelUrl = (number: string) => {
    const cleanNum = (number || '').replace(/\D/g, '');
    const intl = cleanNum.startsWith('0') ? '+20' + cleanNum.slice(1) : '+' + cleanNum;
    return `tel:${intl || '+201141761261'}`;
  };

  const phone1 = config.phones[0]?.number || '01141761261';
  const phone2 = config.phones[1]?.number || '01060524985';

  const facebookUrl = config.socials.find((s) => s.platform === 'facebook')?.url || 'https://www.facebook.com/almekawy.home';
  const tiktokUrl = config.socials.find((s) => s.platform === 'tiktok')?.url || 'https://www.tiktok.com/@almekawy.home';
  const instagramUrl = config.socials.find((s) => s.platform === 'instagram')?.url || 'https://www.instagram.com/almekawy.home';

  return (
    <section id="contact-us" className="py-12 sm:py-16 relative bg-transparent scroll-mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex justify-center">
        {/* Rectangular Luxury Glass Contact Card */}
        <div className="w-full max-w-md sm:max-w-lg luxury-glass-panel rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          {/* Subtle Top Champagne-Cyan Hairline */}
          <div
            aria-hidden="true"
            className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#E4CA8D]/65 to-transparent"
          />

          {/* Header with Exact Unaltered Official Logo */}
          <div className="text-center mb-6 flex flex-col items-center">
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 mb-3.5 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/20 p-1.5 flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="الشعار الرسمي لشركة Al-Mekawy Home Photo UPVC"
                width={112}
                height={112}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain"
              />
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-wide">
              تواصل معنا
            </h3>
            <p className="text-xs sm:text-sm text-slate-300/80 mt-1">
              يسعدنا تواصلكم واستقبال استفساراتكم على مدار الساعة
            </p>
          </div>

          {/* Phone Numbers Rows */}
          <div className="space-y-3 mb-6">
            {/* Phone 1 Row */}
            <div className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white/[0.045] hover:bg-white/[0.08] border border-white/12 hover:border-white/25 transition-all duration-200">
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl font-bold text-white tracking-wider font-mono tabular-nums dir-ltr">
                  {phone1}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <a
                  href={formatTelUrl(phone1)}
                  className="group block"
                  title={`اتصال بـ ${phone1}`}
                  aria-label={`اتصال بـ ${phone1}`}
                >
                  <GlassIconBadge className="w-11 h-11">
                    <PhoneCallIcon className="w-5 h-5" />
                  </GlassIconBadge>
                </a>

                <a
                  href={formatWhatsAppUrl(phone1)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                  title={`واتساب ${phone1}`}
                  aria-label={`واتساب ${phone1}`}
                >
                  <GlassIconBadge className="w-11 h-11">
                    <WhatsAppIcon className="w-5 h-5" />
                  </GlassIconBadge>
                </a>
              </div>
            </div>

            {/* Phone 2 Row */}
            <div className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-white/[0.045] hover:bg-white/[0.08] border border-white/12 hover:border-white/25 transition-all duration-200">
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl font-bold text-white tracking-wider font-mono tabular-nums dir-ltr">
                  {phone2}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <a
                  href={formatTelUrl(phone2)}
                  className="group block"
                  title={`اتصال بـ ${phone2}`}
                  aria-label={`اتصال بـ ${phone2}`}
                >
                  <GlassIconBadge className="w-11 h-11">
                    <PhoneCallIcon className="w-5 h-5" />
                  </GlassIconBadge>
                </a>

                <a
                  href={formatWhatsAppUrl(phone2)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                  title={`واتساب ${phone2}`}
                  aria-label={`واتساب ${phone2}`}
                >
                  <GlassIconBadge className="w-11 h-11">
                    <WhatsAppIcon className="w-5 h-5" />
                  </GlassIconBadge>
                </a>
              </div>
            </div>

            {/* Official Website Button */}
            <a
              href="https://almekawy-home-official.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full p-3.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/18 hover:border-[#E4CA8D]/55 text-white font-bold transition-all duration-200 active:scale-[0.99]"
              title="زيارة الموقع الرسمي لشركة Al-Mekawy Home UPVC"
            >
              <span>الموقع الرسمي</span>
              <ExternalLink className="w-4 h-4 text-[#E4CA8D]" />
            </a>
          </div>

          {/* Transparent Hairline Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-white/12" />
            <span className="text-xs text-slate-300/80 font-medium whitespace-nowrap">
              تابعنا على
            </span>
            <div className="flex-1 h-px bg-white/12" />
          </div>

          {/* Social Media Row - Crisp Saturated Icons inside Calm Glass Badges */}
          <div className="flex items-center justify-center gap-5 sm:gap-6">
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group block"
              title="فيسبوك"
              aria-label="Facebook"
            >
              <GlassIconBadge className="w-12 h-12">
                <FacebookIcon className="w-6 h-6" />
              </GlassIconBadge>
            </a>

            <a
              href={tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group block"
              title="تيك توك"
              aria-label="TikTok"
            >
              <GlassIconBadge className="w-12 h-12">
                <TikTokIcon className="w-6 h-6" />
              </GlassIconBadge>
            </a>

            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group block"
              title="إنستغرام"
              aria-label="Instagram"
            >
              <GlassIconBadge className="w-12 h-12">
                <InstagramIcon className="w-6 h-6" />
              </GlassIconBadge>
            </a>
          </div>

          {/* Discreet Small Lock Icon for Developer Settings */}
          <div className="mt-5 pt-4 border-t border-white/[0.08] flex justify-center">
            <button
              type="button"
              onClick={() => navigate('/developer')}
              title="إعدادات المطور"
              aria-label="إعدادات المطور"
              className="w-10 h-10 rounded-xl bg-white/[0.04] hover:bg-white/[0.12] backdrop-blur-md border border-white/10 hover:border-[#E4CA8D]/45 text-slate-400/75 hover:text-[#E4CA8D] transition-all duration-200 flex items-center justify-center active:scale-95"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
