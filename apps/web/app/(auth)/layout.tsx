import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import { Logo } from '@/components/brand';
import { AuthMark } from '@/components/auth/auth-mark';

/**
 * Auth chrome for the Web App auth modals (centred card on a light canvas)
 * and the App Design auth screens (plain #F7F7F7 canvas, no card).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="relative min-h-screen bg-mobile-canvas">
      <div
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          backgroundImage:
            'radial-gradient(55% 42% at 50% 0%, rgba(51, 167, 245, 0.12) 0%, transparent 70%)',
        }}
        aria-hidden
      />
      <div className="relative flex min-h-screen flex-col">
        <header className="hidden h-[72px] items-center justify-between px-8 lg:flex xl:px-12">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-ink-600 transition hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            About PaySplit <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </header>

        <main
          id="main"
          className="flex flex-1 flex-col px-4 pb-10 pt-6 lg:items-center lg:justify-center lg:px-6 lg:py-8"
        >
          <div className="mx-auto w-full max-w-[390px] lg:max-w-[540px]">
            <div className="lg:overflow-hidden lg:rounded-[20px] lg:border lg:border-[#EAECF0] lg:bg-white lg:shadow-[0_8px_8px_-4px_rgba(16,24,40,0.04),0_20px_24px_-4px_rgba(16,24,40,0.10)]">
              <div className="relative hidden flex-col items-center px-6 pb-4 pt-6 lg:flex">
                <Link
                  href="/"
                  aria-label="Close and return home"
                  className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-lg text-[#667085] transition hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="h-6 w-6" aria-hidden />
                </Link>
                <AuthMark />
              </div>
              <div className="lg:px-6 lg:pb-6">{children}</div>
            </div>
          </div>
          <footer className="mt-8 hidden text-center text-xs text-[#667085] lg:block">
            © {year} PaySplit · Sandbox environment. No real money moves.
          </footer>
        </main>
      </div>
    </div>
  );
}
