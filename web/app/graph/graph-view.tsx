'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import type { GraphData, GraphNode, GraphNodeType } from '../../lib/graph-data';
import type { LinkPreview } from '../../lib/vault';
import { ConnectionMap } from './connection-map';

const TYPE_LABEL: Record<GraphNodeType, string> = { brief: 'Briefs', person: 'People', company: 'Companies', topic: 'Topics' };
const SINGULAR: Record<GraphNodeType, string> = { brief: 'Brief', person: 'Person', company: 'Company', topic: 'Topic' };
const ENTITY_TYPES: GraphNodeType[] = ['person', 'company', 'topic'];
const RANGES = [
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
  { key: 'all', label: 'All' },
] as const;
const shortDate = (value?: string) => value
  ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
  : 'Undated';

export function GraphView({ data, previews }: { data: GraphData; previews: Record<string, LinkPreview> }) {
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('30');
  const [focusId, setFocusId] = useState('');
  const [typeFilter, setTypeFilter] = useState<GraphNodeType | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const model = useMemo(() => {
    const cutoff = range === 'all' ? null : new Date(Date.now() - Number(range) * 86400000).toISOString().slice(0, 10);
    const nodes = new Map(data.nodes.map((node) => [node.id, node]));
    const briefs = new Map(data.nodes
      .filter((node) => node.type === 'brief' && (!cutoff || !node.date || node.date >= cutoff))
      .map((node) => [node.id, node]));
    const entities = data.nodes.filter((node) => node.type !== 'brief');
    const byBrief = new Map<string, GraphNode[]>();
    const degree = new Map<string, number>();

    for (const link of data.links) {
      if (!briefs.has(link.source)) continue;
      const entity = nodes.get(link.target);
      if (!entity || entity.type === 'brief') continue;
      byBrief.set(link.source, [...(byBrief.get(link.source) ?? []), entity]);
      degree.set(entity.id, (degree.get(entity.id) ?? 0) + 1);
    }

    const ranked = [...entities].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || a.label.localeCompare(b.label));
    return { briefs, byBrief, degree, ranked };
  }, [data, range]);

  const focus = model.ranked.find((node) => node.id === focusId) ?? model.ranked[0] ?? null;
  const related = useMemo(() => {
    if (!focus) return [];
    const evidenceByEntity = new Map<string, { node: GraphNode; briefs: GraphNode[] }>();
    for (const [briefId, entities] of model.byBrief) {
      if (!entities.some((entity) => entity.id === focus.id)) continue;
      const brief = model.briefs.get(briefId);
      if (!brief) continue;
      for (const entity of entities) {
        if (entity.id === focus.id || entity.type === 'brief') continue;
        const item = evidenceByEntity.get(entity.id) ?? { node: entity, briefs: [] };
        item.briefs.push(brief);
        evidenceByEntity.set(entity.id, item);
      }
    }
    return [...evidenceByEntity.values()]
      .filter((item) => typeFilter === 'all' || item.node.type === typeFilter)
      .sort((a, b) => b.briefs.length - a.briefs.length || a.node.label.localeCompare(b.node.label));
  }, [focus, model, typeFilter]);

  const groups = ENTITY_TYPES.map((type) => ({
    type,
    items: related.filter((item) => item.node.type === type),
  })).filter((group) => group.items.length > 0);

  function chooseEntity(node: GraphNode) {
    setSelectedId(null);
    setFocusId(node.id);
    setTypeFilter('all');
  }

  const shown = (selectedId && (selectedId === focus?.id ? focus : related.find((item) => item.node.id === selectedId)?.node)) || focus;
  const sharedWithShown = related.find((item) => item.node.id === shown?.id)?.briefs ?? [];

  // Phones stack the detail panel under the map, so bring it into view after a tap.
  function selectNode(node: GraphNode) {
    setSelectedId(node.id);
    if (matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  if (model.ranked.length === 0) return <p className="py-8 text-center font-sans text-sm text-muted-foreground">Nothing to connect yet.</p>;

  return (
    <div className="grid gap-8 font-sans">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-3">
          <label className="text-xs whitespace-nowrap text-muted-foreground" htmlFor="graph-entity-select">Explore from</label>
          <Select
            value={focus?.id ?? ''}
            onValueChange={(id) => {
              const node = model.ranked.find((entity) => entity.id === id);
              if (node) chooseEntity(node);
            }}
          >
            <SelectTrigger id="graph-entity-select" className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTITY_TYPES.map((type) => (
                <SelectGroup key={type}>
                  <SelectLabel>{TYPE_LABEL[type]}</SelectLabel>
                  {model.ranked.filter((node) => node.type === type).map((node) => (
                    <SelectItem key={node.id} value={node.id}>{node.label}</SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={range}
          onValueChange={(value) => value && setRange(value as typeof range)}
          aria-label="Connection time range"
        >
          {RANGES.map((item) => <ToggleGroupItem key={item.key} value={item.key}>{item.label}</ToggleGroupItem>)}
        </ToggleGroup>
        {focus && <span className="text-xs text-muted-foreground tabular-nums sm:ml-auto">{model.degree.get(focus.id) ?? 0} briefs mention {focus.label}</span>}
      </div>

      {focus && (
        <>
          {/* Phones get the lists below instead: a map is too small to read or tap there. */}
          <div className="hidden items-start gap-4 md:grid lg:grid-cols-[minmax(0,1fr)_22rem]">
            <figure className="rounded-xl bg-muted/50 p-2">
              <ConnectionMap
                focus={focus}
                related={related}
                selectedId={shown.id}
                onSelect={selectNode}
                onCenter={chooseEntity}
              />
              <figcaption className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 px-2 pb-1 text-xs text-muted-foreground">
                <span>Bigger nodes and thicker lines mean more shared briefs. Click a node for details, double-click to center on it.</span>
                <span className="flex items-center gap-4 sm:ml-auto">
                  {LEGEND.map(({ label, className }) => (
                    <span key={label} className="flex items-center gap-1.5">
                      <span className={`size-3 rounded-full border-2 ${className}`} aria-hidden />
                      {label}
                    </span>
                  ))}
                </span>
              </figcaption>
            </figure>
            <div ref={detailRef} className="scroll-mt-4 lg:sticky lg:top-6">
              <NodeDetail node={shown} shared={sharedWithShown} focus={focus} preview={previews[shown.href]} onCenter={() => chooseEntity(shown)} />
            </div>
          </div>

          <section aria-label="Connections">
            <ToggleGroup
              type="single"
              size="sm"
              value={typeFilter}
              onValueChange={(value) => value && setTypeFilter(value as typeof typeFilter)}
              aria-label="Filter connected entities"
              className="mb-6 flex-wrap justify-start"
            >
              {(['all', ...ENTITY_TYPES] as const).map((type) => (
                <ToggleGroupItem key={type} value={type}>{type === 'all' ? 'All connections' : TYPE_LABEL[type]}</ToggleGroupItem>
              ))}
            </ToggleGroup>

            {groups.length ? (
              <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
                {groups.map(({ type, items }) => (
                  <section key={type} className="min-w-0">
                    <h2 className="mb-2 flex items-center gap-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                      {TYPE_LABEL[type]} <span className="tabular-nums">{items.length}</span>
                    </h2>
                    <ol>
                      {items.map(({ node, briefs }) => (
                        <li className="py-1.5" key={node.id}>
                          <button type="button" className="flex w-full cursor-pointer items-baseline justify-between gap-3 text-left font-serif text-base hover:underline hover:underline-offset-4" onClick={() => chooseEntity(node)}>
                            <span className="min-w-0">{node.label}</span>
                            <small className="shrink-0 font-sans text-[0.6875rem] text-muted-foreground tabular-nums">{briefs.length}</small>
                          </button>
                          <Collapsible>
                            <CollapsibleTrigger className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                              {briefs.length === 1 ? 'See the brief' : `See the ${briefs.length} briefs`}
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <ul className="mt-1 grid gap-0.5 pl-3 text-xs">
                                {[...briefs].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).map((brief) => (
                                  <li key={brief.id}><a className="underline underline-offset-4" href={brief.href}>{shortDate(brief.date)} · {brief.label}</a></li>
                                ))}
                              </ul>
                            </CollapsibleContent>
                          </Collapsible>
                        </li>
                      ))}
                    </ol>
                  </section>
                ))}
              </div>
            ) : (
              <p className="font-serif text-sm text-muted-foreground">No shared briefs connect this entity in the selected range.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

const LEGEND = [
  { label: 'People', className: 'border-[var(--tone-person)] bg-[color-mix(in_oklch,var(--tone-person)_16%,var(--background))]' },
  { label: 'Companies', className: 'border-[var(--ink-accent)] bg-[color-mix(in_oklch,var(--ink-accent)_16%,var(--background))]' },
  { label: 'Topics', className: 'border-[var(--tone-topic)] bg-[color-mix(in_oklch,var(--tone-topic)_16%,var(--background))]' },
];

// What a click on the map opens: a preview of the page, the briefs that connect it to the
// focused entity, and the two ways onward (read its page, or re-center the map on it).
function NodeDetail({ node, shared, focus, preview, onCenter }: { node: GraphNode; shared: GraphNode[]; focus: GraphNode; preview?: LinkPreview; onCenter: () => void }) {
  const isFocus = node.id === focus.id;
  const briefs = [...shared].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  return (
    <div className="grid gap-3 rounded-xl bg-muted/50 p-4" aria-live="polite">
      <div className="grid min-w-0 gap-2">
        <div className="flex items-baseline gap-2">
          <Badge variant="secondary">{SINGULAR[node.type]}</Badge>
          {preview?.subtitle && <span className="truncate text-xs text-muted-foreground">{preview.subtitle}</span>}
        </div>
        <Link href={node.href} className="w-fit font-serif text-2xl leading-tight font-bold underline-offset-4 hover:underline">{node.label}</Link>
        {preview?.excerpt && <p className="font-serif text-sm leading-snug text-muted-foreground">{preview.excerpt}</p>}
        {preview?.latest && <p className="rounded-md bg-background px-2.5 py-1.5 text-xs leading-snug"><span className="font-semibold">Latest · </span>{preview.latest}</p>}
        {!isFocus && briefs.length > 0 && (
          <div className="text-xs text-muted-foreground">
            <p className="mb-1">{briefs.length} shared {briefs.length === 1 ? 'brief' : 'briefs'} with {focus.label}</p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {briefs.slice(0, 6).map((brief) => (
                <li key={brief.id}><a className="text-foreground underline underline-offset-4" href={brief.href}>{shortDate(brief.date)} · {brief.label}</a></li>
              ))}
              {briefs.length > 6 && <li>and {briefs.length - 6} more</li>}
            </ul>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={node.href} className={buttonVariants({ variant: 'default', size: 'sm' })}>Open page →</Link>
        {!isFocus && <Button variant="outline" size="sm" onClick={onCenter}>Center the map here</Button>}
      </div>
    </div>
  );
}
