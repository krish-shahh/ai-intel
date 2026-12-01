import type { Actor, ActorKind, DrawItem, ExplainerSpec, PointRef, Shape, Story } from './spec';

export type Tone = ActorKind | 'ink' | 'muted' | 'data';

export type Prim =
  | { type: 'rect'; x: number; y: number; w: number; h: number; dashed?: boolean; fill?: 'hachure' | 'cross-hatch' | 'solid'; weight?: number }
  | { type: 'ellipse'; cx: number; cy: number; w: number; h: number; dashed?: boolean; fill?: 'solid' }
  | { type: 'person'; x: number; y: number }
  | { type: 'arrow'; points: [number, number][]; dashed?: boolean; weight?: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; dashed?: boolean }
  | { type: 'text'; x: number; y: number; text: string; size: number; anchor?: 'start' | 'middle' | 'end'; bold?: boolean }
  | { type: 'grid'; x: number; y: number; cell: number; filled: number };

export interface Drawn {
  key: string;
  item?: string;
  beat: number;
  tone: Tone;
  prims: Prim[];
}

export interface ItemInfo {
  label: string;
  fact?: string;
}

export interface StoryLayout {
  story: Story;
  drawn: Drawn[];
  items: Record<string, ItemInfo>;
  bounds: { x: number; y: number; w: number; h: number };
}

export interface Region {
  storyId: string;
  x: number;
  y: number;
  scale: number;
  w: number;
  h: number;
}

export const STAGE_W = 1000;
export const STAGE_H = 600;
const ROW_Y = 290;
const ROW_LEFT = 80;
const ROW_RIGHT = 920;
const STORY_GAP = 140;

// Stories sit side by side on one canvas; the camera moves between them.
export function layoutEdition(spec: ExplainerSpec): { regions: Region[]; width: number; height: number } {
  const regions: Region[] = spec.stories.map((story, i) => ({ storyId: story.id, x: i * (STAGE_W + STORY_GAP), y: 0, scale: 1, w: STAGE_W, h: STAGE_H }));
  return { regions, width: Math.max(regions.length * (STAGE_W + STORY_GAP) - STORY_GAP, STAGE_W), height: STAGE_H };
}

