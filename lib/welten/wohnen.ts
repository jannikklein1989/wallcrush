/**
 * Welt „Im Wohnzimmer“: Möbel inklusive Teppiche („Unter den Füßen“ startet als Bereich dieser Welt).
 *
 * VORSCHAU (Schritt 2, 11.12.2026, erster Vorschlag): Die Teile sind Testdaten eines Händlers (Westwing) und
 * liegen nur verschlüsselt im Repo (public/daten/wohnen.enc, gepackt mit scripts/wohnen-daten.mjs). Sie werden
 * erst im Browser mit dem Code aus dem Vorschau-Link ausgepackt (components/welten/wohnen.tsx) und dann hier
 * mit fuelleWohnen() eingehängt. Mit einem echten Händler-Feed (nach Freigabe) wird daraus eine normale Liste
 * wie in der Welt „An der Wand“.
 *
 * Bilder: die Originalfotos des Händlers, direkt von dessen Bildserver, kein Freisteller. Alle Fotos sind 3:4 hochkant.
 * ZUSCHNITT (nur Vorschau, von Jannik am 11.12.2026 freigegeben): Die Karten zeigen je nach Teil einen Ausschnitt
 * (quer, quadratisch oder das ganze Foto), die Raumfotos hängen als breite Kacheln. Das ist Bildbearbeitung und
 * geht live nur mit Freigabe des Händlers. ZUSCHNITT = false zeigt wieder alle Fotos ganz. Die Einzelansicht und
 * die Raum-Ansicht zeigen immer das ganze Foto.
 */
import { hex } from '@/lib/motor/passung';
import type { Einschub, Raum, Teil, Welt } from '@/lib/motor/typen';
import { WOHNEN_PFAD } from './pfade';

/** Stilgruppen (aus Farbe und Material bestimmt, siehe scripts/wohnen-daten.mjs). */
export const WOHN_STIL: Record<string, string> = {
  soft: 'Hell & weich',
  natur: 'Natur & Holz',
  dunkel: 'Dunkel & edel',
  farbe: 'Farbe & Muster',
  klar: 'Klar & modern',
};
// Wie gut zwei Stilgruppen zusammengehen (gleich = 1, nicht genannt = 0,4)
const STIL_NAH: Record<string, number> = {
  'natur soft': 0.72, 'klar soft': 0.66, 'dunkel natur': 0.66, 'dunkel klar': 0.62, 'farbe soft': 0.56,
  'farbe natur': 0.52, 'farbe klar': 0.52, 'dunkel farbe': 0.5, 'dunkel soft': 0.46, 'klar natur': 0.46,
};

const SPALTEN = 20;
const HOEHE = 18; // in u
const GRENZE = 9.5; // obere / untere Bereiche

/** So liegt ein Teil in der verschlüsselten Datei (scripts/wohnen-daten.mjs). */
export type WohnRoh = {
  id: string; art: string; bereich: string; bild: string; titel: string; marke: string; preis: string; alt: string; farbe: string;
  c1: string; c2: string; anteil: number; L: number; chroma: number; hue: number; warm: number;
  stil: string; stoff: string[]; lage: number;
  /** Wo das Teil im Foto steht: links, oben, rechts, unten als Anteil 0…1. */
  box?: number[];
};
export type WohnRaumRoh = { id: string; titel: string; bild: string; w: number; h: number; oben: number; teile: { id: string; x: number; y: number }[] };
export type WohnPaket = { stand: string; haendler: string; basis: string; cdn: string; raumCdn?: string; teile: WohnRoh[]; raeume?: WohnRaumRoh[] };

/** Karten und Raumfotos zuschneiden (nur Vorschau, siehe oben). false = alle Fotos ganz, 3:4. */
export const ZUSCHNITT = true;

/** Woher die Teile stammen (für die Quellenzeile in der Einzelansicht). Gesetzt von fuelleWohnen(). */
export const WOHN_QUELLE = { haendler: '', stand: '' };

/**
 * Raumfotos auf der Stöber-Wand (11.12.2026, erster Vorschlag, ersetzt die Texttafeln): breite Kacheln,
 * zwei Spalten breit (ab Tablet drei). Rundherum hängen die Teile, die auf dem Foto zu sehen sind (lib/motor/layout.ts).
 * Lage: [Raum, Spalte, ungefähre Oberkante in u]. Der erste hängt am Start in der Mitte der Wand.
 */
