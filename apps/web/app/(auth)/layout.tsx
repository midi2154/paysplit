import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Landmark, ShieldCheck, Split } from 'lucide-react';
import { Logo } from '@/components/brand';

const bullets = [
  {
    icon: Split,
    title: 'Rules that run themselves',
    body: 'Fixed or percentage allocations, executed in priority order when salary lands.',
  },
  {
    icon: Landmark,
    title: 'One account for salary',
    body: 'A dedicated collection account, with every kobo accounted for.',
  },
  {
    icon: ShieldCheck,
    title: 'Ledger-backed records',
    body: 'Double-entry, append-only, and a receipt for every disbursement.',
  },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-hero-glow p-10 text-white lg:flex xl:p-14">
        <div className="bg-grid absolute inset-0 opacity-30" aria-hidden />
        <div
          className="pointer-events-none absolute -right-64 top-1/4 h-[720px] w-[720px] rounded-full border border-white/[0.07]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-40 top-1/3 h-[520px] w-[520px] rounded-full border border-white/[0.06]"
          aria-hidden
        />

        <div className="relative">
          <Logo light />
        </div>

        <div className="relative my-auto max-w-xl py-8 xl:py-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-300">
            Salary, split on purpose
          </p>
          <h1 className="mt-5 font-display text-[42px] font-light leading-[1.02] tracking-[-0.025em] text-white xl:text-[50px]">
            Every payday, <span className="text-brand-300">exactly</span> where you meant it to go.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">
            PaySplit receives your salary into a dedicated collection account, then runs your
            savings and beneficiary rules automatically — with a clear record of every movement.
          </p>

          <div className="mt-10 space-y-4">
            {bullets.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04]">
                  <item.icon className="h-4 w-4 text-brand-300" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/50">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative hidden [@media(min-height:880px)]:block">
          <div className="max-w-sm rounded-[20px] border border-white/10 bg-white/[0.05] p-5 backdrop-blur">
            <div className="flex items-center justify-between text-xs text-white/50">
              <span>October salary split</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-400/15 px-2 py-0.5 font-semibold text-brand-200">
                <CheckCircle2 className="h-3 w-3" aria-hidden /> Successful
              </span>
            </div>
            <p className="mt-3 font-display text-[26px] font-medium leading-none tabular-nums text-white">
              ₦600,000.00
            </p>
            <div className="mt-4 space-y-2 text-sm">
              {[
                ['Emergency 10%', '₦60,000.00'],
                ['Mother', '₦100,000.00'],
                ['Brother', '₦50,000.00'],
                ['Savings', '₦200,000.00'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between text-white/65">
                  <span>{label}</span>
                  <span className="tabular-nums text-white">{value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-white/50">
                <span>Remains in salary account</span>
                <span className="tabular-nums text-brand-200">₦190,000.00</span>
              </div>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-white/50">
            © {new Date().getFullYear()} PaySplit. Sandbox only.
          </p>
        </div>
      </aside>

      <main id="main" className="relative flex min-h-screen flex-col bg-surface">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(70% 55% at 50% 0%, rgba(51, 167, 245, 0.10) 0%, transparent 70%)',
          }}
          aria-hidden
        />

        <div className="relative flex items-center justify-between px-5 pt-5 text-xs sm:px-8 lg:hidden">
          <span className="font-medium uppercase tracking-[0.16em] text-ink-600">
            Sandbox environment
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md font-medium text-ink-600 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            About PaySplit <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        <div className="relative flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
          <div className="w-full max-w-[440px]">
            <div className="mb-6 flex justify-center [&_svg]:h-11 [&_svg]:w-11">
              <Logo compact />
            </div>
            <div className="rounded-[20px] border border-line bg-white p-6 shadow-[0_24px_70px_-40px_rgba(23,25,24,0.35)] sm:p-8">
              {children}
            </div>
          </div>
        </div>

        <footer className="relative flex flex-wrap items-center justify-between gap-2 px-5 pb-6 text-xs text-ink-600 sm:px-8 lg:px-12">
          <span className="hidden lg:inline">
            © {new Date().getFullYear()} PaySplit. Sandbox only.
          </span>
          <span className="lg:hidden">© {new Date().getFullYear()} PaySplit</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md font-medium hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            About PaySplit <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </footer>
      </main>
    </div>
  );
}
