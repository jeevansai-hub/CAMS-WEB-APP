import React, { useEffect, useMemo, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import { getPresignedReadUrls } from '@/services/storageService';

interface StudentsDirectoryScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

type StudentsPageTab = 'onboard' | 'directory';

export const StudentsDirectoryScreen: React.FC<StudentsDirectoryScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const {
    faculty,
    ecapDirectory,
    permissions,
    unreadCount,
    lookupEcapStudent,
    selectEcapStudent,
  } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();

  const [pageTab, setPageTab] = useState<StudentsPageTab>('onboard');
  const [onboardCategory, setOnboardCategory] = useState<'all' | 'pending' | 'verified'>('all');
  const [onboardSearch, setOnboardSearch] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'onboarded'>('all');
  const [sectionFilter, setSectionFilter] = useState<'all' | 'AI&DS-A' | 'AI&DS-B' | 'AI&DS-C'>('all');
  const [freshThumbs, setFreshThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    const keys: string[] = [];
    for (const st of ecapDirectory) {
      if (!st.faceOnboarded || !st.faceExtraction) continue;
      for (const f of st.faceExtraction.frames) {
        if (f.r2Key || f.storageProvider === 'r2' || st.faceExtraction.storageProvider === 'r2') {
          keys.push(f.r2Key || f.storagePath);
        }
      }
    }
    if (keys.length === 0) return;
    let active = true;
    void getPresignedReadUrls(keys.slice(0, 20), 604800).then((map) => {
      if (active && Object.keys(map).length > 0) setFreshThumbs(map);
    });
    return () => {
      active = false;
    };
  }, [ecapDirectory]);

  const onboardTabStudents = useMemo(() => {
    const q = onboardSearch.trim().toLowerCase();
    return ecapDirectory.filter((s) => {
      if (sectionFilter !== 'all' && s.section !== sectionFilter) return false;
      if (onboardCategory === 'pending' && s.faceOnboarded) return false;
      if (onboardCategory === 'verified' && !s.faceOnboarded) return false;
      if (
        q &&
        !s.regNumber.toLowerCase().includes(q) &&
        !s.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [ecapDirectory, sectionFilter, onboardCategory, onboardSearch]);

  const pendingStudents = useMemo(
    () =>
      ecapDirectory.filter(
        (s) => !s.faceOnboarded && (sectionFilter === 'all' || s.section === sectionFilter)
      ),
    [ecapDirectory, sectionFilter]
  );
  const totalPendingCount = useMemo(
    () => ecapDirectory.filter((s) => !s.faceOnboarded).length,
    [ecapDirectory]
  );
  const onboardedCount = ecapDirectory.length - totalPendingCount;

  const filteredDirectory = useMemo(() => {
    return ecapDirectory.filter((st) => {
      if (sectionFilter !== 'all' && st.section !== sectionFilter) return false;
      if (filter === 'pending' && st.faceOnboarded) return false;
      if (filter === 'onboarded' && !st.faceOnboarded) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          st.name.toLowerCase().includes(q) ||
          st.regNumber.toLowerCase().includes(q) ||
          st.section.toLowerCase().includes(q) ||
          (st.department ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ecapDirectory, filter, sectionFilter, search]);

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Students"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin py-lg flex flex-col gap-lg">
        {/* Two Separate Pages Switcher: Onboard | Directory */}
        <div
          role="tablist"
          aria-label="Students sections"
          className="grid grid-cols-2 gap-xs bg-surface border border-outline rounded-xl p-xs shadow-[0_2px_10px_rgba(18,48,71,0.05)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={pageTab === 'onboard'}
            onClick={() => setPageTab('onboard')}
            className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs transition-colors ${
              pageTab === 'onboard'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            <Icon name="person_add" className="text-[18px]" />
            <span>Onboard</span>
            {totalPendingCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                  pageTab === 'onboard'
                    ? 'bg-white/20 text-white'
                    : 'bg-warning-container text-warning'
                }`}
              >
                {totalPendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={pageTab === 'directory'}
            onClick={() => setPageTab('directory')}
            className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs transition-colors ${
              pageTab === 'directory'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            <Icon name="groups" className="text-[18px]" />
            <span>Directory</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                pageTab === 'directory'
                  ? 'bg-white/20 text-white'
                  : 'bg-primary-container text-primary'
              }`}
            >
              {ecapDirectory.length}
            </span>
          </button>
        </div>

        {pageTab === 'onboard' ? (
          /* PAGE 1: STUDENT ONBOARDING LANDING */
          <div className="screen-transition flex flex-col gap-lg">
            {/* Hero Onboarding Card */}
            <article className="bg-surface border border-outline rounded-xl p-lg shadow-[0_6px_24px_rgba(18,48,71,0.06)] flex flex-col gap-md">
              <div className="flex items-start justify-between gap-sm">
                <div className="flex flex-col gap-xs">
                  <Badge variant="status" icon="verified_user">
                    ECAP + 3-Angle Face KYC
                  </Badge>
                  <h1 className="font-headline text-headline-lg text-on-surface pt-xs">
                    Student onboarding
                  </h1>
                  <p className="font-body text-body-sm text-on-surface-variant text-pretty">
                    Verify student records from ECAP and capture 3-angle PNG poses with
                    single-face &amp; orientation validation.
                  </p>
                </div>
              </div>

              {/* Quick Stats Strip */}
              <div className="grid grid-cols-3 gap-sm bg-surface-variant border border-outline rounded-lg p-md text-center">
                <div className="flex flex-col">
                  <span className="font-stats text-title-xl text-primary tabular-nums">
                    {ecapDirectory.length}
                  </span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Total
                  </span>
                </div>
                <div className="flex flex-col border-x border-outline">
                  <span className="font-stats text-title-xl text-success tabular-nums">
                    {onboardedCount}
                  </span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Verified
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-stats text-title-xl text-warning tabular-nums">
                    {pendingStudents.length}
                  </span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Pending
                  </span>
                </div>
              </div>

              {permissions.canOnboardStudent ? (
                <button
                  type="button"
                  onClick={() => navigate('academic-scope')}
                  className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm shadow-[0_4px_14px_rgba(0,95,204,0.2)] hover:opacity-95 transition-opacity"
                >
                  <Icon name="person_add" className="text-[20px]" />
                  <span>Start new onboarding</span>
                  <Icon name="arrow_forward" className="text-[19px]" />
                </button>
              ) : (
                <div className="bg-warning-container border border-outline rounded-md p-md flex items-center gap-sm">
                  <Icon name="lock" className="text-[18px] text-warning shrink-0" />
                  <span className="font-label text-label-sm text-on-surface">
                    Read-only role ({faculty.role}): onboarding disabled.
                  </span>
                </div>
              )}
            </article>

            {/* Compact Capability Highlights */}
            <section className="grid grid-cols-3 gap-sm">
              <div className="bg-surface border border-outline rounded-lg p-md flex flex-col items-center text-center gap-xs">
                <span className="w-9 h-9 rounded-full bg-success-container text-success inline-flex items-center justify-center">
                  <Icon name="verified_user" className="text-[18px]" />
                </span>
                <span className="font-label text-[12px] text-on-surface">ECAP Sync</span>
              </div>
              <div className="bg-surface border border-outline rounded-lg p-md flex flex-col items-center text-center gap-xs">
                <span className="w-9 h-9 rounded-full bg-primary-container text-primary inline-flex items-center justify-center">
                  <Icon name="360" className="text-[18px]" />
                </span>
                <span className="font-label text-[12px] text-on-surface">3-Angle PNG</span>
              </div>
              <div className="bg-surface border border-outline rounded-lg p-md flex flex-col items-center text-center gap-xs">
                <span className="w-9 h-9 rounded-full bg-primary-container text-primary-blue inline-flex items-center justify-center">
                  <Icon name="face_retouching_natural" className="text-[18px]" />
                </span>
                <span className="font-label text-[12px] text-on-surface">1-Face Guard</span>
              </div>
            </section>

            {/* Onboarding Queue with Category Filters (Pending | Verified | All) */}
            <section className="flex flex-col gap-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-lg text-on-surface">
                  {onboardCategory === 'verified'
                    ? `Verified enrollments (${onboardTabStudents.length})`
                    : onboardCategory === 'all'
                    ? `All students (${onboardTabStudents.length})`
                    : `Pending face onboarding (${onboardTabStudents.length})`}
                </h2>
                <button
                  type="button"
                  onClick={() => setPageTab('directory')}
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  Open directory
                </button>
              </div>

              {/* Clean Segmented Category Filter: All | Pending | Verified */}
              <div
                role="tablist"
                aria-label="Onboarding status category"
                className="grid grid-cols-3 gap-xs bg-surface border border-outline rounded-lg p-1 shadow-[0_1px_6px_rgba(18,48,71,0.04)]"
              >
                {(
                  [
                    { id: 'all', label: `All (${ecapDirectory.length})`, icon: 'group' },
                    { id: 'pending', label: `Pending (${totalPendingCount})`, icon: 'schedule' },
                    { id: 'verified', label: `Verified (${onboardedCount})`, icon: 'verified' },
                  ] as const
                ).map((cat) => {
                  const active = onboardCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setOnboardCategory(cat.id)}
                      className={`min-h-[38px] px-xs py-1 rounded-md font-label text-[12px] inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                        active
                          ? cat.id === 'verified'
                            ? 'bg-success text-white shadow-sm'
                            : 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:bg-surface-variant'
                      }`}
                    >
                      <Icon name={cat.icon} className="text-[15px] shrink-0" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All Sections' },
                    { id: 'AI&DS-A', label: 'AI&DS-A' },
                    { id: 'AI&DS-B', label: 'AI&DS-B' },
                    { id: 'AI&DS-C', label: 'AI&DS-C' },
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectionFilter(sec.id)}
                    className={`min-h-[34px] px-md py-1 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                      sectionFilter === sec.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={onboardSearch}
                onChange={(e) => setOnboardSearch(e.target.value)}
                placeholder="Search roll no or student name in section…"
                className="min-h-[42px] w-full px-md py-xs bg-surface border border-outline rounded-md font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:outline-none"
              />

              {onboardTabStudents.length === 0 ? (
                <div className="bg-surface border border-outline rounded-lg p-xl text-center flex flex-col items-center gap-xs">
                  <Icon
                    name={onboardCategory === 'verified' ? 'verified' : 'check_circle'}
                    className="text-[28px] text-success"
                  />
                  <span className="font-title text-title-lg text-on-surface">
                    {onboardCategory === 'verified'
                      ? 'No verified students in this section yet'
                      : 'All students onboarded'}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {onboardCategory === 'verified'
                      ? 'Complete a 3-angle face scan to see verified enrollments here.'
                      : 'Every student in your assigned scope is verified.'}
                  </span>
                </div>
              ) : (
                onboardTabStudents.map((student) => (
                  <article
                    key={student.regNumber}
                    className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex items-center justify-between gap-md"
                  >
                    <div className="flex flex-col gap-xs min-w-0">
                      <div className="flex items-center gap-xs flex-wrap">
                        <span className="font-mono text-label-sm text-primary tabular-nums">
                          {student.regNumber}
                        </span>
                        {student.faceOnboarded && (
                          <span className="px-1.5 py-0.5 rounded-sm bg-success-container text-success font-caption text-[10px] font-semibold">
                            Verified · v{student.faceExtraction?.version ?? 1}
                          </span>
                        )}
                      </div>
                      <h3 className="font-title text-title-lg text-on-surface truncate">
                        {student.name}
                      </h3>
                      <span className="font-caption text-caption text-on-surface-variant">
                        {student.section} · {student.program}
                      </span>
                    </div>

                    <div className="flex items-center gap-xs shrink-0">
                      {student.faceOnboarded && (
                        <button
                          type="button"
                          onClick={() => {
                            selectEcapStudent(student.regNumber);
                            navigate('student-detail');
                          }}
                          className="min-h-[40px] px-sm bg-surface-variant border border-outline text-on-surface rounded-lg font-label text-label-sm inline-flex items-center gap-xs hover:bg-primary-container"
                        >
                          <Icon name="folder_open" className="text-[16px]" />
                          <span>View</span>
                        </button>
                      )}
                      {permissions.canOnboardStudent && (
                        <button
                          type="button"
                          onClick={() => {
                            lookupEcapStudent(student.regNumber);
                            navigate('ecap-record');
                          }}
                          className={`min-h-[40px] px-md rounded-lg font-label text-label-sm inline-flex items-center gap-xs shrink-0 transition-colors ${
                            student.faceOnboarded
                              ? 'bg-primary-container text-primary border border-outline hover:bg-soft-cyan'
                              : 'bg-primary text-on-primary hover:opacity-95'
                          }`}
                        >
                          <Icon
                            name={student.faceOnboarded ? 'refresh' : 'photo_camera'}
                            className="text-[17px]"
                          />
                          <span>{student.faceOnboarded ? 'Retake' : 'Scan'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        ) : (
          /* PAGE 2: STUDENT DIRECTORY */
          <div className="screen-transition flex flex-col gap-lg">
            <section className="flex items-center justify-between gap-sm">
              <div className="flex flex-col gap-xs">
                <h1 className="font-headline text-headline-lg text-on-surface">
                  Student directory
                </h1>
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {onboardedCount} verified · {totalPendingCount} pending
                </p>
              </div>
              {permissions.canOnboardStudent && (
                <button
                  type="button"
                  onClick={() => setPageTab('onboard')}
                  className="min-h-[44px] px-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-sm inline-flex items-center gap-xs shrink-0"
                >
                  <Icon name="person_add" className="text-[18px]" />
                  <span>Onboard</span>
                </button>
              )}
            </section>

            <section className="flex flex-col gap-sm">
              <div className="relative flex items-center">
                <Icon
                  name="search"
                  className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search roll no, name, or department"
                  className="min-h-[46px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-lg font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All Sections' },
                    { id: 'AI&DS-A', label: 'AI&DS-A (69)' },
                    { id: 'AI&DS-B', label: 'AI&DS-B (70)' },
                    { id: 'AI&DS-C', label: 'AI&DS-C (71)' },
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectionFilter(sec.id)}
                    className={`min-h-[34px] px-md py-1 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                      sectionFilter === sec.id
                        ? 'bg-primary-blue text-on-primary'
                        : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: `All (${ecapDirectory.length})` },
                    { id: 'onboarded', label: `Verified (${onboardedCount})` },
                    { id: 'pending', label: `Pending (${totalPendingCount})` },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`min-h-[38px] px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                      filter === chip.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-sm">
              {filteredDirectory.map((student) => (
                <article
                  key={student.regNumber}
                  className="bg-surface border border-outline rounded-xl p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
                >
                  <div className="flex items-start justify-between gap-md">
                    <div className="flex flex-col gap-xs min-w-0">
                      <span className="font-mono text-label-sm text-primary tabular-nums">
                        {student.regNumber}
                      </span>
                      <h2 className="font-title text-title-lg text-on-surface truncate">
                        {student.name}
                      </h2>
                      <span className="font-caption text-caption text-on-surface-variant">
                        {student.section} · {student.program} · {student.batch}
                      </span>
                    </div>

                    {student.faceOnboarded ? (
                      <Badge variant="success" icon="check_circle">
                        Onboarded · v{student.faceExtraction?.version ?? 1}
                      </Badge>
                    ) : (
                      <Badge variant="warning" icon="schedule">
                        Pending
                      </Badge>
                    )}
                  </div>

                  {/* Mini 3-PNG Thumbnail Strip for Onboarded Students */}
                  {student.faceOnboarded && student.faceExtraction && (
                    <div className="flex items-center justify-between gap-sm pt-sm border-t border-outline/70">
                      <div className="flex items-center gap-xs">
                        {student.faceExtraction.frames.map((frame) => {
                          const fKey = frame.r2Key || frame.storagePath;
                          return (
                            <img
                              key={frame.angle}
                              src={
                                freshThumbs[fKey] ??
                                frame.presignedGetUrl ??
                                frame.storageUrl ??
                                frame.dataUrl
                              }
                              alt={frame.label}
                              className="w-10 h-10 rounded-sm object-cover border border-outline"
                            />
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            selectEcapStudent(student.regNumber);
                            navigate('student-detail');
                          }}
                          className="min-h-[40px] px-sm bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-sm inline-flex items-center gap-xs hover:bg-soft-cyan"
                        >
                          <Icon name="folder_open" className="text-[16px]" />
                          <span>View PNGs</span>
                        </button>
                        {permissions.canOnboardStudent && (
                          <button
                            type="button"
                            onClick={() => {
                              lookupEcapStudent(student.regNumber);
                              navigate('ecap-record');
                            }}
                            className="min-h-[40px] px-sm bg-surface border border-outline text-primary rounded-lg font-label text-label-sm inline-flex items-center gap-xs hover:bg-primary-container"
                          >
                            <Icon name="refresh" className="text-[16px]" />
                            <span>Retake</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {!student.faceOnboarded && permissions.canOnboardStudent && (
                    <div className="flex justify-end pt-sm border-t border-outline/70">
                      <button
                        type="button"
                        onClick={() => {
                          lookupEcapStudent(student.regNumber);
                          navigate('ecap-record');
                        }}
                        className="min-h-[40px] px-md bg-primary text-on-primary rounded-lg font-label text-label-sm inline-flex items-center gap-xs"
                      >
                        <Icon name="photo_camera" className="text-[16px]" />
                        <span>Start face scan</span>
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          </div>
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
