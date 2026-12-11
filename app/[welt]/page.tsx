import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import WeltSeite from '@/components/WeltSeite';
import { WELTEN, weltPerSlug } from '@/lib/welten';

// Jede Welt hat ihre eigene Adresse: /wand/, /wohnen/ … Werbung für einen Bereich zeigt auf seine Adresse.
export const dynamicParams = false;
export function generateStaticParams() {
  return WELTEN.map((w) => ({ welt: w.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ welt: string }> }): Promise<Metadata> {
  const w = weltPerSlug((await params).welt);
  return w ? { title: `${w.name} – ${w.claim}`, description: w.beschreibung } : {};
}

export default async function WeltRoute({ params }: { params: Promise<{ welt: string }> }) {
  const w = weltPerSlug((await params).welt);
  if (!w) notFound();
  return <WeltSeite welt={w.slug} />;
}
