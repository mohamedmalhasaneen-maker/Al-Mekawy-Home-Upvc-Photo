import React from 'react';
import { ProductColor, PRODUCT_COLORS, PhotoCategory, CATEGORIES } from '../types/photo';
import { Palette, Check } from 'lucide-react';

interface ColorSelectorProps {
  selectedCategory: PhotoCategory | 'all';
  selectedColor: ProductColor | 'all';
  onSelectColor: (color: ProductColor | 'all') => void;
  colorCounts: Record<ProductColor | 'all', number>;
}

export const ColorSelector: React.FC<ColorSelectorProps> = ({
  selectedCategory,
  selectedColor,
  onSelectColor,
  colorCounts,
}) => {
  const colorKeys: (ProductColor | 'all')[] = ['all', 'white', 'beige', 'special'];

  const currentCategoryTitle =
    selectedCategory === 'all' ? 'جميع الأقسام' : CATEGORIES[selectedCategory]?.titleAr;

  return (
    <div className="mb-8 luxury-glass-panel rounded-2xl p-4 sm:p-5 relative overflow-hidden">
      {/* Header title for color filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl glass-icon-box-cyan flex items-center justify-center text-cyan-300 shrink-0">
            <Palette className="w-4 h-4 glass-icon" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-white">
              خيارات ألوان منتجات {currentCategoryTitle}
            </h4>
            <p className="text-[11px] text-slate-300/80">
              اختر اللون المطلوب لمشاهدة صور وتصاميم {currentCategoryTitle} المطابقة مباشرة
            </p>
          </div>
        </div>

        <span className="text-[11px] text-slate-300/85 font-semibold self-start sm:self-center">
          تصفية حسب اللون
        </span>
      </div>

      {/* Compact Frosted Glass Color Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
        {colorKeys.map((colKey) => {
          const colorInfo = PRODUCT_COLORS[colKey];
          const isSelected = selectedColor === colKey;
          const count = colorCounts[colKey] || 0;

          return (
            <button
              type="button"
              key={colKey}
              onClick={() => onSelectColor(colKey)}
              className={`group relative overflow-hidden rounded-xl p-2.5 sm:p-3 text-right transition-all duration-200 active:scale-[0.98] flex flex-col justify-between gap-1.5 ${
                isSelected
                  ? `bg-white/[0.11] backdrop-blur-md border ${colorInfo.borderClass} shadow-[0_8px_20px_rgba(0,0,0,0.28)]`
                  : 'bg-white/[0.035] hover:bg-white/[0.08] border border-white/10 hover:border-white/25'
              }`}
            >
              <div className="relative z-10 flex items-center justify-between w-full gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-3.5 h-3.5 rounded-full shrink-0 transition-transform duration-200 group-hover:scale-110 ${colorInfo.dotColorClass}`}
                  />
                  <span
                    className={`text-[11px] sm:text-xs font-bold truncate transition-colors ${
                      isSelected ? 'text-white' : 'text-slate-200 group-hover:text-white'
                    }`}
                  >
                    {colorInfo.badgeLabel}
                  </span>
                </div>

                {isSelected && (
                  <div className="w-4 h-4 rounded-full bg-sky-400/25 border border-sky-300/60 text-sky-200 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>

              {/* Subtitle & Count */}
              <div className="relative z-10 flex items-center justify-between pt-1 border-t border-white/10 text-[10px]">
                <span className="text-slate-400 font-['Outfit',sans-serif]">
                  {colorInfo.titleEn}
                </span>
                <span
                  className={`px-1.5 py-0 rounded-md font-mono tabular-nums text-[10px] font-bold ${
                    isSelected
                      ? 'bg-sky-400/20 text-sky-200'
                      : 'bg-white/[0.06] text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