export function layoutStory(story: Story): StoryLayout {
  if (story.scene === 'freeform') return layoutFreeform(story);
  const drawn: Drawn[] = [];
  const items: Record<string, ItemInfo> = {};
  const actors = new Map((story.actors || []).map((a) => [a.id, a]));
  const lastBeat = story.beats.length - 1;

  const titleLines = wrap(story.question, 46);
  drawn.push({
    key: 'question', beat: 0, tone: 'ink',
    prims: titleLines.map((line, i) => ({ type: 'text', x: 500, y: 52 + i * 36, text: line, size: 30, anchor: 'middle', bold: true })),
  });

  const firstBeat = new Map<string, number>();
  const blockers = new Set<string>();
  const note = (id: string | undefined, beat: number) => {
    if (id && actors.has(id) && !firstBeat.has(id)) firstBeat.set(id, beat);
  };
  story.beats.forEach((beat, b) => (beat.draw || []).forEach((item) => {
    if ('actor' in item) note(item.actor, b);
    if ('flow' in item) item.flow.forEach((id) => note(id, b));
    if ('stamp' in item) note(item.on, b);
    if ('block' in item) { blockers.add(item.block); item.on.forEach((id) => note(id, b)); }
    if ('scale' in item) note(item.scale.of, b);
  }));
  for (const id of blockers) firstBeat.delete(id);

  const usesRow = story.scene === 'flow' || story.scene === 'chain' || story.scene === 'standoff';
  const rowIds = usesRow ? [...firstBeat.keys()].sort((a, b) => firstBeat.get(a)! - firstBeat.get(b)!) : [];
  // A barrier stands in one gap. If the actors it separates aren't neighbours, it goes in the
  // gap just before the farther one, so it never lands on top of an actor in between.
  const barrierPair = (on: [string, string]): [string, string] => {
    const [lo, hi] = on.map((id) => rowIds.indexOf(id)).sort((x, y) => x - y);
    return lo >= 0 && hi - lo > 1 ? [rowIds[hi - 1], rowIds[hi]] : on;
  };
  const blockedPairs = new Set(story.beats.flatMap((beat) => (beat.draw || []).flatMap((item) => ('block' in item ? [[...barrierPair(item.on)].sort().join('|')] : []))));
  // A gap that will hold a barrier gets extra room so the arrow's label fits beside it.
  const gapAfter = rowIds.map((id, i) => (i < rowIds.length - 1 && blockedPairs.has([id, rowIds[i + 1]].sort().join('|')) ? 1.6 : 0));
  const hasFlowLabels = story.beats.some((beat) => (beat.draw || []).some((item) => 'flow' in item && item.label));
  const slot = (ROW_RIGHT - ROW_LEFT) / Math.max(rowIds.length + gapAfter.reduce((a, b) => a + b, 0), 1);
  const boxes = new Map<string, { cx: number; top: number; bottom: number; left: number; right: number; labelBottom: number }>();

  let cursor = ROW_LEFT;
  rowIds.forEach((id, i) => {
    const actor = actors.get(id)!;
    const cx = cursor + slot / 2;
    cursor += slot * (1 + gapAfter[i]);
    // Labeled arrows need room between boxes, so boxes shrink before the gap does.
    const { prims, box } = drawActor(actor, cx, Math.min(190, slot - (hasFlowLabels ? 95 : 40)));
    boxes.set(id, box);
    items[id] = { label: actor.label, fact: actor.fact };
    drawn.push({ key: `actor:${id}`, item: id, beat: firstBeat.get(id)!, tone: actor.kind, prims });
  });

  const pairCount = new Map<string, number>();
  let hasScale = false;

  story.beats.forEach((beat, b) => (beat.draw || []).forEach((item, n) => {
    const key = `${b}-${n}`;
    if ('flow' in item && usesRow) {
      const [from, to] = item.flow;
      const a = boxes.get(from);
      const c = boxes.get(to);
      if (!a || !c) return;
      const pair = [from, to].sort().join('|');
      const k = pairCount.get(pair) || 0;
      pairCount.set(pair, k + 1);
      const adjacent = Math.abs(rowIds.indexOf(from) - rowIds.indexOf(to)) === 1;
      const forward = a.cx < c.cx;
      let points: [number, number][];
      let labelAt: [number, number];
      let labelAnchor: 'start' | 'middle' = 'middle';
      if (adjacent) {
        const y = ROW_Y + (k === 0 ? 0 : k % 2 ? 22 : -22);
        points = forward ? [[a.right + 8, y], [c.left - 8, y]] : [[a.left - 8, y], [c.right + 8, y]];
        // A barrier will stand in the middle of this arrow later, so its label sits in the first half.
        const isBlocked = blockedPairs.has(pair) && k === 0;
        labelAt = [isBlocked ? points[0][0] + 6 : (points[0][0] + points[1][0]) / 2, y - 14];
        labelAnchor = isBlocked ? 'start' : 'middle';
      } else {
        // Hop over the actors in between instead of drawing through them.
        const top = Math.min(a.top, c.top) - 46 - k * 26;
        points = [[a.cx, a.top - 6], [a.cx, top], [c.cx, top], [c.cx, c.top - 6]];
        labelAt = [(a.cx + c.cx) / 2, top - 12];
      }
      const id = `flow:${from}-${to}`;
      items[id] = { label: item.label || `${actors.get(from)?.label} → ${actors.get(to)?.label}`, fact: item.fact };
      drawn.push({
        key: `flow:${key}`, item: id, beat: b, tone: 'data',
        prims: [
          { type: 'arrow', points, weight: 2.2 },
          ...(item.label ? wrap(item.label, labelAnchor === 'start' ? 10 : 16).reverse().map((line, i) => ({ type: 'text' as const, x: labelAt[0], y: labelAt[1] - i * 20, text: line, size: 18, anchor: labelAnchor })) : []),
        ],
      });
    }
    if ('block' in item && usesRow) {
      const blocker = actors.get(item.block);
      const [first, second] = barrierPair(item.on);
      const a = boxes.get(first);
      const c = boxes.get(second);
      if (!blocker || !a || !c) return;
      const x = (Math.min(a.right, c.right) + Math.max(a.left, c.left)) / 2;
      const labels = wrap(blocker.label, 18);
      items[blocker.id] = { label: blocker.label, fact: blocker.fact };
      boxes.set(blocker.id, { cx: x, top: ROW_Y - 80, bottom: ROW_Y + 80, left: x - 13, right: x + 13, labelBottom: ROW_Y + 80 });
      drawn.push({
        key: `block:${key}`, item: blocker.id, beat: b, tone: blocker.kind === 'unknown' ? 'gov' : blocker.kind,
        prims: [
          { type: 'rect', x: x - 13, y: ROW_Y - 80, w: 26, h: 160, fill: 'cross-hatch', weight: 2 },
          ...labels.map((line, i) => ({ type: 'text' as const, x, y: ROW_Y - 96 - (labels.length - 1 - i) * 24, text: line, size: 22, anchor: 'middle' as const, bold: true })),
        ],
      });
    }
    if ('stamp' in item && usesRow) {
      const box = boxes.get(item.on);
      if (!box) return;
      const w = Math.min(item.stamp.length * 10.5 + 26, 240);
      const id = `stamp:${item.on}`;
      items[id] = { label: item.stamp };
      drawn.push({
        key: `stamp:${key}`, item: id, beat: b, tone: 'gov',
        prims: [
          { type: 'rect', x: box.cx - w / 2, y: box.top - 46, w, h: 30, weight: 2 },
          { type: 'text', x: box.cx, y: box.top - 25, text: item.stamp.toUpperCase(), size: 17, anchor: 'middle', bold: true },
          { type: 'line', x1: box.cx, y1: box.top - 16, x2: box.cx, y2: box.top - 4 },
        ],
      });
    }
    if ('scale' in item && !hasScale) {
      hasScale = true;
      const { total, part, unit, partLabel, of, source } = item.scale;
      const filled = part ? Math.max(1, Math.round((part / total) * 100)) : 0;
      const owner = of ? actors.get(of) : undefined;
      const prims: Prim[] = [
        { type: 'grid', x: 80, y: 400, cell: 13, filled },
        { type: 'text', x: 230, y: 420, text: fmt(total), size: 26, bold: true },
        ...wrap(unit, 22).map((line, i) => ({ type: 'text' as const, x: 230, y: 446 + i * 22, text: line, size: 19 })),
      ];
      if (part) {
        prims.push({ type: 'text', x: 230, y: 506, text: `${fmt(part)} ${partLabel || ''}`.trim(), size: 19 });
        prims.push({ type: 'text', x: 230, y: 528, text: `(${ratio(part, total)})`, size: 17 });
      }
      items.scale = { label: `${fmt(total)} ${unit}`, fact: `${fmt(total)} ${unit}${part ? `; ${fmt(part)} ${partLabel || ''}` : ''}${source ? ` (${source})` : ''}` };
      drawn.push({ key: `scale:${key}`, item: 'scale', beat: b, tone: owner?.kind === 'people' || !owner ? 'people' : owner.kind, prims });
    }
    if ('note' in item) {
      const lines = wrap(item.note, 36);
      const x = hasScale ? 560 : 310;
      const h = 26 + lines.length * 24;
      const prims: Prim[] = [
        { type: 'rect', x, y: 410, w: 380, h, weight: 1.6 },
        ...lines.map((line, i) => ({ type: 'text' as const, x: x + 190, y: 436 + i * 24, text: line, size: 19, anchor: 'middle' as const })),
      ];
      if (item.view) {
        prims.push({ type: 'rect', x, y: 418 + h, w: 150, h: 26, dashed: true });
        prims.push({ type: 'text', x: x + 75, y: 436 + h, text: 'the brief’s view', size: 15, anchor: 'middle' });
      }
      items.note = { label: item.view ? 'the brief’s view' : 'note', fact: item.view ? `The brief's interpretation, not a source: ${item.note}` : item.note };
      drawn.push({ key: `note:${key}`, item: 'note', beat: b, tone: item.view ? 'company' : 'ink', prims });
    }
    if ('panel' in item && story.scene === 'before_after') {
      const left = item.panel === 'before';
      const x = left ? 60 : 530;
      const lines = item.lines.flatMap((line) => wrap(`– ${line}`, 30));
      const id = `panel:${item.panel}`;
      items[id] = { label: item.title || (left ? 'Before' : 'After'), fact: item.lines.join('; ') };
      drawn.push({
        key: `panel:${key}`, item: id, beat: b, tone: left ? 'muted' : 'ink',
        prims: [
          { type: 'rect', x, y: 150, w: 410, h: 300, weight: left ? 1.4 : 2.2 },
          { type: 'text', x: x + 205, y: 190, text: item.title || (left ? 'Before' : 'After'), size: 24, anchor: 'middle', bold: true },
          ...lines.slice(0, 9).map((line, i) => ({ type: 'text' as const, x: x + 24, y: 232 + i * 26, text: line, size: 19 })),
          ...(left ? [] : [{ type: 'arrow' as const, points: [[474, 300], [524, 300]] as [number, number][], weight: 2 }]),
        ],
      });
    }
  }));

  if (story.scene === 'timeline') {
    const points = story.beats.flatMap((beat, b) => (beat.draw || []).filter((i): i is Extract<DrawItem, { point: unknown }> => 'point' in i).map((i) => ({ ...i.point, beat: b })));
    if (points.length) {
      drawn.push({ key: 'axis', beat: points[0].beat, tone: 'ink', prims: [{ type: 'line', x1: 80, y1: 300, x2: 920, y2: 300 }] });
      const step = 840 / points.length;
      points.slice(0, 6).forEach((point, i) => {
        const x = 80 + step * (i + 0.5);
        const id = `point:${i}`;
        items[id] = { label: point.label, fact: `${point.date ? `${point.date}: ` : ''}${point.label}${point.future ? ' (not yet happened)' : ''}` };
        drawn.push({
          key: id, item: id, beat: point.beat, tone: point.future ? 'unknown' : 'ink',
          prims: [
            { type: 'ellipse', cx: x, cy: 300, w: 22, h: 22, dashed: point.future, fill: point.future ? undefined : 'solid' },
            ...(point.date ? [{ type: 'text' as const, x, y: 270, text: point.date, size: 16, anchor: 'middle' as const }] : []),
            ...wrap(point.label, 16).map((line, j) => ({ type: 'text' as const, x, y: 340 + j * 22, text: line, size: 18, anchor: 'middle' as const })),
          ],
        });
      });
    }
  }

  // Open questions sit next to the part of the drawing they would change.
  const loose: string[] = [];
  (story.watch || []).forEach((watch, i) => {
    const box = watch.near ? boxes.get(watch.near) : undefined;
    if (!box) { loose.push(watch.label); return; }
    drawn.push({
      key: `watch:${i}`, beat: lastBeat, tone: 'unknown',
      prims: [{ type: 'text', x: box.cx, y: box.labelBottom + 30, text: ensureQuestion(watch.label), size: 17, anchor: 'middle' }],
    });
  });
  if (loose.length) {
    drawn.push({ key: 'watch:loose', beat: lastBeat, tone: 'unknown', prims: [{ type: 'text', x: 500, y: 585, text: loose.map(ensureQuestion).join('   '), size: 17, anchor: 'middle' }] });
  }

  return { story, drawn, items, bounds: { x: 0, y: 0, w: STAGE_W, h: STAGE_H } };
}

