/**
 * Rechentests für lib/ar-wand.ts (ohne Browser): `node --test scripts/ar-test/wand.test.mjs`
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix4, PerspectiveCamera } from 'three';
import {
  GRENZEN, Wandfinder, Wandhaftung, Wandschnapp, wandImAbstand, entlangBlickAufEbene, ABSTAND_STANDARD, imBild, passt, strahlAufWand, strahlAusBildschirm, strahlAusPose,
  vorEbene, wandAusBodenkante, wandBasis, wandProbe,
} from '../../lib/ar-wand.ts';

const v = (x, y, z) => new Vector3(x, y, z);
const nah = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (±${tol})`);
const kamera = v(0, 1.5, 0);

test('wandProbe: nimmt senkrechte Flächen, dreht die Normale zur Kamera, lehnt Boden ab', () => {
  const w = wandProbe(v(0, 1.5, -2.5), v(0.02, 0.05, -1).normalize(), kamera);
  assert.ok(w);
  nah(w.n.y, 0);
  assert.ok(w.n.z > 0.99, 'Normale zeigt zur Kamera');
  assert.equal(wandProbe(v(0, 0, -1), v(0, 1, 0), kamera), null);
  assert.equal(wandProbe(v(0, 1.5, -0.1), v(0, 0, 1), kamera), null, 'zu nah');
  assert.equal(wandProbe(v(0, 1.5, -9), v(0, 0, 1), kamera), null, 'zu weit');
});

test('wandBasis: Bild hängt gerade (Hochachse = Lot) und schaut in Richtung der Normale', () => {
  const q = wandBasis(v(1, 0, 1).normalize());
  const hoch = v(0, 1, 0).applyQuaternion(q), vor = v(0, 0, 1).applyQuaternion(q);
  nah(hoch.y, 1, 1e-6);
  nah(vor.x, Math.SQRT1_2, 1e-6);
  nah(vor.z, Math.SQRT1_2, 1e-6);
});

test('strahlAufWand: Schnittpunkt, flacher Blick und Blick von hinten werden abgelehnt', () => {
  const wand = { p: v(0, 1, -2.5), n: v(0, 0, 1) };
  const t = strahlAufWand({ o: kamera, d: v(0.2, 0.1, -1).normalize() }, wand);
  nah(t.p.z, -2.5, 1e-6);
  nah(t.p.x, 0.5, 1e-6);
  assert.equal(strahlAufWand({ o: kamera, d: v(1, 0, -0.05).normalize() }, wand), null, 'zu flach');
  assert.equal(strahlAufWand({ o: kamera, d: v(0, 0, 1) }, wand), null, 'Wand liegt hinter der Kamera');
});

test('Wandfinder: braucht mehrere stimmige Proben, glättet Rauschen, merkt sich die Wand ohne Treffer', () => {
  const f = new Wandfinder();
  let zeit = 0;
  let zufall = 1;
  const r = () => ((zufall = (zufall * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const probe = () => wandProbe(v(r() * 0.3, 1.5 + r() * 0.3, -2.5 + r() * 0.01), v(r() * 0.03, r() * 0.03, 1).normalize(), kamera);
  assert.equal(f.update(probe(), zeit), null, 'eine einzelne Probe reicht nicht');
  let neu = null;
  for (let i = 0; i < 20 && !neu; i++) { zeit += 33; neu = f.update(probe(), zeit); }
  assert.equal(neu, 'neu');
  for (let i = 0; i < 60; i++) { zeit += 33; f.update(probe(), zeit); }
  nah(f.wand.p.z, -2.5, 0.008);
  assert.ok(f.wand.n.angleTo(v(0, 0, 1)) < (1.2 * Math.PI) / 180, 'Normale auf gut 1° genau');
  // Blick auf eine Stelle ohne Treffer: Ziel liegt auf der verlängerten Wandebene
  for (let i = 0; i < 30; i++) { zeit += 33; f.update(null, zeit); }
  const z = f.ziel({ o: kamera, d: v(0.5, 0.2, -1).normalize() });
  assert.ok(z, 'Wand bleibt gemerkt');
  nah(z.p.z, -2.5, 0.02);
});

test('Wandfinder: wechselt zur neuen Wand, wenn dauerhaft eine andere getroffen wird, nicht bei Ausreißern', () => {
  const f = new Wandfinder();
  f.setze(v(0, 1.5, -2.5), v(0, 0, 1), 0);
  let zeit = 0;
  // einzelner Ausreißer (Schrank 40 cm vor der Wand)
  zeit += 33; f.update(wandProbe(v(0, 1.5, -2.1), v(0, 0, 1), kamera), zeit);
  zeit += 33; f.update(wandProbe(v(0, 1.5, -2.5), v(0, 0, 1), kamera), zeit);
  nah(f.wand.p.z, -2.5, 0.01);
  // dauerhaft die linke Wand
  for (let i = 0; i < 12; i++) { zeit += 33; f.update(wandProbe(v(-2, 1.5, 0), v(1, 0, 0), kamera), zeit); }
  assert.ok(f.wand.n.x > 0.99, 'linke Wand übernommen');
});

test('Wandfinder.transformiere: gemerkte Wand wandert mit einem neuen Ursprung mit', () => {
  const f = new Wandfinder();
  f.setze(v(0, 1.5, -2.5), v(0, 0, 1), 0);
  f.transformiere(new Matrix4().makeRotationY(Math.PI / 2).setPosition(1, 0, 0));
  nah(f.wand.n.x, 1, 1e-6);
  nah(f.wand.p.x, -1.5, 1e-6);
});

test('wandAusBodenkante: zwei Bodenpunkte ergeben eine senkrechte Wand, die zur Kamera schaut', () => {
  const w = wandAusBodenkante(v(-0.6, 0, -2.5), v(0.6, 0.01, -2.5), kamera);
  assert.ok(w);
  nah(w.n.z, 1, 1e-6);
  nah(w.n.y, 0, 1e-6);
  nah(vorEbene(w, v(0, 1.5, -2.5)), 0, 1e-6);
  assert.equal(wandAusBodenkante(v(0, 0, -2.5), v(0.1, 0, -2.5), kamera), null, 'Punkte zu nah beieinander');
  const andersrum = wandAusBodenkante(v(0.6, 0, -2.5), v(-0.6, 0, -2.5), kamera);
  nah(andersrum.n.z, 1, 1e-6);
});

test('imBild und passt', () => {
  const m = v(0, 1.5, -2.5), n = v(0, 0, 1);
  assert.ok(imBild(v(0.19, 1.79, -2.5), m, n, 0.4, 0.6, 0));
  assert.ok(!imBild(v(0.25, 1.5, -2.5), m, n, 0.4, 0.6, 0));
  assert.ok(imBild(v(0.25, 1.5, -2.5), m, n, 0.4, 0.6, 0.08));
  assert.ok(passt({ p: m, n }, { p: v(1, 1, -2.45), n: v(0.1, 0, 1).normalize() }));
  assert.ok(!passt({ p: m, n }, { p: v(1, 1, -2.2), n }), '30 cm davor ist eine andere Fläche');
  assert.ok(!passt({ p: m, n }, { p: v(1, 1, -2.5), n: v(1, 0, 1).normalize() }), '45° gedreht ist eine andere Wand');
});

test('Wandhaftung: gleicht stabilen Versatz ohne Überschwingen aus, ignoriert Ausreißer und zu große Sprünge', () => {
  const h = new Wandhaftung();
  let zeit = 0, lage = 0.03, min = lage; // Bild hängt 3 cm vor der echten Wand
  for (let i = 0; i < 150; i++) {
    zeit += 33;
    h.messe(-lage + (i % 2 ? 0.003 : -0.003), zeit);
    lage += h.schritt(33);
    min = Math.min(min, lage);
  }
  assert.ok(Math.abs(lage) < 0.006, `nach 5 s bis auf wenige Millimeter an der Wand, ist ${lage}`);
  assert.ok(min > -0.006, `kein Überschwingen, tiefster Wert ${min}`);
  const grob = new Wandhaftung();
  let weg = 0;
  zeit = 0;
  for (let i = 0; i < 90; i++) { zeit += 33; grob.messe(-0.4, zeit); weg += grob.schritt(33); }
  nah(weg, 0, 1e-9); // 40 cm: das ist eine andere Fläche, kein Messfehler
  const wild = new Wandhaftung();
  zeit = 0; weg = 0;
  for (let i = 0; i < 90; i++) { zeit += 33; wild.messe(i % 2 ? 0.06 : -0.06, zeit); weg += wild.schritt(33); }
  nah(weg, 0, 1e-9); // stark streuende Messungen: lieber nichts tun
});

test('strahlAusBildschirm und strahlAusPose passen zur three-Kamera', () => {
  const k = new PerspectiveCamera(62, 412 / 892, 0.01, 40);
  k.position.set(0.3, 1.4, 0.2);
  k.lookAt(0, 1.5, -2.5);
  k.updateMatrixWorld();
  const mitte = strahlAusBildschirm(0.5, 0.5, k.projectionMatrix.elements, k.matrixWorld.elements);
  const blick = strahlAusPose(k.matrixWorld.elements);
  assert.ok(mitte.d.angleTo(blick.d) < 1e-6);
  // Ein Weltpunkt, auf den Bildschirm gerechnet und zurück, muss auf dem Strahl liegen
  const punkt = v(0.4, 1.9, -2.5);
  const ndc = punkt.clone().project(k);
  const s = strahlAusBildschirm((ndc.x + 1) / 2, (1 - ndc.y) / 2, k.projectionMatrix.elements, k.matrixWorld.elements);
  const zum = punkt.clone().sub(s.o).normalize();
  assert.ok(zum.angleTo(s.d) < 1e-5);
  assert.ok(GRENZEN.maxAbstand > 3);
});

test('wandImAbstand: schwebt immer im gewählten Abstand, im Lot, auch bei steilem Blick', () => {
  const gerade = wandImAbstand({ o: kamera, d: v(0, 0, -1) }, 2);
  nah(gerade.p.z, -2, 1e-9);
  nah(gerade.n.z, 1, 1e-9);
  const hoch = wandImAbstand({ o: kamera, d: v(0, 0.5, -1).normalize() }, 1);
  nah(hoch.p.z, -1, 1e-9); // die Wand bleibt 1 m entfernt, das Ziel wandert nur nach oben
  nah(hoch.p.y, 2, 1e-9);
  nah(hoch.n.y, 0, 1e-9);
  const schraeg = wandImAbstand({ o: kamera, d: v(1, 0, -1).normalize() }, 2);
  nah(schraeg.n.x, -Math.SQRT1_2, 1e-9);
  // Handy zeigt steil auf den Boden: Es gibt trotzdem eine Lage, das Bild läuft nicht ins Unendliche
  const d = v(0, -1, -0.3).normalize();
  const unten = wandImAbstand({ o: kamera, d }, 2, v(0, 0.3, -1).normalize());
  assert.ok(unten, 'liefert immer eine Lage');
  assert.ok(unten.p.distanceTo(kamera) < 3.4, 'höchstens das 1,7-Fache entfernt');
  nah(unten.n.y, 0, 1e-9);
  assert.ok(unten.n.z > 0.99, 'schaut weiter zum Betrachter');
  // Blick genau senkrecht nach unten: Die Oberkante des Handys gibt die Richtung vor
  const lot = wandImAbstand({ o: kamera, d: v(0, -1, 0) }, 2, v(1, 0, 0));
  nah(lot.n.x, -1, 1e-9);
  assert.equal(ABSTAND_STANDARD, 2);
});

test('entlangBlickAufEbene: Bild bleibt vom Standpunkt aus an derselben Stelle', () => {
  const auge = v(0.4, 1.5, 0);
  const bild = v(0.2, 1.9, -2.0);
  const wand = { p: v(0, 0, -2.5), n: v(0, 0, 1) };
  const neu = entlangBlickAufEbene(auge, bild, wand);
  nah(neu.z, -2.5, 1e-9);
  const vorher = bild.clone().sub(auge).normalize(), nachher = neu.clone().sub(auge).normalize();
  assert.ok(vorher.angleTo(nachher) < 1e-9, 'gleiche Blickrichtung');
  assert.equal(entlangBlickAufEbene(auge, bild, { p: v(0, 0, 5), n: v(0, 0, 1) }), null, 'Ebene hinter dem Betrachter');
});

test('Wandschnapp: rückt ein geschätzt hängendes Bild auf die gemessene Wand, aber nicht auf fremde Flächen', () => {
  const bild = { p: v(0.1, 1.5, -2.3), n: v(0.1, 0, 1).normalize() }; // 20 cm vor der Wand, 6° schief
  const s = new Wandschnapp();
  let ziel = null, zeit = 0;
  for (let i = 0; i < 20 && !ziel; i++) {
    zeit += 33;
    ziel = s.messe({ p: v((i % 5) * 0.05 - 0.1, 1.4 + (i % 3) * 0.1, -2.5 + (i % 2 ? 0.004 : -0.004)), n: v(0, 0, 1) }, bild, zeit);
  }
  assert.ok(ziel, 'nach genug Proben steht das Ziel');
  nah(ziel.p.z, -2.5, 0.006);
  nah(ziel.p.x, 0.1, 1e-6);
  nah(ziel.n.z, 1, 1e-6);
  // Mit Standpunkt: Das Bild rückt entlang des Blicks nach, nicht senkrecht zur Wand
  const mitAuge = new Wandschnapp();
  const auge = v(0.1, 1.2, 0);
  let ziel2 = null;
  for (let i = 0; i < 20 && !ziel2; i++) ziel2 = mitAuge.messe({ p: v((i % 5) * 0.05 - 0.1, 1.4 + (i % 3) * 0.1, -2.5), n: v(0, 0, 1) }, bild, i * 33, auge);
  nah(ziel2.p.z, -2.5, 1e-6);
  assert.ok(bild.p.clone().sub(auge).normalize().angleTo(ziel2.p.clone().sub(auge).normalize()) < 1e-6);
  assert.ok(ziel2.p.y > 1.52, 'liegt höher, weil der Blick ansteigt');
  const fremd = new Wandschnapp();
  for (let i = 0; i < 30; i++) assert.equal(fremd.messe({ p: v(0, 1.5, -3.2), n: v(0, 0, 1) }, bild, i * 33), null, '90 cm dahinter ist nicht diese Wand');
  const quer = new Wandschnapp();
  for (let i = 0; i < 30; i++) assert.equal(quer.messe({ p: v(0, 1.5, -2.4), n: v(1, 0, 0) }, bild, i * 33), null, 'Seitenwand zählt nicht');
});
