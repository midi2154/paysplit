import Link from 'next/link';
import { cn } from '@/lib/cn';

const tabs = [
  { value: 'wallets', label: 'Wallet', href: '/wallets' },
  { value: 'beneficiaries', label: 'Beneficiary', href: '/beneficiaries' },
] as const;

/**
 * Wallet | Beneficiary segmented switch. Mobile: white pill container with a
 * blue active tab (App Design). Desktop: compact grey tab strip (Web App).
 * Navigates between /wallets and /beneficiaries.
 */
export function DestinationToggle({ active }: { active: 'wallets' | 'beneficiaries' }) {
  return (
    <nav
      aria-label="Destination type"
      className="mx-auto flex w-full max-w-[252px] items-center gap-2.5 rounded-[20px] bg-white p-[7px] lg:mx-0 lg:w-auto lg:max-w-none lg:gap-0 lg:rounded-[14px] lg:bg-[#f9f9f9] lg:p-[3px]"
    >
      {tabs.map((tab) => {
        const current = tab.value === active;
        return (
          <Link
            key={tab.value}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'flex h-[41px] flex-1 items-center justify-center rounded-xl px-6 text-base font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 lg:h-[37px] lg:flex-none lg:rounded-lg lg:px-3 lg:text-sm',
              current
                ? 'bg-brand-700 text-white shadow-[0_5px_10px_-2px_rgba(0,0,0,0.12)] lg:border lg:border-white lg:bg-black/[0.06] lg:text-ink-950 lg:shadow-none'
                : 'text-ink-800 hover:bg-black/[0.03] lg:text-ink-600 lg:hover:bg-transparent lg:hover:text-ink-950',
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
