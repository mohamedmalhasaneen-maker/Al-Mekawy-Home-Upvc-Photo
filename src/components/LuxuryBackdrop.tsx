import React from 'react';

/**
 * Calm Luxury Glass Ambient Backdrop
 * - Fixed full-viewport canvas behind all pages and modals
 * - Deep navy-obsidian base harmonized with Al-Mekawy Home brand identity
 * - Subtle overlapping ambient radial layers with ultra-slow GPU drift
 * - Zero flicker, zero harsh glow, zero horizontal overflow, prefers-reduced-motion safe
 */
export const LuxuryBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none bg-[#060B16]"
    >
      {/* Base multi-stop architectural gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 65% at 50% 0%, rgba(16, 36, 72, 0.72) 0%, rgba(8, 15, 30, 0.92) 55%, rgba(5, 9, 19, 1) 100%)',
        }}
      />

      {/* Top-right subtle deep sapphire architectural light */}
      <div
        className="absolute -top-[18%] -right-[10%] w-[62vw] max-w-[780px] aspect-square rounded-full animate-luxury-drift-slow"
        style={{
          background:
            'radial-gradient(circle, rgba(30, 72, 138, 0.24) 0%, rgba(14, 38, 78, 0.08) 48%, transparent 72%)',
        }}
      />

      {/* Mid-left restrained warm champagne-gold luxury reflection (echoes logo gold) */}
      <div
        className="absolute top-[22%] -left-[12%] w-[52vw] max-w-[660px] aspect-square rounded-full animate-luxury-drift-reverse"
        style={{
          background:
            'radial-gradient(circle, rgba(197, 160, 89, 0.11) 0%, rgba(148, 114, 52, 0.04) 46%, transparent 72%)',
        }}
      />

      {/* Lower-center cool slate-cyan depth */}
      <div
        className="absolute -bottom-[20%] left-1/2 -translate-x-1/2 w-[75vw] max-w-[920px] aspect-[16/9] rounded-full animate-luxury-drift-slow"
        style={{
          background:
            'radial-gradient(circle, rgba(14, 116, 144, 0.14) 0%, rgba(15, 23, 42, 0.04) 55%, transparent 75%)',
        }}
      />

      {/* Ultra-fine ambient grain / vignette for crisp contrast behind glass panels */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 11, 22, 0.15) 0%, rgba(6, 11, 22, 0.05) 45%, rgba(4, 8, 16, 0.45) 100%)',
        }}
      />
    </div>
  );
};
