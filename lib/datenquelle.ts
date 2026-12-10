/**
 * Datenquelle der Wand – austauschbar per Schalter.
 *  - 'demo'   : die 40 eigenen Demo-Motive (lib/motive.ts, Bilder in public/motive/)
 *  - 'import' : Produkte aus data/import/produkte.json (Test-Import per scripts/import-shop.mjs,
 *               später derselbe Aufbau aus einem Affiliate-Feed)
 * Schalter: NEXT_PUBLIC_DATENQUELLE=demo erzwingt Demo. Sonst gilt: Gibt es importierte Produkte, werden sie gezeigt.
 * Die Datei ist auf Production leer (keine IMPORT_URLS gesetzt) → dort bleiben immer die Demo-Motive.
 */
import roh from '@/data/import/produkte.json';
import { MOTIVE as DEMO } from './motive';
import type { Motiv } from './typen';

export type Produkt = {
  id: string; slug: string; titel: string; haendler: string; bildUrl: string;
  preis: number | null; waehrung: string; produktUrl: string; kategorie: string; w: number; h: number;
};
type Datei = { quelle: { typ: string; urls: string[] } | null; stand: string | null; produkte: Produkt[] };
const datei = roh as unknown as Datei;

const STILE = ['signaltypografie', 'schnitt-und-korn', 'aperitif-und-absurdes', 'raster-und-rhythmus', 'pigment-und-papier'];
// Grobe Zuordnung per Stichwort, sonst reihum (damit jede Stilwelt-Region der Wand etwas bekommt)
const STICHWORTE: [RegExp, string][] = [
  [/typo|text|quote|spruch|letter|word|font/i, 'signaltypografie'],
  [/photo|foto|vintage|retro|film|travel|city|cityscape/i, 'schnitt-und-korn'],
  [/food|kitchen|drink|cocktail|funny|cat|duck|dog|animal|cute/i, 'aperitif-und-absurdes'],
  [/geometr|minimal|bauhaus|pattern|grid|line|infographic|blueprint|map/i, 'raster-und-rhythmus'],
  [/abstract|paint|water|flower|floral|botanic|nature|landscape|art/i, 'pigment-und-papier'],
];

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'motiv';

function zuMotiv(p: Produkt, i: number, zaehler: Record<string, number>): Motiv {
  const text = `${p.titel} ${p.kategorie}`;
  let stil = STICHWORTE.find(([re]) => re.test(text))?.[1];
  // Regionen ausgleichen: höchstens doppelt so viele wie der Schnitt
  const schnitt = Math.max(2, (i + 1) / STILE.length);
  if (!stil || (zaehler[stil] ?? 0) > schnitt * 2) stil = STILE.slice().sort((a, b) => (zaehler[a] ?? 0) - (zaehler[b] ?? 0))[0];
  zaehler[stil] = (zaehler[stil] ?? 0) + 1;
  const r = p.w / p.h;
  return {
    id: p.id,
    slug: `${slugify(p.titel)}-${p.id.replace('imp-', '')}`,
    titel: p.titel,
    stil,
    format: r > 1.05 ? 'Querformat' : r < 0.95 ? 'Hochformat' : 'Quadrat',
    alt: `${p.titel} von ${p.haendler}`,
    w: p.w,
    h: p.h,
    bildUrl: p.bildUrl,
    haendler: p.haendler,
    produktUrl: p.produktUrl,
    preis: p.preis,
  };
}

const zaehler: Record<string, number> = {};
// Händler-Schalter: NEXT_PUBLIC_IMPORT_HAENDLER="westwing" oder "displate,westwing" (leer = alle)
const NUR = (process.env.NEXT_PUBLIC_IMPORT_HAENDLER || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
const IMPORTIERT: Motiv[] = (datei.produkte ?? [])
  .filter((p) => !NUR.length || NUR.some((n) => p.haendler.toLowerCase().includes(n)))
  .map((p, i) => zuMotiv(p, i, zaehler));

export const DATENQUELLE: 'demo' | 'import' =
  process.env.NEXT_PUBLIC_DATENQUELLE !== 'demo' && IMPORTIERT.length >= 5 ? 'import' : 'demo';
export const IMPORT_INFO = DATENQUELLE === 'import'
  ? {
      haendler: Object.entries(IMPORTIERT.reduce<Record<string, number>>((a, m) => ({ ...a, [m.haendler!]: (a[m.haendler!] ?? 0) + 1 }), {}))
        .map(([h, n]) => `${n} ${h}`).join(' + '),
      anzahl: IMPORTIERT.length,
      stand: datei.stand,
    }
  : null;

export const AKTIVE_MOTIVE: Motiv[] = DATENQUELLE === 'import' ? IMPORTIERT : DEMO;

/** Bildpfade: importierte Motive laden direkt vom Händler-CDN (nicht kopiert), Demo aus public/motive/ */
export const bildKlein = (m: Motiv) => m.bildUrl ?? `/motive/klein/${m.id}.webp`;
export const bildGross = (m: Motiv) => m.bildUrl ?? `/motive/gross/${m.id}.webp`;
