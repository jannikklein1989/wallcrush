/**
 * Rechenkern der AR-Ansicht, ohne Browser- oder WebXR-Abhängigkeit (läuft auch in Node, siehe scripts/ar-test).
 *
 * Idee „Wand merken“: Das Handy liefert Wandtreffer nur dort, wo es Struktur sieht (Kanten, Möbel, Fußleiste),
 * und jeder einzelne Treffer zittert. Der Wandfinder bildet daraus EINE ruhige, lotrechte Ebene und verlängert
 * sie gedanklich über die ganze Wand. Der Zielpunkt ist dann nur noch „Blickstrahl trifft Ebene“ und damit so
 * ruhig wie die Kamera selbst. Auf der glatten, weißen Fläche daneben funktioniert er weiter.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';

export type Strahl = { o: Vector3; d: Vector3 };
/** Lotrechte Wandprobe: Punkt auf der Wand, waagerechte Normale, die in den Raum (zur Kamera) zeigt. */
export type Probe = { p: Vector3; n: Vector3 };
export type Wand = Probe & { proben: number; seit: number; bestaetigt: number; quelle: 'treffer' | 'boden' };

export const GRENZEN = {
  /** |n.y| darunter gilt eine Fläche als senkrecht (≈ 20° Toleranz) */
  wandNormalY: 0.35,
  /** Wände näher/weiter als das werden nicht angenommen (m) */
  minAbstand: 0.25,
  maxAbstand: 6,
  /** Probe passt zur gemerkten Wand: Winkel (Grad) und Abstand zur Ebene (m) */
  passtWinkel: 14,
  passtVersatz: 0.12,
  /** So viele passende Proben über so viele ms, bis eine (neue) Wand gilt */
  minProben: 4,
  minDauer: 120,
  /** Kandidat verfällt ohne neue Probe nach … ms */
  kandidatVerfall: 450,
  /** Blick darf höchstens so schräg auf die Wand fallen (Grad zur Normalen) */
  maxSchraege: 68,
  /** Anteil, mit dem neue Proben die gemerkte Wand nachführen */
  nachfuehren: 0.25,
};

const HOCH = new Vector3(0, 1, 0);
const rad = (g: number) => (g * Math.PI) / 180;

/** Drehung für ein Objekt an der Wand: X nach rechts, Y lotrecht nach oben, Z = Normale in den Raum. */
export function wandBasis(n: Vector3, ziel = new Quaternion()) {
  const z = new Vector3(n.x, 0, n.z);
  if (z.lengthSq() < 1e-8) z.set(0, 0, 1);
  z.normalize();
  const x = new Vector3().crossVectors(HOCH, z).normalize();
  return ziel.setFromRotationMatrix(new Matrix4().makeBasis(x, HOCH, z));
}

/** Rohtreffer (Punkt + Flächennormale) in eine lotrechte Wandprobe wandeln, oder null, wenn es keine Wand ist. */
export function wandProbe(p: Vector3, nRoh: Vector3, kamera: Vector3): Probe | null {
  if (Math.abs(nRoh.y) > GRENZEN.wandNormalY) return null;
  const n = new Vector3(nRoh.x, 0, nRoh.z);
  if (n.lengthSq() < 1e-8) return null;
  n.normalize();
  const zurKamera = new Vector3().subVectors(kamera, p);
  if (n.dot(zurKamera) < 0) n.negate();
  const abstand = zurKamera.length();
  if (abstand < GRENZEN.minAbstand || abstand > GRENZEN.maxAbstand) return null;
  return { p: p.clone(), n };
}

/** Vorzeichenbehafteter Abstand eines Punkts vor (+) oder hinter (−) der Ebene. */
export function vorEbene(e: Probe, punkt: Vector3) {
  return e.n.dot(punkt) - e.n.dot(e.p);
}

export function passt(e: Probe, probe: Probe, winkel = GRENZEN.passtWinkel, versatz = GRENZEN.passtVersatz) {
  return e.n.dot(probe.n) >= Math.cos(rad(winkel)) && Math.abs(vorEbene(e, probe.p)) <= versatz;
}

/**
 * Strahl gegen die (unendliche) Wandebene. Nur Treffer von vorn, nicht streifend, in sinnvoller Entfernung.
 * maxSchraege in Grad zwischen Strahl und Wandnormale.
 */
export function strahlAufWand(s: Strahl, e: Probe, maxSchraege = GRENZEN.maxSchraege, maxAbstand = GRENZEN.maxAbstand + 2) {
  const den = s.d.dot(e.n);
  if (den > -Math.cos(rad(maxSchraege))) return null;
  const t = (e.n.dot(e.p) - e.n.dot(s.o)) / den;
  if (!(t > 0.05) || t > maxAbstand) return null;
  return { p: s.o.clone().addScaledVector(s.d, t), t };
}

