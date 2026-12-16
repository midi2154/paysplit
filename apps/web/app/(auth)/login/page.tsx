'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { loginSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Button, Field, Input } from '@/components/ui';

type LoginValues = z.infer<typeof loginSchema>;

const textLink =
  'rounded-sm font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const me = useMe();
  const [showPassword, setShowPassword] = useState(false);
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
    <div>
      <div className="text-center">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
          Sign in to PaySplit
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Pick up where you left off — your salary, rules and records are waiting.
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
        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-[56px]"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
              className="h-[56px] pr-12"
              aria-invalid={Boolean(errors.password)}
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
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-line accent-brand-500"
              defaultChecked
              disabled
            />
            Keep me signed in
          </label>
          <Link href="/forgot-password" className={`text-sm ${textLink}`}>
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          icon={<LogIn className="h-4 w-4" aria-hidden />}
        >
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-600">
        New to PaySplit?{' '}
        <Link href="/signup" className={textLink}>
          Create an account
        </Link>
      </p>

      <div className="mt-7 flex items-start gap-2.5 rounded-xl border border-line bg-ink-50 px-4 py-3 text-xs leading-relaxed text-ink-600">
        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden />
        <span>
          <strong className="font-semibold text-ink-800">Sandbox note.</strong> Use your own account
          or the seeded demo credentials from the README. No real money moves.
        </span>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-ink-600" role="status">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading sign in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
