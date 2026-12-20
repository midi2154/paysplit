'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/components/ui';

export type KycStep = 'profile' | 'kyc' | 'biometrics';

const STEPS: { key: KycStep; label: string }[] = [
  { key: 'profile', label: 'Profile Basics' },
  { key: 'kyc', label: 'Identity Verification' },
  { key: 'biometrics', label: 'Biometrics Liveness' },
];

export function MobileKycProgress({ current }: { current: KycStep }) {
  const [expanded, setExpanded] = useState(false);
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.key === current),
  );

  return (
    <div className="mobile-card p-3">
      <div className="flex items-center justify-between gap-3">
        <ol
          className="flex items-center gap-1"
          aria-label="Profile verification progress"
        >
          {STEPS.map((step, index) => {
            const reached = index <= currentIndex;
            const isCurrent = index === currentIndex;
            return (
              <li
                key={step.key}
                className="flex items-center gap-1"
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-full',
                    reached ? 'bg-brand-700 text-white' : 'bg-ink-300 text-white',
                  )}
                  aria-hidden
                >
                  <Check className="h-4 w-4" />
                </span>
                {index < STEPS.length - 1 ? (
                  <span
                    className={cn(
                      'h-0.5 w-[26px] rounded-full',
                      index < currentIndex ? 'bg-brand-500' : 'bg-ink-200',
                    )}
                    aria-hidden
                  />
                ) : null}
                <span className="sr-only">
                  {step.label}:{' '}
                  {index < currentIndex
                    ? 'completed'
                    : isCurrent
                      ? 'current step'
                      : 'not started'}
                </span>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          aria-controls="mobile-kyc-steps"
          aria-label={expanded ? 'Hide verification steps' : 'Show verification steps'}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-white text-ink-700 transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
        >
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')}
            aria-hidden
          />
        </button>
      </div>

      {expanded ? (
        <ol
          id="mobile-kyc-steps"
          className="mt-3 space-y-2 border-t border-line/70 pt-3"
          aria-label="Verification steps"
        >
          {STEPS.map((step, index) => {
            const done = index < currentIndex;
            const active = index === currentIndex;
            return (
              <li
                key={step.key}
                className="flex items-center gap-2.5 text-sm"
                aria-current={active ? 'step' : undefined}
              >
                <span
                  className={cn(
                    'grid h-5 w-5 place-items-center rounded-full text-[10px] font-semibold',
                    active
                      ? 'bg-brand-700 text-white'
                      : done
                        ? 'bg-ink-950 text-white'
                        : 'bg-ink-100 text-ink-600',
                  )}
                  aria-hidden
                >
                  {done ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <span
                  className={cn(
                    active ? 'font-semibold text-ink-950' : 'text-ink-700',
                  )}
                >
                  {step.label}
                </span>
                <span className="ml-auto text-xs text-ink-600">
                  {done ? 'Completed' : active ? 'Current' : 'Next'}
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
