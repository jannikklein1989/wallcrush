#!/usr/bin/env node
/**
 * TEST-IMPORT (nur privat/Preview): Holt Poster von einer Händler-Seite und schreibt sie
 * im selben Format, das später ein Affiliate-Feed (Awin, CJ, Daisycon …) liefert.
 *
 *   node scripts/import-shop.mjs "https://haendler.de/poster/kategorie/" [weitere URLs] [--max 60]
 *   oder per Umgebungsvariable:  IMPORT_URLS="url1,url2"  IMPORT_MAX=60
 *
 * Ergebnis: data/import/produkte.json  →  { quelle, stand, produkte: [Produkt] }
 *   Produkt = { id, titel, haendler, bildUrl, preis, waehrung, produktUrl, kategorie, w, h }
 *   Diese Felder entsprechen 1:1 den üblichen Feed-Spalten, z. B. Awin:
 *   aw_product_id → id, product_name → titel, merchant_name → haendler, merchant_image_url → bildUrl,
 *   search_price → preis, currency → waehrung, aw_deep_link → produktUrl, merchant_category → kategorie.
 *   Ein späterer Feed ist damit nur eine weitere Quelle, die dieselbe Datei schreibt.
 *
 * Reihenfolge der Erkennung: JSON-LD (Product/ItemList) → Next.js-Daten → HTML-Karten.
 * Fehlen Bilder in der Liste, werden die Produktseiten einzeln gelesen (JSON-LD, sonst og:image).
 * Prüft robots.txt, fragt höchstens 1 Seite pro Sekunde ab. Bilder werden NICHT gespeichert:
 * Die Wand lädt sie direkt vom Händler (nur Bildmaße werden gemessen).
 * Schlägt etwas fehl, bleibt die Wand bei den Demo-Motiven; der Build bricht nie ab.
 */
import { mkdir, writeFile } from 'node:fs/promises';

const ZIEL = new URL('../data/import/produkte.json', import.meta.url);
const UA = 'Mozilla/5.0 (compatible; WallcrushTestImport/0.1; private test)';
const args = process.argv.slice(2);
const maxIdx = args.indexOf('--max');
const MAX = Number(maxIdx >= 0 ? args[maxIdx + 1] : process.env.IMPORT_MAX) || 60;
const cliUrls = args.filter((a, i) => !a.startsWith('--') && !(maxIdx >= 0 && i === maxIdx + 1));
const urls = (cliUrls.length ? cliUrls : (process.env.IMPORT_URLS || process.env.IMPORT_URL || '').split(/[,\s]+/)).filter(Boolean);

const leer = async (grund) => {
  await mkdir(new URL('./', ZIEL), { recursive: true });
  await writeFile(ZIEL, JSON.stringify({ quelle: null, stand: null, hinweis: grund, produkte: [] }, null, 1));
  console.log(`[import] ${grund} → Demo-Motive bleiben.`);
};

if (!urls.length) { await leer('Keine IMPORT_URLS gesetzt'); process.exit(0); }

const warte = (ms) => new Promise((r) => setTimeout(r, ms));
let letzter = 0;
async function hole(url, art = 'text') {
  const jetzt = Date.now();
  if (jetzt - letzter < 1000) await warte(1000 - (jetzt - letzter));
  letzter = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: art === 'bild' ? 'image/*' : 'text/html,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} bei ${url}`);
  return art === 'bild' ? Buffer.from(await res.arrayBuffer()) : res.text();
}

// ---------- robots.txt (einfach: Gruppe "User-agent: *", längster Treffer gewinnt) ----------
const robotsCache = new Map();
async function erlaubt(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let regeln = [];
    try {
      const txt = await hole(`${u.origin}/robots.txt`);
      let inStern = false;
      for (const zeile of txt.split(/\r?\n/)) {
        const [k, ...rest] = zeile.split(':');
        const key = k.trim().toLowerCase(), wert = rest.join(':').trim();
        if (key === 'user-agent') inStern = wert === '*';
        else if (inStern && (key === 'disallow' || key === 'allow') && wert) regeln.push({ erlaubt: key === 'allow', muster: wert });
      }
    } catch { /* keine robots.txt → erlaubt */ }
    robotsCache.set(u.origin, regeln);
  }
  const pfad = u.pathname + u.search;
  let treffer = null;
  for (const r of robotsCache.get(u.origin)) {
    const re = new RegExp('^' + r.muster.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(pfad) && (!treffer || r.muster.length > treffer.muster.length)) treffer = r;
  }
  return !treffer || treffer.erlaubt;
}

