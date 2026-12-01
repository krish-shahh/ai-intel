import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Explainer } from '../../../components/explainer/Explainer';
import { PageHeader } from '../../../components/page-header';
import { Prose } from '../../../components/prose';
import { getBrief, getAllBriefSlugs, getBriefExplainer, getBriefNeighbors } from '../../../lib/vault';
import { briefLabel, cap, fmtDate } from '../../../lib/format';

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
  if (explainer) {
    return (
      <>
        <h1 className="sr-only">{briefLabel(brief)}</h1>
        <Explainer spec={explainer} briefHtml={brief.html} />
        <nav aria-label="Brief navigation" className="mt-8 flex justify-between gap-4 border-t pt-4 font-sans text-sm">
          {older ? <Link className="underline underline-offset-4" href={`/briefs/${older.slug}`}>← {briefLabel(older)}</Link> : <span />}
          {newer ? <Link className="underline underline-offset-4" href={`/briefs/${newer.slug}`}>{briefLabel(newer)} →</Link> : <span />}
        </nav>
      </>
    );
  }
  const people = (brief.data.people as string[]) || [];
  const companies = (brief.data.companies as string[]) || [];
  const topics = (brief.data.topics as string[]) || [];

  return (
    <article>
      <PageHeader
        eyebrow={`${cap(brief.data.session as string)} brief`}
        title={fmtDate(brief.data.date as string, true)}
        subtitle={`${people.length} people · ${companies.length} companies · ${topics.length} topics`}
      />
      <Prose html={brief.html} />
      <nav aria-label="Brief navigation" className="mt-8 flex justify-between gap-4 border-t pt-4 font-sans text-sm">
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
    </article>
  );
}

export const revalidate = 300;
