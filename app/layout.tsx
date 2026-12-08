import type { Metadata, Viewport } from 'next';
import { Inter, Instrument_Serif } from 'next/font/google';
import { SITE_URL } from '@/lib/daten';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-serif', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Wallcrush – Find your wall crush', template: '%s · Wallcrush' },
  description: 'Eine Wand voller Poster und Kunstdrucke. Ziehen, entdecken, verlieben.',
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
    <html lang="de" className={`${inter.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        {/* Licht im Raum: gewählten Modus vor dem ersten Zeichnen setzen (kein Flackern) */}
        <script dangerouslySetInnerHTML={{ __html: "try{var l=localStorage.getItem('wc-licht');if(l)document.documentElement.dataset.licht=l}catch(e){}" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
