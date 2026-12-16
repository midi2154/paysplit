import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Landmark, ShieldCheck, Split } from 'lucide-react';
import { Logo } from '@/components/brand';

const bullets = [
  { icon: Split, title: 'Rules that run themselves', body: 'Fixed or percentage allocations, executed in priority order when salary lands.' },
  { icon: Landmark, title: 'One account for salary', body: 'A dedicated collection account, with every kobo accounted for.' },
  { icon: ShieldCheck, title: 'Ledger-backed records', body: 'Double-entry, append-only, and a receipt for every disbursement.' },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-mist-50 lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-hero-glow relative hidden min-h-screen flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div className="bg-grid absolute inset-0 opacity-40" aria-hidden />
        <div className="relative">
          <Logo light />
          <div className="mt-16 max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-300">
              Salary, split on purpose
            </p>
            <h1 className="mt-4 text-[40px] font-semibold leading-[1.08] tracking-tight">
              Every payday, <span className="text-brand-300">exactly</span> where you meant it to go.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/65">
              PaySplit receives your salary into a dedicated collection account, then runs your
              savings and beneficiary rules automatically — with a clear record of every movement.
            </p>
          </div>
          <div className="mt-10 space-y-4">
            {bullets.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5">
                  <item.icon className="h-4 w-4 text-brand-300" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/55">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mt-12 max-w-sm rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur">
          <div className="flex items-center justify-between text-xs text-white/50">
            <span>October salary split</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-400/15 px-2 py-0.5 font-semibold text-brand-200">
              <CheckCircle2 className="h-3 w-3" /> Successful
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums">₦600,000.00</p>
          <div className="mt-4 space-y-2.5 text-sm">
            {[
              ['Emergency 10%', '₦60,000.00'],
              ['Mother', '₦100,000.00'],
              ['Brother', '₦50,000.00'],
              ['Savings', '₦200,000.00'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between text-white/70">
                <span>{label}</span>
                <span className="tabular-nums text-white">{value}</span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-white/50">
              <span>Remains in salary account</span>
              <span className="tabular-nums text-brand-200">₦190,000.00</span>
            </div>
          </div>
        </div>
      </aside>

      <main id="main" className="flex min-h-screen flex-col px-5 py-8 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between lg:hidden">
          <Logo />
          <span className="text-xs font-medium text-ink-600">Sandbox environment</span>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[420px]">{children}</div>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-600">
          <span>© {new Date().getFullYear()} PaySplit. Sandbox only.</span>
          <Link href="/" className="inline-flex items-center gap-1 font-medium hover:text-ink-900">
            About PaySplit <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </footer>
      </main>
    </div>
  );
}
