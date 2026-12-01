'use client';

import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

import type { GraphData, GraphNode, GraphNodeType } from '../../lib/graph-data';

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

export function GraphView({ data }: { data: GraphData }) {
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('30');
  const [focusId, setFocusId] = useState('');
  const [typeFilter, setTypeFilter] = useState<GraphNodeType | 'all'>('all');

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
    setFocusId(node.id);
    setTypeFilter('all');
  }

  if (model.ranked.length === 0) return <p className="py-8 text-center font-sans text-sm text-muted-foreground">Nothing to connect yet.</p>;

  return (
    <div className="grid gap-x-12 gap-y-8 font-sans lg:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="grid content-start gap-4 lg:sticky lg:top-6 lg:self-start">
      <div className="grid gap-1.5">
        <label className="text-xs whitespace-nowrap text-muted-foreground" htmlFor="graph-entity-select">Explore from</label>
        <Select
          value={focus?.id ?? ''}
          onValueChange={(id) => {
            const node = model.ranked.find((entity) => entity.id === id);
            if (node) chooseEntity(node);
          }}
        >
          <SelectTrigger id="graph-entity-select" className="w-full">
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

      <div className="flex items-center justify-between gap-3">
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
        {focus && <span className="text-xs text-muted-foreground tabular-nums">{model.degree.get(focus.id) ?? 0} briefs mention this</span>}
      </div>

      {focus && (
        <div className="grid justify-items-center gap-1 rounded-lg bg-muted/60 px-4 py-6 text-center">
            <Badge variant="secondary">{SINGULAR[focus.type]}</Badge>
            <a href={focus.href} className="font-serif text-2xl leading-tight font-bold text-balance underline-offset-4 hover:underline">{focus.label}</a>
            <span className="text-xs text-muted-foreground">Shared coverage connects this to</span>
        </div>
      )}
      </aside>

      {focus && (
        <div className="min-w-0">

          <ToggleGroup
            type="single"
            size="sm"
            value={typeFilter}
            onValueChange={(value) => value && setTypeFilter(value as typeof typeFilter)}
            aria-label="Filter connected entities"
            className="flex-wrap justify-start"
          >
            {(['all', ...ENTITY_TYPES] as const).map((type) => (
              <ToggleGroupItem key={type} value={type}>{type === 'all' ? 'All connections' : TYPE_LABEL[type]}</ToggleGroupItem>
            ))}
          </ToggleGroup>

          {groups.length ? (
            <div className="mt-6 grid gap-8 md:grid-cols-2">
              {groups.map(({ type, items }) => (
                <section key={type}>
                  <h2 className="mb-2 flex items-center gap-2 text-[0.6875rem] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                    {TYPE_LABEL[type]} <span className="tabular-nums">{items.length}</span>
                  </h2>
                  <ol>
                    {items.map(({ node, briefs }) => (
                      <li className="py-2" key={node.id}>
                        <button type="button" className="flex w-full cursor-pointer items-baseline justify-between gap-3 text-left font-serif text-base hover:underline hover:underline-offset-4" onClick={() => chooseEntity(node)}>
                          <span>{node.label}</span>
                          <small className="shrink-0 font-sans text-[0.6875rem] text-muted-foreground">{briefs.length} {briefs.length === 1 ? 'shared brief' : 'shared briefs'} ↗</small>
                        </button>
                        <Collapsible>
                          <CollapsibleTrigger className="mt-1 cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                            See {briefs.length === 1 ? 'brief' : 'briefs'} behind this link
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <ul className="mt-1.5 grid gap-0.5 pl-3 text-xs">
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
            <p className="my-4 font-serif text-sm text-muted-foreground">No shared briefs connect this entity in the selected range.</p>
          )}
        </div>
      )}
    </div>
  );
}
