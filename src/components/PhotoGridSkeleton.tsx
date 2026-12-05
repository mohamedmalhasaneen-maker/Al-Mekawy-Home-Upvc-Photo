import React from 'react';

export const PhotoGridSkeleton: React.FC = () => {
  const skeletonItems = Array.from({ length: 8 });

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
      {skeletonItems.map((_, index) => (
        <div
          key={index}
          className="relative overflow-hidden rounded-2xl luxury-glass-card flex flex-col"
        >
          {/* Image Aspect Box Skeleton */}
          <div className="relative aspect-[4/3] sm:aspect-square w-full bg-white/[0.04] overflow-hidden animate-pulse" />

          {/* Bottom Title & Info Skeleton */}
          <div className="p-3 sm:p-3.5 bg-[#091224]/55 border-t border-white/10 flex-1 flex flex-col justify-between space-y-2">
            <div className="h-3.5 bg-white/[0.08] rounded-md w-4/5 animate-pulse" />
            <div className="h-2.5 bg-white/[0.05] rounded-md w-2/5 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
};
