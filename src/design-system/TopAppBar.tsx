import React from 'react';
import { Icon } from './Icon';

interface TopAppBarProps {
  title: string;
  mode: 'root' | 'child' | 'onboarding';
  onBack?: () => void;
  backLabel?: string;
  unreadCount?: number;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onOpenHelp?: () => void;
  initials?: string;
}

export const TopAppBar: React.FC<TopAppBarProps> = ({
  title,
  mode,
  onBack,
  backLabel = 'Back',
  unreadCount = 0,
  onOpenNotifications,
  onOpenProfile,
  onOpenHelp,
  initials = 'RS',
}) => {
  return (
    <header className="sticky top-0 z-30 w-full bg-surface/95 backdrop-blur-sm border-b border-outline px-page-margin h-16 flex items-center justify-between gap-sm shrink-0">
      <div className="flex items-center gap-xs min-w-0">
        {mode === 'root' ? (
          <>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('cams:open-sidebar'))}
              aria-label="Open navigation panel"
              className="md:hidden min-h-[40px] min-w-[40px] -ml-1.5 inline-flex items-center justify-center rounded-lg text-on-surface hover:bg-primary-container transition-colors shrink-0"
            >
              <Icon name="menu" className="text-[22px]" />
            </button>
            <img
              src="/images/vignan-logo.png"
              alt="Vignan's Institute of Information Technology"
              className="h-8 w-auto object-contain shrink-0"
            />
            <span className="h-5 w-px bg-outline shrink-0 mx-xs" aria-hidden="true" />
            <span className="font-title text-title-lg text-on-surface truncate">
              {title}
            </span>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-full text-on-surface hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue shrink-0 transition-colors duration-state-change"
            >
              <Icon name="arrow_back" className="text-[22px]" />
            </button>
            <span className="font-title text-title-lg text-on-surface truncate">
              {title}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-xs shrink-0">
        {mode === 'onboarding' && onOpenHelp ? (
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Onboarding help and policy"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface text-on-surface hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue transition-colors duration-state-change"
          >
            <Icon name="help_outline" className="text-[22px]" />
          </button>
        ) : (
          <>
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label={`Notifications, ${unreadCount} unread`}
                className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-surface text-on-surface hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue transition-colors duration-state-change"
              >
                <Icon name="notifications" className="text-[22px]" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 inline-flex items-center justify-center min-w-4 h-4 px-xs rounded-full bg-primary text-on-primary tabular-nums"
                  >
                    <span className="font-caption text-caption">{unreadCount}</span>
                  </span>
                )}
              </button>
            )}

            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Faculty profile"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
              >
                <span className="w-9 h-9 rounded-full bg-primary-container border border-muted-blue text-on-primary-container inline-flex items-center justify-center">
                  <span className="font-label text-label-sm">{initials}</span>
                </span>
              </button>
            )}
          </>
        )}
      </div>
    </header>
  );
};
