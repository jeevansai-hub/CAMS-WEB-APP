import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface MoreScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const MoreScreen: React.FC<MoreScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, unreadCount, resetDemoState, signOut } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();
  const [resetToast, setResetToast] = useState(false);

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="More"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center gap-md">
          <span className="w-12 h-12 rounded-full bg-primary-container border border-muted-blue text-on-primary-container inline-flex items-center justify-center font-title text-title-lg shrink-0">
            {faculty.initials}
          </span>
          <div className="flex flex-col min-w-0">
            <h1 className="font-title text-title-lg text-on-surface truncate">
              {faculty.name}
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant">
              {faculty.department} · {faculty.employeeId}
            </p>
          </div>
        </article>

        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            System &amp; diagnostics
          </h2>
          <div className="bg-surface border border-outline rounded-lg divide-y divide-outline shadow-[0_2px_10px_rgba(18,48,71,0.06)]">
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                ECAP directory sync
              </span>
              <Badge variant="success" icon="cloud_done">
                Connected
              </Badge>
            </div>
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                Camera capture engine
              </span>
              <Badge variant="success" icon="photo_camera">
                Ready
              </Badge>
            </div>
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                App version
              </span>
              <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                SCAMS v2.4 (Android Web)
              </span>
            </div>
          </div>
        </section>

        {resetToast && (
          <div
            role="status"
            className="bg-success-container border border-outline rounded-lg p-md flex items-center gap-sm"
          >
            <Icon name="check_circle" className="text-[20px] text-success" />
            <span className="font-label text-label-sm text-on-surface">
              Demo sessions and directory restored to initial state.
            </span>
          </div>
        )}

        <section className="flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => {
              resetDemoState();
              setResetToast(true);
            }}
            className="w-full min-h-[48px] px-lg bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:bg-soft-cyan"
          >
            <Icon name="restart_alt" className="text-[20px]" />
            <span>Reset demo data</span>
          </button>

          <button
            type="button"
            onClick={() => {
              signOut();
              navigate('signin', { replace: true });
            }}
            className="w-full min-h-[48px] px-lg bg-error-container text-on-surface border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:opacity-90"
          >
            <Icon name="logout" className="text-[20px] text-error" />
            <span>Sign out</span>
          </button>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
