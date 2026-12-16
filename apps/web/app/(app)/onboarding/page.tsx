'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, CalendarDays, MapPin, Phone, ShieldCheck } from 'lucide-react';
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
  PageHeader,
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
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Onboarding"
        title="Set up your profile"
        description="We use your country to choose the right identity-verification path. Your phone number is used for account security."
      />
      <OnboardingSteps current="profile" />

      {!me.data.user.emailVerified ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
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

      <Card className="p-6 sm:p-8">
        {error ? (
          <div className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </div>
        ) : null}
        <div className="space-y-5">
          <Field label="Country" htmlFor="country" hint="Nigeria uses the Dojah BVN/NIN + selfie path. Other markets are not enabled in this build.">
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
              <Select
                id="country"
                className="pl-10"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
              >
                {countries.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
          <Field
            label="Phone number"
            htmlFor="phone"
            hint={country === 'NG' ? 'Nigerian mobile number, e.g. 0801 234 5678.' : 'Include the country calling code.'}
          >
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                className="pl-10"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder={country === 'NG' ? '0801 234 5678' : '+44 7700 900000'}
              />
            </div>
          </Field>
          <Field
            label="Expected salary day"
            htmlFor="expected-day"
            optional
            hint="The day salary normally arrives (1–31). This is informational: it drives reminders and the next expected date, and never triggers a split by itself."
          >
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600" />
              <Input
                id="expected-day"
                type="number"
                min={1}
                max={31}
                className="pl-10"
                value={expectedDay}
                onChange={(event) => setExpectedDay(event.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                placeholder="25"
              />
            </div>
          </Field>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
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

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-white p-4 text-xs leading-relaxed text-ink-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        Your country and phone are stored on your profile. Identity numbers are never shown in the
        app and are only retained in encrypted form until the payment provider provisions your account.
      </div>
    </div>
  );
}
