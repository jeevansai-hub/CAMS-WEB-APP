import React from 'react';
import { Icon } from '@/design-system/Icon';
import { useRouter } from '@/app/router';

export const SplashScreen: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface flex flex-col justify-between px-xl py-xl">
      {/* Top institutional readiness badge */}
      <header className="flex items-center justify-center pt-sm">
        <div
          role="status"
          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary-container text-on-primary-container"
        >
          <Icon name="verified_user" className="text-[16px] text-primary-blue" />
          <span className="font-label text-label-sm text-on-primary-container">
            Institutional portal
          </span>
        </div>
      </header>

      {/* Center brand & product identity */}
      <main className="flex flex-col items-center text-center gap-xl my-auto py-xl">
        <div className="w-full bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-center">
          <img
            src="/images/vignan-logo.png"
            alt="Vignan's Institute of Information Technology (Autonomous), Duvvada, Visakhapatnam"
            className="w-full max-w-[280px] h-auto object-contain"
          />
        </div>

        <div className="flex flex-col items-center gap-sm">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Classroom attendance management
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-xs">
            Role-based attendance capture, ECAP student verification, and academic review.
          </p>
        </div>

        {/* Subtle progress bar indicating session & ECAP readiness */}
        <div className="w-full max-w-[260px] flex flex-col gap-sm">
          <div className="w-full h-1.5 bg-surface-variant border border-outline rounded-full overflow-hidden">
            <div className="w-full h-full bg-primary-blue rounded-full" />
          </div>
          <div className="flex items-center justify-center gap-xs text-on-surface-variant">
            <Icon name="check_circle" className="text-[16px] text-success" />
            <span className="font-label text-label-sm text-on-surface-variant">
              ECAP connection ready
            </span>
          </div>
        </div>
      </main>

      {/* Primary entry action & institutional footer */}
      <footer className="flex flex-col items-center gap-lg pb-sm">
        <button
          type="button"
          onClick={() => navigate('signin')}
          className="w-full min-h-[48px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change ease-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 active:scale-[0.99]"
        >
          <span>Continue to sign in</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </button>

        <div className="flex flex-col items-center gap-xs text-center">
          <span className="font-caption text-caption text-on-surface-variant">
            Authorized institutional access only
          </span>
          <span className="font-caption text-caption text-on-surface-variant tabular-nums">
            SCAMS v2.4 · Visakhapatnam
          </span>
        </div>
      </footer>
    </div>
  );
};
