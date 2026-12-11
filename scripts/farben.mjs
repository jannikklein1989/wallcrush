/**
 * Misst je Bild die zwei wichtigsten Farben. Der Motor braucht sie für die Passung
 * (Kombi-Wand: „was passt zu diesem Teil?“, später auch für die Brücken zwischen den Welten).
 *
 * Aufruf:  node scripts/farben.mjs            (Wand-Welt: public/motive/klein → data/farben-wand.json)
 * Ergebnis je Bild: "<Hauptfarbe hex6> <Zweitfarbe hex6> <Anteil der Hauptfarbe in %>"
 * Nur neu laufen lassen, wenn Bilder dazukommen. Die Datei liegt im Repo.
 */
import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const [ordner = 'public/motive/klein', ziel = 'data/farben-wand.json'] = process.argv.slice(2);
const hex = (c) => c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

async function messe(datei) {
  const { data } = await sharp(datei).resize(48, 48, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // Grobe Töpfe (je Kanal 5 Stufen), darin die echten Mittelwerte sammeln
  const topf = new Map();
  for (let i = 0; i < data.length; i += 3) {
    const k = (Math.round(data[i] / 51) * 36) + (Math.round(data[i + 1] / 51) * 6) + Math.round(data[i + 2] / 51);
    const t = topf.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    t.n++; t.r += data[i]; t.g += data[i + 1]; t.b += data[i + 2];
    topf.set(k, t);
  }
  const liste = [...topf.values()].map((t) => ({ n: t.n, c: [t.r / t.n, t.g / t.n, t.b / t.n] })).sort((a, b) => b.n - a.n);
  // Nahe Töpfe zusammenlegen, damit ein Verlauf nicht als zwei Farben zählt
  const farben = [];
  for (const t of liste) {
    const nah = farben.find((f) => Math.hypot(f.c[0] - t.c[0], f.c[1] - t.c[1], f.c[2] - t.c[2]) < 58);
    if (nah) { nah.c = nah.c.map((v, i) => (v * nah.n + t.c[i] * t.n) / (nah.n + t.n)); nah.n += t.n; } else farben.push({ ...t });
  }
  farben.sort((a, b) => b.n - a.n);
  const [a, b = a] = farben;
  return `${hex(a.c)} ${hex(b.c)} ${Math.round((a.n / (a.n + (b === a ? 0 : b.n))) * 100)}`;
}

const dateien = (await readdir(ordner)).filter((d) => /\.(webp|jpe?g|png)$/i.test(d)).sort();
const aus = {};
for (const d of dateien) aus[path.parse(d).name] = await messe(path.join(ordner, d));
await writeFile(ziel, JSON.stringify(aus, null, 1) + '\n');
console.log(`${dateien.length} Bilder gemessen → ${ziel}`);
