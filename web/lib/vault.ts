import fs from 'fs';
import path from 'path';
import { cache } from 'react';
import MarkdownIt from 'markdown-it';
import multimdTable from 'markdown-it-multimd-table';
import markdownItAttrs from 'markdown-it-attrs';

import { normalizeSpec } from './explainer/spec';

import type { ExplainerSpec } from './explainer/spec';

export type CollectionName = 'briefs' | 'people' | 'companies' | 'topics';

export interface NoteData {
  [key: string]: string | string[] | undefined;
}

export interface Note {
  collection: CollectionName;
  slug: string;
  data: NoteData;
  rawBody: string;
  html: string;
}

const COLLECTIONS: CollectionName[] = ['briefs', 'people', 'companies', 'topics'];

// Frontmatter here isn't always valid YAML (e.g. unquoted @handles), so this uses
// a lightweight regex parser rather than a strict YAML library.
function parseFrontmatter(raw: string): { data: NoteData; body: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\s*([\s\S]*)$/);
  if (!m) return { data: {}, body: raw };
  const data: NoteData = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!mm) continue;
    const k = mm[1];
    const v = mm[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      data[k] = v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    } else {
      data[k] = v.replace(/^["']|["']$/g, '');
    }
  }
  return { data, body: m[2] };
}

function resolveVaultRoot(): string {
  const candidates = [path.resolve(process.cwd(), '..'), process.cwd()];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'briefs')) && fs.existsSync(path.join(c, 'people'))) return c;
  }
  return candidates[0];
}

const VAULT_ROOT = resolveVaultRoot();

const md = new MarkdownIt({ html: false, linkify: true, typographer: true, breaks: true })
  .use(multimdTable, { multiline: false, rowspan: false, headerless: false, multibody: true })
  .use(markdownItAttrs);

function wikilinksToHref(body: string, slugIndex: Record<string, CollectionName>, names: Record<string, string>): string {
  return body.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, slug, label) => {
    const s = slug.trim();
    const target = slugIndex[s];
    const text = (label || names[s] || s).trim();
    if (!target) return text;
    return `[${text}](/${target}/${s})`;
  });
}

function readCollection(name: CollectionName): Note[] {
  const dir = path.join(VAULT_ROOT, name);
  let files: string[] = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')); } catch { return []; }
  return files.map((f) => {
    const slug = f.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(dir, f), 'utf8');
    const { data, body } = parseFrontmatter(raw);
    return { collection: name, slug, data, rawBody: body, html: '' };
  });
}

// Reads and renders the whole vault. Building a page needs only one note, but wikilinks
// need every slug, so this is expensive: calling it per page made a build re-render all
// ~400 notes for each of ~400 pages.
function buildAll() {
  const byCollection = {} as Record<CollectionName, Note[]>;
  for (const name of COLLECTIONS) byCollection[name] = readCollection(name);

  const slugIndex: Record<string, CollectionName> = {};
  for (const name of COLLECTIONS) {
    for (const note of byCollection[name]) {
      if (!slugIndex[note.slug]) slugIndex[note.slug] = name;
    }
  }

  // A bare [[slug]] reads as the entity's name ("Dario Amodei"), not the slug.
  const names: Record<string, string> = {};
  for (const name of ['people', 'companies', 'topics'] as const) {
    for (const note of byCollection[name]) {
      const title = note.data[name === 'topics' ? 'title' : 'name'];
      if (typeof title === 'string' && title) names[note.slug] = title;
    }
  }

  for (const name of COLLECTIONS) {
    for (const note of byCollection[name]) {
      const body = name === 'briefs'
        ? note.rawBody.replace(/^(\s*)(What happened|Why it matters|Confidence|Sources):/gm, '$1**$2:**')
        : note.rawBody;
      const withLinks = wikilinksToHref(body, slugIndex, names);
      note.html = md.render(withLinks);
    }
  }

  // Newest first. Alphabetically "morning" sorts after "evening", so rank the session explicitly.
  const sessionRank = (slug: string) => (slug.endsWith('-evening') ? 1 : 0);
  byCollection.briefs.sort((a, b) => (b.data.date as string || '').localeCompare(a.data.date as string || '') || sessionRank(b.slug) - sessionRank(a.slug) || b.slug.localeCompare(a.slug));
  byCollection.people.sort((a, b) => ((a.data.name as string) || a.slug).localeCompare((b.data.name as string) || b.slug));
  byCollection.companies.sort((a, b) => ((a.data.name as string) || a.slug).localeCompare((b.data.name as string) || b.slug));
  byCollection.topics.sort((a, b) => ((a.data.title as string) || a.slug).localeCompare((b.data.title as string) || b.slug));

  let watchlistHtml = '';
  try {
    const raw = fs.readFileSync(path.join(VAULT_ROOT, 'WATCHLIST.md'), 'utf8');
    watchlistHtml = md.render(wikilinksToHref(raw, slugIndex, names));
  } catch { /* optional */ }

  return { byCollection, slugIndex, watchlistHtml };
}

const buildAllPerRender = cache(buildAll);
let frozenVault: ReturnType<typeof buildAll> | null = null;

