'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  IdCard,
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
import { Badge, ButtonLink, Card, Input, Select, StatusBadge, cn } from '@/components/ui';
import { COUNTRIES, dialFor } from '@/components/settings/mobile-ui';

type Step = 'profile' | 'kyc' | 'biometrics';

const KYC_INPUT =
  'h-[60px] rounded-xl border border-[#d0d5dd] bg-white px-3.5 text-[16px] text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.05)] placeholder:text-[#667085] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20';
const KYC_LABEL = 'mb-2 block text-[14px] font-medium leading-5 text-[#344054]';

function KycField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={KYC_LABEL}>
        {label}
      </label>
      {children}
    </div>
  );
}

function IdIllustration() {
  return (
    <div className="relative h-[104px] w-[100px]" aria-hidden>
      <span className="absolute left-[14px] top-0 h-[92px] w-[70px] rotate-6 rounded-[14px] border border-[#d9e4ee] bg-gradient-to-b from-white to-[#e9f0f6]" />
      <span className="absolute left-[8px] top-[6px] h-[92px] w-[70px] rotate-3 rounded-[14px] border border-[#d9e4ee] bg-gradient-to-b from-white to-[#eef4f9]" />
      <span className="absolute left-[10px] top-[10px] grid h-[92px] w-[72px] place-items-center rounded-[14px] border border-[#d4e0ea] bg-gradient-to-b from-white to-[#e4edf5] shadow-[0_8px_18px_rgba(23,25,24,0.10)]">
        <IdCard className="h-9 w-9 text-[#7d8a96]" strokeWidth={1.4} />
      </span>
    </div>
  );
}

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
        <Card className="mx-auto max-w-4xl overflow-hidden rounded-[24px]">
          <div className="relative overflow-hidden border-b border-line bg-gradient-to-b from-brand-50 via-white to-white px-5 py-10 text-center sm:px-8">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_50%_0%,rgba(51,167,245,0.18),transparent_65%)]"
              aria-hidden
            />
            <div className="relative mx-auto flex max-w-md flex-col items-center">
              <span className="relative grid h-24 w-24 place-items-center rounded-full bg-gradient-to-b from-brand-400 via-brand-500 to-brand-800 text-white shadow-lg ring-8 ring-brand-50">
                <CheckCircle2 className="h-12 w-12" aria-hidden />
              </span>
              <h2 className="mt-6 font-display text-[30px] font-semibold leading-tight text-ink-950">
                Identity approved
              </h2>
              <p className="mt-2 text-base leading-relaxed text-ink-600">
                Your {kyc.idType?.toUpperCase() ?? 'identity'} and liveness check were
                authenticated by the provider.
              </p>
              <Badge tone="success" dot className="mt-4">
                KYC approved
              </Badge>
            </div>
          </div>
          <div className="grid gap-3 p-6 sm:grid-cols-2">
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
          <div className="flex flex-col-reverse gap-2 border-t border-line p-6 sm:flex-row sm:justify-end">
            <ButtonLink href="/dashboard" variant="secondary" className="h-12 rounded-xl px-5">
              Go to dashboard
            </ButtonLink>
            <ButtonLink
              href="/onboarding/salary-account"
              icon={<ArrowRight className="h-4 w-4" />}
              className="h-12 rounded-xl bg-brand-700 px-5"
            >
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

      {/* Figma: white surface card, blue-gradient left panel, #f9f9f9 right panel */}
      <div className="rounded-[24px] border border-line bg-white p-4">
        <div className="grid gap-5 xl:grid-cols-[486px_minmax(0,1fr)]">
          <aside className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#eaf6ff] via-[#f6fbff] to-white px-6 pb-8 pt-9 text-center">
            <IdIllustration />
            <OnboardingSteps
              variant="vertical"
              current={step}
              steps={['profile', 'kyc', 'biometrics']}
              className="mt-12"
            />
            <p className="mt-12 max-w-[300px] text-[15px] leading-6 text-ink-950">
              We&apos;ll use this number for verification and messages about your account.
            </p>

            <div className="mt-auto w-full max-w-[360px] space-y-3 pt-10">
              {showStatusBanner ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold capitalize">
                      {kyc.status.replaceAll('_', ' ')}
                    </span>
                    <StatusBadge status={kyc.status} />
                  </div>
                  <p className="mt-1 leading-relaxed">{kyc.failureReason ?? kyc.nextStep}</p>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white/80 px-3 py-2">
                <span className="flex items-center gap-2 text-xs text-ink-700">
                  <Clock3 className="h-3.5 w-3.5 text-brand-700" aria-hidden />
                  Verification status
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={kyc.status} />
                  <button
                    type="button"
                    onClick={async () => {
                      await refetchKyc();
                      toast({ kind: 'info', title: 'Status refreshed' });
                    }}
                    aria-label="Refresh verification status"
                    className="grid h-7 w-7 place-items-center rounded-lg text-ink-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              </div>
            </div>
          </aside>

          <div className="flex flex-col rounded-2xl bg-[#f9f9f9] p-3.5">
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              {step === 'profile' ? (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1 text-[15px] font-medium text-ink-950 hover:text-brand-700"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep(step === 'biometrics' ? 'kyc' : 'profile')}
                  className="inline-flex items-center gap-1 text-[15px] font-medium text-ink-950 hover:text-brand-700"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                </button>
              )}
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-[15px] font-medium text-brand-700 hover:underline"
              >
                Skip step <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <div className="flex min-h-[690px] flex-1 flex-col rounded-2xl border border-line bg-white px-8 py-10 sm:px-12">
              {step === 'profile' ? (
                <>
                  <h2 className="font-display text-[30px] font-semibold leading-tight text-ink-950">
                    Profile Basics
                  </h2>
                  <p className="mt-2 text-[18px] leading-7 text-ink-600">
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
                  <div className="mt-9 max-w-[702px] space-y-5">
                    <KycField label="Country" htmlFor="d-kyc-country">
                      <div className="relative">
                        <Select
                          id="d-kyc-country"
                          value={country}
                          onChange={(event) => setCountry(event.target.value)}
                          className={cn(KYC_INPUT, 'appearance-none pr-11')}
                        >
                          {COUNTRIES.map((item) => (
                            <option key={item.code} value={item.code}>
                              {item.name}
                            </option>
                          ))}
                        </Select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#464646]"
                          aria-hidden
                        />
                      </div>
                    </KycField>
                    <KycField label="Mobile Phone Number" htmlFor="d-kyc-phone">
                      <div className="flex h-[60px] overflow-hidden rounded-xl border border-[#d0d5dd] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                        <span className="flex items-center gap-1 border-r border-[#d0d5dd] px-3.5 text-[16px] text-[#344054]">
                          {dialFor(country)}
                          <ChevronDown className="h-4 w-4 text-[#464646]" aria-hidden />
                        </span>
                        <input
                          id="d-kyc-phone"
                          type="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="803 456 7890"
                          className="h-full min-w-0 flex-1 bg-white px-3.5 text-[16px] text-[#101828] placeholder:text-[#667085] focus:outline-none"
                        />
                      </div>
                    </KycField>
                    <p className="text-xs leading-relaxed text-ink-600">
                      Prefix {dialFor(country)} is used for verification messages. Nigeria uses the
                      Dojah BVN/NIN + selfie path; other markets are not enabled in this build.
                    </p>
                  </div>
                  <div className="mt-auto pt-10">
                    <button
                      type="button"
                      onClick={saveProfile}
                      disabled={savingProfile || !data.user.emailVerified}
                      className="inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-[16px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingProfile ? 'Saving…' : 'Continue'}
                    </button>
                  </div>
                </>
              ) : null}

              {step === 'kyc' ? (
                <>
                  <h2 className="font-display text-[30px] font-semibold leading-tight text-ink-950">
                    Select Verification Region
                  </h2>
                  <p className="mt-2 text-[18px] leading-7 text-ink-600">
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

                  <div className="mt-8 grid max-w-[702px] gap-3 sm:grid-cols-2">
                    <label className="flex cursor-default items-center justify-between gap-3 rounded-xl border border-ink-950 bg-white px-3.5 py-3">
                      <span>
                        <span className="block text-[14px] font-medium text-ink-950">
                          Nigeria Identity
                        </span>
                        <span className="mt-0.5 block text-[12px] text-ink-600">BVN + NIN</span>
                      </span>
                      <input
                        type="radio"
                        name="d-kyc-region"
                        checked
                        readOnly
                        className="h-[18px] w-[18px] accent-ink-950"
                        aria-label="Nigeria Identity (BVN and NIN)"
                      />
                    </label>
                    <label
                      className="flex cursor-not-allowed items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-3 opacity-70"
                      title="International ID is not available in this build"
                    >
                      <span>
                        <span className="block text-[14px] font-medium text-ink-950">
                          International ID
                        </span>
                        <span className="mt-0.5 block text-[12px] text-ink-600">
                          Passport / Driver&apos;s License — not available
                        </span>
                      </span>
                      <input
                        type="radio"
                        name="d-kyc-region"
                        disabled
                        className="h-[18px] w-[18px]"
                        aria-label="International ID (not available in this build)"
                      />
                    </label>
                  </div>

                  <fieldset className="mt-6 max-w-[702px]">
                    <legend className="mb-2 text-[14px] font-medium leading-5 text-[#344054]">
                      Select Identity Verification Method{' '}
                      <span className="text-danger" aria-hidden>
                        *
                      </span>
                    </legend>
                    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-[#f9f9f9] p-1">
                      {(['bvn', 'nin'] as const).map((type) => {
                        const selected = idType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setIdType(type)}
                            aria-pressed={selected}
                            className={cn(
                              'h-9 rounded-lg px-3.5 text-[14px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700',
                              selected
                                ? 'bg-white font-medium text-ink-950 shadow-sm'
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

                  <div className="mt-5 max-w-[702px]">
                    <KycField label={idType === 'bvn' ? 'BVN' : 'NIN'} htmlFor="d-kyc-id-number">
                      <Input
                        id="d-kyc-id-number"
                        inputMode="numeric"
                        autoComplete="off"
                        className={cn(KYC_INPUT, 'tracking-[0.08em]')}
                        maxLength={11}
                        value={idNumber}
                        onChange={(event) =>
                          setIdNumber(event.target.value.replace(/\D/g, '').slice(0, 11))
                        }
                        placeholder={idType === 'bvn' ? 'e.g., 22234918239' : 'e.g., 70123456789'}
                      />
                    </KycField>
                    <p className="mt-3 text-[13px] leading-relaxed text-ink-600">
                      {idType === 'bvn' ? (
                        <>
                          Don&apos;t know your BVN? Dial{' '}
                          <span className="font-semibold">*565*0#</span> on your registered mobile
                          number to check BVN.{' '}
                        </>
                      ) : null}
                      Your identifier is strictly encrypted and transmitted via secure TLS to the
                      approved verification provider. It is never logged in plaintext.
                    </p>
                    <p className="mt-3 rounded-lg border border-line bg-mist-50 px-3 py-2 text-[12px] leading-relaxed text-ink-600">
                      Sandbox test values: BVN <span className="font-semibold">22222222222</span> ·
                      NIN <span className="font-semibold">70123456789</span>. Never enter real
                      identity data in this assessment.
                    </p>
                  </div>

                  <div className="mt-auto pt-10">
                    <button
                      type="button"
                      onClick={continueIdentity}
                      className="inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-[16px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
                    >
                      Continue
                    </button>
                  </div>
                </>
              ) : null}

              {step === 'biometrics' ? (
                <>
                  <h2 className="font-display text-[30px] font-semibold leading-tight text-ink-950">
                    Biometric Liveness Verification
                  </h2>
                  <p className="mt-2 text-[18px] leading-7 text-ink-600">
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

                  <div className="mt-6 max-w-[702px]">
                    <SelfieCapture onChange={setSelfie} />
                  </div>

                  <label className="mt-5 flex max-w-[702px] items-start gap-3 rounded-xl border border-line bg-mist-50/60 p-3 text-sm text-ink-700">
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

                  <div className="mt-auto max-w-[702px] pt-8">
                    <button
                      type="button"
                      onClick={submit}
                      disabled={submitting || !profileComplete}
                      className="inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-[16px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden />
                      {submitting ? 'Checking with provider…' : 'Submit for verification'}
                    </button>
                    <p className="mt-3 text-center text-[12px] text-ink-600">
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
