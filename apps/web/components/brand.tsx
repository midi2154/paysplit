import Link from 'next/link';
import { cn } from '@/lib/cn';

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="PaySplit home">
      <span
        className={cn(
          'relative grid h-9 w-9 place-items-center rounded-xl',
          light ? 'bg-white text-ink-950' : 'bg-ink-950 text-white',
        )}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 17 10 7l4 7 6-9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 12h4" strokeLinecap="round" />
          <path d="M15 17h5" strokeLinecap="round" />
        </svg>
      </span>
      {!compact ? (
        <span className={cn('text-[17px] font-semibold tracking-tight', light ? 'text-white' : 'text-ink-950')}>
          PaySplit
        </span>
      ) : null}
    </Link>
  );
}
