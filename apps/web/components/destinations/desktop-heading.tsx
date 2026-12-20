import Link from 'next/link';

export interface Crumb {
  label: string;
  href?: string;
}

/** Desktop page title + breadcrumb row from the Web App design frames. */
export function DesktopPageHeading({
  title,
  crumbs,
}: {
  title: string;
  crumbs: Crumb[];
}) {
  return (
    <div className="mb-4 hidden lg:block">
      <h1 className="font-display text-[24px] font-normal leading-8 tracking-[0.005em] text-ink-950">
        {title}
      </h1>
      <nav aria-label="Breadcrumb" className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {crumbs.map((crumb, index) => (
          <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-2">
            {index > 0 ? (
              <span aria-hidden className="text-ink-400">
                /
              </span>
            ) : null}
            {crumb.href ? (
              <Link href={crumb.href} className="text-brand-700 hover:underline">
                {crumb.label}
              </Link>
            ) : (
              <span
                className="text-ink-600"
                aria-current={index === crumbs.length - 1 ? 'page' : undefined}
              >
                {crumb.label}
              </span>
            )}
          </span>
        ))}
      </nav>
    </div>
  );
}
