'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, ShieldCheck, UserRound } from 'lucide-react';
import { normalisePhone, phoneSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { useToast } from '@/components/toast';
import { OnboardingSteps } from '@/components/onboarding-steps';
import {
  Button,
  ButtonLink,
  Card,
  ErrorState,
  Field,
  Input,
  PageSkeleton,
  Select,
} from '@/components/ui';

const countries = [
  ['NG', 'Nigeria'],
  ['GH', 'Ghana'],
  ['KE', 'Kenya'],
  ['ZA', 'South Africa'],
  ['GB', 'United Kingdom'],
  ['US', 'United States'],
  ['CA', 'Canada'],
];

const days = Array.from({ length: 31 }, (_, index) => index + 1);

function ordinal(day: number): string {
  const remainder = day % 100;
  if (remainder >= 11 && remainder <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export default function OnboardingProfilePage() {
  const me = useMe();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [country, setCountry] = useState('NG');
  const [phone, setPhone] = useState('');
  const [expectedDay, setExpectedDay] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me.data) return;
    setCountry(me.data.profile.country ?? 'NG');
    setPhone(me.data.profile.phone ?? '');
    setExpectedDay(me.data.profile.expectedSalaryDay ? String(me.data.profile.expectedSalaryDay) : '');
  }, [me.data]);

  if (me.isLoading) return <PageSkeleton />;
  if (me.isError || !me.data) return <ErrorState onRetry={() => me.refetch()} />;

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
      await api.profile.update({ country, phone: normalisePhone(country, phone), timezone: 'Africa/Lagos' });
      await api.profile.expectedSalaryDay(day);
      await queryClient.invalidateQueries();
      toast({ kind: 'success', title: 'Profile saved', description: 'Next: verify your identity.' });
      if (me.data?.kyc.status === 'approved') router.push('/onboarding/salary-account');
      else router.push('/onboarding/kyc');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-5">
        <h1 className="font-display text-[26px] font-semibold leading-tight text-ink-950 sm:text-[30px]">
          Profile basics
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
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
          We use your country to choose the right identity-verification path. Your phone number is used
          for account security.
        </p>
      </div>

      <OnboardingSteps current="profile" />

      {!me.data.user.emailVerified ? (
        <div className="mb-5 flex items-start gap-3 rounded-[20px] border border-amber-200 bg-amber-50 p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-amber-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold text-amber-950">Verify your email first</p>
            <p className="mt-0.5 text-sm text-amber-900">
              Profile setup unlocks after email verification.{' '}
              <Link href="/verify-email" className="font-semibold underline">
                Resend the link
              </Link>
              .
            </p>
          </div>
        </div>
      ) : null}

      <Card className="p-5 sm:p-7">
        {error ? (
          <div
            className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        <div className="rounded-[16px] border border-line bg-mist-50/40 p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <UserRound className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-950">Profile details</p>
              <p className="text-xs text-ink-600">Required to route your identity check.</p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Country"
              htmlFor="country"
              hint="Nigeria uses the Dojah BVN/NIN + selfie path. Other markets are not enabled in this build."
            >
              <Select
                id="country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
              >
                {countries.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Phone number"
              htmlFor="phone"
              hint={country === 'NG' ? 'Nigerian mobile number, e.g. 0801 234 5678.' : 'Include the country calling code.'}
            >
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder={country === 'NG' ? '0801 234 5678' : '+44 7700 900000'}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="Expected salary day"
                htmlFor="expected-day"
                optional
                hint="The day salary normally arrives (1–31). This is informational: it drives reminders and the next expected date, and never triggers a split by itself."
              >
                <Select
                  id="expected-day"
                  value={expectedDay}
                  onChange={(event) => setExpectedDay(event.target.value)}
                >
                  <option value="">Not set</option>
                  {days.map((day) => (
                    <option key={day} value={day}>
                      {ordinal(day)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <ButtonLink href="/dashboard" variant="ghost">
            Do this later
          </ButtonLink>
          <Button
            onClick={submit}
            loading={saving}
            size="lg"
            disabled={!me.data.user.emailVerified}
            icon={<ArrowRight className="h-4 w-4" />}
          >
            Save and continue
          </Button>
        </div>
      </Card>

      <div className="mt-5 flex items-start gap-2.5 rounded-[20px] border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        Your country and phone are stored on your profile. Identity numbers are never shown in the
        app and are only retained in encrypted form until the payment provider provisions your account.
      </div>
    </div>
  );
}