function drawActor(actor: Actor, cx: number, width: number) {
  const label = wrap(actor.label, Math.max(8, Math.floor(width / 12)));
  if (actor.kind === 'people') {
    const top = ROW_Y - 62;
    const prims: Prim[] = [
      { type: 'person', x: cx, y: top + 15 },
      ...label.map((line, i) => ({ type: 'text' as const, x: cx, y: ROW_Y + 64 + i * 22, text: line, size: 19, anchor: 'middle' as const })),
    ];
    return { prims, box: { cx, top, bottom: ROW_Y + 46, left: cx - 26, right: cx + 26, labelBottom: ROW_Y + 64 + (label.length - 1) * 22 } };
  }
  const h = actor.kind === 'thing' ? 64 : 96;
  const w = actor.kind === 'thing' ? Math.min(width, 160) : width;
  const x = cx - w / 2;
  const y = ROW_Y - h / 2;
  const size = actor.kind === 'thing' ? 18 : 23;
  const prims: Prim[] = [
    { type: 'rect', x, y, w, h, dashed: actor.kind === 'unknown', fill: actor.kind === 'thing' ? 'hachure' : undefined, weight: actor.kind === 'gov' ? 2.6 : 2 },
    ...label.map((line, i) => ({ type: 'text' as const, x: cx, y: ROW_Y + 8 - ((label.length - 1) * size * 1.15) / 2 + i * size * 1.15, text: line, size, anchor: 'middle' as const, bold: actor.kind !== 'thing' })),
  ];
  return { prims, box: { cx, top: y, bottom: y + h, left: x, right: x + w, labelBottom: y + h } };
}

