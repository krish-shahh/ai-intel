import { getAllBriefSlugs, listNarration, readNarration } from '../../../../lib/vault';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllBriefSlugs().flatMap((slug) => listNarration(slug).map((file) => ({ slug, file })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await params;
  const clip = readNarration(slug, file);
  if (!clip) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(clip), {
    headers: { 'Content-Type': 'audio/mp4', 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
