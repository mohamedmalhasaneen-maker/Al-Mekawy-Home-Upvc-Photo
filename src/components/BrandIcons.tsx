import React, { useId } from 'react';
import { siWhatsapp, siFacebook, siTiktok, siInstagram } from 'simple-icons';
import { Phone } from 'lucide-react';

/**
 * Calm Luxury Glassmorphic Icon Badge
 * - Translucent frosted glass container with crisp hairline border
 * - Zero glow blur, zero outer light halos, zero exaggerated reflections
 * - Smooth subtle hover and active press micro-interaction
 */
export const GlassIconBadge: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = 'w-11 h-11' }) => (
  <div
    className={`relative flex items-center justify-center rounded-xl bg-white/[0.06] border border-white/20 backdrop-blur-[6px] shadow-[0_4px_12px_rgba(0,0,0,0.22)] transition-all duration-200 ease-out hover:bg-white/[0.13] hover:border-white/35 active:scale-95 ${className}`}
  >
    <div className="relative z-10 flex items-center justify-center">
      {children}
    </div>
  </div>
);

// 1. Phone / Call Icon - Crisp Saturated Cyan-Blue
export const PhoneCallIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <Phone className={`${className} text-[#06B6D4]`} strokeWidth={2.2} />
);

// 2. WhatsApp Official - Official Saturated Green (#25D366)
export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill={`#${siWhatsapp.hex}`}
    aria-hidden="true"
  >
    <path d={siWhatsapp.path} />
  </svg>
);

// 3. Facebook Official - Official Saturated Blue (#1877F2)
export const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill={`#${siFacebook.hex}`}
    aria-hidden="true"
  >
    <path d={siFacebook.path} />
  </svg>
);

// 4. TikTok Official - Crisp Multi-Color Official Logo
export const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d={siTiktok.path} fill="#25F4EE" transform="translate(-0.75, -0.75)" />
    <path d={siTiktok.path} fill="#FE2C55" transform="translate(0.75, 0.75)" />
    <path d={siTiktok.path} fill="#FFFFFF" />
  </svg>
);

// 5. Instagram Official - Crisp Saturated Official Gradient
export const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FEDA75" />
          <stop offset="25%" stopColor="#FA7E1E" />
          <stop offset="50%" stopColor="#D62976" />
          <stop offset="75%" stopColor="#962FBF" />
          <stop offset="100%" stopColor="#4F5BD5" />
        </linearGradient>
      </defs>
      <path d={siInstagram.path} fill={`url(#${gradientId})`} />
    </svg>
  );
};
