import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, IBM_Plex_Mono } from 'next/font/google';
import { SITE_URL } from '@/lib/daten';
import { CLAIM, MARKE } from '@/lib/welten/marke';
import './globals.css';

// Hauptschrift (Text, Titel, Buttons) mit optischen Größen
const sans = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-sans', display: 'swap', axes: ['opsz', 'wdth'] });
// Akzent nur für kurze Galerie-Etiketten (Stilwelt, ANZEIGE, Größen, Trust-Zeilen)
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });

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
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e9e5de' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1b19' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
      </head>
      <body>{children}</body>
    </html>
  );
}
