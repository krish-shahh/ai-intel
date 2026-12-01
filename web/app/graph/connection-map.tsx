'use client';

import { cn } from 'cn';
import { Kalam } from 'next/font/google';
import { useEffect, useRef, useState } from 'react';

import { Sketch } from '../../components/explainer/Sketch';

import type { GraphNode, GraphNodeType } from '../../lib/graph-data';

export interface Related { node: GraphNode; briefs: GraphNode[] }

const hand = Kalam({ weight: ['400', '700'], subsets: ['latin'], variable: '--hand', display: 'swap' });

const ENTITY_TYPES: GraphNodeType[] = ['person', 'company', 'topic'];

// Kinds are told apart by tint and ink, not by position: people blue, companies red, topics green.
const FILL: Record<GraphNodeType, string> = {
  brief: 'fill-muted',
  person: 'fill-[color-mix(in_oklch,var(--tone-person)_16%,var(--background))]',
  company: 'fill-[color-mix(in_oklch,var(--ink-accent)_16%,var(--background))]',
  topic: 'fill-[color-mix(in_oklch,var(--tone-topic)_16%,var(--background))]',
};
const INK: Record<GraphNodeType, string> = {
  brief: 'text-foreground',
  person: 'text-[var(--tone-person)]',
  company: 'text-[var(--ink-accent)]',
  topic: 'text-[var(--tone-topic)]',
};

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

// The focused entity in the middle and its strongest connections around it, drawn hand-style
// with rough.js. Every node is a real button: click or press Enter to select it, double-click
// to re-center. Size and line weight show how many briefs two things share. The layout is
// computed from the container's width, so on a phone it is a taller, tighter ring with
// text at full size instead of a shrunken desktop picture.
export function ConnectionMap({ focus, related, selectedId, onSelect, onCenter }: {
  focus: GraphNode;
  related: Related[];
  selectedId: string;
  onSelect: (node: GraphNode) => void;
  onCenter: (node: GraphNode) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  const compact = width < 600;
  // The map is drawn only in the browser: its layout depends on the measured width, and the
  // hand-drawn paths are floating-point math that the server and browser round differently.
  if (!width) return <div ref={wrapRef} className="h-[34rem]" />;
  // Between phone and wide desktop (the detail panel takes a third of the page) the ring
  // is smaller, so it holds fewer, slightly smaller nodes.
  const medium = !compact && width < 900;
  const height = compact ? 560 : 520;
  const cx = width / 2;
  const cy = height / 2;
  const top = related.slice(0, compact || medium ? 8 : 10);
  const order = ENTITY_TYPES.flatMap((type) => top.filter((item) => item.node.type === type));
  const most = Math.max(...order.map((item) => item.briefs.length), 1);
  const maxW = compact ? 110 : medium ? 160 : 196;
  const maxH = compact ? 62 : medium ? 70 : 80;
  const rx = Math.max(60, cx - maxW / 2 - 10);
  const ry = Math.max(60, cy - maxH / 2 - 10);
  const nameSize = compact ? 12 : 15;

  const nodes = order.map((item, i) => {
    // The first node sits at 12 o'clock so neighbours never share a row.
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / order.length;
    const weight = item.briefs.length / most;
    const w = (compact ? 90 : medium ? 128 : 156) + weight * (compact ? 18 : medium ? 32 : 40);
    const h = (compact ? 50 : medium ? 54 : 62) + weight * (compact ? 12 : medium ? 16 : 18);
    return { ...item, x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle), w, h, weight };
  });

  const centerW = compact ? 84 : 220;
  const centerH = compact ? 44 : 60;

  return (
    <div ref={wrapRef} className={hand.variable}>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="group" aria-label={`Strongest connections of ${focus.label}`} className="block max-w-full">
        {nodes.map((node) => {
          const isActive = hovered === node.node.id || selectedId === node.node.id;
          return (
            <line
              key={node.node.id}
              x1={cx} y1={cy} x2={node.x} y2={node.y}
              strokeLinecap="round"
              strokeWidth={1 + node.weight * 5}
              className={cn('transition-colors', isActive ? 'stroke-foreground/60' : 'stroke-foreground/15')}
            />
          );
        })}

        <g
          role="button"
          tabIndex={0}
          aria-label={`${focus.label}, the center of the map. Show its details.`}
          aria-pressed={selectedId === focus.id}
          className="group/node cursor-pointer outline-none"
          onClick={() => onSelect(focus)}
          onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(focus))}
        >
          <rect x={cx - centerW / 2 - 8} y={cy - centerH / 2 - 8} width={centerW + 16} height={centerH + 16} rx={centerH / 2 + 8} className={cn('fill-none stroke-ring stroke-[3px] opacity-0 group-focus-visible/node:opacity-100', selectedId === focus.id && 'stroke-foreground opacity-100 [stroke-dasharray:5_5] stroke-2')} />
          <rect x={cx - centerW / 2} y={cy - centerH / 2} width={centerW} height={centerH} rx={centerH / 2} className="fill-foreground" />
          <text x={cx} y={cy + (compact ? 5 : 7)} textAnchor="middle" fontSize={compact ? 14 : 22} fontWeight={700} className="fill-background font-hand">
            {clip(focus.label, compact ? 9 : 20)}
          </text>
        </g>

        {nodes.map((node) => {
          const id = node.node.id;
          const isSelected = selectedId === id;
          const count = node.briefs.length;
          return (
            <g
              key={id}
              role="button"
              tabIndex={0}
              aria-label={`${node.node.label}, ${count} shared ${count === 1 ? 'brief' : 'briefs'}. Show details; double-click to center the map on it.`}
              aria-pressed={isSelected}
              className="group/node cursor-pointer outline-none"
              onClick={() => onSelect(node.node)}
              onDoubleClick={() => onCenter(node.node)}
              onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(node.node))}
              onPointerEnter={() => setHovered(id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(id)}
              onBlur={() => setHovered(null)}
            >
              <ellipse cx={node.x} cy={node.y} rx={node.w / 2 + 9} ry={node.h / 2 + 9} className={cn('fill-none stroke-ring stroke-[3px] opacity-0 group-focus-visible/node:opacity-100', isSelected && 'stroke-foreground opacity-100 [stroke-dasharray:5_5] stroke-2')} />
              <ellipse cx={node.x} cy={node.y} rx={node.w / 2} ry={node.h / 2} className={cn(FILL[node.node.type], 'transition-[filter] group-hover/node:brightness-95')} />
              <g className={cn('pointer-events-none', INK[node.node.type])}>
                <Sketch prims={[{ type: 'ellipse', cx: node.x, cy: node.y, w: node.w, h: node.h }]} seedKey={id} />
              </g>
              <text x={node.x} y={node.y - 1} textAnchor="middle" fontSize={nameSize} fontWeight={700} className="pointer-events-none fill-foreground font-hand">
                {clip(node.node.label, compact ? 11 : 16)}
              </text>
              <text x={node.x} y={node.y + nameSize + 2} textAnchor="middle" fontSize={nameSize - 2} className="pointer-events-none fill-muted-foreground font-hand">
                {count} {count === 1 ? 'brief' : 'briefs'}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