// A deployment's files never change after it is built (new content means a new
// deployment), so production loads the vault once per process. In development it is
// re-read on each render, with React's cache() sharing one read within that render, so
// edits to the markdown show up on refresh.
function loadAll() {
  if (process.env.NODE_ENV !== 'production') return buildAllPerRender();
  return (frozenVault ??= buildAll());
}

export function getLatestBrief(): Note | null {
  return loadAll().byCollection.briefs[0] || null;
}

export function getRecentBriefs(n = 8): Note[] {
  return loadAll().byCollection.briefs.slice(0, n);
}

export function getAllBriefSlugs(): string[] {
  return loadAll().byCollection.briefs.map((b) => b.slug);
}

export function getBrief(slug: string): Note | null {
  return loadAll().byCollection.briefs.find((b) => b.slug === slug) || null;
}

export function getCollectionList(name: CollectionName): Note[] {
  return loadAll().byCollection[name] || [];
}

export function getCollectionItem(name: CollectionName, slug: string): Note | null {
  return (loadAll().byCollection[name] || []).find((n) => n.slug === slug) || null;
}

export function getCollectionSlugs(name: CollectionName): string[] {
  return (loadAll().byCollection[name] || []).map((n) => n.slug);
}

export function getMentionCounts(field: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const b of loadAll().byCollection.briefs) {
    for (const s of (b.data[field] as string[] | undefined) || []) counts[s] = (counts[s] || 0) + 1;
  }
  return counts;
}

export function getWatchlistHtml(): string {
  return loadAll().watchlistHtml;
}

export function getBriefNeighbors(slug: string): { older: Note | null; newer: Note | null } {
  const briefs = loadAll().byCollection.briefs;
  const i = briefs.findIndex((b) => b.slug === slug);
  if (i < 0) return { older: null, newer: null };
  return { older: briefs[i + 1] || null, newer: briefs[i - 1] || null };
}

export function getAllNotes(): Note[] {
  const all = loadAll().byCollection;
  return [...all.briefs, ...all.people, ...all.companies, ...all.topics];
}

// Briefs written before the drawn format have no spec (or an old v1 spec); callers
// fall back to the text brief.
export function getBriefExplainer(slug: string): ExplainerSpec | null {
  try {
    return normalizeSpec(JSON.parse(fs.readFileSync(path.join(VAULT_ROOT, 'briefs', `${slug}.canvas.json`), 'utf8')));
  } catch {
    return null;
  }
}

export interface LinkPreview {
  kind: 'Person' | 'Company' | 'Topic';
  title: string;
  subtitle?: string;
  excerpt: string;
  latest?: string;
}

const PREVIEW_KIND = { people: 'Person', companies: 'Company', topics: 'Topic' } as const;
const PREVIEW_TITLE = { people: 'name', companies: 'name', topics: 'title' } as const;

function plain(markdown: string): string {
  return markdown
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, slug, label) => label || slug)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

function toPreview(note: Note): LinkPreview | null {
  const name = note.collection as keyof typeof PREVIEW_KIND;
  if (!(name in PREVIEW_KIND)) return null;
  const paragraphs = note.rawBody.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  // The first prose paragraph, skipping headings, bullet lists and the bare @handle link.
  const intro = paragraphs.find((block) => !/^(#|[-*]\s|\[@)/.test(block)) || '';
  const recent = note.rawBody.match(/^##\s+Recent\s*\n+[-*]\s+(.+)$/m);
  const subtitle = [note.data.handle, note.data.ticker, note.data.layer].filter(Boolean).join(' · ');
  return {
    kind: PREVIEW_KIND[name],
    title: (note.data[PREVIEW_TITLE[name as keyof typeof PREVIEW_TITLE]] as string) || note.slug,
    subtitle: subtitle || undefined,
    excerpt: clip(plain(intro), 220),
    latest: recent ? clip(plain(recent[1]).replace(/^(\d{4}-\d{2}-\d{2})\s*/, '$1 · '), 170) : undefined,
  };
}

// Hover-card content for the in-vault links on a page, keyed by href.
export function getLinkPreviews(hrefs: Iterable<string>): Record<string, LinkPreview> {
  const out: Record<string, LinkPreview> = {};
  for (const href of hrefs) {
    const [, collection, slug] = href.split('/');
    if (!['people', 'companies', 'topics'].includes(collection)) continue;
    const note = getCollectionItem(collection as CollectionName, slug);
    const preview = note && toPreview(note);
    if (preview) out[href] = preview;
  }
  return out;
}

export function getInternalHrefs(html: string): string[] {
  return [...new Set([...html.matchAll(/href="(\/(?:people|companies|topics)\/[^"#?]+)"/g)].map((m) => m[1]))];
}

export function getBriefsMentioning(collection: 'people' | 'companies' | 'topics', slug: string, limit = 8): Note[] {
  return loadAll().byCollection.briefs
    .filter((brief) => ((brief.data[collection] as string[] | undefined) || []).includes(slug))
    .slice(0, limit);
}

export { COLLECTIONS };
