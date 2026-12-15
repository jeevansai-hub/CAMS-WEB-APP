import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface ApprovalScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const ApprovalScreen: React.FC<ApprovalScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, activeSession, permissions, unreadCount, approveSession } =
    useAppState();
  const { navigate, goBack, switchTab, activeTab } = useRouter();

  const alreadyApproved = activeSession.status === 'approved';
  const [confirmed, setConfirmed] = useState(alreadyApproved);

  const handleApprove = () => {
    if (!confirmed || alreadyApproved) return;
    approveSession(activeSession.id);
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Attendance approval"
        mode="child"
        onBack={() => goBack('attendance-review')}
        backLabel="Back to Attendance review"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-20 pb-24 flex flex-col gap-lg">
        {/* Session Summary Card */}
        <section aria-label="Session summary" className="pt-xs">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs min-w-0">
                <h1 className="font-title text-title-lg text-on-surface text-balance">
                  {activeSession.courseName}
                </h1>
                <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {activeSession.courseCode} · {activeSession.section} · {activeSession.room}
                </p>
                <p className="font-caption text-caption text-on-surface-variant tabular-nums">
                  {activeSession.dateLabel} · {activeSession.timeSlot}
                </p>
              </div>
              <Badge
                variant={alreadyApproved ? 'success' : 'status'}
                icon={alreadyApproved ? 'check_circle' : 'task_alt'}
              >
                {alreadyApproved ? 'Approved' : 'Reviewed'}
              </Badge>
            </header>

            <div className="grid grid-cols-3 gap-sm bg-surface border border-outline rounded-md p-sm text-center">
              <div className="flex flex-col">
                <span className="font-title text-title-lg text-success tabular-nums">
                  {activeSession.presentCount}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Present
                </span>
              </div>
              <div className="flex flex-col border-x border-outline">
                <span className="font-title text-title-lg text-on-surface tabular-nums">
                  {activeSession.absentCount}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Absent
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-title text-title-lg text-on-surface-variant tabular-nums">
                  {activeSession.uncertainCount}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Uncertain
                </span>
              </div>
            </div>

            <dl className="flex flex-col gap-sm pt-sm border-t border-outline">
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-md text-on-surface-variant">
                  Total students
                </dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.enrolledCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-md text-on-surface-variant">
                  Manually changed records
                </dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.manualChangesCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <dt className="font-body text-body-md text-on-surface-variant">
                  Unresolved records
                </dt>
                <dd
                  className={`font-label text-label-md tabular-nums ${
                    activeSession.uncertainCount === 0 ? 'text-success' : 'text-warning'
                  }`}
                >
                  {activeSession.uncertainCount}
                </dd>
              </div>
            </dl>
          </article>
        </section>

        {/* Sync & Audit Summary Card */}
        <section aria-label="Sync destination and audit notice">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <div className="flex items-center justify-between gap-sm">
              <div className="flex flex-col gap-xs min-w-0">
                <h2 className="font-label text-label-md text-on-surface">
                  Sync destination
                </h2>
                <p className="font-caption text-caption text-on-surface-variant">
                  ECAP Institutional Attendance
                </p>
              </div>
              <Badge
                variant={alreadyApproved ? 'success' : 'neutral'}
                icon={alreadyApproved ? 'cloud_done' : 'cloud_upload'}
              >
                {alreadyApproved ? 'Queued for ECAP' : 'Ready to sync'}
              </Badge>
            </div>

            <div className="bg-primary-container border border-outline rounded-md p-md flex items-start gap-sm">
              <Icon name="verified_user" className="text-[20px] text-primary shrink-0 mt-0.5" />
              <p className="font-body text-body-md text-on-primary-container text-pretty">
                Approved attendance records are locked for official reporting. Original system
                results and manual override reasons remain preserved in the audit history.
              </p>
            </div>
          </article>
        </section>

        {/* Confirmation Checkbox */}
        {!alreadyApproved && (
          <section aria-label="Final confirmation">
            <label
              htmlFor="confirm-approval"
              className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-start gap-md cursor-pointer min-h-[44px] focus-within:ring-2 focus-within:ring-primary-blue"
            >
              <span className="min-w-[44px] min-h-[44px] -m-2 inline-flex items-center justify-center shrink-0">
                <input
                  id="confirm-approval"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="w-5 h-5 rounded-sm border-muted-blue text-primary focus:ring-primary-blue focus:ring-offset-0"
                />
              </span>
              <span className="font-body text-body-md text-on-surface text-pretty">
                I confirm that I reviewed this attendance session and the information is
                accurate to the best of my knowledge.
              </span>
            </label>
          </section>
        )}

        {/* Approval Success Banner */}
        {alreadyApproved && (
          <section
            aria-live="polite"
            className="bg-success-container border border-outline rounded-lg p-lg flex items-start gap-sm"
          >
            <Icon name="check_circle" className="text-[22px] text-success shrink-0 mt-0.5" />
            <div className="flex flex-col gap-xs">
              <h2 className="font-label text-label-lg text-on-surface">
                Attendance approved
              </h2>
              <p className="font-body text-body-md text-on-surface text-pretty">
                Session {activeSession.courseCode} ({activeSession.section}) has been locked
                and queued for ECAP sync.
              </p>
            </div>
          </section>
        )}

        {/* Primary & Secondary Actions */}
        <section aria-label="Approval actions" className="flex flex-col gap-sm">
          {!alreadyApproved && !permissions.canApproveAttendance && (
            <div
              role="status"
              className="bg-warning-container border border-outline rounded-md p-md flex items-start gap-sm"
            >
              <Icon name="lock" className="text-[18px] text-warning shrink-0 mt-0.5" />
              <p className="font-label text-label-sm text-on-surface">
                Read-only role ({faculty.role}): attendance approval requires Faculty or HOD authorization.
              </p>
            </div>
          )}
          {!alreadyApproved ? (
            <button
              type="button"
              disabled={!confirmed || !permissions.canApproveAttendance}
              onClick={handleApprove}
              className={`w-full min-h-[52px] px-xl py-md rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change ${
                confirmed && permissions.canApproveAttendance
                  ? 'bg-primary text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2'
                  : 'bg-muted-blue text-on-surface opacity-60 cursor-not-allowed'
              }`}
            >
              <Icon name="verified" className="text-[20px]" />
              <span>Approve attendance</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('attendance-list', { replace: true })}
              className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95"
            >
              <Icon name="done_all" className="text-[20px]" />
              <span>Back to attendance list</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('attendance-review')}
            className="w-full min-h-[48px] px-xl py-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:bg-soft-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="arrow_back" className="text-[20px]" />
            <span>Return to review</span>
          </button>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
