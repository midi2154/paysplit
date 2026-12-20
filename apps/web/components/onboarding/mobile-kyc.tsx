'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  RefreshCw,
  ShieldCheck,
  Star,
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
import { StatusBadge, cn } from '@/components/ui';
import { SelfieCapture } from '@/components/selfie-capture';
import {
  COUNTRIES,
  MobileButton,
  MobileCanvas,
  MobileField,
  MobileInput,
  MobilePageHeader,
  MobileSelect,
  dialFor,
} from '@/components/settings/mobile-ui';
import { MobileKycProgress, type KycStep } from './mobile-kyc-progress';

export function MobileKyc({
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const profileComplete = Boolean(data.profile.country && data.profile.phone);

  const paramStep = searchParams.get('step');
  const paramValid =
    paramStep === 'profile' || paramStep === 'kyc' || paramStep === 'biometrics';
  const [step, setStep] = useState<KycStep>(
    paramValid ? (paramStep as KycStep) : profileComplete ? 'kyc' : 'profile',
  );

  useEffect(() => {
    if (paramValid) setStep(paramStep as KycStep);
  }, [paramStep, paramValid]);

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

  const goStep = (next: KycStep) => {
    setStep(next);
    router.push(`/onboarding/kyc?step=${next}`, { scroll: false });
  };

  if (kyc.status === 'approved') {
    return (
      <div className="lg:hidden">
        <MobileCanvas className="relative overflow-hidden pt-2">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[360px]"
            style={{
              background:
                'repeating-conic-gradient(from 0deg at 50% 21%, rgba(23,25,24,0.05) 0deg 7deg, transparent 7deg 15deg)',
              maskImage: 'radial-gradient(circle at 50% 21%, black 0%, transparent 62%)',
              WebkitMaskImage: 'radial-gradient(circle at 50% 21%, black 0%, transparent 62%)',
            }}
            aria-hidden
          />
          <div className="relative flex flex-col items-center px-2 pt-8 text-center">
            <span className="grid h-[110px] w-[110px] place-items-center rounded-full bg-gradient-to-b from-ink-950 via-[#1b3a55] to-brand-500 text-white shadow-[0_18px_40px_rgba(31,100,147,0.30)] ring-[10px] ring-white">
              <Check className="h-14 w-14" strokeWidth={3.2} aria-hidden />
            </span>
            <h1 className="mt-5 font-display text-[22px] font-semibold leading-tight text-[#101828]">
              Identity Approved
            </h1>
            <p className="mt-1 max-w-[290px] text-[14px] leading-[20px] text-[#667085]">
              Your {kyc.idType?.toUpperCase() ?? 'identity'} and liveness check have been
              authenticated by the provider.
            </p>
          </div>

          <div className="relative mt-6">
            <div className="rounded-2xl border border-[#d6edfd] bg-white px-4 pb-4 pt-3.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-medium leading-none text-white">
                <Star className="h-3 w-3 fill-current" aria-hidden /> Step 1
              </span>
              <p className="mt-2.5 text-[16px] font-semibold leading-5 text-[#101828]">
                Profile &amp; Identity Verification
              </p>
              <p className="mt-1 text-[13px] leading-[18px] text-[#667085]">Biometric liveness</p>
            </div>
            <div className="ml-8 h-5 border-l-2 border-dashed border-brand-300" aria-hidden />
            <div className="rounded-2xl border border-[#d6edfd] bg-white px-4 pb-4 pt-3.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-medium leading-none text-white">
                <Star className="h-3 w-3 fill-current" aria-hidden /> Step 2
              </span>
              <p className="mt-2.5 text-[16px] font-semibold leading-5 text-[#101828]">
                Setup Checklist
              </p>
              <p className="mt-1 text-[13px] leading-[18px] text-[#667085]">
                Income, vaults &amp; rules
              </p>
            </div>
          </div>

          <dl className="relative mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-white p-4 text-xs">
            <div>
              <dt className="text-ink-600">Provider</dt>
              <dd className="mt-0.5 text-sm font-medium capitalize text-ink-950">{kyc.provider}</dd>
            </div>
            <div>
              <dt className="text-ink-600">Identifier</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums text-ink-950">
                {kyc.maskedIdentifier ?? '—'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-ink-600">Salary account</dt>
              <dd className="mt-0.5 text-sm font-medium text-ink-950">
                {salaryAccount?.status === 'active'
                  ? `${salaryAccount.bankName} · ${salaryAccount.accountNumber ?? salaryAccount.accountNumberMasked ?? ''}`
                  : salaryAccount?.status === 'failed'
                    ? salaryAccount.failureReason ?? 'Provisioning failed'
                    : 'Provisioning in progress'}
              </dd>
            </div>
          </dl>

          <div className="relative mt-5 text-center">
            <Link
              href="/dashboard"
              className="text-[15px] font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
            >
              Skip
            </Link>
          </div>
          <div className="relative mt-4">
            <MobileButton onClick={() => router.push('/onboarding/salary-account')}>
              Continue to Setup Checklist
            </MobileButton>
          </div>
        </MobileCanvas>
      </div>
    );
  }

  const backHref =
    step === 'profile'
      ? '/onboarding'
      : step === 'kyc'
        ? '/onboarding/kyc?step=profile'
        : '/onboarding/kyc?step=kyc';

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
      goStep('kyc');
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
    goStep('biometrics');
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
    <div className="lg:hidden">
      <MobilePageHeader title="Profile Verification" backHref={backHref} />
      <MobileCanvas>
        <MobileKycProgress current={step} />
        <div className="my-4 border-t border-line" />

        {!data.user.emailVerified ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
            <span>
              Verify your email before submitting identity verification.{' '}
              <Link href="/verify-email" className="font-semibold underline">
                Resend the link
              </Link>
              .
            </span>
          </div>
        ) : null}

        {showStatusBanner ? (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold capitalize text-amber-950">
                    {kyc.status.replaceAll('_', ' ')}
                  </p>
                  <StatusBadge status={kyc.status} />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  {kyc.failureReason ?? kyc.nextStep}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    await refetchKyc();
                    toast({ kind: 'info', title: 'Status refreshed' });
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-950 underline"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Refresh status
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {step === 'profile' ? (
          <>
            <h2 className="text-[20px] font-semibold leading-7 text-[#101828]">Profile Basics</h2>
            <p className="mt-1 text-[14px] leading-[22px] text-[#475467]">
              Select your operating region and default currency for salary processing.
            </p>
            {profileError ? (
              <div
                className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {profileError}
              </div>
            ) : null}
            <div className="mt-6 space-y-4">
              <MobileField label="Mobile Phone Number" htmlFor="m-kyc-phone">
                <div className="flex h-[50px] overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                  <label htmlFor="m-kyc-prefix" className="sr-only">
                    Country calling code
                  </label>
                  <select
                    id="m-kyc-prefix"
                    value={country}
                    onChange={(event) => setCountry(event.target.value)}
                    className="h-full border-r border-line bg-white pl-4 pr-1 text-[15px] text-ink-950 focus:outline-none"
                  >
                    {COUNTRIES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.dial}
                      </option>
                    ))}
                  </select>
                  <input
                    id="m-kyc-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="803 456 7890"
                    className="h-full min-w-0 flex-1 bg-white px-4 text-[15px] text-ink-950 placeholder:text-[#9a9a9a] focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-[13px] leading-[18px] text-[#667085]">
                  Prefix {dialFor(country)} is used for verification messages.
                </p>
              </MobileField>
              <MobileField label="Residence Country" htmlFor="m-kyc-country">
                <MobileSelect
                  id="m-kyc-country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                >
                  {COUNTRIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  ))}
                </MobileSelect>
              </MobileField>
            </div>
            <div className="mt-auto pt-16">
              <MobileButton
                onClick={saveProfile}
                loading={savingProfile}
                disabled={!data.user.emailVerified}
              >
                Continue
              </MobileButton>
            </div>
          </>
        ) : null}

        {step === 'kyc' ? (
          <>
            <h2 className="text-[20px] font-semibold leading-7 text-[#101828]">Select Verification Region</h2>
            <p className="mt-1 text-[14px] leading-[22px] text-[#475467]">
              Provide government identification credentials corresponding to your country.
            </p>
            {identityError ? (
              <div
                className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {identityError}
              </div>
            ) : null}
            <div className="mt-6 space-y-4">
              <MobileField
                label="Identity Verification Method"
                htmlFor="m-kyc-region"
                hint="Only Nigerian BVN/NIN verification is enabled in this build."
              >
                <MobileSelect id="m-kyc-region" value="NG" onChange={() => undefined}>
                  <option value="NG">Nigerian Identity</option>
                  <option value="INTL" disabled>
                    International Identity (not available)
                  </option>
                </MobileSelect>
              </MobileField>
              <MobileField label="ID Type" htmlFor="m-kyc-id-type">
                <MobileSelect
                  id="m-kyc-id-type"
                  value={idType}
                  onChange={(event) => setIdType(event.target.value as 'bvn' | 'nin')}
                >
                  <option value="bvn">BVN</option>
                  <option value="nin">NIN</option>
                </MobileSelect>
              </MobileField>
              <MobileField
                label={idType === 'bvn' ? 'BVN' : 'NIN'}
                htmlFor="m-kyc-id-number"
                hint={
                  idType === 'bvn' ? (
                    <>
                      Don&apos;t know your BVN?{' '}
                      <span className="font-medium text-brand-500">Dial *565*0#</span>
                    </>
                  ) : (
                    'Enter the 11-digit National Identity Number.'
                  )
                }
              >
                <MobileInput
                  id="m-kyc-id-number"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={11}
                  value={idNumber}
                  onChange={(event) =>
                    setIdNumber(event.target.value.replace(/\D/g, '').slice(0, 11))
                  }
                  placeholder="e.g., 22234918239"
                  className="tracking-[0.12em]"
                />
              </MobileField>
              <p className="rounded-xl border border-line bg-white px-3 py-2.5 text-[11px] leading-relaxed text-ink-600">
                Sandbox test values: BVN <span className="font-semibold">22222222222</span> · NIN{' '}
                <span className="font-semibold">70123456789</span>. Your identifier is encrypted in
                transit and never logged in plaintext.
              </p>
            </div>
            <div className="mt-10">
              <MobileButton onClick={continueIdentity}>Continue</MobileButton>
            </div>
          </>
        ) : null}

        {step === 'biometrics' ? (
          <>
            <h2 className="text-[20px] font-semibold leading-7 text-[#101828]">Biometric Liveness Verification</h2>
            <p className="mt-1 text-[14px] leading-[22px] text-[#475467]">
              Ensure you are in good lighting. Look directly into the camera frame.
            </p>
            {submitError ? (
              <div
                className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {submitError}
              </div>
            ) : null}
            <div className="mt-6">
              <SelfieCapture onChange={setSelfie} />
            </div>
            <label className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-white p-3 text-sm text-ink-700">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
              />
              <span>
                I consent to identity verification with PaySplit&apos;s provider and understand the
                result is used to gate financial features.
              </span>
            </label>
            <div className="mt-6">
              <MobileButton
                onClick={submit}
                loading={submitting}
                disabled={!profileComplete}
                icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
              >
                {submitting ? 'Checking with provider…' : 'Submit for verification'}
              </MobileButton>
            </div>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-600">
              Pending review is not approval. Restricted actions stay locked until a provider result
              says otherwise.
            </p>
            {showStatusBanner ? (
              <div className={cn('mt-4 text-center')}>
                <button
                  type="button"
                  onClick={() => goStep('kyc')}
                  className="text-sm font-semibold text-brand-700 hover:underline"
                >
                  Review identity details
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </MobileCanvas>
    </div>
  );
}
