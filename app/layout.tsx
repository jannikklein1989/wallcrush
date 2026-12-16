import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Plus_Jakarta_Sans } from 'next/font/google';
import { SITE_URL } from '@/lib/daten';
import { CLAIM, MARKE } from '@/lib/welten/marke';
import './globals.css';

// Livingcrush-Look (designsystem/LIVINGCRUSH-LOOK.md, 15.12.2026): Plus Jakarta Sans für alles, Instrument Serif Italic als Akzentwort
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['italic', 'normal'], variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${MARKE} – ${CLAIM}`, template: `%s · ${MARKE}` },
  description: 'Poster, Möbel und Teppiche fürs Zuhause, auf einer Wand zum Ziehen, Entdecken und Verlieben.',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  robots: { index: false, follow: false }, // Prototyp: nicht in Suchmaschinen
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#003427',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
      </head>
      <body>{children}</body>
    </html>
  );
}
