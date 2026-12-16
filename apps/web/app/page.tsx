import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  CheckCircle2,
  Fingerprint,
  Landmark,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Split,
  Wallet,
} from 'lucide-react';
import { Logo } from '@/components/brand';
import { Badge, ButtonLink, Money } from '@/components/ui';

const steps = [
  {
    title: 'Get a dedicated salary account',
    body: 'After KYC approval, PaySplit provisions a collection account in your name. Share it with your employer once.',
    icon: Landmark,
  },
  {
    title: 'Tell PaySplit where salary goes',
    body: 'Create savings wallets and beneficiaries, then add fixed or percentage rules with a priority order.',
    icon: Split,
  },
  {
    title: 'Salary arrives. Rules run.',
    body: 'On a confirmed pay-in, rules execute in order. Anything that cannot be fully funded is skipped whole — the rest stays put.',
    icon: RefreshCw,
  },
];

const features = [
  {
    title: 'A rule engine you can reason about',
    body: 'Percentages use your original salary as the base. Amounts floor to the kobo. Priorities break ties by creation order.',
    icon: Sparkles,
  },
  {
    title: 'Double-entry, append-only ledger',
    body: 'Every movement is balanced and derived from immutable journal lines. Corrections are compensating entries, never rewrites.',
    icon: BookOpenCheck,
  },
  {
    title: 'Transfers that cannot double-pay',
    body: 'Deterministic idempotency keys, provider reconciliation before retry, and terminal states that never regress.',
    icon: RefreshCw,
  },
  {
    title: 'Verification gates money movement',
    body: 'You can configure everything before KYC. The backend blocks activation, transfers and pay-ins until approval.',
    icon: Fingerprint,
  },
];

