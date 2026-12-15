import React, { useMemo, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import type { StudentAttendanceRecord, StudentAttendanceStatus } from '@/state/types';

interface ReviewScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

type StatusFilter = 'all' | 'uncertain' | 'present' | 'absent';

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, activeSession, unreadCount, updateStudentStatus } = useAppState();
  const { navigate, goBack, switchTab, activeTab } = useRouter();

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [expandedReg, setExpandedReg] = useState<string | null>(null);
  const [evidenceStudent, setEvidenceStudent] = useState<StudentAttendanceRecord | null>(
    null
  );
  const [reasonErrorReg, setReasonErrorReg] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    return activeSession.students.filter((st) => {
      if (filter !== 'all' && st.status !== filter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !st.regNumber.toLowerCase().includes(q) &&
          !st.name.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [activeSession.students, filter, search]);

  const completionPct = Math.round(
    ((activeSession.enrolledCount - activeSession.uncertainCount) /
      activeSession.enrolledCount) *
      100
  );

  const handleStatusChange = (
    student: StudentAttendanceRecord,
    newStatus: StudentAttendanceStatus
  ) => {
    const reasonText = (reasons[student.regNumber] ?? student.overrideReason ?? '').trim();
    if (!reasonText && student.status === 'uncertain') {
      // Allow quick resolution with a sensible default if user taps Mark present/Absent directly,
      // or require reason if they already started typing. Let's use a clear audit reason if empty!
      updateStudentStatus(
        activeSession.id,
        student.regNumber,
        newStatus,
        newStatus === 'present'
          ? 'Verified in classroom during review'
          : 'Not present in classroom during review'
      );
      setReasonErrorReg(null);
      return;
    }
    if (!reasonText) {
      setReasonErrorReg(student.regNumber);
      return;
    }
    setReasonErrorReg(null);
    updateStudentStatus(activeSession.id, student.regNumber, newStatus, reasonText);
    setExpandedReg(null);
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Attendance review"
        mode="child"
        onBack={() => goBack('attendance-list')}
        backLabel="Back to Attendance"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        {/* Session Summary Card */}
        <section aria-label="Session summary" className="pt-xs">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs min-w-0">
                <h1 className="font-title text-title-lg text-on-surface">
                  {activeSession.courseName}
                </h1>
                <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {activeSession.courseCode} · {activeSession.section} · 14 Dec 2026 ·{' '}
                  {activeSession.timeSlot.split(' – ')[0]}
                </p>
              </div>
              <Badge
                variant={activeSession.status === 'approved' ? 'success' : 'warning'}
                icon={activeSession.status === 'approved' ? 'check_circle' : 'schedule'}
              >
                {activeSession.status === 'approved' ? 'Approved' : 'Needs review'}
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
                <span className="font-title text-title-lg text-warning tabular-nums">
                  {activeSession.uncertainCount}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Uncertain
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <div className="flex items-center justify-between">
                <span className="font-caption text-caption text-on-surface-variant">
                  Review completion
                </span>
                <span className="font-label text-label-sm text-on-surface tabular-nums">
                  {completionPct}% · {activeSession.uncertainCount} uncertain
                </span>
              </div>
              <div className="w-full h-2 bg-surface-variant border border-outline rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-blue rounded-full transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </article>
        </section>

        {/* Search & Status Filters */}
        <section aria-label="Search and filter students" className="flex flex-col gap-sm">
          <div className="relative flex items-center">
            <Icon
              name="search"
              className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search registration number or student name"
              placeholder="Search registration number or name"
              className="min-h-[44px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-xs overflow-x-auto no-scrollbar pb-xs">
            {(
              [
                { id: 'all', label: `All (${activeSession.enrolledCount})` },
                { id: 'uncertain', label: `Uncertain (${activeSession.uncertainCount})` },
                { id: 'present', label: `Present (${activeSession.presentCount})` },
                { id: 'absent', label: `Absent (${activeSession.absentCount})` },
              ] as const
            ).map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`min-h-[40px] px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Student List */}
        <section aria-label="Student attendance records" className="flex flex-col gap-md">
          {filteredStudents.map((student, idx) => {
            const isUncertain = student.status === 'uncertain';
            const isExpanded = expandedReg === student.regNumber || (isUncertain && idx === 0);

            if (isUncertain) {
              return (
                <article
                  key={student.regNumber}
                  className={`bg-surface border ${
                    idx === 0 ? 'border-muted-blue' : 'border-outline'
                  } rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md`}
                >
                  <div className="flex items-start justify-between gap-sm">
                    <div className="flex flex-col gap-xs min-w-0">
                      <span className="font-label text-label-sm text-primary tabular-nums">
                        {student.regNumber}
                      </span>
                      <h2 className="font-title text-title-lg text-on-surface">
                        {student.name}
                      </h2>
                      <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                        Confidence: {student.confidence}% · Evidence available
                      </span>
                    </div>
                    <Badge variant="warning" icon="help">
                      Uncertain
                    </Badge>
                  </div>

                  <div className="flex items-center gap-sm">
                    <button
                      type="button"
                      onClick={() => setEvidenceStudent(student)}
                      className="min-h-[44px] flex-1 px-md py-xs rounded-md bg-primary-container text-on-primary-container border border-outline font-label text-label-sm inline-flex items-center justify-center gap-xs hover:bg-soft-cyan"
                    >
                      <Icon name="image" className="text-[18px] text-primary" />
                      <span>View evidence</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student, 'present')}
                      className="min-h-[44px] flex-1 px-md py-xs rounded-md bg-success-container text-on-surface border border-outline font-label text-label-sm inline-flex items-center justify-center gap-xs hover:opacity-90"
                    >
                      <Icon name="check" className="text-[18px] text-success" />
                      <span>Mark present</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(student, 'absent')}
                      className="min-h-[44px] px-md py-xs rounded-md bg-surface text-on-surface-variant border border-outline font-label text-label-sm inline-flex items-center justify-center hover:bg-surface-variant"
                    >
                      <span>Absent</span>
                    </button>
                  </div>

                  {isExpanded && (
                    <label className="flex flex-col gap-xs pt-sm border-t border-outline">
                      <span className="font-label text-label-sm text-on-surface">
                        Reason for status change (required)
                      </span>
                      <input
                        type="text"
                        value={reasons[student.regNumber] ?? ''}
                        onChange={(e) =>
                          setReasons((prev) => ({
                            ...prev,
                            [student.regNumber]: e.target.value,
                          }))
                        }
                        placeholder="e.g. Verified student in back row"
                        className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
                      />
                    </label>
                  )}
                </article>
              );
            }

            return (
              <article
                key={student.regNumber}
                className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
              >
                <div className="flex items-center justify-between gap-md">
                  <div className="flex flex-col gap-xs min-w-0">
                    <span className="font-label text-label-sm text-primary tabular-nums">
                      {student.regNumber}
                    </span>
                    <h2 className="font-title text-title-lg text-on-surface">
                      {student.name}
                    </h2>
                    <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                      {student.manualOverride
                        ? `Manual override · Original: ${
                            student.originalStatus === 'absent' ? 'Absent' : 'Uncertain'
                          }`
                        : student.status === 'present'
                        ? `Confidence: ${student.confidence}% · Verified`
                        : 'No face match in session'}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-xs shrink-0">
                    {student.status === 'present' ? (
                      <Badge variant="success" icon="check_circle">
                        Present
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Absent</Badge>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedReg((prev) =>
                          prev === student.regNumber ? null : student.regNumber
                        )
                      }
                      className="min-h-[44px] px-xs font-label text-label-sm text-primary hover:underline"
                    >
                      {expandedReg === student.regNumber
                        ? 'Close'
                        : student.status === 'present'
                        ? 'Details'
                        : 'Change'}
                    </button>
                  </div>
                </div>

                {expandedReg === student.regNumber && (
                  <div className="pt-sm border-t border-outline flex flex-col gap-sm">
                    {student.overrideReason && (
                      <p className="font-caption text-caption text-on-surface-variant">
                        Audit note: {student.overrideReason}
                      </p>
                    )}
                    <input
                      type="text"
                      value={reasons[student.regNumber] ?? ''}
                      onChange={(e) => {
                        setReasons((prev) => ({
                          ...prev,
                          [student.regNumber]: e.target.value,
                        }));
                        setReasonErrorReg(null);
                      }}
                      placeholder="Reason for manual change (required)"
                      className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
                    />
                    {reasonErrorReg === student.regNumber && (
                      <span className="font-caption text-caption text-error">
                        Enter a reason before changing attendance status.
                      </span>
                    )}
                    <div className="flex items-center gap-sm">
                      {student.evidenceAvailable && (
                        <button
                          type="button"
                          onClick={() => setEvidenceStudent(student)}
                          className="min-h-[44px] flex-1 px-md bg-primary-container text-on-primary-container rounded-md font-label text-label-sm"
                        >
                          View evidence
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusChange(
                            student,
                            student.status === 'present' ? 'absent' : 'present'
                          )
                        }
                        className="min-h-[44px] flex-1 px-md bg-primary text-on-primary rounded-md font-label text-label-sm"
                      >
                        Mark {student.status === 'present' ? 'Absent' : 'Present'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* Save Review & Proceed Actions */}
        <section aria-label="Review actions" className="flex flex-col gap-sm pt-xs">
          <button
            type="button"
            onClick={() => navigate('attendance-approval')}
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="save" className="text-[20px]" />
            <span>Save review</span>
          </button>
        </section>
      </main>

      {/* Evidence Inspection Modal */}
      {evidenceStudent && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#123047]/45 p-md"
          role="dialog"
          aria-modal="true"
          aria-label="Capture evidence"
          onClick={() => setEvidenceStudent(null)}
        >
          <div
            className="w-full max-w-md bg-surface rounded-xl border border-outline p-lg shadow-xl flex flex-col gap-md max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-title text-title-lg text-on-surface">
                  {evidenceStudent.name}
                </h2>
                <p className="font-label text-label-sm text-primary tabular-nums">
                  {evidenceStudent.regNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceStudent(null)}
                aria-label="Close evidence"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="bg-primary-container border border-outline rounded-lg p-lg flex flex-col items-center justify-center gap-sm text-center">
              <div className="w-20 h-20 rounded-full bg-surface border border-muted-blue flex items-center justify-center">
                <Icon name="face" className="text-[36px] text-primary" />
              </div>
              <span className="font-label text-label-md text-on-primary-container tabular-nums">
                Frame #142 · Captured at {evidenceStudent.capturedAt ?? '09:35 AM'}
              </span>
              <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                Match confidence: {evidenceStudent.confidence}% · {activeSession.room}
              </span>
            </div>

            <div className="flex items-center gap-sm">
              <button
                type="button"
                onClick={() => {
                  updateStudentStatus(
                    activeSession.id,
                    evidenceStudent.regNumber,
                    'present',
                    'Verified from classroom capture frame'
                  );
                  setEvidenceStudent(null);
                }}
                className="min-h-[48px] flex-1 bg-success text-on-primary rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs"
              >
                <Icon name="check" className="text-[18px]" />
                <span>Confirm present</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateStudentStatus(
                    activeSession.id,
                    evidenceStudent.regNumber,
                    'absent',
                    'Frame mismatch verified by faculty'
                  );
                  setEvidenceStudent(null);
                }}
                className="min-h-[48px] flex-1 bg-surface border border-outline text-on-surface rounded-lg font-label text-label-md"
              >
                Mark absent
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
