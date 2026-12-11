/**
 * Welt „An der Wand“: Poster und Wanddeko.
 * Alles, was diese Welt ausmacht, steht hier. Der Motor (lib/motor/) bleibt für alle Welten gleich.
 */
import farben from '@/data/farben-wand.json';
import { MOTIVE, STILWELTEN } from '@/lib/daten';
import { EINSCHUEBE } from '@/lib/einschuebe';
import { profilAusText } from '@/lib/motor/passung';
import type { Teil, Welt } from '@/lib/motor/typen';
import type { Motiv } from '@/lib/typen';

import { WAND_PFAD, motivPfad } from './pfade';

export { QUIZ_PFAD, WANDSET_PFAD, WAND_PFAD, motivPfad, stilPfad } from './pfade';

// Wandton je Stilwelt (Pastell-Blöcke, 9.12.)
const WANDTON: Record<string, string> = {
  signaltypografie: '#f4d9de', // hellrosa
  'raster-und-rhythmus': '#d3ecdf', // mint
  'schnitt-und-korn': '#d8e3f2', // hellblau
  'aperitif-und-absurdes': '#f4e8c8', // vanille
  'pigment-und-papier': '#e8dbef', // flieder
};

const HOEHE = 22.5; // in u, ≈ 3 Handy-Bildschirme

/** Poster als Teile des Motors. Ein Teil ist zugleich ein Motiv (gleiche id, slug, Maße). */
export const WAND_TEILE: (Teil & Motiv)[] = MOTIVE.map((m) => ({
  ...m,
  bereich: m.stil,
  art: m.format,
  klein: `/motive/klein/${m.id}.webp`,
  gross: `/motive/gross/${m.id}.webp`,
  profil: (farben as Record<string, string>)[m.id] ? profilAusText((farben as Record<string, string>)[m.id], m.stil) : undefined,
}));

export const WAND: Welt = {
  slug: 'wand',
  pfad: WAND_PFAD,
  status: 'da',
  kurz: 'Wand',
  name: 'An der Wand',
  claim: 'Find your wall crush',
  beschreibung: 'Eine Wand voller Poster und Kunstdrucke. Ziehen, entdecken, verlieben.',
  akzent: '#d9126f', // Pink, 4,9:1 mit Weiß
  aufAkzent: '#ffffff',
  bereiche: STILWELTEN.map((s) => ({ ...s, farbe: WANDTON[s.slug] })),
  bereichWort: 'Stilwelt',
  teilWort: 'Motiv',
  plan: {
    spalten: 25,
    hoehe: HOEHE,
    // 5 Blöcke. In der Mitte (Spalte 11, y ≈ 9,5) treffen vier Stilwelten aufeinander, dort startet die Wand.
    regionen: [
      { bereich: 'signaltypografie', c0: 0, c1: 10, y0: 0, y1: 11 },
      { bereich: 'raster-und-rhythmus', c0: 11, c1: 24, y0: 0, y1: 8 },
      { bereich: 'schnitt-und-korn', c0: 0, c1: 10, y0: 11, y1: HOEHE },
      { bereich: 'aperitif-und-absurdes', c0: 11, c1: 17, y0: 8, y1: HOEHE },
      { bereich: 'pigment-und-papier', c0: 18, c1: 24, y0: 8, y1: HOEHE },
    ],
    start: { spalte: 11, y: 9.5 },
    seed: 20261208,
    randMischung: 0.3,
  },
  einschuebe: EINSCHUEBE,
  teile: WAND_TEILE,
  teilPfad: (t) => motivPfad(t.slug),
  // Gleiche Stilwelt passt am besten, die Nachbarn in der Reihenfolge der Stilwelten etwas weniger
  stilNaehe: (a, b) => {
    if (a === b) return 1;
    const i = STILWELTEN.findIndex((s) => s.slug === a), j = STILWELTEN.findIndex((s) => s.slug === b);
    if (i < 0 || j < 0) return 0.4;
    const d = Math.abs(i - j);
    return Math.min(d, STILWELTEN.length - d) === 1 ? 0.6 : 0.4;
  },
  funktionen: { anker: 'ansicht', teilSeite: true, bilderNachladen: false, heranwandern: true, ar: true, wandset: true, quiz: true, drop: true, zufall: true, beliebt: true },
  texte: {
    hinweis: 'Wand ziehen · Motiv antippen',
    wandLabel: 'Bilderwand. Mit Pfeiltasten verschieben, mit Tab durch die Motive.',
    ankerChip: 'Sortiert nach',
  },
};
