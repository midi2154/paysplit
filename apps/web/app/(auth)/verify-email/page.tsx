'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui';
import { useToast } from '@/components/toast';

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
        toast({ kind: 'success', title: 'Email verified', description: 'Continue onboarding to unlock money movement.' });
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
      <div className="py-10 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" />
        <h1 className="mt-4 text-xl font-semibold">Verifying your email…</h1>
        <p className="mt-2 text-sm text-ink-600">One moment while we confirm your link.</p>
      </div>
    );
  }

  if (state === 'success') {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-[28px] font-semibold tracking-tight">Email verified</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          Your account is active. Next: add your country and phone number, then complete identity
          verification to unlock salary splitting.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/onboarding">
            <Button size="lg" className="w-full">
              Continue onboarding
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="secondary" size="lg" className="w-full">
              Go to dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-danger">
          <XCircle className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-[26px] font-semibold tracking-tight">That link did not work</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">
          {message ?? 'The verification link is invalid or has expired.'} Request a fresh one below.
        </p>
        <Link href="/verify-email" className="mt-5 inline-block">
          <Button variant="secondary">Request a new link</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <MailCheck className="h-6 w-6" />
      </div>
      <h1 className="text-[26px] font-semibold tracking-tight">Verify your email</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        Enter the email you signed up with and we will send a new verification link. Links expire
        after 24 hours.
      </p>
      <form
        className="mt-6 space-y-4"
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
          <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
            {message}
          </div>
        ) : null}
        <Field label="Email address" htmlFor="verify-email">
          <Input
            id="verify-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={resent}>
          {resent ? 'Request sent — check your inbox' : 'Resend verification link'}
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink-600">
        Already verified?{' '}
        <Link href="/login" className="link">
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
        <div className="flex items-center justify-center py-20 text-sm text-ink-600">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
