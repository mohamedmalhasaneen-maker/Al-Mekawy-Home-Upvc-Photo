import React from 'react';
import { PhotoCategory, CATEGORIES } from '../types/photo';

interface CategoryHeroProps {
  selectedCategory: PhotoCategory | 'all';
  onSelectCategory: (category: PhotoCategory | 'all') => void;
  counts: {
    all: number;
    windows: number;
    doors: number;
    balconies: number;
  };
}

export const CategoryHero: React.FC<CategoryHeroProps> = ({
  selectedCategory,
  onSelectCategory,
  counts,
}) => {
  const categoryKeys: PhotoCategory[] = ['windows', 'doors', 'balconies'];

  return (
    <div className="py-3 sm:py-6">
      {/* Mobile-First 3-Column Touch Glass Switcher */}
      <div className="grid grid-cols-3 gap-2 sm:gap-5 mb-2">
        {categoryKeys.map((catKey) => {
          const cat = CATEGORIES[catKey];
          const isSelected = selectedCategory === catKey;
          const count = counts[catKey] || 0;

          return (
            <button
              type="button"
              key={catKey}
              onClick={() => onSelectCategory(catKey)}
              className={`group relative overflow-hidden rounded-2xl p-3 sm:p-5 text-center sm:text-right min-h-[72px] sm:min-h-[84px] transition-all duration-200 active:scale-[0.97] flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-1.5 sm:gap-3 ${
                isSelected
                  ? 'bg-white/[0.11] backdrop-blur-xl border border-sky-300/55 shadow-[0_12px_32px_rgba(14,165,233,0.18)]'
                  : 'luxury-glass-card hover:bg-white/[0.08] hover:border-white/25'
              }`}
            >
              {/* Subtle top hairline glass reflection */}
              <div
                aria-hidden="true"
                className={`absolute top-0 inset-x-0 h-[1px] transition-opacity duration-200 ${
                  isSelected
                    ? 'bg-gradient-to-r from-transparent via-sky-300/75 to-transparent opacity-100'
                    : 'bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-40 group-hover:opacity-80'
                }`}
              />

              <div className="relative z-10 min-w-0">
                <h3
                  className={`text-sm sm:text-lg font-extrabold tracking-wide transition-colors truncate ${
                    isSelected ? 'text-white' : 'text-slate-100 group-hover:text-white'
                  }`}
                >
                  {cat.titleAr}
                </h3>
                <span className="hidden sm:block text-[11px] font-medium text-slate-400 font-['Outfit',sans-serif] tracking-wider uppercase">
                  {cat.titleEn}
                </span>
              </div>

              {/* Understated Tabular Photo Counter */}
              <div
                className={`relative z-10 px-2 sm:px-3 py-0.5 sm:py-1 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold tabular-nums transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-sky-400/20 text-sky-200 border border-sky-300/35'
                    : 'bg-white/[0.06] text-slate-300 border border-white/10'
                }`}
              >
                <span>{count}</span>{' '}
                <span className="text-[10px] font-normal opacity-80">صورة</span>
              </div>

              {/* Crisp Active Bottom Hairline */}
              {isSelected && (
                <div className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#C5A059] via-sky-400 to-cyan-300" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
