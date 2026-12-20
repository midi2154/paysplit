'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * Create-destination form chrome. Desktop renders the centred 678px modal-style
 * card (Web App 6170:44876 / 6245:55273); mobile renders the bottom sheet from
 * the App Design overlays (6490:14826). A single DOM tree keeps field ids/labels
 * unique.
 */
export function DestinationFormShell({
  title,
  subtitle,
  closeHref,
  closeLabel = 'Close',
  error,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  closeHref: string;
  closeLabel?: string;
  error?: string | null;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="-mx-4 bg-mobile-canvas px-4 pb-10 lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0">
      <div className="mx-auto mt-6 w-full overflow-hidden rounded-[24px] border border-line/70 bg-white shadow-[0_18px_60px_rgba(0,0,0,0.06)] lg:mt-2 lg:max-w-[678px] lg:rounded-[20px] lg:border-line lg:shadow-[0_18px_60px_rgba(0,0,0,0.12)]">
        <div
          className="relative flex h-[96px] items-end justify-center pb-0 text-center lg:items-start lg:pb-0 lg:pt-7"
          style={{
            background:
              'radial-gradient(120% 90% at 80% 0%, #E7E7E7 0%, rgba(231,231,231,0.35) 45%, rgba(255,255,255,0) 75%), linear-gradient(180deg, #F4F4F4 0%, #FFFFFF 100%)',
          }}
        >
          <h1 className="px-14 text-[22px] font-semibold leading-7 text-[#101828] lg:pt-0">
            {title}
          </h1>
          <Link
            href={closeHref}
            aria-label={closeLabel}
            className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-ink-900 shadow-sm transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 lg:right-5 lg:top-5 lg:border-transparent lg:bg-transparent lg:shadow-none"
          >
            <X className="h-5 w-5" aria-hidden />
          </Link>
        </div>

        <div className="px-4 pb-6 pt-4 lg:px-6 lg:pb-6 lg:pt-5">
          {subtitle ? (
            <p className="mb-4 text-sm leading-relaxed text-ink-600">{subtitle}</p>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-[#a93226]"
            >
              {error}
            </div>
          ) : null}
          <div className="space-y-5">{children}</div>
        </div>

        <div className="flex gap-3 border-t border-line px-4 py-4 lg:gap-3 lg:px-6 lg:py-5">
          {footer}
        </div>
      </div>
    </div>
  );
}
