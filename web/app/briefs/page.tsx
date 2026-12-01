import type { Metadata } from 'next';
import { getRecentBriefs } from '../../lib/vault';
import { briefLabel, plural } from '../../lib/format';
import { PageHeader } from '../../components/page-header';
import { IndexedList, type IndexedItem } from '../indexed-list';

export const metadata: Metadata = { title: 'Briefs' };

function monthLabel(date?: string): string {
  if (!date) return 'Undated';
  const dt = new Date(date + 'T12:00:00');
  if (isNaN(dt.getTime())) return 'Undated';
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function monthShort(date?: string): string {
  if (!date) return '?';
  const dt = new Date(date + 'T12:00:00');
  if (isNaN(dt.getTime())) return '?';
  return dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

export default function BriefsPage() {
  const briefs = getRecentBriefs(500);

  const indexed: IndexedItem[] = briefs.map((b) => {
    const people = (b.data.people as string[]) || [];
    const companies = (b.data.companies as string[]) || [];
    const topics = (b.data.topics as string[]) || [];
    const counts: [number, string, string][] = [[people.length, 'person', 'people'], [companies.length, 'company', 'companies'], [topics.length, 'topic', 'topics']];
    return {
      slug: b.slug,
      href: `/briefs/${b.slug}`,
      title: briefLabel(b),
      subtitle: counts.flatMap(([n, one, many]) => (n ? [plural(n, one, many)] : [])).join(' · '),
      group: monthLabel(b.data.date as string),
      groupShort: monthShort(b.data.date as string),
    };
  });

  return (
    <div>
      <PageHeader title="Briefs" aside={briefs.length} />
      {briefs.length === 0 ? (
        <p className="py-8 text-center font-sans text-sm text-muted-foreground">No briefs yet.</p>
      ) : (
        <IndexedList items={indexed} placeholder="Search briefs" />
      )}
    </div>
  );
}

export const revalidate = 300;
