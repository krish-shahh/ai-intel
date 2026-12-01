import type { Metadata } from 'next';
import { getAllNotes } from '../../lib/vault';
import { buildGraphData } from '../../lib/graph-data';
import { PageHeader } from '../../components/page-header';
import { GraphView } from './graph-view';

export const metadata: Metadata = { title: 'Graph' };

export default function GraphPage() {
  const data = buildGraphData(getAllNotes());
  return (
    <>
      <PageHeader eyebrow="Explore" title="Graph" />
      <GraphView data={data} />
    </>
  );
}

export const revalidate = 300;
