'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { resetPasswordSchema } from '@paysplit/shared';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthMobileHeader,
  AuthPasswordInput,
  AuthSubmitButton,
  AuthSuccessHero,
  authPrimaryButtonClass,
} from '@/components/auth/auth-ui';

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
      <>
        <AuthMobileHeader backHref="/login" />
        <div className="mt-9 text-center lg:mt-0">
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-7">
            Reset link missing
          </h1>
          <p className="mx-auto mt-2 max-w-[320px] text-[14px] leading-5 text-[#475467] lg:max-w-[380px] lg:text-[15px]">
            Open the reset link from your email, or request a new one.
          </p>
          <div className="mt-6">
            <Link
              href="/forgot-password"
              className={cn(authPrimaryButtonClass, 'mx-auto max-w-[360px]')}
            >
              Request a reset link
            </Link>
          </div>
        </div>
      </>
    );
  }

  if (done) {
    return (
      <>
        <AuthMobileHeader backHref="/login" />
        <div className="mt-9 text-center lg:mt-0">
          <AuthSuccessHero />
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-7">
            Password updated
          </h1>
          <p className="mx-auto mt-2 max-w-[320px] text-[14px] leading-5 text-[#475467] lg:max-w-[380px] lg:text-[15px]">
            Sign in with your new password. All other sessions have been signed out.
          </p>
          <div className="mt-6">
            <Link href="/login" className={cn(authPrimaryButtonClass, 'mx-auto max-w-[360px]')}>
              Sign in
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthMobileHeader backHref="/login" />

      <div className="flex flex-1 flex-col lg:block">
        <AuthHeading
          className="mt-[42px] lg:mt-0"
          title={
            <>
              <span className="lg:hidden">Reset Password</span>
              <span className="hidden lg:inline">Choose a new password</span>
            </>
          }
          subtitle={
            <>
              <span className="lg:hidden">Kindly Enter your new Password</span>
              <span className="hidden lg:inline">
                Use at least 12 characters with upper and lower case letters and a number.
              </span>
            </>
          }
        />

        <form
          className="mt-[34px] lg:mt-0"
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
            <div className="mb-4">
              <AuthAlert>{error}</AuthAlert>
            </div>
          ) : null}

          <div className="space-y-4 lg:space-y-4">
            <AuthField label="Password" htmlFor="new-password" error={errors.password?.message}>
              <AuthPasswordInput
                id="new-password"
                autoComplete="new-password"
                placeholder="Enter new password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'new-password-error' : undefined}
                {...register('password')}
              />
            </AuthField>
            <AuthField
              label="Confirm Password"
              htmlFor="confirm-new-password"
              error={errors.confirmPassword?.message}
            >
              <AuthPasswordInput
                id="confirm-new-password"
                autoComplete="new-password"
                placeholder="Re-enter new password"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? 'confirm-new-password-error' : undefined
                }
                {...register('confirmPassword')}
              />
            </AuthField>
          </div>

          <div className="mt-[30px] lg:-mx-6 lg:mt-8 lg:border-t lg:border-[#E4E7EC] lg:px-6 lg:pt-6">
            <AuthSubmitButton loading={isSubmitting}>
              <span className="lg:hidden">Continue</span>
              <span className="hidden lg:inline">Update password</span>
            </AuthSubmitButton>
          </div>
        </form>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center py-20 text-sm text-[#475467]"
          role="status"
        >
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading…
        </div>
      }
    >
      <ResetForm />
    </Suspense>
  );
}
