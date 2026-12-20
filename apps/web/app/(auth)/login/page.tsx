'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { loginSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Input } from '@/components/ui';
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthMobileHeader,
  AuthPasswordInput,
  AuthSubmitButton,
  AuthSwitchPrompt,
  authInputClass,
  authLinkClass,
} from '@/components/auth/auth-ui';

type LoginValues = z.infer<typeof loginSchema>;

/** Biometric-scan tile from the App Design login frame. Native biometrics are
 * not available in this web build, so it is rendered disabled and labelled. */
function ScanTile() {
  return (
    <button
      type="button"
      disabled
      aria-label="Scan to sign in (not available in this build)"
      title="Scan to sign in is not available in this build"
      className="mx-auto mt-12 grid h-11 w-11 cursor-not-allowed place-items-center rounded-xl bg-[#EBF6FE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 lg:hidden"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6 text-brand-500"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
      >
        <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8" />
        <path d="M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8" />
        <path d="M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16" />
        <path d="M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" />
        <rect x="8" y="8" width="8" height="8" rx="2.5" />
        <path d="M6 12h12" />
      </svg>
    </button>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const me = useMe();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const requestedNext = searchParams.get('next');
  const next =
    requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//')
      ? requestedNext
      : null;

  useEffect(() => {
    if (!me.data) return;
    if (me.data.user.role === 'admin') router.replace(next ?? '/admin');
    else router.replace(next ?? (me.data.user.emailVerified ? '/dashboard' : '/verify-email'));
  }, [me.data, next, router]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await api.auth.login(values);
      await me.refetch();
      const destination =
        result.user.role === 'admin'
          ? (next ?? '/admin')
          : (next ?? (result.user.emailVerified ? '/dashboard' : '/verify-email'));
      router.replace(destination);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  return (
    <div className="flex flex-1 flex-col lg:block">
      <AuthMobileHeader
        right={
          <AuthSwitchPrompt prompt="Don’t have an account?" linkLabel="Sign Up" href="/signup" />
        }
      />

      <AuthHeading
        title="Welcome back!"
        subtitle="Enter your details, to log in to your account"
      />

      <form onSubmit={onSubmit} className="mt-10 lg:mt-0" noValidate>
        {formError ? (
          <div className="mb-4">
            <AuthAlert>{formError}</AuthAlert>
          </div>
        ) : null}

        <div className="space-y-4">
          <AuthField label="Email" htmlFor="email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              className={authInputClass}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
          </AuthField>
          <AuthField label="Password" htmlFor="password" error={errors.password?.message}>
            <AuthPasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
          </AuthField>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3 lg:justify-between">
          <label className="hidden items-center gap-2 text-sm font-medium leading-5 text-[#344054] lg:flex">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-[#D0D5DD] accent-brand-700 disabled:opacity-70"
              disabled
            />
            Remember for 30 days
          </label>
          <Link href="/forgot-password" className={authLinkClass}>
            <span className="lg:hidden">Forgot password</span>
            <span className="hidden lg:inline">Forgot password?</span>
          </Link>
        </div>

        <div className="mt-10 lg:-mx-6 lg:mt-8 lg:border-t lg:border-[#E4E7EC] lg:px-6 lg:pt-6">
          <AuthSubmitButton loading={isSubmitting}>
            <span className="lg:hidden">Login</span>
            <span className="hidden lg:inline">Sign in</span>
          </AuthSubmitButton>
          <p className="mt-3 hidden text-center text-base leading-6 text-[#6C6C6C] lg:block">
            Don’t have an account?{' '}
            <Link
              href="/signup"
              className="rounded-sm font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              Create One
            </Link>
          </p>
        </div>

        <ScanTile />
      </form>

      <p className="mt-auto pb-0 pt-10 text-center text-[14px] font-medium leading-5 text-[#0F324A] lg:hidden">
        Not Progress? <span className="text-brand-700">Switch Account</span>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center py-20 text-sm text-[#475467]"
          role="status"
        >
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading sign in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
