import React from 'react';

interface ShimmerSkeletonProps {
  className?: string;
}

export const ShimmerSkeleton: React.FC<ShimmerSkeletonProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`relative overflow-hidden rounded-md bg-outline/35 ${className}`}
  >
    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
  </div>
);

export const TableSkeletonRows: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="flex flex-col gap-3 py-2" aria-label="Loading records">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="flex items-center justify-between gap-4 rounded-lg border border-outline/70 bg-surface p-3"
      >
        <div className="flex flex-col gap-2 flex-1">
          <ShimmerSkeleton className="h-4 w-44" />
          <ShimmerSkeleton className="h-3 w-28" />
        </div>
        <ShimmerSkeleton className="h-6 w-20 rounded-full" />
        <ShimmerSkeleton className="h-8 w-24 rounded-md" />
      </div>
    ))}
  </div>
);
