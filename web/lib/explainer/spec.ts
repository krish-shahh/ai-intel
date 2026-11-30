// The drawn-explainer spec the brief routine writes next to each brief
// (briefs/<date>-<session>.canvas.json, version 2). Claude chooses actors, beats and
// words; the reader owns every coordinate, so drawings stay clean and consistent.

export type ActorKind = 'people' | 'company' | 'gov' | 'thing' | 'unknown';
export type SceneType = 'flow' | 'standoff' | 'chain' | 'before_after' | 'timeline';
export type Tier = 'lead' | 'sketch';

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
  | { point: { label: string; date?: string; future?: boolean } };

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
  tier: Tier;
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

const SCENES: SceneType[] = ['flow', 'standoff', 'chain', 'before_after', 'timeline'];
const KINDS: ActorKind[] = ['people', 'company', 'gov', 'thing', 'unknown'];
const PRONUNCIATION = /\[([^\]]+)\]\(\/[^/]+\/\)/g;

// Narration may carry pronunciation marks like [lives](/lˈɪvz/); readers see the word only.
export function displayText(say: string): string {
  return say.replace(PRONUNCIATION, '$1');
}

// Drop anything malformed rather than failing the page: a bad story disappears, the
// rest of the brief still draws, and the text brief is always one click away.
export function normalizeSpec(raw: unknown): ExplainerSpec | null {
  const spec = raw as Partial<ExplainerSpec> | null;
  if (!spec || spec.version !== 2 || !Array.isArray(spec.stories)) return null;
  const stories = spec.stories.filter(isUsableStory).map((story) => ({
    ...story,
    actors: (story.actors || []).filter((actor) => actor && typeof actor.id === 'string' && KINDS.includes(actor.kind)),
    beats: story.tier === 'sketch' ? story.beats.slice(0, 1) : story.beats.slice(0, 7),
    watch: Array.isArray(story.watch) ? story.watch.slice(0, 4) : [],
  }));
  if (!stories.length) return null;
  return {
    version: 2,
    date: String(spec.date || ''),
    session: String(spec.session || ''),
    tldr: String(spec.tldr || ''),
    stories: [...stories.filter((s) => s.tier === 'lead'), ...stories.filter((s) => s.tier !== 'lead')],
  };
}

function isUsableStory(story: Story): boolean {
  return Boolean(
    story
    && typeof story.id === 'string'
    && typeof story.question === 'string'
    && SCENES.includes(story.scene)
    && (story.tier === 'lead' || story.tier === 'sketch')
    && Array.isArray(story.beats) && story.beats.length > 0
    && story.beats.every((beat) => typeof beat?.say === 'string')
    && Array.isArray(story.sources) && story.sources.some((source) => /^https?:\/\//.test(source?.url || '')),
  );
}
