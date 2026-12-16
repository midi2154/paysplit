import { Check } from 'lucide-react';
import { cn } from './ui';

const steps = [
  { key: 'profile', label: 'Profile' },
  { key: 'kyc', label: 'Identity' },
  { key: 'account', label: 'Salary account' },
];

export function OnboardingSteps({ current }: { current: 'profile' | 'kyc' | 'account' }) {
  const currentIndex = steps.findIndex((step) => step.key === current);
  return (
    <ol className="mb-8 flex items-center gap-2 text-xs font-semibold" aria-label="Onboarding progress">
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li key={step.key} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px]',
                done
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : active
                    ? 'border-brand-600 bg-white text-brand-700'
                    : 'border-ink-950/15 bg-white text-ink-600',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
            </span>
            <span className={cn(active || done ? 'text-ink-900' : 'text-ink-600')}>{step.label}</span>
            {index < steps.length - 1 ? (
              <span className={cn('h-px flex-1', done ? 'bg-brand-500' : 'bg-ink-950/10')} aria-hidden />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
