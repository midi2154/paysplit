'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2, MailCheck, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { Input } from '@/components/ui';
import { useToast } from '@/components/toast';
import { cn } from '@/lib/cn';
import {
  AuthAlert,
  AuthField,
  AuthMobileHeader,
  AuthSubmitButton,
  AuthSuccessHero,
  authInputClass,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from '@/components/auth/auth-ui';

const RESEND_COOLDOWN_SECONDS = 60;

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const token = searchParams.get('token');
  const [state, setState] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'idle',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [resent, setResent] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        await api.auth.verifyEmail(token);
        if (!active) return;
        await queryClient.invalidateQueries({ queryKey: ['me'] });
        setState('success');
        toast({
          kind: 'success',
          title: 'Email verified',
          description: 'Continue onboarding to unlock money movement.',
        });
      } catch (error) {
        if (!active) return;
        setMessage(errorMessage(error));
        setState('error');
      }
    })();
    return () => {
      active = false;
    };
  }, [token, queryClient, toast]);

  if (state === 'verifying') {
    return (
      <div className="py-10 text-center" role="status">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-700" aria-hidden />
        <h1 className="mt-4 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-[28px]">
          Verifying your email…
        </h1>
        <p className="mt-2 text-sm text-[#475467]">One moment while we confirm your link.</p>
      </div>
    );
  }

  if (state === 'success') {
    return (
      <div className="text-center">
        <AuthSuccessHero />
        <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-[#101828] lg:text-[24px] lg:font-medium lg:leading-[28px]">
          Email verified
        </h1>
        <p className="mx-auto mt-2 max-w-[330px] text-[14px] leading-5 text-[#475467] lg:max-w-[420px] lg:text-[15px]">
          Your account is active. Next: add your country and phone number, then complete identity
          verification to unlock salary splitting.
        </p>
        <div className="mt-6 flex flex-col gap-3 lg:flex-row">
          <Link href="/onboarding" className={cn(authPrimaryButtonClass, 'lg:flex-1')}>
            Continue onboarding
          </Link>
          <Link href="/dashboard" className={cn(authSecondaryButtonClass, 'lg:flex-1')}>
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-danger">
          <XCircle className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-[28px]">
          That link did not work
        </h1>
        <p className="mx-auto mt-2 max-w-[330px] text-[14px] leading-5 text-[#475467] lg:max-w-[420px] lg:text-[15px]">
          {message ?? 'The verification link is invalid or has expired.'} Request a fresh one below.
        </p>
        <div className="mt-6">
          <Link
            href="/verify-email"
            className={cn(authPrimaryButtonClass, 'mx-auto max-w-[360px]')}
          >
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <AuthMobileHeader backHref="/login" />

      <div className="flex flex-1 flex-col lg:block">
        <div className="mt-9 text-center lg:mt-0">
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.01em] text-black lg:text-[24px] lg:font-medium lg:leading-7">
            <span className="lg:hidden">Check Your Email</span>
            <span className="hidden lg:inline">Verify your email</span>
          </h1>
          <p className="mx-auto mt-1 max-w-[340px] text-[14px] leading-5 text-[#475467] lg:max-w-none">
            Enter the email you signed up with and we will send a new verification link. Links
            expire after 24 hours.
          </p>
        </div>

        <form
          className="mt-9 lg:mt-0"
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          setMessage(null);
          setResending(true);
          try {
            await api.auth.resendVerification(email);
            setResent(true);
            setCooldown(RESEND_COOLDOWN_SECONDS);
          } catch (error) {
            setMessage(errorMessage(error));
          } finally {
            setResending(false);
          }
        }}
      >
        {message ? (
          <div className="mb-4">
            <AuthAlert>{message}</AuthAlert>
          </div>
        ) : null}
        <AuthField label="Email" htmlFor="verify-email">
          <Input
            id="verify-email"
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
          <AuthSubmitButton loading={resending} disabled={cooldown > 0}>
            {cooldown > 0
              ? `Request sent — resend in ${cooldown}s`
              : resent
                ? 'Request sent — check your inbox'
                : 'Resend verification link'}
          </AuthSubmitButton>
          {resent ? (
            <p role="status" className="mt-3 text-center text-sm leading-5 text-[#475467]">
              If that address needs verification, a new link is on its way.
            </p>
          ) : null}
        </div>
      </form>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-sm text-[#475467]">
        <MailCheck className="h-4 w-4 text-brand-700" aria-hidden />
        Already verified?{' '}
        <Link href="/login" className={authLinkClass}>
          Sign in
        </Link>
      </p>
      </div>
    </>
  );
}

export default function VerifyEmailPage() {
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
      <VerifyEmailInner />
    </Suspense>
  );
}