type Rect = { x: number; y: number; w: number; h: number };

// The author places every shape; this only draws what it was told, wrapping labels inside
// their shapes and clipping arrows to shape edges. The same constants live in
// .github/scripts/check_canvas.py, which the routine runs to catch overlaps before publishing.
function layoutFreeform(story: Story): StoryLayout {
  const drawn: Drawn[] = [];
  const items: Record<string, ItemInfo> = {};
  const rects = new Map<string, Rect>();

  drawn.push({
    key: 'question', beat: 0, tone: 'ink',
    prims: wrap(story.question, 46).map((line, i) => ({ type: 'text' as const, x: 500, y: 52 + i * 36, text: line, size: 30, anchor: 'middle' as const, bold: true })),
  });

  const labelIn = (shape: Rect, text: string, size: number, bold: boolean): Prim[] => {
    const lines = wrap(text, Math.max(6, Math.floor((shape.w - 16) / (size * 0.5))));
    const top = shape.y + shape.h / 2 - ((lines.length - 1) * size * 1.15) / 2 + size * 0.3;
    return lines.map((line, i) => ({ type: 'text' as const, x: shape.x + shape.w / 2, y: top + i * size * 1.15, text: line, size, anchor: 'middle' as const, bold }));
  };

  story.beats.forEach((beat, b) => (beat.draw || []).forEach((item, n) => {
    const key = `${b}-${n}`;
    if ('box' in item || 'ellipse' in item) {
      const isBox = 'box' in item;
      const shape = isBox ? item.box : (item as Extract<DrawItem, { ellipse: Shape }>).ellipse;
      const id = shape.id || `shape:${key}`;
      const size = shape.size ?? 20;
      const kind = shape.kind ?? 'unknown';
      rects.set(id, shape);
      items[id] = { label: shape.label || id, fact: shape.fact ? (shape.view ? `The brief's interpretation, not a source: ${shape.fact}` : shape.fact) : undefined };
      drawn.push({
        key: `shape:${key}`, item: id, beat: b, tone: shape.view ? 'company' : kind,
        prims: [
          isBox
            ? { type: 'rect', x: shape.x, y: shape.y, w: shape.w, h: shape.h, dashed: shape.dashed || shape.view, fill: shape.fill === 'hatch' ? 'hachure' : undefined, weight: kind === 'gov' ? 2.6 : 2 }
            : { type: 'ellipse', cx: shape.x + shape.w / 2, cy: shape.y + shape.h / 2, w: shape.w, h: shape.h, dashed: shape.dashed || shape.view },
          ...(shape.label ? labelIn(shape, shape.label, size, kind !== 'thing') : []),
        ],
      });
    }
    if ('person' in item) {
      const { x, y, label, kind, fact } = item.person;
      const id = item.person.id || `person:${key}`;
      rects.set(id, { x: x - 22, y: y - 15, w: 44, h: 109 });
      items[id] = { label: label || 'person', fact };
      drawn.push({
        key: `person:${key}`, item: id, beat: b, tone: kind ?? 'people',
        prims: [
          { type: 'person', x, y },
          ...(label ? [{ type: 'text' as const, x, y: y + 116, text: label, size: 19, anchor: 'middle' as const }] : []),
        ],
      });
    }
    if ('arrow' in item) {
      const { from, to, label, dashed, weight } = item.arrow;
      const center = (ref: PointRef): [number, number] | null => {
        if (Array.isArray(ref)) return ref;
        const r = rects.get(ref);
        return r ? [r.x + r.w / 2, r.y + r.h / 2] : null;
      };
      const a = center(from);
      const c = center(to);
      if (!a || !c) return;
      const start = typeof from === 'string' ? clipToRect(rects.get(from)!, c, 8) : a;
      const end = typeof to === 'string' ? clipToRect(rects.get(to)!, a, 8) : c;
      const [labelX, labelY] = label ? arrowLabelAt(start, end, label) : [0, 0];
      drawn.push({
        key: `arrow:${key}`, beat: b, tone: 'data',
        prims: [
          { type: 'arrow', points: [start, end], dashed, weight: weight ?? 2.2 },
          ...(label ? [{ type: 'text' as const, x: labelX, y: labelY, text: label, size: 18, anchor: 'middle' as const }] : []),
        ],
      });
    }
    if ('text' in item) {
      const { x, y, text, size, anchor } = item.text;
      drawn.push({ key: `text:${key}`, beat: b, tone: 'ink', prims: [{ type: 'text', x, y, text, size: size ?? 18, anchor: anchor ?? 'middle' }] });
    }
    if ('bars' in item) {
      const { x, y, w, h, items: rows, unit, fact } = item.bars;
      const id = `bars:${key}`;
      const rowH = h / rows.length;
      const labelW = Math.min(170, w * 0.35);
      const room = w - labelW - 90;
      const most = Math.max(...rows.map((row) => row.value), 1);
      items[id] = { label: rows.map((row) => row.label).join(' vs '), fact: fact || rows.map((row) => `${row.label}: ${fmt(row.value)}${unit ? ` ${unit}` : ''}`).join('; ') };
      drawn.push({
        key: `bars:${key}`, item: id, beat: b, tone: 'data',
        prims: rows.flatMap((row, i): Prim[] => {
          const barH = Math.min(36, rowH * 0.6);
          const top = y + i * rowH + (rowH - barH) / 2;
          return [
            { type: 'text', x: x + labelW - 12, y: top + barH * 0.7, text: row.label, size: 19, anchor: 'end' },
            { type: 'rect', x: x + labelW, y: top, w: Math.max(6, (row.value / most) * room), h: barH, fill: 'hachure', weight: 1.8 },
            { type: 'text', x: x + labelW + Math.max(6, (row.value / most) * room) + 10, y: top + barH * 0.7, text: `${fmt(row.value)}${unit ? ` ${unit}` : ''}`, size: 17, anchor: 'start' },
          ];
        }),
      });
    }
  }));

  return { story, drawn, items, bounds: { x: 0, y: 0, w: STAGE_W, h: STAGE_H } };
}

