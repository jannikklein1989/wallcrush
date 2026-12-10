import { AKTIVE_MOTIVE as MOTIVE } from './datenquelle';
import type { Motiv, Stilwelt } from './typen';

// Reihenfolge = Reihenfolge der Regionen auf der Wand, von links nach rechts.
export const STILWELTEN: Stilwelt[] = [
  { slug: 'signaltypografie', name: 'Signaltypografie' },
  { slug: 'schnitt-und-korn', name: 'Schnitt & Korn' },
  { slug: 'aperitif-und-absurdes', name: 'Aperitif & Absurdes' },
  { slug: 'raster-und-rhythmus', name: 'Raster & Rhythmus' },
  { slug: 'pigment-und-papier', name: 'Pigment & Papier' },
];

export { MOTIVE };

export const motivPerSlug = (slug: string): Motiv | undefined => MOTIVE.find((m) => m.slug === slug);
export const stilPerSlug = (slug: string): Stilwelt | undefined => STILWELTEN.find((s) => s.slug === slug);
export const stilName = (slug: string) => stilPerSlug(slug)?.name ?? slug;

/**
 * Ähnliche Werke. Vorerst: 4 aus derselben Stilwelt + 2 aus den Nachbar-Stilwelten.
 * Später ersetzt durch vorberechnete Empfehlungs-IDs (Bildmerkmale).
 */
export function aehnliche(m: Motiv, anzahl = 6): Motiv[] {
  const idx = Math.max(0, MOTIVE.findIndex((x) => x.id === m.id));
  const gleich = MOTIVE.filter((x) => x.stil === m.stil && x.id !== m.id);
  // Rotieren, damit nicht jedes Motiv dieselben 4 zeigt
  const start = idx % gleich.length;
  const auswahlGleich = [...gleich.slice(start), ...gleich.slice(0, start)].slice(0, 4);
  const si = STILWELTEN.findIndex((s) => s.slug === m.stil);
  const nachbarn = [STILWELTEN[(si + 1) % 5].slug, STILWELTEN[(si + 4) % 5].slug];
  const andere = nachbarn.map((n, k) => {
    const pool = MOTIVE.filter((x) => x.stil === n);
    return pool[(idx + k * 3) % pool.length];
  });
  return [...auswahlGleich, ...andere].slice(0, anzahl);
}

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://wallcrush.de');
