#!/usr/bin/env node
/**
 * Welt „Im Wohnzimmer“ (nur Vorschau): packt die Händler-Testdaten in eine verschlüsselte Datei.
 *
 * Warum verschlüsselt? Repo und Vorschau-Adressen sind öffentlich. Solange es keine Freigabe des Händlers
 * (Partnerprogramm, Feed) gibt, stehen Titel, Preise und Bildadressen nirgends im Klartext. Der Schlüssel
 * steckt nur im Vorschau-Link (#k=…) und nie im Repo.
 *
 * Quelle (gitignored, nur lokal bzw. im Projektordner):
 *   data/wohnen/westwing.psv         kat|handle|bilddatei|titel|marke|preis|altpreis|farbe|bbox|rgb
 *   data/wohnen/westwing-farben.psv  je Produkt eine Zeile mit 26 Zeichen, aus dem Produktbild gemessen:
 *        Hauptfarbe (6 hex) + Zweitfarbe (6 hex) + Anteil Hauptfarbe % (2) + Sättigung (2) + Helligkeitsstreuung·200 (2)
 *        + Farbton-Streuung·99 (2) + Buntheit·200 (2) + Seitenverhältnis·20 (2) + Füllgrad·99 (2)
 * Ziel:
 *   public/daten/wohnen.enc          AES-256-GCM, base64 (12 Byte IV + Daten + 16 Byte Prüfwert)
 *
 *   WOHNEN_KEY=<32 Byte, base64url> node scripts/wohnen-daten.mjs
 *
 * Hier wird auch die Stilgruppe je Teil bestimmt (aus Farbe und Stichworten im Titel), damit der Browser
 * nur noch auspacken muss. Regeln übernommen aus dem Konzept-Vergleich (Kombi-Wand, 11.12.2026).
 */
import { createCipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const lies = (n) => { const u = new URL('../data/wohnen/' + n, import.meta.url); return existsSync(u) ? readFileSync(u, 'utf8') : ''; };
const key = Buffer.from(process.env.WOHNEN_KEY || '', 'base64url');
if (key.length !== 32) throw new Error('WOHNEN_KEY fehlt oder hat nicht 32 Byte (base64url)');
const zeilen = lies('westwing.psv').split(/\r?\n/).map((z) => z.trim()).filter((z) => z && z.split('|').length >= 10);
const farben = lies('westwing-farben.psv').split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
if (!zeilen.length) throw new Error('data/wohnen/westwing.psv fehlt oder ist leer');
if (farben.length !== zeilen.length) throw new Error(`Farbwerte (${farben.length}) passen nicht zur Produktliste (${zeilen.length})`);

/** Welche Händler-Kategorie hängt in welchem Bereich der Wand? Bilder gehören in die Welt „An der Wand“ und bleiben hier draußen. */
const ART = {
  sofas: ['Sofa', 'sofas-sessel'], sessel: ['Sessel', 'sofas-sessel'],
  couchtische: ['Couchtisch', 'tische'], beistelltische: ['Beistelltisch', 'tische'], sideboards: ['Sideboard', 'tische'],
  stehleuchten: ['Stehleuchte', 'licht-deko'], pendelleuchten: ['Pendelleuchte', 'licht-deko'], tischleuchten: ['Tischleuchte', 'licht-deko'], vasen: ['Vase', 'licht-deko'],
  teppiche: ['Teppich', 'teppiche'],
};
const STOFF = [['boucle', /bouclé|teddy|kunstfell|flausch|hochflor/], ['holz', /holz|eiche|mango|nuss|gummibaum|esche/], ['stein', /marmor|travertin|beton|stein|terrazzo/], ['samt', /samt|cord|chenille/], ['natur', /leinen|woll|jute|rattan|geflecht|washi|papier|federn/], ['metall', /metall|chrom|stahl|gold|messing/], ['glas', /glas|acryl|transparent/], ['leder', /leder/]];

const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
const rund = (v, n = 3) => Number(v.toFixed(n));

const teile = [];
zeilen.forEach((z, i) => {
  const [kat, slug, bild, titel, marke, preis, alt, farbe] = z.split('|');
  if (!ART[kat]) return;
  const x = farben[i];
  const c1 = hex(x.slice(0, 6)), c2 = hex(x.slice(6, 12)), anteil = +x.slice(12, 14) / 100, streu = +x.slice(16, 18) / 200, hueStreu = +x.slice(18, 20) / 99, chr = +x.slice(20, 22) / 200;
  const h1 = hsl(c1), h2 = hsl(c2), w1 = anteil, w2 = (1 - anteil) * .7, ch = (h) => h[1] * (1 - Math.abs(2 * h[2] - 1)), k1 = ch(h1), k2 = ch(h2);
  const L = (h1[2] * w1 + h2[2] * w2) / (w1 + w2);
  const warm = (Math.cos((h1[0] - 40) * Math.PI / 180) * k1 * w1 + Math.cos((h2[0] - 40) * Math.PI / 180) * k2 * w2) / (w1 + w2);
  const chroma = Math.max(chr, (k1 * w1 + k2 * w2) / (w1 + w2));
  const hue = k1 >= k2 * .8 ? h1[0] : h2[0];
  const t = titel.toLowerCase(), kw = (re) => re.test(t), braun = hue >= 10 && hue <= 50 && L < .62, hueEff = hueStreu * Math.min(1, chroma / .08);
  const muster = kw(/muster|ornament|abstrakt|streifen|iris apfel|karo|gestreift/) || farbe === 'Bunt';
  let stil;
  if ((chroma > .2 && !braun && L > .22) || hueEff > .12 || (muster && chroma > .1)) stil = 'farbe';
  else if (L < .36 || (kw(/samt|marmor|nussbaum|rauch|schwarz/) && L < .5)) stil = 'dunkel';
  else if (kw(/metall|glas|chrom|led|stahl|acryl|panthella|design|marmor/) && chroma < .16 && !braun) stil = 'klar';
  else if (braun || (kw(/holz|eiche|mango|nuss|rattan|jute|leinen|woll|travertin|steingut|washi|geflecht|geflocht|handgef|handgew|handget|keramik|papier/) && L < .8)) stil = 'natur';
  else if (L > .66) stil = 'soft';
  else stil = warm > .03 ? 'natur' : 'klar';
  teile.push({
    id: slug, kat, art: ART[kat][0], bereich: ART[kat][1], bild, titel, marke, preis, alt, farbe,
    euro: Number(String(preis).replace(/\./g, '').replace(',', '.')) || 0,
    c1: x.slice(0, 6), c2: x.slice(6, 12), anteil, L: rund(L), chroma: rund(chroma), hue: Math.round(hue), warm: rund(warm), streu: rund(streu),
    stil, stoff: STOFF.filter(([, re]) => re.test(t)).map(([n]) => n),
  });
});
// Preislage: Preis im Verhältnis zur Mitte der eigenen Art (1 = Mitte)
for (const kat of new Set(teile.map((t) => t.kat))) {
  const gruppe = teile.filter((t) => t.kat === kat), s = gruppe.map((t) => t.euro).sort((a, b) => a - b), med = s[s.length >> 1] || 1;
  for (const t of gruppe) t.lage = rund(t.euro / med, 2);
}
for (const t of teile) { delete t.kat; delete t.euro; }

const daten = { stand: '2026-12-10', haendler: 'Westwing', basis: 'https://www.westwing.de/', cdn: 'https://cdn.shopify.com/s/files/1/0613/3107/9307/files/', teile };
const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
const geheim = Buffer.concat([c.update(Buffer.from(JSON.stringify(daten), 'utf8')), c.final()]);
mkdirSync(new URL('../public/daten/', import.meta.url), { recursive: true });
writeFileSync(new URL('../public/daten/wohnen.enc', import.meta.url), Buffer.concat([iv, geheim, c.getAuthTag()]).toString('base64'));
const zaehl = (f) => Object.entries(teile.reduce((o, t) => (o[f(t)] = (o[f(t)] || 0) + 1, o), {})).map(([k, v]) => `${k} ${v}`).join(', ');
console.log(`[wohnen] ${teile.length} Teile → public/daten/wohnen.enc\n  Bereiche: ${zaehl((t) => t.bereich)}\n  Stil: ${zaehl((t) => t.stil)}`);
