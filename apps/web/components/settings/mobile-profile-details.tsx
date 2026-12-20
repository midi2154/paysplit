'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { normalisePhone, phoneSchema, type MeResponse } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/components/toast';
import { MobileHeader } from '@/components/mobile';
import {
  COUNTRIES,
  MobileButton,
  MobileCanvas,
  MobileField,
  MobileInput,
  MobileSelect,
  PAY_DAYS,
  dialFor,
  ordinal,
} from './mobile-ui';

export function MobileProfileDetails({ data }: { data: MeResponse }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [country, setCountry] = useState(data.profile.country ?? 'NG');
  const [phone, setPhone] = useState(data.profile.phone ?? '');
  const [expectedDay, setExpectedDay] = useState(
    data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCountry(data.profile.country ?? 'NG');
    setPhone(data.profile.phone ?? '');
    setExpectedDay(
      data.profile.expectedSalaryDay ? String(data.profile.expectedSalaryDay) : '',
    );
  }, [data.profile.country, data.profile.phone, data.profile.expectedSalaryDay]);

  const initials =
    `${data.user.firstName.slice(0, 1)}${data.user.lastName.slice(0, 1)}`.toUpperCase();

  const submit = async () => {
    setError(null);
    const parsed = phoneSchema(country).safeParse(phone);
    if (!parsed.success) {
      setError('Enter a valid phone number for the selected country.');
      return;
    }
    const day = expectedDay ? Number(expectedDay) : null;
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) {
      setError('Expected payday must be between 1 and 31.');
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
      toast({ kind: 'success', title: 'Profile saved' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="lg:hidden">
      <MobileHeader title="Profile Details" backHref="/settings" />
      <MobileCanvas>
        <div className="flex flex-col items-center pb-5 pt-1">
          <div className="relative">
            <span className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-brand-100 to-brand-200 text-2xl font-semibold text-brand-800 ring-4 ring-white">
              {initials}
            </span>
            <span
              className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink-600 shadow-sm"
              title="Profile photo upload is not available in this build"
              aria-hidden
            >
              <Camera className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-[11px] text-ink-600">Profile photo upload is not available in this build.</p>
        </div>

        {error ? (
          <div
            className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        <div className="space-y-4">
          <MobileField label="Full Name" htmlFor="m-profile-name">
            <MobileInput
              id="m-profile-name"
              value={`${data.user.firstName} ${data.user.lastName}`}
              readOnly
              aria-readonly="true"
              className="bg-[#f7f7f7] text-ink-600"
            />
          </MobileField>
          <MobileField label="Email Address" htmlFor="m-profile-email">
            <MobileInput
              id="m-profile-email"
              type="email"
              value={data.user.email}
              readOnly
              aria-readonly="true"
              className="bg-[#f7f7f7] text-ink-600"
            />
          </MobileField>
          <MobileField label="Mobile Phone Number" htmlFor="m-profile-phone">
            <div className="flex h-[50px] overflow-hidden rounded-xl border border-ink-200 bg-white focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/20">
              <label htmlFor="m-profile-prefix" className="sr-only">
                Country calling code
              </label>
              <select
                id="m-profile-prefix"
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
                id="m-profile-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="803 456 7890"
                className="h-full min-w-0 flex-1 bg-white px-3 text-[15px] text-ink-950 placeholder:text-ink-400 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-600">
              Prefix {dialFor(country)} is used for verification messages.
            </p>
          </MobileField>
          <MobileField label="Residence Country" htmlFor="m-profile-country">
            <MobileSelect
              id="m-profile-country"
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
          <MobileField label="Expected Payday" htmlFor="m-profile-payday">
            <MobileSelect
              id="m-profile-payday"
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

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4 text-xs leading-relaxed text-ink-600">
          <p>
            Name and email are managed by your account. Employer and monthly salary amount are not
            collected in this build — salary is confirmed from bank transfers into your salary
            account.
          </p>
        </div>

        <div className="mt-6">
          <MobileButton onClick={submit} loading={saving}>
            Save changes
          </MobileButton>
        </div>
      </MobileCanvas>
    </div>
  );
}
