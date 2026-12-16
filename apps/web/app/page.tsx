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

const navLinks = [
  ['#how', 'How it works'],
  ['#money', 'Money handling'],
  ['#security', 'Security'],
] as const;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-xl">
        <div className="relative mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-[96px] lg:px-12">
          <Logo />
          <nav
            className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 text-[15px] font-medium text-ink-600 md:flex"
            aria-label="Primary"
          >
            {navLinks.map(([href, label]) => (
              <a key={href} href={href} className="rounded-md transition hover:text-ink-950">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-2.5 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 hover:text-ink-950"
            >
              Sign in
            </Link>
            <ButtonLink
              href="/signup"
              variant="dark"
              size="sm"
              className="!h-10 rounded-lg px-3.5 sm:px-4"
            >
              Get started <ArrowRight className="h-4 w-4" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(62% 58% at 50% 0%, rgba(51, 167, 245, 0.14) 0%, transparent 68%), radial-gradient(46% 42% at 10% 96%, rgba(51, 167, 245, 0.20) 0%, transparent 72%), radial-gradient(52% 46% at 92% 10%, rgba(23, 25, 24, 0.10) 0%, transparent 72%)',
            }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-[1240px] px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-12 lg:pb-24 lg:pt-24">
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3 py-1.5 text-xs font-medium text-ink-700 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden /> Built for
                Nigerian salaries · sandbox
              </span>
              <h1 className="mx-auto mt-7 max-w-[15ch] font-display text-[44px] font-light leading-[0.95] tracking-[-0.035em] text-ink-950 sm:text-[72px] lg:text-[92px]">
                Your salary, <span className="text-brand-700">split on purpose.</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-[16px] leading-relaxed text-ink-600 sm:text-[18px]">
                PaySplit receives your salary into a dedicated collection account and runs your
                savings and beneficiary rules automatically. Every movement is recorded in a
                double-entry ledger — so the numbers always add up.
              </p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <ButtonLink
                  href="/signup"
                  size="lg"
                  variant="dark"
                  className="w-full rounded-xl sm:w-auto"
                >
                  Create your account <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
                <ButtonLink
                  href="/login"
                  size="lg"
                  variant="secondary"
                  className="w-full rounded-xl sm:w-auto"
                >
                  Sign in to the sandbox <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
              </div>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-ink-600">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden /> KYC-gated money
                  movement
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="h-4 w-4 text-brand-600" aria-hidden /> Secrets never in
                  the client
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BadgeCheck className="h-4 w-4 text-brand-600" aria-hidden /> No real money moves
                </span>
              </div>
            </div>

            <div className="relative mx-auto mt-14 max-w-[860px] sm:mt-20">
              <div
                className="absolute inset-x-6 -bottom-5 top-6 rounded-[28px] bg-gradient-to-br from-brand-300 via-brand-400 to-brand-600 shadow-[0_30px_90px_-30px_rgba(51,167,245,0.65)]"
                aria-hidden
              />
              <div
                className="absolute left-0 top-20 hidden h-[220px] w-[280px] -rotate-6 rounded-[24px] border border-brand-200 bg-brand-50 lg:block"
                aria-hidden
              />
              <div
                className="absolute right-0 top-24 hidden h-[220px] w-[280px] rotate-6 rounded-[24px] bg-ink-950 lg:block"
                aria-hidden
              />
              <div className="relative mx-auto max-w-[600px] rounded-[24px] border border-line bg-white p-5 shadow-[0_30px_90px_-30px_rgba(23,25,24,0.4)] sm:p-7">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                      October pay cycle
                    </p>
                    <p className="mt-1.5 font-display text-[30px] font-medium leading-none tabular-nums text-ink-950">
                      ₦600,000.00
                    </p>
                  </div>
                  <Badge tone="success" dot>
                    Split complete
                  </Badge>
                </div>
                <div className="mt-5 space-y-1">
                  {example.map(([name, method, amount, type]) => (
                    <div
                      key={name}
                      className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface"
                    >
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
                        {type === 'Wallet' ? (
                          <Wallet className="h-4 w-4" aria-hidden />
                        ) : (
                          <Landmark className="h-4 w-4" aria-hidden />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{name}</p>
                        <p className="text-xs text-ink-600">
                          {type} · {method}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{amount}</span>
                      <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden />
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-surface px-3 py-2.5 text-sm">
                  <span className="text-ink-600">Remains in salary account</span>
                  <span className="font-semibold tabular-nums text-brand-800">₦190,000.00</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-12 lg:py-12">
            {[
              ['Integer minor units', 'Kobo in, kobo out. No floats on money paths.'],
              ['Floor rounding', 'Percentages never create money or overspend.'],
              ['Idempotent transfers', 'One instruction, at most one provider transfer.'],
              ['Derived balances', 'Balances come from the ledger, not mutable columns.'],
            ].map(([title, body], index) => (
              <div
                key={title}
                className="lg:border-l lg:border-line lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
                  0{index + 1}
                </p>
                <p className="mt-2 text-[15px] font-semibold text-ink-950">{title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-600">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="how"
          className="mx-auto max-w-[1440px] scroll-mt-24 px-4 py-20 sm:px-6 lg:px-12 lg:py-28"
        >
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              How it works
            </p>
            <h2 className="mt-4 font-display text-[36px] font-light leading-[1.05] tracking-[-0.025em] text-ink-950 sm:text-[48px]">
              Set it once. It runs every payday.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-600">
              Rules are instructions. Executions are the actual processing against confirmed funds.
              PaySplit keeps them separate so you can always see what you asked for and what
              happened.
            </p>
          </div>
          <div className="mt-11 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <div
                key={step.title}
                className="rounded-[20px] border border-line bg-white p-7 transition hover:border-brand-200 hover:shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-600">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-display text-[22px] font-light text-ink-600">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-[17px] font-semibold text-ink-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="money" className="scroll-mt-24 border-y border-line bg-white">
          <div className="mx-auto grid max-w-[1440px] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-12 lg:py-28">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
                Money handling
              </p>
              <h2 className="mt-4 font-display text-[36px] font-light leading-[1.05] tracking-[-0.025em] text-ink-950 sm:text-[48px]">
                The hard part is the money. We treat it that way.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-600">
                Amounts are integer minor units and percentages are basis points. Percentage rules
                use the original confirmed salary as their base, not what is left. A rule that
                cannot be fully funded is skipped whole — never partially paid — and later rules
                still run against the remaining balance.
              </p>
              <ul className="mt-7 space-y-3 text-sm text-ink-700">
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
            <div className="relative">
              <div
                className="absolute -inset-3 rounded-[30px] bg-gradient-to-br from-brand-100 via-brand-50 to-transparent"
                aria-hidden
              />
              <div className="relative rounded-[24px] bg-ink-950 p-6 text-white shadow-[0_30px_90px_-30px_rgba(23,25,24,0.7)] sm:p-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-300">
                  Worked example
                </p>
                <p className="mt-2 text-sm text-white/60">
                  ₦600,000 salary · four rules · floor rounding
                </p>
                <div className="mt-6 space-y-3">
                  {[
                    ['Tithe', '10% of original salary', '₦60,000.00'],
                    ['Mother', 'Fixed', '₦100,000.00'],
                    ['Brother', 'Fixed', '₦50,000.00'],
                    ['Savings', 'Fixed', '₦200,000.00'],
                  ].map(([name, rule, amount]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold">{name}</p>
                        <p className="text-xs text-white/60">{rule}</p>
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
          </div>
        </section>

        <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-12 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              Built like a ledger
            </p>
            <h2 className="mt-4 font-display text-[36px] font-light leading-[1.05] tracking-[-0.025em] text-ink-950 sm:text-[48px]">
              Correctness is a feature, not a disclaimer.
            </h2>
          </div>
          <div className="mt-11 grid gap-5 sm:grid-cols-2">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="flex gap-4 rounded-[20px] border border-line bg-white p-6 transition hover:border-brand-200 sm:p-7"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink-950 text-brand-300">
                  <feature.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-[16px] font-semibold text-ink-950">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          id="security"
          className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pb-20 sm:px-6 lg:px-12 lg:pb-28"
        >
          <div className="overflow-hidden rounded-[24px] border border-line bg-white">
            <div className="grid gap-8 p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:p-12">
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <ShieldCheck className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-5 font-display text-[32px] font-light leading-[1.08] tracking-[-0.02em] text-ink-950 sm:text-[38px]">
                  Security is enforced in the backend.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">
                  The interface explains restrictions; the API enforces them. Unverified users
                  cannot activate rules, run splits or move money by calling the API directly. Every
                  record is scoped to its owner, and admin access is a separate, audited role.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Argon2id passwords', 'Rate-limited auth, OTP and reset flows.'],
                  ['Signed webhooks', 'Raw-body HMAC verification with timestamp tolerance.'],
                  ['PII minimisation', 'Identifiers masked, encrypted only while needed.'],
                  ['Append-only audit', 'Logins, rule changes, disbursements, admin actions.'],
                ].map(([title, body]) => (
                  <div key={title} className="rounded-2xl border border-line bg-surface p-4">
                    <p className="text-sm font-semibold text-ink-950">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-600">{body}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative overflow-hidden bg-hero-glow px-7 py-8 text-white sm:px-10 lg:px-12">
              <div className="bg-grid absolute inset-0 opacity-20" aria-hidden />
              <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <p className="font-display text-[22px] font-medium leading-tight">
                    Ready to see your salary split itself?
                  </p>
                  <p className="mt-1 text-sm text-white/60">
                    Create an account, complete sandbox KYC, and run a test pay-in.
                  </p>
                </div>
                <ButtonLink
                  href="/signup"
                  size="lg"
                  className="shrink-0 bg-brand-500 hover:bg-brand-400"
                >
                  Get started <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-12">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-ink-600">
              PaySplit is a sandbox product built for assessment. No real money moves and no real
              identity data is needed to explore it.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-600">
            <Link href="/login" className="transition hover:text-ink-950">
              Sign in
            </Link>
            <Link href="/signup" className="transition hover:text-ink-950">
              Create account
            </Link>
            <Link href="/admin/login" className="transition hover:text-ink-950">
              Admin
            </Link>
            <a href="/docs" className="transition hover:text-ink-950">
              API docs
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
