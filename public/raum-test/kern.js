/* Wallcrush Raum-Test · Kern: Daten, Freisteller, Raumvorlagen (Slots), Raum-Zeichnung.
   Erster Vorschlag, eigenständig, ohne Build-Schritt. */
(() => {
'use strict';
const D = window.WW_DATEN || { zeilen: [], cdn: '', basis: '', haendler: 'Westwing', stand: '' };
const PFAD = window.WC_PFAD || ''; // andere Seiten (z. B. /konzepte/) benutzen den Kern mit und geben den Weg zu den Raumbildern vor

/* ---------- Kategorien ---------- */
const KAT = {
  sofas: { name: 'Sofas', eins: 'Sofa', modus: 'solid' },
  sessel: { name: 'Sessel', eins: 'Sessel', modus: 'solid' },
  teppiche: { name: 'Teppiche', eins: 'Teppich', modus: 'solid' },
  bilder: { name: 'Bilder', eins: 'Bild', modus: 'rect' },
  couchtische: { name: 'Couchtische', eins: 'Couchtisch', modus: 'luftig' },
  stehleuchten: { name: 'Leuchten', eins: 'Stehleuchte', modus: 'luftig' },
  beistelltische: { name: 'Beistelltische', eins: 'Beistelltisch', modus: 'luftig' },
  sideboards: { name: 'Sideboards', eins: 'Sideboard', modus: 'solid' },
  pendelleuchten: { name: 'Pendelleuchten', eins: 'Pendelleuchte', modus: 'luftig' },
  tischleuchten: { name: 'Tischleuchten', eins: 'Tischleuchte', modus: 'luftig' },
  vasen: { name: 'Vasen', eins: 'Vase', modus: 'solid' },
};
const FOKUS = ['sofas', 'sessel', 'teppiche', 'bilder', 'couchtische', 'stehleuchten'];

/* ---------- Produkte ---------- */
const P = {}; const ALLE = [];
for (const z of D.zeilen) {
  const [kat, slug, bild, titel, marke, preis, alt, farbe, bbox, avg] = z.split('|');
  if (!KAT[kat]) continue;
  const p = { id: slug, kat, slug, bild, titel, marke, preis, alt, farbe, bbox: bbox.split(' ').map(Number), avg: avg.split(' ').map(Number), url: D.basis + slug + '.html' };
  p.ton = ton(p.avg);
  (P[kat] = P[kat] || []).push(p); ALLE.push(p);
}

/* ---------- Vergleich: echte Raumfotos des Händlers ("Looks") mit dessen eigenen Hotspots ---------- */
const LOOK_KAT = [[/book|frame|stool|pouf/, ''], [/sofa|couch(?! chair)|daybed/, 'sofas'], [/armchair|lounge chair|cocktail chair|couch chair|wing chair/, 'sessel'], [/rug|carpet|runner/, 'teppiche'], [/poster|picture|wall art|print|canvas|painting/, 'bilder'], [/coffee table/, 'couchtische'], [/side table/, 'beistelltische'], [/sideboard/, 'sideboards'], [/floor lamp/, 'stehleuchten'], [/pendant|ceiling/, 'pendelleuchten'], [/table lamp/, 'tischleuchten'], [/vase/, 'vasen']];
const LOOK_NAME = [[/cushion|pillow/, 'Kissen'], [/throw|blanket|plaid/, 'Decke'], [/candle|lantern/, 'Kerze'], [/pouf|pouffe|stool|bench/, 'Hocker'], [/board|dresser|showcase|console|cabinet/, 'Kommode & Board'], [/shel|bookcase|wardrobe/, 'Regal'], [/mirror/, 'Spiegel'], [/decorative|deco /, 'Deko'], [/chair/, 'Stuhl'], [/table/, 'Tisch'], [/pot|planter|plant|flower/, 'Pflanze & Topf'], [/curtain/, 'Vorhang'], [/book/, 'Buch'], [/bed/, 'Bett'], [/lamp|light/, 'Leuchte'], [/glass|mug|cup|plate|bowl|carafe|tumbler|tableware|cutlery/, 'Geschirr'], [/tray|box|basket|storage/, 'Aufbewahrung']];
const tsd = (s) => String(s || '').replace(/^(\d+)(\d{3})(,\d+)?$/, '$1.$2$3');
const LOOKS = (D.looks || []).map((l) => ({ slug: l.slug, raum: l.raum || 'Wohnzimmer', bild: l.bild, w: l.w, h: l.h, url: D.basis + 'looks/detail/' + l.slug + '/', punkte: (l.punkte || []).map((h) => {
  const en = (h.en || '').toLowerCase(), kat = (LOOK_KAT.find(([re]) => re.test(en)) || [])[1] || '';
  const name = kat ? KAT[kat].eins : ((LOOK_NAME.find(([re]) => re.test(en)) || [])[1] || 'Deko');
  return { t: h.t, l: h.l, p: { id: h.slug, slug: h.slug, kat, name, titel: h.titel, marke: h.marke || D.haendler, preis: tsd(h.preis), alt: tsd(h.alt), url: D.basis + h.slug + '.html' } };
}) })).filter((l) => l.bild && l.punkte.length);
const nameVon = (p) => p.name || (KAT[p.kat] || {}).eins || 'Produkt';

/* ---------- Zufall ---------- */
function zufall(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const misch = (arr, rng) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wahl = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const zw = (a, b, rng) => a + (b - a) * rng();

/* ---------- Farbe ---------- */
function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function ton(avg) { const [h, s, l] = hsl(avg); if (s < .14) return l > .6 ? 'hell' : l < .38 ? 'dunkel' : 'grau'; if (h >= 330 || h < 14) return 'rot'; if (h < 48) return s > .42 && l > .5 ? 'gelb' : l > .62 ? 'beige' : 'braun'; if (h < 70) return l > .62 ? 'beige' : 'gelb'; if (h < 170) return 'gruen'; if (h < 265) return 'blau'; return 'rot'; }
const rgb = (c, f = 1) => 'rgb(' + c.map((v) => Math.max(0, Math.min(255, Math.round(v * f)))).join(',') + ')';
const lum = (c) => (c[0] + c[1] + c[2]) / 3;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* ---------- Stil-/Farbfamilien: Wand, Boden und passende Produkt-Töne je Raum ---------- */
const WAND = { creme: [239, 233, 223], sand: [226, 214, 197], nebel: [221, 226, 219], puder: [233, 215, 205], weiss: [244, 241, 236], salbei: [163, 175, 151], wald: [86, 102, 83], terrakotta: [196, 141, 112], rose: [213, 178, 166], aubergine: [96, 70, 78], taupe: [174, 158, 141], nachtblau: [64, 76, 94], graublau: [143, 160, 172], ocker: [203, 168, 100] };
const BODEN = { 'eiche-hell': [214, 188, 150], eiche: [190, 150, 104], nuss: [122, 86, 60], kalk: [221, 211, 196], beton: [178, 174, 167], fischgrat: [198, 160, 114], 'fischgrat-nuss': [130, 94, 66], schach: [150, 145, 138], terrazzo: [222, 214, 202], stein: [206, 200, 190] };
const WAND_NAME = { creme: 'Creme', sand: 'Sand', nebel: 'Nebelgrün', puder: 'Puder', weiss: 'Weiß', salbei: 'Salbei', wald: 'Waldgrün', terrakotta: 'Terrakotta', rose: 'Altrosa', aubergine: 'Aubergine', taupe: 'Taupe', nachtblau: 'Nachtblau', graublau: 'Graublau', ocker: 'Ocker' };
const BODEN_NAME = { 'eiche-hell': 'Dielen Eiche hell', eiche: 'Dielen Eiche', nuss: 'Dielen Nussbaum', kalk: 'Dielen gekalkt', beton: 'Sichtbeton', fischgrat: 'Fischgrät Eiche', 'fischgrat-nuss': 'Fischgrät Nussbaum', schach: 'Schachbrett-Fliesen', terrazzo: 'Terrazzo', stein: 'Steinplatten' };
const MUSTER_NAME = { glatt: 'gestrichen', putz: 'Kalkputz', streifen: 'Streifentapete', halb: 'halbhoch gestrichen', paneel: 'Wandpaneele', kassette: 'Stuckrahmen', lamellen: 'Holzlamellen', punkte: 'Punkttapete', bogen: 'Farbbogen' };
const FAMILIE = {
  natur: { name: 'Natur', wand: ['creme', 'sand', 'taupe', 'weiss'], boden: ['eiche-hell', 'eiche', 'kalk', 'fischgrat', 'stein'], toene: ['hell', 'beige', 'braun', 'grau'] },
  salbei: { name: 'Salbei', wand: ['salbei', 'wald', 'nebel'], boden: ['eiche', 'nuss', 'eiche-hell', 'fischgrat', 'terrazzo'], toene: ['hell', 'beige', 'braun', 'gruen'] },
  terra: { name: 'Terrakotta', wand: ['terrakotta', 'puder', 'rose', 'aubergine'], boden: ['eiche', 'nuss', 'kalk', 'fischgrat-nuss', 'schach', 'terrazzo'], toene: ['hell', 'beige', 'braun', 'rot'] },
  nacht: { name: 'Blau & Grau', wand: ['nachtblau', 'graublau', 'weiss'], boden: ['nuss', 'beton', 'kalk', 'stein', 'schach', 'fischgrat-nuss'], toene: ['hell', 'grau', 'dunkel', 'blau', 'braun'] },
  sonne: { name: 'Ocker', wand: ['ocker', 'creme', 'sand'], boden: ['eiche', 'eiche-hell', 'nuss', 'fischgrat', 'terrazzo'], toene: ['hell', 'beige', 'gelb', 'braun'] },
};
const FAM_FUER = { gruen: ['salbei'], rot: ['terra'], blau: ['nacht'], gelb: ['sonne'], grau: ['nacht', 'natur'], dunkel: ['nacht', 'natur', 'terra'], hell: ['natur', 'salbei', 'terra', 'nacht', 'sonne'], beige: ['natur', 'salbei', 'terra', 'sonne'], braun: ['natur', 'salbei', 'terra', 'sonne'] };

/* ---------- Maße aus Titel/Slug (Meter) ---------- */
const cm = (t, re) => { const m = t.match(re); return m ? Number(m[1].replace(',', '.')) / 100 : null; };
function mass(p) {
  const t = p.titel, s = p.slug;
  switch (p.kat) {
    case 'sofas': return { w: /2-Sitzer/.test(t) ? 1.9 : /3-Sitzer/.test(t) ? 2.3 : /4-Sitzer/.test(t) ? 2.75 : /XL/.test(t) ? 2.9 : 2.5 };
    case 'sessel': return { w: /XL/.test(t) ? 1.08 : .92 };
    case 'couchtische': return { w: cm(t, /B (\d+) cm/) || (/XL/.test(t) ? 1.2 : 1.0) };
    case 'beistelltische': return { w: .46 };
    case 'sideboards': return { w: cm(t, /B (\d+) cm/) || (/Modul/.test(t) ? .95 : /XL/.test(t) ? 2.0 : 1.7) };
    case 'stehleuchten': return { h: /Kleine/.test(t) ? 1.05 : 1.55 };
    case 'tischleuchten': return { h: cm(t, /H (\d+) cm/) || (/Kleine/.test(t) ? .3 : /XL|Große/.test(t) ? .52 : .42) };
    case 'vasen': return { h: cm(t, /H (\d+) cm/) || .28 };
    case 'pendelleuchten': return { w: /Große|XL/.test(t) ? .72 : .5 };
    case 'bilder': { const m = s.match(/(\d{2,3})-?x-?(\d{2,3})-?cm/); return m ? { w: m[1] / 100, h: m[2] / 100 } : { w: /Leinwand/.test(t) ? 1.0 : .5 }; }
    case 'teppiche': return { w: 2.3 };
  }
  return { w: 1 };
}

/* ---------- Freisteller (läuft im Browser, Bild bleibt beim Händler-CDN) ---------- */
const lager = new Map(); const schlange = []; let laufend = 0;
function schneide(p, W) {
  const key = p.id + '@' + W;
  if (!lager.has(key)) lager.set(key, new Promise((ok, fehler) => { schlange.push(() => freistellen(p, W).then(ok, fehler)); pumpe(); }));
  return lager.get(key);
}
function pumpe() { while (laufend < 4 && schlange.length) { laufend++; schlange.shift()().finally(() => { laufend--; pumpe(); }); } }

async function freistellen(p, W) {
  const modus = KAT[p.kat].modus;
  const antwort = await fetch(D.cdn + p.bild + '?width=' + W, { mode: 'cors' });
  if (!antwort.ok) throw new Error('Bild ' + antwort.status);
  const bm = await createImageBitmap(await antwort.blob());
  const w = bm.width, h = bm.height, n = w * h;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bm, 0, 0);
  const im = x.getImageData(0, 0, w, h), d = im.data;
  // Hintergrundfarbe = Median der Randpunkte
  const rand = []; for (let t = 0; t <= 10; t++) { const X = Math.round(1 + (w - 3) * t / 10), Y = Math.round(1 + (h - 3) * t / 10); rand.push([X, 1], [X, h - 2], [1, Y], [w - 2, Y]); }
  const med = (ch) => { const a = rand.map(([X, Y]) => d[(Y * w + X) * 4 + ch]).sort((a, b) => a - b); return a[a.length >> 1]; };
  const br = med(0), bg = med(1), bb = med(2), bl = (br + bg + bb) / 3;
  let x0, y0, x1, y1, sym = null;
  if (modus === 'rect') { // Bilder: rechteckig ausschneiden (Zeilen-/Spaltenprofil)
    const col = new Float32Array(w), row = new Float32Array(h);
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const i = (Y * w + X) * 4; if (Math.max(Math.abs(d[i] - br), Math.abs(d[i + 1] - bg), Math.abs(d[i + 2] - bb)) > 16) { col[X]++; row[Y]++; } }
    const mc = Math.max(...col), mr = Math.max(...row); x0 = 0; x1 = w - 1; y0 = 0; y1 = h - 1;
    while (x0 < w && col[x0] < mc * .35) x0++; while (x1 > 0 && col[x1] < mc * .35) x1--; while (y0 < h && row[y0] < mr * .35) y0++; while (y1 > 0 && row[y1] < mr * .35) y1--;
    if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  } else {
    const T = 8, G = 2.5, C = 5, minL = .55;
    const L = new Float32Array(n), L2 = new Float32Array(n), ok = new Uint8Array(n);
    for (let q = 0; q < n; q++) { const i = q * 4; L[q] = (d[i] + d[i + 1] + d[i + 2]) / 3; }
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { let s = 0, k = 0; for (let dy = -1; dy <= 1; dy++) { const yy = Y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = X + dx; if (xx < 0 || xx >= w) continue; s += L[yy * w + xx]; k++; } } L2[Y * w + X] = s / k; }
    for (let q = 0; q < n; q++) { const i = q * 4, dr = br - d[i], dg = bg - d[i + 1], db = bb - d[i + 2], m = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db)); if (m < T) ok[q] = 1; else if (Math.abs(dr - dg) < C && Math.abs(dg - db) < C && dr > -3 && L[q] > bl * minL) ok[q] = 2; }
    // Flutfüllung vom Rand: echter Hintergrund (1) immer, Schatten (2) nur bei sanftem Verlauf
    const mark = new Uint8Array(n), Q = new Int32Array(n); let qh = 0, qt = 0; const push = (q) => { if (!mark[q]) { mark[q] = 1; Q[qt++] = q; } };
    for (let X = 0; X < w; X++) { if (ok[X]) push(X); const q = (h - 1) * w + X; if (ok[q]) push(q); }
    for (let Y = 0; Y < h; Y++) { if (ok[Y * w]) push(Y * w); const q = Y * w + w - 1; if (ok[q]) push(q); }
    while (qh < qt) { const q = Q[qh++], X = q % w, Y = (q / w) | 0; for (const o of [X > 0 ? q - 1 : -1, X < w - 1 ? q + 1 : -1, Y > 0 ? q - w : -1, Y < h - 1 ? q + w : -1]) { if (o < 0 || mark[o]) continue; if (ok[o] === 1) push(o); else if (ok[o] === 2 && Math.abs(L2[o] - L2[q]) < G) push(o); } }
    // Reparatur für massive Produkte: Löcher, die rundum von Produkt umgeben sind, zurückholen
    if (modus === 'solid') {
      const enc = new Uint8Array(n);
      for (let Y = 0; Y < h; Y++) { let s = 0; for (let X = 0; X < w; X++) { const q = Y * w + X; if (!mark[q]) s = 1; else if (s) enc[q] |= 1; } s = 0; for (let X = w - 1; X >= 0; X--) { const q = Y * w + X; if (!mark[q]) s = 1; else if (s) enc[q] |= 2; } }
      for (let X = 0; X < w; X++) { let s = 0; for (let Y = 0; Y < h; Y++) { const q = Y * w + X; if (!mark[q]) s = 1; else if (s) enc[q] |= 4; } s = 0; for (let Y = h - 1; Y >= 0; Y--) { const q = Y * w + X; if (!mark[q]) s = 1; else if (s) enc[q] |= 8; } }
      for (let q = 0; q < n; q++) if (mark[q] && enc[q] === 15) mark[q] = 0;
    }
    // Schatten des Produktfotos weich erhalten (als Kontaktschatten), Rest transparent
    let S = new Float32Array(n); const teppich = p.kat === 'teppiche';
    if (!teppich) for (let q = 0; q < n; q++) S[q] = mark[q] ? Math.max(0, 1 - L[q] / bl) : 0;
    const weich = (src) => { const t = new Float32Array(n), o = new Float32Array(n), R = 2; for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { let a = 0, k = 0; for (let dx = -R; dx <= R; dx++) { const xx = X + dx; if (xx < 0 || xx >= w) continue; a += src[Y * w + xx]; k++; } t[Y * w + X] = a / k; } for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { let a = 0, k = 0; for (let dy = -R; dy <= R; dy++) { const yy = Y + dy; if (yy < 0 || yy >= h) continue; a += t[yy * w + X]; k++; } o[Y * w + X] = a / k; } return o; };
    if (!teppich) S = weich(weich(S));
    x0 = w; y0 = h; x1 = 0; y1 = 0;
    for (let q = 0; q < n; q++) { const i = q * 4; if (mark[q]) { d[i] = d[i + 1] = d[i + 2] = 22; d[i + 3] = Math.min(255, S[q] * 255 * .9); } else { const X = q % w, Y = (q / w) | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } }
    for (let Y = 1; Y < h - 1; Y++) for (let X = 1; X < w - 1; X++) { const q = Y * w + X; if (mark[q]) continue; let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) m += mark[q + dy * w + dx]; if (m > 0) d[q * 4 + 3] = Math.round(255 * Math.max(0, 1 - m / 7)); }
    if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
    // Wie frontal ist das Foto? Spiegel-Deckung der Silhouette (1 = perfekt symmetrisch)
    { let inter = 0, uni = 0; const mitte = (x0 + x1) / 2; for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= mitte; X++) { const a = !mark[Y * w + X], b = !mark[Y * w + (x0 + x1 - X)]; if (a || b) uni++; if (a && b) inter++; } sym = uni ? inter / uni : 0; }
    x.putImageData(im, 0, 0);
  }
  // Zuschnitt: Bilder und Teppiche exakt, sonst mit Rand für den Schatten
  const exakt = modus === 'rect' || p.kat === 'teppiche';
  const mx = exakt ? 0 : Math.round(w * .07), my = exakt ? 0 : Math.round(h * .05);
  const cx0 = Math.max(0, x0 - mx), cy0 = Math.max(0, y0 - my), cx1 = Math.min(w - 1, x1 + mx), cy1 = Math.min(h - 1, y1 + my);
  let cw = cx1 - cx0 + 1, ch = cy1 - cy0 + 1;
  const aus = document.createElement('canvas'); const drehen = p.kat === 'teppiche' && ch > cw;
  aus.width = drehen ? ch : cw; aus.height = drehen ? cw : ch; const ax = aus.getContext('2d');
  if (drehen) { ax.translate(ch, 0); ax.rotate(Math.PI / 2); }
  ax.drawImage(c, cx0, cy0, cw, ch, 0, 0, cw, ch);
  const blob = await new Promise((r) => aus.toBlob(r, 'image/webp', .92));
  const url = blob ? URL.createObjectURL(blob) : aus.toDataURL();
  return { url, sym, w: aus.width, h: aus.height, bb: drehen ? [0, 0, 1, 1] : [(x0 - cx0) / cw, (y0 - cy0) / ch, (x1 - cx0 + 1) / cw, (y1 - cy0 + 1) / ch], orig: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] };
}

