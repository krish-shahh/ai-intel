import Link from 'next/link';
import { cap, fmtDate } from '../lib/format';
import { Explainer } from '../components/explainer/Explainer';
import { ArticleLayout } from '../components/article-layout';
import { BriefRail } from '../components/brief-rail';
import { PageHeader } from '../components/page-header';
import { Prose } from '../components/prose';
import { getBriefExplainer, getBriefNeighbors, getInternalHrefs, getLatestBrief, getLinkPreviews, getRecentBriefs } from '../lib/vault';

function readingMinutes(text: string): number {
  const words = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export default function HomePage() {
  const brief = getLatestBrief();
  const recent = getRecentBriefs(6);

  if (!brief) {
    return (
      <section className="grid min-h-[42vh] content-center gap-2">
        <h1 className="font-serif text-3xl font-bold">No brief yet</h1>
        <p className="font-sans text-muted-foreground">Your next AI and tech digest will appear here.</p>
      </section>
    );
  }

  const neighbors = getBriefNeighbors(brief.slug);
  const explainer = getBriefExplainer(brief.slug);
  const entities = {
    people: (brief.data.people as string[]) || [],
    companies: (brief.data.companies as string[]) || [],
    topics: (brief.data.topics as string[]) || [],
  };
  const hrefs = [
    ...getInternalHrefs(brief.html),
    ...Object.entries(entities).flatMap(([collection, slugs]) => slugs.map((slug) => `/${collection}/${slug}`)),
  ];

  return (
    <ArticleLayout
      previews={getLinkPreviews(hrefs)}
      rail={<BriefRail entities={entities} briefs={recent.filter((item) => item.slug !== brief.slug).slice(0, 5)} />}
    >
      <PageHeader
        eyebrow={`${cap(brief.data.session as string) || 'Daily'} edition`}
        title={fmtDate(brief.data.date as string, true)}
        subtitle={`About ${readingMinutes(brief.rawBody)} minutes to read`}
      />
      {explainer ? <Explainer spec={explainer} briefHtml={brief.html} /> : <Prose html={brief.html} />}
      <nav aria-label="Brief navigation" className="mt-12 flex justify-between gap-4 font-sans text-sm">
        {neighbors.older ? <Link className="underline underline-offset-4" href={`/briefs/${neighbors.older.slug}`}>← Previous edition</Link> : <span />}
        <Link className="underline underline-offset-4" href="/briefs">All editions</Link>
      </nav>
    </ArticleLayout>
  );
}

export const revalidate = 300;
