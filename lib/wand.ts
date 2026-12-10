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
import { EINSCHUEBE, type Einschub } from './einschuebe';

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

/** Einschub (Text, Riss, Rückwand, Abdruck) nach dem Layout: echte Lage in u. Siehe lib/einschuebe.ts. */
export type Luecke = Einschub & {
  x: number; // u
  y0: number; // u, Oberkante
  y1: number; // u, Unterkante
  w: number; // u
  c0: number;
  c1: number;
  stilHier: string; // Stilwelt, in der der Einschub liegt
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

/**
 * Stilwelt-Bereiche als Blöcke (erster Vorschlag, 9.12.): 5 Rechtecke in Spalten (c0..c1 inklusive) und u (y0..y1).
 * In der Mitte (Spalte 11, y ≈ 9,5) treffen vier Stilwelten aufeinander, dort startet die Wand.
 */
export const REGIONEN = [
  { stil: 'signaltypografie', c0: 0, c1: 10, y0: 0, y1: 11, farbe: '#f4d9de' }, // hellrosa
  { stil: 'raster-und-rhythmus', c0: 11, c1: 24, y0: 0, y1: 8, farbe: '#d3ecdf' }, // mint
  { stil: 'schnitt-und-korn', c0: 0, c1: 10, y0: 11, y1: WAND_HOEHE, farbe: '#d8e3f2' }, // hellblau
  { stil: 'aperitif-und-absurdes', c0: 11, c1: 17, y0: 8, y1: WAND_HOEHE, farbe: '#f4e8c8' }, // vanille
  { stil: 'pigment-und-papier', c0: 18, c1: 24, y0: 8, y1: WAND_HOEHE, farbe: '#e8dbef' }, // flieder
];
const regionBei = (c: number, y: number) =>
  REGIONEN.find((r) => c >= r.c0 && c <= r.c1 && y >= r.y0 && y < r.y1) ?? REGIONEN[REGIONEN.length - 1];
export const farbeVon = (stil: string) => REGIONEN.find((r) => r.stil === stil)?.farbe ?? 'transparent';

function berechne(): { karten: Karte[]; luecken: Luecke[] } {
  const r = rng(20261208);
  const karten: Karte[] = [];
  const orte: Record<string, { x: number; y: number }[]> = {};
  const poolVon = (stil: string) => MOTIVE.filter((m) => m.stil === stil);
  const luecken: (Luecke & { fix: boolean })[] = EINSCHUEBE.map((e) => {
    const c0 = Math.max(0, Math.min(SPALTEN - e.breite, Math.round(e.spalte)));
    return {
      ...e, c0, c1: c0 + e.breite - 1,
      x: FUGE + c0 * (1 + FUGE), w: e.breite + (e.breite - 1) * FUGE,
      y0: e.y, y1: e.y + e.hoehe, stilHier: '', fix: false,
    };
  });
  const GROESSTE = Math.max(...MOTIVE.map((m) => m.h / m.w));

  for (let s = 0; s < SPALTEN; s++) {
    const x = FUGE + s * (1 + FUGE);
    let y = VERSATZ[s % VERSATZ.length] - 0.2;
    let n = 0;
    while (y < WAND_HOEHE) {
      // Einschub im Weg? Karten enden spätestens eine Fuge über ihm und gehen eine Fuge darunter weiter.
      const loch = luecken.filter((l) => s >= l.c0 && s <= l.c1 && l.y1 > y).sort((a, b) => a.y0 - b.y0)[0];
      let maxH = Infinity;
      if (loch) {
        const platz = loch.y0 - FUGE - y;
        if (platz < GROESSTE) {
          if (!loch.fix && s === loch.c0) {
            // Erste Spalte des Einschubs: Einschub rückt direkt unter die Karte darüber
            loch.y0 = Math.max(0, y);
            loch.y1 = loch.y0 + loch.hoehe;
          }
          loch.fix = true;
          maxH = loch.y0 - FUGE - y;
          if (maxH < 0.6) {
            y = loch.y1 + FUGE;
            continue;
          }
        }
      }
      const cy = y + 0.7;
      const reg = regionBei(s, cy);
      // Ränder: ~30 % Karten aus der Nachbar-Stilwelt, damit die Bereiche weich ineinander laufen
      let stilSlug = reg.stil;
      const umfeld = [s > 0 ? regionBei(s - 1, cy) : reg, s < SPALTEN - 1 ? regionBei(s + 1, cy) : reg, cy > 1 ? regionBei(s, cy - 1) : reg, cy < WAND_HOEHE - 1 ? regionBei(s, cy + 1) : reg];
      const nachbarn = umfeld.filter((n2) => n2.stil !== reg.stil);
      if (nachbarn.length && r() < 0.3) stilSlug = nachbarn[Math.floor(r() * nachbarn.length)].stil;
      const stilIdx = STILWELTEN.findIndex((x2) => x2.slug === stilSlug);
      const pool = poolVon(STILWELTEN[stilIdx].slug);
      // Motiv wählen, das den größten Abstand zu seinen bisherigen Vorkommen hat
      let best: Motiv | undefined;
      let bestScore = -Infinity;
      for (const m of pool) {
        const h = 1 / (m.w / m.h);
        if (h > maxH + 1e-6) continue;
        const cx = x + 0.5;
        const cy = y + h / 2;
        let d = 99;
        for (const o of orte[m.id] ?? []) d = Math.min(d, Math.hypot(o.x - cx, o.y - cy));
        // Gleiches Format nicht direkt untereinander
        const vorher = karten[karten.length - 1];
        const formatStrafe = n > 0 && vorher && vorher.motiv.format === m.format ? 0.6 : 0;
        // Vor einem Einschub: Lücke darüber möglichst klein halten
        const fuellStrafe = maxH < Infinity ? (maxH - h) * 6 : 0;
        const score = Math.min(d, MIN_ABSTAND * 1.6) - formatStrafe - fuellStrafe + r() * 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      if (!best) {
        // Kein Motiv passt vor den Einschub (nur möglich, wenn ein Stil kein Querformat hat): darunter weiter
        y = loch ? loch.y1 + FUGE : WAND_HOEHE;
        continue;
      }
      const h = best.h / best.w;
      (orte[best.id] ??= []).push({ x: x + 0.5, y: y + h / 2 });
      karten.push({ key: `${s}-${n}`, motiv: best, x, y, h, stil: reg.stil });
      y += h + FUGE;
      n++;
    }
  }
  for (const l of luecken) l.stilHier = regionBei(l.c0, (l.y0 + l.y1) / 2).stil;
  return { karten, luecken: luecken.map(({ fix: _f, ...l }) => l) };
}

const LAYOUT = berechne();
export const KARTEN: Karte[] = LAYOUT.karten;

const spX = (c: number) => FUGE + c * (1 + FUGE); // linke Kante einer Spalte in u

/** Startpunkt (Mitte des Bildschirms) in u. */
export function startpunkt(stil?: string): { x: number; y: number } {
  const reg = stil ? REGIONEN.find((r) => r.stil === stil) : undefined;
  if (reg) return { x: (spX(reg.c0) + spX(reg.c1) + 1) / 2, y: Math.min(reg.y0 + 4, (reg.y0 + reg.y1) / 2) };
  // Startseite: hier treffen vier Stilwelten aufeinander
  return { x: spX(11) - FUGE / 2, y: 9.5 };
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

/** Hintergrundflächen je Stilwelt: folgen den Fugen zwischen den Karten (Stufenkante statt harter Linie). In u. */
export const FLAECHEN = (() => {
  const out: { x: number; y: number; w: number; h: number; farbe: string }[] = [];
  for (let s = 0; s < SPALTEN; s++) {
    const spalte = KARTEN.filter((k) => k.key.startsWith(`${s}-`)).sort((a, b) => a.y - b.y);
    const x0 = s === 0 ? 0 : spX(s) - FUGE / 2;
    const x1 = s === SPALTEN - 1 ? WAND_BREITE : spX(s) + 1 + FUGE / 2;
    let laufend: { y: number; stil: string } | null = null;
    spalte.forEach((k, i) => {
      const reg = regionBei(s, k.y + k.h / 2).stil; // Fläche nach Region, nicht nach gemischter Karte
      const oben = i === 0 ? 0 : (spalte[i - 1].y + spalte[i - 1].h + k.y) / 2;
      if (!laufend) laufend = { y: oben, stil: reg };
      else if (laufend.stil !== reg) {
        out.push({ x: x0, y: laufend.y, w: x1 - x0, h: oben - laufend.y, farbe: farbeVon(laufend.stil) });
        laufend = { y: oben, stil: reg };
      }
    });
    if (laufend) {
      const l = laufend as { y: number; stil: string };
      out.push({ x: x0, y: l.y, w: x1 - x0, h: WAND_HOEHE - l.y, farbe: farbeVon(l.stil) });
    }
  }
  return out;
})();

/** Namensschilder je Stilwelt (oben mittig im Bereich). In u. */
export const NAMENSSCHILDER = REGIONEN.map((r) => ({
  stil: r.stil,
  name: STILWELTEN.find((s) => s.slug === r.stil)!.name,
  x: (spX(r.c0) + spX(r.c1) + 1) / 2,
  y: r.y0 + (r.y0 === 0 ? 0.35 : 0.6),
}));

const PFEILE = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
const RICHTUNGEN = ['rechts', 'rechts unten', 'unten', 'links unten', 'links', 'links oben', 'oben', 'rechts oben'];

export type EinschubZeile = { text: string; ziel?: string; pfeil?: string };
export type EinschubFertig = Omit<Luecke, 'zeilen'> & { zeilen: EinschubZeile[] };

/** Einschübe mit fertigen Texten: Pfeil und {richtung} zeigen vom Einschub zur Ziel-Stilwelt. */
export const EINSCHUB_LISTE: EinschubFertig[] = LAYOUT.luecken.map((l) => {
  const mx = l.x + l.w / 2, my = (l.y0 + l.y1) / 2;
  return {
    ...l,
    zeilen: (l.zeilen ?? []).map((z) => {
      if (!z.ziel) return { text: z.text ?? '' };
      const p = startpunkt(z.ziel);
      const winkel = Math.atan2(p.y - my, p.x - mx); // y nach unten
      const i = ((Math.round(winkel / (Math.PI / 4)) % 8) + 8) % 8;
      const name = STILWELTEN.find((s) => s.slug === z.ziel)?.name ?? z.ziel;
      return { text: (z.text ?? name).replace('{richtung}', RICHTUNGEN[i]), ziel: z.ziel, pfeil: PFEILE[i] };
    }),
  };
});
