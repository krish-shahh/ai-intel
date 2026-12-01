'use client';

import { Slider as SliderPrimitive } from '@base-ui/react/slider';
import {
  IconChevronLeft,
  IconChevronRight,
  IconLayoutGrid,
  IconMaximize,
  IconMinimize,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from '@tabler/icons-react';
import { cn } from 'cn';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Kbd } from '@/components/ui/kbd';
import { TooltipGroup, TooltipTrigger } from '@/components/ui/tooltip';

import type { ReactNode } from 'react';

export interface Chapter {
  id: string;
  title: string;
  start: number;
  length: number;
}

interface Props {
  header: ReactNode;
  children: ReactNode;
  // Rendered inside the player so it stays visible in fullscreen.
  overlay?: ReactNode;
  caption: string;
  // Stories without a drawing show their text in the stage, so the caption row would repeat it.
  hideCaption?: boolean;
  position: number;
  total: number;
  chapters: Chapter[];
  label: string;
  isPlaying: boolean;
  speed: number;
  onSeek: (position: number) => void;
  onStep: (delta: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: number) => void;
  onOverview: () => void;
}

const SPEEDS = [0.5, 1, 1.5, 2];

// A video-player shell (seek bar, play, speed, fullscreen) for the step-through drawings.
// The "timeline" is every beat of the day's stories in order; each story is a chapter.
export function StoryPlayer({
  header, children, overlay, caption, hideCaption, position, total, chapters, label, isPlaying, speed,
  onSeek, onStep, onTogglePlay, onSpeedChange, onOverview,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled);
    const sync = () => setIsFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.().catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'f' && canFullscreen) {
        event.preventDefault();
        toggleFullscreen();
      }
      // Space on a focused button or the slider already does its own thing.
      if (event.key === 'k' || (event.key === ' ' && !target.closest('button, a, [role="slider"]'))) {
        event.preventDefault();
        onTogglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canFullscreen, onTogglePlay, toggleFullscreen]);

  const spoken = (index: number) => {
    const chapter = chapters.find((c) => index >= c.start && index < c.start + c.length);
    return chapter ? `${chapter.title}, beat ${index - chapter.start + 1} of ${chapter.length}` : `Beat ${index + 1}`;
  };

  return (
    <div
      ref={rootRef}
      data-slot="story-player"
      data-fullscreen={isFullscreen ? '' : undefined}
      className="group/player relative isolate font-sans grid w-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden rounded-xl bg-card text-foreground ring-(length:--hairline) ring-foreground/15 data-fullscreen:h-dvh data-fullscreen:rounded-none data-fullscreen:ring-0"
    >
      <div className="flex min-h-7 flex-wrap items-baseline justify-between gap-x-4 px-4 pt-2.5 text-xs text-muted-foreground">
        {header}
      </div>

      <div className="min-h-0 bg-background">{children}</div>

      <p
        aria-live="polite"
        hidden={hideCaption}
        className="min-h-[4.5em] border-t border-border px-4 py-3 font-serif text-[17px]/[1.5] text-pretty group-data-fullscreen/player:text-2xl/[1.45]"
      >
        {caption}
      </p>

      <TooltipGroup side="top" sideOffset={8} portalProps={{ container: rootRef }}>
        <div className="flex flex-wrap items-center gap-1 border-t border-border px-2 py-1.5">
          <ControlButton label={isPlaying ? 'Pause' : 'Play'} shortcut="k" onClick={onTogglePlay}>
            {isPlaying ? <IconPlayerPauseFilled /> : <IconPlayerPlayFilled />}
          </ControlButton>
          <ControlButton label="Back" onClick={() => onStep(-1)}><IconChevronLeft /></ControlButton>
          <ControlButton label="Next" onClick={() => onStep(1)}><IconChevronRight /></ControlButton>

          <SliderPrimitive.Root
            className="mx-2 min-w-0 flex-1 max-sm:order-first max-sm:mx-1 max-sm:basis-full"
            aria-label="Position in today's stories"
            min={0}
            max={Math.max(total - 1, 1)}
            step={1}
            value={Math.min(position, Math.max(total - 1, 1))}
            onValueChange={(value) => onSeek(Array.isArray(value) ? value[0] : value)}
          >
            <SliderPrimitive.Control className="group/seek relative flex h-9 w-full touch-none items-center">
              <SliderPrimitive.Track className="relative h-1 w-full rounded-full bg-foreground/15 group-hover/seek:h-1.5">
                <SliderPrimitive.Indicator className="rounded-full bg-foreground" />
                <SliderPrimitive.Thumb
                  aria-label="Position"
                  getAriaValueText={(_, value) => spoken(value)}
                  className="size-3 rounded-full bg-foreground ring-ring/60 outline-none focus-visible:ring-4"
                />
              </SliderPrimitive.Track>
              {chapters.slice(1).map((chapter) => (
                <span
                  key={chapter.id}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-foreground/45"
                  style={{ left: `${(chapter.start / Math.max(total - 1, 1)) * 100}%` }}
                />
              ))}
            </SliderPrimitive.Control>
          </SliderPrimitive.Root>

          <span className="min-w-14 px-1 text-end text-xs tabular-nums text-muted-foreground max-sm:ml-auto">{label}</span>

          <ControlButton label="Overview of all stories" onClick={onOverview}><IconLayoutGrid /></ControlButton>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="sm" aria-label={`Speed ${speed}×`} className="min-w-10 px-2 tabular-nums" />}
            >
              {speed}×
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={8} portalProps={{ container: rootRef }} className="min-w-28">
              <DropdownMenuRadioGroup value={String(speed)} onValueChange={(value) => onSpeedChange(Number(value))}>
                {SPEEDS.map((value) => (
                  <DropdownMenuRadioItem key={value} value={String(value)} closeOnClick className="tabular-nums">
                    {value === 1 ? 'Normal' : `${value}×`}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {canFullscreen && (
            <ControlButton label={isFullscreen ? 'Exit full screen' : 'Full screen'} shortcut="f" onClick={toggleFullscreen}>
              {isFullscreen ? <IconMinimize /> : <IconMaximize />}
            </ControlButton>
          )}
        </div>
      </TooltipGroup>

      {overlay}
    </div>
  );
}

function ControlButton({ label, shortcut, children, className, ...props }: Omit<React.ComponentProps<typeof Button>, 'children'> & {
  label: string;
  shortcut?: string;
  children: ReactNode;
}) {
  const button = <Button variant="ghost" size="icon-sm" aria-label={label} className={cn(className)} {...props}>{children}</Button>;
  return (
    <TooltipTrigger
      render={button}
      content={<>{label}{shortcut && <Kbd keys={shortcut} size="sm" />}</>}
    />
  );
}
