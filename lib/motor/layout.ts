/**
 * Layout der Wand, für jede Welt gleich.
 *
 * Zwei Arten:
 *  - Stöbern (baueStoebern): die ganze Wand in Bereichen, deterministisch (fester Seed),
 *    damit Server-HTML und Browser identisch sind.
 *  - Kombi (baueKombi): ein Teil ist der Anker in der Mitte, alles andere sortiert sich
 *    nach Passung darum herum. Wird im Browser berechnet, wenn jemand einen Anker wählt.
 *
 * Alle Maße in „Einheiten“ u = Kartenbreite. Die CSS-Variable --u setzt die echte Breite
 * (104px Handy, 160px Desktop), die Fuge ist 0,1 u.
 */
import { sortiereNachPassung } from './passung';
import type { Einschub, Raum, Region, Teil, Welt } from './typen';

export const FUGE = 0.1; // in u
const MIN_ABSTAND = 3.2; // in u: so weit sollen Wiederholungen eines Teils mindestens auseinander hängen
const VERSATZ = [0, -0.35, -0.7, -0.15, -0.55]; // Spaltenstart versetzt
const KOMBI_RAND = 0.5; // in u, Luft um die Kombi-Wand
const KOMBI_TOP = 6; // so viele Karten bekommen „passt X %“ (Welt kann es überschreiben)
/** Welten mit „Tipp macht Anker“: unter dem Bild des Ankers steht eine Zeile mit Titel und „Ansehen“ (Höhe in u). */
export const ANKER_FUSS = 0.5;

export type Pt = { x: number; y: number };

export type Karte = {
  key: string;
  teil: Teil;
  x: number; // u
  y: number; // u
  w: number; // u (Stöbern: immer 1, Anker in der Kombi-Wand: 2 Spalten)
  h: number; // u
  bereich: string; // Bereich der Region, in der die Karte liegt
  spalte: number;
  rolle?: 'anker' | 'top';
  prozent?: number; // Passung zum Anker (nur Kombi)
  rang?: number; // Reihenfolge nach Passung (nur Kombi), für die Einflug-Verzögerung
  raum?: string; // Stöbern: Das Teil ist auf dem Raumfoto nebenan zu sehen (id des Raums)
};

/** Einschub nach dem Layout: echte Lage in u. */
export type Luecke = Einschub & { x: number; y0: number; y1: number; w: number; c0: number; c1: number; bereichHier: string };
export type EinschubZeile = { text: string; ziel?: string; pfeil?: string };
export type EinschubFertig = Omit<Luecke, 'zeilen'> & { zeilen: EinschubZeile[]; raumFoto?: Raum };

