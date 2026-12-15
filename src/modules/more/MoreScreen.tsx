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
  const {
    faculty,
    permissions,
    settings,
    auditLogs,
    firestoreConnected,
    unreadCount,
    updateSettings,
    resetDemoState,
    signOut,
  } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();
  const [resetToast, setResetToast] = useState(false);

  const toggleItems: Array<{
    key: keyof typeof settings;
    label: string;
    desc: string;
  }> = [
    {
      key: 'autoSyncEcap',
      label: 'Auto-sync approved sessions',
      desc: 'Queue ECAP delivery immediately after faculty approval',
    },
    {
      key: 'lowConfidenceAlerts',
      label: 'Low-confidence capture alerts',
      desc: 'Notify when classroom frames require manual verification',
    },
    {
      key: 'requireOverrideReason',
      label: 'Mandatory override reason',
      desc: 'Require audit reason for manual attendance changes',
    },
  ];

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

      <main className="flex-1 px-page-margin pt-20 pb-28 flex flex-col gap-lg">
        {/* Identity & Role Summary */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="w-full text-left bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md hover:bg-primary-container/30 transition-colors"
        >
          <div className="flex items-center gap-md min-w-0">
            <span className="w-12 h-12 rounded-full bg-primary-container border border-muted-blue text-on-primary-container inline-flex items-center justify-center font-title text-title-lg shrink-0">
              {faculty.initials}
            </span>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-xs">
                <h1 className="font-title text-title-lg text-on-surface truncate">
                  {faculty.name}
                </h1>
                <Badge variant="status">{faculty.role}</Badge>
              </div>
              <p className="font-label text-label-sm text-on-surface-variant truncate">
                {faculty.department} · {faculty.employeeId}
              </p>
            </div>
          </div>
          <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" />
        </button>

        {/* Reports & Audit Trail (Moved into More) */}
        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            Reports &amp; audit
          </h2>
          <button
            type="button"
            onClick={() => navigate('reports')}
            className="w-full text-left bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md hover:bg-primary-container/40 transition-colors"
          >
            <div className="flex items-center gap-md min-w-0">
              <span className="w-10 h-10 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                <Icon name="bar_chart" className="text-[20px]" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-lg text-on-surface">
                  Attendance reports &amp; audit log
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  CSV export · {auditLogs.length} immutable audit records
                </span>
              </div>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-on-surface-variant shrink-0" />
          </button>
        </section>

        {/* Operational Settings */}
        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            Operational settings
          </h2>
          <div className="bg-surface border border-outline rounded-lg divide-y divide-outline shadow-[0_2px_10px_rgba(18,48,71,0.06)]">
            {toggleItems.map((item) => (
              <label
                key={item.key}
                className="p-lg flex items-center justify-between gap-md cursor-pointer min-h-[56px]"
              >
                <div className="flex flex-col gap-xs min-w-0">
                  <span className="font-label text-label-md text-on-surface">
                    {item.label}
                  </span>
                  <span className="font-caption text-caption text-on-surface-variant text-pretty">
                    {item.desc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings[item.key]}
                  onChange={(e) => updateSettings({ [item.key]: e.target.checked })}
                  className="w-5 h-5 rounded-sm border-muted-blue text-primary focus:ring-primary-blue shrink-0"
                />
              </label>
            ))}
          </div>
        </section>

        {/* RBAC Authorization Scope */}
        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            Role authorization
          </h2>
          <div className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-sm">
            <p className="font-caption text-caption text-on-surface-variant">
              {permissions.scopeLabel}
            </p>
            <div className="grid grid-cols-2 gap-sm pt-xs">
              <div className="flex items-center gap-xs font-caption text-caption">
                <Icon
                  name={permissions.canApproveAttendance ? 'check_circle' : 'block'}
                  className={`text-[16px] ${
                    permissions.canApproveAttendance ? 'text-success' : 'text-on-surface-variant'
                  }`}
                />
                <span>Approve attendance</span>
              </div>
              <div className="flex items-center gap-xs font-caption text-caption">
                <Icon
                  name={permissions.canOnboardStudent ? 'check_circle' : 'block'}
                  className={`text-[16px] ${
                    permissions.canOnboardStudent ? 'text-success' : 'text-on-surface-variant'
                  }`}
                />
                <span>Onboard students</span>
              </div>
              <div className="flex items-center gap-xs font-caption text-caption">
                <Icon
                  name={permissions.canViewAuditLogs ? 'check_circle' : 'block'}
                  className="text-[16px] text-success"
                />
                <span>View audit logs</span>
              </div>
              <div className="flex items-center gap-xs font-caption text-caption">
                <Icon
                  name={permissions.canExportReports ? 'check_circle' : 'block'}
                  className="text-[16px] text-success"
                />
                <span>Export CSV reports</span>
              </div>
            </div>
          </div>
        </section>

        {/* System & Diagnostics */}
        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            System &amp; diagnostics
          </h2>
          <div className="bg-surface border border-outline rounded-lg divide-y divide-outline shadow-[0_2px_10px_rgba(18,48,71,0.06)]">
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                Cloud Firestore (cams-2f532)
              </span>
              <Badge
                variant={firestoreConnected ? 'success' : 'status'}
                icon="cloud_done"
              >
                {firestoreConnected ? 'Live Sync' : 'Local Cache'}
              </Badge>
            </div>
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                ECAP directory sync
              </span>
              <Badge variant="success" icon="verified_user">
                Connected
              </Badge>
            </div>
            <div className="p-lg flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-on-surface">
                App version
              </span>
              <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                SCAMS v2.4 (Production)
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
              Demo sessions, Firestore records, and directory restored.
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
            onClick={async () => {
              await signOut();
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
