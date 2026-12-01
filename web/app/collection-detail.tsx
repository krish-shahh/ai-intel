import { notFound } from 'next/navigation';
import { PageHeader } from '../components/page-header';
import { Prose } from '../components/prose';
import { Badge } from '@/components/ui/badge';
import { ArticleLayout } from '../components/article-layout';
import { BriefRail } from '../components/brief-rail';
import { getBriefsMentioning, getCollectionItem, getInternalHrefs, getLinkPreviews, type CollectionName } from '../lib/vault';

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

  const mentions = name === 'briefs' ? [] : getBriefsMentioning(name, slug, 10);

  return (
    <ArticleLayout
      previews={getLinkPreviews(getInternalHrefs(item.html))}
      rail={<BriefRail briefs={mentions} briefsHeading={`In ${mentions.length === 10 ? 'recent' : 'these'} briefs`} />}
    >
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
        <div className="-mt-6 mb-8 flex flex-wrap gap-2">
          {ticker && <Badge variant="outline">{ticker}</Badge>}
          {layer && <Badge variant="outline">{layer}</Badge>}
        </div>
      )}
      <Prose html={item.html} />
    </ArticleLayout>
  );
}