type Kandidat = Probe & { proben: number; seit: number; zuletzt: number };

/** Sammelt Wandproben und hält genau eine ruhige Wand. Koordinaten = Referenzraum der AR-Sitzung. */
export class Wandfinder {
  wand: Wand | null = null;
  private kandidat: Kandidat | null = null;

  reset() { this.wand = null; this.kandidat = null; }

  /** Wand von außen setzen (z. B. aus der Bodenkante oder vom hängenden Bild beim Neu-Ausrichten). */
  setze(p: Vector3, n: Vector3, zeit: number, quelle: Wand['quelle'] = 'treffer') {
    const nn = new Vector3(n.x, 0, n.z).normalize();
    this.wand = { p: p.clone(), n: nn, proben: GRENZEN.minProben, seit: zeit, bestaetigt: zeit, quelle };
    this.kandidat = null;
  }

  /** Einmal pro Bild aufrufen. Liefert 'neu', wenn eine (andere) Wand übernommen wurde. */
  update(probe: Probe | null, zeit: number): 'neu' | null {
    const k = this.kandidat;
    if (!probe) {
      if (k && zeit - k.zuletzt > GRENZEN.kandidatVerfall) this.kandidat = null;
      return null;
    }
    const w = this.wand;
    if (w && passt(w, probe)) {
      // Nachführen: Normale mitteln, Ebene auf den neuen Messwert ziehen. Der Stützpunkt wandert zum Treffer,
      // bleibt aber auf der gemittelten Ebene.
      const a = GRENZEN.nachfuehren;
      const versatz = vorEbene(w, probe.p);
      w.n.lerp(probe.n, a).setY(0).normalize();
      const d = w.n.dot(w.p) + versatz * a;
      w.p.copy(probe.p).addScaledVector(w.n, d - w.n.dot(probe.p));
      w.proben++;
      w.bestaetigt = zeit;
      this.kandidat = null;
      return null;
    }
    if (k && passt(k, probe)) {
      const a = 1 / (k.proben + 1);
      k.n.lerp(probe.n, a).setY(0).normalize();
      const d = k.n.dot(k.p) + vorEbene(k, probe.p) * a;
      k.p.copy(probe.p).addScaledVector(k.n, d - k.n.dot(probe.p));
      k.proben++;
      k.zuletzt = zeit;
    } else {
      this.kandidat = { p: probe.p.clone(), n: probe.n.clone(), proben: 1, seit: zeit, zuletzt: zeit };
    }
    const kk = this.kandidat!;
    if (kk.proben >= GRENZEN.minProben && zeit - kk.seit >= GRENZEN.minDauer) {
      this.wand = { p: kk.p, n: kk.n, proben: kk.proben, seit: zeit, bestaetigt: zeit, quelle: 'treffer' };
      this.kandidat = null;
      return 'neu';
    }
    return null;
  }

  /** Zielpunkt: Blickstrahl auf die gemerkte Wand. */
  ziel(blick: Strahl) {
    if (!this.wand) return null;
    const t = strahlAufWand(blick, this.wand, GRENZEN.maxSchraege, GRENZEN.maxAbstand);
    return t ? { p: t.p, n: this.wand.n, abstand: t.t } : null;
  }

  /** Verschiebung des Koordinatensystems nachziehen (Referenzraum-Reset). */
  transformiere(m: Matrix4) {
    for (const e of [this.wand, this.kandidat]) {
      if (!e) continue;
      e.p.applyMatrix4(m);
      e.n.transformDirection(m).setY(0).normalize();
    }
  }
}

/** Abstand zur Wand (m), der ohne Messung angenommen wird, und die Auswahl in der Oberfläche. */
export const ABSTAND_STANDARD = 2;
export const ABSTAND_WAHL = [1, 2, 3];

/**
 * Schwebendes Bild: Annahme „die Wand steht `abstand` Meter (waagerecht gemessen) vor dem Handy“. Liefert IMMER
 * eine Lage, auch wenn das Handy steil nach oben oder unten zeigt: Das Bild bleibt auf dem Blickstrahl, hängt
 * im Lot und schaut zum Betrachter. Braucht keine Flächenerkennung und keine Position, nur die Blickrichtung.
 * `hoch` ist die Oben-Achse des Handys. Sie gibt die Richtung vor, wenn der Blick fast senkrecht steht.
 */
