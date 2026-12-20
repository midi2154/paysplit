'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Globe, Loader2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Button, Field, Input } from '@/components/ui';
import { Logo } from '@/components/brand';

const REMEMBER_KEY = 'paysplit_admin_remembered_email';

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setEmail(saved);
        setRemember(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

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
      try {
        if (remember) window.localStorage.setItem(REMEMBER_KEY, email.trim());
        else window.localStorage.removeItem(REMEMBER_KEY);
      } catch {
        /* storage unavailable */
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
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-3 px-5 sm:px-8">
          <Logo />
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Customer sign in
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-5 py-10 sm:py-16">
        <div className="w-full max-w-[540px]">
          <div className="rounded-[20px] border border-line bg-white shadow-[0_20px_24px_-4px_rgba(16,24,40,0.08),0_8px_8px_-4px_rgba(16,24,40,0.04)]">
            <div className="px-6 pb-0 pt-6 text-center">
              <h1 className="text-[24px] font-medium leading-7 text-ink-950">Welcome back!</h1>
              <p className="mt-1 text-sm leading-5 text-ink-700">
                Please enter your details, to log in to your account
              </p>
            </div>

            <form onSubmit={submit} className="px-6 pb-6 pt-5">
              {error ? (
                <div
                  className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"
                  role="alert"
                >
                  {error}
                </div>
              ) : null}

              <div className="space-y-4">
                <Field label="Email" htmlFor="admin-email">
                  <Input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    className="h-[60px] rounded-xl px-3.5 text-[15px]"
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
                      placeholder="••••••"
                      className="h-[60px] rounded-xl pl-3.5 pr-12 text-[15px]"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-ink-600 hover:bg-ink-50 hover:text-ink-950"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" aria-hidden />
                      ) : (
                        <Eye className="h-5 w-5" aria-hidden />
                      )}
                    </button>
                  </div>
                </Field>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="admin-remember"
                  className="inline-flex items-center gap-2 text-sm font-medium text-ink-800"
                >
                  <input
                    id="admin-remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="h-4 w-4 rounded border-ink-300 accent-brand-700"
                  />
                  Remember for 30 days
                </label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-brand-700 hover:underline"
                >
                  Forgot password
                </Link>
              </div>

              <div className="mt-8 border-t border-line pb-0 pt-6">
                <Button
                  type="submit"
                  size="lg"
                  loading={loading}
                  className="h-[60px] w-full rounded-xl text-[16px]"
                >
                  Confirm
                </Button>
              </div>
            </form>
          </div>

          <p className="mt-4 text-center text-xs leading-relaxed text-ink-600">
            Administrator access only. Use the seeded admin credentials from the README.
          </p>

          {me.isLoading ? (
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-ink-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking your session…
            </p>
          ) : null}
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex min-h-[72px] max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-ink-950">Paysplit 2026</span>
            <span className="text-ink-400 underline underline-offset-2">Terms of Use</span>
            <span className="text-ink-400 underline underline-offset-2">Privacy Policy</span>
          </div>
          <div className="hidden items-center gap-3 sm:flex">
            <span className="inline-flex items-center gap-1.5 text-ink-950">
              <Globe className="h-4 w-4" aria-hidden /> English
            </span>
            <span className="text-ink-400 underline underline-offset-2">United States</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
