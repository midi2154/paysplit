'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, MailCheck, UserPlus } from 'lucide-react';
import { registerSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui';

interface SignupValues {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const textLink =
  'rounded-sm font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

function Requirement({ met, children }: { met: boolean; children: string }) {
  return (
    <li
      className={
        met ? 'flex items-center gap-1.5 text-brand-700' : 'flex items-center gap-1.5 text-ink-600'
      }
    >
      <CheckCircle2 className={`h-3.5 w-3.5 ${met ? 'opacity-100' : 'opacity-40'}`} aria-hidden />
      {children}
    </li>
  );
}

export default function SignupPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(registerSchema) as any,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });
  const password = watch('password');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await api.auth.register({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword,
        acceptTerms: true,
      });
      setCreated(values.email);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  if (created) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <MailCheck className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.02em]">Check your inbox</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          We sent a verification link to{' '}
          <strong className="font-semibold text-ink-900">{created}</strong>. Open it to activate
          your PaySplit account.
        </p>
        <div className="mt-6 rounded-xl border border-line bg-ink-50 p-4 text-left text-sm text-ink-600">
          <p className="font-semibold text-ink-900">Link expired or not arrived?</p>
          <p className="mt-1 leading-relaxed">
            You can request a fresh link once every few minutes.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={async () => {
              await api.auth.resendVerification(created).catch(() => undefined);
              setResent(true);
            }}
          >
            {resent ? 'Link requested' : 'Resend verification'}
          </Button>
        </div>
        <p className="mt-6 text-sm text-ink-600">
          Already verified?{' '}
          <Link href="/login" className={textLink}>
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
          Create your account
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Set up your account now. You can configure wallets and rules before verification — money
          movement unlocks only after KYC is approved.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
        {formError ? (
          <div
            className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {formError}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" error={errors.firstName?.message}>
            <Input
              id="firstName"
              autoComplete="given-name"
              className="h-[56px]"
              {...register('firstName')}
            />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName?.message}>
            <Input
              id="lastName"
              autoComplete="family-name"
              className="h-[56px]"
              {...register('lastName')}
            />
          </Field>
        </div>
        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-[56px]"
            {...register('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className="h-[56px] pr-12"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-500 hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <Requirement met={password.length >= 12}>12+ characters</Requirement>
            <Requirement met={/[A-Z]/.test(password)}>Uppercase letter</Requirement>
            <Requirement met={/[a-z]/.test(password)}>Lowercase letter</Requirement>
            <Requirement met={/[0-9]/.test(password)}>Number</Requirement>
          </ul>
        </Field>
        <Field
          label="Confirm password"
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="h-[56px]"
            {...register('confirmPassword')}
          />
        </Field>
        <div>
          <label className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-600">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-line accent-brand-500"
              {...register('acceptTerms')}
            />
            <span>I agree to the PaySplit sandbox terms and understand no real money moves.</span>
          </label>
          {errors.acceptTerms ? <p className="field-error">{errors.acceptTerms.message}</p> : null}
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          icon={<UserPlus className="h-4 w-4" aria-hidden />}
        >
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-600">
        Already have an account?{' '}
        <Link href="/login" className={textLink}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
