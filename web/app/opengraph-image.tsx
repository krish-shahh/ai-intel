import { readFile } from 'fs/promises';
import path from 'path';

import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  const logo = await readFile(path.join(process.cwd(), 'public/icons/og-logo.png'));
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 90px',
          background: '#000000',
          color: '#f5f5f5',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
          <div style={{ fontSize: 24, color: '#a3a3a3', marginBottom: 28, fontFamily: 'sans-serif', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Personal reading list</div>
          <div style={{ fontSize: 72, fontWeight: 500, letterSpacing: '-0.04em' }}>AI &amp; technology</div>
          <div style={{ fontSize: 30, color: '#a3a3a3', maxWidth: 560, lineHeight: 1.4, marginTop: 18, fontFamily: 'sans-serif' }}>
            A daily brief with sources and connected notes.
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo.toString('base64')}`} width={450} height={450} alt="" />
      </div>
    ),
    { ...size }
  );
}
