import type { ReactNode } from 'react';

import { Separator } from '@/components/ui/separator';

interface Props {
  eyebrow: string;
  title: string;
  subtitle?: ReactNode;
  aside?: ReactNode;
}

export function PageHeader({ eyebrow, title, subtitle, aside }: Props) {
  return (
    <header className="mb-8">
      <p className="mb-2 font-sans text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">{eyebrow}</p>
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-serif text-4xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
        {aside && <span className="pb-1.5 font-sans text-xs whitespace-nowrap text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {subtitle && <p className="mt-3 font-sans text-sm text-muted-foreground">{subtitle}</p>}
      <Separator className="mt-6" />
    </header>
  );
}
