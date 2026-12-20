import { Check, Landmark, ScanFace, ShieldCheck, UserRound } from 'lucide-react';
import { cn } from './ui';

export type StepKey = 'profile' | 'kyc' | 'biometrics' | 'account';

const ALL_STEPS: Record<
  StepKey,
  { key: StepKey; label: string; description: string; icon: typeof UserRound }
> = {
  profile: {
    key: 'profile',
    label: 'Profile Basics',
    description: 'Country and phone number',
    icon: UserRound,
  },
  kyc: {
    key: 'kyc',
    label: 'Identity Verification',
    description: 'BVN or NIN details',
    icon: ShieldCheck,
  },
  biometrics: {
    key: 'biometrics',
    label: 'Biometrics Liveness',
    description: 'Selfie match with provider',
    icon: ScanFace,
  },
  account: {
    key: 'account',
    label: 'Salary Account',
    description: 'Dedicated collection account',
    icon: Landmark,
  },
};

export function OnboardingSteps({
  current,
  variant = 'horizontal',
  className,
  steps,
}: {
  current: StepKey;
  variant?: 'horizontal' | 'vertical';
  className?: string;
  steps?: StepKey[];
}) {
  const keys: StepKey[] =
    steps ?? (current === 'account' ? ['profile', 'kyc', 'account'] : ['profile', 'kyc', 'biometrics']);
  const list = keys.map((key) => ALL_STEPS[key]);
  const currentIndex = Math.max(
    0,
    list.findIndex((step) => step.key === current),
  );
  const percent = Math.round(((currentIndex + 1) / list.length) * 100);

  if (variant === 'vertical') {
    // Figma KYC side panel: black check circle for completed steps, brand-500
    // check circle for the active step, grey outlined circle for upcoming ones.
    return (
      <ol
        className={cn('flex flex-col items-center gap-5', className)}
        aria-label="Onboarding progress"
      >
        {list.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          return (
            <li
              key={step.key}
              className="flex flex-col items-center gap-2 text-center"
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={cn(
                  'grid h-5 w-5 place-items-center rounded-full',
                  active
                    ? 'bg-brand-500 text-white'
                    : done
                      ? 'bg-[#0a0a0a] text-white'
                      : 'bg-transparent text-[#9a9ea0] ring-[1.5px] ring-inset ring-[#9a9ea0]',
                )}
                aria-hidden
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
              <span
                className={cn(
                  'block text-[18px] leading-6',
                  active ? 'font-medium text-brand-500' : done ? 'font-normal text-[#7a7d80]' : 'font-normal text-[#9a9ea0]',
                )}
              >
                {step.label}
              </span>
              <span className="sr-only">
                {done ? 'Completed' : active ? 'Current step' : 'Not started'}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  // Figma setup checklist horizontal stepper: 64px icon tiles joined by short
  // connector lines, 14px semibold labels and 12px captions underneath.
  return (
    <section
      className={cn('rounded-[20px] border border-line bg-white px-6 py-5', className)}
      aria-label="Onboarding progress"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[16px] font-semibold text-ink-950">Setup checklist</p>
          <p className="mt-0.5 text-[13px] text-ink-600">
            Step {currentIndex + 1} of {list.length} · {list[currentIndex]?.label}
          </p>
        </div>
        <span className="text-[13px] font-medium tabular-nums text-ink-600">{percent}% complete</span>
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
      <ol className="mt-5 flex flex-wrap items-start gap-x-1 gap-y-4">
        {list.map((step, index) => {
          const done = index < currentIndex;
          const active = index === currentIndex;
          const Icon = step.icon;
          return (
            <li key={step.key} className="flex items-start" aria-current={active ? 'step' : undefined}>
              <div className="flex w-[140px] flex-col items-center gap-2 text-center">
                <span
                  className={cn(
                    'grid h-14 w-14 place-items-center rounded-xl',
                    active
                      ? 'bg-brand-50 text-brand-500 ring-1 ring-brand-200'
                      : done
                        ? 'bg-ink-950 text-white'
                        : 'bg-mist-100 text-ink-400',
                  )}
                  aria-hidden
                >
                  {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </span>
                <span
                  className={cn(
                    'text-[14px] font-semibold leading-tight',
                    active ? 'text-brand-700' : done ? 'text-ink-950' : 'text-ink-500',
                  )}
                >
                  {step.label}
                </span>
                <span className="text-[12px] leading-snug text-ink-600">{step.description}</span>
                <span className="sr-only">
                  {done ? 'Completed' : active ? 'Current step' : 'Not started'}
                </span>
              </div>
              {index < list.length - 1 ? (
                <span
                  className={cn(
                    'mt-7 h-px w-8 shrink-0',
                    index < currentIndex ? 'bg-brand-500' : 'bg-line',
                  )}
                  aria-hidden
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