export type Wandbild = {
  art: 'stoebern' | 'kombi';
  breite: number; // u
  hoehe: number; // u
  karten: Karte[];
  einschuebe: EinschubFertig[];
  flaechen: { x: number; y: number; w: number; h: number; farbe: string }[];
  schilder: { bereich: string; name: string; x: number; y: number }[];
  /** Mitte des Bildschirms beim Öffnen, in u. Mit Bereich: Mitte dieses Bereichs. */
  startpunkt: (bereich?: string) => Pt;
  anker?: Teil;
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

const spX = (c: number) => FUGE + c * (1 + FUGE); // linke Kante einer Spalte in u
const PFEILE = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
const RICHTUNGEN = ['rechts', 'rechts unten', 'unten', 'links unten', 'links', 'links oben', 'oben', 'rechts oben'];

// ---------- Stöbern ----------

function baueStoebern(welt: Welt): Wandbild {
  const { plan, teile, bereiche } = welt;
  const SPALTEN = plan.spalten, HOEHE = plan.hoehe;
  const BREITE = SPALTEN * (1 + FUGE) + FUGE;
  const REGIONEN = plan.regionen;
  const regionBei = (c: number, y: number): Region =>
    REGIONEN.find((r) => c >= r.c0 && c <= r.c1 && y >= r.y0 && y < r.y1) ?? REGIONEN[REGIONEN.length - 1];
  const farbeVon = (slug: string) => bereiche.find((b) => b.slug === slug)?.farbe ?? 'transparent';
  const nameVon = (slug: string) => bereiche.find((b) => b.slug === slug)?.name ?? slug;

  const pools = new Map<string, Teil[]>();
  for (const b of bereiche) pools.set(b.slug, teile.filter((t) => t.bereich === b.slug));
  const GROESSTE = Math.max(...teile.map((t) => t.h / t.w));
  const raumVon = new Map((welt.raeume ?? []).map((x) => [x.id, x]));
  const teilVon = new Map(teile.map((t) => [t.id, t]));

  /**
   * Ein Durchlauf über alle Spalten. Ohne `fest` rücken Einschübe an die Karte darüber (wie bisher).
   * Mit `fest` (Lage der Einschübe aus dem ersten Durchlauf) hängen rund um jedes Raumfoto die Teile, die darauf zu sehen sind.
   */
  const lauf = (fest?: Map<string, number>) => {
  const r = rng(plan.seed);
  const karten: Karte[] = [];
  const orte: Record<string, Pt[]> = {};
  const luecken: (Luecke & { fix: boolean })[] = welt.einschuebe.map((e) => {
    const c0 = Math.max(0, Math.min(SPALTEN - e.breite, Math.round(e.spalte)));
    const y0 = fest?.get(e.id) ?? e.y;
    return { ...e, c0, c1: c0 + e.breite - 1, x: spX(c0), w: e.breite + (e.breite - 1) * FUGE, y0, y1: y0 + e.hoehe, bereichHier: '', fix: !!fest };
  });
  // Je Raumfoto: Teile aus dem Bild, die noch nicht daneben hängen
  const umsFoto = new Map<string, Teil[]>();
  if (fest) for (const l of luecken) {
    const raum = l.raum ? raumVon.get(l.raum) : undefined;
    if (raum && !raum.haengt) umsFoto.set(l.id, raum.teile.map((p) => teilVon.get(p.id)).filter((t): t is Teil => !!t));
  }

  for (let s = 0; s < SPALTEN; s++) {
    const x = spX(s);
    let y = VERSATZ[s % VERSATZ.length] - 0.2;
    let n = 0;
    while (y < HOEHE) {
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
      // Platz direkt an einem Raumfoto (darüber, darunter oder daneben)? Dann hängt hier ein Teil aus dem Bild.
      const amFoto = luecken.find((l) => {
        if (!umsFoto.get(l.id)?.length) return false;
        if (s >= l.c0 && s <= l.c1) return (maxH < Infinity && l === loch) || (y >= l.y1 && y - l.y1 < 0.3);
        return (s === l.c0 - 1 || s === l.c1 + 1) && y > l.y0 - 0.55 && y < l.y1 - 0.3;
      });
      const ausBild = amFoto ? umsFoto.get(amFoto.id)!.find((t) => t.h / t.w <= maxH + 1e-6) : undefined;
      if (amFoto && ausBild) {
        const h = ausBild.h / ausBild.w;
        umsFoto.get(amFoto.id)!.splice(umsFoto.get(amFoto.id)!.indexOf(ausBild), 1);
        (orte[ausBild.id] ??= []).push({ x: x + 0.5, y: y + h / 2 });
        karten.push({ key: `${s}-${n}`, teil: ausBild, x, y, w: 1, h, bereich: regionBei(s, y + 0.7).bereich, spalte: s, raum: amFoto.raum });
        y += h + FUGE;
        n++;
        continue;
      }
      const cy = y + 0.7;
      const reg = regionBei(s, cy);
      // Ränder: ein Teil der Karten kommt aus dem Nachbarbereich, damit die Bereiche weich ineinander laufen
      let slug = reg.bereich;
      const umfeld = [s > 0 ? regionBei(s - 1, cy) : reg, s < SPALTEN - 1 ? regionBei(s + 1, cy) : reg, cy > 1 ? regionBei(s, cy - 1) : reg, cy < HOEHE - 1 ? regionBei(s, cy + 1) : reg];
      const nachbarn = umfeld.filter((n2) => n2.bereich !== reg.bereich);
      if (nachbarn.length && r() < plan.randMischung) slug = nachbarn[Math.floor(r() * nachbarn.length)].bereich;
      const pool = pools.get(slug) ?? [];
      // Teil wählen, das den größten Abstand zu seinen bisherigen Vorkommen hat
      let best: Teil | undefined;
      let bestScore = -Infinity;
      const vorher = karten[karten.length - 1];
      for (const t of pool) {
        const h = t.h / t.w;
        if (h > maxH + 1e-6) continue;
        const mx = x + 0.5, my = y + h / 2;
        let d = 99;
        for (const o of orte[t.id] ?? []) d = Math.min(d, Math.hypot(o.x - mx, o.y - my));
        // Gleiche Art nicht direkt untereinander
        const artStrafe = n > 0 && vorher && vorher.teil.art === t.art ? 0.6 : 0;
        // Vor einem Einschub: Lücke darüber möglichst klein halten
        const fuellStrafe = maxH < Infinity ? (maxH - h) * 6 : 0;
        const score = Math.min(d, MIN_ABSTAND * 1.6) - artStrafe - fuellStrafe + r() * 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = t;
        }
      }
      if (!best) {
        // Kein Teil passt vor den Einschub: darunter weiter
        y = loch ? loch.y1 + FUGE : HOEHE;
        continue;
      }
      const h = best.h / best.w;
      (orte[best.id] ??= []).push({ x: x + 0.5, y: y + h / 2 });
      karten.push({ key: `${s}-${n}`, teil: best, x, y, w: 1, h, bereich: reg.bereich, spalte: s });
      y += h + FUGE;
      n++;
    }
  }
  for (const l of luecken) l.bereichHier = regionBei(l.c0, (l.y0 + l.y1) / 2).bereich;
  return { karten, luecken };
  };

  let { karten, luecken } = lauf();
  if (luecken.some((l) => { const raum = l.raum ? raumVon.get(l.raum) : undefined; return !!raum && !raum.haengt && raum.teile.length > 0; })) {
    ({ karten, luecken } = lauf(new Map(luecken.map((l) => [l.id, l.y0]))));
  }

  const startpunkt = (bereich?: string): Pt => {
    const reg = bereich ? REGIONEN.find((x) => x.bereich === bereich) : undefined;
    if (reg) return { x: (spX(reg.c0) + spX(reg.c1) + 1) / 2, y: Math.min(reg.y0 + 4, (reg.y0 + reg.y1) / 2) };
    const l = plan.start.einschub ? luecken.find((x) => x.id === plan.start.einschub) : undefined;
    if (l) return { x: l.x + l.w / 2, y: (l.y0 + l.y1) / 2 };
    return { x: spX(plan.start.spalte) - FUGE / 2, y: plan.start.y };
  };

  // Hintergrundflächen je Bereich: folgen den Fugen zwischen den Karten (Stufenkante statt harter Linie)
  const flaechen: Wandbild['flaechen'] = [];
  for (let s = 0; s < SPALTEN; s++) {
    const spalte = karten.filter((k) => k.spalte === s).sort((a, b) => a.y - b.y);
    const x0 = s === 0 ? 0 : spX(s) - FUGE / 2;
    const x1 = s === SPALTEN - 1 ? BREITE : spX(s) + 1 + FUGE / 2;
    let laufend: { y: number; bereich: string } | null = null;
    spalte.forEach((k, i) => {
      const reg = regionBei(s, k.y + k.h / 2).bereich; // Fläche nach Region, nicht nach gemischter Karte
      const oben = i === 0 ? 0 : (spalte[i - 1].y + spalte[i - 1].h + k.y) / 2;
      if (!laufend) laufend = { y: oben, bereich: reg };
      else if (laufend.bereich !== reg) {
        flaechen.push({ x: x0, y: laufend.y, w: x1 - x0, h: oben - laufend.y, farbe: farbeVon(laufend.bereich) });
        laufend = { y: oben, bereich: reg };
      }
    });
    if (laufend) {
      const l = laufend as { y: number; bereich: string };
      flaechen.push({ x: x0, y: l.y, w: x1 - x0, h: HOEHE - l.y, farbe: farbeVon(l.bereich) });
    }
  }

  const schilder = REGIONEN.map((reg) => ({
    bereich: reg.bereich,
    name: nameVon(reg.bereich),
    x: (spX(reg.c0) + spX(reg.c1) + 1) / 2,
    y: reg.y0 + (reg.y0 === 0 ? 0.35 : 0.6),
  }));

  // Einschübe mit fertigen Texten: Pfeil und {richtung} zeigen vom Einschub zum Ziel-Bereich
  const einschuebe: EinschubFertig[] = luecken.map(({ fix: _fix, ...l }) => {
    const mx = l.x + l.w / 2, my = (l.y0 + l.y1) / 2;
    return {
      ...l,
      raumFoto: l.raum ? raumVon.get(l.raum) : undefined,
      zeilen: (l.zeilen ?? []).map((z) => {
        if (!z.ziel) return { text: z.text ?? '' };
        const p = startpunkt(z.ziel);
        const winkel = Math.atan2(p.y - my, p.x - mx); // y nach unten
        const i = ((Math.round(winkel / (Math.PI / 4)) % 8) + 8) % 8;
        return { text: (z.text ?? nameVon(z.ziel)).replace('{richtung}', RICHTUNGEN[i]), ziel: z.ziel, pfeil: PFEILE[i] };
      }),
    };
  });

  return { art: 'stoebern', breite: BREITE, hoehe: HOEHE, karten, einschuebe, flaechen, schilder, startpunkt };
}

