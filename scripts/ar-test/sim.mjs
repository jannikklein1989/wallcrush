/**
 * AR-Simulation: spielt typische und fiese Situationen durch und misst, ob das Bild in der WAHREN Welt
 * an seiner Stelle bleibt. Aufruf: `npm run dev` in einem Fenster, dann `node scripts/ar-test/sim.mjs [name…]`.
 * Bilder landen in /tmp/ar-sim (AR_BILDER), Basisadresse über AR_BASIS.
 */
import { starteBrowser, neueSeite, abstand, winkelGrad } from './treiber.mjs';

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const cm = (m) => `${(m * 100).toFixed(1)} cm`;
const ergebnisse = [];
let aktuell = null;

function pruefe(name, ok, text) {
  aktuell.punkte.push({ name, ok, text });
  console.log(`   ${ok ? '✓' : '✗'} ${name}${text ? `: ${text}` : ''}`);
}

/** Fehler des Bildes gegenüber dem Soll: seitlich (auf der Wand), Tiefe (vor/hinter der echten Wand), Neigung. */
function fehler(lage, soll) {
  const d = [lage.p[0] - soll.p[0], lage.p[1] - soll.p[1], lage.p[2] - soll.p[2]];
  const tiefe = d[0] * soll.n[0] + d[1] * soll.n[1] + d[2] * soll.n[2];
  const seit = Math.hypot(d[0] - tiefe * soll.n[0], d[1] - tiefe * soll.n[1], d[2] - tiefe * soll.n[2]);
  return { seit, tiefe: Math.abs(tiefe), winkel: winkelGrad(lage.n, soll.n) };
}

/** Kamerafahrt, dabei laufend die wahre Lage messen. Liefert die größten Abweichungen. */
async function fahreUndMiss(h, schritte, soll) {
  let fertig = false;
  const lauf = h.gehe(schritte).then(() => { fertig = true; });
  const max = { seit: 0, tiefe: 0, winkel: 0, n: 0, unsichtbar: 0 };
  while (!fertig) {
    const l = await h.wahreLage();
    if (l) {
      const f = fehler(l, soll);
      max.seit = Math.max(max.seit, f.seit); max.tiefe = Math.max(max.tiefe, f.tiefe); max.winkel = Math.max(max.winkel, f.winkel);
      max.n++;
      if (!l.sichtbar) max.unsichtbar++;
    }
    await schlaf(40);
  }
  await lauf;
  return max;
}

/** Warten, bis das Handy die Wand gemessen hat (vorher schwebt das Bild im angenommenen Abstand). */
async function warteWand(h, timeout = 20000) {
  await h.seite.waitForFunction(() => { const d = window.__wandAr?.diagnose(); return !!d && d.phase === 'zielen' && !d.geschaetzt; }, null, { timeout });
}

async function aufhaengen(h) {
  await warteWand(h);
  await h.warte(600);
  await h.seite.locator('.xr-aufhaengen').tap();
  await h.wartePhase('haengt');
  await h.warte(400);
}

/** Rundgang durchs Zimmer: seitlich, nah, fern, wegdrehen und zurück. Die Kamera schaut meist aufs Bild. */
const RUNDGANG = [
  { ms: 2500, pos: [-1.2, 1.5, 0.5], yaw: -22 },
  { ms: 3000, pos: [1.3, 1.4, -0.5], yaw: 33 },
  { ms: 2000, pos: [0, 1.5, -1.6], yaw: 0 },
  { ms: 2500, pos: [0.2, 1.6, 1.8], yaw: 3 },
  { ms: 1500, yaw: 120 },
  { ms: 1500, yaw: 0 },
  { ms: 2000, pos: [0, 1.5, 0], yaw: 0 },
];

