#!/usr/bin/env node
/**
 * RAUM-TEST (nur Vorschau): liest beim Build die öffentlichen "Looks" von westwing.de ein
 * (echte Raumfotos mit Hotspots und Produkten) und schreibt sie verschlüsselt nach
 * public/raum-test/looks.enc. Läuft nur auf dem Vorschau-Branch des Raum-Tests.
 *
 * Rücksicht: robots.txt wird geprüft, höchstens 1 Seite pro Sekunde, Bilder werden nicht geladen.
 * Normale Builds holen keine Seiten vom Händler, sondern übernehmen die Datei der letzten Vorschau.
 * Neu eingelesen wird nur, wenn die Commit-Nachricht [looks] enthält oder noch keine Datei da ist.
 *
 * Verschlüsselung: Daten mit einem Zufallsschlüssel (AES-256-GCM), dieser mit dem öffentlichen
 * Schlüssel data/raum-test/looks-pub.pem (RSA-OAEP). Den privaten Schlüssel kennt nur, wer den
 * Vorschau-Link mit Zugangscode hat (public/raum-test/schluessel.enc). Die Vorschau-Adressen sind
 * ohne Login erreichbar, deshalb liegt nichts im Klartext im Build.
 *
 * Der Build bricht nie ab: Bei Fehlern bleibt es bei den Looks aus daten.enc.
 */
import { createCipheriv, publicEncrypt, randomBytes, constants } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ZWEIG = 'claude/project-thread-u7cxx0';
const ZIEL = new URL('../public/raum-test/looks.enc', import.meta.url);
const PUB = new URL('../data/raum-test/looks-pub.pem', import.meta.url);
const BASIS = 'https://www.westwing.de';
const UA = 'Mozilla/5.0 (compatible; raum-test-import/0.1; einmaliger Test-Import)';
const RAEUME = [['wohnzimmer', 'Wohnzimmer', 30], ['schlafzimmer', 'Schlafzimmer', 10], ['esszimmer', 'Esszimmer', 10], ['arbeitszimmer', 'Arbeitszimmer', 8], ['flur', 'Flur', 8]];
const MAX = 64;
const env = process.env, jetzt = process.argv.includes('--jetzt');
const log = (...a) => console.log('[raum-looks]', ...a);

