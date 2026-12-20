'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Globe, Loader2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Logo } from '@/components/brand';
import { AdminField, adminInputClass } from '@/components/admin/admin-ui';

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
    <div className="min-h-screen bg-white text-ink-950 sm:p-5">
      <div className="mx-auto flex min-h-screen w-full max-w-[1400px] flex-col bg-white sm:min-h-[calc(100vh-40px)] sm:rounded-[20px]">
        <header className="flex h-[72px] shrink-0 items-center border-b border-line px-5 sm:px-8">
          <Logo />
        </header>

        <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="w-full max-w-[492px]">
            <div className="text-center">
              <h1 className="text-2xl font-medium leading-7 text-black">Welcome back!</h1>
              <p className="mt-1 text-sm leading-5 text-[#475467]">
                Please enter your details, to log in to your account
              </p>
            </div>

            <form onSubmit={submit} className="mt-6">
              {error ? (
                <div
                  className="mb-4 rounded-xl border border-[#A93226]/20 bg-[#F7EDED] px-4 py-3 text-sm text-[#A93226]"
                  role="alert"
                >
                  {error}
                </div>
              ) : null}

              <div className="space-y-4">
                <AdminField label="Email" htmlFor="admin-email">
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    className={adminInputClass}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </AdminField>

                <AdminField label="Password" htmlFor="admin-password">
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="******"
                      className={`${adminInputClass} pr-[52px]`}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-2.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-[#464646] transition hover:bg-ink-50 hover:text-ink-950"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                      ) : (
                        <Eye className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                      )}
                    </button>
                  </div>
                </AdminField>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <label
                  htmlFor="admin-remember"
                  className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium leading-5 text-[#344054]"
                >
                  <input
                    id="admin-remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="h-4 w-4 rounded border-[#D0D5DD] accent-brand-700"
                  />
                  Remember for 30 days
                </label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium leading-5 text-brand-700 hover:underline"
                >
                  Forgot password
                </Link>
              </div>

              <div className="mt-8 border-t border-[#E4E7EC] pb-6 pt-8">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-[60px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-base font-medium leading-6 text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                  Confirm
                </button>
              </div>
            </form>

            {me.isLoading ? (
              <p className="mt-4 flex items-center justify-center gap-2 text-xs text-ink-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking your session…
              </p>
            ) : null}
          </div>
        </main>

        <footer className="flex h-[72px] shrink-0 items-center justify-between gap-3 border-t border-line px-5 sm:px-8">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm leading-[21px]">
            <span className="text-ink-950">Paysplit 2026</span>
            <span className="text-ink-600 underline underline-offset-[3px]">Terms of Use</span>
            <span className="text-ink-600 underline underline-offset-[3px]">Privacy Policy</span>
          </div>
          <div className="hidden items-center gap-2.5 text-sm leading-[21px] sm:flex">
            <span className="inline-flex items-center gap-1.5 text-ink-950">
              <Globe className="h-4 w-4" aria-hidden /> English
            </span>
            <span className="text-ink-600 underline underline-offset-[3px]">United States</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
