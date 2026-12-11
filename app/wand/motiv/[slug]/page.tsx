import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import MotivDetail from '@/components/MotivDetail';
import Toast from '@/components/Toast';
import { MOTIVE, motivPerSlug, stilName } from '@/lib/daten';
import { MARKE } from '@/lib/welten';

// Stabile Motiv-URL zum Teilen. Direktaufruf zeigt die Motivansicht als ganze Seite.
export const dynamicParams = false;
export function generateStaticParams() {
  return MOTIVE.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const m = motivPerSlug((await params).slug);
  if (!m) return {};
  const bild = `/motive/gross/${m.id}.webp`;
  return {
    title: m.titel,
    description: `${m.titel} · ${stilName(m.stil)}. ${m.alt}`,
    openGraph: { title: `${m.titel} · ${MARKE}`, description: m.alt, images: [{ url: bild, alt: m.alt }], type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function MotivSeite({ params }: { params: Promise<{ slug: string }> }) {
  const m = motivPerSlug((await params).slug);
  if (!m) notFound();
  return (
    <>
      <MotivDetail motiv={m} />
      <Toast />
    </>
  );
}
