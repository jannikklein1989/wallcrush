/**
 * Welt „Im Wohnzimmer“: Möbel inklusive Teppiche („Unter den Füßen“ startet als Bereich dieser Welt).
 *
 * VORSCHAU (Schritt 2, 11.12.2026, erster Vorschlag): Die Teile sind Testdaten eines Händlers (Westwing) und
 * liegen nur verschlüsselt im Repo (public/daten/wohnen.enc, gepackt mit scripts/wohnen-daten.mjs). Sie werden
 * erst im Browser mit dem Code aus dem Vorschau-Link ausgepackt (components/welten/wohnen.tsx) und dann hier
 * mit fuelleWohnen() eingehängt. Mit einem echten Händler-Feed (nach Freigabe) wird daraus eine normale Liste
 * wie in der Welt „An der Wand“.
 *
 * Bilder: die Originalfotos des Händlers, unverändert und direkt von dessen Bildserver (kein Freisteller,
 * kein Zuschnitt). Alle Fotos sind 3:4 hochkant.
 */
import { hex } from '@/lib/motor/passung';
import type { Einschub, Teil, Welt } from '@/lib/motor/typen';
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
};
export type WohnPaket = { stand: string; haendler: string; basis: string; cdn: string; teile: WohnRoh[] };

/** Woher die Teile stammen (für die Quellenzeile in der Einzelansicht). Gesetzt von fuelleWohnen(). */
export const WOHN_QUELLE = { haendler: '', stand: '' };

// Wegweiser und Tafeln auf der Wand. Tonalität wie in der Wand-Welt: trocken, kurz, deutsch.
const EINSCHUEBE: Einschub[] = [
  {
    id: 'start', art: 'text', spalte: 9, y: 10.3, breite: 2, hoehe: 2,
    etikett: 'Find your sofa crush', titel: 'Im Wohnzimmer',
    zeilen: [{ ziel: 'sofas-sessel' }, { ziel: 'tische' }, { ziel: 'licht-deko' }, { ziel: 'teppiche' }],
  },
  {
    id: 'sitz-weg', art: 'text', spalte: 3, y: 5.2, breite: 2, hoehe: 1.35,
    titel: 'Sitzt du gut?', zeilen: [{ text: 'Geh nach {richtung}, da fehlt noch was drunter.', ziel: 'teppiche' }],
  },
  {
    id: 'tisch-weg', art: 'text', spalte: 15, y: 3.4, breite: 2, hoehe: 1.35,
    titel: 'Zu dunkel?', zeilen: [{ text: 'Geh nach {richtung}, da geht das Licht an.', ziel: 'licht-deko' }],
  },
  {
    id: 'licht-weg', art: 'text', spalte: 4, y: 14.2, breite: 2, hoehe: 1.35,
    titel: 'Genug geleuchtet.', zeilen: [{ text: 'Geh nach {richtung} und setz dich.', ziel: 'sofas-sessel' }],
  },
];

export const WOHNEN: Welt = {
  slug: 'wohnen',
  pfad: WOHNEN_PFAD,
  status: 'da',
  kurz: 'Wohnen',
  name: 'Im Wohnzimmer',
  claim: 'Find your sofa crush',
  beschreibung: 'Sofas, Sessel, Tische, Leuchten und Teppiche, die zusammenpassen.',
  akzent: '#2447d8', // Kobaltblau, 6,9:1 mit Weiß (erster Vorschlag)
  aufAkzent: '#ffffff',
  // Wandtöne: erster Vorschlag, ruhiger als bei den Postern, weil die Produktfotos selbst hell sind
  bereiche: [
    { slug: 'sofas-sessel', name: 'Sofas & Sessel', farbe: '#dde4f3' }, // Eisblau
    { slug: 'tische', name: 'Tische & Sideboards', farbe: '#ece3d3' }, // Sand
    { slug: 'licht-deko', name: 'Licht & Deko', farbe: '#f2e8c4' }, // Vanille
    { slug: 'teppiche', name: 'Unter den Füßen', farbe: '#d9e8dc' }, // Salbei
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
    start: { spalte: 10, y: 9.2 },
    seed: 20261211,
    randMischung: 0.25,
  },
  einschuebe: EINSCHUEBE,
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
  funktionen: { anker: 'tipp', teilSeite: false, bilderNachladen: true, heranwandern: false, ar: false, wandset: false, quiz: false, drop: false, zufall: true, beliebt: false },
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
      w: 3,
      h: 4,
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
}
