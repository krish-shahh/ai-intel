import type { Metadata } from 'next';
import { getAllNotes } from '../../lib/vault';
import { buildGraphData } from '../../lib/graph-data';
import { PageHeader } from '../../components/page-header';
import { getLinkPreviews } from '../../lib/vault';
import { GraphView } from './graph-view';

export const metadata: Metadata = { title: 'Graph' };

export default function GraphPage() {
  const data = buildGraphData(getAllNotes());
  const previews = getLinkPreviews(data.nodes.filter((node) => node.type !== 'brief').map((node) => node.href));
  return (
    <>
      <PageHeader eyebrow="Explore" title="Graph" />
      <GraphView data={data} previews={previews} />
    </>
  );
}

export const revalidate = 300;
