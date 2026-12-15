import React from 'react';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileSheet: React.FC<ProfileSheetProps> = ({ open, onClose }) => {
  const { faculty, signOut } = useAppState();
  const { navigate } = useRouter();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#123047]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Faculty profile"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface rounded-t-xl border-t border-outline shadow-xl p-lg flex flex-col gap-lg max-h-[85dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-sm">
          <div className="flex items-center gap-md">
            <span className="w-12 h-12 rounded-full bg-primary-container border border-muted-blue text-on-primary-container inline-flex items-center justify-center font-title text-title-lg">
              {faculty.initials}
            </span>
            <div className="flex flex-col">
              <h2 className="font-title text-title-lg text-on-surface">{faculty.name}</h2>
              <span className="font-label text-label-sm text-on-surface-variant">
                {faculty.role} · {faculty.department}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-variant"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <dl className="bg-surface-variant border border-outline rounded-lg p-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <dt className="font-caption text-caption text-on-surface-variant">Employee ID</dt>
            <dd className="font-label text-label-sm text-on-surface tabular-nums">
              {faculty.employeeId}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-sm">
            <dt className="font-caption text-caption text-on-surface-variant">Authorized sections</dt>
            <dd className="font-label text-label-sm text-on-surface">
              {faculty.assignedSections.join(', ')}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-sm">
            <dt className="font-caption text-caption text-on-surface-variant">ECAP directory</dt>
            <dd className="font-label text-label-sm text-success inline-flex items-center gap-xs">
              <Icon name="cloud_done" className="text-[15px]" />
              Connected
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('more');
            }}
            className="w-full min-h-[48px] px-lg py-sm bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:bg-soft-cyan"
          >
            <Icon name="settings" className="text-[18px]" />
            <span>Device &amp; portal settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              signOut();
              navigate('signin', { replace: true });
            }}
            className="w-full min-h-[48px] px-lg py-sm bg-error-container text-on-surface border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:opacity-90"
          >
            <Icon name="logout" className="text-[18px] text-error" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
