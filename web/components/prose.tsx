import { cn } from 'cn';

// Renders the vault's markdown (already converted to HTML on the server) as article text.
export function Prose({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        'prose prose-neutral dark:prose-invert max-w-[68ch] font-serif prose-lg',
        '[--tw-prose-body:var(--foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-bold:var(--foreground)] [--tw-prose-links:var(--foreground)] dark:[--tw-prose-invert-body:var(--foreground)]',
        'prose-headings:font-serif prose-headings:font-bold prose-headings:tracking-tight',
        'prose-h2:mt-10 prose-h2:border-t prose-h2:pt-4',
        'prose-a:underline-offset-4 prose-a:decoration-foreground/40 hover:prose-a:decoration-foreground',
        'prose-table:font-sans prose-table:text-sm prose-th:text-left',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