/* ---------- Texturen (einmal erzeugt) ---------- */
const texLager = {}, texCanvas = {};
function textur(name) {
  if (texLager[name]) return texLager[name];
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); const r = zufall(name.length * 7919 + name.charCodeAt(0));
  if (name === 'korn') { c.width = c.height = 192; const im = x.createImageData(192, 192); for (let i = 0; i < im.data.length; i += 4) { const v = 205 + r() * 50; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); }
  else if (name === 'beton') { const b = BODEN.beton; x.fillStyle = rgb(b); x.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { const v = (r() - .5) * 22; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`; const s = 6 + r() * 60; x.beginPath(); x.ellipse(r() * 512, r() * 512, s, s * (.4 + r() * .6), r() * 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(0,0,0,.16)'; x.lineWidth = 1.5; x.strokeRect(.5, .5, 256, 512); x.strokeRect(256.5, .5, 256, 512); }
  else if (name === 'putz') { c.width = c.height = 256; x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const s = 14 + r() * 70; x.fillStyle = `rgba(0,0,0,${.012 + r() * .03})`; x.beginPath(); x.ellipse(r() * 256, r() * 256, s, s * (.3 + r() * .5), r() * 3, 0, 7); x.fill(); } }
  else if (/^fischgrat/.test(name)) { const b = BODEN[name], cw = 64, h = 32, zuf = Array.from({ length: 8 }, () => Array.from({ length: 16 }, () => r()));
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, x0 = i * cw; x.save(); x.beginPath(); x.rect(x0, 0, cw, 512); x.clip();
      for (let k = -4; k < 20; k++) { const y = k * h; x.fillStyle = rgb(b, .88 + zuf[i][((k % 16) + 16) % 16] * .24); x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + cw, y + s * cw); x.lineTo(x0 + cw, y + s * cw + h); x.lineTo(x0, y + h); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 1; x.stroke(); }
      x.restore(); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(x0, 0, 1, 512); } }
  else if (name === 'schach') { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = rgb((i + j) % 2 ? [236, 230, 218] : [66, 61, 57], .95 + r() * .1); x.fillRect(i * 64, j * 64, 64, 64); } x.fillStyle = 'rgba(120,112,102,.7)'; for (let i = 0; i < 8; i++) { x.fillRect(i * 64, 0, 1.5, 512); x.fillRect(0, i * 64, 512, 1.5); } }
  else if (name === 'terrazzo') { x.fillStyle = rgb(BODEN.terrazzo); x.fillRect(0, 0, 512, 512); const pal = [[196, 141, 112], [120, 110, 100], [244, 240, 232], [163, 175, 151], [74, 70, 66], [203, 168, 100], [150, 140, 128]];
    for (let i = 0; i < 1500; i++) { const cx = r() * 512, cy = r() * 512, s = 2 + r() * r() * 11, n = 4 + Math.floor(r() * 3), a0 = r() * 6; x.fillStyle = rgb(pal[Math.floor(r() * pal.length)]); x.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, d = s * (.6 + r() * .5); x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); } x.closePath(); x.fill(); } }
  else if (name === 'stein') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = rgb(BODEN.stein, .95 + r() * .1); x.fillRect(i * 128, j * 128, 128, 128); } for (let i = 0; i < 500; i++) { const v = r() < .5; x.fillStyle = `rgba(${v ? 255 : 60},${v ? 255 : 54},${v ? 255 : 48},${.02 + r() * .035})`; const s = 8 + r() * 50; x.beginPath(); x.ellipse(r() * 512, r() * 512, s, s * (.2 + r() * .4), r() * 3, 0, 7); x.fill(); } x.fillStyle = 'rgba(90,84,76,.55)'; for (let i = 0; i < 4; i++) { x.fillRect(i * 128, 0, 1.5, 512); x.fillRect(0, i * 128, 512, 1.5); } }
  else { const b = BODEN[name] || BODEN.eiche; const B = 22; // Dielen laufen in die Tiefe
    for (let X = 0; X < 512; X += B) { let Y = -r() * 200; while (Y < 512) { const len = 150 + r() * 210, f = .9 + r() * .2; x.fillStyle = rgb(b, f); x.fillRect(X, Y, B, len); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(X, Y + len - 1, B, 1.2); for (let k = 0; k < 3; k++) { x.fillStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 200},${.03 + r() * .04})`; x.fillRect(X + r() * B, Y, 1 + r() * 2, len); } Y += len; } x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(X, 0, 1, 512); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(X + 1, 0, 1, 512); } }
  texCanvas[name] = c;
  return (texLager[name] = c.toDataURL(name === 'korn' || name === 'putz' ? 'image/png' : 'image/jpeg', .85));
}

