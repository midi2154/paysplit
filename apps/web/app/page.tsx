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
} from 'lucide-react';
import { Logo } from '@/components/brand';
import { Badge, Money } from '@/components/ui';
import { LaptopMock } from '@/components/landing/laptop-mock';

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

const notes = [
  {
    tag: 'Money',
    title: 'Why percentages use your original salary',
    body: 'A 10% rule means 10% of the confirmed pay-in, not 10% of whatever happens to be left when the rule runs. The base never drifts.',
  },
  {
    tag: 'Rounding',
    title: 'Floor rounding, skipped whole',
    body: 'Kobo never appear from thin air. Percentage amounts floor, and a rule that cannot be fully funded is skipped — never paid in part.',
  },
  {
    tag: 'Reliability',
    title: 'One instruction, at most one transfer',
    body: 'Every external transfer carries an idempotency key derived from the split and rule. Uncertain responses are reconciled, never blindly retried.',
  },
];

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden focusable="false">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden focusable="false">
      <path d="M5.5 3.4a1 1 0 0 1 1.52-.85l12.6 8.6a1 1 0 0 1 0 1.7l-12.6 8.6a1 1 0 0 1-1.52-.85V3.4z" />
    </svg>
  );
}

const storeBadgeClass =
  'inline-flex h-[58.5px] items-center gap-1.5 rounded-[20px] bg-[#121212] px-5 text-white transition hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black';