const FOTO_ORTE: [string, number, number][] = [
  ['raum-2', 9, 8.5],
  ['raum-3', 2, 2.0], ['raum-9', 6, 5.4], // bei Sofas & Sessel
  ['raum-4', 13, 1.8], ['raum-7', 17, 5.0], // bei Tische & Sideboards
  ['raum-8', 2, 9.8], ['raum-6', 5, 14.2], ['raum-10', 10, 14.8], // bei Licht & Deko
  ['raum-5', 13, 11.6], ['raum-1', 16, 15.2], // bei Unter den Füßen
];
/** Sichtbarer Anteil der Fotohöhe in der breiten Kachel (3:2 aus einem 3:4-Foto). Ohne Zuschnitt hängt das ganze Foto hochkant. */
const FOTO_ANTEIL = 0.5;

function einschuebe(raeume: Raum[]): Einschub[] {
  // Handy: zwei Spalten breit (passt mit einer Karte daneben auf den Bildschirm). Ab Tablet drei Spalten, damit das Foto der Blickfang ist.
  // Die Wand wird erst im Browser gebaut (Daten kommen aus dem Tor), deshalb darf die Breite vom Bildschirm abhängen.
  const spalten = typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches ? 3 : 2;
  const breite = spalten + (spalten - 1) * 0.1; // Spalten plus Fugen
  return FOTO_ORTE.flatMap(([id, spalte, y]): Einschub[] => {
    const r = raeume.find((x) => x.id === id);
    if (!r) return [];
    return [{ id: `foto-${id}`, art: 'raum', raum: id, spalte, y, breite: spalten, hoehe: (breite * r.h * (ZUSCHNITT ? FOTO_ANTEIL : 1)) / r.w, titel: r.titel }];
  });
}

/** Kartenformat je Teil: flache Teile (Sofa, Couchtisch) quer, mittlere quadratisch, hohe (Leuchte, Teppich) das ganze Foto. */
function format(box?: number[]): Pick<Teil, 'w' | 'h' | 'fokus'> {
  if (!ZUSCHNITT || !box || box.length < 4) return { w: 3, h: 4 };
  const hoch = box[3] - box[1], mitte = (box[1] + box[3]) / 2;
  const anteil = hoch <= 0.44 ? 0.5625 : hoch <= 0.64 ? 0.75 : 1; // sichtbarer Anteil der Fotohöhe: 4:3 quer, 1:1 oder alles
  if (anteil === 1) return { w: 3, h: 4 };
  const oben = Math.max(0, Math.min(1 - anteil, mitte - anteil / 2));
  return { ...(anteil < 0.6 ? { w: 4, h: 3 } : { w: 1, h: 1 }), fokus: Math.round((oben / (1 - anteil)) * 100) };
}

