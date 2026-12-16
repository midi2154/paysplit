'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { loginSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Button, Field, Input } from '@/components/ui';

type LoginValues = z.infer<typeof loginSchema>;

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
          ? next ?? '/admin'
          : next ?? (result.user.emailVerified ? '/dashboard' : '/verify-email');
      router.replace(destination);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Welcome back</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-tight text-ink-950">Sign in to PaySplit</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        Pick up where you left off — your salary, rules and records are waiting.
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        {formError ? (
          <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
            {formError}
          </div>
        ) : null}
        <Field label="Email address" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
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
              className="pr-11"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-600 hover:bg-mist-100"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-ink-600">
            <input type="checkbox" className="h-4 w-4 rounded border-ink-950/20" defaultChecked disabled />
            Keep me signed in
          </label>
          <Link href="/forgot-password" className="link text-sm">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} icon={<LogIn className="h-4 w-4" />}>
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-600">
        New to PaySplit?{' '}
        <Link href="/signup" className="link">
          Create an account
        </Link>
      </p>
      <p className="mt-8 rounded-xl bg-mist-100 px-4 py-3 text-xs leading-relaxed text-ink-600">
        <strong className="font-semibold text-ink-800">Sandbox note.</strong> Use your own account or
        the seeded demo credentials from the README. No real money moves.
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-ink-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading sign in…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
