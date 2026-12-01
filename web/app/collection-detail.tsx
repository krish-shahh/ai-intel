import { notFound } from 'next/navigation';
import { PageHeader } from '../components/page-header';
import { Prose } from '../components/prose';
import { Badge } from '@/components/ui/badge';
import { getCollectionItem, type CollectionName } from '../lib/vault';

const TITLE_FIELD: Record<CollectionName, string> = { briefs: 'date', people: 'name', companies: 'name', topics: 'title' };
const KIND_LABEL: Record<CollectionName, string> = { briefs: 'Brief', people: 'Person', companies: 'Company', topics: 'Topic' };

export function CollectionDetail({ name, slug }: { name: CollectionName; slug: string }) {
  const item = getCollectionItem(name, slug);
  if (!item) notFound();

  const titleField = TITLE_FIELD[name];
  const title = (item.data[titleField] as string) || item.slug;
  const handle = item.data.handle as string | undefined;
  const ticker = item.data.ticker as string | undefined;
  const layer = item.data.layer as string | undefined;

  return (
    <>
      <PageHeader
        eyebrow={KIND_LABEL[name]}
        title={title}
        subtitle={handle && (
          <a className="underline underline-offset-4" href={`https://x.com/${handle.replace(/^@/, '')}`} target="_blank" rel="noreferrer">
            {handle}
          </a>
        )}
      />
      {(ticker || layer) && (
        <div className="-mt-3 mb-6 flex flex-wrap gap-2">
          {ticker && <Badge variant="outline">{ticker}</Badge>}
          {layer && <Badge variant="outline">{layer}</Badge>}
        </div>
      )}
      <Prose html={item.html} />
    </>
  );
}
