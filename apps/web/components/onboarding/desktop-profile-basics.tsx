'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, IdCard } from 'lucide-react';
import { normalisePhone, phoneSchema, type MeResponse } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import { Select, cn } from '@/components/ui';
import { COUNTRIES, PAY_DAYS, dialFor, ordinal } from '@/components/settings/mobile-ui';

const KYC_INPUT =
  'h-[60px] rounded-xl border border-[#d0d5dd] bg-white px-3.5 text-[16px] text-[#101828] shadow-[0_1px_2px_rgba(16,24,40,0.05)] placeholder:text-[#667085] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20';
const KYC_LABEL = 'mb-2 block text-[14px] font-medium leading-5 text-[#344054]';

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

export function DesktopProfileBasics({ data }: { data: MeResponse }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [country, setCountry] = useState(data.profile.country ?? 'NG');
  const [phone, setPhone] = useState(data.profile.phone ?? '');
  const [expectedDay, setExpectedDay] = useState(
    data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCountry(data.profile.country ?? 'NG');
    setPhone(data.profile.phone ?? '');
    setExpectedDay(
      data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
    );
  }, [data.profile.country, data.profile.phone, data.profile.expectedSalaryDay]);

  const submit = async () => {
    setError(null);
    const parsed = phoneSchema(country).safeParse(phone);
    if (!parsed.success) {
      setError('Enter a valid phone number for the selected country.');
      return;
    }
    const day = expectedDay ? Number(expectedDay) : null;
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) {
      setError('Expected salary day must be between 1 and 31.');
      return;
    }
    setSaving(true);
    try {
      await api.profile.update({
        country,
        phone: normalisePhone(country, phone),
        timezone: data.profile.timezone ?? 'Africa/Lagos',
      });
      await api.profile.expectedSalaryDay(day);
      await queryClient.invalidateQueries();
      toast({
        kind: 'success',
        title: 'Profile saved',
        description: 'Next: verify your identity.',
      });
      if (data.kyc.status === 'approved') router.push('/onboarding/salary-account');
      else router.push('/onboarding/kyc');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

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
            Verify your email first. Profile setup unlocks after email verification.{' '}
            <Link href="/verify-email" className="font-semibold underline">
              Resend the link
            </Link>
            .
          </div>
        </div>
      ) : null}

      <div className="rounded-[24px] border border-line bg-white p-4">
        <div className="grid gap-5 xl:grid-cols-[486px_minmax(0,1fr)]">
          <aside className="flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#eaf6ff] via-[#f6fbff] to-white px-6 pb-8 pt-9 text-center">
            <IdIllustration />
            <OnboardingSteps
              variant="vertical"
              current="profile"
              steps={['profile', 'kyc', 'biometrics']}
              className="mt-12"
            />
            <p className="mt-12 max-w-[300px] text-[15px] leading-6 text-ink-950">
              We&apos;ll use this number for verification and messages about your account.
            </p>
          </aside>

          <div className="flex flex-col rounded-2xl bg-[#f9f9f9] p-3.5">
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-[15px] font-medium text-ink-950 hover:text-brand-700"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-[15px] font-medium text-brand-700 hover:underline"
              >
                Skip step <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="flex min-h-[690px] flex-1 flex-col rounded-2xl border border-line bg-white px-8 py-10 sm:px-12">
              <h2 className="font-display text-[30px] font-semibold leading-tight text-ink-950">
                Profile Basics
              </h2>
              <p className="mt-2 text-[18px] leading-7 text-ink-600">
                Select your operating region and default currency for salary processing.
              </p>

              {error ? (
                <div
                  className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                  role="alert"
                >
                  {error}
                </div>
              ) : null}

              <div className="mt-9 max-w-[702px] space-y-5">
                <div>
                  <label htmlFor="d-onboarding-country" className={KYC_LABEL}>
                    Country
                  </label>
                  <div className="relative">
                    <Select
                      id="d-onboarding-country"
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
                </div>
                <div>
                  <label htmlFor="d-onboarding-phone" className={KYC_LABEL}>
                    Mobile Phone Number
                  </label>
                  <div className="flex h-[60px] overflow-hidden rounded-xl border border-[#d0d5dd] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                    <span className="flex items-center gap-1 border-r border-[#d0d5dd] px-3.5 text-[16px] text-[#344054]">
                      {dialFor(country)}
                      <ChevronDown className="h-4 w-4 text-[#464646]" aria-hidden />
                    </span>
                    <input
                      id="d-onboarding-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder={country === 'NG' ? '803 456 7890' : '+44 7700 900000'}
                      className="h-full min-w-0 flex-1 bg-white px-3.5 text-[16px] text-[#101828] placeholder:text-[#667085] focus:outline-none"
                    />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-600">
                    Prefix {dialFor(country)} is used for verification messages.
                  </p>
                </div>
                <div>
                  <label htmlFor="d-onboarding-expected-day" className={KYC_LABEL}>
                    Expected Payday Day of Month{' '}
                    <span className="font-normal text-ink-600">(optional)</span>
                  </label>
                  <div className="relative">
                    <Select
                      id="d-onboarding-expected-day"
                      value={expectedDay}
                      onChange={(event) => setExpectedDay(event.target.value)}
                      className={cn(KYC_INPUT, 'appearance-none pr-11')}
                    >
                      <option value="">Not set</option>
                      {PAY_DAYS.map((day) => (
                        <option key={day} value={day}>
                          {ordinal(day)}
                        </option>
                      ))}
                    </Select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#464646]"
                      aria-hidden
                    />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-600">
                    The day salary normally arrives (1–31). Informational only: it drives reminders
                    and never triggers a split by itself.
                  </p>
                </div>
              </div>

              <div className="mt-auto pt-10">
                <button
                  type="button"
                  onClick={submit}
                  disabled={saving || !data.user.emailVerified}
                  className="inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-[16px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Continue'}
                </button>
                <div className="mt-3 text-center">
                  <Link
                    href="/dashboard"
                    className="text-sm font-medium text-ink-600 hover:text-brand-700 hover:underline"
                  >
                    Do this later
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
