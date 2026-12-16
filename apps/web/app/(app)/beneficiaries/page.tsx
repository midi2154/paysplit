'use client';

import Link from 'next/link';
import { ArrowRight, Plus, UserRound, Users } from 'lucide-react';
import { CATEGORY_LABELS } from '@paysplit/shared';
import { useBeneficiaries } from '@/lib/hooks';
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  StatusBadge,
} from '@/components/ui';

export default function BeneficiariesPage() {
  const beneficiaries = useBeneficiaries();
  return (
    <div>
      <PageHeader
        title="Beneficiaries"
        description="External recipients for your salary transfers. Account numbers are masked by default and validated with the bank."
        actions={
          <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
            Add beneficiary
          </ButtonLink>
        }
      />
      {beneficiaries.isLoading ? (
        <PageSkeleton />
      ) : beneficiaries.isError ? (
        <ErrorState onRetry={() => beneficiaries.refetch()} />
      ) : beneficiaries.data!.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No beneficiaries saved"
          description="Add the people or businesses you pay regularly. Creating a beneficiary does not initiate a transfer."
          action={
            <ButtonLink href="/beneficiaries/new" icon={<Plus className="h-4 w-4" />}>
              Add your first beneficiary
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {beneficiaries.data!.map((beneficiary) => (
            <Card key={beneficiary.id} className="flex flex-col p-5 transition hover:border-brand-200">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-950 text-sm font-semibold text-white">
                  {beneficiary.name.slice(0, 2).toUpperCase()}
                </span>
                {beneficiary.rule ? (
                  <StatusBadge status={beneficiary.rule.status} />
                ) : (
                  <Badge tone="neutral">No rule</Badge>
                )}
              </div>
              <Link href={`/beneficiaries/${beneficiary.id}`} className="mt-4 block">
                <h2 className="text-base font-semibold">{beneficiary.name}</h2>
                <p className="text-xs capitalize text-ink-600">
                  {CATEGORY_LABELS[beneficiary.category] ?? beneficiary.category}
                </p>
              </Link>
              <div className="mt-4 rounded-xl bg-mist-50 p-3 text-sm">
                <p className="font-medium">{beneficiary.bankName}</p>
                <p className="mt-0.5 tabular-nums text-ink-600">{beneficiary.accountNumberMasked}</p>
                <p className="mt-1 truncate text-xs text-ink-600">{beneficiary.accountName}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-ink-950/5 pt-4 text-xs text-ink-600">
                <span>{beneficiary.rule ? 'Rule configured' : 'No split rule'}</span>
                <Link href={`/beneficiaries/${beneficiary.id}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
                  Open <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
      <div className="mt-5 flex items-start gap-2 rounded-2xl bg-white p-4 text-xs leading-relaxed text-ink-600">
        <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        Beneficiary transfers are external and reconciled with the provider. Uncertain outcomes stay
        pending until confirmed — never silently marked failed or retried blindly.
      </div>
    </div>
  );
}
