import React from 'react';

interface MobileShellProps {
  children: React.ReactNode;
  bgClass?: string;
  isAuthScreen?: boolean;
}

/**
 * Genuine responsive multi-viewport shell:
 * - Full-width fluid on mobile phones (< 768px)
 * - Full-width enterprise portal (up to 1440px) with collapsible left sidebar on tablet/desktop
 * - Centered compact card width on Splash / Sign-In screens
 */
export const MobileShell: React.FC<MobileShellProps> = ({
  children,
  bgClass = 'bg-surface-variant',
  isAuthScreen = false,
}) => {
  if (isAuthScreen) {
    return (
      <div className="min-h-[100dvh] w-full bg-surface-variant flex flex-col items-center">
        <div
          className={`w-full max-w-md min-h-[100dvh] ${bgClass} text-on-surface flex flex-col overflow-x-clip sm:border-x sm:border-outline/70 sm:shadow-[0_0_24px_rgba(18,48,71,0.05)]`}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-[100dvh] w-full ${bgClass} text-on-surface flex flex-col overflow-x-clip`}>
      <div className="w-full max-w-[1440px] mx-auto min-h-[100dvh] flex flex-row">
        {children}
      </div>
    </div>
  );
};
