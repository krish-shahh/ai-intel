import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { SiteHeader } from './site-header';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-source-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://ai-krish.vercel.app'),
  title: 'Today',
  description: 'Collects AI and tech updates from APIs, RSS, and research feeds, then turns them into cited briefs and linked wiki pages.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'Today',
    description: 'Collects AI and tech updates from APIs, RSS, and research feeds, then turns them into cited briefs and linked wiki pages.',
    siteName: 'Today',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Today',
    description: 'Collects AI and tech updates from APIs, RSS, and research feeds, then turns them into cited briefs and linked wiki pages.',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${serif.variable} ${sans.variable} min-h-svh font-serif antialiased`}>
        <SiteHeader />
        <main id="main-content" className="mx-auto w-full max-w-[44rem] px-5 pt-8 pb-20">{children}</main>
      </body>
    </html>
  );
}
