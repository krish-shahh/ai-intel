'use client';

import { useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';

import type { ReactNode } from 'react';
import type { LinkPreview } from '../lib/vault';

type Card =
  | { type: 'vault'; href: string; preview: LinkPreview }
  | { type: 'source'; host: string; path: string; text: string; bias: string | null };

const OPEN_DELAY_MS = 250;
const CLOSE_DELAY_MS = 150;

const BIAS_LABEL: Record<string, string> = {
  'bias-left': 'Leans left',
  'bias-lean-left': 'Leans left',
  'bias-right': 'Leans right',
  'bias-lean-right': 'Leans right',
  'bias-center': 'Center',
};

// Hover or focus any link inside `children` for a small preview: what a person, company or
// topic page says, or where an outside source lives. Delegated, so it also works on the
// links inside rendered markdown, which React doesn't control.
export function LinkPreviews({ previews, children }: { previews: Record<string, LinkPreview>; children: ReactNode }) {
  const [open, setOpen] = useState<{ el: HTMLAnchorElement; card: Card } | null>(null);
  const anchorRef = useRef<HTMLAnchorElement | null>(null);
  const timer = useRef<number>(0);
  anchorRef.current = open?.el ?? null;

  const cardFor = (el: HTMLAnchorElement): Card | null => {
    const href = el.getAttribute('href') || '';
    if (previews[href]) return { type: 'vault', href, preview: previews[href] };
    if (!/^https?:\/\//.test(href)) return null;
    const url = new URL(href);
    const bias = [...el.classList].find((name) => name in BIAS_LABEL);
    return {
      type: 'source',
      host: url.hostname.replace(/^www\./, ''),
      path: `${url.pathname === '/' ? '' : url.pathname}${url.search}`,
      text: el.textContent?.trim() || '',
      bias: bias ? BIAS_LABEL[bias] : null,
    };
  };

  const schedule = (action: () => void, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(action, delay);
  };

  const show = (event: React.PointerEvent | React.FocusEvent, delay: number) => {
    // Hover has no meaning on touch screens, and a fullscreen player owns the top layer.
    if ('pointerType' in event && event.pointerType === 'touch') return;
    if (document.fullscreenElement) return;
    const el = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!el) return;
    const card = cardFor(el);
    if (!card) return;
    schedule(() => setOpen({ el, card }), open ? 0 : delay);
  };
  const hide = () => schedule(() => setOpen(null), CLOSE_DELAY_MS);

  return (
    <div
      className="contents"
      onPointerOver={(event) => show(event, OPEN_DELAY_MS)}
      onPointerOut={(event) => (event.target as Element).closest?.('a[href]') && hide()}
      onFocus={(event) => show(event, 0)}
      onBlur={hide}
    >
      {children}
      <Popover open={Boolean(open)} onOpenChange={(next) => !next && setOpen(null)}>
        <PopoverAnchor virtualRef={anchorRef} />
        <PopoverContent
          side="top"
          align="start"
          collisionPadding={12}
          className="w-80 gap-2 font-sans text-sm"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onPointerEnter={() => window.clearTimeout(timer.current)}
          onPointerLeave={hide}
        >
          {open?.card.type === 'vault' && <VaultCard card={open.card} />}
          {open?.card.type === 'source' && <SourceCard card={open.card} />}
        </PopoverContent>
      </Popover>
    </div>
  );
}

function VaultCard({ card }: { card: Extract<Card, { type: 'vault' }> }) {
  const { preview } = card;
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Badge variant="secondary">{preview.kind}</Badge>
        {preview.subtitle && <span className="truncate text-xs text-muted-foreground">{preview.subtitle}</span>}
      </div>
      <a href={card.href} className="font-serif text-lg leading-tight font-bold underline-offset-4 hover:underline">{preview.title}</a>
      {preview.excerpt && <p className="font-serif text-sm leading-snug text-muted-foreground">{preview.excerpt}</p>}
      {preview.latest && (
        <p className="rounded-md bg-muted px-2.5 py-1.5 text-xs leading-snug">
          <span className="font-semibold">Latest · </span>{preview.latest}
        </p>
      )}
    </div>
  );
}

function SourceCard({ card }: { card: Extract<Card, { type: 'source' }> }) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <Badge variant="secondary">Source</Badge>
        {card.bias && <Badge variant="outline">{card.bias}</Badge>}
      </div>
      <p className="font-semibold">{card.host}</p>
      {card.text && <p className="font-serif text-sm leading-snug">{card.text}</p>}
      {card.path && <p className="truncate text-xs text-muted-foreground">{card.path}</p>}
      <p className="text-xs text-muted-foreground">Original source, opens outside Today ↗</p>
    </div>
  );
}
