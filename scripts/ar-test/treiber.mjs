/**
 * Treiber für die AR-Simulation: startet Chromium als „Android-Handy“, spielt den WebXR-Simulator ein
 * und bietet Helfer für Fahrten, Fingergesten und Messungen.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

export const BASIS = process.env.AR_BASIS || 'http://localhost:3000';
export const BILDER = process.env.AR_BILDER || '/tmp/ar-sim';
const MOCK = fileURLToPath(new URL('./webxr-mock.js', import.meta.url));

export async function starteBrowser() {
  await mkdir(BILDER, { recursive: true });
  return playwright.chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
}

/** Neue Seite als Android-Handy mit Simulator. `vorher` läuft vor dem Seitenstart (z. B. Optionen setzen). */
export async function neueSeite(browser, { pfad = '/motiv/nachtbus/?ar=1&debug=ar', vorher = null } = {}) {
  const kontext = await browser.newContext({
    viewport: { width: 412, height: 892 },
    deviceScaleFactor: Number(process.env.AR_DPR) || 1,
    hasTouch: true,
    isMobile: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
  });
  const seite = await kontext.newPage();
  const fehler = [];
  seite.on('pageerror', (e) => fehler.push(`pageerror: ${e.message}`));
  seite.on('console', (m) => { if (m.type() === 'error') fehler.push(`console: ${m.text()}`); });
  await seite.addInitScript({ path: MOCK });
  if (vorher) await seite.addInitScript(vorher);
  await seite.goto(BASIS + pfad, { waitUntil: 'load' });
  await seite.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }); // Entwickler-Abzeichen von next dev ausblenden
  const cdp = await kontext.newCDPSession(seite);
  return new Handy(seite, cdp, fehler, kontext);
}

export class Handy {
  constructor(seite, cdp, fehler, kontext) { this.seite = seite; this.cdp = cdp; this.fehler = fehler; this.kontext = kontext; }

  async schliesse() { await this.kontext.close(); }

  /** AR aus dem Sheet starten und warten, bis die Sitzung läuft. */
  async starteAr() {
    const knopf = this.seite.locator('button.ar-start');
    await knopf.waitFor({ state: 'visible', timeout: 15000 });
    await this.seite.waitForFunction(() => !document.querySelector('button.ar-start')?.disabled, null, { timeout: 15000 });
    await knopf.tap();
    await this.seite.waitForFunction(() => window.__wandAr && window.__arSim.session, null, { timeout: 15000 });
    await this.seite.waitForTimeout(300);
  }

  sim(fn, arg) { return this.seite.evaluate(fn, arg); }
  diagnose() { return this.seite.evaluate(() => window.__wandAr?.diagnose()); }
  phase() { return this.seite.evaluate(() => document.querySelector('.xr-overlay')?.getAttribute('data-phase')); }
  /** Kamerafahrt, wartet bis fertig. Schritte: [{ ms, pos?, yaw?, pitch? }] (Winkel in Grad, Zeit = Simulationszeit) */
  gehe(schritte) { return this.seite.evaluate((s) => window.__arSim.gehe(s), schritte); }
  warte(ms) { return this.seite.evaluate((m) => window.__arSim.warte(m), ms); }
  async wartePhase(phase, timeout = 8000) {
    await this.seite.waitForFunction((p) => document.querySelector('.xr-overlay')?.getAttribute('data-phase') === p, phase, { timeout });
  }

  /** Wahre Lage des Bildes (Welt): Mitte und Normale. */
  wahreLage() {
    return this.seite.evaluate(() => {
      const d = window.__wandAr?.diagnose();
      if (!d?.bild) return null;
      const s = window.__arSim;
      return { p: s.wahr(d.bild.p), n: s.wahrRichtung(d.bild.n), sichtbar: d.sichtbar, anker: d.anker };
    });
  }
  /** Bildschirmpunkt (CSS-Pixel) der Bildmitte, optional versetzt in Metern auf der Wand (rechts, hoch). */
  bildAufSchirm(rechts = 0, hoch = 0) {
    return this.seite.evaluate(([r, h]) => {
      const d = window.__wandAr?.diagnose();
      if (!d?.bild) return null;
      const s = window.__arSim;
      const p = s.wahr(d.bild.p), n = s.wahrRichtung(d.bild.n);
      const re = s.V.norm(s.V.cross([0, 1, 0], n));
      return s.aufSchirm([p[0] + re[0] * r, p[1] + h, p[2] + re[2] * r]);
    }, [rechts, hoch]);
  }
  setzeMarke() {
    return this.seite.evaluate(() => {
      const d = window.__wandAr.diagnose();
      const s = window.__arSim;
      s.marke = { p: s.wahr(d.bild.p), n: s.wahrRichtung(d.bild.n), w: d.groesse.w, h: d.groesse.h };
      return s.marke;
    });
  }

  // --- Finger (echte Touch-Ereignisse über das DevTools-Protokoll)
  async fingerAb(x, y, id = 1) { await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id }] }); }
  async fingerNach(x, y, id = 1) { await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id }] }); }
  async fingerLos() { await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  async tippe(x, y) { await this.fingerAb(x, y); await this.seite.waitForTimeout(60); await this.fingerLos(); await this.seite.waitForTimeout(120); }
  async ziehe(von, nach, schritte = 12, pause = 30) {
    await this.fingerAb(von.x, von.y);
    await this.seite.waitForTimeout(80);
    for (let i = 1; i <= schritte; i++) {
      await this.fingerNach(von.x + ((nach.x - von.x) * i) / schritte, von.y + ((nach.y - von.y) * i) / schritte);
      await this.seite.waitForTimeout(pause);
    }
    await this.seite.waitForTimeout(80);
    await this.fingerLos();
    await this.seite.waitForTimeout(150);
  }

  async foto(name) {
    const pfad = `${BILDER}/${name}.png`;
    await this.seite.screenshot({ path: pfad });
    return pfad;
  }
}

export const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const winkelGrad = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
