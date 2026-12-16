'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Fingerprint,
  IdCard,
  Info,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useKyc, useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import { SelfieCapture } from '@/components/selfie-capture';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  ErrorState,
  Field,
  Input,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

function PageHeading() {
  return (
    <div className="mb-5">
      <h1 className="font-display text-[26px] font-semibold leading-tight text-ink-950 sm:text-[30px]">
        Complete KYC
      </h1>
      <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-xs">
        <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
          Dashboard
        </Link>
        <span className="text-ink-400" aria-hidden>
          /
        </span>
        <span className="text-ink-600" aria-current="page">
          Onboarding
        </span>
      </nav>
    </div>
  );
}

export default function KycPage() {
  const me = useMe();
  const kycQuery = useKyc();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [idType, setIdType] = useState<'bvn' | 'nin'>('bvn');
  const [idNumber, setIdNumber] = useState('');
  const [selfie, setSelfie] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (kycQuery.data?.kyc.idType) setIdType(kycQuery.data.kyc.idType);
  }, [kycQuery.data?.kyc.idType]);

  if (me.isLoading || kycQuery.isLoading) return <PageSkeleton />;
  if (me.isError || kycQuery.isError || !me.data || !kycQuery.data) {
    return <ErrorState onRetry={() => kycQuery.refetch()} />;
  }

  const kyc = kycQuery.data.kyc;
  const account = kycQuery.data.salaryAccount;
  const profileComplete = Boolean(me.data.profile.country && me.data.profile.phone);

  const submit = async () => {
    setError(null);
    if (!profileComplete) {
      setError('Complete your profile (country and phone) first.');
      return;
    }
    if (!/^\d{11}$/.test(idNumber)) {
      setError(`Enter the 11-digit ${idType.toUpperCase()}.`);
      return;
    }
    if (!selfie) {
      setError('Capture or upload a selfie for the liveness match.');
      return;
    }
    if (!consent) {
      setError('Confirm that you consent to identity verification.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.kyc.submit({
        country: me.data.profile.country ?? 'NG',
        idType,
        idNumber,
        selfieImage: selfie,
        consent: true,
      });
      await queryClient.invalidateQueries();
      if (result.kyc.status === 'approved') {
        toast({ kind: 'success', title: 'Identity verified', description: 'Your salary account is being prepared.' });
      } else if (result.kyc.status === 'rejected') {
        toast({ kind: 'error', title: 'Verification not approved', description: result.kyc.failureReason ?? undefined });
      } else {
        toast({ kind: 'info', title: 'Verification pending', description: result.kyc.failureReason ?? undefined });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (kyc.status === 'approved') {
    return (
      <div className="mx-auto max-w-4xl">
        <PageHeading />
        <OnboardingSteps current="account" />
        <Card className="overflow-hidden">
          <div className="relative overflow-hidden border-b border-line bg-gradient-to-b from-brand-50 via-white to-white px-5 py-8 text-center sm:px-8">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(circle_at_50%_0%,rgba(51,167,245,0.18),transparent_65%)]"
              aria-hidden
            />
            <div className="relative mx-auto flex max-w-md flex-col items-center">
              <span className="relative grid h-20 w-20 place-items-center rounded-full bg-gradient-to-b from-brand-400 via-brand-500 to-brand-800 text-white shadow-lg ring-8 ring-brand-50">
                <CheckCircle2 className="h-10 w-10" aria-hidden />
              </span>
              <h2 className="mt-5 font-display text-[26px] font-semibold text-ink-950">
                Identity approved
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-600">
                Your {kyc.idType?.toUpperCase() ?? 'identity'} and liveness check were authenticated by
                the provider.
              </p>
              <Badge tone="success" dot className="mt-3">
                KYC approved
              </Badge>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            <div className="rounded-xl border border-line bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">Provider</p>
              <p className="mt-1 text-sm font-medium capitalize text-ink-950">{kyc.provider}</p>
            </div>
            <div className="rounded-xl border border-line bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">Identifier</p>
              <p className="mt-1 text-sm font-medium tabular-nums text-ink-950">
                {kyc.maskedIdentifier ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-mist-50 p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                Salary account
              </p>
              <p className="mt-1 text-sm font-medium text-ink-950">
                {account?.status === 'active'
                  ? `${account.bankName} · ${account.accountNumber ?? account.accountNumberMasked ?? ''}`
                  : account?.status === 'failed'
                    ? account.failureReason ?? 'Provisioning failed'
                    : 'Provisioning in progress'}
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-line p-5 sm:flex-row sm:justify-end sm:p-6">
            <ButtonLink href="/dashboard" variant="secondary">
              Go to dashboard
            </ButtonLink>
            <ButtonLink href="/onboarding/salary-account" icon={<ArrowRight className="h-4 w-4" />}>
              {account?.status === 'active' ? 'View salary account' : 'Continue to setup checklist'}
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeading />
      <OnboardingSteps current="kyc" />

      {!profileComplete ? (
        <div className="mb-5 flex items-start gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-amber-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div className="text-sm text-amber-950">
            Add your country and phone number first.{' '}
            <Link href="/onboarding" className="font-semibold underline">
              Go to profile setup
            </Link>
          </div>
        </div>
      ) : null}

      {(kyc.status === 'rejected' || kyc.status === 'action_required' || kyc.status === 'pending_review') && (
        <div className="mb-5 flex flex-col gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-amber-700">
              <AlertTriangle className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Current status: {kyc.status.replaceAll('_', ' ')}
              </p>
              <p className="mt-0.5 text-sm text-amber-900">{kyc.failureReason ?? kyc.nextStep}</p>
            </div>
          </div>
          <StatusBadge status={kyc.status} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden border-brand-100 bg-gradient-to-b from-brand-50 to-white p-5 sm:p-6">
            <div className="flex flex-col items-center text-center">
              <span className="relative grid h-24 w-20 place-items-center rounded-[18px] border border-brand-100 bg-white text-brand-500 shadow-sm">
                <IdCard className="h-10 w-10" aria-hidden />
                <span className="absolute -bottom-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-brand-500 text-white ring-4 ring-white">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                </span>
              </span>
              <p className="mt-4 text-sm font-semibold text-ink-950">Identity verification</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                We'll use this number for verification and messages about your account.
              </p>
            </div>
            <OnboardingSteps variant="vertical" current="kyc" className="mt-6" />
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-ink-900">
                <Clock3 className="h-4 w-4 text-brand-600" aria-hidden />
                <p className="text-sm font-semibold">Status</p>
              </div>
              <StatusBadge status={kyc.status} />
            </div>
            {kyc.failureReason ? (
              <p className="mt-3 rounded-lg bg-mist-50 p-2.5 text-xs leading-relaxed text-ink-700">
                {kyc.failureReason}
              </p>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              onClick={async () => {
                await kycQuery.refetch();
                toast({ kind: 'info', title: 'Status refreshed' });
              }}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh status
            </Button>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden />
              <p className="text-sm font-semibold">How the check works</p>
            </div>
            <ol className="mt-3 space-y-3 text-xs leading-relaxed text-ink-600">
              {[
                'We send the selfie to the provider for a liveness check.',
                'The provider matches it against the photo on file for your BVN/NIN.',
                'Your full number is encrypted only long enough to provision the payment account, then wiped.',
                'Approved, pending, action-required and rejected are shown exactly as the provider reports.',
              ].map((item, index) => (
                <li key={item} className="flex gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700">
                    {index + 1}
                  </span>
                  {item}
                </li>
              ))}
            </ol>
          </Card>

          <div className="flex items-start gap-2 rounded-xl border border-line bg-white p-3 text-[11px] leading-relaxed text-ink-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden />
            Need help? If the provider is temporarily unavailable, your status stays pending — never
            approved by default.
          </div>
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1 text-sm font-medium text-ink-700 hover:text-brand-600"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
            >
              Skip step <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          {error ? (
            <div
              className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <div className="mt-5 text-center">
            <h2 className="font-display text-2xl font-semibold text-ink-950">Verify your identity</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink-600">
              Choose BVN or NIN, then complete a liveness selfie. KYC approval unlocks money movement;
              configuration stays available before approval.
            </p>
          </div>

          <fieldset className="mt-6">
            <legend className="text-sm font-semibold text-ink-950">
              Select identity verification method <span className="text-danger" aria-hidden>*</span>
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {(['bvn', 'nin'] as const).map((type) => {
                const selected = idType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setIdType(type)}
                    aria-pressed={selected}
                    className={cn(
                      'flex items-start gap-3 rounded-xl border p-3.5 text-left transition',
                      selected
                        ? 'border-ink-950 bg-white ring-1 ring-ink-950'
                        : 'border-line bg-white hover:border-ink-300',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                        selected ? 'border-[5px] border-ink-950' : 'border-ink-300',
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-950">
                        {type.toUpperCase()}
                        {selected ? (
                          <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden />
                        ) : (
                          <IdCard className="h-4 w-4 text-ink-400" aria-hidden />
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-600">
                        {type === 'bvn' ? 'Bank Verification Number' : 'National Identity Number'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-5">
            <Field
              label={`${idType.toUpperCase()} number`}
              htmlFor="id-number"
              hint="11 digits. Never shown in full and never written to logs."
            >
              <div className="relative">
                <Fingerprint
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                  aria-hidden
                />
                <Input
                  id="id-number"
                  inputMode="numeric"
                  autoComplete="off"
                  className="pl-10 text-lg tracking-[0.18em]"
                  maxLength={11}
                  value={idNumber}
                  onChange={(event) => setIdNumber(event.target.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder={idType === 'bvn' ? '22222222222' : '70123456789'}
                />
              </div>
            </Field>
            <p className="mt-2 rounded-lg border border-line bg-mist-50 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
              Sandbox test values: BVN <span className="font-semibold">22222222222</span> · NIN{' '}
              <span className="font-semibold">70123456789</span>. Never enter real identity data in this assessment.
            </p>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink-950">Biometrics liveness</p>
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                Required
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-600">
              Take a live selfie or upload one. It is used only for the provider match.
            </p>
            <div className="mt-3">
              <SelfieCapture onChange={setSelfie} />
            </div>
          </div>

          <label className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-mist-50/60 p-3 text-sm text-ink-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-500"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>
              I consent to identity verification with PaySplit's provider and understand the result is
              used to gate financial features.
            </span>
          </label>

          <Button
            className="mt-5 w-full"
            size="lg"
            onClick={submit}
            loading={submitting}
            disabled={!profileComplete}
            icon={<ShieldCheck className="h-4 w-4" />}
          >
            {submitting ? 'Checking with provider…' : 'Submit for verification'}
          </Button>
          <p className="mt-3 text-center text-[11px] text-ink-600">
            Pending review is not approval. Restricted actions stay locked until a provider result
            says otherwise.
          </p>
        </Card>
      </div>
    </div>
  );
}