export function wandImAbstand(blick: Strahl, abstand = ABSTAND_STANDARD, hoch?: Vector3) {
  const h = Math.hypot(blick.d.x, blick.d.z);
  const n = new Vector3(-blick.d.x, 0, -blick.d.z);
  if (h > 1e-6) n.divideScalar(h);
  if (h < 0.3 && hoch) {
    // Blick fast senkrecht: „vorn“ ist dort, wohin die Oberkante des Handys zeigt (beim Blick nach oben umgekehrt)
    const v = new Vector3(hoch.x, 0, hoch.z).multiplyScalar(blick.d.y < 0 ? -1 : 1);
    if (v.lengthSq() > 1e-6) n.lerp(v.normalize(), 1 - h / 0.3);
  }
  if (n.lengthSq() < 1e-8) n.set(0, 0, 1);
  n.normalize();
  // Bei steilem Blick nicht ins Unendliche: höchstens das 1,7-Fache des Abstands entlang des Strahls
  const t = abstand / Math.max(h, 0.6);
  return { p: blick.o.clone().addScaledVector(blick.d, t), n, abstand: t };
}

/**
 * Punkt entlang des Strahls vom Auge durch `p` auf die Ebene `e` schieben. Vom Auge aus gesehen bleibt er an
 * derselben Stelle im Bild, nur die Entfernung ändert sich. null, wenn der Strahl die Ebene nicht sinnvoll trifft.
 */
export function entlangBlickAufEbene(auge: Vector3, p: Vector3, e: Probe) {
  const d = new Vector3().subVectors(p, auge);
  const den = d.dot(e.n);
  if (Math.abs(den) < 1e-6) return null;
  const t = (e.n.dot(e.p) - e.n.dot(auge)) / den;
  if (!(t > 0.3) || t > 4) return null;
  return auge.clone().addScaledVector(d, t);
}

/**
 * „Wandschnapp“: Ein Bild, das nur über den geschätzten Abstand hängt, rückt an die echte Wand, sobald das
 * Handy sie dort doch noch erkennt. Sammelt Wandtreffer im Bereich des Bildes und liefert die neue Bildlage,
 * wenn genug davon dieselbe Ebene beschreiben.
 */
export class Wandschnapp {
  private proben: { p: Vector3; n: Vector3; zeit: number }[] = [];
  static readonly minProben = 12;
  static readonly fenster = 3000;
  static readonly maxStreuung = 0.03;
  static readonly maxVersatz = 0.6;
  static readonly minGleich = 0.9; // bis rund 26° Abweichung der Richtung

  reset() { this.proben = []; }

  /** `auge`: Standpunkt beim Festsetzen. Von dort aus gesehen bleibt das Bild beim Nachrücken an seiner Stelle. */
  messe(probe: Probe, bild: Probe, zeit: number, auge?: Vector3 | null): Probe | null {
    if (bild.n.dot(probe.n) < Wandschnapp.minGleich) return null;
    if (Math.abs(vorEbene(bild, probe.p)) > Wandschnapp.maxVersatz) return null;
    this.proben.push({ p: probe.p.clone(), n: probe.n.clone(), zeit });
    while (this.proben.length && zeit - this.proben[0].zeit > Wandschnapp.fenster) this.proben.shift();
    if (this.proben.length > 40) this.proben.shift();
    if (this.proben.length < Wandschnapp.minProben) return null;
    const n = new Vector3();
    for (const q of this.proben) n.add(q.n);
    n.setY(0);
    if (n.lengthSq() < 1e-6) return null;
    n.normalize();
    const lagen = this.proben.map((q) => n.dot(q.p)).sort((a, b) => a - b);
    const q = (f: number) => lagen[Math.min(lagen.length - 1, Math.floor(f * lagen.length))];
    if (q(0.8) - q(0.2) > Wandschnapp.maxStreuung) return null;
    // Bildmitte auf die gemessene Ebene setzen: entlang des Blicks vom Standpunkt beim Festsetzen, sonst senkrecht
    const lot = bild.p.clone().addScaledVector(n, q(0.5) - n.dot(bild.p));
    const blick = auge ? entlangBlickAufEbene(auge, bild.p, { p: lot, n }) : null;
    return { p: blick && blick.distanceTo(lot) < 0.5 ? blick : lot, n };
  }
}