const szenen = {
  /** Normales Zimmer: Wand finden, aufhängen, herumlaufen, Karten-Sprung. */
  async standard(b) {
    const h = await neueSeite(b);
    await h.starteAr();
    await h.foto('standard-1-suchen');
    await aufhaengen(h);
    const d0 = await h.diagnose();
    const start = await h.wahreLage();
    pruefe('hängt nach dem Tipp', !!start && start.sichtbar, `Anker: ${d0.anker}`);
    // Soll: seitlich die Stelle beim Aufhängen, in der Tiefe die echte Wand (z = −2.5), Normale +Z
    const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    await h.setzeMarke();
    await h.sim(() => { window.__arSim.marke.p[2] = -2.5; window.__arSim.marke.n = [0, 0, 1]; });
    await h.foto('standard-2-haengt');
    const m1 = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('bleibt beim Rundgang an der Stelle', m1.seit < 0.012, `seitlich max. ${cm(m1.seit)}, Tiefe max. ${cm(m1.tiefe)}, Neigung max. ${m1.winkel.toFixed(2)}°`);
    const nach = fehler(await h.wahreLage(), soll);
    pruefe('sitzt am Ende auf der echten Wand', nach.tiefe < 0.012 && nach.winkel < 1.5, `Tiefe ${cm(nach.tiefe)}, Neigung ${nach.winkel.toFixed(2)}°`);
    await h.gehe([{ ms: 800, pos: [-0.9, 1.5, -0.3], yaw: -22 }]);
    await h.foto('standard-3-seitlich');
    // ARCore korrigiert seine Karte: alles springt um 15 cm und 4°
    await h.sim(() => window.__arSim.driftSprung(0.15, 0.02, -0.1, 4));
    await h.warte(50); // ein Bild abwarten: Die Messung vergleicht sonst alte App-Koordinaten mit der neuen Karte
    const m2 = await fahreUndMiss(h, [{ ms: 1500 }, { ms: 1500, pos: [0, 1.5, 0], yaw: 0 }], soll);
    const nach2 = fehler(await h.wahreLage(), soll);
    pruefe('übersteht einen Karten-Sprung', nach2.seit < 0.012 && nach2.tiefe < 0.012, `danach seitlich ${cm(nach2.seit)}, Tiefe ${cm(nach2.tiefe)} (währenddessen max. ${cm(m2.seit)})`);
    await h.foto('standard-4-nach-sprung');
    pruefe('keine Seitenfehler', h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).length === 0, h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).join(' | '));
    await h.schliesse();
  },

  /** Gerät ohne Anker: Das Bild hängt nur in Handy-Koordinaten, Drift schlägt durch. Erwartung: bleibt benutzbar. */
  async ohneAnker(b) {
    const h = await neueSeite(b, { vorher: () => { window.__arSim.optionen.anker = false; } });
    await h.starteAr();
    await aufhaengen(h);
    const start = await h.wahreLage();
    const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    const m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('ohne Anker: Abweichung bleibt im Rahmen der Drift', m.seit < 0.09, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}, Neigung max. ${m.winkel.toFixed(2)}° (Drift im Simulator bis 4 cm und 1,2°)`);
    await h.gehe([{ ms: 3000 }]);
    const ende = fehler(await h.wahreLage(), soll);
    pruefe('ohne Anker: Wandhaftung holt das Bild an die echte Wand', ende.tiefe < 0.015, `Tiefe am Ende ${cm(ende.tiefe)} (beim Aufhängen lag die Wandschätzung rund 5 cm daneben)`);
    await h.schliesse();
  },

  /** Glatte weiße Wand: erkannt wird nur ein Streifen unten links. Die Wand muss sich „merken“ lassen. */
  async weiss(b) {
    const h = await neueSeite(b, { vorher: () => { window.__arSim.raum('weiss'); } });
    await h.starteAr();
    await h.warte(3500);
    const dw = await h.diagnose();
    pruefe('ohne Treffer schwebt das Ziel im festen Abstand', dw.phase === 'zielen' && dw.geschaetzt === true);
    await h.foto('weiss-1-suchen');
    await h.gehe([{ ms: 1500, yaw: 24, pitch: -27 }, { ms: 1500 }]);
    const dw2 = await h.diagnose();
    pruefe('Streifen am Sideboard reicht zum Erkennen', dw2.phase === 'zielen' && !dw2.geschaetzt, JSON.stringify(dw2.wand?.quelle));
    await h.foto('weiss-2-streifen');
    await h.gehe([{ ms: 1500, yaw: 0, pitch: 0 }, { ms: 500 }]);
    const dw3 = await h.diagnose();
    pruefe('Ziel bleibt auf der glatten Fläche erhalten', dw3.phase === 'zielen' && !dw3.geschaetzt);
    await h.foto('weiss-3-mitte');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    const start = await h.wahreLage();
    const d = await h.diagnose();
    const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    const f0 = fehler(start, soll);
    pruefe('hängt auf der verlängerten Wand', f0.tiefe < 0.04 && f0.winkel < 2.5, `Tiefe ${cm(f0.tiefe)}, Neigung ${f0.winkel.toFixed(2)}°, Anker: ${d.anker}`);
    await h.setzeMarke();
    const m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('bleibt beim Rundgang an der Stelle', m.seit < 0.012, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}, Neigung max. ${m.winkel.toFixed(2)}°`);
    await h.foto('weiss-4-ende');
    await h.schliesse();
  },

  /** Wand wird gar nicht erkannt: Hilfe erscheint, Einmessen über zwei Punkte am Boden. */
  async nurBoden(b) {
    const h = await neueSeite(b, { vorher: () => { window.__arSim.raum('nurBoden'); } });
    await h.starteAr();
    await h.wartePhase('zielen', 20000);
    await h.seite.locator('.xr-link.klein').tap();
    await h.seite.locator('.xr-karte .xr-knopf').waitFor({ state: 'visible', timeout: 5000 });
    await h.foto('boden-1-hilfe');
    await h.seite.locator('.xr-karte .xr-knopf').tap();
    await h.wartePhase('boden');
    await h.warte(400);
    await h.foto('boden-1b-boden-zeigen');
    pruefe('ohne gesehenen Boden bittet die Ansicht darum', (await h.seite.locator('.xr-karte.oben strong').textContent()).includes('Boden zeigen'));
    await h.gehe([{ ms: 1200, pitch: -55 }, { ms: 500 }]);
    pruefe('Boden erkannt, Schritt 1 erscheint', (await h.seite.locator('.xr-karte.oben strong').textContent()).includes('Schritt 1'));
    await h.gehe([{ ms: 1500, yaw: 13.5, pitch: -30.3 }, { ms: 600 }]);
    await h.foto('boden-2-punkt1');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.gehe([{ ms: 1500, yaw: -13.5, pitch: -30.3 }, { ms: 600 }]);
    await h.foto('boden-3-punkt2');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.warte(300);
    await h.gehe([{ ms: 1200, yaw: 0, pitch: 0 }, { ms: 500 }]);
    const db = await h.diagnose();
    pruefe('nach zwei Punkten steht die Wand', db.phase === 'zielen' && !db.geschaetzt && db.wand?.quelle === 'boden', JSON.stringify(db.wand?.quelle));
    await h.foto('boden-4-zielen');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    const start = await h.wahreLage();
    const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    const f0 = fehler(start, soll);
    pruefe('Wand aus der Bodenkante stimmt', f0.tiefe < 0.05 && f0.winkel < 3, `Tiefe ${cm(f0.tiefe)}, Neigung ${f0.winkel.toFixed(2)}°`);
    await h.setzeMarke();
    const m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('bleibt beim Rundgang an der Stelle', m.seit < 0.012, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}`);
    await h.foto('boden-5-ende');
    await h.schliesse();
  },

  /** Verschieben mit dem Finger, über alle drei Eingabewege. */
  async ziehen(b) {
    const wege = [
      ['XR + DOM', null],
      ['nur DOM (keine XR-Eingabe)', () => { window.__arSim.optionen.xrEingabe = false; }],
      ['nur XR (DOM-Zeiger blockiert)', () => { window.__arSim.optionen.domBlock = true; }],
    ];
    for (const [name, vorher] of wege) {
      const h = await neueSeite(b, { vorher });
      await h.starteAr();
      await aufhaengen(h);
      await h.sim(() => { window.__arSim.optionen.zittern = false; });
      await h.warte(200);
      const vorherLage = await h.wahreLage();
      const seitlich = (a, c) => Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1]); // Tiefe verfeinert sich laufend, zählt hier nicht
      // 1) Tipp neben das Bild: nichts darf passieren
      await h.tippe(60, 300);
      await h.warte(200);
      const nachTipp = await h.wahreLage();
      pruefe(`${name}: Tipp neben das Bild verschiebt nichts`, seitlich(vorherLage, nachTipp) < 0.004 && (await h.phase()) === 'haengt');
      // 2) Wischen neben dem Bild: nichts darf passieren
      await h.ziehe({ x: 50, y: 250 }, { x: 150, y: 330 });
      await h.warte(200);
      pruefe(`${name}: Wischen neben dem Bild verschiebt nichts`, seitlich(vorherLage, await h.wahreLage()) < 0.004);
      // 3) Bild anfassen und ziehen
      const von = await h.bildAufSchirm(0.05, -0.08);
      const nach = { x: von.x + 110, y: von.y - 90 };
      await h.fingerAb(von.x, von.y);
      await h.seite.waitForTimeout(120);
      for (let i = 1; i <= 14; i++) { await h.fingerNach(von.x + (110 * i) / 14, von.y - (90 * i) / 14); await h.seite.waitForTimeout(30); }
      await h.seite.waitForTimeout(150);
      const mitten = await h.diagnose();
      if (name === 'XR + DOM') await h.foto('ziehen-1-greift');
      const unterFinger = await h.bildAufSchirm(0.05, -0.08);
      await h.fingerLos();
      await h.warte(300);
      const danach = await h.wahreLage();
      const weg = abstand(vorherLage.p, danach.p);
      const px = Math.hypot(unterFinger.x - nach.x, unterFinger.y - nach.y);
      pruefe(`${name}: Bild folgt dem Finger`, mitten.greift && px < 13 && weg > 0.15, `Abstand Finger zu Griffpunkt ${px.toFixed(1)} px (Anfasstoleranz rund 9 px), verschoben um ${cm(weg)}`);
      // 4) bleibt nach dem Loslassen stehen, auch beim Gehen
      const soll = { p: [danach.p[0], danach.p[1], -2.5], n: [0, 0, 1] };
      await h.sim(() => { window.__arSim.optionen.zittern = true; });
      const m = await fahreUndMiss(h, RUNDGANG.slice(0, 3), soll);
      pruefe(`${name}: bleibt nach dem Verschieben stehen`, m.seit < 0.012, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}`);
      // 5) Knöpfe bedienen verschiebt nichts
      await h.gehe([{ ms: 800, pos: [0, 1.5, 0], yaw: 0 }]);
      const vorKnopf = await h.wahreLage();
      const chips = h.seite.locator('.xr-chips button');
      const anzahl = await chips.count();
      if (anzahl > 1) await chips.nth(anzahl - 1).tap();
      await h.warte(400);
      const nachKnopf = await h.wahreLage();
      const d = await h.diagnose();
      pruefe(`${name}: Größe wechseln lässt das Bild an der Stelle`, seitlich(vorKnopf, nachKnopf) < 0.004 && !d.greift, `Größe jetzt ${Math.round(d.groesse.w * 100)} × ${Math.round(d.groesse.h * 100)} cm`);
      if (name === 'XR + DOM') await h.foto('ziehen-2-gross');
      await h.schliesse();
    }
  },

  /** Tracking fällt aus (Kamera verdeckt, weiße Wand, zu schnell): Hinweis, Bild bleibt sichtbar, danach wieder an der Stelle. */
  async tracking(b) {
    // 'tracking': Handy liefert nur noch die Drehung. 'lage': Handy liefert gar keine Lage mehr (so verhält sich Chrome meist).
    for (const art of ['tracking', 'lage']) {
      const name = art === 'tracking' ? 'nur noch Drehung' : 'gar keine Lage';
      const h = await neueSeite(b);
      await h.starteAr();
      await aufhaengen(h);
      const start = await h.wahreLage();
      const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
      await h.sim((a) => { window.__arSim[a] = false; }, art);
      await h.warte(1100);
      await h.seite.waitForTimeout(200);
      const band = await h.seite.locator('.xr-band').count();
      const d1 = await h.diagnose();
      pruefe(`${name}: Hinweis erscheint`, band === 1 && d1.tracking === false);
      if (art === 'lage') await h.foto('tracking-1-band');
      let unsichtbar = 0;
      const lauf = h.gehe([{ ms: 2500, pos: [0.6, 1.5, 0.4], yaw: 12 }]);
      for (let i = 0; i < 12; i++) { if (!(await h.diagnose()).sichtbar) unsichtbar++; await schlaf(60); }
      await lauf;
      const d2 = await h.diagnose();
      pruefe(`${name}: Bild bleibt die ganze Zeit sichtbar`, d2.sichtbar === true && unsichtbar === 0 && d2.phase === 'haengt');
      // Tracking kommt zurück, die Karte ist dabei verrutscht
      await h.sim((a) => { window.__arSim.driftSprung(-0.2, 0, 0.12, -5); window.__arSim[a] = true; }, art);
      await h.warte(1200);
      await h.seite.waitForTimeout(200);
      const l = await h.wahreLage();
      const f = fehler(l, soll);
      pruefe(`${name}: nach der Rückkehr wieder an der Stelle`, l.sichtbar && f.seit < 0.012 && f.tiefe < 0.015 && (await h.seite.locator('.xr-band').count()) === 0, `seitlich ${cm(f.seit)}, Tiefe ${cm(f.tiefe)}`);
      if (art === 'lage') await h.foto('tracking-2-zurueck');
      await h.schliesse();
    }
  },

  /** ⟲ neu ausrichten, andere Wand, Wand neu suchen. */
  async neu(b) {
    const h = await neueSeite(b);
    await h.starteAr();
    await aufhaengen(h);
    const erst = await h.wahreLage();
    await h.seite.locator('.xr-oben .xr-rund').nth(1).tap();
    await h.warte(300);
    pruefe('⟲ führt zurück zum Zielen', (await h.phase()) === 'zielen');
    await h.gehe([{ ms: 1200, yaw: -14, pitch: 6 }, { ms: 400 }]);
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    const zweit = await h.wahreLage();
    // Erwartung: Blickpunkt auf der Rückwand bei yaw −14°, pitch 6° aus (0, 1.5, 0)
    const ex = 2.5 * Math.tan((14 * Math.PI) / 180), ey = 1.5 + (2.5 / Math.cos((14 * Math.PI) / 180)) * Math.tan((6 * Math.PI) / 180);
    const neben = Math.hypot(zweit.p[0] - ex, zweit.p[1] - ey);
    pruefe('hängt an der neuen Stelle', neben < 0.05 && abstand(erst.p, zweit.p) > 0.4, `Abweichung vom Blickpunkt ${cm(neben)}`);
    // Linke Wand
    await h.seite.locator('.xr-oben .xr-rund').nth(1).tap();
    await h.gehe([{ ms: 2000, yaw: 90, pitch: 0 }, { ms: 1500 }]);
    const w = (await h.diagnose()).wand;
    const wn = w ? await h.sim((n) => window.__arSim.wahrRichtung(n), w.n) : null;
    pruefe('Schwenk zur linken Wand wechselt die Wand', (await h.phase()) === 'zielen' && !!wn && winkelGrad(wn, [1, 0, 0]) < 3, wn ? `Normale ${wn.map((x) => x.toFixed(2)).join(' ')}` : 'keine Wand');
    await h.foto('neu-1-linke-wand');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    const links = await h.wahreLage();
    const sollL = { p: [-2, links.p[1], links.p[2]], n: [1, 0, 0] };
    const m = await fahreUndMiss(h, [{ ms: 2000, pos: [0.5, 1.5, -1], yaw: 80 }, { ms: 2000, pos: [0, 1.5, 1.2], yaw: 110 }, { ms: 1500, pos: [0, 1.5, 0], yaw: 90 }], sollL);
    pruefe('bleibt auch an der Seitenwand stehen', m.seit < 0.012, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}, Neigung max. ${m.winkel.toFixed(2)}°`);
    // Auf den Boden zielen: kein Aufhängen am Boden
    await h.seite.locator('.xr-oben .xr-rund').nth(1).tap();
    await h.gehe([{ ms: 1500, yaw: 0, pitch: -70 }, { ms: 1500 }]);
    await h.foto('neu-2-boden');
    const ph = await h.phase();
    const dB = await h.diagnose();
    pruefe('Blick auf den Boden: Bild schwebt weiter, der Boden wird nicht zur Wand', ph === 'zielen' && !!dB.ziel && (dB.geschaetzt || Math.abs(dB.wand.n[1]) < 0.3), `Phase ${ph}, ${dB.geschaetzt ? 'schwebt' : 'Wand'}`);
    await h.schliesse();
  },

  /** Beenden, erneut starten, Sitzung endet von außen (z. B. Zurück-Taste). */
  async neustart(b) {
    const h = await neueSeite(b);
    await h.starteAr();
    await aufhaengen(h);
    await h.seite.locator('.xr-oben .xr-rund').first().tap();
    await h.seite.waitForFunction(() => document.querySelector('.xr-overlay')?.getAttribute('data-phase') === 'aus', null, { timeout: 5000 });
    pruefe('✕ beendet die Ansicht', true);
    await h.seite.waitForTimeout(400);
    await h.foto('neustart-1-sheet');
    await h.starteAr();
    await aufhaengen(h);
    pruefe('zweiter Start funktioniert', (await h.phase()) === 'haengt');
    await h.sim(() => window.__arSim.session.end());
    await h.seite.waitForFunction(() => document.querySelector('.xr-overlay')?.getAttribute('data-phase') === 'aus', null, { timeout: 5000 });
    pruefe('Ende von außen räumt auf', true);
    await h.starteAr();
    await warteWand(h);
    pruefe('dritter Start funktioniert', true);
    pruefe('keine Seitenfehler', h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).length === 0, h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).join(' | '));
    await h.schliesse();
  },

  /** Fiese Finger: zwei Finger, Abbruch mitten im Ziehen, Ziehen im Gehen, Doppeltipp, an den Bildschirmrand ziehen. */
  async gesten(b) {
    const h = await neueSeite(b);
    await h.starteAr();
    await warteWand(h);
    await h.warte(600);
    // Doppeltipp auf „Hier aufhängen“
    const knopf = await h.seite.locator('.xr-aufhaengen').boundingBox();
    await h.tippe(knopf.x + knopf.width / 2, knopf.y + knopf.height / 2);
    await h.tippe(knopf.x + knopf.width / 2, knopf.y + knopf.height / 2);
    await h.warte(500);
    const angelegt = (await h.sim(() => window.__arSim.protokoll.filter((z) => z.startsWith('Anker angelegt')).length));
    pruefe('Doppeltipp hängt genau einmal auf', (await h.phase()) === 'haengt' && angelegt === 1, `Anker angelegt: ${angelegt}`);
    await h.sim(() => { window.__arSim.optionen.zittern = false; });
    await h.warte(200);
    const seitlich = (a, c) => Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1]);

    // Zwei Finger: einer auf dem Bild, einer daneben
    const start = await h.wahreLage();
    const m = await h.bildAufSchirm();
    await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.x, y: m.y, id: 1 }] });
    await h.seite.waitForTimeout(80);
    await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.x, y: m.y, id: 1 }, { x: m.x + 120, y: m.y + 200, id: 2 }] });
    for (let i = 1; i <= 8; i++) {
      await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: m.x - i * 6, y: m.y - i * 8, id: 1 }, { x: m.x + 120 + i * 6, y: m.y + 200 + i * 8, id: 2 }] });
      await h.seite.waitForTimeout(30);
    }
    await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await h.warte(300);
    const d1 = await h.diagnose();
    pruefe('zwei Finger bringen nichts durcheinander', !d1.greift && d1.phase === 'haengt' && seitlich(start, await h.wahreLage()) < 0.004);

    // Abbruch mitten im Ziehen (Anruf, Systemgeste): Bild bleibt, wo es gerade ist, nichts hängt fest
    const von = await h.bildAufSchirm();
    await h.fingerAb(von.x, von.y);
    await h.seite.waitForTimeout(100);
    for (let i = 1; i <= 8; i++) { await h.fingerNach(von.x - i * 10, von.y + i * 4); await h.seite.waitForTimeout(30); }
    await h.seite.waitForTimeout(120);
    const mitten = await h.wahreLage();
    await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await h.warte(300);
    const d2 = await h.diagnose();
    pruefe('Abbruch mitten im Ziehen lässt nichts hängen', !d2.greift && seitlich(mitten, await h.wahreLage()) < 0.004 && seitlich(start, mitten) > 0.1, `verschoben um ${cm(seitlich(start, mitten))}`);
    // danach lässt es sich normal weiter verschieben
    const von2 = await h.bildAufSchirm();
    await h.ziehe(von2, { x: von2.x + 80, y: von2.y - 30 });
    await h.warte(200);
    pruefe('danach lässt es sich normal weiter verschieben', seitlich(mitten, await h.wahreLage()) > 0.15);

    // Ziehen, während man geht
    const von3 = await h.bildAufSchirm();
    await h.fingerAb(von3.x, von3.y);
    await h.seite.waitForTimeout(100);
    for (let i = 1; i <= 3; i++) { await h.fingerNach(von3.x, von3.y - i * 6); await h.seite.waitForTimeout(40); }
    const lauf = h.gehe([{ ms: 1500, pos: [0.5, 1.5, -0.4], yaw: 8 }]);
    for (let i = 4; i <= 16; i++) { await h.fingerNach(von3.x + i * 3, von3.y - i * 6); await h.seite.waitForTimeout(40); }
    await lauf;
    await h.seite.waitForTimeout(150);
    const unter = await h.bildAufSchirm();
    const ende = { x: von3.x + 48, y: von3.y - 96 };
    await h.fingerLos();
    await h.warte(300);
    const px = Math.hypot(unter.x - ende.x, unter.y - ende.y);
    pruefe('Ziehen im Gehen: Bild bleibt unter dem Finger', px < 17, `${px.toFixed(1)} px daneben`);
    const nachGehen = await h.wahreLage();
    const soll = { p: [nachGehen.p[0], nachGehen.p[1], -2.5], n: [0, 0, 1] };

    // An den Rand und darüber hinaus ziehen: Bild darf nicht ins Unendliche oder auf den Boden
    const von4 = await h.bildAufSchirm();
    await h.gehe([{ ms: 1200, pos: [1.6, 1.5, -1.9], yaw: 62 }]);
    const von5 = await h.bildAufSchirm();
    if (von5 && von5.x > 10 && von5.x < 400) {
      await h.ziehe(von5, { x: 2, y: von5.y - 20 }, 14);
      await h.warte(300);
      const weit = await h.wahreLage();
      pruefe('Ziehen bei flachem Blick bleibt beherrschbar', Math.abs(weit.p[0]) < 6 && weit.p[1] > 0 && weit.p[1] < 3 && Math.abs(weit.p[2] + 2.5) < 0.05, `Bild bei x ${weit.p[0].toFixed(2)} m, Höhe ${weit.p[1].toFixed(2)} m`);
      await h.foto('gesten-1-flach');
    } else pruefe('Ziehen bei flachem Blick bleibt beherrschbar', false, `Bild nicht im Blick (${JSON.stringify(von5)}, vorher ${JSON.stringify(von4)})`);
    pruefe('keine Seitenfehler', h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).length === 0, h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).join(' | '));
    void soll;
    await h.schliesse();
  },

  /** Störungen aus dem Gerät: Anker gehen verloren, zittern, der Ursprung wird neu gesetzt, starkes Messrauschen. */
  async stoerung(b) {
    // 1) starkes Rauschen: Zielkreis muss ruhig bleiben
    let h = await neueSeite(b, { vorher: () => { Object.assign(window.__arSim.optionen, { rauschen: 0.012, normalRauschen: 2.5 }); } });
    await h.starteAr();
    await warteWand(h);
    await h.warte(1500);
    await h.sim(() => { window.__arSim.optionen.zittern = false; });
    await h.warte(300);
    const proben = [];
    for (let i = 0; i < 25; i++) {
      await h.warte(66);
      const z = await h.sim(() => { const d = window.__wandAr.diagnose(); return d.ziel ? window.__arSim.wahr(d.ziel.p) : null; });
      if (z) proben.push(z);
    }
    const mitte = [0, 1, 2].map((i) => proben.reduce((a, p) => a + p[i], 0) / proben.length);
    const streu = Math.max(...proben.map((p) => abstand(p, mitte)));
    pruefe('Zielkreis bleibt bei verrauschten Messungen ruhig', proben.length > 20 && streu < 0.01, `größter Ausschlag ${cm(streu)} bei 1,2 cm und 2,5° Messrauschen`);
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.sim(() => { window.__arSim.optionen.zittern = true; });
    await h.warte(400);
    let start = await h.wahreLage();
    let soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    let m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('hängt trotz Rauschen ruhig', m.seit < 0.012 && m.winkel < 2, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}, Neigung max. ${m.winkel.toFixed(2)}°`);
    await h.schliesse();

    // 2) Anker gehen verloren: Ersatz wird geholt, Bild bleibt
    h = await neueSeite(b);
    await h.starteAr();
    await aufhaengen(h);
    await h.warte(3000);
    start = await h.wahreLage();
    soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    await h.sim(() => window.__arSim.ankerVerlust());
    await h.warte(1000);
    const zwischen = await h.diagnose();
    await h.warte(3500);
    const d = await h.diagnose();
    const f = fehler(await h.wahreLage(), soll);
    pruefe('verlorener Anker wird ersetzt', zwischen.anker === 'ohne Lage' && d.anker === 'aktiv' && d.sichtbar, `zwischendurch „${zwischen.anker}“, danach „${d.anker}“`);
    pruefe('Bild bleibt dabei an der Stelle', f.seit < 0.06, `seitlich ${cm(f.seit)} (Drift während der 2,5 s ohne Anker)`);
    const nachErsatz = await h.wahreLage();
    const soll2 = { p: [nachErsatz.p[0], nachErsatz.p[1], -2.5], n: [0, 0, 1] };
    m = await fahreUndMiss(h, RUNDGANG.slice(0, 4), soll2);
    pruefe('mit dem Ersatzanker wieder fest', m.seit < 0.012, `seitlich max. ${cm(m.seit)}`);
    await h.schliesse();

    // 3) Ursprung wird neu gesetzt (reset), einmal mit und einmal ohne Anker; dazu zitternde Anker
    for (const mitAnker of [true, false]) {
      h = await neueSeite(b, { vorher: mitAnker ? () => { window.__arSim.optionen.ankerRauschen = 0.002; } : () => { window.__arSim.optionen.anker = false; window.__arSim.optionen.drift = false; } });
      await h.starteAr();
      await aufhaengen(h);
      await h.warte(2500);
      start = await h.wahreLage();
      soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
      await h.sim(() => window.__arSim.raumReset(0.4, 0, -0.3, 12));
      await h.warte(600);
      const fr = fehler(await h.wahreLage(), soll);
      pruefe(`Ursprung neu gesetzt (${mitAnker ? 'mit' : 'ohne'} Anker): Bild bleibt`, fr.seit < 0.012 && fr.winkel < 1.5, `seitlich ${cm(fr.seit)}, Neigung ${fr.winkel.toFixed(2)}°`);
      // danach neu zielen: die gemerkte Wand muss mitgewandert sein
      await h.seite.locator('.xr-oben .xr-rund').nth(1).tap();
      await h.warte(500);
      const w = (await h.diagnose()).wand;
      const wn = w ? await h.sim((n) => window.__arSim.wahrRichtung(n), w.n) : null;
      pruefe(`Ursprung neu gesetzt (${mitAnker ? 'mit' : 'ohne'} Anker): gemerkte Wand stimmt weiter`, (await h.phase()) === 'zielen' && !!wn && winkelGrad(wn, [0, 0, 1]) < 2, wn ? `Normale ${wn.map((x) => x.toFixed(2)).join(' ')}` : 'keine Wand');
      await h.schliesse();
    }
  },

  /** Wandset: mehrere Bilder als Gruppe. */
  async set(b) {
    const h = await neueSeite(b, { pfad: '/wandset/?ar=1&m=24.29.17&a=salon&b=150&debug=ar' });
    await h.starteAr();
    await aufhaengen(h);
    const d = await h.diagnose();
    pruefe('Wandset hängt als Gruppe', d.phase === 'haengt' && d.groesse.w > 0.8, `Gruppe ${Math.round(d.groesse.w * 100)} × ${Math.round(d.groesse.h * 100)} cm`);
    await h.gehe([{ ms: 1200, pos: [0, 1.5, 1.2] }]);
    await h.foto('set-1-haengt');
    const start = await h.wahreLage();
    const soll = { p: [start.p[0], start.p[1], -2.5], n: [0, 0, 1] };
    const m = await fahreUndMiss(h, RUNDGANG.slice(0, 3), soll);
    pruefe('Wandset bleibt beim Rundgang stehen', m.seit < 0.012, `seitlich max. ${cm(m.seit)}`);
    const chips = h.seite.locator('.xr-chips button');
    const n = await chips.count();
    if (n > 1) { await chips.first().tap(); await h.warte(800); }
    const d2 = await h.diagnose();
    pruefe('Breite des Sets lässt sich ändern', n > 1 && Math.abs(d2.groesse.w - d.groesse.w) > 0.05, `jetzt ${Math.round(d2.groesse.w * 100)} cm breit`);
    await h.schliesse();
  },

  /** Angenommener Abstand (Vorgabe 2 m): festsetzen ohne Wanderkennung, falscher Abstand, spätes Nachrücken. */
  async abstand(b) {
    const tiefeZurWand = (l) => l.p[2] + 2.5; // + = vor der Wand (zum Raum hin), − = dahinter
    const richtung = (von, nach) => { const d = [0, 1, 2].map((i) => nach[i] - von[i]); const l = Math.hypot(...d); return d.map((x) => x / l); };
    const augeWahr = (h) => h.sim(() => { const d = window.__wandAr.diagnose(); return d.auge ? window.__arSim.wahr(d.auge) : null; });
    // a) genau 2 m, Wand wird nie erkannt
    let h = await neueSeite(b, { vorher: () => { window.__arSim.raum('nurBoden'); window.__arSim.kamera.pos = [0, 1.5, -0.5]; } });
    await h.starteAr();
    await h.wartePhase('zielen', 8000);
    await h.warte(500);
    const d0 = await h.diagnose();
    pruefe('Bild schwebt sofort, ohne dass eine Wand erkannt ist', d0.geschaetzt === true && !d0.wand && !!d0.ziel && (await h.seite.locator('.xr-karte.oben').textContent()).includes('2 m vor die Wand'));
    await h.foto('abstand-1-schwebt');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    let start = await h.wahreLage();
    pruefe('genau 2 m: Bild sitzt auf der Wand', Math.abs(tiefeZurWand(start)) < 0.03 && winkelGrad(start.n, [0, 0, 1]) < 2, `Tiefe ${cm(Math.abs(tiefeZurWand(start)))}, Drehung ${winkelGrad(start.n, [0, 0, 1]).toFixed(1)}°, Anker: ${start.anker}`);
    await h.foto('abstand-2-fest');
    let soll = { p: start.p, n: start.n };
    let m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('bleibt beim Weggehen und Herumlaufen an der Stelle', m.seit < 0.012 && m.tiefe < 0.012 && m.unsichtbar === 0, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}, Neigung max. ${m.winkel.toFixed(2)}°`);
    await h.foto('abstand-3-weggegangen');
    await h.schliesse();

    // b) zu nah (1,6 m statt 2 m) und 7° schief gehalten: Fehler bleibt, lässt sich von Hand nachstellen
    h = await neueSeite(b, { vorher: () => { window.__arSim.raum('nurBoden'); window.__arSim.kamera.pos = [0, 1.5, -0.9]; window.__arSim.kamera.yaw = (7 * Math.PI) / 180; window.__arSim.kamera.pitch = (8 * Math.PI) / 180; } });
    await h.starteAr();
    await h.wartePhase('zielen', 8000);
    await h.warte(500);
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    start = await h.wahreLage();
    const auge = await augeWahr(h);
    const fehlerTiefe = tiefeZurWand(start);
    pruefe('1,6 m statt 2 m: Bild liegt wie erwartet rund 40 cm hinter der Wand', fehlerTiefe < -0.33 && fehlerTiefe > -0.47, `Tiefe ${cm(fehlerTiefe)}, Drehung ${winkelGrad(start.n, [0, 0, 1]).toFixed(1)}°`);
    await h.gehe([{ ms: 1200, pos: [0.9, 1.5, -0.3], yaw: 25 }, { ms: 300 }]);
    await h.foto('abstand-4-zu-nah-seitlich');
    const naeher = h.seite.locator('.xr-tiefe button').first();
    pruefe('Nachstellen wird angeboten', (await h.seite.locator('.xr-tiefe').count()) === 1);
    for (let i = 0; i < 4; i++) { await naeher.tap(); await h.warte(150); }
    const nachgestellt = await h.wahreLage();
    const gleich = winkelGrad(richtung(auge, start.p), richtung(auge, nachgestellt.p));
    pruefe('viermal „näher“ rückt das Bild 40 cm heran', Math.abs(tiefeZurWand(nachgestellt)) < 0.04, `Tiefe jetzt ${cm(Math.abs(tiefeZurWand(nachgestellt)))}`);
    pruefe('vom Standpunkt beim Festsetzen aus bleibt es dabei an derselben Stelle', gleich < 0.6, `Blickrichtung ändert sich um ${gleich.toFixed(2)}°`);
    pruefe('Anzeige nennt den nachgestellten Abstand', (await h.seite.locator('.xr-tiefe span').textContent()).includes('1,6'), await h.seite.locator('.xr-tiefe span').textContent());
    soll = { p: nachgestellt.p, n: nachgestellt.n };
    m = await fahreUndMiss(h, RUNDGANG.slice(0, 3), soll);
    pruefe('bleibt nach dem Nachstellen stehen', m.seit < 0.012 && m.tiefe < 0.012, `seitlich max. ${cm(m.seit)}`);
    await h.schliesse();

    // c) zu nah und schief, die Wand wird später doch erkannt: Bild rückt von selbst an die echte Wand
    h = await neueSeite(b, { vorher: () => { window.__arSim.raum('spaet'); window.__arSim.kamera.pos = [0.2, 1.5, -0.8]; window.__arSim.kamera.yaw = (6 * Math.PI) / 180; } });
    await h.starteAr();
    await h.wartePhase('zielen', 8000);
    await h.warte(500);
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(300);
    start = await h.wahreLage();
    const auge2 = await augeWahr(h);
    const vorher = { tiefe: tiefeZurWand(start), winkel: winkelGrad(start.n, [0, 0, 1]) };
    await h.gehe([{ ms: 2500, pos: [0.2, 1.5, 0], yaw: 0 }, { ms: 6500 }]);
    const dc = await h.diagnose();
    const ende = await h.wahreLage();
    pruefe('Wand später erkannt: Bild rückt von selbst an die echte Wand', dc.geschaetzt === false && Math.abs(tiefeZurWand(ende)) < 0.015 && winkelGrad(ende.n, [0, 0, 1]) < 1.5,
      `vorher Tiefe ${cm(vorher.tiefe)} und ${vorher.winkel.toFixed(1)}° schief, danach ${cm(Math.abs(tiefeZurWand(ende)))} und ${winkelGrad(ende.n, [0, 0, 1]).toFixed(1)}°`);
    const gleich2 = winkelGrad(richtung(auge2, start.p), richtung(auge2, ende.p));
    pruefe('vom Standpunkt beim Festsetzen aus bleibt es dabei an derselben Stelle', gleich2 < 0.8, `Blickrichtung ändert sich um ${gleich2.toFixed(2)}°`);
    pruefe('Nachstellen verschwindet, sobald die Wand gemessen ist', (await h.seite.locator('.xr-tiefe').count()) === 0);
    await h.foto('abstand-5-nachgerueckt');
    soll = { p: [ende.p[0], ende.p[1], -2.5], n: [0, 0, 1] };
    m = await fahreUndMiss(h, RUNDGANG.slice(0, 4), soll);
    pruefe('danach fest an der Wand', m.seit < 0.012 && m.tiefe < 0.02, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}`);
    await h.schliesse();

    // d) normales Zimmer: erst schwebt das Bild, dann übernimmt die gemessene Wand
    h = await neueSeite(b, { vorher: () => { window.__arSim.kamera.pos = [0, 1.5, -0.4]; } });
    await h.starteAr();
    await h.wartePhase('zielen', 8000);
    const erst = await h.diagnose();
    await warteWand(h);
    await h.warte(600);
    const z = await h.sim(() => window.__arSim.wahr(window.__wandAr.diagnose().ziel.p));
    pruefe('gemessene Wand übernimmt das schwebende Bild', erst.geschaetzt === true && Math.abs(z[2] + 2.5) < 0.08, `Bild ${cm(Math.abs(z[2] + 2.5))} von der Wand`);
    pruefe('keine Seitenfehler', h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).length === 0, h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb')).join(' | '));
    await h.schliesse();
  },

  /** Grundsatz „das Bild ist immer da“: ohne Lage, ohne Wand, ohne Flächenerkennung, bei steilem Blick. */
  async immerda(b) {
    const ohneFehler = (h) => h.fehler.filter((f) => !f.includes('404') && !f.includes('.glb'));
    // a) Start vor der weißen Wand: Das Handy liefert zunächst gar keine Lage
    let h = await neueSeite(b, { vorher: () => { window.__arSim.raum('nurBoden'); window.__arSim.lage = false; window.__arSim.kamera.pos = [0, 1.5, -0.5]; } });
    await h.starteAr();
    await h.seite.waitForTimeout(900);
    const platz = h.seite.locator('.xr-platzhalter');
    const kasten = (await platz.count()) ? await platz.boundingBox() : null;
    const bilder = await h.seite.locator('.xr-platzhalter img').count();
    pruefe('ohne Lage vom Handy ist das Bild trotzdem sofort zu sehen', !!kasten && bilder >= 1 && (await h.phase()) === 'zielen', kasten ? `Platzhalter ${Math.round(kasten.width)} × ${Math.round(kasten.height)} px in der Bildschirmmitte` : 'kein Platzhalter');
    await h.foto('immerda-1-ohne-lage');
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.seite.waitForTimeout(300);
    pruefe('Festsetzen ohne Lage: freundlicher Hinweis, nichts geht kaputt', (await h.phase()) === 'zielen' && (await h.seite.locator('.xr-toast').count()) === 1, (await h.seite.locator('.xr-toast').count()) ? await h.seite.locator('.xr-toast').textContent() : '');
    // Das Handy findet sich zurecht: Das Bild schwebt jetzt räumlich, gleich groß wie der Platzhalter
    await h.sim(() => { window.__arSim.lage = true; });
    await h.warte(700);
    await h.seite.waitForTimeout(200);
    const d1 = await h.diagnose();
    const hoehePx = await h.sim(() => { const d = window.__wandAr.diagnose(); const s = window.__arSim; return (d.groesse.h / (2 * 2 * Math.tan(s.fovY / 2))) * innerHeight; });
    pruefe('sobald die Lage da ist, schwebt das Bild räumlich, ohne Größensprung', (await platz.count()) === 0 && !!d1.ziel && d1.geschaetzt && d1.lage && !!kasten && Math.abs(kasten.height - hoehePx) / hoehePx < 0.08, kasten ? `Platzhalter ${Math.round(kasten.height)} px hoch, räumlich ${Math.round(hoehePx)} px` : '');
    await h.foto('immerda-2-schwebt');
    // Steil nach unten und nach oben: Das Bild bleibt da
    let weg = 0;
    const steil = h.gehe([{ ms: 1200, pitch: -78 }, { ms: 600 }, { ms: 1500, pitch: 72 }, { ms: 600 }, { ms: 1000, pitch: 0 }, { ms: 300 }]);
    for (let i = 0; i < 25; i++) { const d = await h.diagnose(); if (!d.ziel || d.phase !== 'zielen') weg++; await schlaf(60); }
    await steil;
    pruefe('steiler Blick auf Boden oder Decke: Bild bleibt da', weg === 0);
    // Handy kennt nur noch seine Drehung: Bild schwebt weiter, Festsetzen wartet
    await h.sim(() => { window.__arSim.tracking = false; });
    await h.warte(900);
    await h.gehe([{ ms: 800, yaw: 15 }, { ms: 200 }]);
    const d2 = await h.diagnose();
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.seite.waitForTimeout(300);
    pruefe('nur Drehung bekannt: Bild schwebt weiter, Festsetzen wartet mit Hinweis', !!d2.ziel && (await h.phase()) === 'zielen' && (await h.seite.locator('.xr-toast').count()) === 1);
    await h.sim(() => { window.__arSim.tracking = true; });
    await h.gehe([{ ms: 800, yaw: 0 }, { ms: 4200 }]);
    // Festsetzen, herumlaufen, zwischendurch fällt die Lage aus
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    let start = await h.wahreLage();
    pruefe('festgesetzt ohne jede Wanderkennung', Math.abs(start.p[2] + 2.5) < 0.03 && winkelGrad(start.n, [0, 0, 1]) < 2, `Tiefe zur Wand ${cm(Math.abs(start.p[2] + 2.5))}, Anker: ${start.anker}`);
    let soll = { p: start.p, n: start.n };
    await h.setzeMarke();
    let m = await fahreUndMiss(h, RUNDGANG, soll);
    pruefe('bleibt beim Herumlaufen an der Stelle und immer sichtbar', m.seit < 0.012 && m.tiefe < 0.012 && m.unsichtbar === 0, `seitlich max. ${cm(m.seit)}, Tiefe max. ${cm(m.tiefe)}`);
    await h.foto('immerda-3-fest');
    // Mit dem Finger verschieben, ohne dass je eine Wand erkannt wurde
    await h.sim(() => { window.__arSim.optionen.zittern = false; });
    await h.warte(200);
    const vor = await h.wahreLage();
    const von = await h.bildAufSchirm(0.03, -0.05);
    await h.ziehe(von, { x: von.x + 90, y: von.y - 70 });
    await h.warte(300);
    const nach = await h.wahreLage();
    pruefe('Verschieben mit dem Finger geht auch ohne erkannte Wand', Math.hypot(nach.p[0] - vor.p[0], nach.p[1] - vor.p[1]) > 0.15 && Math.abs(nach.p[2] - vor.p[2]) < 0.01, `verschoben um ${cm(Math.hypot(nach.p[0] - vor.p[0], nach.p[1] - vor.p[1]))}, Tiefe unverändert`);
    await h.sim(() => { window.__arSim.optionen.zittern = true; });
    // ⟲ löst das Bild, Abstand 3 m wählen
    await h.seite.locator('.xr-oben .xr-rund').nth(1).tap();
    await h.warte(400);
    await h.seite.locator('.xr-abstand button').nth(2).tap();
    await h.warte(600);
    const d3 = await h.diagnose();
    const z3 = await h.sim(() => { const s = window.__arSim; const d = window.__wandAr.diagnose(); return s.kamera.pos[2] - s.wahr(d.ziel.p)[2]; });
    pruefe('⟲ löst das Bild, Abstand 3 m lässt es weiter weg schweben', d3.phase === 'zielen' && d3.abstand === 3 && Math.abs(z3 - 3) < 0.06, `schwebt ${z3.toFixed(2)} m vor dem Handy`);
    await h.foto('immerda-4-drei-meter');
    pruefe('keine Seitenfehler', ohneFehler(h).length === 0, ohneFehler(h).join(' | '));
    await h.schliesse();

    // b) Gerät ganz ohne Flächenerkennung: Die Ansicht startet und funktioniert trotzdem
    h = await neueSeite(b, { vorher: () => { window.__arSim.optionen.hitTest = false; window.__arSim.kamera.pos = [0, 1.5, -0.5]; } });
    await h.starteAr();
    await h.wartePhase('zielen', 8000);
    await h.warte(600);
    await h.seite.locator('.xr-aufhaengen').tap();
    await h.wartePhase('haengt');
    await h.warte(400);
    start = await h.wahreLage();
    soll = { p: start.p, n: start.n };
    m = await fahreUndMiss(h, RUNDGANG.slice(0, 4), soll);
    pruefe('Gerät ohne Flächenerkennung: festsetzen und herumlaufen klappt', Math.abs(start.p[2] + 2.5) < 0.03 && m.seit < 0.012 && m.unsichtbar === 0, `Tiefe zur Wand ${cm(Math.abs(start.p[2] + 2.5))}, seitlich max. ${cm(m.seit)}`);
    pruefe('keine Seitenfehler', ohneFehler(h).length === 0, ohneFehler(h).join(' | '));
    await h.schliesse();

    // c) Wandset: Platzhalter zeigt alle Bilder, Vorgabe 3 m
    h = await neueSeite(b, { pfad: '/wandset/?ar=1&m=24.29.17&a=salon&b=150&debug=ar', vorher: () => { window.__arSim.lage = false; } });
    await h.starteAr();
    await h.seite.waitForTimeout(900);
    const setBilder = await h.seite.locator('.xr-platzhalter img').count();
    const dS = await h.diagnose();
    pruefe('Wandset: Platzhalter zeigt alle Bilder, Vorgabe 3 m Abstand', setBilder === 3 && dS.abstand === 3, `${setBilder} Bilder, Abstand ${dS.abstand} m`);
    await h.foto('immerda-5-set-ohne-lage');
    await h.schliesse();
  },
};

const wahl = process.argv.slice(2);
const b = await starteBrowser();
for (const [name, lauf] of Object.entries(szenen)) {
  if (wahl.length && !wahl.includes(name)) continue;
  aktuell = { name, punkte: [] };
  ergebnisse.push(aktuell);
  console.log(`\n▶ ${name}`);
  try { await lauf(b); } catch (e) { pruefe('läuft durch', false, String(e.message).split('\n')[0]); }
}
await b.close();
const alle = ergebnisse.flatMap((e) => e.punkte);
const rot = alle.filter((p) => !p.ok);
console.log(`\n${alle.length - rot.length} von ${alle.length} Prüfungen bestanden.`);
process.exit(rot.length ? 1 : 0);
