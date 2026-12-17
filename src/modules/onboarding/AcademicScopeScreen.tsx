import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const AcademicScopeScreen: React.FC = () => {
  const { onboardingScope, setOnboardingScope } = useAppState();
  const { navigate, goBack } = useRouter();

  const [department, setDepartment] = useState(onboardingScope.department);
  const [batch, setBatch] = useState(onboardingScope.batch);
  const [program, setProgram] = useState(onboardingScope.program);
  const [semester, setSemester] = useState(onboardingScope.semester);
  const [section, setSection] = useState(onboardingScope.section);
  const [validationError, setValidationError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!department || !batch) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    setOnboardingScope({ department, batch, program, semester, section });
    navigate('reg-entry');
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Academic scope"
        mode="onboarding"
        onBack={() => goBack('onboarding-entry')}
        backLabel="Back to Onboarding Entry"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <Stepper currentStep={1} />

        {/* Heading */}
        <section aria-label="Scope heading" className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Select academic scope
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Confirm the department and batch before looking up a student registration number.
          </p>
        </section>

        {/* Scope Form */}
        <section aria-label="Academic scope form" className="flex flex-col gap-lg">
          <div className="bg-primary-container border border-outline rounded-md px-md py-sm flex items-start gap-sm">
            <Icon name="verified_user" className="text-[18px] text-primary shrink-0 mt-0.5" />
            <p className="font-caption text-caption text-on-primary-container text-pretty">
              Showing only departments, batches, and sections assigned to your account.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
          >
            {/* Department */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="scope-department" className="font-label text-label-md text-on-surface">
                Department <span className="text-error">*</span>
              </label>
              <select
                id="scope-department"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setValidationError(false);
                }}
                className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                <option value="CSE">Computer Science &amp; Engg. (CSE)</option>
                <option value="ECE">Electronics &amp; Comm. Engg. (ECE)</option>
                <option value="IT">Information Technology (IT)</option>
                <option value="AIDS">AI &amp; Data Science (AI&amp;DS)</option>
              </select>
              <p className="font-caption text-caption text-on-surface-variant">
                Preselected from your assigned department scope.
              </p>
            </div>

            {/* Academic Year or Batch */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="scope-batch" className="font-label text-label-md text-on-surface">
                Academic year or batch <span className="text-error">*</span>
              </label>
              <select
                id="scope-batch"
                value={batch}
                onChange={(e) => {
                  setBatch(e.target.value);
                  setValidationError(false);
                }}
                className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                <option value="">Select academic year or batch</option>
                <option value="2022-2026">2022–2026 Batch</option>
                <option value="2023-2027">2023–2027 Batch</option>
                <option value="2024-2028">2024–2028 Batch</option>
              </select>
            </div>

            {/* Program */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="scope-program" className="font-label text-label-md text-on-surface">
                Program{' '}
                <span className="font-caption text-caption text-on-surface-variant">
                  (Optional)
                </span>
              </label>
              <select
                id="scope-program"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                <option value="">All authorized programs</option>
                <option value="BTech-CSE">B.Tech — CSE</option>
                <option value="BTech-ECE">B.Tech — ECE</option>
                <option value="BTech-IT">B.Tech — IT</option>
                <option value="BTech-AIDS">B.Tech — AI &amp; DS</option>
                <option value="MTech">M.Tech — Postgraduate</option>
              </select>
            </div>

            {/* Year or Semester */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="scope-semester" className="font-label text-label-md text-on-surface">
                Year or semester{' '}
                <span className="font-caption text-caption text-on-surface-variant">
                  (Optional)
                </span>
              </label>
              <select
                id="scope-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                <option value="">All assigned semesters</option>
                <option value="IV-VII">IV Year · Semester VII</option>
                <option value="III-VI">III Year · Semester VI</option>
                <option value="III-V">III Year · Semester V</option>
                <option value="II-III">II Year · Semester III</option>
                <option value="I-I">I Year · Semester I</option>
              </select>
            </div>

            {/* Section */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="scope-section" className="font-label text-label-md text-on-surface">
                Section{' '}
                <span className="font-caption text-caption text-on-surface-variant">
                  (Optional)
                </span>
              </label>
              <select
                id="scope-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                <option value="">All assigned sections</option>
                <option value="AI&DS-A">Section AI&amp;DS-A</option>
                <option value="AI&DS-B">Section AI&amp;DS-B</option>
                <option value="AI&DS-C">Section AI&amp;DS-C</option>
                <option value="CSE-A">Section CSE-A</option>
                <option value="CSE-B">Section CSE-B</option>
                <option value="CSE-C">Section CSE-C</option>
              </select>
            </div>

            {validationError && (
              <div
                role="alert"
                className="bg-error-container border border-outline rounded-md p-md flex items-start gap-sm"
              >
                <Icon name="error" className="text-[18px] text-error shrink-0 mt-0.5" />
                <p className="font-label text-label-sm text-on-surface">
                  Select both a department and an academic year or batch to continue.
                </p>
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
            >
              <span>Continue to student lookup</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