const STOEBERN = new Map<string, Wandbild>();
/** Stöber-Wand einer Welt (einmal berechnet). */
export function stoeberWand(welt: Welt): Wandbild {
  let w = STOEBERN.get(welt.slug);
  if (!w) STOEBERN.set(welt.slug, (w = baueStoebern(welt)));
  return w;
}

// ---------- Kombi ----------

/**
 * Kombi-Wand: Anker in der Mitte (zwei Spalten breit), alle anderen Teile je einmal,
 * die passendsten am nächsten. sicht = sichtbarer Bereich in u, damit die Wolke die Form des Bildschirms bekommt.
 */
export function baueKombi(welt: Welt, anker: Teil, sicht: { b: number; h: number }): Wandbild {
  const nachPassung = sortiereNachPassung(anker, welt.teile, welt.stilNaehe);
  const sortiert = welt.kombiReihe ? welt.kombiReihe(anker, nachPassung) : nachPassung;
  const top = welt.kombiTop ?? KOMBI_TOP;
  const N = Math.max(6, welt.plan.spalten);
  const a0 = Math.floor(N / 2) - 1; // Anker belegt die Spalten a0 und a0 + 1
  const wA = 2 + FUGE, hA = (wA * anker.h) / anker.w + (welt.funktionen.anker === 'tipp' ? ANKER_FUSS : 0);
  const oben: number[] = [], unten: number[] = [], leer: boolean[] = [];
  for (let c = 0; c < N; c++) {
    const imAnker = c === a0 || c === a0 + 1;
    leer[c] = !imAnker;
    oben[c] = imAnker ? -hA / 2 - FUGE : 0;
    unten[c] = imAnker ? hA / 2 + FUGE : 0;
  }
  const ax = spX(a0) + wA / 2;
  const karten: Karte[] = [{ key: anker.id, teil: anker, x: spX(a0), y: -hA / 2, w: wA, h: hA, bereich: anker.bereich, spalte: a0, rolle: 'anker', rang: 0 }];

  sortiert.forEach(({ teil, wert }, i) => {
    const h = teil.h / teil.w;
    let best = { c: 0, y: 0, d: Infinity };
    for (let c = 0; c < N; c++) {
      const mx = spX(c) + 0.5;
      const kandidaten = leer[c] ? [VERSATZ[c % VERSATZ.length] * 0.8 + 0.3 - h / 2] : [oben[c] - h, unten[c]];
      for (const y of kandidaten) {
        const d = Math.hypot((mx - ax) / sicht.b, (y + h / 2) / sicht.h);
        if (d < best.d) best = { c, y, d };
      }
    }
    const { c, y } = best;
    if (leer[c]) { leer[c] = false; oben[c] = y - FUGE; unten[c] = y + h + FUGE; }
    else if (y < oben[c]) oben[c] = y - FUGE;
    else unten[c] = y + h + FUGE;
    karten.push({
      key: teil.id, teil, x: spX(c), y, w: 1, h, bereich: teil.bereich, spalte: c, rang: i + 1,
      ...(i < top && wert > 0 ? { rolle: 'top' as const, prozent: Math.min(99, Math.round(wert * 100)) } : {}),
    });
  });

  // Auf den belegten Ausschnitt zuschneiden
  const cMin = Math.min(...karten.map((k) => k.spalte));
  const cMax = Math.max(...karten.map((k) => k.spalte + (k.rolle === 'anker' ? 1 : 0)));
  const yMin = Math.min(...karten.map((k) => k.y));
  const yMax = Math.max(...karten.map((k) => k.y + k.h));
  const dx = KOMBI_RAND - FUGE - cMin * (1 + FUGE), dy = KOMBI_RAND - yMin;
  for (const k of karten) { k.x += dx; k.y += dy; k.spalte -= cMin; }
  const breite = (cMax - cMin + 1) * (1 + FUGE) - FUGE + 2 * KOMBI_RAND;
  const hoehe = yMax - yMin + 2 * KOMBI_RAND;
  const mitte = { x: karten[0].x + wA / 2, y: karten[0].y + hA / 2 };

  return { art: 'kombi', breite, hoehe, karten, einschuebe: [], flaechen: [], schilder: [], startpunkt: () => mitte, anker };
}

// ---------- Helfer ----------

/** Karte eines Teils, die dem Startpunkt am nächsten liegt. */
export function karteNaheStart(wb: Wandbild, slug: string): Karte | undefined {
  const s = wb.startpunkt();
  let best: Karte | undefined;
  let bd = Infinity;
  for (const k of wb.karten) {
    if (k.teil.slug !== slug) continue;
    const d = Math.hypot(k.x - s.x, k.y - s.y);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

/** Mittelpunkt der Karte eines Teils, die dem Startpunkt am nächsten liegt. */
export function punktFuerTeil(wb: Wandbild, slug: string): Pt | undefined {
  const k = karteNaheStart(wb, slug);
  return k ? { x: k.x + k.w / 2, y: k.y + k.h / 2 } : undefined;
}
