import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Wand from '@/components/Wand';
import Toast from '@/components/Toast';
import { STILWELTEN, stilPerSlug } from '@/lib/daten';

// Social-Einstieg: /stil/<slug> öffnet dieselbe Wand auf dem Startpunkt der Stilwelt.
export const dynamicParams = false;
export function generateStaticParams() {
  return STILWELTEN.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = stilPerSlug((await params).slug);
  return { title: s?.name };
}

export default async function StilSeite({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = stilPerSlug(slug);
  if (!s) notFound();
  return (
    <>
      <h1 className="sr-only">{s.name} · Wallcrush</h1>
      <Wand stil={s.slug} />
      <Toast />
    </>
  );
}