// ---------- Hilfen ----------
const ent = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const abs = (href, basis) => { try { return new URL(ent(href), basis).href; } catch { return null; } };
const preisZahl = (p) => { if (p == null) return null; const n = Number(String(p).replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
const ersteBild = (img) => (Array.isArray(img) ? ersteBild(img[0]) : typeof img === 'object' && img ? img.url || img.contentUrl : img) || null;

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { out.push(JSON.parse(m[1].trim())); } catch { /* kaputtes JSON-LD ignorieren */ }
  }
  const flach = [];
  const lauf = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(lauf); flach.push(x); if (x['@graph']) lauf(x['@graph']); if (x.itemListElement) lauf(x.itemListElement); if (x.item) lauf(x.item); };
  out.forEach(lauf);
  return flach;
}
const istProdukt = (o) => [].concat(o['@type'] || []).some((t) => /Product/i.test(t));
function ausLd(o, basis) {
  const angebot = [].concat(o.offers || [])[0] || {};
  return {
    titel: ent(o.name), bildUrl: abs(ersteBild(o.image), basis), produktUrl: abs(o.url || angebot.url || basis, basis),
    preis: preisZahl(angebot.lowPrice ?? angebot.price), waehrung: angebot.priceCurrency || 'EUR',
    haendler: '', kategorie: ent(o.category || ''),
    sku: o.sku || o.productID || null,
  };
}
const meta = (html, name) => ent(html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)`, 'i'))?.[1]
  || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`, 'i'))?.[1] || '');

/** Next.js/Nuxt-Daten: sucht Objekte mit Name + Bild + Link */
function ausAppDaten(html, basis) {
  const roh = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!roh) return [];
  let daten; try { daten = JSON.parse(roh); } catch { return []; }
  const gefunden = [];
  const lauf = (x, tiefe = 0) => {
    if (!x || typeof x !== 'object' || tiefe > 40) return;
    if (Array.isArray(x)) return x.forEach((y) => lauf(y, tiefe + 1));
    const name = x.name || x.title || x.productName;
    const bild = ersteBild(x.image || x.images || x.imageUrl || x.primaryImage || x.thumbnail);
    const link = x.url || x.href || x.slug || x.uri;
    if (typeof name === 'string' && typeof bild === 'string' && typeof link === 'string') {
      gefunden.push({ titel: ent(name), bildUrl: abs(bild, basis), produktUrl: abs(link, basis), preis: preisZahl(x.price?.value ?? x.price?.amount ?? x.price ?? x.minPrice), waehrung: 'EUR', haendler: '', kategorie: '' });
      return;
    }
    Object.values(x).forEach((y) => lauf(y, tiefe + 1));
  };
  lauf(daten);
  return gefunden;
}

