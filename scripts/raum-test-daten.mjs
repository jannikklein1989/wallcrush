#!/usr/bin/env node
/**
 * RAUM-TEST (nur Vorschau): packt die Testdaten für public/raum-test/ in eine verschlüsselte Datei.
 *
 * Die Produktliste (Titel, Preis, Bild-Adresse, Link) stammt aus einem Test-Import von westwing.de
 * und liegt absichtlich NICHT lesbar im öffentlichen Repo:
 *   data/raum-test/westwing.psv        Produkte, Klartext, gitignored (nur lokal)
 *   data/raum-test/westwing-looks.psv  Raumfotos ("Looks") mit Hotspots, Klartext, gitignored
 *   public/raum-test/daten.enc         beides verschlüsselt (AES-256-GCM), im Repo
 * Der Schlüssel steht nirgends im Repo. Die Seite bekommt ihn über den Link (#k=…) und entschlüsselt im Browser.
 *
 *   RAUM_TEST_KEY=<32 Byte, base64url> node scripts/raum-test-daten.mjs
 *
 * Produkte, Spalten je Zeile (durch | getrennt), entsprechen den üblichen Feed-Feldern:
 *   kategorie | slug (→ produktUrl) | bilddatei (→ bildUrl) | titel | marke | preis | altpreis | farbe | bbox | farbwert
 * Looks: Zeile "L|slug|bild|breite|hoehe", darunter je Hotspot "H|oben %|links %|slug|titel|marke|preis|altpreis|kategorie (en)".
 * Bilder werden nie kopiert: Die Seite lädt sie direkt vom Händler-CDN.
 */
import { createCipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const lies = (n) => { const u = new URL('../data/raum-test/' + n, import.meta.url); return existsSync(u) ? readFileSync(u, 'utf8') : ''; };
const ZIEL = new URL('../public/raum-test/daten.enc', import.meta.url);
const key = Buffer.from(process.env.RAUM_TEST_KEY || '', 'base64url');
if (key.length !== 32) throw new Error('RAUM_TEST_KEY fehlt oder hat nicht 32 Byte (base64url)');

const zeilen = lies('westwing.psv').split(/\r?\n/).map((z) => z.trim()).filter((z) => z && z.split('|').length >= 10);
const CMS = 'https://cdn-cms-ww.westwing.com/hjjyw06csfy9/';
const looks = [];
for (const z of lies('westwing-looks.psv').split(/\r?\n/)) {
  const t = z.trim().split('|');
  if (t[0] === 'L' && t.length >= 5) looks.push({ slug: t[1], bild: t[2].replace(/^~/, CMS), w: Number(t[3]), h: Number(t[4]), punkte: [] });
  else if (t[0] === 'H' && t.length >= 9 && looks.length) looks[looks.length - 1].punkte.push({ t: Number(t[1]), l: Number(t[2]), slug: t[3], titel: t[4], marke: t[5] === 'WC' ? 'Westwing Collection' : t[5], preis: t[6], alt: t[7], en: t[8] });
}
const daten = {
  stand: '2026-12-10',
  haendler: 'Westwing',
  basis: 'https://www.westwing.de/',
  cdn: 'https://cdn.shopify.com/s/files/1/0613/3107/9307/files/',
  zeilen,
  looks,
};
// Format: base64( iv[12] + geheimtext + tag[16] ), so liest es WebCrypto direkt
const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
const geheim = Buffer.concat([c.update(Buffer.from(JSON.stringify(daten), 'utf8')), c.final()]);
writeFileSync(ZIEL, Buffer.concat([iv, geheim, c.getAuthTag()]).toString('base64'));
console.log(`[raum-test] ${zeilen.length} Produkte, ${looks.length} Raumfotos → public/raum-test/daten.enc`);
