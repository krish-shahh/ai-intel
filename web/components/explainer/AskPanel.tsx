'use client';

import { useEffect, useRef, useState } from 'react';

import type { Selection, useNano } from '../../hooks/use-nano';

interface Props {
  nano: ReturnType<typeof useNano>;
  selection: Selection | null;
  storyQuestion: string | null;
  onClear: () => void;
}

export function AskPanel({ nano, selection, storyQuestion, onClear }: Props) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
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
    } catch (error) {
      if (!controller.signal.aborted) setAnswer('Gemini Nano couldn’t answer that. Try asking again.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <aside className="ask-panel" aria-label="Ask about this brief">
      <h2>Ask</h2>
      {selection ? (
        <div className="sel-chips">
          {selection.items.map((item) => <span key={item.label} className="sel-chip">{item.label}</span>)}
          <button type="button" className="text-control" onClick={onClear}>Clear</button>
        </div>
      ) : (
        <p className="ask-hint">
          {storyQuestion
            ? 'Click part of the drawing to ask about it. Shift-click to add more, or drag a box around several.'
            : 'Ask anything about today’s brief, or open a story to ask about its drawing.'}
        </p>
      )}

      {nano.status === 'downloadable' && (
        <button type="button" className="ask-enable" onClick={nano.enable}>Turn on on-device AI</button>
      )}
      {nano.status === 'downloading' && (
        <p className="ask-hint">Downloading Gemini Nano… {Math.round(nano.downloadProgress * 100)}%</p>
      )}
      {nano.status === 'ready' && (
        <form className="ask-row" onSubmit={submit}>
          <input
            aria-label="Your question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={selection ? 'Ask about what you selected' : 'Ask about the brief'}
          />
          <button type="submit" disabled={isBusy || !question.trim()}>{isBusy ? '…' : 'Ask'}</button>
        </form>
      )}
      {answer && <p className="ask-answer" aria-live="polite">{answer}</p>}
      <p className="ask-note">Answered by Gemini Nano on this laptop, from this brief only.</p>
    </aside>
  );
}
