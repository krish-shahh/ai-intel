import { LinkPreviews } from './link-previews';

import type { ReactNode } from 'react';
import type { LinkPreview } from '../lib/vault';

// Article text on the left at reading width, a rail on the right once the screen allows.
export function ArticleLayout({ previews, rail, children }: { previews: Record<string, LinkPreview>; rail: ReactNode; children: ReactNode }) {
  return (
    <LinkPreviews previews={previews}>
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,44rem)_minmax(15rem,1fr)]">
        <div className="min-w-0">{children}</div>
        {rail}
      </div>
    </LinkPreviews>
  );
}
