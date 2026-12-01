import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { briefLabel } from '../lib/format';
import { getCollectionItem } from '../lib/vault';

import type { Note } from '../lib/vault';

type Entity = 'people' | 'companies' | 'topics';

const TITLE_FIELD = { people: 'name', companies: 'name', topics: 'title' } as const;
const HEADING = { people: 'People', companies: 'Companies', topics: 'Topics' } as const;

interface Props {
  // Entities this page is about, by collection, as slugs.
  entities?: Partial<Record<Entity, string[]>>;
  // Other briefs worth jumping to, under `briefsHeading`.
  briefs?: Note[];
  briefsHeading?: string;
}

// The sidebar next to an article. Chips link to the wiki pages and get hover previews
// from the surrounding <LinkPreviews>.
export function BriefRail({ entities = {}, briefs = [], briefsHeading = 'Recent editions' }: Props) {
  const sections = (Object.keys(HEADING) as Entity[])
    .map((collection) => ({
      collection,
      items: (entities[collection] || []).flatMap((slug) => {
        const note = getCollectionItem(collection, slug);
        return note ? [{ slug, label: (note.data[TITLE_FIELD[collection]] as string) || slug }] : [];
      }),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside aria-label="Related" className="grid content-start gap-8 font-sans lg:sticky lg:top-6 lg:self-start">
      {sections.map(({ collection, items }) => (
        <section key={collection}>
          <h2 className="mb-3 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            {HEADING[collection]} <span className="tabular-nums">{items.length}</span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
              <Link key={item.slug} href={`/${collection}/${item.slug}`} className="rounded-md bg-muted px-2.5 py-1 text-sm transition-colors hover:bg-accent">
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      ))}
      {briefs.length > 0 && (
        <section>
          <h2 className="mb-3 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">{briefsHeading}</h2>
          <ul className="grid gap-1">
            {briefs.map((brief) => (
              <li key={brief.slug}>
                <Link href={`/briefs/${brief.slug}`} className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-muted">
                  {briefLabel(brief)}
                  <Badge variant="outline" className="capitalize">{brief.data.session as string}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
