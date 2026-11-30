'use client';

import { useEffect, useRef, useState } from 'react';

import { MiniMarkdown } from './MiniMarkdown';

import type { Selection, useNano } from '../../hooks/use-nano';

interface Props {
  nano: ReturnType<typeof useNano>;
  selection: Selection;
  anchor: { x: number; y: number };
  onClose: () => void;
}

const WIDTH = 360;
const MARGIN = 12;

// Floating chat that opens next to what the reader selected. Drag it by its header;
// close it with × or Escape.
export function AskPanel({ nano, selection, anchor, onClose }: Props) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [pos, setPos] = useState(() => place(anchor));
  const abortRef = useRef<AbortController | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => inputRef.current?.focus(), [nano.status]);

  // A new selection keeps the panel where the reader dragged it but clears the old answer.
  const selectionKey = selection.items.map((item) => item.label).join('|');
  useEffect(() => {
    abortRef.current?.abort();
    setAnswer('');
  }, [selectionKey]);

  // Grow with the text instead of scrolling inside a one-line box.
  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight}px`;
  }, [question]);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = question.trim();
    if (!q || isBusy) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsBusy(true);
    setAnswer('');
    try {
      let text = '';
      for await (const chunk of nano.ask(q, selection, controller.signal)) {
        text += chunk;
        setAnswer(text.trimStart());
      }
      setAnswer(text.trim());
    } catch {
      if (!controller.signal.aborted) setAnswer('Gemini Nano couldn’t answer that. Try asking again.');
    } finally {
      setIsBusy(false);
    }
  };

  const onHeaderDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = { dx: event.clientX - pos.x, dy: event.clientY - pos.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onHeaderMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag) setPos(clamp({ x: event.clientX - drag.dx, y: event.clientY - drag.dy }));
  };

  return (
    <div
      className="ask-popup"
      role="dialog"
      aria-label="Ask about your selection"
      style={{ left: pos.x, top: pos.y, width: WIDTH }}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
    >
      <div className="ask-popup-head" onPointerDown={onHeaderDown} onPointerMove={onHeaderMove} onPointerUp={() => (dragRef.current = null)}>
        <span>Ask about this</span>
        <button type="button" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <div className="ask-popup-body">
        <div className="sel-chips">
          {selection.items.map((item) => <span key={item.label} className="sel-chip">{item.label}</span>)}
        </div>
        {nano.status === 'downloadable' && (
          <button type="button" className="ask-enable" onClick={nano.enable}>Turn on on-device AI</button>
        )}
        {nano.status === 'downloading' && (
          <p className="ask-hint">Downloading Gemini Nano… {Math.round(nano.downloadProgress * 100)}%</p>
        )}
        {nano.status === 'ready' && (
          <form className="ask-row" onSubmit={submit}>
            <textarea
              ref={inputRef}
              rows={1}
              aria-label="Your question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="Ask about what you selected"
            />
            <button type="submit" disabled={isBusy || !question.trim()}>{isBusy ? '…' : 'Ask'}</button>
          </form>
        )}
        {answer && <div className="ask-answer" aria-live="polite"><MiniMarkdown text={answer} /></div>}
        <p className="ask-note">Gemini Nano, on this laptop, from this brief only.</p>
      </div>
    </div>
  );
}

function place(anchor: { x: number; y: number }) {
  // Prefer the right of the pointer; flip left when that would run off screen.
  const x = anchor.x + 24 + WIDTH > window.innerWidth - MARGIN ? anchor.x - 24 - WIDTH : anchor.x + 24;
  return clamp({ x, y: anchor.y - 40 });
}

function clamp({ x, y }: { x: number; y: number }) {
  return {
    x: Math.min(Math.max(MARGIN, x), window.innerWidth - WIDTH - MARGIN),
    y: Math.min(Math.max(MARGIN, y), window.innerHeight - 160),
  };
}
