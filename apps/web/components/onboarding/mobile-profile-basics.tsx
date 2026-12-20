'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { normalisePhone, phoneSchema, type MeResponse } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import {
  COUNTRIES,
  MobileButton,
  MobileCanvas,
  MobileField,
  MobileSelect,
  PAY_DAYS,
  dialFor,
  ordinal,
} from '@/components/settings/mobile-ui';
import { MobileKycProgress } from './mobile-kyc-progress';

export function MobileProfileBasics({ data }: { data: MeResponse }) {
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
    <div className="lg:hidden">
      <MobileHeader title="Profile Verification" backHref="/dashboard" />
      <MobileCanvas>
        <MobileKycProgress current="profile" />
        <div className="my-4 border-t border-line" />

        {!data.user.emailVerified ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
            <span>
              Verify your email first. Profile setup unlocks after email verification.{' '}
              <Link href="/verify-email" className="font-semibold underline">
                Resend the link
              </Link>
              .
            </span>
          </div>
        ) : null}

        <h2 className="text-[20px] font-semibold text-ink-950">Profile Basics</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-600">
          Select your operating region and default currency for salary processing.
        </p>

        {error ? (
          <div
            className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        <div className="mt-6 space-y-4">
          <MobileField label="Mobile Phone Number" htmlFor="m-onboarding-phone">
            <div className="flex h-[50px] overflow-hidden rounded-xl border border-ink-200 bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
              <label htmlFor="m-onboarding-prefix" className="sr-only">
                Country calling code
              </label>
              <select
                id="m-onboarding-prefix"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                className="h-full border-r border-ink-200 bg-white pl-3 pr-1 text-[15px] text-ink-950 focus:outline-none"
              >
                {COUNTRIES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.dial} {item.code}
                  </option>
                ))}
              </select>
              <input
                id="m-onboarding-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder={country === 'NG' ? '803 456 7890' : '+44 7700 900000'}
                className="h-full min-w-0 flex-1 bg-white px-3 text-[15px] text-ink-950 placeholder:text-ink-400 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-600">
              Prefix {dialFor(country)} is used for verification messages.
            </p>
          </MobileField>

          <MobileField label="Residence Country" htmlFor="m-onboarding-country">
            <MobileSelect
              id="m-onboarding-country"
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

          <MobileField label="Expected Payday" htmlFor="m-onboarding-expected-day" optional>
            <MobileSelect
              id="m-onboarding-expected-day"
              value={expectedDay}
              onChange={(event) => setExpectedDay(event.target.value)}
            >
              <option value="">Select</option>
              {PAY_DAYS.map((day) => (
                <option key={day} value={day}>
                  {ordinal(day)}
                </option>
              ))}
            </MobileSelect>
            <p className="mt-1.5 text-xs text-ink-600">
              Informational only — drives reminders and never triggers a split by itself.
            </p>
          </MobileField>
        </div>

        <div className="mt-12">
          <MobileButton onClick={submit} loading={saving} disabled={!data.user.emailVerified}>
            Continue
          </MobileButton>
          <div className="mt-3 text-center">
            <Link
              href="/dashboard"
              className="text-sm font-medium text-ink-600 hover:text-brand-700 hover:underline"
            >
              Do this later
            </Link>
          </div>
        </div>
      </MobileCanvas>
    </div>
  );
}
