import { LinkPreviews } from '../components/link-previews';
import { getCollectionList, getLinkPreviews, type CollectionName, type NoteData } from '../lib/vault';
import { PageHeader } from '../components/page-header';
import { IndexedList, type IndexedItem } from './indexed-list';

const TITLE_FIELD: Record<CollectionName, string> = { briefs: 'date', people: 'name', companies: 'name', topics: 'title' };
const SUBTITLE: Partial<Record<CollectionName, (data: NoteData) => string>> = {
  people: (data) => (data.handle as string) || '',
  companies: (data) => [data.ticker, data.layer].filter(Boolean).join(' · '),
  topics: () => '',
};
const PLACEHOLDER: Record<CollectionName, string> = {
  briefs: 'Search briefs',
  people: 'Search people',
  companies: 'Search companies',
  topics: 'Search topics',
};

function groupLetter(title: string): string {
  const ch = title.trim()[0]?.toUpperCase() || '#';
  return /[A-Z]/.test(ch) ? ch : '#';
}

export function CollectionList({ name, heading }: { name: CollectionName; heading: string }) {
  const items = getCollectionList(name);
  const titleField = TITLE_FIELD[name];
  const subtitle = SUBTITLE[name];

  const indexed: IndexedItem[] = items.map((item) => {
    const title = (item.data[titleField] as string) || item.slug;
    return {
      slug: item.slug,
      href: `/${name}/${item.slug}`,
      title,
      subtitle: subtitle?.(item.data) || undefined,
      group: groupLetter(title),
    };
  });

  return (
    <>
      <PageHeader eyebrow="Library" title={heading} aside={`${items.length} entries`} />
      {items.length === 0 ? (
        <p className="py-8 text-center font-sans text-sm text-muted-foreground">Nothing tracked yet.</p>
      ) : (
        <LinkPreviews previews={getLinkPreviews(indexed.map((item) => item.href))}>
          <IndexedList items={indexed} placeholder={PLACEHOLDER[name]} />
        </LinkPreviews>
      )}
    </>
  );
}
