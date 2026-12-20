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
import {
  normalisePhone,
  phoneSchema,
  type KycVerification,
  type MeResponse,
  type SalaryAccount,
} from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import { SelfieCapture } from '@/components/selfie-capture';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Field,
  Input,
  Select,
  StatusBadge,
  cn,
} from '@/components/ui';
import { COUNTRIES, dialFor } from '@/components/settings/mobile-ui';

type Step = 'profile' | 'kyc' | 'biometrics';

export function DesktopKyc({
  data,
  kyc,
  salaryAccount,
  refetchKyc,
}: {
  data: MeResponse;
  kyc: KycVerification;
  salaryAccount: SalaryAccount | null;
  refetchKyc: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const profileComplete = Boolean(data.profile.country && data.profile.phone);

  const [step, setStep] = useState<Step>(profileComplete ? 'kyc' : 'profile');
  const [country, setCountry] = useState(data.profile.country ?? 'NG');
  const [phone, setPhone] = useState(data.profile.phone ?? '');
  const [idType, setIdType] = useState<'bvn' | 'nin'>(kyc.idType ?? 'bvn');
  const [idNumber, setIdNumber] = useState('');
  const [selfie, setSelfie] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setCountry(data.profile.country ?? 'NG');
    setPhone(data.profile.phone ?? '');
  }, [data.profile.country, data.profile.phone]);

  useEffect(() => {
    if (kyc.idType) setIdType(kyc.idType);
  }, [kyc.idType]);

  if (kyc.status === 'approved') {
    return (
      <div className="hidden lg:block">
        <div className="mb-5">
          <h1 className="font-display text-[24px] font-normal leading-8 text-ink-950">
            Complete KYC
          </h1>
          <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-sm">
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
        <OnboardingSteps current="account" />
        <Card className="mx-auto max-w-4xl overflow-hidden">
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
                Your {kyc.idType?.toUpperCase() ?? 'identity'} and liveness check were
                authenticated by the provider.
              </p>
              <Badge tone="success" dot className="mt-3">
                KYC approved
              </Badge>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
            <div className="rounded-xl border border-line bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                Provider
              </p>
              <p className="mt-1 text-sm font-medium capitalize text-ink-950">{kyc.provider}</p>
            </div>
            <div className="rounded-xl border border-line bg-mist-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                Identifier
              </p>
              <p className="mt-1 text-sm font-medium tabular-nums text-ink-950">
                {kyc.maskedIdentifier ?? '—'}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-mist-50 p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-600">
                Salary account
              </p>
              <p className="mt-1 text-sm font-medium text-ink-950">
                {salaryAccount?.status === 'active'
                  ? `${salaryAccount.bankName} · ${salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked ?? ''}`
                  : salaryAccount?.status === 'failed'
                    ? salaryAccount.failureReason ?? 'Provisioning failed'
                    : 'Provisioning in progress'}
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-line p-5 sm:flex-row sm:justify-end sm:p-6">
            <ButtonLink href="/dashboard" variant="secondary">
              Go to dashboard
            </ButtonLink>
            <ButtonLink href="/onboarding/salary-account" icon={<ArrowRight className="h-4 w-4" />}>
              {salaryAccount?.status === 'active'
                ? 'View salary account'
                : 'Continue to setup checklist'}
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const saveProfile = async () => {
    setProfileError(null);
    const parsed = phoneSchema(country).safeParse(phone);
    if (!parsed.success) {
      setProfileError('Enter a valid phone number for the selected country.');
      return;
    }
    setSavingProfile(true);
    try {
      await api.profile.update({
        country,
        phone: normalisePhone(country, phone),
        timezone: data.profile.timezone ?? 'Africa/Lagos',
      });
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Profile basics saved' });
      setStep('kyc');
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const continueIdentity = () => {
    setIdentityError(null);
    if (!/^\d{11}$/.test(idNumber)) {
      setIdentityError(`Enter the 11-digit ${idType.toUpperCase()}.`);
      return;
    }
    setStep('biometrics');
  };

  const submit = async () => {
    setSubmitError(null);
    if (!profileComplete) {
      setSubmitError('Complete your profile (country and phone) first.');
      return;
    }
    if (!/^\d{11}$/.test(idNumber)) {
      setSubmitError(`Enter the 11-digit ${idType.toUpperCase()}.`);
      return;
    }
    if (!selfie) {
      setSubmitError('Capture or upload a selfie for the liveness match.');
      return;
    }
    if (!consent) {
      setSubmitError('Confirm that you consent to identity verification.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await api.kyc.submit({
        country: data.profile.country ?? 'NG',
        idType,
        idNumber,
        selfieImage: selfie,
        consent: true,
      });
      await queryClient.invalidateQueries();
      if (result.kyc.status === 'approved') {
        toast({
          kind: 'success',
          title: 'Identity verified',
          description: 'Your salary account is being prepared.',
        });
      } else if (result.kyc.status === 'rejected') {
        toast({
          kind: 'error',
          title: 'Verification not approved',
          description: result.kyc.failureReason ?? undefined,
        });
      } else {
        toast({
          kind: 'info',
          title: 'Verification pending',
          description: result.kyc.failureReason ?? undefined,
        });
      }
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const showStatusBanner =
    kyc.status === 'rejected' ||
    kyc.status === 'action_required' ||
    kyc.status === 'pending_review' ||
    kyc.status === 'reverification_required';

  return (
    <div className="hidden lg:block">
      <div className="mb-5">
        <h1 className="font-display text-[24px] font-normal leading-8 text-ink-950">Complete KYC</h1>
        <nav aria-label="Breadcrumb" className="mt-1 flex items-center gap-2 text-sm">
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

      {!data.user.emailVerified ? (
        <div className="mb-4 flex items-start gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-amber-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div className="text-sm text-amber-950">
            Verify your email before submitting identity verification.{' '}
            <Link href="/verify-email" className="font-semibold underline">
              Resend the link
            </Link>
            .
          </div>
        </div>
      ) : null}

      <div className="rounded-[24px] border border-line bg-white p-3">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-line bg-gradient-to-b from-brand-50 via-white to-white px-5 py-8 text-center">
              <span className="relative grid h-24 w-20 place-items-center rounded-[18px] border border-brand-100 bg-white text-brand-500 shadow-sm">
                <IdCard className="h-10 w-10" aria-hidden />
                <span className="absolute -bottom-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-brand-700 text-white ring-4 ring-white">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                </span>
              </span>
              <OnboardingSteps
                variant="vertical"
                current={step}
                steps={['profile', 'kyc', 'biometrics']}
                className="mt-8"
              />
              <p className="mt-8 max-w-[260px] text-sm leading-relaxed text-ink-700">
                We&apos;ll use this number for verification and messages about your account.
              </p>
            </div>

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
                  await refetchKyc();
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
              Need help? If the provider is temporarily unavailable, your status stays pending —
              never approved by default.
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              {step === 'profile' ? (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1 text-sm font-medium text-ink-700 hover:text-brand-700"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep(step === 'biometrics' ? 'kyc' : 'profile')}
                  className="inline-flex items-center gap-1 text-sm font-medium text-ink-700 hover:text-brand-700"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                </button>
              )}
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
              >
                Skip step <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <div className="flex min-h-[600px] flex-col rounded-2xl border border-line bg-white p-6 sm:p-8">
              {showStatusBanner ? (
                <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-amber-700">
                      <AlertTriangle className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-amber-950">
                        Current status: {kyc.status.replaceAll('_', ' ')}
                      </p>
                      <p className="mt-0.5 text-sm text-amber-900">
                        {kyc.failureReason ?? kyc.nextStep}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={kyc.status} />
                </div>
              ) : null}

              {step === 'profile' ? (
                <>
                  <h2 className="font-display text-[28px] font-semibold text-ink-950">
                    Profile Basics
                  </h2>
                  <p className="mt-1 text-base text-ink-600">
                    Select your operating region and default currency for salary processing.
                  </p>
                  {profileError ? (
                    <div
                      className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                      role="alert"
                    >
                      {profileError}
                    </div>
                  ) : null}
                  <div className="mt-7 max-w-xl space-y-4">
                    <Field
                      label="Country"
                      htmlFor="d-kyc-country"
                      hint="Nigeria uses the Dojah BVN/NIN + selfie path. Other markets are not enabled in this build."
                    >
                      <Select
                        id="d-kyc-country"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                      >
                        {COUNTRIES.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field
                      label="Mobile Phone Number"
                      htmlFor="d-kyc-phone"
                      hint={`Prefix ${dialFor(country)} is used for verification messages.`}
                    >
                      <div className="flex h-[42px] overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                        <span className="flex items-center border-r border-line bg-mist-50 px-3 text-sm text-ink-700">
                          {dialFor(country)}
                        </span>
                        <input
                          id="d-kyc-phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="803 456 7890"
                          className="h-full min-w-0 flex-1 bg-white px-3 text-[15px] text-ink-950 placeholder:text-ink-400 focus:outline-none"
                        />
                      </div>
                    </Field>
                  </div>
                  <div className="mt-auto pt-8">
                    <Button
                      className="w-full"
                      size="lg"
                      onClick={saveProfile}
                      loading={savingProfile}
                      disabled={!data.user.emailVerified}
                    >
                      Continue
                    </Button>
                  </div>
                </>
              ) : null}

              {step === 'kyc' ? (
                <>
                  <h2 className="font-display text-[28px] font-semibold text-ink-950">
                    Select Verification Region
                  </h2>
                  <p className="mt-1 text-base text-ink-600">
                    Provide government identification credentials corresponding to your country.
                  </p>
                  {identityError ? (
                    <div
                      className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                      role="alert"
                    >
                      {identityError}
                    </div>
                  ) : null}

                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-default items-start justify-between gap-3 rounded-xl border border-ink-950 bg-white p-3.5 ring-1 ring-ink-950">
                      <span>
                        <span className="block text-sm font-semibold text-ink-950">
                          Nigeria Identity
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-600">BVN + NIN</span>
                      </span>
                      <input
                        type="radio"
                        name="d-kyc-region"
                        checked
                        readOnly
                        className="mt-0.5 h-4 w-4 accent-ink-950"
                        aria-label="Nigeria Identity (BVN and NIN)"
                      />
                    </label>
                    <label
                      className="flex cursor-not-allowed items-start justify-between gap-3 rounded-xl border border-line bg-mist-50 p-3.5"
                      title="International ID is not available in this build"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-ink-600">
                          International ID
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-600">
                          Passport / Driver&apos;s License — not available in this build
                        </span>
                      </span>
                      <input
                        type="radio"
                        name="d-kyc-region"
                        disabled
                        className="mt-0.5 h-4 w-4"
                        aria-label="International ID (not available in this build)"
                      />
                    </label>
                  </div>

                  <fieldset className="mt-5">
                    <legend className="text-sm font-medium text-ink-950">
                      Select Identity Verification Method{' '}
                      <span className="text-danger" aria-hidden>
                        *
                      </span>
                    </legend>
                    <div className="mt-2 inline-flex flex-wrap gap-1 rounded-xl border border-line bg-mist-50 p-1">
                      {(['bvn', 'nin'] as const).map((type) => {
                        const selected = idType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setIdType(type)}
                            aria-pressed={selected}
                            className={cn(
                              'rounded-lg px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                              selected
                                ? 'bg-white font-semibold text-ink-950 shadow-sm'
                                : 'text-ink-600 hover:text-ink-950',
                            )}
                          >
                            {type === 'bvn'
                              ? 'Bank Verification Number (BVN)'
                              : 'National ID (NIN)'}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="mt-4 max-w-xl">
                    <Field label={`${idType.toUpperCase()} number`} htmlFor="d-kyc-id-number">
                      <div className="relative">
                        <Fingerprint
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                          aria-hidden
                        />
                        <Input
                          id="d-kyc-id-number"
                          inputMode="numeric"
                          autoComplete="off"
                          className="pl-10 text-lg tracking-[0.18em]"
                          maxLength={11}
                          value={idNumber}
                          onChange={(event) =>
                            setIdNumber(event.target.value.replace(/\D/g, '').slice(0, 11))
                          }
                          placeholder={idType === 'bvn' ? '22234918239' : '70123456789'}
                        />
                      </div>
                    </Field>
                    <p className="mt-2 text-xs leading-relaxed text-ink-600">
                      {idType === 'bvn' ? (
                        <>
                          Dial <span className="font-semibold">*565*0#</span> on your registered
                          mobile number to check BVN.{' '}
                        </>
                      ) : null}
                      Your identifier is strictly encrypted and transmitted via secure TLS to the
                      approved verification provider. It is never logged in plaintext.
                    </p>
                    <p className="mt-2 rounded-lg border border-line bg-mist-50 px-3 py-2 text-[11px] leading-relaxed text-ink-600">
                      Sandbox test values: BVN <span className="font-semibold">22222222222</span> ·
                      NIN <span className="font-semibold">70123456789</span>. Never enter real
                      identity data in this assessment.
                    </p>
                  </div>

                  <div className="mt-auto pt-8">
                    <Button className="w-full" size="lg" onClick={continueIdentity}>
                      Continue
                    </Button>
                  </div>
                </>
              ) : null}

              {step === 'biometrics' ? (
                <>
                  <h2 className="font-display text-[28px] font-semibold text-ink-950">
                    Biometric Liveness Verification
                  </h2>
                  <p className="mt-1 text-base text-ink-600">
                    Ensure you are in good lighting. Look directly into the camera frame.
                  </p>
                  {submitError ? (
                    <div
                      className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                      role="alert"
                    >
                      {submitError}
                    </div>
                  ) : null}

                  <div className="mt-6 max-w-xl">
                    <SelfieCapture onChange={setSelfie} />
                  </div>

                  <label className="mt-5 flex max-w-xl items-start gap-3 rounded-xl border border-line bg-mist-50/60 p-3 text-sm text-ink-700">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600"
                      checked={consent}
                      onChange={(event) => setConsent(event.target.checked)}
                    />
                    <span>
                      I consent to identity verification with PaySplit&apos;s provider and
                      understand the result is used to gate financial features.
                    </span>
                  </label>

                  <div className="mt-auto pt-8">
                    <Button
                      className="w-full"
                      size="lg"
                      onClick={submit}
                      loading={submitting}
                      disabled={!profileComplete}
                      icon={<ShieldCheck className="h-4 w-4" />}
                    >
                      {submitting ? 'Checking with provider…' : 'Submit for verification'}
                    </Button>
                    <p className="mt-3 text-center text-[11px] text-ink-600">
                      Pending review is not approval. Restricted actions stay locked until a
                      provider result says otherwise.
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
