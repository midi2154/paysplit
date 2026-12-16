'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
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
    <div className="grid min-h-screen bg-hero-glow text-white lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between p-10 lg:flex">
        <div className="bg-grid absolute inset-0 opacity-30" aria-hidden />
        <div className="relative">
          <Logo light />
          <p className="mt-1 pl-[46px] text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-300">
            Admin console
          </p>
        </div>
        <div className="relative max-w-md">
          <ShieldCheck className="h-8 w-8 text-brand-300" />
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight">
            Observe the money flow. Audit every action.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/60">
            The admin console is separate from the customer app. It exposes users, verification state,
            salary transactions, destination configuration, split outcomes, reconciliation findings and
            the audit log. Every administrative action is recorded.
          </p>
        </div>
        <p className="relative text-xs text-white/40">Sandbox environment · no real money moves</p>
      </div>

      <div className="flex items-center justify-center bg-mist-50 p-6 text-ink-950">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo />
          </div>
          <Link href="/login" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-ink-950">
            <ArrowLeft className="h-4 w-4" /> Customer sign in
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-ink-950/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-600" /> Administrator access only
          </span>
          <h1 className="mt-5 text-[28px] font-semibold tracking-tight">Admin sign in</h1>
          <p className="mt-2 text-sm text-ink-600">Use the seeded admin credentials from the README.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
                {error}
              </div>
            ) : null}
            <Field label="Admin email" htmlFor="admin-email">
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>
            <Field label="Password" htmlFor="admin-password">
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={loading} icon={<ShieldCheck className="h-4 w-4" />}>
              Sign in to admin
            </Button>
          </form>
          <div className="mt-5 flex items-center justify-between text-sm text-ink-600">
            <Link href="/forgot-password" className="link">Forgot password?</Link>
            <Link href="/" className="inline-flex items-center gap-1 font-medium hover:text-ink-950">
              PaySplit home
            </Link>
          </div>
          {me.isLoading ? (
            <p className="mt-6 flex items-center gap-2 text-xs text-ink-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking your session…
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
