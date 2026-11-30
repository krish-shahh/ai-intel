declare module '*.css';

// Chrome's built-in Prompt API (Gemini Nano). Only the parts this app uses.
type LanguageModelAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface LanguageModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LanguageModelCreateOptions {
  initialPrompts?: LanguageModelMessage[];
  expectedInputs?: { type: 'text'; languages?: string[] }[];
  expectedOutputs?: { type: 'text'; languages?: string[] }[];
  monitor?: (monitor: EventTarget) => void;
  signal?: AbortSignal;
}

// Chrome 158 (tested) names these contextWindow/contextUsage; older builds used inputQuota/inputUsage.
interface LanguageModelSession {
  readonly contextWindow?: number;
  readonly contextUsage?: number;
  readonly inputQuota?: number;
  readonly inputUsage?: number;
  promptStreaming(input: string, options?: { signal?: AbortSignal }): ReadableStream<string>;
  destroy(): void;
}

declare const LanguageModel: {
  availability(options?: Omit<LanguageModelCreateOptions, 'initialPrompts' | 'monitor' | 'signal'>): Promise<LanguageModelAvailability>;
  create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>;
};
