'use client';

import { useMemo, useState } from 'react';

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
          <ConnectionMap focus={focus} related={related} onSelect={chooseEntity} />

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

interface Related { node: GraphNode; briefs: GraphNode[] }

const MAP_W = 960;
const MAP_H = 560;
const MAP_LIMIT = 12;
const CX = MAP_W / 2;
const CY = MAP_H / 2;
const RX = 270;
const RY = 190;

// The focused entity in the middle and its strongest connections around it. A node's size
// and its line's weight show how many briefs they share; click a node to re-center on it.
// Phones skip the map: the lists below carry the same information.
function ConnectionMap({ focus, related, onSelect }: { focus: GraphNode; related: Related[]; onSelect: (node: GraphNode) => void }) {
  const top = related.slice(0, MAP_LIMIT);
  const order = ENTITY_TYPES.flatMap((type) => top.filter((item) => item.node.type === type));
  const most = Math.max(...order.map((item) => item.briefs.length), 1);
  const [hovered, setHovered] = useState<string | null>(null);

  if (!order.length) return null;
  return (
    <figure className="hidden rounded-xl bg-muted/50 p-4 md:block">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="group" aria-label={`Strongest connections of ${focus.label}`} className="block w-full">
        {order.map((item, i) => {
          const angle = -Math.PI / 2 + ((i + 0.5) / order.length) * 2 * Math.PI;
          const x = CX + RX * Math.cos(angle);
          const y = CY + RY * Math.sin(angle);
          const isActive = hovered === item.node.id;
          return (
            <line
              key={item.node.id}
              x1={CX} y1={CY} x2={x} y2={y}
              stroke="currentColor"
              strokeWidth={1 + (item.briefs.length / most) * 5}
              className={isActive ? 'text-foreground' : 'text-foreground/20'}
            />
          );
        })}

        <g>
          <rect x={CX - 100} y={CY - 24} width={200} height={48} rx={24} className="fill-foreground" />
          <text x={CX} y={CY + 5} textAnchor="middle" className="fill-background font-serif text-[17px] font-bold">{clip(focus.label, 20)}</text>
        </g>

        {order.map((item, i) => {
          const angle = -Math.PI / 2 + ((i + 0.5) / order.length) * 2 * Math.PI;
          const cos = Math.cos(angle);
          const x = CX + RX * cos;
          const y = CY + RY * Math.sin(angle);
          const radius = 7 + (item.briefs.length / most) * 11;
          const side = cos > 0.2 ? 1 : cos < -0.2 ? -1 : 0;
          const labelY = side === 0 ? y + (Math.sin(angle) < 0 ? -(radius + 10) : radius + 20) : y + 5;
          return (
            <g
              key={item.node.id}
              role="button"
              tabIndex={0}
              aria-label={`${item.node.label}, ${item.briefs.length} shared ${item.briefs.length === 1 ? 'brief' : 'briefs'}. Center the map on it.`}
              className="cursor-pointer outline-none [&:focus-visible_circle]:stroke-ring [&:focus-visible_circle]:stroke-[3px]"
              onClick={() => onSelect(item.node)}
              onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(item.node))}
              onPointerEnter={() => setHovered(item.node.id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(item.node.id)}
              onBlur={() => setHovered(null)}
            >
              <circle cx={x} cy={y} r={radius} className={NODE_STYLE[item.node.type]} strokeWidth={2} />
              <text
                x={x + side * (radius + 10)}
                y={labelY}
                textAnchor={side === 1 ? 'start' : side === -1 ? 'end' : 'middle'}
                className="fill-foreground stroke-background font-serif text-[15px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:5px]"
              >
                {clip(item.node.label, 18)}
              </text>
              <text
                x={x + side * (radius + 10)}
                y={labelY + 15}
                textAnchor={side === 1 ? 'start' : side === -1 ? 'end' : 'middle'}
                className="fill-muted-foreground stroke-background font-sans text-[11px] [paint-order:stroke] [stroke-linejoin:round] [stroke-width:4px]"
              >
                {item.briefs.length} shared {item.briefs.length === 1 ? 'brief' : 'briefs'}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span>Bigger dots and thicker lines mean more shared briefs. Click a dot to re-center.</span>
        <span className="flex items-center gap-4 sm:ml-auto">
          {ENTITY_TYPES.map((type) => (
            <span key={type} className="flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><circle cx="6" cy="6" r="4.5" className={NODE_STYLE[type]} strokeWidth="1.5" /></svg>
              {TYPE_LABEL[type]}
            </span>
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

// People filled in ink, companies in the red accent, topics hollow.
const NODE_STYLE: Record<GraphNodeType, string> = {
  brief: 'fill-muted stroke-foreground',
  person: 'fill-foreground stroke-foreground',
  company: 'fill-[var(--ink-accent)] stroke-[var(--ink-accent)]',
  topic: 'fill-background stroke-foreground',
};

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
