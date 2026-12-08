/**
 * Anordnungen für ein Wandset aus 1–5 Motiven.
 * Liefert Rechtecke in einer gemeinsamen Einheit (Höhe 1 = Grundhöhe), y nach unten.
 * Die Darstellung skaliert das Ergebnis auf die Fläche bzw. auf echte Zentimeter (AR).
 */
import type { Motiv } from './typen';

export type Platz = { motiv: Motiv; x: number; y: number; w: number; h: number };
export type Anordnung = { id: string; name: string; plaetze: Platz[]; breite: number; hoehe: number };
const L = 0.12; // Lücke zwischen den Bildern

const r = (m: Motiv) => m.w / m.h;

function reihe(ms: Motiv[], hoehe: (m: Motiv) => number, ausrichtung: 'mitte' | 'oben', y0 = 0): Platz[] {
  let x = 0;
  const ps = ms.map((m) => {
    const h = hoehe(m);
    const p = { motiv: m, x, y: 0, w: h * r(m), h };
    x += p.w + L;
    return p;
  });
  const maxH = Math.max(...ps.map((p) => p.h));
  ps.forEach((p) => (p.y = y0 + (ausrichtung === 'mitte' ? (maxH - p.h) / 2 : 0)));
  return ps;
}

function rahmen(id: string, name: string, plaetze: Platz[]): Anordnung {
  const minX = Math.min(...plaetze.map((p) => p.x)), minY = Math.min(...plaetze.map((p) => p.y));
  plaetze.forEach((p) => { p.x -= minX; p.y -= minY; });
  return {
    id, name, plaetze,
    breite: Math.max(...plaetze.map((p) => p.x + p.w)),
    hoehe: Math.max(...plaetze.map((p) => p.y + p.h)),
  };
}

function zentriereZeilen(zeilen: Platz[][]): Platz[] {
  const breiten = zeilen.map((z) => Math.max(...z.map((p) => p.x + p.w)));
  const max = Math.max(...breiten);
  zeilen.forEach((z, i) => z.forEach((p) => (p.x += (max - breiten[i]) / 2)));
  return zeilen.flat();
}

export function anordnungen(ms: Motiv[]): Anordnung[] {
  const n = ms.length;
  if (n === 0) return [];
  if (n === 1) return [rahmen('einzeln', 'Einzeln', reihe(ms, () => 1, 'mitte'))];
  const liste: Anordnung[] = [];

  // 1) Mittellinie: alle in einer Reihe, gleiche Höhe, auf einer Mittelachse
  liste.push(rahmen('mittellinie', 'Mittellinie', reihe(ms, () => 1, 'mitte')));

  // 2) Oberkante: Hauptmotiv größer, alle an einer Oberkante
  liste.push(rahmen('oberkante', 'Oberkante', reihe(ms, (m) => (m === ms[0] ? 1.35 : 0.85), 'oben')));

  // 3) Zwei Reihen (ab 3 Bildern), Reihen zentriert
  if (n >= 3) {
    const k = Math.ceil(n / 2);
    const z1 = reihe(ms.slice(0, k), () => 1, 'mitte');
    const h1 = Math.max(...z1.map((p) => p.h));
    const z2 = reihe(ms.slice(k), () => 1, 'mitte', h1 + L);
    liste.push(rahmen('zwei-reihen', 'Zwei Reihen', zentriereZeilen([z1, z2])));
  }

  // 4) Salon: Hauptmotiv groß links, die übrigen gestapelt rechts in 1–2 Spalten
  {
    const haupt = ms[0];
    const rest = ms.slice(1);
    const hH = 2 + L;
    const plaetze: Platz[] = [{ motiv: haupt, x: 0, y: 0, w: hH * r(haupt), h: hH }];
    let x = plaetze[0].w + L;
    for (let s = 0; s < rest.length; s += 2) {
      const spalte = rest.slice(s, s + 2);
      // Höhe so wählen, dass die Spalte zusammen die Haupthöhe füllt
      const breite = spalte.length === 2 ? (hH - L) / (1 / r(spalte[0]) + 1 / r(spalte[1])) : Math.min(hH * r(spalte[0]), 1.4);
      let y = spalte.length === 2 ? 0 : (hH - breite / r(spalte[0])) / 2;
      spalte.forEach((m) => {
        const h = breite / r(m);
        plaetze.push({ motiv: m, x, y, w: breite, h });
        y += h + L;
      });
      x += breite + L;
    }
    liste.push(rahmen('salon', 'Salon', plaetze));
  }
  return liste;
}