/* ---------- Raumvorlagen: Kamera + Slots je Fokus-Kategorie ---------- */
const HM = 2.5, U = 320; // Raumhöhe in m, Design-Pixel je Meter (Bühne ist immer 800 px hoch)
const VORLAGE = {
  sofas: { name: 'Wohnzimmer', W: [3.5, 4.1], e: 1.5, k: .72, D: 3.2 },
  sessel: { name: 'Leseecke', W: [2.3, 2.8], e: 1.35, k: .75, D: 3.0 },
  teppiche: { name: 'Teppichzimmer', W: [3.2, 3.7], e: 2.15, k: .6, D: 3.4 },
  bilder: { name: 'Bilderwand', W: [2.6, 3.1], e: 1.45, k: .78, D: 2.8 },
  couchtische: { name: 'Sitzgruppe', W: [3.0, 3.5], e: 1.85, k: .66, D: 3.2 },
  stehleuchten: { name: 'Lichtecke', W: [2.2, 2.7], e: 1.4, k: .75, D: 3.0 },
};

/* Würfelt ein ganzes Haus: etagen[][] mit Räumen. Jeder Raum = Vorlage + Stilfamilie + Slots mit Produkten. */
/* Kartenstapel je Kategorie: Fokus-Produkte der Reihe nach, Begleiter passend zur Stilfamilie */
function stapel(fokus, rng) {
  const decks = {}; const zeiger = {};
  for (const k of Object.keys(P)) { decks[k] = misch(P[k], rng); zeiger[k] = 0; }
  const fokusKats = fokus === 'alle' ? FOKUS.filter((k) => P[k]) : [fokus];
  const naechsterFokus = (kat) => { const d = decks[kat]; const p = d[zeiger[kat] % d.length]; zeiger[kat]++; return p; };
  // Begleitprodukt: aus den nächsten Karten das wählen, das zur Stilfamilie passt
  const zieh = (kat, raum) => {
    const d = decks[kat]; if (!d || !d.length) return null; const fam = FAMILIE[raum.familie]; let best = -1, bw = -99;
    for (let i = 0; i < Math.min(6, d.length); i++) { const p = d[i]; if (p === raum.fokus || raum.teile.some((t) => t.p === p)) continue; let w = rng() * 1.2; if (fam.toene.includes(p.ton)) w += p.ton === raum.fokus.ton ? 2.4 : 2; else w -= 2; if (kat === 'teppiche' && Math.abs(lum(p.avg) - lum(BODEN[raum.boden])) < 30) w -= 1.5; if (w > bw) { bw = w; best = i; } }
    if (best < 0) return null; const p = d.splice(best, 1)[0]; d.push(p); return p;
  };
  return { fokusKats, naechsterFokus, zieh };
}