/**
 * Desktop hero (Web App "Landing Page" 1440×903):
 * - 102px top bar: logo at x=50, nav centred, Login + Get Started (60px, radius 12) right at 50px.
 * - Header: laptop artwork from the Figma file composited at (80, 155) under the
 *   blurred black scrim, heading at x=56 / y=272 (Arimo 70/61), store badges 33px below.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface text-ink-950">
      {/* ------------------------------------------------------------------ */}
      {/* Dark hero — Web App design "Landing Page" (1440 × 903)              */}
      {/* ------------------------------------------------------------------ */}
      <header className="relative z-30 bg-black text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: 'linear-gradient(90deg, #000000 0%, #121212 100%)',
          }}
          aria-hidden
        />
        <div className="relative mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:h-[102px] lg:px-[50px]">
          <Logo light />
          <nav
            className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-10 text-base leading-6 text-[#FAF9F6] lg:flex"
            aria-label="Primary"
          >
            <a
              href="#about"
              className="rounded-md transition hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              About PaySplit
            </a>
            <a
              href="#blog"
              className="rounded-md transition hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Blog
            </a>
            <a
              href="#contact"
              className="rounded-md transition hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              Contact
            </a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-[14px]">
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm text-[#FAF9F6] transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:px-4 lg:h-[60px]"
            >
              Login <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-brand-700 px-3.5 text-sm font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:px-4 lg:h-[60px]"
            >
              Get Started <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <div className="relative overflow-hidden bg-black text-white">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: 'linear-gradient(90deg, #000000 0%, #121212 100%)',
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(72% 95% at 23% 105%, rgba(51,167,245,0.34) 0%, rgba(51,167,245,0.13) 45%, transparent 100%)',
            }}
            aria-hidden
          />
          {/* Laptop artwork — Figma "MacBook #13" composite (1570×801 exported at 1×) */}
          <img
            src="/figma/landing-laptop.png"
            alt="PaySplit dashboard on a laptop: salary account ₦850,000 split across savings vaults and beneficiaries."
            width={1360}
            height={632}
            className="pointer-events-none absolute left-[80px] top-[271px] hidden w-[1360px] max-w-none select-none lg:block"
          />
          {/* Blurred dark scrim over the laptop base ("div.circle-pink" in Figma) */}
          <div
            className="pointer-events-none absolute left-[620px] top-[599px] hidden h-[720px] w-[720px] rounded-full bg-[#121212]/80 blur-[83px] lg:block"
            aria-hidden
          />
          <section className="relative z-10 mx-auto max-w-[1440px]">
            <div className="grid gap-8 px-5 pb-10 pt-8 sm:px-8 lg:block lg:min-h-[801px] lg:px-0 lg:pb-0 lg:pt-0">
              <div className="relative z-10 lg:absolute lg:left-[56px] lg:top-[170px] lg:w-[493px]">
                <h1 className="max-w-[493px] font-display text-[44px] font-normal leading-[0.92] tracking-[-0.02em] text-white sm:text-[56px] lg:w-[493px] lg:text-[70px] lg:leading-[61px] lg:tracking-[-0.01em]">
                  We automate <br className="hidden lg:inline" />
                  salary partitions{' '}
                  <br className="hidden lg:inline" />
                  that ignite <br className="hidden lg:inline" />
                  financial clarity.
                </h1>
                <div className="mt-8 flex flex-wrap items-center gap-2 lg:mt-[33px]">
                  <Link
                    href="/signup"
                    aria-label="Download on the App Store — create your PaySplit account"
                    className={`${storeBadgeClass} w-[178px]`}
                  >
                    <AppleIcon className="h-7 w-7 shrink-0" />
                    <span className="flex flex-col leading-none">
                      <span className="text-[11px] leading-[1.3] text-[#B3B3B3]">
                        Download on the
                      </span>
                      <span className="mt-0.5 text-[16px] font-medium leading-[1.5]">App Store</span>
                    </span>
                  </Link>
                  <Link
                    href="/signup"
                    aria-label="Download on Google Play — create your PaySplit account"
                    className={`${storeBadgeClass} w-[173px] pl-[21px] pr-[10px]`}
                  >
                    <PlayIcon className="h-6 w-6 shrink-0" />
                    <span className="flex flex-col leading-none">
                      <span className="text-[11px] leading-[1.3] text-[#B3B3B3]">
                        Download on the
                      </span>
                      <span className="mt-0.5 text-[16px] font-medium leading-[1.5]">
                        Google play
                      </span>
                    </span>
                  </Link>
                </div>
              </div>

              {/* Laptop mockup for phones/tablets (desktop uses the Figma artwork above) */}
              <div className="relative lg:hidden">
                <LaptopMock />
              </div>

              <p className="relative z-10 max-w-[400px] text-sm leading-relaxed text-white/60 lg:absolute lg:bottom-6 lg:left-[56px] lg:hidden">
                A dedicated collection account, rules that run on every confirmed payday, and a
                double-entry ledger behind every kobo.
              </p>
            </div>
          </section>
        </div>

        {/* Principles strip */}
        <section className="border-b border-white/10 bg-[#08090a] text-white">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 px-5 py-10 sm:px-8 lg:grid-cols-4 lg:px-12 lg:py-12">
            {[
              ['Integer minor units', 'Kobo in, kobo out. No floats on money paths.'],
              ['Floor rounding', 'Percentages never create money or overspend.'],
              ['Idempotent transfers', 'One instruction, at most one provider transfer.'],
              ['Derived balances', 'Balances come from the ledger, not mutable columns.'],
            ].map(([title, body], index) => (
              <div
                key={title}
                className="lg:border-l lg:border-white/10 lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
                  0{index + 1}
                </p>
                <p className="mt-2 text-[15px] font-semibold text-white">{title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/60">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* About / How it works */}
        <section
          id="about"
          className="mx-auto max-w-[1440px] scroll-mt-24 px-5 py-16 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              About PaySplit
            </p>
            <h2 className="mt-4 font-display text-[34px] font-normal leading-[1.05] tracking-[-0.02em] text-ink-950 sm:text-[44px]">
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
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-700">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-display text-[22px] font-normal text-ink-600">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-[17px] font-semibold text-ink-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Money handling */}
        <section id="money" className="scroll-mt-24 border-y border-line bg-white">
          <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-12 lg:py-28">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
                Money handling
              </p>
              <h2 className="mt-4 font-display text-[34px] font-normal leading-[1.05] tracking-[-0.02em] text-ink-950 sm:text-[44px]">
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
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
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

        {/* Features */}
        <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-12 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
              Built like a ledger
            </p>
            <h2 className="mt-4 font-display text-[34px] font-normal leading-[1.05] tracking-[-0.02em] text-ink-950 sm:text-[44px]">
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

        {/* Blog / build notes */}
        <section id="blog" className="scroll-mt-24 border-y border-line bg-white">
          <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
                Blog
              </p>
              <h2 className="mt-4 font-display text-[34px] font-normal leading-[1.05] tracking-[-0.02em] text-ink-950 sm:text-[44px]">
                Notes from building PaySplit.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-600">
                Short write-ups on the decisions that keep salary splitting predictable.
              </p>
            </div>
            <div className="mt-11 grid gap-5 md:grid-cols-3">
              {notes.map((note) => (
                <article
                  key={note.title}
                  className="rounded-[20px] border border-line bg-surface p-6 transition hover:border-brand-200"
                >
                  <Badge tone="info">{note.tag}</Badge>
                  <h3 className="mt-4 text-[16px] font-semibold leading-snug text-ink-950">
                    {note.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{note.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Security */}
        <section
          id="security"
          className="mx-auto max-w-[1440px] scroll-mt-24 px-5 py-16 sm:px-8 lg:px-12 lg:py-28"
        >
          <div className="overflow-hidden rounded-[24px] border border-line bg-white">
            <div className="grid gap-8 p-7 sm:p-10 lg:grid-cols-[1fr_1.1fr] lg:p-12">
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <ShieldCheck className="h-6 w-6" aria-hidden />
                </span>
                <h2 className="mt-5 font-display text-[30px] font-normal leading-[1.08] tracking-[-0.02em] text-ink-950 sm:text-[38px]">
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
          </div>
        </section>

        {/* Contact / final CTA */}
        <section id="contact" className="scroll-mt-24 px-5 pb-16 sm:px-8 lg:px-12 lg:pb-28">
          <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[24px] bg-hero-glow px-7 py-10 text-white sm:px-10 lg:px-12">
            <div className="bg-grid absolute inset-0 opacity-20" aria-hidden />
            <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-300">
                  Contact
                </p>
                <h2 className="mt-3 font-display text-[28px] font-normal leading-tight tracking-[-0.01em] sm:text-[34px]">
                  Ready to see your salary split itself?
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/65">
                  Create an account, complete sandbox KYC, and run a test pay-in. Questions about
                  the sandbox? Sign in to explore the full flow — no real money moves.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  href="/signup"
                  className="inline-flex h-[60px] items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  Get started <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-[60px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-5 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-12">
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
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-ink-600 sm:px-8 lg:px-12">
            <span>© {new Date().getFullYear()} PaySplit. Sandbox only.</span>
            <span className="inline-flex items-center gap-1.5">
              <LockKeyhole className="h-3.5 w-3.5 text-brand-700" aria-hidden /> KYC-gated money
              movement
              <span className="mx-1 text-ink-300" aria-hidden>
                ·
              </span>
              <BadgeCheck className="h-3.5 w-3.5 text-brand-700" aria-hidden /> No real money moves
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
