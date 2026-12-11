/**
 * Passung: Wie gut passen zwei Teile zusammen? 0…1.
 * Übernommen aus der Kombi-Wand (Konzept-Vergleich, 11.12.2026): Farbe, Stilgruppe, Material, Preislage.
 * Fehlt ein Wert (Poster haben kein Material und keine Preislage), zählen die übrigen entsprechend mehr.
 */
import type { Profil, RGB, Teil } from './typen';

const GEWICHT = { farbe: 0.42, stil: 0.36, stoff: 0.12, preis: 0.1 };

export const hex = (s: string): RGB => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;

export function hsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

/** Profil aus zwei gemessenen Farben (siehe scripts/farben.mjs). */
export function profilAus(c1: RGB, c2: RGB, anteil: number, stil: string, mehr: Pick<Profil, 'stoff' | 'lage'> = {}): Profil {
  const h1 = hsl(c1), h2 = hsl(c2);
  const w1 = anteil, w2 = (1 - anteil) * 0.7;
  const bunt = (h: [number, number, number]) => h[1] * (1 - Math.abs(2 * h[2] - 1));
  const k1 = bunt(h1), k2 = bunt(h2), n = w1 + w2 || 1;
  const warmVon = (h: [number, number, number], k: number) => Math.cos(((h[0] - 40) * Math.PI) / 180) * k;
  return {
    c1, c2, anteil, stil,
    L: (h1[2] * w1 + h2[2] * w2) / n,
    chroma: (k1 * w1 + k2 * w2) / n,
    hue: k1 >= k2 * 0.8 ? h1[0] : h2[0],
    warm: (warmVon(h1, k1) * w1 + warmVon(h2, k2) * w2) / n,
    ...mehr,
  };
}

/** Profil aus der kompakten Schreibweise „hex6 hex6 anteil%“. */
export const profilAusText = (text: string, stil: string): Profil => {
  const [a, b, p] = text.split(' ');
  return profilAus(hex(a), hex(b), Number(p) / 100, stil);
};

const klemm = (v: number) => Math.max(0, Math.min(1, v));
const farbAbstand = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 441.7; // 0…1

/** Stützpunkte: Abstand im Farbkreis (Grad) → wie gut das zusammengeht. Gleicher Ton passt, Gegenfarbe auch, „knapp daneben“ beißt sich. */
const TON_KURVE: [number, number][] = [[0, 1], [20, 0.94], [70, 0.5], [110, 0.32], [150, 0.6], [180, 0.72]];
function tonNaehe(d: number): number {
  for (let i = 1; i < TON_KURVE.length; i++) {
    const [x0, y0] = TON_KURVE[i - 1], [x1, y1] = TON_KURVE[i];
    if (d <= x1) return y0 + ((y1 - y0) * (d - x0)) / (x1 - x0);
  }
  return TON_KURVE[TON_KURVE.length - 1][1];
}

function farbNaehe(a: Profil, b: Profil): number {
  const na = a.chroma < 0.1, nb = b.chroma < 0.1; // fast unbunt
  let f: number;
  if (na && nb) f = 1 - Math.min(1, Math.abs(a.L - b.L) * 0.55);
  else if (na || nb) f = 0.8 - Math.abs(a.L - b.L) * 0.15;
  else {
    let d = Math.abs(a.hue - b.hue) % 360;
    if (d > 180) d = 360 - d;
    f = tonNaehe(d) - Math.abs(a.L - b.L) * 0.22 - Math.abs(a.chroma - b.chroma) * 0.15;
  }
  // Farb-Echo: Die Hauptfarbe des einen taucht als Zweitfarbe im anderen auf (oder beide teilen die Zweitfarbe)
  const echo = 1 - Math.min(farbAbstand(a.c1, b.c2), farbAbstand(a.c2, b.c1), farbAbstand(a.c2, b.c2)) / 0.25;
  if (echo > 0) f += echo * 0.1;
  if (Math.sign(a.warm - 0.04) === Math.sign(b.warm - 0.04)) f += 0.04;
  return klemm(f);
}

export function passt(a: Profil, b: Profil, stilNaehe: (x: string, y: string) => number): number {
  let summe = GEWICHT.farbe * farbNaehe(a, b) + GEWICHT.stil * stilNaehe(a.stil, b.stil);
  let gewicht = GEWICHT.farbe + GEWICHT.stil;
  if (a.stoff && b.stoff) {
    summe += GEWICHT.stoff * (a.stoff.some((x) => b.stoff!.includes(x)) ? 1 : 0.45);
    gewicht += GEWICHT.stoff;
  }
  if (a.lage && b.lage) {
    summe += GEWICHT.preis * (1 - Math.min(1, Math.abs(Math.log10(a.lage / b.lage)) / 0.9));
    gewicht += GEWICHT.preis;
  }
  return summe / gewicht;
}

/** Alle Teile nach Passung zum Anker sortiert (beste zuerst), ohne den Anker selbst. wert = 0…1. */
export function sortiereNachPassung(anker: Teil, teile: Teil[], stilNaehe: (x: string, y: string) => number): { teil: Teil; wert: number }[] {
  if (!anker.profil) return teile.filter((t) => t.id !== anker.id).map((teil) => ({ teil, wert: 0 }));
  return teile
    .filter((t) => t.id !== anker.id)
    .map((teil) => ({ teil, wert: teil.profil ? passt(anker.profil!, teil.profil, stilNaehe) : 0 }))
    .sort((x, y) => y.wert - x.wert);
}
