import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { cap, fmtDate } from '../lib/format';
import { getLatestBrief } from '../lib/vault';
import { ThemeSwitch } from '../components/theme-switch';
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
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Runs before first paint so there is no flash: a saved choice wins, otherwise light.
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t!=='warm')t='light';document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const latest = getLatestBrief();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${serif.variable} ${sans.variable} min-h-svh font-serif antialiased`}>
        <SiteHeader edition={latest ? { kicker: `${cap(latest.data.session as string)} edition`, date: fmtDate(latest.data.date as string, true) } : null} />
        <main id="main-content" className="mx-auto w-full max-w-6xl px-6 pt-10 pb-24">{children}</main>
        <footer className="mx-auto flex max-w-6xl items-center justify-between gap-4 border-t sm:justify-center border-border px-6 py-4 font-sans text-xs text-muted-foreground">
          <span>
            Made by{' '}
            <a href="https://krish-shah.vercel.app/" className="text-foreground underline underline-offset-4" target="_blank" rel="noopener noreferrer">Krish Shah</a>
          </span>
          <span className="sm:hidden"><ThemeSwitch /></span>
        </footer>
      </body>
    </html>
  );
}
