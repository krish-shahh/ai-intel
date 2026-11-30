'use client';

import { Kalam } from 'next/font/google';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isLaptop, useNano } from '../../hooks/use-nano';
import { bboxOf, layoutEdition, layoutStory } from '../../lib/explainer/layout';
import { displayText } from '../../lib/explainer/spec';
import { AskPanel } from './AskPanel';
import { Sketch } from './Sketch';

import type { Region, StoryLayout } from '../../lib/explainer/layout';
import type { ExplainerSpec } from '../../lib/explainer/spec';

const hand = Kalam({ weight: ['400', '700'], subsets: ['latin'], variable: '--hand', display: 'swap' });

const CAMERA_MS = 700;
const AUTO_GAP_MS = 650;

type Box = { x: number; y: number; w: number; h: number };

interface Props {
  spec: ExplainerSpec;
  narration: Record<string, (string | null)[]>;
  briefHtml: string;
}

export function Explainer({ spec, narration, briefHtml }: Props) {
  const edition = useMemo(() => layoutEdition(spec), [spec]);
  const layouts = useMemo(() => new Map(spec.stories.map((story) => [story.id, layoutStory(story)])), [spec]);
  const regions = useMemo(() => new Map(edition.regions.map((region) => [region.storyId, region])), [edition]);

  const [activeId, setActiveId] = useState<string | null>(spec.stories[0]?.id ?? null);
  const [beat, setBeat] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAuto, setIsAuto] = useState(true);
  const [isTextView, setIsTextView] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [canSelect, setCanSelect] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);

  const nano = useNano(spec);
  const svgRef = useRef<SVGSVGElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number>(0);
  const dragRef = useRef<{ x: number; y: number; additive: boolean } | null>(null);

  const active = activeId ? layouts.get(activeId) ?? null : null;
  const activeRegion = activeId ? regions.get(activeId) ?? null : null;
  const lastBeat = active ? active.story.beats.length - 1 : 0;

  const target = useMemo<Box>(() => {
    // Phones can't fit a whole 1000-unit frame legibly, so the camera follows what's drawn so far.
    if (activeRegion && active && isNarrow) {
      // Follow the newest beat, like a camera cutting to what's being explained right now.
      const fresh = active.drawn.filter((d) => d.beat === beat && d.key !== 'question');
      const raw = union((fresh.length ? fresh : active.drawn.filter((d) => d.beat <= beat)).map((d) => bboxOf(d.prims)));
      const minW = 440;
      const shown = raw.w >= minW ? raw : { ...raw, x: raw.x - (minW - raw.w) / 2, w: minW };
      return pad({ x: activeRegion.x + shown.x * activeRegion.scale, y: activeRegion.y + shown.y * activeRegion.scale, w: shown.w * activeRegion.scale, h: shown.h * activeRegion.scale }, 14);
    }
    if (activeRegion) return pad(activeRegion, 16);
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

  const stopAudio = useCallback(() => {
    window.clearTimeout(timerRef.current);
    audioRef.current?.pause();
  }, []);

  const go = useCallback((storyId: string | null, nextBeat = 0) => {
    stopAudio();
    setActiveId(storyId);
    setBeat(nextBeat);
    setSelected([]);
  }, [stopAudio]);

  const step = useCallback((delta: number) => {
    if (!active) return;
    const next = beat + delta;
    if (next >= 0 && next <= lastBeat) {
      stopAudio();
      setBeat(next);
      return;
    }
    // Stepping past either end moves to the neighbouring story.
    const index = spec.stories.findIndex((s) => s.id === activeId);
    const neighbour = spec.stories[index + Math.sign(delta)];
    if (!neighbour) {
      setIsPlaying(false);
      return;
    }
    go(neighbour.id, delta > 0 ? 0 : neighbour.beats.length - 1);
  }, [active, activeId, beat, go, lastBeat, spec.stories, stopAudio]);

  // Narration: play this beat's clip; in auto mode, move on when it ends. Beats without a
  // clip (audio still rendering, or failed) wait for roughly the time it takes to read them.
  useEffect(() => {
    if (!isPlaying || !active) return;
    const say = displayText(active.story.beats[beat].say);
    const url = narration[active.story.id]?.[beat];
    const isEndOfBrief = beat === lastBeat && active.story.id === spec.stories[spec.stories.length - 1].id;
    const advance = () => {
      if (!isAuto) { setIsPlaying(false); return; }
      if (isEndOfBrief) { setIsPlaying(false); return; }
      timerRef.current = window.setTimeout(() => step(1), AUTO_GAP_MS);
    };
    if (url) {
      const audio = (audioRef.current ??= new Audio());
      audio.src = url;
      audio.onended = advance;
      audio.play().catch(() => setIsPlaying(false));
    } else {
      timerRef.current = window.setTimeout(advance, Math.max(2500, say.split(/\s+/).length * 330));
    }
    return stopAudio;
  }, [isPlaying, active, beat, lastBeat, isAuto, narration, spec.stories, step, stopAudio]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
      if (event.key === 'Escape') setSelected([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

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
    if (!active || !activeRegion || !canSelect || event.button !== 0) return;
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
    setSelected((current) => {
      if (!start.additive) return hits;
      const next = new Set(current);
      hits.forEach((id) => (next.has(id) && !marquee ? next.delete(id) : next.add(id)));
      return [...next];
    });
  };

  const selection = active && selected.length
    ? { storyId: active.story.id, items: selected.map((id) => active.items[id]).filter(Boolean) }
    : null;

  if (isTextView) {
    return (
      <div className={`explainer-text ${hand.variable}`}>
        <button type="button" className="text-control" onClick={() => setIsTextView(false)}>← Back to the drawings</button>
        <div className="prose" dangerouslySetInnerHTML={{ __html: briefHtml }} />
      </div>
    );
  }

  const story = active?.story;
  const showAsk = canSelect && nano.status !== 'unsupported' && nano.status !== 'checking';

  return (
    <div className={`explainer ${hand.variable} ${showAsk ? 'has-ask' : ''}`}>
      <nav className="explainer-stories" aria-label="Stories in this brief">
        <button type="button" className={activeId === null ? 'is-active' : ''} onClick={() => go(null)}>Overview</button>
        {spec.stories.map((s, i) => (
          <button type="button" key={s.id} className={`${s.id === activeId ? 'is-active' : ''} tier-${s.tier}`} onClick={() => go(s.id)}>
            <span className="num">{i + 1}</span> {shortTitle(s.question)}
          </button>
        ))}
        <button type="button" className="text-control" onClick={() => { stopAudio(); setIsPlaying(false); setIsTextView(true); }}>Read as text</button>
      </nav>

      <div className="explainer-stage">
        <div className="stage-meta">
          {story ? (
            <>
              <span>{story.tier === 'lead' ? 'Lead story' : 'Quick sketch'}{story.confidence ? ` · ${story.confidence}` : ''}</span>
              <span className="stage-sources">
                {story.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
                ))}
              </span>
            </>
          ) : (
            <span>{spec.stories.length} stories · pick one to start</span>
          )}
        </div>
        <svg
          ref={svgRef}
          className={`explainer-svg ${canSelect && active ? 'can-select' : ''}`}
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

        <div className="stage-bar">
          <p className="stage-caption" aria-live="polite">
            {story ? displayText(story.beats[beat].say) : spec.tldr}
          </p>
          <div className="stage-controls">
            {story ? (
              <>
                <span className="beat-count">{beat + 1} / {story.beats.length}</span>
                <button type="button" onClick={() => setIsPlaying((p) => !p)}>{isPlaying ? 'Pause' : 'Play'}</button>
                <button type="button" onClick={() => step(-1)} disabled={beat === 0 && story.id === spec.stories[0].id}>Back</button>
                <button type="button" onClick={() => step(1)}>Next</button>
                <label className="auto"><input type="checkbox" checked={isAuto} onChange={(e) => setIsAuto(e.target.checked)} /> Auto-advance</label>
              </>
            ) : (
              <button type="button" onClick={() => go(spec.stories[0].id)}>Start</button>
            )}
          </div>
        </div>
      </div>

      {showAsk && (
        <AskPanel nano={nano} selection={selection} storyQuestion={story?.question ?? null} onClear={() => setSelected([])} />
      )}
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
