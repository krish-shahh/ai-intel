// The drawn-explainer spec the brief routine writes next to each brief
// (briefs/<date>-<session>.canvas.json, version 2). Claude chooses actors, beats and
// words; the reader owns every coordinate, so drawings stay clean and consistent.

export type ActorKind = 'people' | 'company' | 'gov' | 'thing' | 'unknown';
// `freeform`: the author composes the drawing itself from shapes at explicit coordinates.
// `text`: no drawing fits the story, so it plays as large captions only.
export type SceneType = 'flow' | 'standoff' | 'chain' | 'before_after' | 'timeline' | 'freeform' | 'text';

// Free-form shapes live on a 1000 x 600 stage. The title takes the top band.
export const STAGE = { w: 1000, h: 600, top: 120 } as const;

export interface Shape {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  kind?: ActorKind;
  fill?: 'hatch';
  dashed?: boolean;
  // The brief's own interpretation rather than a reported fact.
  view?: boolean;
  fact?: string;
  size?: number;
}

export type PointRef = string | [number, number];

export interface Source {
  label: string;
  url: string;
}

export interface Actor {
  id: string;
  kind: ActorKind;
  label: string;
  fact?: string;
  entity?: string;
}

export type DrawItem =
  | { actor: string }
  | { flow: [string, string]; label?: string; fact?: string }
  | { block: string; on: [string, string] }
  | { stamp: string; on: string }
  | { scale: { total: number; part?: number; unit: string; partLabel?: string; of?: string; source?: string } }
  | { note: string; view?: boolean }
  | { panel: 'before' | 'after'; title?: string; lines: string[] }
  | { point: { label: string; date?: string; future?: boolean } }
  | { box: Shape }
  | { ellipse: Shape }
  | { person: { id?: string; x: number; y: number; label?: string; kind?: ActorKind; fact?: string } }
  | { arrow: { from: PointRef; to: PointRef; label?: string; dashed?: boolean; weight?: number } }
  | { text: { x: number; y: number; text: string; size?: number; anchor?: 'start' | 'middle' | 'end' } }
  | { bars: { x: number; y: number; w: number; h: number; items: { label: string; value: number }[]; unit?: string; fact?: string } };

export interface Beat {
  say: string;
  draw?: DrawItem[];
}

export interface Watch {
  label: string;
  near?: string;
}

export interface Story {
  id: string;
  // Older specs marked minor stories as 'sketch'; those are no longer drawn.
  tier?: 'lead' | 'sketch';
  question: string;
  scene: SceneType;
  confidence?: string;
  sources: Source[];
  actors?: Actor[];
  beats: Beat[];
  watch?: Watch[];
}

export interface ExplainerSpec {
  version: 2;
  date: string;
  session: string;
  tldr: string;
  stories: Story[];
}

const MAX_STORIES = 3;
const SCENES: SceneType[] = ['flow', 'standoff', 'chain', 'before_after', 'timeline', 'freeform', 'text'];
const KINDS: ActorKind[] = ['people', 'company', 'gov', 'thing', 'unknown'];

// Drop anything malformed rather than failing the page: a bad story disappears, the
// rest of the brief still draws, and the text brief is always one click away.
export function normalizeSpec(raw: unknown): ExplainerSpec | null {
  const spec = raw as Partial<ExplainerSpec> | null;
  if (!spec || spec.version !== 2 || !Array.isArray(spec.stories)) return null;
  // Only the day's key stories are drawn; everything else stays in the text brief below.
  const stories = spec.stories.filter(isUsableStory).filter((story) => story.tier !== 'sketch').slice(0, MAX_STORIES).map((story) => ({
    ...story,
    actors: (story.actors || []).filter((actor) => actor && typeof actor.id === 'string' && KINDS.includes(actor.kind)),
    beats: story.beats.slice(0, 7).map((beat) => ({
      ...beat,
      draw: story.scene === 'text' ? undefined : story.scene === 'freeform' ? sanitizeShapes(beat.draw) : beat.draw,
    })),
    watch: Array.isArray(story.watch) ? story.watch.slice(0, 4) : [],
  }));
  if (!stories.length) return null;
  return {
    version: 2,
    date: String(spec.date || ''),
    session: String(spec.session || ''),
    tldr: String(spec.tldr || ''),
    stories,
  };
}