// A label sits beside the middle of its arrow, on the upper side, pushed out far enough
// that the line never runs through the text. Returns the text's x and baseline y.
export function arrowLabelAt(start: [number, number], end: [number, number], label: string, size = 18): [number, number] {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const length = Math.hypot(dx, dy) || 1;
  let nx = -dy / length;
  let ny = dx / length;
  if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
  const distance = 10 + (Math.abs(nx) * label.length * size * 0.5) / 2 + (Math.abs(ny) * size) / 2;
  return [(start[0] + end[0]) / 2 + nx * distance, (start[1] + end[1]) / 2 + ny * distance + size * 0.35];
}

// Where the line from a shape's center toward `target` leaves the shape, plus a gap.
function clipToRect(r: Rect, target: [number, number], gap: number): [number, number] {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = target[0] - cx;
  const dy = target[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const t = Math.min(dx ? (r.w / 2 + gap) / Math.abs(dx) : Infinity, dy ? (r.h / 2 + gap) / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}

export function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function ratio(part: number, total: number): string {
  const r = part / total;
  const n = Math.round(1 / r);
  if (n >= 2 && Math.abs(1 / n - r) / r < 0.08) return `1 in ${n}`;
  return `${(r * 100).toFixed(r < 0.1 ? 1 : 0)}%`;
}

function ensureQuestion(text: string): string {
  return text.trim().endsWith('?') ? text.trim() : `${text.trim()}?`;
}

// Approximate footprint used for click targets and selection boxes. Text width is an
// estimate (the hand-drawn face averages about half its size per character).
export function bboxOf(prims: Prim[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const p of prims) {
    if (p.type === 'rect') { add(p.x, p.y); add(p.x + p.w, p.y + p.h); }
    if (p.type === 'ellipse') { add(p.cx - p.w / 2, p.cy - p.h / 2); add(p.cx + p.w / 2, p.cy + p.h / 2); }
    if (p.type === 'person') { add(p.x - 22, p.y - 15); add(p.x + 22, p.y + 94); }
    if (p.type === 'arrow') p.points.forEach(([x, y]) => add(x, y));
    if (p.type === 'line') { add(p.x1, p.y1); add(p.x2, p.y2); }
    if (p.type === 'grid') { add(p.x, p.y); add(p.x + p.cell * 10, p.y + p.cell * 10); }
    if (p.type === 'text') {
      const w = p.text.length * p.size * 0.5;
      const left = p.anchor === 'middle' ? p.x - w / 2 : p.anchor === 'end' ? p.x - w : p.x;
      add(left, p.y - p.size * 0.85);
      add(left + w, p.y + p.size * 0.25);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
