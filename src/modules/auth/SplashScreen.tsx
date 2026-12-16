import React, { useEffect, useState } from 'react';
import { Icon } from '@/design-system/Icon';
import { useRouter } from '@/app/router';

export const SplashScreen: React.FC = () => {
  const { navigate } = useRouter();
  const [stage, setStage] = useState<'init' | 'ecap' | 'ready'>('init');
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStage('ecap'), 800);
    const t2 = window.setTimeout(() => setStage('ready'), 1650);
    const t3 = window.setTimeout(() => setExiting(true), 2350);
    const t4 = window.setTimeout(() => {
      navigate('signin', { replace: true });
    }, 2650);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [navigate]);

  return (
    <div
      className={`flex-1 min-h-[100dvh] w-full bg-surface flex flex-col justify-between px-xl py-xl transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[0.985]' : 'opacity-100 scale-100'
      }`}
    >
      {/* Top institutional readiness badge */}
      <header className="flex items-center justify-center pt-sm splash-enter-1">
        <div
          role="status"
          className="inline-flex items-center gap-xs px-md py-xs rounded-full bg-primary-container text-on-primary-container border border-outline/60"
        >
          <Icon name="verified_user" className="text-[16px] text-primary-blue" />
          <span className="font-label text-label-sm text-on-primary-container">
            Institutional portal
          </span>
        </div>
      </header>

      {/* Center brand & product identity */}
      <main className="flex flex-col items-center text-center gap-xl my-auto py-xl">
        <div className="splash-enter-2 w-full bg-surface border border-outline rounded-lg p-xl shadow-[0_6px_24px_rgba(18,48,71,0.08)] flex items-center justify-center">
          <img
            src="/images/vignan-logo.png"
            alt="Vignan's Institute of Information Technology (Autonomous), Duvvada, Visakhapatnam"
            className="w-full max-w-[280px] h-auto object-contain"
          />
        </div>

        <div className="splash-enter-3 flex flex-col items-center gap-sm">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Classroom attendance management
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-xs">
            Role-based attendance capture, ECAP student verification, and academic review.
          </p>
        </div>

        {/* Smooth animated progress bar & live readiness indicator */}
        <div className="splash-enter-4 w-full max-w-[260px] flex flex-col gap-sm">
          <div className="w-full h-1.5 bg-surface-variant border border-outline rounded-full overflow-hidden">
            <div className="splash-progress-fill h-full bg-primary-blue rounded-full" />
          </div>
          <div className="flex items-center justify-center gap-xs text-on-surface-variant min-h-[20px]">
            {stage === 'ready' ? (
              <>
                <Icon name="check_circle" className="text-[16px] text-success" />
                <span className="font-label text-label-sm text-on-surface">
                  ECAP connection ready
                </span>
              </>
            ) : (
              <>
                <Icon name="sync" className="text-[16px] text-primary-blue animate-spin" />
                <span className="font-label text-label-sm text-on-surface-variant">
                  {stage === 'init'
                    ? 'Initializing portal…'
                    : 'Connecting to ECAP directory…'}
                </span>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Institutional footer */}
      <footer className="splash-enter-4 flex flex-col items-center gap-xs pb-sm text-center">
        <span className="font-caption text-caption text-on-surface-variant">
          Authorized institutional access only
        </span>
        <span className="font-caption text-caption text-on-surface-variant tabular-nums">
          CAMS v2.4 · Visakhapatnam
        </span>
      </footer>
    </div>
  );
};