function wuerfle(fokus, seed, opt = {}) {
  const rng = zufall(seed), etagenZahl = opt.etagen || 5, breite = opt.breite || 13.2;
  const { fokusKats, naechsterFokus, zieh } = stapel(fokus, rng);
  const etagen = []; let nr = 0;
  const videoEtage = Math.floor(rng() * etagenZahl);
  for (let e = 0; e < etagenZahl; e++) {
    const reihe = []; let summe = 0;
    if (e === videoEtage && opt.video !== false) { reihe.push({ typ: 'video', Wm: 1.75 }); summe += 1.75; }
    for (;;) { const typ = wahl(fokusKats, rng), v = VORLAGE[typ], Wm = zw(v.W[0], v.W[1], rng); if (summe + Wm > breite + .5 && reihe.length > 1) break; reihe.push({ typ, Wm }); summe += Wm; if (summe > breite - 1.6) break; }
    // Etage genau auf Hausbreite bringen (Video-Zelle behält ihre Breite)
    const fest = reihe.filter((r) => r.typ === 'video').reduce((s, r) => s + r.Wm, 0) + (reihe.length - 1) * (opt.wand || 0), f = (breite - fest) / (summe - (fest - (reihe.length - 1) * (opt.wand || 0)));
    const gemischt = misch(reihe, rng);
    gemischt.forEach((r) => { if (r.typ !== 'video') r.Wm *= f; });
    etagen.push(gemischt.map((r, i) => { r.etage = etagenZahl - e; r.nr = i + 1; r.id = 'r' + (nr++); return r.typ === 'video' ? baueVideo(r, rng) : baueRaum(r, rng, naechsterFokus(r.typ), zieh); }));
  }
  return { fokus, seed, etagen, breite };
}

/* Haus aus echten Raumfotos: Fokus = das Produkt der gewählten Art im Foto, die anderen Punkte sind Cross-Selling. */
function wuerfleLooks(fokus, seed, opt = {}) {
  const rng = zufall(seed), wand = opt.wand || 0;
  const finde = (kats) => misch(LOOKS, rng).map((l) => { const kand = l.punkte.filter((h) => kats.includes(h.p.kat)); return kand.length ? { l, hot: wahl(kand, rng) } : null; }).filter(Boolean);
  let pool = finde(fokus === 'alle' ? FOKUS : [fokus]), ersatz = false;
  if (!pool.length) { pool = finde(FOKUS); ersatz = true; }
  if (!pool.length) return null;
  pool = pool.slice(0, opt.max || 28);
  const zahl = Math.max(1, Math.round(pool.length / 4)), reihen = Array.from({ length: zahl }, () => ({ r: [], b: 0, fest: 0 }));
  // Mischung: je Etage ein gewürfelter Baukasten-Raum, dazu einmal die Video-Zelle
  const S = opt.mix ? stapel(fokus === 'alle' || P[fokus] ? fokus : 'alle', rng) : null;
  if (S && opt.video !== false && zahl > 1) { const z = reihen[Math.floor(rng() * zahl)], v = baueVideo({ typ: 'video', Wm: 1.75 }, rng); z.r.push(v); z.fest += v.Wm; }
  pool.sort((a, b) => b.l.w / b.l.h - a.l.w / a.l.h).forEach((x) => { const z = reihen.reduce((m, q) => (q.b + q.fest < m.b + m.fest ? q : m)); const Wm = (HM * x.l.w / x.l.h); z.r.push({ typ: 'look', look: x.l, hot: x.hot, fokus: x.hot.p, Wm, vorlage: 'Westwing-Foto · ' + x.l.raum }); z.b += Wm; });
  const voll = reihen.filter((z) => z.b > 0), n = voll.length;
  if (S) voll.forEach((z) => { z.typ = wahl(S.fokusKats, rng); z.waende = z.r.length * wand; });
  // Hausbreite so wählen, dass jeder Baukasten-Raum mindestens seine kleinste Vorlagen-Breite bekommt
  const breite = S ? Math.max(...voll.map((z) => z.b + z.fest + z.waende + VORLAGE[z.typ].W[0])) : Math.max(...voll.map((z) => z.b + z.fest + (z.r.length - 1) * wand));
  if (S) voll.forEach((z) => { const v = VORLAGE[z.typ], Wm = Math.min(v.W[1] * 1.12, breite - z.b - z.fest - z.waende), r = baueRaum({ typ: z.typ, Wm }, rng, S.naechsterFokus(z.typ), S.zieh); z.r.push(r); z.fest += Wm; });
  let nr = 0;
  const etagen = voll.map((z, e) => { const f = (breite - z.fest - (z.r.length - 1) * wand) / z.b; return misch(z.r, rng).map((r, i) => { if (r.typ === 'look') r.Wm *= f; r.etage = n - e; r.nr = i + 1; r.id = 'l' + (nr++); return r; }); });
  return { fokus, seed, etagen, breite, fotos: true, mix: !!opt.mix, ersatz };
}

function baueVideo(r, rng) {
  r.Dm = 3; r.e = 1.4; r.k = .78; r.familie = 'nacht'; r.wand = 'nachtblau'; r.boden = 'nuss'; r.licht = 'abend'; r.fenster = 0;
  r.teile = []; r.imVideo = misch(['sofas', 'teppiche', 'bilder', 'stehleuchten'].filter((k) => P[k]), rng).slice(0, 3).map((k) => wahl(P[k], rng));
  return r;
}

function baueRaum(r, rng, fokus, zieh) {
  const v = VORLAGE[r.typ]; r.fokus = fokus; r.Dm = v.D; r.e = v.e; r.k = v.k; r.vorlage = v.name; r.teile = [];
  r.familie = wahl(FAM_FUER[fokus.ton] || ['natur'], rng);
  const fam = FAMILIE[r.familie];
  // Wand mit Kontrast zum Fokus-Produkt, Boden mit Kontrast zur Wand
  const steht = r.typ !== 'teppiche' && r.typ !== 'couchtische';
  const waende = fam.wand.filter((w) => !steht || Math.abs(lum(WAND[w]) - lum(fokus.avg)) > 42);
  r.wand = wahl(waende.length ? waende : fam.wand, rng);
  const boeden = fam.boden.filter((b) => r.typ !== 'teppiche' || Math.abs(lum(BODEN[b]) - lum(fokus.avg)) > 34);
  r.boden = wahl(boeden.length ? boeden : fam.boden, rng);
  r.licht = rng() < (r.typ === 'stehleuchten' ? .6 : .26) ? 'abend' : 'tag';
  r.fenster = rng() < .72 ? (rng() < .5 ? -1 : 1) : 0;
  const W = r.Wm, D = r.Dm, m = W / 2, seite = r.fenster || (rng() < .5 ? -1 : 1);
  const T = r.teile;
  // slot(): ein Slot = fester Bereich der Vorlage. art: boden (Standlinie z), wand (Rückwand), decke, teppich (liegt), auf (steht auf anderem Slot)
  const slot = (kat, o, istFokus) => { const p = istFokus ? fokus : zieh(kat, r); if (!p) return null; const t = Object.assign({ kat, p, art: 'boden', rolle: istFokus ? 'fokus' : 'neben' }, mass(p), o); T.push(t); return t; };
  const deko = (auf, rel) => { if (!auf) return; const kat = rng() < .5 ? 'vasen' : 'tischleuchten'; slot(kat, { art: 'auf', auf, rel: rel || 0, nachH: true }); };
  switch (r.typ) {
    case 'sofas': {
      const sw = Math.min(mass(fokus).w, W - 1.25);
      slot('bilder', { art: 'wand', x: m + (rng() - .5) * .3, yc: 1.72, wmax: 1.05, hmax: .95, wziel: .9 });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.5, w: Math.min(2.7, W - .7) });
      slot('sofas', { x: m, z: 2.5, w: sw }, true);
      slot('stehleuchten', { x: m + seite * (W / 2 - .36), z: 2.82, nachH: true });
      const bt = slot('beistelltische', { x: m - seite * (W / 2 - .42), z: 2.42 }); deko(bt);
      if (rng() < .55) slot('couchtische', { x: m + (rng() - .5) * .4, z: 1.38, w: .95 }); else if (rng() < .6) slot('pendelleuchten', { art: 'decke', x: m - seite * (W / 2 - .95), z: 1.9 });
      break; }
    case 'sessel': {
      const sx = m - seite * .28;
      slot('bilder', { art: 'wand', x: m + seite * .15, yc: 1.62, wmax: .8, hmax: .95, wziel: .65 });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.5, w: Math.min(2.0, W - .45) });
      slot('sessel', { x: sx, z: 2.05 }, true);
      const bt = slot('beistelltische', { x: sx + seite * .86, z: 2.2 });
      if (rng() < .5) { deko(bt); slot('pendelleuchten', { art: 'decke', x: m + seite * .5, z: 1.9 }); } else slot('stehleuchten', { x: sx - seite * .74, z: 2.72, nachH: true });
      break; }
    case 'teppiche': {
      slot('bilder', { art: 'wand', x: m, yc: 1.7, wmax: 1.0, hmax: .85, wziel: .85 });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.35, w: Math.min(2.95, W - .4) }, true);
      slot('sofas', { x: m, z: 3.0, w: Math.min(2.2, W - 1.1) });
      slot('stehleuchten', { x: m + seite * (W / 2 - .34), z: 3.1, nachH: true });
      if (rng() < .5) slot('sessel', { x: m - seite * (W / 2 - .62), z: 2.15, w: .85 });
      break; }
    case 'bilder': {
      const sb = slot('sideboards', { x: m, z: D - .22 }); if (sb) sb.w = Math.min(sb.w, W - .9);
      slot('bilder', { art: 'wand', x: m, yc: 1.6, unten: 1.06, wmax: 1.25, hmax: 1.14, wziel: 1.1 }, true);
      deko(sb, -.3); if (rng() < .7) slot(rng() < .5 ? 'vasen' : 'tischleuchten', { art: 'auf', auf: sb, rel: .3, nachH: true });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.25, w: Math.min(2.1, W - .5) });
      if (rng() < .55) slot('sessel', { x: m - seite * (W / 2 - .6), z: 1.55, w: .88 });
      break; }
    case 'couchtische': {
      slot('bilder', { art: 'wand', x: m, yc: 1.72, wmax: .95, hmax: .85, wziel: .8 });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.45, w: Math.min(2.5, W - .5) });
      slot('sofas', { x: m, z: 2.8, w: Math.min(2.3, W - 1.0) });
      slot('couchtische', { x: m, z: 1.3, w: Math.min(mass(fokus).w * 1.1, 1.35) }, true);
      slot('stehleuchten', { x: m + seite * (W / 2 - .34), z: 2.95, nachH: true });
      break; }
    case 'stehleuchten': {
      const lx = m + seite * .3;
      slot('bilder', { art: 'wand', x: m - seite * .35, yc: 1.6, wmax: .75, hmax: .9, wziel: .6 });
      slot('teppiche', { art: 'teppich', x: m, zc: 1.5, w: Math.min(1.9, W - .4) });
      slot('stehleuchten', { x: lx, z: 2.35, nachH: true, h: Math.max(mass(fokus).h, 1.5) }, true);
      slot('sessel', { x: lx - seite * .82, z: 2.1 });
      const bt = slot('beistelltische', { x: lx + seite * .55, z: 2.55 }); if (rng() < .6) slot('vasen', { art: 'auf', auf: bt, rel: 0, nachH: true });
      break; }
  }
  // höchstens 5 Hotspots: Fokus zählt nicht, Rest sind die Cross-Selling-Punkte
  const neben = T.filter((t) => t.rolle !== 'fokus');
  if (neben.length > 5) neben.filter((t) => t.art === 'auf').slice(0, neben.length - 5).forEach((t) => { t.stumm = true; });
  return r;
}

