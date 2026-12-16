'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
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
  PageHeader,
  PageSkeleton,
  StatusBadge,
  cn,
} from '@/components/ui';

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
      <div className="mx-auto max-w-3xl">
        <PageHeader eyebrow="Onboarding" title="Identity verified" description="You now have access to salary splitting, transfers and wallet movements." />
        <OnboardingSteps current="account" />
        <Card className="overflow-hidden">
          <div className="flex flex-col items-start gap-4 bg-brand-50 p-6 sm:flex-row sm:items-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-brand-700 shadow-sm">
              <BadgeCheck className="h-7 w-7" />
            </span>
            <div className="flex-1">
              <p className="text-lg font-semibold text-ink-950">Approved</p>
              <p className="mt-1 text-sm text-ink-700">
                Your {kyc.idType?.toUpperCase()} is verified and the raw identifier has been removed from our store.
              </p>
            </div>
            <Badge tone="success" dot>KYC approved</Badge>
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-2">
            <div className="rounded-xl bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">Provider</p>
              <p className="mt-1 text-sm font-medium capitalize">{kyc.provider}</p>
            </div>
            <div className="rounded-xl bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">Identifier</p>
              <p className="mt-1 text-sm font-medium tabular-nums">{kyc.maskedIdentifier ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-mist-50 p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">Salary account</p>
              <p className="mt-1 text-sm font-medium">
                {account?.status === 'active'
                  ? `${account.bankName} · ${account.accountNumber}`
                  : account?.status === 'failed'
                    ? account.failureReason ?? 'Provisioning failed'
                    : 'Provisioning in progress'}
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-ink-950/5 p-6 sm:flex-row sm:justify-end">
            <ButtonLink href="/dashboard" variant="secondary">Go to dashboard</ButtonLink>
            <ButtonLink href="/onboarding/salary-account" icon={<ArrowRight className="h-4 w-4" />}>
              {account?.status === 'active' ? 'View salary account' : 'Check account status'}
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        eyebrow="Onboarding"
        title="Verify your identity"
        description="Nigeria: choose BVN or NIN, then complete a selfie check. KYC approval unlocks money movement; configuration stays available before approval."
      />
      <OnboardingSteps current="kyc" />

      {!profileComplete ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
          <div className="text-sm text-amber-950">
            Add your country and phone number first.{' '}
            <Link href="/onboarding" className="font-semibold underline">Go to profile setup</Link>
          </div>
        </div>
      ) : null}

      {(kyc.status === 'rejected' || kyc.status === 'action_required' || kyc.status === 'pending_review') && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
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

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="p-6">
          {error ? (
            <div className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
              {error}
            </div>
          ) : null}
          <fieldset>
            <legend className="text-sm font-semibold text-ink-900">Choose an identifier</legend>
            <p className="mt-1 text-xs text-ink-600">Submit one now. The other can be added later with the provider if required.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(['bvn', 'nin'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setIdType(type)}
                  aria-pressed={idType === type}
                  className={cn(
                    'rounded-xl border p-3 text-left transition',
                    idType === type
                      ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500/20'
                      : 'border-ink-950/10 bg-white hover:border-ink-950/20',
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span className="text-sm font-semibold uppercase">{type}</span>
                    {idType === type ? <CheckCircle2 className="h-4 w-4 text-brand-600" /> : <IdCard className="h-4 w-4 text-ink-600" />}
                  </span>
                  <span className="mt-1 block text-xs text-ink-600">
                    {type === 'bvn' ? 'Bank Verification Number' : 'National Identity Number'}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5">
            <Field
              label={`${idType.toUpperCase()} number`}
              htmlFor="id-number"
              hint="11 digits. Never shown in full and never written to logs."
            >
              <div className="relative">
                <Fingerprint className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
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
            <p className="mt-2 rounded-lg bg-mist-100 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
              Sandbox test values: BVN <span className="font-semibold">22222222222</span> · NIN{' '}
              <span className="font-semibold">70123456789</span>. Never enter real identity data in this assessment.
            </p>
          </div>

          <div className="mt-5">
            <p className="field-label">Liveness selfie</p>
            <SelfieCapture onChange={setSelfie} />
          </div>

          <label className="mt-5 flex items-start gap-2.5 text-sm text-ink-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-ink-950/20"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            <span>
              I consent to identity verification with PaySplit's provider and understand the result is
              used to gate financial features.
            </span>
          </label>

          <Button
            className="mt-6 w-full"
            size="lg"
            onClick={submit}
            loading={submitting}
            disabled={!profileComplete}
            icon={<ShieldCheck className="h-4 w-4" />}
          >
            {submitting ? 'Checking with provider…' : 'Submit verification'}
          </Button>
          <p className="mt-3 text-center text-[11px] text-ink-600">
            Pending review is not approval. Restricted actions stay locked until a provider result
            says otherwise.
          </p>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <ShieldCheck className="h-4 w-4 text-brand-600" />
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
          <Card className="p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <Clock3 className="h-4 w-4 text-brand-600" />
              <p className="text-sm font-semibold">Status</p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-ink-600">Current</span>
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
          <div className="flex items-start gap-2 rounded-xl bg-white p-3 text-[11px] leading-relaxed text-ink-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
            Need help? If the provider is temporarily unavailable, your status stays pending — never
            approved by default.
          </div>
        </div>
      </div>
    </div>
  );
}
