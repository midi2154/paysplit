'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { resetPasswordSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui';

type Values = z.infer<typeof resetPasswordSchema>;

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: '', confirmPassword: '' },
  });

  if (!token) {
    return (
      <div className="text-center">
        <h1 className="text-[26px] font-semibold">Reset link missing</h1>
        <p className="mt-2 text-sm text-ink-600">
          Open the reset link from your email, or request a new one.
        </p>
        <Link href="/forgot-password" className="mt-5 inline-block">
          <Button>Request a reset link</Button>
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-[28px] font-semibold tracking-tight">Password updated</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          Sign in with your new password. All other sessions have been signed out.
        </p>
        <Link href="/login" className="mt-6 inline-block">
          <Button size="lg">Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <h1 className="text-[28px] font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        Use at least 12 characters with upper and lower case letters and a number.
      </p>
      <form
        className="mt-6 space-y-4"
        onSubmit={handleSubmit(async (values) => {
          setError(null);
          try {
            await api.auth.resetPassword({ token, password: values.password, confirmPassword: values.confirmPassword });
            setDone(true);
          } catch (err) {
            setError(errorMessage(err));
          }
        })}
        noValidate
      >
        {error ? (
          <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </div>
        ) : null}
        <Field label="New password" htmlFor="new-password" error={errors.password?.message}>
          <Input id="new-password" type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm-new-password" error={errors.confirmPassword?.message}>
          <Input id="confirm-new-password" type="password" autoComplete="new-password" {...register('confirmPassword')} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Update password
        </Button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-ink-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
        </div>
      }
    >
      <ResetForm />
    </Suspense>
  );
}
