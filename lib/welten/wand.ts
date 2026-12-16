/**
 * Welt „An der Wand“: Poster und Wanddeko.
 * Alles, was diese Welt ausmacht, steht hier. Der Motor (lib/motor/) bleibt für alle Welten gleich.
 */
import farben from '@/data/farben-wand.json';
import { MOTIVE, STILWELTEN } from '@/lib/daten';
import { FOTO_ORTE } from '@/lib/einschuebe';
import { profilAusText } from '@/lib/motor/passung';
import type { Einschub, Raum, Teil, Welt } from '@/lib/motor/typen';
import { RAUMGRUPPEN } from '@/lib/raeume';
import type { Motiv } from '@/lib/typen';

import { WAND_PFAD, motivPfad } from './pfade';

export { QUIZ_PFAD, WANDSET_PFAD, WAND_PFAD, motivPfad, stilPfad } from './pfade';

// Wandton je Stilwelt (Pastell-Blöcke, 9.12.)
// 16.12.2026: dunkle Töne rund um Wallcrush-Aubergine statt Pastell (erster Vorschlag)
const WANDTON: Record<string, string> = {
  signaltypografie: '#4b1931', // Aubergine-rosé
  'raster-und-rhythmus': '#35203c', // Pflaume
  'schnitt-und-korn': '#2e1830', // tief
  'aperitif-und-absurdes': '#4d2131', // Wein
  'pigment-und-papier': '#3e1c2d', // Erde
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

// Raumfotos mit Poster (lib/einschuebe.ts): eigene Fotos, 4:5. Die Kachel ist zwei Spalten breit und zeigt einen 3:2-Ausschnitt um das Poster.
const FOTO = { w: 1120, h: 1400, kachelB: 2.1, kachelH: 1.4, posterKanteCm: 70 };
const FOTO_ANTEIL = (FOTO.kachelH / FOTO.kachelB) * (FOTO.w / FOTO.h); // sichtbarer Anteil der Fotohöhe
const ALLE_RAEUME = RAUMGRUPPEN.flatMap((g) => g.varianten);
const WAND_RAEUME: Raum[] = [];
const WAND_EINSCHUEBE: Einschub[] = [];
for (const o of FOTO_ORTE) {
  const r = ALLE_RAEUME.find((x) => x.foto === `/raeume/${o.raum}.webp`);
  const hoch = WAND_TEILE.filter((t) => t.bereich === o.stil && t.h > t.w);
  const poster = hoch[o.nr % Math.max(1, hoch.length)];
  if (!r || !poster) continue;
  // Größe wie in der Motivansicht „Im Raum“: lange Kante in cm, umgerechnet auf die Wandbreite des Fotos
  const bCm = FOTO.posterKanteCm * (poster.w / poster.h);
  const hProzent = (FOTO.posterKanteCm * 100) / (r.wandBreiteCm * (FOTO.h / FOTO.w));
  const oben = Math.max(0, Math.min(1 - FOTO_ANTEIL, (r.unterkanteY - hProzent) / 100 - 0.055));
  WAND_RAEUME.push({
    id: o.id, titel: r.name, bild: r.foto, gross: r.foto, w: FOTO.w, h: FOTO.h, oben, teile: [],
    haengt: { id: poster.id, mitteX: r.mitteX, unterkanteY: r.unterkanteY, breite: (bCm * 100) / r.wandBreiteCm },
  });
  WAND_EINSCHUEBE.push({ id: `foto-${o.id}`, art: 'raum', raum: o.id, spalte: o.spalte, y: o.y, breite: 2, hoehe: FOTO.kachelH, titel: r.name });
}

export const WAND: Welt = {
  slug: 'wand',
  pfad: WAND_PFAD,
  status: 'da',
  kurz: 'Wall',
  name: 'Wallcrush',
  claim: 'Find your wall crush',
  beschreibung: 'Eine Wand voller Poster und Kunstdrucke. Ziehen, entdecken, verlieben.',
  marke: { wort: 'wallcrush', logo: '/logo/wallcrush-weiss.svg', farbe: '#4a1c33' },
  akzent: '#c6915d', // Eiche, gemeinsamer Akzent aller Welten
  aufAkzent: '#21170d',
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
    start: { spalte: 11, y: 9.5, einschub: 'foto-start' }, // mittig auf dem Raumfoto am Start
    seed: 20261208,
    randMischung: 0.3,
  },
  einschuebe: WAND_EINSCHUEBE,
  raeume: WAND_RAEUME,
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
