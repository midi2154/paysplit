'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * Create-destination form chrome. Desktop renders the centred modal-style card
 * (678px, Web App design); mobile renders the rounded sheet from the App
 * Design overlays. A single DOM tree keeps field ids/labels unique.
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
      <div className="mx-auto mt-6 w-full overflow-hidden rounded-[24px] border border-line/70 bg-white shadow-[0_18px_60px_rgba(0,0,0,0.06)] lg:mt-0 lg:max-w-[678px] lg:border-line">
        <div className="relative flex h-[96px] items-end justify-center bg-gradient-to-b from-[#efefef] to-white pb-4">
          <h1 className="px-14 text-center text-lg font-semibold text-ink-950 lg:text-[22px]">
            {title}
          </h1>
          <Link
            href={closeHref}
            aria-label={closeLabel}
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-ink-900 shadow-sm transition hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 lg:right-6 lg:top-6 lg:border-transparent lg:bg-transparent lg:shadow-none"
          >
            <X className="h-[18px] w-[18px]" aria-hidden />
          </Link>
        </div>

        <div className="px-4 pb-5 pt-1 lg:px-6 lg:pb-6">
          {subtitle ? (
            <p className="mb-5 text-sm leading-relaxed text-ink-600">{subtitle}</p>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-[#a93226]"
            >
              {error}
            </div>
          ) : null}
          <div className="space-y-5">{children}</div>
        </div>

        <div className="flex gap-3 border-t border-line px-4 py-4 lg:gap-4 lg:px-6 lg:py-5">
          {footer}
        </div>
      </div>
    </div>
  );
}