const example = [
  ['Emergency 10%', '10% of salary', '₦60,000.00', 'Wallet'],
  ['Mother', 'Fixed', '₦100,000.00', 'Beneficiary'],
  ['Brother', 'Fixed', '₦50,000.00', 'Beneficiary'],
  ['Savings', 'Fixed', '₦200,000.00', 'Wallet'],
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-mist-50">
      <header className="sticky top-0 z-40 border-b border-ink-950/5 bg-mist-50/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="ml-6 hidden items-center gap-6 text-sm font-medium text-ink-600 md:flex" aria-label="Primary">
            <a href="#how" className="hover:text-ink-950">How it works</a>
            <a href="#money" className="hover:text-ink-950">Money handling</a>
            <a href="#security" className="hover:text-ink-950">Security</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-950/5"
            >
              Sign in
            </Link>
            <ButtonLink href="/signup" size="sm" className="hidden sm:inline-flex">
              Get started
            </ButtonLink>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden bg-hero-glow text-white">
          <div className="bg-grid absolute inset-0 opacity-40" aria-hidden />
          <div className="relative mx-auto grid max-w-7xl gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-8 lg:py-24">
            <div>
              <Badge tone="brand" className="bg-white/10 text-brand-200">
                <Sparkles className="h-3.5 w-3.5" /> Built for Nigerian salaries · sandbox
              </Badge>
              <h1 className="mt-5 max-w-2xl text-[42px] font-semibold leading-[1.05] tracking-tight sm:text-[56px]">
                Your salary, <span className="text-brand-300">split on purpose.</span>
              </h1>
              <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-white/65 sm:text-[17px]">
                PaySplit receives your salary into a dedicated collection account and runs your
                savings and beneficiary rules automatically. Every movement is recorded in a
                double-entry ledger — so the numbers always add up.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href="/signup" size="lg" className="bg-brand-500 hover:bg-brand-400">
                  Create your account <ArrowRight className="h-4 w-4" />
                </ButtonLink>
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Sign in to the sandbox
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/50">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand-300" /> KYC-gated money movement</span>
                <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-4 w-4 text-brand-300" /> Secrets never in the client</span>
                <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-brand-300" /> No real money moves</span>
              </div>
            </div>

            <div className="relative">
              <div className="rotate-[-1.5deg] rounded-3xl border border-white/10 bg-white p-5 text-ink-950 shadow-2xl sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-600">October pay cycle</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">₦600,000.00</p>
                  </div>
                  <Badge tone="success" dot>Split complete</Badge>
                </div>
                <div className="mt-5 space-y-1">
                  {example.map(([name, method, amount, type]) => (
                    <div key={name} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-mist-50">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700">
                        {type === 'Wallet' ? <Wallet className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{name}</p>
                        <p className="text-xs text-ink-600">{type} · {method}</p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{amount}</span>
                      <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden />
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-mist-100 px-3 py-2.5 text-sm">
                  <span className="text-ink-600">Remains in salary account</span>
                  <span className="font-semibold tabular-nums text-brand-800">₦190,000.00</span>
                </div>
              </div>
              <div className="absolute -bottom-6 -left-4 hidden rounded-2xl border border-white/10 bg-ink-900/95 px-4 py-3 text-white shadow-xl backdrop-blur sm:block">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-300">Ledger check</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-brand-300" /> Debits = credits, always
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-ink-950/5 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            ['Integer minor units', 'Kobo in, kobo out. No floats on money paths.'],
            ['Floor rounding', 'Percentages never create money or overspend.'],
            ['Idempotent transfers', 'One instruction, at most one provider transfer.'],
            ['Derived balances', 'Balances come from the ledger, not mutable columns.'],
          ].map(([title, body]) => (
            <div key={title} className="bg-mist-50 px-5 py-6">
              <p className="text-sm font-semibold text-ink-950">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">{body}</p>
            </div>
          ))}
        </section>

        <section id="how" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">How it works</p>
            <h2 className="mt-3 text-[32px] font-semibold tracking-tight sm:text-[38px]">
              Set it once. It runs every payday.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
              Rules are instructions. Executions are the actual processing against confirmed funds.
              PaySplit keeps them separate so you can always see what you asked for and what happened.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="card p-6">
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-xs font-semibold text-ink-600">Step {index + 1}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="money" className="border-y border-ink-950/5 bg-white">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Money handling</p>
              <h2 className="mt-3 text-[32px] font-semibold tracking-tight sm:text-[38px]">
                The hard part is the money. We treat it that way.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
                Amounts are integer minor units and percentages are basis points. Percentage rules
                use the original confirmed salary as their base, not what is left. A rule that cannot
                be fully funded is skipped whole — never partially paid — and later rules still run
                against the remaining balance.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-ink-700">
                {[
                  'Remainder stays in the salary account. It is never moved automatically.',
                  'Every wallet and beneficiary has at most one rule.',
                  'Priority 1 runs first; equal priority breaks by earliest creation.',
                  'Provider timeouts become “awaiting confirmation”, never a fake failure.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl bg-ink-950 p-6 text-white shadow-2xl sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-300">Worked example</p>
              <p className="mt-2 text-sm text-white/60">₦600,000 salary · four rules · floor rounding</p>
              <div className="mt-6 space-y-3">
                {[
                  ['Tithe', '10% of original salary', '₦60,000.00'],
                  ['Mother', 'Fixed', '₦100,000.00'],
                  ['Brother', 'Fixed', '₦50,000.00'],
                  ['Savings', 'Fixed', '₦200,000.00'],
                ].map(([name, rule, amount]) => (
                  <div key={name} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
                    <div>
                      <p className="text-sm font-semibold">{name}</p>
                      <p className="text-xs text-white/65">{rule}</p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{amount}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-sm text-white/60">Remainder in salary account</span>
                <Money value="19000000" className="text-lg font-semibold text-brand-300" />
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Built like a ledger</p>
            <h2 className="mt-3 text-[32px] font-semibold tracking-tight sm:text-[38px]">
              Correctness is a feature, not a disclaimer.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {features.map((feature) => (
              <div key={feature.title} className="card flex gap-4 p-6">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink-950 text-brand-300">
                  <feature.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-base font-semibold">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="security" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl border border-ink-950/5 bg-white shadow-card">
            <div className="grid gap-8 p-8 lg:grid-cols-[1fr_1.1fr] lg:p-12">
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <ShieldCheck className="h-6 w-6" />
                </span>
                <h2 className="mt-5 text-[30px] font-semibold tracking-tight">Security is enforced in the backend.</h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">
                  The interface explains restrictions; the API enforces them. Unverified users cannot
                  activate rules, run splits or move money by calling the API directly. Every record is
                  scoped to its owner, and admin access is a separate, audited role.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Argon2id passwords', 'Rate-limited auth, OTP and reset flows.'],
                  ['Signed webhooks', 'Raw-body HMAC verification with timestamp tolerance.'],
                  ['PII minimisation', 'Identifiers masked, encrypted only while needed.'],
                  ['Append-only audit', 'Logins, rule changes, disbursements, admin actions.'],
                ].map(([title, body]) => (
                  <div key={title} className="rounded-2xl bg-mist-50 p-4">
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-600">{body}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col items-start justify-between gap-4 border-t border-ink-950/5 bg-ink-950 px-8 py-6 text-white sm:flex-row sm:items-center lg:px-12">
              <div>
                <p className="text-lg font-semibold">Ready to see your salary split itself?</p>
                <p className="mt-1 text-sm text-white/60">Create an account, complete sandbox KYC, and run a test pay-in.</p>
              </div>
              <ButtonLink href="/signup" size="lg" className="bg-brand-500 hover:bg-brand-400">
                Get started <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink-950/5 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <Logo />
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink-600">
              PaySplit is a sandbox product built for assessment. No real money moves and no real
              identity data is needed to explore it.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-600">
            <Link href="/login" className="hover:text-ink-950">Sign in</Link>
            <Link href="/signup" className="hover:text-ink-950">Create account</Link>
            <Link href="/admin/login" className="hover:text-ink-950">Admin</Link>
            <a href="/docs" className="hover:text-ink-950">API docs</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