/* ---------- Ebenen-Raum (NFT-Prinzip): EIN fester Raum, frontal. Jede Ebene hat ihren festen Platz,
   gewechselt wird nur der Inhalt: Wand, Boden und das Produkt je Platz. ---------- */
const E = { B: 1200, Wr: 4.8, wandAnteil: .74, auge: 1.25, D: 2.4 }; // Bühne 1200×800 px, Rückwand 4,8 m breit
// Stapel von hinten nach vorn. x = Meter von links an der Rückwand, z = Meter Abstand von der vorderen Kante.
const EBENEN = [
  { kat: 'bilder', platz: 'Wand, mittig über dem Sofa', art: 'wand', x: 2.4, unten: 1.2, wmax: 1.35, hmax: .98, wziel: 1.0 },
  { kat: 'teppiche', platz: 'Boden, mittig', art: 'teppich', x: 2.4, zc: 1.02, w: 2.7 },
  { kat: 'stehleuchten', platz: 'links neben dem Sofa', art: 'boden', x: .5, z: 2.1, nachH: true, mass: (m) => ({ h: Math.max(1.35, Math.min(1.65, m.h || 1.55)) }) },
  { kat: 'sofas', platz: 'Mitte, an der Wand', art: 'boden', x: 2.4, z: 1.5, mass: (m) => ({ w: Math.max(1.8, Math.min(2.4, (m.w || 2.4) * .88)) }) },
  { kat: 'sessel', platz: 'rechts, leicht vorn', art: 'boden', x: 4.05, z: 1.32, mass: (m) => ({ w: Math.min(.95, m.w || .92) }) },
  { kat: 'couchtische', platz: 'vorn, mittig', art: 'boden', x: 2.4, z: .42, mass: (m) => ({ w: Math.max(.75, Math.min(1.0, (m.w || 1) * .9)) }) },
];
const MUSTER = ['glatt', 'glatt', 'glatt', 'putz', 'streifen', 'halb', 'paneel', 'kassette', 'lamellen', 'punkte', 'bogen'];
// 50 Raum-Varianten = feste Liste aus Wandfarbe × Wandart × Boden (immer dieselbe Reihenfolge)
const VARIANTEN = (() => {
  const rng = zufall(5050), out = [], da = new Set(), fams = Object.keys(FAMILIE); let i = 0, wache = 0;
  while (out.length < 50 && wache++ < 6000) {
    const familie = fams[i % fams.length], F = FAMILIE[familie], wand = wahl(F.wand, rng), muster = wahl(MUSTER, rng), boden = wahl(F.boden, rng), hell = lum(WAND[wand]) > 205;
    if (da.has(wand + muster) || da.has(wand + boden + muster[0])) continue;
    if (Math.abs(lum(WAND[wand]) - lum(BODEN[boden])) < 14) continue;
    if (hell && (muster === 'bogen' || muster === 'halb')) continue;
    da.add(wand + muster); da.add(wand + boden + muster[0]);
    const holz = BODEN[lum(BODEN[boden]) < 150 ? 'eiche' : 'nuss'], c = WAND[wand];
    out.push({ nr: out.length + 1, familie, wand, muster, boden, hinter: muster === 'paneel' ? (hell ? mix(c, [0, 0, 0], .1) : [241, 237, 230]) : muster === 'lamellen' ? holz : c, holz,
      text: WAND_NAME[wand] + ', ' + MUSTER_NAME[muster] + ' · ' + BODEN_NAME[boden] }); i++;
  }
  return out;
})();

/* Perspektive ohne 3D-Ebenen im Browser: ein flaches Bild (Boden, Teppich) wird Zeile für Zeile ins Trapez gezeichnet.
   Grund: viele 3D-verzerrte Elemente sprengen in der Übersicht den Grafikspeicher, Räume blieben dann leer. */
