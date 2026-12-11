import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import WeltSeite from '@/components/WeltSeite';
import { WELTEN, weltPerSlug } from '@/lib/welten';

// Social-Einstieg: /<welt>/<bereich>/ öffnet dieselbe Wand auf dem Startpunkt des Bereichs (z. B. /wand/signaltypografie/).
export const dynamicParams = false;
export function generateStaticParams() {
  return WELTEN.flatMap((w) => (w.status === 'da' ? w.bereiche.map((b) => ({ welt: w.slug, bereich: b.slug })) : []));
}

const finde = (welt: string, bereich: string) => {
  const w = weltPerSlug(welt);
  const b = w?.bereiche.find((x) => x.slug === bereich);
  return w && b ? { w, b } : undefined;
};

export async function generateMetadata({ params }: { params: Promise<{ welt: string; bereich: string }> }): Promise<Metadata> {
  const p = await params;
  const t = finde(p.welt, p.bereich);
  return t ? { title: `${t.b.name} · ${t.w.name}` } : {};
}

export default async function BereichRoute({ params }: { params: Promise<{ welt: string; bereich: string }> }) {
  const p = await params;
  const t = finde(p.welt, p.bereich);
  if (!t) notFound();
  return <WeltSeite welt={t.w.slug} bereich={t.b.slug} />;
}
