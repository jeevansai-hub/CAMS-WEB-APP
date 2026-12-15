import React from 'react';

interface MobileShellProps {
  children: React.ReactNode;
  bgClass?: string;
}

/**
 * Genuine responsive mobile-first web shell.
 * Fills 100% width/height on any mobile device or browser mobile viewport,
 * and centers cleanly at max-w-md (448px) on larger screens with zero fake device chrome.
 */
export const MobileShell: React.FC<MobileShellProps> = ({
  children,
  bgClass = 'bg-surface-variant',
}) => {
  return (
    <div className="min-h-[100dvh] w-full bg-surface-variant flex flex-col items-center">
      <div
        className={`w-full max-w-md min-h-[100dvh] ${bgClass} text-on-surface flex flex-col overflow-x-hidden sm:border-x sm:border-outline/70 sm:shadow-[0_0_24px_rgba(18,48,71,0.05)]`}
      >
        {children}
      </div>
    </div>
  );
};