/** Wand aus zwei Punkten der Bodenkante (Fußleiste). Die Normale zeigt zur Kamera. */
export function wandAusBodenkante(a: Vector3, b: Vector3, kamera: Vector3): Probe | null {
  const entlang = new Vector3(b.x - a.x, 0, b.z - a.z);
  if (entlang.length() < 0.2) return null;
  entlang.normalize();
  const n = new Vector3().crossVectors(HOCH, entlang).normalize();
  const mitte = new Vector3().addVectors(a, b).multiplyScalar(0.5);
  if (n.dot(new Vector3().subVectors(kamera, mitte)) < 0) n.negate();
  return { p: mitte, n };
}

/** Liegt ein Punkt der Wandebene innerhalb des Bildes (plus Rand)? Koordinaten relativ zur Bildmitte. */
export function imBild(punkt: Vector3, mitte: Vector3, n: Vector3, breite: number, hoehe: number, rand: number) {
  const rechts = new Vector3().crossVectors(HOCH, n).normalize();
  const rel = new Vector3().subVectors(punkt, mitte);
  return Math.abs(rel.dot(rechts)) <= breite / 2 + rand && Math.abs(rel.y) <= hoehe / 2 + rand;
}

/**
 * „Wandhaftung“: Das Handy verfeinert seine Wandschätzung, während man sich bewegt. Hängt das Bild ein paar
 * Zentimeter vor oder hinter der echten Wand, scheint es beim Seitwärtsgehen zu wandern. Aus passenden
 * Treffern nahe am Bild wird deshalb der Versatz gemessen und behutsam ausgeglichen.
 */
export class Wandhaftung {
  private werte: { s: number; zeit: number }[] = [];
  /** noch auszugleichender Rest (m), wird in kleinen Schritten abgebaut */
  rest = 0;
  static readonly maxVersatz = 0.08;
  static readonly minVersatz = 0.006;
  static readonly minProben = 12;
  static readonly fenster = 2500;
  static readonly maxStreuung = 0.02;

  reset() { this.werte = []; this.rest = 0; }

  /** Messwert: Treffer liegt s Meter vor (+) bzw. hinter (−) der Bildebene. */
  messe(s: number, zeit: number) {
    // Solange ein Ausgleich noch läuft, wandert das Bild: Messungen aus dieser Zeit würden doppelt zählen.
    if (this.rest) return;
    if (Math.abs(s) > Wandhaftung.maxVersatz) return;
    this.werte.push({ s, zeit });
    while (this.werte.length && zeit - this.werte[0].zeit > Wandhaftung.fenster) this.werte.shift();
    if (this.werte.length > 60) this.werte.shift();
    if (this.werte.length < Wandhaftung.minProben) return;
    const sortiert = this.werte.map((w) => w.s).sort((a, b) => a - b);
    const q = (f: number) => sortiert[Math.min(sortiert.length - 1, Math.floor(f * sortiert.length))];
    const median = q(0.5);
    if (q(0.75) - q(0.25) > Wandhaftung.maxStreuung) return;
    if (Math.abs(median) < Wandhaftung.minVersatz) return;
    this.rest += median;
    this.werte = [];
  }

  /** Pro Bild aufrufen: liefert den Schritt (m) entlang der Normalen, höchstens 4 cm pro Sekunde. */
  schritt(dtMs: number) {
    if (!this.rest) return 0;
    const max = (0.04 * dtMs) / 1000;
    const s = Math.max(-max, Math.min(max, this.rest));
    this.rest -= s;
    if (Math.abs(this.rest) < 1e-5) this.rest = 0;
    return s;
  }
}

/** Blickstrahl aus Bildschirmkoordinaten (0..1, Ursprung oben links) über Projektions- und Kameramatrix. */
export function strahlAusBildschirm(u: number, v: number, projektion: ArrayLike<number>, kameraWelt: ArrayLike<number>): Strahl {
  const inv = new Matrix4().fromArray(projektion as number[]).invert();
  const welt = new Matrix4().fromArray(kameraWelt as number[]);
  const nah = new Vector3(u * 2 - 1, 1 - v * 2, -1).applyMatrix4(inv);
  const fern = new Vector3(u * 2 - 1, 1 - v * 2, 1).applyMatrix4(inv);
  const d = fern.sub(nah).normalize().transformDirection(welt);
  const o = new Vector3().setFromMatrixPosition(welt);
  return { o, d };
}

/** Strahl aus einer Pose-Matrix (Ursprung, Richtung −Z), z. B. Kamera oder Finger-Strahl der XR-Eingabe. */
export function strahlAusPose(matrix: ArrayLike<number>): Strahl {
  const m = new Matrix4().fromArray(matrix as number[]);
  return { o: new Vector3().setFromMatrixPosition(m), d: new Vector3(0, 0, -1).transformDirection(m) };
}