export const WOHNEN: Welt = {
  slug: 'wohnen',
  pfad: WOHNEN_PFAD,
  status: 'da',
  kurz: 'Wohnen',
  name: 'Livingcrush Wohnen',
  claim: 'Find your living crush',
  beschreibung: 'Sofas, Sessel, Tische, Leuchten und Teppiche, die zusammenpassen.',
  marke: { wort: 'livingcrush', logo: '/logo/livingcrush-weiss.svg', farbe: '#013d2c' },
  akzent: '#c6915d', // Eiche, gemeinsamer Akzent aller Welten
  aufAkzent: '#21170d',
  // Wandtöne 16.12.2026: dunkle Grüntöne rund um Royal Green (erster Vorschlag)
  bereiche: [
    { slug: 'sofas-sessel', name: 'Sofas & Sessel', farbe: '#02412f' },
    { slug: 'tische', name: 'Tische & Sideboards', farbe: '#0b3a2a' },
    { slug: 'licht-deko', name: 'Licht & Deko', farbe: '#11432f' },
    { slug: 'teppiche', name: 'Unter den Füßen', farbe: '#013a33' },
  ],
  bereichWort: 'Bereich',
  teilWort: 'Teil',
  einheit: { handy: 132, desktop: 184, kombiHandy: 104 }, // Möbelfotos brauchen etwas mehr Platz als Poster; Kombi-Wand auf dem Handy mit mehr Überblick
  plan: {
    spalten: SPALTEN,
    hoehe: HOEHE,
    // 4 Blöcke, Größe ungefähr nach Anzahl der Teile. In der Mitte treffen sich alle vier, dort startet die Wand.
    regionen: [
      { bereich: 'sofas-sessel', c0: 0, c1: 9, y0: 0, y1: GRENZE },
      { bereich: 'tische', c0: 10, c1: 19, y0: 0, y1: GRENZE },
      { bereich: 'licht-deko', c0: 0, c1: 11, y0: GRENZE, y1: HOEHE },
      { bereich: 'teppiche', c0: 12, c1: 19, y0: GRENZE, y1: HOEHE },
    ],
    start: { spalte: 10, y: 9.2, einschub: `foto-${FOTO_ORTE[0][0]}` }, // mittig auf dem ersten Raumfoto
    seed: 20261211,
    randMischung: 0.25,
  },
  einschuebe: [], // Raumfotos, kommen wie die Teile im Browser über fuelleWohnen()
  raeume: [],
  teile: [], // kommen im Browser über fuelleWohnen()
  // Vorschau: keine eigene Seite je Teil (Daten sind verschlüsselt), die Einzelansicht öffnet auf der Wand
  teilPfad: (t) => `${WOHNEN_PFAD}?teil=${t.slug}`,
  stilNaehe: (a, b) => (a === b ? 1 : STIL_NAH[[a, b].sort().join(' ')] ?? 0.4),
  // Kombi-Wand: zuerst je Art das Teil, das am besten passt (bester Teppich, bester Couchtisch …),
  // danach alles andere nach Passung. Andere Sofas zu einem Sofa sind Alternativen und rücken etwas nach außen.
  kombiReihe: (anker, sortiert) => {
    const gesehen = new Set([anker.art]);
    const beste: typeof sortiert = [];
    const rest: typeof sortiert = [];
    for (const e of sortiert) {
      if (gesehen.has(e.teil.art)) rest.push(e);
      else {
        gesehen.add(e.teil.art);
        beste.push(e);
      }
    }
    const rang = (e: (typeof sortiert)[number]) => e.wert - (e.teil.art === anker.art ? 0.06 : 0);
    return [...beste, ...rest.sort((a, b) => rang(b) - rang(a))];
  },
  kombiTop: 9,
  funktionen: { anker: 'tipp', teilSeite: false, bilderNachladen: true, heranwandern: false, ar: false, wandset: false, quiz: false, drop: false, zufall: false, beliebt: false },
  texte: {
    hinweis: 'Wand ziehen · Teil antippen',
    wandLabel: 'Möbelwand. Mit Pfeiltasten verschieben, mit Tab durch die Teile. Ein Teil auswählen sortiert die Wand danach, was dazu passt.',
    ankerChip: 'Passend zu',
    ankerToast: 'Jetzt hängt nah dran, was dazu passt.',
  },
};

/** Hängt die ausgepackten Teile in die Welt ein. Danach kann die Wand gebaut werden. */
export function fuelleWohnen(p: WohnPaket) {
  WOHN_QUELLE.haendler = p.haendler;
  WOHN_QUELLE.stand = p.stand;
  WOHNEN.teile = p.teile.map(
    (t): Teil => ({
      id: t.id,
      slug: t.id,
      titel: t.titel,
      bereich: t.bereich,
      art: t.art,
      alt: `${t.art}: ${t.titel}`,
      ...format(t.box),
      klein: `${p.cdn}${t.bild}?width=360`,
      gross: `${p.cdn}${t.bild}?width=900`,
      profil: { c1: hex(t.c1), c2: hex(t.c2), anteil: t.anteil, L: t.L, chroma: t.chroma, hue: t.hue, warm: t.warm, stil: t.stil, stoff: t.stoff, lage: t.lage },
      marke: t.marke,
      preis: t.preis,
      preisAlt: t.alt || undefined,
      farbwort: t.farbe,
      url: `${p.basis}${t.id}.html`,
    }),
  );
  WOHNEN.raeume = (p.raeume ?? []).map(
    (r): Raum => ({ ...r, bild: `${p.raumCdn}${r.bild}?w=640&fm=webp&q=74`, gross: `${p.raumCdn}${r.bild}?w=1200&fm=webp&q=78`, oben: ZUSCHNITT ? r.oben : 0 }),
  );
  WOHNEN.einschuebe = einschuebe(WOHNEN.raeume);
}
