import { Check, Landmark, ShieldCheck, UserRound } from 'lucide-react';
import { cn } from './ui';

type StepKey = 'profile' | 'kyc' | 'account';

const steps: {
  key: StepKey;
  label: string;
  description: string;
  icon: typeof UserRound;
}[] = [
  { key: 'profile', label: 'Profile basics', description: 'Country and phone number', icon: UserRound },
  { key: 'kyc', label: 'Identity verification', description: 'BVN or NIN plus liveness', icon: ShieldCheck },
  { key: 'account', label: 'Salary account', description: 'Dedicated collection account', icon: Landmark },
];

export function OnboardingSteps({
  current,
  variant = 'horizontal',
  className,
}: {
  current: StepKey;
  variant?: 'horizontal' | 'vertical';
  className?: string;
}) {
  const currentIndex = Math.max(
    0,
    steps.findIndex((step) => step.key === current),
  );
  const percent = Math.round(((currentIndex + 1) / steps.length) * 100);

  if (variant === 'vertical') {
    return (
      <ol className={cn('space-y-0', className)} aria-label="Onboarding progress">
        {steps.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step.key}
              className="relative flex gap-3 pb-6 last:pb-0"
              aria-current={active ? 'step' : undefined}
            >
              {index < steps.length - 1 ? (
                <span
                  className="absolute left-4 top-9 h-[calc(100%-1.25rem)] w-px bg-line"
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  'relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
                  done
                    ? 'bg-ink-950 text-white'
                    : active
                      ? 'bg-brand-500 text-white shadow-sm'
                      : 'bg-white text-ink-400 ring-1 ring-ink-200',
                )}
                aria-hidden
              >
                {done || active ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className="min-w-0 pt-0.5">
                <span
                  className={cn(
                    'block text-sm font-semibold',
                    active ? 'text-brand-600' : done ? 'text-ink-950' : 'text-ink-600',
                  )}
                >
                  {step.label}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">
                  {step.description}
                </span>
                <span className="sr-only">
                  {done ? 'Completed' : active ? 'Current step' : 'Not started'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <section
      className={cn('mb-6 rounded-[20px] border border-line bg-white p-4 sm:p-5', className)}
      aria-label="Onboarding progress"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink-950">Setup checklist</p>
          <p className="mt-0.5 text-xs text-ink-600">
            Step {currentIndex + 1} of {steps.length} · {steps[currentIndex].label}
          </p>
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-600">{percent}% complete</span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Onboarding progress: ${percent}%`}
      >
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ol className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {steps.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          const Icon = step.icon;
          return (
            <li
              key={step.key}
              className={cn(
                'flex items-start gap-3 rounded-xl border p-3',
                active ? 'border-brand-200 bg-brand-50/50' : 'border-line bg-white',
              )}
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                  done || active ? 'bg-brand-500 text-white' : 'bg-mist-100 text-ink-400',
                )}
                aria-hidden
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    'flex flex-wrap items-center gap-1.5 text-sm font-semibold',
                    active ? 'text-brand-800' : done ? 'text-ink-950' : 'text-ink-600',
                  )}
                >
                  {step.label}
                  {active ? (
                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700 ring-1 ring-brand-200">
                      Current
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">
                  {step.description}
                </span>
                <span className="sr-only">
                  {done ? 'Completed' : active ? 'Current step' : 'Not started'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
