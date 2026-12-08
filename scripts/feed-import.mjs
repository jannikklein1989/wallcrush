#!/usr/bin/env node
/**
 * GERÜST (noch nicht aktiv): Täglicher Preis-Import aus Partner-Feeds → data/angebote.json.
 * Gedacht für einen täglichen Lauf (z. B. GitHub Action oder Cron beim späteren Hoster),
 * danach `npm run build` und Deploy, damit die statischen Seiten den neuen Stand zeigen.
 *
 * Erwartet data/feeds.json:
 *   [{ "partnerId": "shop-x", "url": "https://…/feed.csv", "format": "csv",
 *      "felder": { "motivId": "sku", "preis": "price", "url": "deeplink" } }]
 * Kein Amazon (Entscheidung 8.12.2026).
 */
import { readFile, writeFile } from 'node:fs/promises';

const feeds = JSON.parse(await readFile(new URL('../data/feeds.json', import.meta.url), 'utf8').catch(() => '[]'));
if (!feeds.length) {
  console.log('Keine Feeds in data/feeds.json – Demo-Preise bleiben.');
  process.exit(0);
}

function parseCsv(text) {
  const [kopf, ...zeilen] = text.trim().split(/\r?\n/);
  const spalten = kopf.split(/[;,]/).map((s) => s.trim());
  return zeilen.map((z) => Object.fromEntries(z.split(/[;,]/).map((v, i) => [spalten[i], v.trim()])));
}

const angebote = [];
for (const f of feeds) {
  const res = await fetch(f.url);
  if (!res.ok) { console.warn(`Feed ${f.partnerId}: HTTP ${res.status}, übersprungen`); continue; }
  const roh = f.format === 'json' ? await res.json() : parseCsv(await res.text());
  for (const z of roh) {
    const preis = Number(String(z[f.felder.preis]).replace(',', '.'));
    if (!z[f.felder.motivId] || !Number.isFinite(preis)) continue;
    angebote.push({ motivId: z[f.felder.motivId], partnerId: f.partnerId, abPreis: preis, waehrung: 'EUR', url: z[f.felder.url] ?? null });
  }
}
const stand = new Date().toISOString().slice(0, 10);
await writeFile(new URL('../data/angebote.json', import.meta.url), JSON.stringify({ stand, platzhalter: false, angebote }, null, 1));
console.log(`${angebote.length} Angebote geschrieben, Stand ${stand}`);
