'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { Button, ButtonLink, Field, Input } from '@/components/ui';
import { useToast } from '@/components/toast';

const textLink =
  'rounded-sm font-medium text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2';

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
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" aria-hidden />
        <h1 className="mt-4 text-[24px] font-semibold tracking-[-0.02em]">Verifying your email…</h1>
        <p className="mt-2 text-sm text-ink-600">One moment while we confirm your link.</p>
      </div>
    );
  }

  if (state === 'success') {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <CheckCircle2 className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.02em]">Email verified</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Your account is active. Next: add your country and phone number, then complete identity
          verification to unlock salary splitting.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <ButtonLink href="/onboarding" size="lg" className="w-full">
            Continue onboarding
          </ButtonLink>
          <ButtonLink href="/dashboard" variant="secondary" size="lg" className="w-full">
            Go to dashboard
          </ButtonLink>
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
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.02em]">
          That link did not work
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          {message ?? 'The verification link is invalid or has expired.'} Request a fresh one below.
        </p>
        <ButtonLink href="/verify-email" variant="secondary" size="lg" className="mt-6">
          Request a new link
        </ButtonLink>
      </div>
    );
  }

  return (
    <div>
      <div className="text-center">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
          Verify your email
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-600">
          Enter the email you signed up with and we will send a new verification link. Links expire
          after 24 hours.
        </p>
      </div>

      <form
        className="mt-7 space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            await api.auth.resendVerification(email);
            setResent(true);
          } catch (error) {
            setMessage(errorMessage(error));
          }
        }}
      >
        {message ? (
          <div
            className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {message}
          </div>
        ) : null}
        <Field label="Email address" htmlFor="verify-email">
          <Input
            id="verify-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="h-[56px]"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={resent}>
          {resent ? 'Request sent — check your inbox' : 'Resend verification link'}
        </Button>
      </form>

      <p className="mt-6 flex items-center justify-center gap-1 text-center text-sm text-ink-600">
        <MailCheck className="h-4 w-4 text-brand-600" aria-hidden />
        Already verified?{' '}
        <Link href="/login" className={textLink}>
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-ink-600" role="status">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> Loading…
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
