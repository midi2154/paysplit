'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronRight,
  Coins,
  Landmark,
  PiggyBank,
  Split,
  Users,
} from 'lucide-react';
import { cn } from '@/components/ui';

interface ChecklistItem {
  key: string;
  label: string;
  caption: string;
  done: boolean;
  href: string;
  icon: typeof Coins;
}

export function SetupChecklist({
  profileComplete,
  salaryAccountStatus,
  walletCount,
  beneficiaryCount,
  ruleCount,
  salaryAnchorId = 'salary-account',
}: {
  profileComplete: boolean;
  salaryAccountStatus: string | null | undefined;
  walletCount: number;
  beneficiaryCount: number;
  ruleCount: number;
  salaryAnchorId?: string;
}) {
  const items: ChecklistItem[] = [
    {
      key: 'income',
      label: 'Income',
      caption: profileComplete ? 'Salary info saved' : 'Add salary info',
      done: profileComplete,
      href: '/onboarding',
      icon: Coins,
    },
    {
      key: 'source',
      label: 'Payroll Source',
      caption:
        salaryAccountStatus === 'active'
          ? 'Account active'
          : salaryAccountStatus === 'failed'
            ? 'Provisioning failed'
            : salaryAccountStatus === 'pending'
              ? 'Provisioning in progress'
              : 'Provision salary account',
      done: salaryAccountStatus === 'active',
      href: `#${salaryAnchorId}`,
      icon: Landmark,
    },
    {
      key: 'wallets',
      label: 'Wallets',
      caption:
        walletCount > 0
          ? `${walletCount} wallet${walletCount === 1 ? '' : 's'}`
          : 'Create first wallet',
      done: walletCount > 0,
      href: walletCount > 0 ? '/wallets' : '/wallets/new',
      icon: PiggyBank,
    },
    {
      key: 'recipients',
      label: 'Recipients',
      caption:
        beneficiaryCount > 0
          ? `${beneficiaryCount} recipient${beneficiaryCount === 1 ? '' : 's'}`
          : 'Add first recipient',
      done: beneficiaryCount > 0,
      href: beneficiaryCount > 0 ? '/beneficiaries' : '/beneficiaries/new',
      icon: Users,
    },
    {
      key: 'rules',
      label: 'Rules',
      caption: ruleCount > 0 ? `${ruleCount} rule${ruleCount === 1 ? '' : 's'}` : 'Create split rule',
      done: ruleCount > 0,
      href: ruleCount > 0 ? '/rules' : '/rules/new',
      icon: Split,
    },
  ];

  const completed = items.filter((item) => item.done).length;
  const percent = Math.round((completed / items.length) * 100);

  const renderIcon = (item: ChecklistItem, index: number) => {
    const Icon = item.icon;
    return (
      <span
        className={cn(
          'relative grid h-10 w-10 shrink-0 place-items-center rounded-xl',
          item.done ? 'bg-brand-50 text-brand-700' : 'bg-mist-100 text-ink-500',
        )}
        aria-hidden
      >
        <Icon className="h-5 w-5" />
        {item.done ? (
          <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-brand-600 text-white">
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
          </span>
        ) : (
          <span className="absolute -left-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-white text-[9px] font-bold text-ink-600 ring-1 ring-line">
            {index + 1}
          </span>
        )}
      </span>
    );
  };

  const renderLink = (
    item: ChecklistItem,
    className: string,
    children: ReactNode,
  ) => {
    if (item.href.startsWith('#')) {
      return (
        <a href={item.href} className={className}>
          {children}
        </a>
      );
    }
    return (
      <Link href={item.href} className={className}>
        {children}
      </Link>
    );
  };

  return (
    <section
      className="rounded-2xl border border-line bg-white p-4 sm:p-5"
      aria-label="Setup checklist"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink-950">Setup checklist</h2>
          <p className="mt-0.5 text-sm text-ink-600">
            Complete these steps to activate automated payroll distribution.
          </p>
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-600">
          {completed} of {items.length} complete · {percent}%
        </span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Setup checklist progress: ${percent}%`}
      >
        <div
          className="h-full rounded-full bg-brand-600 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Desktop stepper */}
      <ol className="mt-4 hidden gap-2 md:grid md:grid-cols-5">
        {items.map((item, index) => (
          <li key={item.key}>
            {renderLink(
              item,
              cn(
                'flex h-full flex-col items-center gap-2 rounded-xl border p-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                item.done
                  ? 'border-brand-200 bg-brand-50/50'
                  : 'border-line bg-white hover:border-brand-200 hover:bg-brand-50/30',
              ),
              <>
                {renderIcon(item, index)}
                <span className="block text-sm font-semibold text-ink-950">{item.label}</span>
                <span className="block text-[11px] leading-snug text-ink-600">{item.caption}</span>
                <span className="sr-only">{item.done ? 'Completed' : 'Pending'}</span>
              </>,
            )}
          </li>
        ))}
      </ol>

      {/* Mobile list */}
      <ol className="mt-4 space-y-2 md:hidden">
        {items.map((item, index) => (
          <li key={item.key}>
            {renderLink(
              item,
              'flex items-center gap-3 rounded-xl border border-line bg-white p-3 transition hover:bg-mist-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
              <>
                {renderIcon(item, index)}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-950">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-ink-600">{item.caption}</span>
                  <span className="sr-only">{item.done ? 'Completed' : 'Pending'}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-brand-700">
                  {item.done ? 'Done' : 'Set up'}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
              </>,
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
