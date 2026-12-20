'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { resetPasswordSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { Button, ButtonLink, Field, Input } from '@/components/ui';

type Values = z.infer<typeof resetPasswordSchema>;

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const queryClient = useQueryClient();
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
        <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Reset link missing</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Open the reset link from your email, or request a new one.
        </p>
        <ButtonLink href="/forgot-password" size="lg" className="mt-6">
          Request a reset link
        </ButtonLink>
      </div>
    );
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <CheckCircle2 className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.02em]">Password updated</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Sign in with your new password. All other sessions have been signed out.
        </p>
        <ButtonLink href="/login" size="lg" className="mt-6">
          Sign in
        </ButtonLink>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
          Choose a new password
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Use at least 12 characters with upper and lower case letters and a number.
        </p>
      </div>

      <form
        className="mt-7 space-y-4"
        onSubmit={handleSubmit(async (values) => {
          setError(null);
          try {
            await api.auth.resetPassword({
              token,
              password: values.password,
              confirmPassword: values.confirmPassword,
            });
            // The server revokes every session; drop any cached user so /login does not bounce.
            queryClient.clear();
            setDone(true);
          } catch (err) {
            setError(errorMessage(err));
          }
        })}
        noValidate
      >
        {error ? (
          <div
            className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {error}
          </div>
        ) : null}
        <Field label="New password" htmlFor="new-password" error={errors.password?.message}>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            className="h-[56px]"
            {...register('password')}
          />
        </Field>
        <Field
          label="Confirm new password"
          htmlFor="confirm-new-password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirm-new-password"
            type="password"
            autoComplete="new-password"
            className="h-[56px]"
            {...register('confirmPassword')}
          />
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
        <div className="flex items-center justify-center py-20 text-sm text-ink-600" role="status">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading…
        </div>
      }
    >
      <ResetForm />
    </Suspense>
  );
}
