'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronLeft, ChevronRight, IdCard, ShieldCheck } from 'lucide-react';
import { normalisePhone, phoneSchema, type MeResponse } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import { Button, Field, Select } from '@/components/ui';
import { COUNTRIES, PAY_DAYS, dialFor, ordinal } from '@/components/settings/mobile-ui';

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

      <div className="rounded-[24px] border border-line bg-white p-3">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="flex flex-col items-center rounded-2xl border border-line bg-gradient-to-b from-brand-50 via-white to-white px-5 py-8 text-center">
            <span className="relative grid h-24 w-20 place-items-center rounded-[18px] border border-brand-100 bg-white text-brand-500 shadow-sm">
              <IdCard className="h-10 w-10" aria-hidden />
              <span className="absolute -bottom-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-brand-700 text-white ring-4 ring-white">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              </span>
            </span>
            <OnboardingSteps
              variant="vertical"
              current="profile"
              steps={['profile', 'kyc', 'biometrics']}
              className="mt-8"
            />
            <p className="mt-8 max-w-[260px] text-sm leading-relaxed text-ink-700">
              We&apos;ll use this number for verification and messages about your account.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-3 px-2 py-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-sm font-medium text-ink-700 hover:text-brand-700"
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
            <div className="flex min-h-[600px] flex-col rounded-2xl border border-line bg-white p-6 sm:p-8">
              <h2 className="font-display text-[28px] font-semibold text-ink-950">Profile Basics</h2>
              <p className="mt-1 text-base text-ink-600">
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

              <div className="mt-7 max-w-xl space-y-4">
                <Field
                  label="Country"
                  htmlFor="d-onboarding-country"
                  hint="Nigeria uses the Dojah BVN/NIN + selfie path. Other markets are not enabled in this build."
                >
                  <Select
                    id="d-onboarding-country"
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
                  htmlFor="d-onboarding-phone"
                  hint={`Prefix ${dialFor(country)} is used for verification messages.`}
                >
                  <div className="flex h-[42px] overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
                    <span className="flex items-center border-r border-line bg-mist-50 px-3 text-sm text-ink-700">
                      {dialFor(country)}
                    </span>
                    <input
                      id="d-onboarding-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder={country === 'NG' ? '0801 234 5678' : '+44 7700 900000'}
                      className="h-full min-w-0 flex-1 bg-white px-3 text-[15px] text-ink-950 placeholder:text-ink-400 focus:outline-none"
                    />
                  </div>
                </Field>
                <Field
                  label="Expected salary day"
                  htmlFor="d-onboarding-expected-day"
                  optional
                  hint="The day salary normally arrives (1–31). Informational only: it drives reminders and never triggers a split by itself."
                >
                  <Select
                    id="d-onboarding-expected-day"
                    value={expectedDay}
                    onChange={(event) => setExpectedDay(event.target.value)}
                  >
                    <option value="">Not set</option>
                    {PAY_DAYS.map((day) => (
                      <option key={day} value={day}>
                        {ordinal(day)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="mt-auto pt-8">
                <Button
                  className="w-full"
                  size="lg"
                  onClick={submit}
                  loading={saving}
                  disabled={!data.user.emailVerified}
                >
                  Continue
                </Button>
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
