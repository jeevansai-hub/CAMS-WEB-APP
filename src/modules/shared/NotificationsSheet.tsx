import React from 'react';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface NotificationsSheetProps {
  open: boolean;
  onClose: () => void;
}

export const NotificationsSheet: React.FC<NotificationsSheetProps> = ({ open, onClose }) => {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    selectSession,
  } = useAppState();
  const { navigate } = useRouter();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#123047]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface rounded-t-xl border-t border-outline shadow-xl p-lg flex flex-col gap-md max-h-[80dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <h2 className="font-title text-title-lg text-on-surface">Notifications</h2>
            {unreadCount > 0 && (
              <span className="px-sm py-0.5 rounded-full bg-primary-container text-primary font-label text-label-sm tabular-nums">
                {unreadCount} new
              </span>
            )}
          </div>
          <div className="flex items-center gap-xs">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="min-h-[44px] px-sm font-label text-label-sm text-primary hover:underline"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-variant"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-sm overflow-y-auto no-scrollbar pb-sm">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                if (n.targetSessionId) selectSession(n.targetSessionId);
                if (n.targetRoute) navigate(n.targetRoute);
                onClose();
              }}
              className={`w-full text-left p-md rounded-lg border transition-colors flex items-start gap-md ${
                n.unread
                  ? 'bg-primary-container/60 border-muted-blue'
                  : 'bg-surface border-outline hover:bg-surface-variant'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                  n.unread ? 'bg-primary' : 'bg-outline'
                }`}
              />
              <div className="flex flex-col gap-xs min-w-0 flex-1">
                <div className="flex items-start justify-between gap-sm">
                  <span className="font-label text-label-md text-on-surface">{n.title}</span>
                  <span className="font-caption text-caption text-on-surface-variant shrink-0">
                    {n.timeLabel}
                  </span>
                </div>
                <p className="font-caption text-caption text-on-surface-variant text-pretty">
                  {n.detail}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
