'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Button, Field, Input } from '@/components/ui';
import { Logo } from '@/components/brand';

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await api.auth.login({ email, password });
      if (result.user.role !== 'admin') {
        await api.auth.logout().catch(() => undefined);
        throw new Error('This account does not have administrator access.');
      }
      await queryClient.invalidateQueries();
      router.replace('/admin');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-ink-950">
      <header className="border-b border-line">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-9">
          <Logo />
          <span className="rounded-full border border-line bg-mist-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-600">
            Admin console
          </span>
          <Link
            href="/login"
            className="ml-auto hidden items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950 sm:inline-flex"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Customer sign in
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="w-full max-w-[520px]">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-mist-50 px-3 py-1.5 text-xs font-semibold text-ink-600">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-500" aria-hidden /> Administrator access only
            </span>
            <h1 className="mt-5 font-display text-[30px] font-semibold tracking-tight sm:text-[34px]">
              Welcome back!
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Please enter your details to sign in to the PaySplit admin console.
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {error ? (
              <div
                className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <Field label="Email" htmlFor="admin-email">
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                className="h-[52px]"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>

            <Field label="Password" htmlFor="admin-password">
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-[52px] pr-12"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-ink-600 hover:bg-ink-50 hover:text-ink-950"
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" aria-hidden />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" aria-hidden />
                  )}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-xs text-ink-600">Use the seeded admin credentials from the README.</span>
              <Link href="/forgot-password" className="shrink-0 font-medium text-brand-700 hover:underline">
                Forgot password?
              </Link>
            </div>

            <div className="border-t border-line pt-5">
              <Button
                type="submit"
                size="lg"
                className="h-[52px] w-full rounded-xl"
                loading={loading}
                icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
              >
                Confirm
              </Button>
            </div>
          </form>

          <div className="mt-6 flex flex-col items-center justify-between gap-2 text-sm text-ink-600 sm:flex-row">
            <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-ink-950">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Customer sign in
            </Link>
            <Link href="/" className="font-medium hover:text-ink-950">
              PaySplit home
            </Link>
          </div>

          {me.isLoading ? (
            <p className="mt-6 flex items-center justify-center gap-2 text-xs text-ink-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking your session…
            </p>
          ) : null}
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 px-4 py-4 text-xs text-ink-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-9">
          <p>PaySplit 2026 · Admin console</p>
          <p>Sandbox environment · no real money moves</p>
        </div>
      </footer>
    </div>
  );
}