async function haupt() {
  if (!jetzt && env.VERCEL_GIT_COMMIT_REF !== ZWEIG) return log('anderer Branch, übersprungen');
  if (!existsSync(PUB)) return log('öffentlicher Schlüssel fehlt, übersprungen');
  const neu = jetzt || /\[looks\]/i.test(env.VERCEL_GIT_COMMIT_MESSAGE || '');
  if (!neu && env.VERCEL_BRANCH_URL) {
    try {
      const r = await fetch(`https://${env.VERCEL_BRANCH_URL}/raum-test/looks.enc`, { signal: AbortSignal.timeout(15000) });
      const t = r.ok ? await r.text() : '';
      if (t.length > 2000 && t.trim().startsWith('{')) { writeFileSync(ZIEL, t); return log('aus letzter Vorschau übernommen,', t.length, 'Zeichen'); }
      log('keine Datei in der letzten Vorschau (HTTP ' + r.status + '), lese neu ein');
    } catch (e) { log('letzte Vorschau nicht erreichbar:', e.message, '→ lese neu ein'); }
  }
  const looks = await lies();
  if (looks.length < 8) return log('zu wenige Looks (' + looks.length + '), nichts geschrieben');
  schreibe(looks);
}
function schreibe(looks) {
  const klar = Buffer.from(JSON.stringify({ stand: new Date().toISOString().slice(0, 10), looks }), 'utf8');
  const key = randomBytes(32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const d = Buffer.concat([iv, c.update(klar), c.final(), c.getAuthTag()]);
  const k = publicEncrypt({ key: readFileSync(PUB), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
  writeFileSync(ZIEL, JSON.stringify({ k: k.toString('base64'), d: d.toString('base64') }));
  log(looks.length, 'Looks verschlüsselt geschrieben,', klar.length, 'Byte');
}

/* ---------- Abruf mit Pause und robots.txt ---------- */
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let letzter = 0;
async function hole(pfad) {
  const rest = 1100 - (Date.now() - letzter); if (rest > 0) await warte(rest); letzter = Date.now();
  const res = await fetch(BASIS + pfad, { headers: { 'user-agent': UA, accept: 'text/html,*/*', 'accept-language': 'de-DE,de' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' bei ' + pfad);
  return res.text();
}
async function robots() {
  const regeln = [];
  try {
    let stern = false;
    for (const zeile of (await hole('/robots.txt')).split(/\r?\n/)) {
      const [k, ...r] = zeile.split(':'), key = k.trim().toLowerCase(), wert = r.join(':').trim();
      if (key === 'user-agent') stern = wert === '*';
      else if (stern && (key === 'disallow' || key === 'allow') && wert) regeln.push({ ok: key === 'allow', muster: wert });
    }
  } catch { /* keine robots.txt → erlaubt */ }
  return (pfad) => {
    let treffer = null;
    for (const r of regeln) {
      const re = new RegExp('^' + r.muster.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
      if (re.test(pfad) && (!treffer || r.muster.length > treffer.muster.length)) treffer = r;
    }
    return !treffer || treffer.ok;
  };
}

/* ---------- Datenstrom der Seite (React Router, "turbo-stream") auspacken ---------- */
function strom(html) {
  const re = /streamController\.enqueue\("((?:[^"\\]|\\.)*)"\)/g, werte = []; let m;
  while ((m = re.exec(html))) {
    let s; try { s = JSON.parse('"' + m[1] + '"'); } catch { continue; }
    for (const zeile of s.split('\n')) {
      if (!zeile) continue;
      const json = zeile[0] === '[' ? zeile : zeile.slice(zeile.indexOf(':') + 1);
      let arr; try { arr = JSON.parse(json); } catch { continue; }
      if (Array.isArray(arr)) for (const v of arr) werte.push(v);
    }
  }
  return werte;
}
function entfalte(werte, i, tiefe = 0) {
  if (typeof i !== 'number' || i < 0) return null; if (tiefe > 12) return null;
  const v = werte[i]; if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return typeof v[0] === 'string' ? v : v.map((x) => entfalte(werte, x, tiefe + 1));
  const o = {}; for (const k in v) o[werte[Number(k.slice(1))]] = entfalte(werte, v[k], tiefe + 1); return o;
}
function findeLook(html, slug) {
  const w = strom(html);
  for (let i = 0; i < w.length; i++) {
    const o = w[i]; if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    const namen = Object.keys(o).map((k) => w[Number(k.slice(1))]);
    if (!namen.includes('products') || !namen.includes('hotspots') || !namen.includes('slug')) continue;
    if (w[o[Object.keys(o)[namen.indexOf('slug')]]] === slug) return entfalte(w, i);
  }
  return null;
}

const preis = (x) => { const a = x && typeof x === 'object' ? x.amount : x; const n = Number(a); return a != null && isFinite(n) && n > 0 ? String(Math.round(n * 100) / 100).replace('.', ',') : ''; };
const sauber = (s) => String(s || '').replace(/[\n\r]/g, ' ').trim();
const ohne = /voucher|gift card|book|service/i;
const adresse = (u) => { const roh = String(u).replace(/^\/\//, 'https://').split('?')[0]; try { return encodeURI(decodeURI(roh)); } catch { return encodeURI(roh); } };

function forme(L, slug, raum) {
  const f = ((L.image || {}).mobile || (L.image || {}).desktop || {}).file; if (!f || !f.url) return null;
  const maß = (f.details || {}).image || {}; if (!maß.width || !maß.height) return null;
  const nachId = {}; for (const p of L.products || []) if (p && p.id) nachId[p.id] = p;
  const gesehen = new Set(), punkte = [];
  for (const h of L.hotspots || []) {
    const p = nachId[h.variantGid]; if (!p || !p.product || !p.product.handle) continue;
    const tags = p.product.tags || [], en = sauber((tags.find((t) => /^Lowest category:/.test(t)) || tags.filter((t) => /^Category:/.test(t)).pop() || '').replace(/^[^:]*:\s*/, ''));
    if (ohne.test(en) || gesehen.has(p.product.handle)) continue; gesehen.add(p.product.handle);
    const pr = preis(p.price), alt = preis(p.compareAtPrice);
    punkte.push({ t: Math.round(h.top * 10) / 10, l: Math.round(h.left * 10) / 10, slug: p.product.handle, titel: sauber(p.product.title), marke: sauber((p.product.displayBrand || {}).value), preis: pr, alt: alt && alt !== pr ? alt : '', en });
    if (punkte.length >= 10) break;
  }
  if (punkte.length < 2) return null;
  return { slug, raum, bild: adresse(f.url), w: maß.width, h: maß.height, punkte };
}

async function lies() {
  const darf = await robots(), slugs = [], looks = [], fehler = [];
  for (const [pfad, name, anzahl] of RAEUME) {
    const p = `/looks/room:${pfad}/`;
    if (!darf(p)) { log(p, 'durch robots.txt gesperrt'); continue; }
    try {
      const html = await hole(p), neu = [...new Set([...html.matchAll(/\/looks\/detail\/([a-z0-9-]+)\//g)].map((m) => m[1]))].filter((s) => !slugs.some((x) => x[0] === s)).slice(0, anzahl);
      neu.forEach((s) => slugs.push([s, name])); log(name + ':', neu.length, 'Looks gefunden');
    } catch (e) { log(name + ':', e.message); }
  }
  for (const [slug, raum] of slugs.slice(0, MAX)) {
    const p = `/looks/detail/${slug}/`;
    if (!darf(p)) continue;
    try {
      const L = findeLook(await hole(p), slug), look = L && forme(L, slug, raum);
      if (look) looks.push(look); else fehler.push(slug + (L ? ' (zu wenig Daten)' : ' (nicht gefunden)'));
    } catch (e) { fehler.push(slug + ' ' + e.message); if (fehler.length > 12 && !looks.length) break; }
  }
  log('gelesen:', looks.length, 'von', Math.min(slugs.length, MAX), '· Hotspots:', looks.reduce((s, l) => s + l.punkte.length, 0));
  if (fehler.length) log('ohne Ergebnis:', fehler.slice(0, 12).join(', '));
  return looks;
}

haupt().catch((e) => log('abgebrochen:', e.message));
