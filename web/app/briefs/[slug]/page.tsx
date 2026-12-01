import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticleLayout } from '../../../components/article-layout';
import { BriefRail } from '../../../components/brief-rail';
import { Explainer } from '../../../components/explainer/Explainer';
import { PageHeader } from '../../../components/page-header';
import { Prose } from '../../../components/prose';
import { getBrief, getAllBriefSlugs, getBriefExplainer, getBriefNeighbors, getInternalHrefs, getLinkPreviews } from '../../../lib/vault';
import { briefLabel, cap, fmtDate, plural } from '../../../lib/format';

export function generateStaticParams() {
  return getAllBriefSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const brief = getBrief(slug);
  if (!brief) return {};
  return { title: briefLabel(brief) };
}

export default async function BriefPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const brief = getBrief(slug);
  if (!brief) notFound();

  const { older, newer } = getBriefNeighbors(slug);
  const explainer = getBriefExplainer(slug);
  const entities = {
    people: (brief.data.people as string[]) || [],
    companies: (brief.data.companies as string[]) || [],
    topics: (brief.data.topics as string[]) || [],
  };
  const hrefs = [
    ...getInternalHrefs(brief.html),
    ...Object.entries(entities).flatMap(([collection, slugs]) => slugs.map((entity) => `/${collection}/${entity}`)),
  ];

  return (
    <ArticleLayout previews={getLinkPreviews(hrefs)} rail={<BriefRail entities={entities} />}>
      <PageHeader
        eyebrow={`${cap(brief.data.session as string)} edition`}
        title={fmtDate(brief.data.date as string, true)}
        subtitle={`${plural(entities.people.length, 'person', 'people')} · ${plural(entities.companies.length, 'company', 'companies')} · ${plural(entities.topics.length, 'topic', 'topics')}`}
      />
      {explainer ? <Explainer spec={explainer} briefHtml={brief.html} /> : <Prose html={brief.html} />}
      <nav aria-label="Brief navigation" className="mt-12 flex justify-between gap-4 font-sans text-sm">
        {older ? (
          <Link href={`/briefs/${older.slug}`} className="grid gap-0.5">
            <small className="text-xs text-muted-foreground">Older brief</small>
            <span className="underline underline-offset-4">{briefLabel(older)}</span>
          </Link>
        ) : <span />}
        {newer ? (
          <Link href={`/briefs/${newer.slug}`} className="ml-auto grid gap-0.5 text-right">
            <small className="text-xs text-muted-foreground">Newer brief</small>
            <span className="underline underline-offset-4">{briefLabel(newer)}</span>
          </Link>
        ) : <span />}
      </nav>
    </ArticleLayout>
  );
}

export const revalidate = 300;
