'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from 'cn';

import { buttonVariants } from '@/components/ui/button';

const ITEMS = [
  { href: '/', label: 'Today', match: (path: string) => path === '/' },
  { href: '/briefs', label: 'Briefs', match: (path: string) => path.startsWith('/briefs') },
  { href: '/topics', label: 'Topics', match: (path: string) => path.startsWith('/topics') },
  { href: '/companies', label: 'Companies', match: (path: string) => path.startsWith('/companies') },
  { href: '/people', label: 'People', match: (path: string) => path.startsWith('/people') },
  { href: '/graph', label: 'Graph', match: (path: string) => path.startsWith('/graph') },
];

// A newspaper masthead: centered wordmark over a thin rule, section links under a double rule.
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b-4 border-double border-foreground">
      <a
        className="fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-foreground px-3 py-2 font-sans text-sm text-background focus:translate-y-0"
        href="#main-content"
      >
        Skip to content
      </a>
      <div className="mx-auto max-w-[44rem] px-5">
        <Link href="/" className="block py-5 text-center font-serif text-4xl font-black tracking-tight sm:text-5xl">
          Today
        </Link>
        <nav aria-label="Main navigation" className="-mx-5 flex justify-start gap-1 overflow-x-auto border-t border-foreground px-5 [scrollbar-width:none] sm:justify-center">
          {ITEMS.map(({ href, label, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  buttonVariants({ variant: 'link', size: 'default' }),
                  'rounded-none font-sans text-[0.6875rem] font-semibold tracking-[0.12em] uppercase no-underline hover:no-underline',
                  active ? 'text-foreground shadow-[inset_0_-2px_0_var(--foreground)]' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
