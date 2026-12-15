import React from 'react';
import { Icon } from './Icon';

interface StepperProps {
  currentStep: 1 | 2 | 3 | 4 | 5;
}

const STEPS = [
  { step: 1, label: 'Scope' },
  { step: 2, label: 'Student' },
  { step: 3, label: 'Consent' },
  { step: 4, label: 'Scan' },
  { step: 5, label: 'Finish' },
] as const;

export const Stepper: React.FC<StepperProps> = ({ currentStep }) => {
  return (
    <nav
      aria-label="Onboarding progress"
      className="bg-surface border border-outline rounded-lg px-sm py-sm"
    >
      <ol className="flex items-center justify-between gap-1">
        {STEPS.map((item) => {
          const isCompleted = item.step < currentStep;
          const isCurrent = item.step === currentStep;
          return (
            <li
              key={item.step}
              className="flex items-center gap-1 shrink-0"
            >
              {isCompleted ? (
                <span className="w-5 h-5 rounded-full bg-success-container text-success inline-flex items-center justify-center shrink-0">
                  <Icon name="check" className="text-[13px]" />
                </span>
              ) : isCurrent ? (
                <span className="w-5 h-5 rounded-full bg-primary text-on-primary inline-flex items-center justify-center font-caption text-[11px] font-semibold tabular-nums shrink-0">
                  {item.step}
                </span>
              ) : (
                <span className="w-5 h-5 rounded-full bg-surface-variant border border-muted-blue text-on-surface-variant inline-flex items-center justify-center font-caption text-[11px] tabular-nums shrink-0">
                  {item.step}
                </span>
              )}
              <span
                className={`text-[11px] sm:text-[12px] leading-tight truncate ${
                  isCurrent
                    ? 'font-semibold text-primary'
                    : isCompleted
                    ? 'font-medium text-on-surface'
                    : 'font-normal text-on-surface-variant'
                }`}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
