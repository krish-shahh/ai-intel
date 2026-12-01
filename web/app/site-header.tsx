'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from 'cn';

import { buttonVariants } from '@/components/ui/button';
import { ThemeSwitch } from '@/components/theme-switch';

const ITEMS = [
  { href: '/', label: 'Today', match: (path: string) => path === '/' },
  { href: '/briefs', label: 'Briefs', match: (path: string) => path.startsWith('/briefs') },
  { href: '/topics', label: 'Topics', match: (path: string) => path.startsWith('/topics') },
  { href: '/companies', label: 'Companies', match: (path: string) => path.startsWith('/companies') },
  { href: '/people', label: 'People', match: (path: string) => path.startsWith('/people') },
  { href: '/graph', label: 'Graph', match: (path: string) => path.startsWith('/graph') },
];

// A newspaper masthead: centered wordmark over a thin rule, section links under a double rule.
export function SiteHeader({ edition }: { edition: { kicker: string; date: string } | null }) {
  const pathname = usePathname();

  return (
    <header className="relative border-b-4 border-double border-foreground">
      <a
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-foreground px-3 py-2 font-sans text-sm text-background focus:translate-y-0"
        href="#main-content"
      >
        Skip to content
      </a>
      <div className="mx-auto max-w-6xl px-6">
        <Link href="/" className="grid justify-items-center gap-1 pt-5 pb-4 text-center" aria-label={edition ? `${edition.kicker}, ${edition.date}` : 'Today'}>
          <span className="font-sans text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{edition?.kicker ?? 'The AI brief'}</span>
          <span className="font-serif text-3xl leading-none font-black tracking-tight text-balance sm:text-5xl">{edition?.date ?? 'Today'}</span>
        </Link>
        <div className="relative">
        <nav aria-label="Main navigation" className="-mx-6 flex justify-center gap-0 px-2 sm:overflow-x-auto sm:gap-1 sm:px-6">
          {ITEMS.map(({ href, label, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  buttonVariants({ variant: 'link', size: 'default' }),
                  'rounded-none px-1.5 max-[340px]:px-1 max-[340px]:text-[0.5625rem] font-sans text-[0.625rem] font-semibold tracking-[0.05em] uppercase no-underline hover:no-underline sm:px-2.5 sm:text-[0.6875rem] sm:tracking-[0.12em]',
                  active ? 'text-foreground shadow-[inset_0_-2px_0_var(--foreground)]' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="absolute inset-y-0 right-0 hidden items-center sm:flex"><ThemeSwitch /></div>
        </div>
      </div>
    </header>
  );
}