/** HTML-Fallback: Links auf Produktseiten, möglichst mit Bild darin */
function ausHtml(html, basis) {
  const host = new URL(basis).host;
  const karten = new Map();
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = abs(m[1], basis);
    const pfad = url ? new URL(url).pathname : '';
    const istProduktLink = /\/(p|product|produkt|products|artikel|poster|displate)\/[^?]*[a-z0-9-]{4,}/i.test(pfad) || /-[a-z0-9]*\d{4,}[a-z0-9]*\.html$/i.test(pfad);
    if (!url || new URL(url).host !== host || !istProduktLink) continue;
    if (url.replace(/\/$/, '') === basis.replace(/\/$/, '')) continue;
    const inhalt = m[2];
    const img = inhalt.match(/<img\b[^>]*>/i)?.[0] || '';
    const src = img.match(/\b(?:data-src|src)=["']([^"']+)["']/i)?.[1] || img.match(/srcset=["']([^"'\s,]+)/i)?.[1];
    const titel = ent(img.match(/alt=["']([^"']+)/i)?.[1] || inhalt.replace(/<[^>]+>/g, ' '));
    const alt = karten.get(url) || {};
    karten.set(url, { titel: alt.titel || titel, bildUrl: alt.bildUrl || (src && !src.startsWith('data:') ? abs(src, basis) : null), produktUrl: url, preis: null, waehrung: 'EUR', haendler: '', kategorie: '' });
  }
  return [...karten.values()].filter((k) => k.titel && k.titel.length > 2);
}

async function produktSeite(url) {
  if (!(await erlaubt(url))) return null;
  const html = await hole(url);
  if (process.env.IMPORT_DEBUG && !produktSeite.debug) {
    produktSeite.debug = true;
    await mkdir(new URL('../public/import-debug/', import.meta.url), { recursive: true });
    await writeFile(new URL('../public/import-debug/produkt.html.txt', import.meta.url), html);
  }
  const p = jsonLd(html).find(istProdukt);
  if (p) return ausLd(p, url);
  return { titel: meta(html, 'og:title'), bildUrl: abs(meta(html, 'og:image'), url), produktUrl: url, preis: preisZahl(meta(html, 'product:price:amount')), waehrung: 'EUR', haendler: '', kategorie: '' };
}

// ---------- Ablauf ----------
let produkte = [];
const proUrl = [];
const bericht = [];
for (const url of urls) {
  try {
    if (!(await erlaubt(url))) { bericht.push(`${url}: durch robots.txt gesperrt, übersprungen`); continue; }
    const html = await hole(url);
    if (process.env.IMPORT_DEBUG) {
      await mkdir(new URL('../public/import-debug/', import.meta.url), { recursive: true });
      await writeFile(new URL(`../public/import-debug/liste-${proUrl.length}.html.txt`, import.meta.url), html);
    }
    // Alle Wege probieren, der mit den meisten Treffern gewinnt
    const wege = [
      ['JSON-LD', jsonLd(html).filter(istProdukt).map((o) => ausLd(o, url))],
      ['App-Daten', ausAppDaten(html, url)],
      ['HTML', ausHtml(html, url)],
    ].sort((a, b) => b[1].length - a[1].length);
    let [weg, liste] = wege[0];
    // Einzelne Produktseite statt Liste?
    if (!liste.length && meta(html, 'og:image')) { liste = [await produktSeite(url)].filter(Boolean); weg = 'OpenGraph'; }
    const host = new URL(url).host.replace(/^www\./, '').split('.')[0];
    const siteName = meta(html, 'og:site_name') || host.charAt(0).toUpperCase() + host.slice(1);
    const katAusUrl = new URL(url).pathname.split('/').filter(Boolean).pop() || '';
    liste.forEach((p) => { p.haendler ||= siteName; p.kategorie ||= katAusUrl; });
    bericht.push(`${url}: ${liste.length} Produkte über ${weg}`);
    proUrl.push(liste);
  } catch (e) { bericht.push(`${url}: Fehler – ${e.message}`); }
}

// Abwechselnd mischen: erst die Listen je Händler, dann die Händler untereinander (jeder Händler gleich stark)
const mische = (listen) => { const out = []; for (let i = 0; listen.some((l) => i < l.length); i++) for (const l of listen) if (l[i]) out.push(l[i]); return out; };
const proHost = new Map();
proUrl.forEach((l) => { if (!l.length) return; const h = new URL(l[0].produktUrl).host; proHost.set(h, [...(proHost.get(h) || []), l]); });
const AUSSCHLUSS = new RegExp(process.env.IMPORT_AUSSCHLUSS || 'spiegel|mirror|regal|shelf|bilderrahmen|deko-objekt|skulptur|sculpture|vase|kerze|uhr\\b|clock|haken|garderobe', 'i');
const jeHost = [...proHost.values()].map((listen) => {
  const gesehenH = new Set();
  return mische(listen).filter((p) => !AUSSCHLUSS.test(`${p.titel} ${p.produktUrl}`) && !gesehenH.has(p.produktUrl) && gesehenH.add(p.produktUrl));
});
produkte = mische(jeHost);
// Doppelte raus, auf MAX begrenzen
const gesehen = new Set();
produkte = produkte.filter((p) => p.produktUrl && !gesehen.has(p.produktUrl) && gesehen.add(p.produktUrl)).slice(0, MAX);

// Fehlende Bilder/Preise von den Produktseiten holen
let nachgeladen = 0;
for (const p of produkte) {
  if (p.bildUrl && p.preis) continue;
  try {
    const d = await produktSeite(p.produktUrl);
    if (d) { p.bildUrl ||= d.bildUrl; p.preis ??= d.preis; p.titel = d.titel || p.titel; p.kategorie ||= d.kategorie; nachgeladen++; }
  } catch { /* einzelnes Produkt überspringen */ }
}

// Bildmaße messen (Bild wird nur kurz geladen, nicht gespeichert)
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* ohne sharp: 2:3 annehmen */ }
const fertig = [];
// Vorschaubilder groß machen: Shopify-CDN liefert per ?width= jede Größe, Zuschnitt (crop/height) entfernen
function gross(url) {
  try {
    const u = new URL(url);
    if (u.host === 'cdn.shopify.com' || u.pathname.includes('/cdn/shop/')) { u.searchParams.delete('height'); u.searchParams.delete('crop'); u.searchParams.set('width', '900'); }
    return u.href;
  } catch { return url; }
}
async function masse(url) {
  if (!sharp) return { w: 1000, h: 1500 };
  const md = await sharp(await hole(url, 'bild')).metadata();
  return { w: md.width, h: md.height };
}
for (const p of produkte) {
  if (!p.bildUrl) continue;
  p.bildUrl = gross(p.bildUrl);
  let w, h;
  try {
    ({ w, h } = await masse(p.bildUrl));
    // Zu klein (Farbfeld/Thumbnail)? → Bild von der Produktseite nehmen
    if (Math.max(w, h) < 400) {
      const d = await produktSeite(p.produktUrl).catch(() => null);
      if (d?.bildUrl) { p.bildUrl = gross(d.bildUrl); ({ w, h } = await masse(p.bildUrl)); }
      if (Math.max(w, h) < 400) continue;
    }
  } catch { continue; } // Bild nicht ladbar → Produkt weglassen
  const slug = new URL(p.produktUrl).pathname.split('/').filter(Boolean).pop() || 'produkt';
  fertig.push({ id: `imp-${String(fertig.length + 1).padStart(3, '0')}`, slug, titel: p.titel.replace(/\s+(Poster|Print|Kunstdruck)$/i, ''), haendler: p.haendler, bildUrl: p.bildUrl, preis: p.preis, waehrung: p.waehrung || 'EUR', produktUrl: p.produktUrl, kategorie: p.kategorie || '', w, h });
}

console.log('[import] ' + bericht.join('\n[import] '));
console.log(`[import] ${nachgeladen} Produktseiten nachgeladen, ${fertig.length} Produkte mit Bild`);
if (!fertig.length) { await leer('Import ohne Ergebnis'); process.exit(0); }
await mkdir(new URL('./', ZIEL), { recursive: true });
if (process.env.IMPORT_DEBUG) await writeFile(new URL('../public/import-debug/produkte.json', import.meta.url), JSON.stringify(fertig, null, 1));
await writeFile(ZIEL, JSON.stringify({ quelle: { typ: 'shop-seite', urls }, stand: new Date().toISOString(), hinweis: 'TEST – Händlerbilder nur verlinkt, nicht live verwenden', bericht, produkte: fertig }, null, 1));
console.log(`[import] ${fertig.length} Produkte → data/import/produkte.json`);
