'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  AuthAlert,
  AuthField,
  AuthMobileHeader,
  AuthSubmitButton,
  authInputClass,
  authLinkClass,
  authPrimaryButtonClass,
} from '@/components/auth/auth-ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (sent) {
    return (
      <>
        <AuthMobileHeader backHref="/login" />
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
            <MailCheck className="h-7 w-7" aria-hidden />
          </div>
          <h1 className="mt-5 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-[28px]">
            Check your inbox
          </h1>
          <p className="mx-auto mt-2 max-w-[320px] text-[14px] leading-5 text-[#475467] lg:max-w-[380px] lg:text-[15px]">
            If an account exists for{' '}
            <strong className="font-semibold text-ink-950">{email}</strong>, a password reset link
            is on its way. It expires in one hour and can be used once.
          </p>
          <div className="mt-7">
            <Link href="/login" className={cn(authPrimaryButtonClass, 'mx-auto max-w-[360px]')}>
              Back to sign in
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthMobileHeader backHref="/login" />

      <div className="text-center lg:mb-5">
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-[28px]">
          <span className="lg:hidden">Forgot Password</span>
          <span className="hidden lg:inline">Reset your password</span>
        </h1>
        <p className="mt-1 text-[14px] leading-5 text-[#475467]">
          <span className="lg:hidden">Enter your registered email to reset password</span>
          <span className="hidden lg:inline">
            Enter the email you use for PaySplit and we will send a secure reset link.
          </span>
        </p>
      </div>

      <form
        className="mt-8 lg:mt-0"
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          setLoading(true);
          setError(null);
          try {
            await api.auth.forgotPassword(email);
            setSent(true);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setLoading(false);
          }
        }}
      >
        {error ? (
          <div className="mb-4">
            <AuthAlert>{error}</AuthAlert>
          </div>
        ) : null}
        <AuthField label="Email" htmlFor="forgot-email">
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            className={authInputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </AuthField>

        <div className="mt-6 lg:-mx-6 lg:mt-8 lg:border-t lg:border-[#E4E7EC] lg:px-6 lg:pt-6">
          <AuthSubmitButton loading={loading}>
            <span className="lg:hidden">Continue</span>
            <span className="hidden lg:inline">Send reset link</span>
          </AuthSubmitButton>
          <div className="mt-4 hidden justify-center lg:flex">
            <Link href="/login" className={authLinkClass}>
              Back to sign in
            </Link>
          </div>
        </div>
      </form>

      <div className="mt-6 flex justify-center lg:hidden">
        <Link href="/login" className={authLinkClass}>
          Back to sign in
        </Link>
      </div>
    </>
  );
}