function perspektive(src, sw, sh, K, xa, xb, zF, zN, l, w) {
  const y0 = K.Y(0, zF), y1 = K.Y(0, zN), h = Math.max(1, Math.round(y1 - y0)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const vVon = (y) => { const z = Math.max(zN, Math.min(zF, K.Z(y))); return [(zF - z) / (zF - zN), z]; };
  for (let i = 0; i < h; i++) { const [v, z] = vVon(y0 + i + .5), [v2] = vVon(y0 + i + 1.5), xl = K.X(xa, z) - l, xr = K.X(xb, z) - l; x.drawImage(src, 0, Math.min(sh - 1, v * sh), sw, Math.max(.6, (v2 - v) * sh), xl, i, xr - xl, 1.03); }
  return c;
}
const bodenLager = {};
function bodenBild(name, K) {
  if (bodenLager[name]) return bodenLager[name]; textur(name);
  const TP = 128, sw = Math.round(K.Wm * TP), sh = Math.round(K.Dm * TP), q = document.createElement('canvas'); q.width = sw; q.height = sh; const qx = q.getContext('2d'); qx.fillStyle = qx.createPattern(texCanvas[name], 'repeat'); qx.fillRect(0, 0, sw, sh);
  return (bodenLager[name] = perspektive(q, sw, sh, K, 0, K.Wm, K.Dm, 0, 0, K.W).toDataURL('image/jpeg', .86));
}
function liegend(b, K, xa, xb, zF, zN) { // Teppich: Draufsicht-Foto flach auf den Boden legen
  const key = K.id + [xa, xb, zF, zN].map((v) => v.toFixed(3)).join(); b.lieg = b.lieg || {};
  return b.lieg[key] || (b.lieg[key] = (async () => { const im = new Image(); im.src = b.url; await im.decode(); const l = Math.floor(K.X(xa, zN)), w = Math.ceil(K.X(xb, zN)) - l, c = perspektive(im, b.w, b.h, K, xa, xb, zF, zN, l, w);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', .9)); return { url: blob ? URL.createObjectURL(blob) : c.toDataURL(), l, t: K.Y(0, zF), w: c.width, h: c.height }; })());
}

/* Foto-Hintergründe (von Jannik erzeugt, 1536×1024): je Bild in zwei Ebenen zerlegt.
   Wand = Lichtkarte (Graustufen) über frei wählbarer Farbe/Wandart, Boden = Fotostreifen samt Sockelleiste.
   So lässt sich jede Wand mit jedem Boden kombinieren. sockel/kante = Anteil der Bildhöhe (Oberkante Leiste / Bodenlinie). */
const FOTO = { sockel: 769 / 1024, kante: 818 / 1024, auge: 1.21, boeden: [
  { id: 'foto-fischgrat', datei: 'fischgrat', name: 'Fischgrät Eiche (Foto)', licht: .76, farbe: [165, 125, 83] },
  { id: 'foto-dielen', datei: 'dielen', name: 'Dielen Eiche (Foto)', licht: .8, farbe: [167, 127, 84] },
] };
FOTO.boeden.forEach((b) => { BODEN[b.id] = b.farbe; BODEN_NAME[b.id] = b.name; });
const VARIANTEN_FOTO = VARIANTEN.map((v, i) => { const b = FOTO.boeden[i % FOTO.boeden.length]; return Object.assign({}, v, { boden: b.id, foto: b, text: WAND_NAME[v.wand] + ', ' + MUSTER_NAME[v.muster] + ' · ' + b.name }); });

function kameraE(r) {
  const f = !!(r.variante && r.variante.foto), auge = f ? FOTO.auge : E.auge;
  const W = E.B, H = HM * U, ub = W / E.Wr, wandH = H * (f ? FOTO.kante : E.wandAnteil), Yh = wandH - auge * ub, sv = (H - Yh) / (auge * ub), Dm = E.D, d = Dm / (sv - 1);
  const sN = (z) => (d + Dm) / (d + z); // 1 an der Rückwand, größer nach vorn
  return { id: f ? 'f' : 'z', sockelY: f ? H * FOTO.sockel : wandH, Wm: E.Wr, Dm, W, H, ub, wandH, hm: wandH / ub, k: ub / U, Z: (y) => (d + Dm) * auge * ub / (y - Yh) - d, s: (z) => ub * sN(z) / U, X: (x, z) => W / 2 + (x - E.Wr / 2) * ub * sN(z), Y: (y, z) => Yh - (y - auge) * ub * sN(z) };
}

/* Haus aus lauter gleichen Räumen: Raster mit dünnen Wänden. Jeder Raum zeigt ein anderes Fokus-Produkt. */
function wuerfleEbenen(fokus, seed, opt = {}) {
  const rng = zufall(seed), S = stapel(fokus, rng), sp = opt.spalten || 4, wand = opt.wand || 0;
  const n = fokus === 'alle' ? 23 : P[fokus].length, et = Math.max(3, Math.min(6, Math.ceil((n + 1) / sp)));
  const alle = opt.foto ? VARIANTEN_FOTO : VARIANTEN, frei = misch(alle, rng), video = opt.video === false ? -1 : Math.floor(rng() * et * sp);
  const etagen = []; let nr = 0, f = 0;
  for (let e = 0; e < et; e++) { const reihe = []; for (let s = 0; s < sp; s++, nr++) {
    const r = { Wm: E.B / U, etage: et - e, nr: s + 1, id: 'e' + nr };
    if (nr === video) baueEbene(r, rng, null, S, frei, alle); else { const kat = S.fokusKats[f++ % S.fokusKats.length]; baueEbene(r, rng, S.naechsterFokus(kat), S, frei, alle); }
    reihe.push(r); } etagen.push(reihe); }
  return { fokus, seed, etagen, breite: sp * E.B / U + (sp - 1) * wand, ebenen: true, foto: !!opt.foto, raumB: E.B };
}

function baueEbene(r, rng, fokus, S, frei, alle) {
  r.Dm = E.D; r.teile = []; r.licht = 'tag';
  const nimm = (passt) => { let i = frei.findIndex(passt); if (i < 0) { const gut = alle.filter(passt); return gut.length ? wahl(gut, rng) : wahl(alle, rng); } return frei.splice(i, 1)[0]; };
  if (!fokus) { // Video-Zelle: derselbe Raum, statt Möbeln hängt das Video an der Wand
    const v = nimm((q) => lum(WAND[q.wand]) < 150); r.typ = 'video'; r.variante = v; r.familie = v.familie; r.wand = v.wand; r.boden = v.boden;
    r.imVideo = misch(['sofas', 'teppiche', 'bilder', 'stehleuchten'].filter((k) => P[k]), rng).slice(0, 3).map((k) => wahl(P[k], rng)); return r;
  }
  const fams = FAM_FUER[fokus.ton] || ['natur'], liegt = fokus.kat === 'teppiche' || fokus.kat === 'couchtische';
  const kontrast = (q) => fokus.kat === 'bilder' || Math.abs(lum(liegt ? BODEN[q.boden] : q.hinter) - lum(fokus.avg)) > (liegt ? 30 : 38);
  let v = frei.find((q) => fams.includes(q.familie) && kontrast(q)); if (v) frei.splice(frei.indexOf(v), 1); else v = nimm((q) => fams.includes(q.familie));
  r.typ = 'ebene'; r.fokus = fokus; r.variante = v; r.familie = v.familie; r.wand = v.wand; r.boden = v.boden; r.vorlage = 'Raum-Variante ' + v.nr;
  for (const e of EBENEN) {
    const ist = e.kat === fokus.kat, p = ist ? fokus : S.zieh(e.kat, r); if (!p) continue;
    const t = Object.assign({ p, rolle: ist ? 'fokus' : 'neben' }, e, e.mass ? e.mass(mass(p)) : (e.art === 'wand' ? mass(p) : {})); delete t.mass; delete t.platz;
    r.teile.push(t);
  }
  return r;
}

/* Ebene 0 = Wand, Ebene 1 = Boden. Reines CSS und kleine Texturen; später gegen Fotos (Platten) tauschbar. */
function zeichneEbene(r) {
  const K = kameraE(r), { W, H, ub } = K, v = r.variante, f = v.foto, wandH = f ? K.sockelY : K.wandH; // bei Fotos endet die Wand an der Oberkante der Sockelleiste
  const c = f ? WAND[v.wand].map((x) => Math.min(255, x / f.licht * .95)) : WAND[v.wand], hell = mix(c, [247, 243, 236], .8), m = (x) => x * ub;
  const buehne = el('div', 'buehne ebene', `width:${W}px;height:${H}px`); buehne._raum = r; buehne._K = K;
  const wand = el('div', 'e-wand', `height:${wandH}px;background:${rgb(c)}`), kind = (cls, css) => { const k = el('div', cls, css); wand.append(k); return k; };
  if (v.muster === 'putz') kind('e-putz', `inset:0;background-image:url(${textur('putz')})`);
  else if (v.muster === 'streifen') wand.style.background = `repeating-linear-gradient(90deg,${rgb(c)} 0 ${m(.16)}px,${rgb(c, lum(c) > 150 ? .93 : 1.12)} ${m(.16)}px ${m(.32)}px)`;
  else if (v.muster === 'punkte') { const p = m(.2), f = rgb(c, lum(c) > 150 ? .88 : 1.22); wand.style.background = `radial-gradient(circle,${f} 0 ${p * .09}px,transparent ${p * .11}px) 0 0/${p}px ${p}px,radial-gradient(circle,${f} 0 ${p * .09}px,transparent ${p * .11}px) ${p / 2}px ${p / 2}px/${p}px ${p}px,${rgb(c)}`; }
  else if (v.muster === 'halb') { const y = wandH - m(1.12); wand.style.background = `linear-gradient(${rgb(hell)} 0 ${y}px,${rgb(c)} ${y}px 100%)`; kind('e-leiste', `left:0;right:0;top:${y - 5}px;height:10px;background:${rgb(c, 1.08)}`); }
  else if (v.muster === 'bogen') { wand.style.background = rgb(hell); const bw = m(2.9), bh = m(2.08); kind('', `left:${(W - bw) / 2}px;top:${wandH - bh}px;width:${bw}px;height:${bh}px;border-radius:${bw / 2}px ${bw / 2}px 0 0;background:${rgb(c)}`); }
  else if (v.muster === 'paneel' || v.muster === 'lamellen') {
    const h = m(v.muster === 'paneel' ? 1.02 : 1.14), y = wandH - h;
    if (v.muster === 'paneel') { const n = 8, bw = W / n, p = kind('', `left:0;right:0;top:${y}px;height:${h}px;background:${rgb(v.hinter)}`); for (let i = 0; i < n; i++) p.append(el('div', 'e-feld', `left:${i * bw + 16}px;top:26px;width:${bw - 32}px;height:${h - 26 - m(.09) - 22}px`)); }
    else kind('', `left:0;right:0;top:${y}px;height:${h}px;background:repeating-linear-gradient(90deg,${rgb(v.holz, 1.04)} 0 14px,${rgb(v.holz, .92)} 14px 17px,${rgb(v.holz, .3)} 17px 24px)`);
    kind('e-leiste', `left:0;right:0;top:${y - 8}px;height:12px;background:${v.muster === 'paneel' ? rgb(v.hinter, 1.03) : rgb(v.holz, .82)}`);
  }
  else if (v.muster === 'kassette') { const n = 3, rand = m(.22), bw = (W - rand * (n + 1)) / n; for (let i = 0; i < n; i++) { const x = rand + i * (bw + rand); kind('e-rahmen', `left:${x}px;top:${m(.2)}px;width:${bw}px;height:${wandH - m(1.32)}px`); kind('e-rahmen', `left:${x}px;top:${wandH - m(.98)}px;width:${bw}px;height:${m(.72)}px`); } }
  // Boden: Textur perspektivisch auf den Streifen unter der Wand
  const boden = el('div', 'e-boden', `top:${wandH}px;height:${H - wandH}px;background-image:url(${f ? PFAD + 'raeume/boden-' + f.datei + '.webp' : bodenBild(v.boden, K)})`);
  if (f) { kind('e-fotolicht', `inset:0;background-image:url(${PFAD}raeume/wandlicht-${f.datei}.webp)`); buehne.append(wand, boden); }
  else { const sh = m(.09); buehne.append(wand, el('div', 'e-licht', `height:${wandH}px`), boden, el('div', 'e-bodenlicht', `top:${wandH}px`), el('div', 'e-sockel', `top:${wandH - sh}px;height:${sh}px`)); }
  const lage = el('div', 'lage'); buehne.append(lage); buehne._lage = lage;
  const glut = el('div', 'lage glut'); buehne.append(glut); buehne._glut = glut;
  buehne.append(el('div', 'korn', `background-image:url(${textur('korn')})`));
  const punkte = el('div', 'lage punkte'); buehne.append(punkte); buehne._punkte = punkte;
  if (r.typ === 'video') zeichneVideo(buehne, r, K);
  return buehne;
}

/* ---------- Geometrie ---------- */
function kamera(r) {
  const Wm = r.Wm, Dm = r.Dm, e = r.e, k = r.k, d = k * Dm / (1 - k), Ye = (HM - e) * U, W = Wm * U, H = HM * U;
  const s = (z) => d / (d + z);
  return { Wm, Dm, W, H, s, k, X: (x, z) => W / 2 + (x - Wm / 2) * U * s(z), Y: (y, z) => Ye - (y - e) * U * s(z) };
}
function loese(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let mx = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[mx][i])) mx = j; [A[i], A[mx]] = [A[mx], A[i]]; [b[i], b[mx]] = [b[mx], b[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; for (let c = i; c < n; c++) A[j][c] -= f * A[i][c]; b[j] -= f * b[i]; } } const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
function viereck(w, h, q) { // Rechteck (w×h) perspektivisch auf vier Punkte (ol, or, ur, ul) legen
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  const [a, b2, c, d, e, f, g, hh] = loese(A, b);
  return `matrix3d(${a},${d},0,${g},${b2},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}
const el = (tag, cls, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; };
const poly = (pts) => 'polygon(' + pts.map((p) => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')';

/* ---------- Raum zeichnen: Ebene 0 = leerer Raum (Wand, Boden, Licht), darüber die Slot-Ebenen ---------- */
function zeichneRaum(r) {
  if (r.typ === 'look') return zeichneLook(r);
  if (r.variante) return zeichneEbene(r);
  const K = kamera(r), { W, H } = K, D = r.Dm, Wm = r.Wm;
  const buehne = el('div', 'buehne' + (r.licht === 'abend' ? ' abend' : ''), `width:${W}px;height:${H}px`);
  buehne._raum = r; buehne._K = K;
  const L = K.X(0, D), R = K.X(Wm, D), To = K.Y(HM, D), Bo = K.Y(0, D);
  const wc = WAND[r.wand], abend = r.licht === 'abend', fs = r.fenster;
  // Decke, Seitenwände, Rückwand
  const decke = el('div', 'fl', `clip-path:${poly([[0, 0], [W, 0], [R, To], [L, To]])};background:linear-gradient(#f6f2ec,#dcd6cc)`);
  const hellL = fs === -1 ? .84 : fs === 1 ? 1.06 : .93, hellR = fs === 1 ? .84 : fs === -1 ? 1.06 : .93;
  const wl = el('div', 'fl', `clip-path:${poly([[0, 0], [L, To], [L, Bo], [0, H]])};background:linear-gradient(90deg,${rgb(wc, hellL * .9)},${rgb(wc, hellL)})`);
  const wr = el('div', 'fl', `clip-path:${poly([[W, 0], [R, To], [R, Bo], [W, H]])};background:linear-gradient(270deg,${rgb(wc, hellR * .9)},${rgb(wc, hellR)})`);
  const ri = fs === 1 ? '270deg' : '90deg';
  const rueck = el('div', 'rueck', `left:${L}px;top:${To}px;width:${R - L}px;height:${Bo - To}px;background:linear-gradient(${ri},${rgb(wc, fs ? .93 : .97)},${rgb(wc, 1.0)} 45%,${rgb(wc, fs ? 1.05 : .97)})`);
  // Boden: Textur perspektivisch
  const TP = 128, bw = Wm * TP, bh = D * TP;
  const boden = el('div', 'boden', `width:${bw}px;height:${bh}px;background-image:url(${textur(r.boden)});transform:${viereck(bw, bh, [[L, Bo], [R, Bo], [W, H], [0, H]])}`);
  const bodenLicht = el('div', 'fl', `clip-path:${poly([[0, H], [W, H], [R, Bo], [L, Bo]])};background:linear-gradient(0deg,rgba(255,255,255,.10),rgba(0,0,0,.20))`);
  buehne.append(decke, wl, wr, rueck, boden, bodenLicht);
  // Fenster in der Seitenwand + Lichtfleck auf dem Boden
  if (fs) {
    const x0 = fs === -1 ? 0 : Wm, P3 = (y, z) => [K.X(x0, z), K.Y(y, z)];
    const f = [P3(2.18, .75), P3(2.18, 2.15), P3(.82, 2.15), P3(.82, .75)];
    const fen = el('div', 'fl fenster', `clip-path:${poly(f)};background:${abend ? 'linear-gradient(#1c2740,#0d1322)' : 'linear-gradient(#ffffff,#e9f1f6 60%,#dfe9ee)'}`);
    const kreuzV = [P3(2.18, 1.42), P3(2.18, 1.48), P3(.82, 1.48), P3(.82, 1.42)], kreuzH = [P3(1.68, .75), P3(1.68, 2.15), P3(1.63, 2.15), P3(1.63, .75)];
    const rahmen = el('div', 'fl', `clip-path:${poly(kreuzV)};background:${abend ? '#3a3f4c' : '#f7f5f1'}`), rahmen2 = el('div', 'fl', `clip-path:${poly(kreuzH)};background:${abend ? '#3a3f4c' : '#f7f5f1'}`);
    buehne.append(fen, rahmen, rahmen2);
    if (!abend) {
      const bx = (a) => (fs === -1 ? a : Wm - a), F = (x, z) => [K.X(bx(x), z), K.Y(0, z)];
      buehne.append(el('div', 'fl fleck', `clip-path:${poly([F(.25, 2.25), F(.25, .95), F(1.85, .45), F(1.85, 1.75)])}`));
      const schein = el('div', 'schein', `left:${fs === -1 ? 0 : W - 260}px;top:${K.Y(2.3, 1.4)}px;width:260px;height:${K.Y(.6, 1.4) - K.Y(2.3, 1.4)}px;background:radial-gradient(ellipse at ${fs === -1 ? '0%' : '100%'} 50%,rgba(255,255,255,.55),transparent 70%)`);
      buehne.append(schein);
    }
  }
  // Sockelleisten
  const sh = .085;
  buehne.append(el('div', 'sockel', `left:${L}px;top:${K.Y(sh, D)}px;width:${R - L}px;height:${Bo - K.Y(sh, D)}px`));
  buehne.append(el('div', 'fl sockel-s', `clip-path:${poly([[0, H], [L, Bo], [L, K.Y(sh, D)], [0, K.Y(sh, 0)]])}`), el('div', 'fl sockel-s', `clip-path:${poly([[W, H], [R, Bo], [R, K.Y(sh, D)], [W, K.Y(sh, 0)]])}`));
  // Tiefe: Schatten in Ecken und an der Decke
  buehne.append(el('div', 'ecke', `left:${L - 40}px;top:${To}px;width:80px;height:${Bo - To}px`), el('div', 'ecke', `left:${R - 40}px;top:${To}px;width:80px;height:${Bo - To}px`));
  const lage = el('div', 'lage'); buehne.append(lage); buehne._lage = lage;
  if (abend) buehne.append(el('div', 'nacht'));
  const glut = el('div', 'lage glut'); buehne.append(glut); buehne._glut = glut;
  buehne.append(el('div', 'korn', `background-image:url(${textur('korn')})`));
  const punkte = el('div', 'lage punkte'); buehne.append(punkte); buehne._punkte = punkte;
  if (r.typ === 'video') zeichneVideo(buehne, r, K);
  return buehne;
}

function zeichneLook(r) {
  const W = r.Wm * U, H = HM * U, l = r.look;
  const buehne = el('div', 'buehne look', `width:${W}px;height:${H}px`); buehne._raum = r;
  const sk = Math.max(W / l.w, H / l.h), bw = l.w * sk, bh = l.h * sk, ox = (W - bw) / 2, oy = (H - bh) / 2;
  const img = el('img', 'look-bild', `left:${ox}px;top:${oy}px;width:${bw}px;height:${bh}px`); img.alt = 'Raumfoto von ' + D.haendler; img.draggable = false; buehne.append(img); buehne._img = img;
  const punkte = el('div', 'lage punkte'); buehne.append(punkte); buehne._punkte = punkte;
  const pos = (h) => ({ x: ox + h.l / 100 * bw, y: oy + h.t / 100 * bh }), drin = (q) => q.x > 24 && q.x < W - 24 && q.y > 24 && q.y < H - 24;
  const schon = new Set([r.fokus.slug]); r.punkte = [];
  for (const h of l.punkte) { if (schon.has(h.p.slug)) continue; const q = pos(h); if (!drin(q)) continue; schon.add(h.p.slug); r.punkte.push({ p: h.p, kat: h.p.kat, name: h.p.name, x: q.x, y: q.y }); if (r.punkte.length >= 5) break; }
  const fq = pos(r.hot); buehne.append(el('div', 'fokus-marke', `left:${Math.max(30, Math.min(W - 30, fq.x))}px;top:${Math.max(30, Math.min(H - 30, fq.y))}px`));
  setzePunkte(buehne, r);
  return buehne;
}

function zeichneVideo(buehne, r, K) {
  const h = K.wandH ? K.wandH * .84 : 560, w = h * 9 / 16, l = (K.W - w) / 2, t = K.wandH ? K.wandH * .06 : 96;
  const v = el('div', 'video', `left:${l}px;top:${t}px;width:${w}px;height:${h}px`);
  v.innerHTML = '<div class="video-play"></div><div class="video-text">Platz für dein<br>UGC-Video</div>';
  buehne._lage.append(v); buehne.classList.add('fertig');
  r.punkte = r.imVideo.map((p, i) => ({ p, kat: p.kat, x: l + w * [.3, .68, .45][i], y: t + h * [.62, .34, .8][i] }));
  setzePunkte(buehne, r);
}

/* Produkte in die Slots stellen. gross = höhere Auflösung für die Raumansicht. */
function fuelleRaum(buehne, gross) {
  if (buehne._voll) return buehne._voll;
  const r = buehne._raum, K = buehne._K; if (r.typ === 'video') return (buehne._voll = Promise.resolve());
  if (r.typ === 'look') { buehne._img.onload = () => buehne.classList.add('fertig'); buehne._img.src = r.look.bild + '?w=' + (gross ? 1100 : 600) + '&fm=webp&q=74'; return (buehne._voll = Promise.resolve()); }
  const aufl = (t) => r.aufl || (t.rolle === 'fokus' ? (gross ? 640 : 400) : (gross ? 400 : 260));
  return (buehne._voll = Promise.all(r.teile.map((t) => schneide(t.p, aufl(t)).catch(() => null))).then(async (bilder) => {
    const lieg = await Promise.all(r.teile.map((t, i) => { const b = bilder[i]; if (!r.variante || t.art !== 'teppich' || !b) return null; const tiefe = Math.min(t.w * b.h / b.w, r.Dm - .5); return liegend(b, K, t.x - t.w / 2, t.x + t.w / 2, Math.min(r.Dm - .12, t.zc + tiefe / 2), Math.max(.12, t.zc - tiefe / 2)).catch(() => null); }));
    const frag = document.createDocumentFragment(), glut = document.createDocumentFragment(); r.punkte = [];
    r.teile.forEach((t, i) => {
      const b = bilder[i]; if (!b) { t.box = null; return; }
      const img = el('img', 'teil teil-' + t.kat + (t.rolle === 'fokus' ? ' ist-fokus' : '')); img.src = b.url; img.alt = t.p.titel; img.draggable = false;
      let box, zi = 50;
      if (t.art === 'wand') { // Rückwand: frontal, Größe auf Slot begrenzt
        const sc = K.k * U, ar = b.h / b.w; let w = t.rolle === 'fokus' ? t.wziel : Math.min(t.w || t.wziel, t.wziel * 1.15); w = Math.max(w, t.wziel * .7); w = Math.min(w, t.wmax); let h = w * ar; if (h > t.hmax) { h = t.hmax; w = h / ar; }
        const pw = w * sc, ph = h * sc, cx = K.X(t.x, r.Dm), cy = K.Y(t.unten != null ? t.unten + h / 2 : t.yc, r.Dm);
        box = { l: cx - pw / 2, t: cy - ph / 2, w: pw, h: ph }; img.style.cssText = `left:${box.l}px;top:${box.t}px;width:${pw}px;height:${ph}px`; img.classList.add('haengt'); zi = 10;
      } else if (t.art === 'teppich' && r.variante) { // Ebenen-Raum: fertig verzerrtes Bild, keine 3D-Ebene
        const g = lieg[i]; if (!g) { t.box = null; return; } img.src = g.url; img.style.cssText = `left:${g.l}px;top:${g.t}px;width:${g.w}px;height:${g.h}px`; zi = 20; box = { l: g.l, t: g.t, w: g.w, h: g.h, teppich: true };
      } else if (t.art === 'teppich') { // liegt auf dem Boden: perspektivisch verzerrt
        const tiefe = Math.min(t.w * b.h / b.w, r.Dm - .5), z1 = Math.min(r.Dm - .12, t.zc + tiefe / 2), z2 = Math.max(.12, t.zc - tiefe / 2), xa = t.x - t.w / 2, xb = t.x + t.w / 2;
        const q = [[K.X(xa, z1), K.Y(0, z1)], [K.X(xb, z1), K.Y(0, z1)], [K.X(xb, z2), K.Y(0, z2)], [K.X(xa, z2), K.Y(0, z2)]];
        img.style.cssText = `left:0;top:0;width:${b.w}px;height:${b.h}px;transform-origin:0 0;transform:${viereck(b.w, b.h, q)}`; img.classList.add('liegt'); zi = 20;
        box = { l: q[3][0], t: q[0][1], w: q[2][0] - q[3][0], h: q[2][1] - q[0][1], teppich: true };
      } else {
        let z = t.z, fy, fx;
        if (t.art === 'auf') { const a = t.auf; if (!a || !a.box) { t.box = null; return; } z = a.z - .02; fx = a.box.l + a.box.w * (.5 + (t.rel || 0)); fy = a.box.t + a.box.h * (a.kat === 'sideboards' ? .07 : .11); }
        else if (t.art === 'decke') { fx = K.X(t.x, z); fy = K.Y(K.hm || HM, z); }
        else { fx = K.X(t.x, z); fy = K.Y(0, z); }
        const sc = K.s(z) * U, bbw = (b.bb[2] - b.bb[0]) * b.w, bbh = (b.bb[3] - b.bb[1]) * b.h;
        let f = t.nachH ? t.h * sc / bbh : t.w * sc / bbw;
        if (t.art === 'boden' && !t.nachH && bbh * f > 1.25 * sc) f = 1.25 * sc / bbh; // Höhe begrenzen
        const iw = b.w * f, ih = b.h * f, bw = bbw * f, bh = bbh * f;
        if (r.variante && t.art === 'boden') fx = Math.max(bw / 2 + 12, Math.min(K.W - bw / 2 - 12, fx)); // im Ebenen-Raum bleibt alles im Bild
        if (t.art === 'decke') { // hängt: Kabel bis zur Decke
          const haengt = b.orig[1] < .06, ab = haengt ? 0 : .5 * sc; box = { l: fx - bw / 2, t: fy + ab, w: bw, h: bh };
          if (haengt) { const maxH = 1.15 * sc; if (bh > maxH) { const g = maxH / bh; box.w *= g; box.h *= g; box.l = fx - box.w / 2; f *= g; } }
          else frag.append(el('div', 'kabel', `left:${fx - 1.5}px;top:${fy}px;height:${ab + 6}px;z-index:${60 + Math.round((r.Dm - z) * 20)}`));
          img.style.cssText = `left:${box.l - b.bb[0] * b.w * f}px;top:${box.t - b.bb[1] * b.h * f}px;width:${b.w * f}px`;
        } else { box = { l: fx - bw / 2, t: fy - bh, w: bw, h: bh }; img.style.cssText = `left:${fx - (b.bb[0] + b.bb[2]) / 2 * iw}px;top:${fy - b.bb[3] * ih}px;width:${iw}px`; }
        zi = 60 + Math.round((r.Dm - z) * 20) + (t.art === 'auf' ? 1 : 0);
        if (t.art === 'boden') frag.append(el('div', 'schatten', `left:${box.l - bw * .06}px;top:${fy - bw * .05}px;width:${bw * 1.12}px;height:${bw * .13}px;z-index:${zi - 1}`));
        if (/leuchten/.test(t.kat)) { const g = (t.kat === 'tischleuchten' ? 1.1 : 1.9) * sc, gy = t.art === 'decke' ? box.t + box.h * .8 : box.t + box.h * .16; glut.append(el('div', 'schimmer', `left:${box.l + box.w / 2 - g / 2}px;top:${gy - g / 2}px;width:${g}px;height:${g}px`)); }
      }
      img.style.zIndex = zi; t.box = box; frag.append(img);
      if (t.rolle === 'fokus') r.fokusBox = box;
      else if (!t.stumm) r.punkte.push({ p: t.p, kat: t.kat, teil: t, x: box.teppich ? box.l + box.w * .2 : box.l + box.w / 2, y: box.teppich ? box.t + box.h * .7 : box.t + box.h * (t.art === 'decke' ? .75 : .45) });
    });
    const neu = [...frag.querySelectorAll('img')];
    buehne._lage.append(frag); buehne._glut.append(glut); setzePunkte(buehne, r);
    if (r.variante && r.fokusBox) { const b = r.fokusBox; buehne._punkte.append(el('div', 'fokus-marke', `left:${b.teppich ? b.l + b.w * .2 : b.l + b.w / 2}px;top:${b.teppich ? b.t + b.h * .7 : b.t + b.h * .3}px`)); }
    return Promise.all(neu.map((i) => (i.decode ? i.decode().catch(() => {}) : 0))).then(() => { buehne.classList.add('fertig'); });
  }));
}

function setzePunkte(buehne, r) {
  buehne._punkte.textContent = '';
  (r.punkte || []).forEach((pt, i) => { const b = el('button', 'punkt', `left:${pt.x}px;top:${pt.y}px`); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', nameVon(pt.p) + ': ' + pt.p.titel); buehne._punkte.append(b); });
}

window.WC = { D, KAT, FOKUS, P, ALLE, LOOKS, nameVon, VORLAGE, FAMILIE, FAM_FUER, WAND, WAND_NAME, BODEN, MUSTER_NAME, HM, U, E, EBENEN, VARIANTEN, VARIANTEN_FOTO, FOTO, zufall, misch, wuerfle, wuerfleLooks, wuerfleEbenen, zeichneRaum, zeichneEbene, kameraE, fuelleRaum, schneide, mass, hsl, lum, mix, el, rgb };
})();