function isUsableStory(story: Story): boolean {
  return Boolean(
    story
    && typeof story.id === 'string'
    && typeof story.question === 'string'
    && SCENES.includes(story.scene)
        && Array.isArray(story.beats) && story.beats.length > 0
    && story.beats.every((beat) => typeof beat?.say === 'string')
    && Array.isArray(story.sources) && story.sources.some((source) => /^https?:\/\//.test(source?.url || '')),
  );
}

const num = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : null;
const str = (value: unknown, max: number): string | undefined => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined);
const kindOf = (value: unknown): ActorKind | undefined => (KINDS.includes(value as ActorKind) ? (value as ActorKind) : undefined);

function sanitizePoint(value: unknown): PointRef | null {
  if (typeof value === 'string' && value) return value.slice(0, 40);
  if (Array.isArray(value) && value.length === 2) {
    const x = num(value[0], 0, STAGE.w);
    const y = num(value[1], 0, STAGE.h);
    return x === null || y === null ? null : [x, y];
  }
  return null;
}

function sanitizeShape(raw: Record<string, unknown>): Shape | null {
  const x = num(raw.x, 0, STAGE.w);
  const y = num(raw.y, 0, STAGE.h);
  const w = num(raw.w, 20, STAGE.w);
  const h = num(raw.h, 20, STAGE.h);
  if (x === null || y === null || w === null || h === null) return null;
  return {
    id: str(raw.id, 40), x, y, w, h,
    label: str(raw.label, 80), kind: kindOf(raw.kind), fill: raw.fill === 'hatch' ? 'hatch' : undefined,
    dashed: raw.dashed === true, view: raw.view === true, fact: str(raw.fact, 240), size: num(raw.size, 12, 40) ?? undefined,
  };
}

// Free-form items come from a model, so every number is clamped and every unknown
// field dropped; a malformed item disappears instead of breaking the page.
function sanitizeShapes(draw: DrawItem[] | undefined): DrawItem[] | undefined {
  if (!Array.isArray(draw)) return undefined;
  const out: DrawItem[] = [];
  for (const item of draw as unknown as Record<string, Record<string, unknown>>[]) {
    if (!item || typeof item !== 'object') continue;
    if (item.box || item.ellipse) {
      const shape = sanitizeShape((item.box || item.ellipse) as Record<string, unknown>);
      if (shape) out.push((item.box ? { box: shape } : { ellipse: shape }) as DrawItem);
    } else if (item.person) {
      const x = num(item.person.x, 0, STAGE.w);
      const y = num(item.person.y, 0, STAGE.h);
      if (x !== null && y !== null) out.push({ person: { id: str(item.person.id, 40), x, y, label: str(item.person.label, 80), kind: kindOf(item.person.kind), fact: str(item.person.fact, 240) } });
    } else if (item.arrow) {
      const from = sanitizePoint(item.arrow.from);
      const to = sanitizePoint(item.arrow.to);
      if (from && to) out.push({ arrow: { from, to, label: str(item.arrow.label, 60), dashed: item.arrow.dashed === true, weight: num(item.arrow.weight, 1, 5) ?? undefined } });
    } else if (item.text) {
      const x = num(item.text.x, 0, STAGE.w);
      const y = num(item.text.y, 0, STAGE.h);
      const text = str(item.text.text, 100);
      const anchor = ['start', 'middle', 'end'].includes(item.text.anchor as string) ? (item.text.anchor as 'start' | 'middle' | 'end') : undefined;
      if (x !== null && y !== null && text) out.push({ text: { x, y, text, size: num(item.text.size, 12, 40) ?? undefined, anchor } });
    } else if (item.bars) {
      const x = num(item.bars.x, 0, STAGE.w);
      const y = num(item.bars.y, 0, STAGE.h);
      const w = num(item.bars.w, 100, STAGE.w);
      const h = num(item.bars.h, 40, STAGE.h);
      const rows = (Array.isArray(item.bars.items) ? (item.bars.items as { label?: unknown; value?: unknown }[]) : [])
        .flatMap((row) => (typeof row?.label === 'string' && typeof row.value === 'number' && Number.isFinite(row.value) && row.value >= 0 ? [{ label: row.label.slice(0, 40), value: row.value }] : []))
        .slice(0, 6);
      if (x !== null && y !== null && w !== null && h !== null && rows.length) out.push({ bars: { x, y, w, h, items: rows, unit: str(item.bars.unit, 20), fact: str(item.bars.fact, 240) } });
    }
  }
  return out;
}
