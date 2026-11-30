import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Explainer } from '../../../components/explainer/Explainer';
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
        <h1 className="visually-hidden">{briefLabel(brief)}</h1>
        <Explainer spec={explainer.spec} narration={explainer.narration} briefHtml={brief.html} />
        <nav className="canvas-nav" aria-label="Brief navigation">
          {older ? <Link href={`/briefs/${older.slug}`}>← {briefLabel(older)}</Link> : <span />}
          {newer ? <Link href={`/briefs/${newer.slug}`}>{briefLabel(newer)} →</Link> : <span />}
        </nav>
      </>
    );
  }
  const people = (brief.data.people as string[]) || [];
  const companies = (brief.data.companies as string[]) || [];
  const topics = (brief.data.topics as string[]) || [];

  return (
    <article>
      <div className="eyebrow">{cap(brief.data.session as string)} brief</div>
      <h1 className="pagetitle">{fmtDate(brief.data.date as string, true)}</h1>
      <div className="subtitle">
        {people.length} people · {companies.length} companies · {topics.length} topics
      </div>
      <div className="prose" dangerouslySetInnerHTML={{ __html: brief.html }} />
      <nav className="brief-nav" aria-label="Brief navigation">
        {older ? (
          <Link href={`/briefs/${older.slug}`}>
            <small>Older brief</small>
            <span>{briefLabel(older)}</span>
          </Link>
        ) : <span />}
        {newer ? (
          <Link href={`/briefs/${newer.slug}`} className="next">
            <small>Newer brief</small>
            <span>{briefLabel(newer)}</span>
          </Link>
        ) : <span />}
      </nav>
    </article>
  );
}

export const revalidate = 300;
