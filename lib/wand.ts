/**
 * Layout der Bilderwand. Wird einmal deterministisch berechnet (fester Seed),
 * damit Server-HTML und Browser identisch sind.
 *
 * Alle Maße sind in "Einheiten" u = Kartenbreite. Die CSS-Variable --u setzt
 * die echte Breite (104px Handy, 160px Desktop), die Fuge ist 0,1 u
 * (≈ 10px Handy, 16px Desktop).
 */
import { MOTIVE, STILWELTEN } from './daten';
import type { Motiv } from './typen';

export const FUGE = 0.1; // in u
export const SPALTEN_PRO_STIL = 5;
export const SPALTEN = SPALTEN_PRO_STIL * STILWELTEN.length; // 25
export const WAND_HOEHE = 22.5; // in u, ≈ 3 Handy-Bildschirme
export const WAND_BREITE = SPALTEN * (1 + FUGE) + FUGE; // in u
const MIN_ABSTAND = 3.2; // in u, ≈ 330px Handy / 510px Desktop
const VERSATZ = [0, -0.35, -0.7, -0.15, -0.55]; // Spaltenstart versetzt

export type Karte = {
  key: string;
  motiv: Motiv;
  x: number; // u
  y: number; // u
  h: number; // u (Breite ist immer 1)
  stil: string; // Stilwelt der Region, in der die Karte liegt
};

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function berechne(): Karte[] {
  const r = rng(20261208);
  const karten: Karte[] = [];
  const orte: Record<string, { x: number; y: number }[]> = {};
  const poolVon = (stil: string) => MOTIVE.filter((m) => m.stil === stil);

  for (let s = 0; s < SPALTEN; s++) {
    const region = Math.floor(s / SPALTEN_PRO_STIL);
    const posInRegion = s % SPALTEN_PRO_STIL;
    const x = FUGE + s * (1 + FUGE);
    let y = VERSATZ[s % VERSATZ.length] - 0.2;
    let n = 0;
    while (y < WAND_HOEHE) {
      // Ränder der Region: ~35 % gemischte Karten aus der Nachbar-Stilwelt (gesamt ≈ 15 %)
      let stilIdx = region;
      if (posInRegion === 0 && region > 0 && r() < 0.35) stilIdx = region - 1;
      if (posInRegion === SPALTEN_PRO_STIL - 1 && region < STILWELTEN.length - 1 && r() < 0.35) stilIdx = region + 1;
      const pool = poolVon(STILWELTEN[stilIdx].slug);
      // Motiv wählen, das den größten Abstand zu seinen bisherigen Vorkommen hat
      let best: Motiv = pool[0];
      let bestScore = -1;
      for (const m of pool) {
        const h = 1 / (m.w / m.h);
        const cx = x + 0.5;
        const cy = y + h / 2;
        let d = 99;
        for (const o of orte[m.id] ?? []) d = Math.min(d, Math.hypot(o.x - cx, o.y - cy));
        // Gleiches Format nicht direkt untereinander
        const vorher = karten[karten.length - 1];
        const formatStrafe = n > 0 && vorher && vorher.motiv.format === m.format ? 0.6 : 0;
        const score = Math.min(d, MIN_ABSTAND * 1.6) - formatStrafe + r() * 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      const h = best.h / best.w;
      (orte[best.id] ??= []).push({ x: x + 0.5, y: y + h / 2 });
      karten.push({ key: `${s}-${n}`, motiv: best, x, y, h, stil: STILWELTEN[region].slug });
      y += h + FUGE;
      n++;
    }
  }
  return karten;
}

export const KARTEN: Karte[] = berechne();

/** Startpunkt (Mitte des Bildschirms) in u. Von Hand gesetzt. */
export function startpunkt(stil?: string): { x: number; y: number } {
  if (stil) {
    const i = STILWELTEN.findIndex((s) => s.slug === stil);
    if (i >= 0) return { x: (i + 0.5) * SPALTEN_PRO_STIL * (1 + FUGE) + FUGE, y: WAND_HOEHE * 0.42 };
  }
  // Startseite: Grenze Aperitif | Raster, dort treffen 3 Stilwelten aufeinander
  return { x: 3 * SPALTEN_PRO_STIL * (1 + FUGE) - 0.3, y: WAND_HOEHE * 0.45 };
}

/** Karte eines Motivs, die dem Startpunkt am nächsten liegt. */
export function karteNaheStart(slug: string): Karte | undefined {
  const s = startpunkt();
  let best: Karte | undefined;
  let bd = Infinity;
  for (const k of KARTEN) {
    if (k.motiv.slug !== slug) continue;
    const d = Math.hypot(k.x - s.x, k.y - s.y);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

/** Mittelpunkt der Karte eines Motivs, die dem Startpunkt am nächsten liegt. */
export function punktFuerMotiv(slug: string): { x: number; y: number } | undefined {
  const s = startpunkt();
  let best: Karte | undefined;
  let bd = Infinity;
  for (const k of KARTEN) {
    if (k.motiv.slug !== slug) continue;
    const d = Math.hypot(k.x - s.x, k.y - s.y);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best ? { x: best.x + 0.5, y: best.y + best.h / 2 } : undefined;
}

/** Stilwelt-Zonen (Spaltenbereiche) für Wandton, Namen und Mini-Karte. In u. */
export const ZONEN = STILWELTEN.map((s, i) => ({
  stil: s.slug,
  name: s.name,
  x0: i * SPALTEN_PRO_STIL * (1 + FUGE),
  x1: (i + 1) * SPALTEN_PRO_STIL * (1 + FUGE) + FUGE,
}));
export const zoneBei = (xU: number) => ZONEN[Math.max(0, Math.min(ZONEN.length - 1, Math.floor(xU / (SPALTEN_PRO_STIL * (1 + FUGE)))))];
