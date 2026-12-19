import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const RegNumberEntryScreen: React.FC = () => {
  const {
    onboardingScope,
    onboardingRegNumber,
    ecapDirectory,
    lookupEcapStudent,
  } = useAppState();
  const { navigate, goBack } = useRouter();

  const [sectionChip, setSectionChip] = useState<string>(onboardingScope.section || 'ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified'>('all');
  const [quickFilter, setQuickFilter] = useState('');

  const normalizedScopeBatch = onboardingScope.batch.replace('-', '–');
  const scopedStudents = ecapDirectory.filter((s) => {
    const deptMatch = !onboardingScope.department || s.department === onboardingScope.department;
    const batchMatch =
      !onboardingScope.batch ||
      s.batch === normalizedScopeBatch ||
      s.batch === onboardingScope.batch;
    const secMatch = sectionChip === 'ALL' || s.section === sectionChip;
    const catMatch =
      statusFilter === 'all' ||
      (statusFilter === 'verified' ? s.faceOnboarded : !s.faceOnboarded);
    if (!deptMatch || !batchMatch || !secMatch || !catMatch) return false;
    if (quickFilter.trim()) {
      const q = quickFilter.trim().toLowerCase();
      return s.regNumber.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
    }
    return true;
  });
  const displayStudents = scopedStudents;

  const [regNumber, setRegNumber] = useState(
    onboardingRegNumber || displayStudents[0]?.regNumber || '24L31A5414'
  );
  const [errorMsg, setErrorMsg] = useState('');

  const validateRegNumber = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return 'Enter the student registration number.';
    if (!/^[A-Za-z0-9]{8,14}$/.test(trimmed)) {
      return 'Check the registration number format and try again.';
    }
    return '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = regNumber.trim().toUpperCase();
    setRegNumber(normalized);
    const msg = validateRegNumber(normalized);
    if (msg) {
      setErrorMsg(msg);
      return;
    }
    setErrorMsg('');
    lookupEcapStudent(normalized);
    navigate('ecap-loading');
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Student lookup"
        mode="onboarding"
        onBack={() => goBack('academic-scope')}
        backLabel="Back to Academic Scope"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <Stepper currentStep={2} />

        {/* Preserved Academic Scope Context */}
        <section
          aria-label="Selected academic scope"
          className="bg-surface border border-outline rounded-lg px-lg py-md flex items-center justify-between gap-sm"
        >
          <div className="flex flex-col gap-xs min-w-0">
            <span className="font-caption text-caption text-on-surface-variant">
              Selected academic scope
            </span>
            <span className="font-label text-label-sm text-on-surface tabular-nums truncate">
              {onboardingScope.department} · {onboardingScope.batch.replace('-', '–')} ·{' '}
              {onboardingScope.section || 'All sections'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('academic-scope')}
            className="min-h-[44px] px-sm rounded-md font-label text-label-sm text-primary hover:bg-primary-container shrink-0"
          >
            Change
          </button>
        </section>

        {/* Heading */}
        <section aria-label="Registration lookup heading" className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Find the student
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            No other student details are required here.
          </p>
        </section>

        {/* Registration Number Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
        >
          <div className="flex flex-col gap-xs">
            <label htmlFor="reg-number" className="font-label text-label-md text-on-surface">
              Student registration number <span className="text-error">*</span>
            </label>
            <div className="relative flex items-center">
              <Icon
                name="badge"
                className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                id="reg-number"
                type="text"
                value={regNumber}
                onChange={(e) => {
                  setRegNumber(e.target.value);
                  if (errorMsg && !validateRegNumber(e.target.value)) {
                    setErrorMsg('');
                  }
                }}
                onBlur={() => setRegNumber((v) => v.trim().toUpperCase())}
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter registration number"
                className="min-h-[48px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant tabular-nums focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              />
            </div>
            <p className="font-caption text-caption text-on-surface-variant">
              Student information will be retrieved from ECAP.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="bg-error-container border border-outline rounded-md p-md flex items-start gap-sm"
            >
              <Icon name="error" className="text-[18px] text-error shrink-0 mt-0.5" />
              <p className="font-label text-label-sm text-on-surface">{errorMsg}</p>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="search" className="text-[20px]" />
            <span>Fetch from ECAP</span>
          </button>
        </form>

        {/* Predefined Students in Scope (Section Filters + 1-Tap Scan & Individual Dashboard) */}
        <section aria-label="Predefined students in scope" className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-title text-title-md text-on-surface">
              Students in selected scope
            </h2>
            <span className="font-caption text-caption text-primary tabular-nums">
              {displayStudents.length} records
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Student verification category"
            className="grid grid-cols-3 gap-xs bg-surface border border-outline rounded-lg p-1"
          >
            {(
              [
                { id: 'all', label: 'All', icon: 'group' },
                { id: 'pending', label: 'Pending', icon: 'schedule' },
                { id: 'verified', label: 'Verified', icon: 'verified' },
              ] as const
            ).map((cat) => {
              const active = statusFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(cat.id)}
                  className={`min-h-[36px] px-xs py-1 rounded-md font-label text-[12px] inline-flex items-center justify-center gap-1 transition-colors ${
                    active
                      ? cat.id === 'verified'
                        ? 'bg-success text-white shadow-sm'
                        : 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-variant'
                  }`}
                >
                  <Icon name={cat.icon} className="text-[15px]" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
            {(['ALL', 'AI&DS-A', 'AI&DS-B', 'AI&DS-C'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionChip(sec)}
                className={`min-h-[34px] px-md py-1 rounded-full font-label text-label-sm whitespace-nowrap transition-colors ${
                  sectionChip === sec
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                }`}
              >
                {sec === 'ALL' ? 'All Sections' : sec}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={quickFilter}
            onChange={(e) => setQuickFilter(e.target.value)}
            placeholder="Filter by roll no or student name…"
            className="min-h-[42px] w-full px-md py-xs bg-surface border border-outline rounded-md font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:outline-none"
          />

          <div className="flex flex-col gap-xs">
            {displayStudents.map((s) => (
              <article
                key={s.regNumber}
                className="bg-surface border border-outline rounded-lg px-md py-sm shadow-[0_1px_6px_rgba(18,48,71,0.05)] flex items-center justify-between gap-sm"
              >
                <div className="min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-xs flex-wrap">
                    <span className="font-mono text-[12px] font-semibold text-primary tabular-nums">
                      {s.regNumber}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-sm font-caption text-[10px] font-medium ${
                        s.faceOnboarded
                          ? 'bg-success-container text-success'
                          : 'bg-warning-container text-warning'
                      }`}
                    >
                      {s.faceOnboarded
                        ? `Enrolled v${s.faceExtraction?.version ?? 1}`
                        : 'Pending Scan'}
                    </span>
                  </div>
                  <p className="font-label text-label-md text-on-surface truncate">{s.name}</p>
                  <p className="font-caption text-[11px] text-on-surface-variant truncate">
                    {s.program} · {s.yearSemester} · {s.batch}
                  </p>
                </div>

                <div className="flex items-center gap-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      lookupEcapStudent(s.regNumber);
                      navigate('student-detail');
                    }}
                    className="min-h-[36px] px-sm rounded-md border border-outline bg-surface-variant text-on-surface font-caption text-[11px] font-medium hover:bg-primary-container transition-colors"
                  >
                    Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegNumber(s.regNumber);
                      lookupEcapStudent(s.regNumber);
                      navigate('ecap-loading');
                    }}
                    className={`min-h-[36px] px-sm rounded-md font-caption text-[11px] font-semibold inline-flex items-center gap-1 transition-opacity ${
                      s.faceOnboarded
                        ? 'bg-primary-container text-primary border border-outline hover:bg-soft-cyan'
                        : 'bg-primary text-on-primary hover:opacity-95'
                    }`}
                  >
                    <Icon name={s.faceOnboarded ? 'refresh' : 'face'} className="text-[14px]" />
                    <span>{s.faceOnboarded ? 'Retake' : 'Scan'}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ECAP Explanation Card */}
        <section
          aria-label="ECAP verification notice"
          className="bg-primary-container border border-outline rounded-lg p-lg flex items-start gap-md"
        >
          <span className="w-10 h-10 rounded-full bg-surface text-primary inline-flex items-center justify-center shrink-0">
            <Icon name="verified_user" className="text-[20px]" />
          </span>
          <div className="flex flex-col gap-xs min-w-0">
            <h2 className="font-label text-label-lg text-on-primary-container">
              Authoritative ECAP lookup
            </h2>
            <p className="font-body text-body-md text-on-primary-container text-pretty">
              Name, program, year, and section are fetched directly from ECAP as read-only
              fields to prevent manual entry errors.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
