import Link from 'next/link';
import { briefLabel, cap, fmtDate } from '../lib/format';
import { Explainer } from '../components/explainer/Explainer';
import { PageHeader } from '../components/page-header';
import { Prose } from '../components/prose';
import { Separator } from '@/components/ui/separator';
import { getBriefExplainer, getBriefNeighbors, getCollectionList, getLatestBrief, getRecentBriefs } from '../lib/vault';

function readingMinutes(text: string): number {
  const words = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export default function HomePage() {
  const brief = getLatestBrief();
  const recent = getRecentBriefs(4);
  const people = getCollectionList('people');
  const companies = getCollectionList('companies');
  const topics = getCollectionList('topics');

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
  if (explainer) {
    return (
      <>
        <h1 className="sr-only">Today: {briefLabel(brief)}</h1>
        <Explainer spec={explainer} briefHtml={brief.html} />
        <nav aria-label="Brief navigation" className="mt-8 flex justify-between gap-4 border-t pt-4 font-sans text-sm">
          {neighbors.older ? <Link className="underline underline-offset-4" href={`/briefs/${neighbors.older.slug}`}>← Previous edition</Link> : <span />}
          <Link className="underline underline-offset-4" href="/briefs">All editions</Link>
        </nav>
      </>
    );
  }
  const peopleInBrief = (brief.data.people as string[]) || [];
  const companiesInBrief = (brief.data.companies as string[]) || [];
  const topicsInBrief = (brief.data.topics as string[]) || [];
  const session = cap(brief.data.session as string) || 'Daily';

  return (
    <div>
      <PageHeader
        eyebrow={`${session} brief · ${fmtDate(brief.data.date as string, true)}`}
        title="Today"
        subtitle={`About ${readingMinutes(brief.rawBody)} minutes to read`}
      />
      <article>
        <Prose html={brief.html} />
        <nav aria-label="Brief navigation" className="mt-8 flex justify-between gap-4 border-t pt-4 font-sans text-sm">
          {neighbors.older ? <Link className="underline underline-offset-4" href={`/briefs/${neighbors.older.slug}`}>Previous edition</Link> : <span />}
          <Link className="underline underline-offset-4" href="/briefs">All editions</Link>
        </nav>
      </article>

      <Separator className="mt-10" />
      <section aria-label="In this edition" className="mt-4 font-sans text-sm">
        <h2 className="mb-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">In this edition</h2>
        <p className="text-muted-foreground">
          <Link className="underline underline-offset-4" href="/people">{peopleInBrief.length} people</Link>
          {' · '}
          <Link className="underline underline-offset-4" href="/companies">{companiesInBrief.length} companies</Link>
          {' · '}
          <Link className="underline underline-offset-4" href="/topics">{topicsInBrief.length} topics</Link>
        </p>
        <div className="mt-3 grid gap-1.5">
          <Link className="w-fit underline underline-offset-4" href="/topics">Browse {topics.length} topics</Link>
          <Link className="w-fit underline underline-offset-4" href="/companies">Browse {companies.length} companies</Link>
          <Link className="w-fit underline underline-offset-4" href="/people">Browse {people.length} people</Link>
        </div>
      </section>

      {recent.length > 1 && (
        <nav aria-label="Recent editions" className="mt-10 border-t pt-4 font-sans text-sm">
          <h2 className="mb-2 text-[0.6875rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Recent editions</h2>
          <div className="grid gap-1.5">
            {recent.filter((item) => item.slug !== brief.slug).map((item) => (
              <Link className="w-fit underline underline-offset-4" href={`/briefs/${item.slug}`} key={item.slug}>{briefLabel(item)}</Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export const revalidate = 300;
