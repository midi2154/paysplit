'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { registerSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthMobileHeader,
  AuthPasswordInput,
  AuthStepCard,
  AuthSubmitButton,
  AuthSuccessHero,
  AuthSwitchPrompt,
  authInputClass,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from '@/components/auth/auth-ui';

interface SignupValues {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

function Requirement({ met, children }: { met: boolean; children: string }) {
  return (
    <li className={cn('flex items-center gap-1.5', met ? 'text-brand-700' : 'text-[#475467]')}>
      <CheckCircle2 className={cn('h-3.5 w-3.5', met ? 'opacity-100' : 'opacity-40')} aria-hidden />
      {children}
    </li>
  );
}

const RESEND_COOLDOWN_SECONDS = 60;

export default function SignupPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; firstName: string } | null>(null);
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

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
      setCreated({ email: values.email, firstName: values.firstName });
      setResent(false);
      setResendError(null);
      setCooldown(0);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  if (created) {
    const resend = async () => {
      setResending(true);
      setResendError(null);
      try {
        await api.auth.resendVerification(created.email);
        setResent(true);
        setCooldown(RESEND_COOLDOWN_SECONDS);
      } catch (error) {
        setResendError(errorMessage(error));
      } finally {
        setResending(false);
      }
    };

    return (
      <>
        <AuthMobileHeader
          backHref="/login"
          right={
            <AuthSwitchPrompt prompt="Already have an account?" linkLabel="Login" href="/login" />
          }
        />

        <div className="flex flex-1 flex-col lg:block">
          <AuthSuccessHero className="-mx-4 -mt-[29px] w-auto lg:mx-0 lg:mt-0" />
          <div className="mt-2 text-center lg:-mt-2">
            <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-[#101828] lg:text-[24px] lg:font-medium lg:leading-7">
              Welcome to PaySplit, {created.firstName}
            </h1>
            <p className="mx-auto mt-1 max-w-[330px] text-[14px] leading-5 text-[#475467] lg:max-w-[511px]">
              Your account has been created successfully. Check your inbox to verify your email,
              then personalise your profile and set up your salary partitions in under 3 minutes.
            </p>
          </div>

          <div className="mt-[37px] flex flex-col lg:mt-6 lg:grid lg:grid-cols-2 lg:gap-4">
            <div className="relative">
              <AuthStepCard
                step="Step 1"
                title="Profile & Identity Verification"
                description="Biometric liveness"
                active
              />
              <span
                className="mx-auto my-[7px] block h-5 w-px border-l border-dashed border-[#C9CDD2] lg:hidden"
                aria-hidden
              />
            </div>
            <AuthStepCard
              step="Step 2"
              title="Setup Checklist"
              description="Income, vaults & rules"
            />
          </div>

          {resendError ? (
            <div className="mt-4">
              <AuthAlert>{resendError}</AuthAlert>
            </div>
          ) : null}
          {resent ? (
            <p
              role="status"
              className="mt-4 rounded-xl border border-success/30 bg-[#e8f7ec] px-4 py-3 text-center text-sm leading-5 text-[#1f6f36]"
            >
              Verification email sent. Check your inbox again.
            </p>
          ) : null}

          <div className="mt-auto flex flex-col gap-4 pt-10 lg:mt-6 lg:flex-row-reverse lg:gap-3">
            <button
              type="button"
              onClick={resend}
              disabled={resending || cooldown > 0}
              className={cn(authPrimaryButtonClass, 'lg:flex-1')}
            >
              {resending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification email'}
            </button>
            <Link href="/login" className={cn(authSecondaryButtonClass, 'lg:flex-1')}>
              Back to sign in
            </Link>
          </div>

          <p className="mt-4 hidden text-center text-sm text-[#475467] lg:block">
            Already verified?{' '}
            <Link href="/login" className={authLinkClass}>
              Sign in
            </Link>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthMobileHeader
        backHref="/login"
        right={
          <AuthSwitchPrompt prompt="Already have an account?" linkLabel="Login" href="/login" />
        }
      />

      <div className="flex flex-1 flex-col lg:block">
        <AuthHeading
          large
          className="mt-[29px] lg:mt-0"
          title="Create Account"
          subtitle="Enter your details, to create your account"
        />

        <form onSubmit={onSubmit} className="mt-9 lg:mt-0" noValidate>
          {formError ? (
            <div className="mb-4">
              <AuthAlert>{formError}</AuthAlert>
            </div>
          ) : null}

          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <AuthField label="First Name" htmlFor="firstName" error={errors.firstName?.message}>
                <Input
                  id="firstName"
                  autoComplete="given-name"
                  placeholder="e.g John"
                  className={authInputClass}
                  aria-invalid={Boolean(errors.firstName)}
                  aria-describedby={errors.firstName ? 'firstName-error' : undefined}
                  {...register('firstName')}
                />
              </AuthField>
              <AuthField label="Last Name" htmlFor="lastName" error={errors.lastName?.message}>
                <Input
                  id="lastName"
                  autoComplete="family-name"
                  placeholder="e.g John"
                  className={authInputClass}
                  aria-invalid={Boolean(errors.lastName)}
                  aria-describedby={errors.lastName ? 'lastName-error' : undefined}
                  {...register('lastName')}
                />
              </AuthField>
            </div>

            <AuthField label="Email Address" htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="e.g John@gmail.com"
                className={authInputClass}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
            </AuthField>

            <AuthField label="Password" htmlFor="password" error={errors.password?.message}>
              <AuthPasswordInput
                id="password"
                autoComplete="new-password"
                placeholder="Create a password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'password-error' : 'password-hint'}
                {...register('password')}
              />
              <ul id="password-hint" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <Requirement met={password.length >= 12}>12+ characters</Requirement>
                <Requirement met={/[A-Z]/.test(password)}>Uppercase letter</Requirement>
                <Requirement met={/[a-z]/.test(password)}>Lowercase letter</Requirement>
                <Requirement met={/[0-9]/.test(password)}>Number</Requirement>
              </ul>
            </AuthField>

            <AuthField
              label="Confirm password"
              htmlFor="confirmPassword"
              error={errors.confirmPassword?.message}
            >
              <AuthPasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined}
                {...register('confirmPassword')}
              />
            </AuthField>

            <div>
              <label className="flex items-start gap-2.5 text-[13px] leading-5 text-[#475467] lg:text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-[#D0D5DD] accent-brand-700"
                  aria-invalid={Boolean(errors.acceptTerms)}
                  {...register('acceptTerms')}
                />
                <span>
                  I agree to the PaySplit sandbox terms and understand no real money moves.
                </span>
              </label>
              {errors.acceptTerms ? (
                <p className="mt-1.5 text-[13px] text-danger" role="alert">
                  {errors.acceptTerms.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-10 lg:-mx-6 lg:mt-8 lg:border-t lg:border-[#E4E7EC] lg:px-6 lg:pt-6">
            <AuthSubmitButton loading={isSubmitting}>
              <span className="lg:hidden">Sign Up</span>
              <span className="hidden lg:inline">Create account</span>
            </AuthSubmitButton>
            <p className="mt-3 hidden text-center text-base leading-6 text-[#6C6C6C] lg:block">
              Already have an account?{' '}
              <Link
                href="/login"
                className="rounded-sm font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                Sign in
              </Link>
            </p>
          </div>
        </form>
      </div>
    </>
  );
}
