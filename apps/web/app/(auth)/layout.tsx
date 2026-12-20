import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import { Logo } from '@/components/brand';
import { AuthMark } from '@/components/auth/auth-mark';

/**
 * Auth chrome:
 * - Phone (App Design): plain #F7F7F7 canvas, no card. Content is padded 20px
 *   from the top edge (the Figma status bar is not rendered).
 * - Desktop (Web App auth modals): the landing hero sits behind a blurred
 *   40% black scrim, with a centred 540px white modal card (radius 20px, xl
 *   shadow, 48px black mark + 44px close X in the header).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <div className="relative min-h-screen bg-mobile-canvas lg:bg-black">
      {/* Desktop blurred landing backdrop (Web App auth modal variants) */}
      <div
        className="pointer-events-none fixed inset-0 hidden overflow-hidden lg:block"
        aria-hidden
      >
        <div
          className="absolute inset-0"
          style={{ backgroundImage: 'linear-gradient(90deg, #000000 0%, #121212 100%)' }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(58% 46% at 22% 102%, rgba(51,167,245,0.34) 0%, rgba(51,167,245,0.10) 48%, transparent 100%)',
          }}
        />
        <img
          src="/figma/landing-laptop.png"
          alt=""
          width={1360}
          height={632}
          className="absolute left-[80px] top-[271px] w-[1360px] max-w-none opacity-80 blur-[4px]"
        />
        <div className="absolute inset-0 bg-black/45" />
      </div>

      <div className="relative flex min-h-screen flex-col">
        <header className="hidden h-[72px] items-center justify-between px-8 lg:flex xl:px-12">
          <Logo light />
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-[#FAF9F6]/80 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            About PaySplit <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </header>

        <main
          id="main"
          className="flex flex-1 flex-col px-4 pb-7 pt-[29px] lg:items-center lg:justify-center lg:px-6 lg:py-8 lg:pt-8"
        >
          <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col lg:max-w-[540px] lg:flex-none">
            <div className="flex flex-1 flex-col lg:block lg:flex-none lg:overflow-hidden lg:rounded-[20px] lg:border lg:border-[#EAECF0] lg:bg-white lg:shadow-[0_8px_8px_-4px_rgba(16,24,40,0.04),0_20px_24px_-4px_rgba(16,24,40,0.10)]">
              <div className="relative hidden items-center justify-center px-6 pt-6 lg:flex">
                <Link
                  href="/"
                  aria-label="Close and return home"
                  className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-lg text-[#667085] transition hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="h-6 w-6" strokeWidth={2} aria-hidden />
                </Link>
                <AuthMark />
              </div>
              <div className="flex flex-1 flex-col lg:block lg:px-6 lg:pb-6">{children}</div>
            </div>
          </div>
          <footer className="mt-8 hidden text-center text-xs text-[#FAF9F6]/80 lg:block">
            © {year} PaySplit · Sandbox environment. No real money moves.
          </footer>
        </main>
      </div>
    </div>
  );
}
