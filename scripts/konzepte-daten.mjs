#!/usr/bin/env node
/**
 * KONZEPT-VERGLEICH (nur Vorschau): packt die Testdaten für public/konzepte/ in eine verschlüsselte Datei.
 *
 * Quelle sind dieselben Klartext-Dateien wie beim Raum-Test (gitignored, nur lokal):
 *   data/raum-test/westwing.psv         Produkte (siehe scripts/raum-test-daten.mjs)
 *   data/raum-test/westwing-farben.psv  je Produkt eine Zeile, aus dem freigestellten Produktbild gemessen:
 *        Hauptfarbe (6 hex) + Zweitfarbe (6 hex) + Anteil Hauptfarbe % (2) + Sättigung (2) + Helligkeitsstreuung·200 (2)
 *        + Farbton-Streuung·99 (2) + Buntheit·200 (2) + Seitenverhältnis·20 (2) + Füllgrad·99 (2)
 *   public/konzepte/daten.enc           beides verschlüsselt (AES-256-GCM), im Repo
 * Der Schlüssel ist derselbe wie beim Raum-Test und steht nirgends im Repo (Link-Fragment #k=…).
 *
 *   RAUM_TEST_KEY=<32 Byte, base64url> node scripts/konzepte-daten.mjs
 */
import { createCipheriv, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const lies = (n) => { const u = new URL('../data/raum-test/' + n, import.meta.url); return existsSync(u) ? readFileSync(u, 'utf8') : ''; };
const key = Buffer.from(process.env.RAUM_TEST_KEY || '', 'base64url');
if (key.length !== 32) throw new Error('RAUM_TEST_KEY fehlt oder hat nicht 32 Byte (base64url)');
const zeilen = lies('westwing.psv').split(/\r?\n/).map((z) => z.trim()).filter((z) => z && z.split('|').length >= 10);
const farben = lies('westwing-farben.psv').split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
if (farben.length !== zeilen.length) throw new Error(`Farbwerte (${farben.length}) passen nicht zur Produktliste (${zeilen.length})`);
const daten = { stand: '2026-12-10', haendler: 'Westwing', basis: 'https://www.westwing.de/', cdn: 'https://cdn.shopify.com/s/files/1/0613/3107/9307/files/', zeilen, farben, looks: [] };
const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
const geheim = Buffer.concat([c.update(Buffer.from(JSON.stringify(daten), 'utf8')), c.final()]);
writeFileSync(new URL('../public/konzepte/daten.enc', import.meta.url), Buffer.concat([iv, geheim, c.getAuthTag()]).toString('base64'));
console.log(`[konzepte] ${zeilen.length} Produkte mit Farbwerten → public/konzepte/daten.enc`);
