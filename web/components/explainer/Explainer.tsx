'use client';

import { Kalam } from 'next/font/google';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isLaptop, useNano } from '../../hooks/use-nano';
import { bboxOf, layoutEdition, layoutStory } from '../../lib/explainer/layout';
import { AskPanel } from './AskPanel';
import { Sketch } from './Sketch';
import { StoryPlayer } from './StoryPlayer';
import { Prose } from '../prose';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

import type { Region, StoryLayout } from '../../lib/explainer/layout';
import type { Chapter } from './StoryPlayer';
import type { ExplainerSpec } from '../../lib/explainer/spec';

const hand = Kalam({ weight: ['400', '700'], subsets: ['latin'], variable: '--hand', display: 'swap' });

const CAMERA_MS = 700;

type Box = { x: number; y: number; w: number; h: number };

interface Props {
  spec: ExplainerSpec;
  briefHtml: string;
}

export function Explainer({ spec, briefHtml }: Props) {
  const edition = useMemo(() => layoutEdition(spec), [spec]);
  const layouts = useMemo(() => new Map(spec.stories.map((story) => [story.id, layoutStory(story)])), [spec]);
  const regions = useMemo(() => new Map(edition.regions.map((region) => [region.storyId, region])), [edition]);

  const [activeId, setActiveId] = useState<string | null>(spec.stories[0]?.id ?? null);
  const [beat, setBeat] = useState(0);
  const [askAnchor, setAskAnchor] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [canSelect, setCanSelect] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const nano = useNano(spec);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number; additive: boolean } | null>(null);

  const active = activeId ? layouts.get(activeId) ?? null : null;
  const activeRegion = activeId ? regions.get(activeId) ?? null : null;
  const lastBeat = active ? active.story.beats.length - 1 : 0;

  const target = useMemo<Box>(() => {
    // A free-form drawing starts close on its first shapes and pulls back as it grows, so
    // the camera itself reveals the larger picture.
    if (activeRegion && active && active.story.scene === 'freeform') {
      const shown = active.drawn.filter((d) => d.beat <= beat);
      const content = shown.filter((d) => d.key !== 'question');
      const raw = union((content.length ? content : shown).map((d) => bboxOf(d.prims)));
      const minW = isNarrow ? 440 : 520;
      const fit = raw.w >= minW ? raw : { ...raw, x: raw.x - (minW - raw.w) / 2, w: minW };
      return pad({ x: activeRegion.x + fit.x * activeRegion.scale, y: activeRegion.y + fit.y * activeRegion.scale, w: fit.w * activeRegion.scale, h: fit.h * activeRegion.scale }, 28);
    }
    // Phones can't fit a whole 1000-unit frame legibly, so the camera follows what's drawn so far.
    // On the last beat the whole story shows, so the recap is never cropped.
    if (activeRegion && active && isNarrow && beat < lastBeat) {
      // Follow the newest beat, like a camera cutting to what's being explained right now.
      const fresh = active.drawn.filter((d) => d.beat === beat && d.key !== 'question');
      const raw = union((fresh.length ? fresh : active.drawn.filter((d) => d.beat <= beat)).map((d) => bboxOf(d.prims)));
      const minW = 440;
      const shown = raw.w >= minW ? raw : { ...raw, x: raw.x - (minW - raw.w) / 2, w: minW };
      return pad({ x: activeRegion.x + shown.x * activeRegion.scale, y: activeRegion.y + shown.y * activeRegion.scale, w: shown.w * activeRegion.scale, h: shown.h * activeRegion.scale }, 14);
    }
    if (activeRegion && active) {
      // Fit the camera to everything the story draws, so the drawing fills the frame
      // instead of floating in the middle of a fixed stage.
      const all = union(active.drawn.map((d) => bboxOf(d.prims)));
      const minW = 520;
      const fit = all.w >= minW ? all : { ...all, x: all.x - (minW - all.w) / 2, w: minW };
      return pad({ x: activeRegion.x + fit.x * activeRegion.scale, y: activeRegion.y + fit.y * activeRegion.scale, w: fit.w * activeRegion.scale, h: fit.h * activeRegion.scale }, 24);
    }
    return pad({ x: 0, y: 0, w: edition.width, h: edition.height }, 60);
  }, [active, activeRegion, beat, edition, isNarrow]);
  const viewBox = useCamera(target);

  useEffect(() => {
    setCanSelect(isLaptop());
    const narrow = matchMedia('(max-width: 760px)');
    const update = () => setIsNarrow(narrow.matches);
    update();
    narrow.addEventListener('change', update);
    return () => narrow.removeEventListener('change', update);
  }, []);

  const clearSelection = useCallback(() => {
    setSelected([]);
    setAskAnchor(null);
  }, []);

  const go = useCallback((storyId: string | null, nextBeat = 0) => {
    setActiveId(storyId);
    setBeat(nextBeat);
    clearSelection();
  }, [clearSelection]);

  const step = useCallback((delta: number) => {
    if (!active) return;
    const next = beat + delta;
    if (next >= 0 && next <= lastBeat) {
      setBeat(next);
      return;
    }
    // Stepping past either end moves to the neighbouring story.
    const index = spec.stories.findIndex((s) => s.id === activeId);
    const neighbour = spec.stories[index + Math.sign(delta)];
    if (!neighbour) return;
    go(neighbour.id, delta > 0 ? 0 : neighbour.beats.length - 1);
  }, [active, activeId, beat, go, lastBeat, spec.stories]);

  // The player's timeline is every beat of every story in order; each story is a chapter.
  const chapters = useMemo<Chapter[]>(() => {
    let start = 0;
    return spec.stories.map((s) => {
      const chapter = { id: s.id, title: shortTitle(s.question), start, length: s.beats.length };
      start += s.beats.length;
      return chapter;
    });
  }, [spec]);
  const total = chapters.reduce((sum, c) => sum + c.length, 0);
  const chapter = chapters.find((c) => c.id === activeId);
  const position = chapter ? chapter.start + beat : 0;

  const seek = useCallback((index: number) => {
    const target = chapters.find((c) => index >= c.start && index < c.start + c.length);
    if (target) go(target.id, index - target.start);
  }, [chapters, go]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    // Playing from the overview, or after the last beat, starts at the beginning.
    if (!chapter || position === total - 1) seek(0);
    setIsPlaying(true);
  }, [chapter, isPlaying, position, seek, total]);

  // Auto-advance at reading speed: about a third of a second per word, at least 2.5 s.
  useEffect(() => {
    if (!isPlaying || !active) return;
    const words = active.story.beats[beat].say.split(/\s+/).length;
    const timer = window.setTimeout(() => {
      if (position === total - 1) setIsPlaying(false);
      else step(1);
    }, Math.max(2500, words * 330) / speed);
    return () => window.clearTimeout(timer);
  }, [isPlaying, active, beat, position, total, speed, step]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
      if (event.key === 'Escape') clearSelection();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, clearSelection]);

  const canAsk = canSelect && nano.status !== 'unsupported' && nano.status !== 'checking';

  const toLocal = useCallback((clientX: number, clientY: number, region: Region) => {
    const svg = svgRef.current!;
    const point = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: (point.x - region.x) / region.scale, y: (point.y - region.y) / region.scale };
  }, []);

  const hitItems = useCallback((layout: StoryLayout, box: Box) => {
    const visible = layout.drawn.filter((d) => d.item && d.beat <= beat);
    return [...new Set(visible.filter((d) => intersects(bboxOf(d.prims), box)).map((d) => d.item!))];
  }, [beat]);

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!active || !activeRegion || !canAsk || event.button !== 0) return;
    const p = toLocal(event.clientX, event.clientY, activeRegion);
    dragRef.current = { ...p, additive: event.shiftKey };
    (event.target as Element).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const start = dragRef.current;
    if (!start || !activeRegion) return;
    const p = toLocal(event.clientX, event.clientY, activeRegion);
    if (Math.abs(p.x - start.x) + Math.abs(p.y - start.y) < 8) return;
    setMarquee({ x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) });
  };

  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    const start = dragRef.current;
    dragRef.current = null;
    if (!start || !active || !activeRegion) return;
    const p = toLocal(event.clientX, event.clientY, activeRegion);
    const box = marquee ?? { x: p.x - 4, y: p.y - 4, w: 8, h: 8 };
    setMarquee(null);
    let hits = hitItems(active, box);
    // A click picks the topmost thing under the pointer; a drag takes everything inside.
    if (!marquee) hits = hits.slice(-1);
    let next = hits;
    if (start.additive) {
      const merged = new Set(selected);
      hits.forEach((id) => (merged.has(id) && !marquee ? merged.delete(id) : merged.add(id)));
      next = [...merged];
    }
    setSelected(next);
    if (next.length) setIsPlaying(false);
    // The chat opens only once something is selected, next to where the selection ended.
    setAskAnchor(next.length ? (askAnchor ?? { x: event.clientX, y: event.clientY }) : null);
  };

  const selection = active && selected.length
    ? { storyId: active.story.id, items: selected.map((id) => active.items[id]).filter(Boolean) }
    : null;

  const story = active?.story;
  return (
    <div className={hand.variable}>
      <div className="mb-3 flex items-center gap-3 font-sans">
        <Tabs value={activeId ?? 'overview'} onValueChange={(value) => go(value === 'overview' ? null : value)} className="min-w-0 flex-1">
          <TabsList variant="line" aria-label="Stories in this brief" className="w-full justify-start overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [scrollbar-width:none]">
            <TabsTrigger value="overview" className="flex-none">Overview</TabsTrigger>
            {spec.stories.map((s, i) => (
              <TabsTrigger key={s.id} value={s.id} className="flex-none">
                <span className="tabular-nums">{i + 1}</span> {shortTitle(s.question)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <a className="text-sm whitespace-nowrap text-muted-foreground underline underline-offset-4 hover:text-foreground" href="#full-brief">Full brief ↓</a>
      </div>

      <StoryPlayer
        header={
          story ? (
            <>
              <span>
                Story {spec.stories.findIndex((s) => s.id === story.id) + 1} of {spec.stories.length}
                {story.confidence ? ` · ${story.confidence}` : ''}
                {canAsk ? ' · select part of the drawing to ask about it' : ''}
              </span>
              <span className="flex flex-wrap gap-x-3">
                {story.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="text-muted-foreground underline-offset-2 hover:text-foreground">{source.label}</a>
                ))}
              </span>
            </>
          ) : (
            <span>Today&rsquo;s {spec.stories.length} key {spec.stories.length === 1 ? 'story' : 'stories'} · press play or pick one</span>
          )
        }
        overlay={canAsk && selection && askAnchor ? (
          <AskPanel nano={nano} selection={selection} anchor={askAnchor} onClose={clearSelection} />
        ) : null}
        caption={story ? story.beats[beat].say : spec.tldr}
        hideCaption={story?.scene === 'text'}
        position={position}
        total={total}
        chapters={chapters}
        label={story ? `${spec.stories.findIndex((s) => s.id === story.id) + 1} · ${beat + 1}/${story.beats.length}` : 'All'}
        isPlaying={isPlaying}
        speed={speed}
        onSeek={seek}
        onStep={step}
        onTogglePlay={togglePlay}
        onSpeedChange={setSpeed}
        onOverview={() => go(null)}
      >
        {story?.scene === 'text' ? (
          <div className="grid aspect-[25/16] place-items-center px-8 py-6 max-sm:aspect-square group-data-fullscreen/player:aspect-auto group-data-fullscreen/player:h-full">
            <p className="max-w-[34ch] text-center font-serif text-2xl leading-snug text-balance sm:text-3xl">{story.beats[beat].say}</p>
          </div>
        ) : (
        <svg
          ref={svgRef}
          className={`block aspect-[25/16] w-full touch-pan-y select-none max-sm:aspect-square group-data-fullscreen/player:aspect-auto group-data-fullscreen/player:h-full [&_text]:fill-current [&_text]:font-hand [&_text]:stroke-background [&_text]:stroke-[9px] [&_text]:[paint-order:stroke] [&_text]:[stroke-linejoin:round] ${canAsk && active ? 'cursor-crosshair' : ''}`}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          role="img"
          aria-label={story ? story.question : `All stories: ${spec.tldr}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          {edition.regions.map((region) => {
            const layout = layouts.get(region.storyId)!;
            const isActive = region.storyId === activeId;
            return (
              <g
                key={region.storyId}
                transform={`translate(${region.x} ${region.y}) scale(${region.scale})`}
                className={`story-region ${activeId && !isActive ? 'is-away' : ''}`}
                onClick={!isActive ? () => go(region.storyId) : undefined}
              >
                {!isActive && <rect className="region-hit" x={0} y={0} width={1000} height={600} />}
                <StoryDrawing layout={layout} beat={isActive ? beat : Infinity} lastBeat={layout.story.beats.length - 1} selected={isActive ? selected : []} />
                {isActive && marquee && <rect className="marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} />}
              </g>
            );
          })}
        </svg>
        )}
      </StoryPlayer>

      <section id="full-brief" aria-label="Full brief" className="scroll-mt-4 pt-10">
        <h2 className="mb-4 font-sans text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">The full brief</h2>
        <Prose html={briefHtml} />
      </section>
    </div>
  );
}

function StoryDrawing({ layout, beat, lastBeat, selected }: { layout: StoryLayout; beat: number; lastBeat: number; selected: string[] }) {
  const isRecap = beat >= lastBeat;
  return (
    <>
      {layout.drawn.filter((d) => d.beat <= beat).map((d) => {
        const isPast = !isRecap && d.beat < beat && d.key !== 'question';
        const isNew = Number.isFinite(beat) && d.beat === beat;
        return (
          <g key={d.key} className={`beat tone-${d.tone} ${isPast ? 'is-past' : ''} ${isNew ? 'is-new' : ''}`}>
            <Sketch prims={d.prims} seedKey={`${layout.story.id}:${d.key}`} />
          </g>
        );
      })}
      {selected.map((id) => {
        const parts = layout.drawn.filter((d) => d.item === id && d.beat <= beat);
        if (!parts.length) return null;
        const b = union(parts.map((d) => bboxOf(d.prims)));
        return <rect key={`sel:${id}`} className="sel-box" x={b.x - 8} y={b.y - 8} width={b.w + 16} height={b.h + 16} rx={6} />;
      })}
    </>
  );
}

// Eases the viewBox toward its target so moving between stories reads as one camera.
function useCamera(target: Box): Box {
  const [box, setBox] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = target;
      setBox(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / CAMERA_MS);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const next = { x: lerp(from.x, target.x, e), y: lerp(from.y, target.y, e), w: lerp(from.w, target.w, e), h: lerp(from.h, target.h, e) };
      current.current = next;
      setBox(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return box;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function pad(b: Box, n: number): Box {
  return { x: b.x - n, y: b.y - n, w: b.w + 2 * n, h: b.h + 2 * n };
}

function intersects(a: Box, b: Box) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function union(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

function shortTitle(question: string) {
  return question.length > 42 ? `${question.slice(0, 40).replace(/\s+\S*$/, '')}…` : question;
}
