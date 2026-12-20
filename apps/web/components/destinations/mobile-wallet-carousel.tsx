'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Wallet } from '@paysplit/shared';
import { cn } from '@/lib/cn';
import { MobileWalletCard } from './wallet-card';

const CARD_STEP = 336 + 16;

/** Horizontally scrollable wallet cards with keyboard-operable carousel dots. */
export function MobileWalletCarousel({ wallets }: { wallets: Wallet[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const syncActive = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    const index = Math.round(element.scrollLeft / CARD_STEP);
    setActive(Math.max(0, Math.min(wallets.length - 1, index)));
  }, [wallets.length]);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;
    element.addEventListener('scroll', syncActive, { passive: true });
    return () => element.removeEventListener('scroll', syncActive);
  }, [syncActive]);

  const goTo = (index: number) => {
    scrollerRef.current?.scrollTo({ left: index * CARD_STEP, behavior: 'smooth' });
    setActive(index);
  };

  return (
    <div role="region" aria-roledescription="carousel" aria-label="Wallets">
      <div
        ref={scrollerRef}
        tabIndex={0}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
      >
        {wallets.map((wallet, index) => (
          <div
            key={wallet.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${wallets.length}`}
            className="shrink-0 snap-center"
          >
            <MobileWalletCard wallet={wallet} />
          </div>
        ))}
      </div>

      {wallets.length > 1 ? (
        <div className="mt-3 flex items-center justify-center">
          {wallets.map((wallet, index) => {
            const current = index === active;
            return (
              <button
                key={wallet.id}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Show wallet ${wallet.name}`}
                aria-current={current ? 'true' : undefined}
                className="grid h-6 w-8 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
              >
                <span
                  aria-hidden
                  className={cn(
                    'block h-1 rounded-full transition-all',
                    current ? 'w-[30px] bg-ink-950' : 'w-3 bg-black/15',
                  )}
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
