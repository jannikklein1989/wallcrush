/* Wallcrush · Zwei Einstiege, eine Wand (Test, erster Vorschlag).
   Weg 1 „Ich suche ein Teil“: Kategorie + was schon da ist (nur Antippen) → die Wand zeigt nur diese Kategorie, nach Passung sortiert, mit Begründung.
   Weg 2 „Ich richte neu ein“: die Kombi-Wand (Anker, Set-Leiste, alle Kategorien).
   Alles regelbasiert aus den Testdaten. Keine KI, kein Upload, keine Freitexte. Auswahl wird weder gespeichert noch gesendet. */
window.KONZEPT.then((K) => {
'use strict';
const { ALLE, P, KAT, STIL, nah, el, $, esc, euro, frei, toast, blatt, schliesse, zeigeProdukt, raumAus, zeigeRaum, waehleVariante, PLATZ_KATS, palette, rgb, hsl, klemm } = K;

/* ================= Auswahl-Bausteine ================= */
const SUCHE = [
  { k: 'teppiche', name: 'Teppich', mehr: 'Teppiche', kats: ['teppiche'] },
  { k: 'sofas', name: 'Sofa', mehr: 'Sofas', kats: ['sofas'] },
  { k: 'sessel', name: 'Sessel', mehr: 'Sessel', kats: ['sessel'] },
  { k: 'couchtische', name: 'Couchtisch', mehr: 'Couchtische', kats: ['couchtische'] },
  { k: 'leuchten', name: 'Leuchte', mehr: 'Leuchten', kats: ['stehleuchten', 'pendelleuchten', 'tischleuchten'] },
  { k: 'bilder', name: 'Bild', mehr: 'Bilder', kats: ['bilder'] },
  { k: 'beistelltische', name: 'Beistelltisch', mehr: 'Beistelltische', kats: ['beistelltische'] },
  { k: 'sideboards', name: 'Sideboard', mehr: 'Sideboards', kats: ['sideboards'] },
  { k: 'vasen', name: 'Vase', mehr: 'Vasen', kats: ['vasen'] },
];
const FARBEN = [
  { k: 'schwarz', n: true, name: 'Schwarz', adj: 'schwarzen', rgb: [30, 29, 28] },
  { k: 'anthrazit', n: true, name: 'Anthrazit', adj: 'anthrazitfarbenen', rgb: [66, 67, 70] },
  { k: 'grau', n: true, name: 'Grau', adj: 'grauen', rgb: [152, 152, 150] },
  { k: 'weiss', n: true, name: 'Weiß', adj: 'weißen', rgb: [242, 240, 235] },
  { k: 'creme', n: true, name: 'Creme', adj: 'cremefarbenen', rgb: [233, 223, 205] },
  { k: 'beige', n: true, name: 'Beige', adj: 'beigen', rgb: [206, 189, 163] },
  { k: 'taupe', n: true, name: 'Taupe', adj: 'taupefarbenen', rgb: [148, 134, 120] },
  { k: 'braun', n: true, name: 'Braun', adj: 'braunen', rgb: [118, 78, 50] },
  { k: 'gruen', name: 'Grün', adj: 'grünen', rgb: [92, 116, 82] },
  { k: 'blau', name: 'Blau', adj: 'blauen', rgb: [50, 72, 110] },
  { k: 'rot', name: 'Weinrot', adj: 'weinroten', rgb: [118, 36, 44] },
  { k: 'rosa', name: 'Rosa', adj: 'rosafarbenen', rgb: [224, 172, 170] },
  { k: 'gelb', name: 'Senf', adj: 'senfgelben', rgb: [204, 160, 58] },
  { k: 'terra', name: 'Terrakotta', adj: 'terrakottafarbenen', rgb: [184, 98, 64] },
  { k: 'bunt', name: 'Bunt', adj: 'bunten', rgb: [160, 120, 120], bunt: true },
];
const BODEN_F = [
  { k: 'holz-hell', n: true, name: 'Holz hell', dat: 'hellen Holzboden', rgb: [214, 188, 150], stoff: 'holz' },
  { k: 'holz', n: true, name: 'Holz mittel', dat: 'Holzboden', rgb: [176, 134, 90], stoff: 'holz' },
  { k: 'holz-dunkel', n: true, name: 'Holz dunkel', dat: 'dunklen Holzboden', rgb: [98, 68, 46], stoff: 'holz' },
  { k: 'hell', n: true, name: 'Weiß / hell', dat: 'hellen Boden', rgb: [232, 228, 220], stoff: 'stein' },
  { k: 'grau', n: true, name: 'Grau / Beton', dat: 'grauen Boden', rgb: [160, 158, 152], stoff: 'stein' },
  { k: 'dunkel', n: true, name: 'Dunkel', dat: 'dunklen Boden', rgb: [62, 62, 64], stoff: 'stein' },
];
const POLSTER = [['stoff', 'Webstoff'], ['leder', 'Leder'], ['samt', 'Samt'], ['boucle', 'Bouclé / Teddy'], ['cord', 'Cord']];
const HART = [['holz', 'Holz'], ['glas', 'Glas'], ['stein', 'Marmor / Stein'], ['metall', 'Metall'], ['lack', 'Lack']];
const HABE = [
  { k: 'sofas', name: 'Sofa', farben: FARBEN, stoffe: POLSTER, platz: 'sofas', gew: 1 },
  { k: 'sessel', name: 'Sessel', farben: FARBEN, stoffe: POLSTER, platz: 'sessel', gew: .8 },
  { k: 'teppiche', name: 'Teppich', farben: FARBEN, stoffe: [['wolle', 'Wolle'], ['kurzflor', 'Kurzflor'], ['hochflor', 'Hochflor / Fell'], ['jute', 'Jute / Sisal']], platz: 'teppiche', gew: .8 },
  { k: 'boden', name: 'Boden', farben: BODEN_F, stoffe: null, gew: .6 },
  { k: 'wand', name: 'Wand', f: true, farben: FARBEN, stoffe: null, gew: .45 },
  { k: 'couchtische', name: 'Couchtisch', farben: FARBEN, stoffe: HART, platz: 'couchtische', gew: .6 },
  { k: 'sideboards', name: 'Schrank', farben: FARBEN, stoffe: HART, platz: 'sideboards', gew: .5 },
];
const PREFIX = { leder: 'Leder', samt: 'Samt', cord: 'Cord', boucle: 'Bouclé-' };
const WIRKUNG = [['auto', 'Beides zeigen'], ['ton', 'Ton in Ton'], ['kontrast', 'Kontrast']];
const BUDGET = [['egal', 'Egal'], ['guenstig', 'Günstig'], ['mittel', 'Mittel'], ['gehoben', 'Darf mehr kosten']];

/* ================= Produktmerkmale (aus Titel und gemessener Farbe) ================= */
const STOFF_P = [['boucle', /bouclé|teddy/], ['fell', /kunstfell|hochflor|flausch/], ['wolle', /woll/], ['chenille', /chenille/], ['viskose', /viskose/], ['samt', /samt/], ['cord', /cord/], ['leder', /leder/],
  ['leinen', /leinen/], ['papier', /washi|papier/], ['jute', /jute|sisal|rattan|geflecht|geflochten/], ['holz', /holz|eiche|mango|nuss|gummibaum|esche/], ['stein', /marmor|travertin|beton|stein|terrazzo/],
  ['metall', /metall|chrom|stahl|messing/], ['glas', /glas|acryl/], ['kurzflor', /kurzflor/]];
const STOFF_NAME = { boucle: 'Bouclé', fell: 'Flausch', wolle: 'Wolle', chenille: 'Chenille', viskose: 'Viskose', samt: 'Samt', cord: 'Cord', leder: 'Leder', leinen: 'Leinen', papier: 'Papier', jute: 'Naturfaser', holz: 'Holz', stein: 'Stein', metall: 'Metall', glas: 'Glas', kurzflor: 'Kurzflor' };
for (const p of ALLE) { const t = p.titel.toLowerCase(); p.mat = STOFF_P.filter(([, re]) => re.test(t)).map(([n]) => n); }
const gruppe = (kats) => kats.flatMap((k) => P[k] || []);
/* Preislage je Suchgruppe in Dritteln */
const DRITTEL = {};
for (const s of SUCHE) { const e = gruppe(s.kats).map((p) => p.euro).sort((a, b) => a - b); DRITTEL[s.k] = [e[Math.floor(e.length / 3)] || 0, e[Math.floor(e.length * 2 / 3)] || 0, e[0] || 0, e[e.length - 1] || 0]; }
const lageVon = (s, p) => { const [a, b] = DRITTEL[s]; return p.euro < a ? 'guenstig' : p.euro < b ? 'mittel' : 'gehoben'; };
const rund = (n) => n >= 1000 ? Math.round(n / 100) * 100 : n >= 200 ? Math.round(n / 10) * 10 : Math.round(n);

/* ================= Passungs-Regeln ================= */
/* Was trifft auf was? [Material des Produkts, Wert, kurzer Grund] */
const MAT = {
  leder: [['wolle', .95, 'Wolle macht Leder wärmer'], ['fell', .9, 'Flausch bricht das glatte Leder'], ['boucle', .9, 'Bouclé bringt Wärme zum Leder'], ['jute', .88, 'Naturfaser passt zu Leder'], ['holz', .86, 'Holz und Leder, ein Klassiker'], ['chenille', .82, 'weiche Struktur zum glatten Leder'], ['leinen', .8, 'Leinen lockert Leder auf'], ['metall', .76, 'Metall und Leder, Loft-Look'], ['stein', .76, 'Stein und Leder wirken edel'], ['glas', .7, 'Glas hält es leicht'], ['samt', .55, ''], ['leder', .48, 'Leder zu Leder wirkt schnell schwer']],
  stoff: [['wolle', .82, 'Wolle gibt dem Stoff Struktur'], ['jute', .8, 'Naturfaser bringt Struktur'], ['holz', .8, 'Holz wärmt den Stoff'], ['samt', .78, 'Samt setzt einen edlen Akzent'], ['metall', .75, 'Metall macht es klarer'], ['boucle', .74, 'Bouclé bringt Struktur'], ['leder', .74, 'Leder bringt Halt in den Stoff']],
  samt: [['metall', .95, 'Samt und Metall wirken edel'], ['stein', .92, 'Marmor und Samt, edel'], ['glas', .86, 'Glas lässt Samt glänzen'], ['viskose', .86, 'Glanz trifft Glanz'], ['holz', .8, 'Holz erdet den Samt'], ['wolle', .76, 'Wolle macht Samt wohnlich'], ['samt', .55, 'zweimal Samt wird schnell zu viel']],
  boucle: [['holz', .95, 'Holz erdet das weiche Bouclé'], ['jute', .9, 'Naturfaser passt zu Bouclé'], ['stein', .88, 'Stein bringt Ruhe zum Bouclé'], ['wolle', .85, 'Wolle und Bouclé, gemütlich'], ['leinen', .85, 'Leinen und Bouclé, natürlich'], ['glas', .76, 'Glas wirkt leicht neben Bouclé'], ['metall', .72, 'Metall gibt Bouclé Kante'], ['boucle', .52, 'zu viel Flausch auf einmal'], ['fell', .5, 'zu viel Flausch auf einmal']],
  cord: [['wolle', .9, 'Wolle passt zu Cord'], ['holz', .9, 'Holz und Cord, 70er-Gefühl'], ['jute', .85, 'Naturfaser passt zu Cord'], ['leder', .8, 'Leder und Cord, gemütlich'], ['metall', .7, 'Metall macht Cord frischer']],
  holz: [['wolle', .9, 'Wolle und Holz, warm und natürlich'], ['stein', .86, 'Stein und Holz, schöner Gegensatz'], ['boucle', .86, 'Bouclé passt zu Holz'], ['leinen', .85, 'Leinen und Holz, natürlich'], ['jute', .84, 'Naturfaser passt zu Holz'], ['metall', .8, 'Metall bringt Kante zum Holz'], ['glas', .8, 'Glas wirkt leicht neben Holz'], ['samt', .78, 'Samt hebt Holz edel ab'], ['leder', .82, 'Leder und Holz, ein Klassiker'], ['holz', .6, 'Holz an Holz: Töne sollten sich klar unterscheiden']],
  glas: [['holz', .9, 'Holz wärmt das Glas'], ['wolle', .85, 'Wolle macht Glas wohnlich'], ['boucle', .85, 'Bouclé macht Glas weicher'], ['samt', .8, 'Samt und Glas, edel'], ['metall', .7, 'Glas und Metall, sehr klar']],
  stein: [['holz', .9, 'Holz und Stein, schöner Gegensatz'], ['boucle', .9, 'Bouclé macht Stein weicher'], ['wolle', .86, 'Wolle wärmt den Stein'], ['leinen', .85, 'Leinen und Stein, natürlich'], ['samt', .85, 'Samt und Stein, edel'], ['metall', .8, 'Metall und Stein, klar']],
  metall: [['holz', .9, 'Holz wärmt das Metall'], ['wolle', .85, 'Wolle macht Metall wohnlich'], ['samt', .85, 'Samt und Metall, edel'], ['leder', .8, 'Metall und Leder, Loft-Look'], ['boucle', .8, 'Bouclé macht Metall weicher'], ['glas', .7, '']],
  lack: [['wolle', .82, 'Wolle macht Lack wohnlich'], ['holz', .8, 'Holz wärmt den Lack'], ['boucle', .8, 'Bouclé passt zu Lack']],
  wolle: [['leder', .9, 'Leder passt zur Wolle'], ['holz', .86, 'Holz und Wolle, natürlich'], ['boucle', .8, 'Bouclé und Wolle, gemütlich'], ['samt', .8, 'Samt hebt sich von Wolle ab'], ['metall', .8, 'Metall gibt Kante'], ['stoff', .76, '']],
  hochflor: [['leder', .9, 'glattes Leder zum Flausch'], ['holz', .85, 'Holz erdet den Flausch'], ['metall', .8, 'Metall gibt Kante'], ['glas', .8, 'Glas hält es leicht'], ['boucle', .55, 'zu viel Flausch auf einmal']],
  jute: [['leder', .9, 'Leder passt zu Naturfaser'], ['boucle', .9, 'Bouclé passt zu Naturfaser'], ['leinen', .85, 'Leinen und Naturfaser'], ['holz', .82, 'Holz und Naturfaser']],
  kurzflor: [['boucle', .8, 'Bouclé bringt Struktur'], ['holz', .78, 'Holz wärmt'], ['leder', .78, '']],
};
const STIL_NAH = { 'natur soft': .72, 'klar soft': .66, 'dunkel natur': .66, 'dunkel klar': .62, 'farbe soft': .56, 'farbe natur': .52, 'farbe klar': .52, 'dunkel farbe': .5, 'dunkel soft': .46, 'klar natur': .46 };
const chroma = (c) => { const [, s, l] = hsl(c); return s * (1 - Math.abs(2 * l - 1)); };

/* Ein „Habe“ ist kein Produkt, sondern eine Beschreibung: Art, Farbe, optional Material. */
function habeModell(h) {
  const art = HABE.find((a) => a.k === h.art), f = art.farben.find((x) => x.k === h.farbe);
  const [hue, , L] = hsl(f.rgb), C = f.bunt ? .3 : chroma(f.rgb), stoff = h.stoff || f.stoff || null;
  let stil = f.bunt || (C > .16 && !['braun', 'taupe'].includes(f.k) && !f.stoff) ? 'farbe' : L < .3 ? 'dunkel' : L > .78 ? (['leder', 'lack', 'glas', 'metall'].includes(stoff) ? 'klar' : 'soft') : (f.k === 'grau' || f.k === 'anthrazit') ? 'klar' : 'natur';
  if (stoff === 'boucle' && L > .6) stil = 'soft'; if (stoff === 'samt' && L < .45) stil = 'dunkel';
  const nomen = art.k === 'boden' ? null : (PREFIX[stoff] && (art.k === 'sofas' || art.k === 'sessel') ? PREFIX[stoff] + (PREFIX[stoff].endsWith('-') ? art.name : art.name.toLowerCase()) : art.name);
  const dat = (art.f ? 'deiner ' : 'deinem ') + (f.dat || f.adj + ' ' + nomen);
  const stoffName = stoff && art.stoffe ? (art.stoffe.find(([k]) => k === stoff) || [])[1] : null;
  const kurz = art.name + ' in ' + f.name + (stoffName ? ', ' + stoffName : '');
  return { ...h, artO: art, f, rgb: f.rgb, L, C, hue, neutral: !!f.n, bunt: !!f.bunt, warm: Math.cos((hue - 40) * Math.PI / 180) * C, stoff, stil, dat, kurz, gew: art.gew };
}

/* Farbe: Ton in Ton, Kontrast oder Akzent? Gibt Wert 0…1 und einen kurzen Grund. */
function farbe(h, p, wirkung, suchK) {
  const dL = p.L - h.L, aL = Math.abs(dL);
  const pArt = p.farbe === 'Bunt' ? 'muster' : p.stil === 'farbe' ? 'farbig' : (['Braun', 'Taupe'].includes(p.farbe) || (p.hue <= 52 && p.chroma >= .1 && p.L < .55)) ? 'braun' : 'neutral';
  const braun = pArt === 'braun', pN = braun || pArt === 'neutral';
  let ton, kon, tonT, konT;
  if (pArt === 'muster') { ton = h.bunt ? .3 : .5; kon = h.bunt ? .35 : .86; tonT = konT = h.bunt ? 'Muster zu Muster wird unruhig' : 'Muster als Hingucker zu ' + h.dat; }
  else if (h.bunt) { ton = pN ? .9 : .5; kon = pN ? .8 : .45; tonT = konT = pN ? 'ruhiger Partner zu ' + h.dat : 'noch mehr Farbe zu ' + h.dat; }
  else if (h.neutral && pN) {
    ton = 1 - Math.min(1, aL * 1.5); kon = klemm((aL - .14) / .34, 0, 1);
    if (aL < .3 && h.L > .25 && h.L < .85 && Math.sign(h.warm - .02) !== Math.sign(p.warm - .02) && Math.abs(h.warm - p.warm) > .05) { ton -= .15; tonT = 'ähnlich hell, aber anderer Unterton'; }
    tonT = tonT || (braun ? 'warmer Ton zu ' : 'Ton in Ton mit ') + h.dat; konT = (braun ? 'warmer, ' : '') + (dL > 0 ? 'heller' : 'dunkler') + ' Kontrast zu ' + h.dat;
  } else if (h.neutral || pN) {
    ton = .78 - aL * .35; kon = .62 + Math.min(.3, aL * .6);
    if (pN) { tonT = (braun ? 'warmer Naturton zu ' : 'neutraler Partner zu ') + h.dat; konT = (dL > 0 ? 'heller' : 'dunkler') + ' Gegenpol zu ' + h.dat; }
    else { ton = .6 - aL * .3; kon = .9; tonT = 'Farbakzent zu ' + h.dat; konT = 'Farbakzent zu ' + h.dat; }
  } else {
    let d = Math.abs(h.hue - p.hue) % 360; if (d > 180) d = 360 - d;
    ton = d < 30 ? 1 - aL * .4 : d < 60 ? .74 : .3; kon = d > 140 ? .92 : d > 90 ? .5 : .3 + aL * .4;
    tonT = d < 60 ? 'gleiche Farbfamilie wie ' + h.dat : 'Farbe beißt sich leicht mit ' + h.dat; konT = d > 140 ? 'starker Gegensatz zu ' + h.dat : 'Farbe beißt sich leicht mit ' + h.dat;
  }
  if (wirkung === 'auto' && h.L < .25 && p.L < .35 && pN) { ton *= .72; }
  let w, t, art;
  if (wirkung === 'ton') { w = ton; t = tonT; art = 'ton'; }
  else if (wirkung === 'kontrast') { w = kon; t = konT; art = 'kontrast'; }
  else if (ton >= kon) { w = ton; t = tonT; art = 'ton'; } else { w = kon * .97; t = konT; art = 'kontrast'; }
  /* Teppich auf Boden: muss sich abheben, sonst verschwindet er */
  if (h.art === 'boden' && suchK === 'teppiche' && aL < .12 && pN) { w = Math.min(w, .3); t = 'verschwimmt mit ' + h.dat; art = 'warn'; }
  if (h.art === 'wand' && suchK === 'bilder' && aL < .08 && pN) { w = Math.min(w, .35); t = 'geht auf ' + h.dat + ' unter'; art = 'warn'; }
  return { w: klemm(w, 0, 1), t, art };
}
function material(h, p) {
  if (!h.stoff) return null;
  const regeln = MAT[h.stoff] || [];
  let best = { w: p.mat.length ? .62 : .55, t: '' };
  for (const m of p.mat) { const r = regeln.find(([x]) => x === m); if (r && (r[1] > best.w || (r[1] < .56 && best.w < .63 && !best.t))) best = { w: r[1], t: r[2], m }; else if (!r && m === h.stoff) best = best.w < .55 ? best : { w: .58, t: '', m }; }
  return best;
}
const stilWert = (h, p) => h.stil === p.stil ? 1 : (STIL_NAH[[h.stil, p.stil].sort().join(' ')] || .4);

/* Gesamtwert eines Produkts für die aktuelle Auswahl. Material und Preislage zählen mit Absicht stark, weil die Farben eng beieinander liegen. */
function bewerte(p, A) {
  const H = A.habe, gr = [];
  let fS = 0, fG = 0, mS = 0, mG = 0, sS = 0, sG = 0;
  for (const h of H) {
    const g = h.gew * (h.art === 'boden' && A.suche === 'teppiche' ? 1.6 : h.art === 'wand' && A.suche === 'bilder' ? 2 : 1);
    const f = farbe(h, p, A.wirkung, A.suche); fS += f.w * g; fG += g; gr.push({ typ: 'farbe', w: f.w, t: f.t, art: f.art, g });
    const m = material(h, p); if (m) { mS += m.w * g; mG += g; if (m.t) gr.push({ typ: 'stoff', w: m.w, t: m.t, g }); }
    sS += (f.art === 'kontrast' ? Math.max(stilWert(h, p), .75) : stilWert(h, p)) * g; sG += g;
  }
  const teile = [];
  if (fG) teile.push([.3, fS / fG]); if (mG) teile.push([.25, mS / mG]); if (sG) teile.push([.2, sS / sG]);
  let lage = null;
  if (A.budget !== 'egal') { const l = lageVon(A.suche, p), o = ['guenstig', 'mittel', 'gehoben']; const d = Math.abs(o.indexOf(l) - o.indexOf(A.budget)); lage = d === 0 ? 1 : d === 1 ? .42 : .08; teile.push([.25, lage]);
    gr.push({ typ: 'preis', w: lage, t: d === 0 ? 'passt ins Budget' : (o.indexOf(l) > o.indexOf(A.budget) ? 'über deinem Budget' : 'günstiger als gedacht'), g: .8 }); }
  let wert = teile.length ? teile.reduce((s, [g, v]) => s + g * v, 0) / teile.reduce((s, [g]) => s + g, 0) : .5;
  if (!H.length) { const vielfalt = ((p.nr * 2654435761) >>> 0) % 100 / 100; wert = (lage == null ? .5 : wert) * .8 + vielfalt * .2; }
  return { wert, gr: gr.sort((a, b) => b.w * b.g - a.w * a.g) };
}
/* Kurze Zeilen für Kachel und Blatt */
function gruende(b, p) {
  const gut = b.gr.filter((g) => g.w >= .62 && g.art !== 'warn'), schwach = b.gr.filter((g) => g.w < .45 || g.art === 'warn');
  const f = gut.find((g) => g.typ === 'farbe'), m = gut.find((g) => g.typ === 'stoff');
  const kopf = f || m ? [f && f.t, m && m.t].filter(Boolean) : null;
  return { gut, schwach, kopf: kopf ? kopf[0] : b.gr.length ? 'passt eher locker' : STIL[p.stil], karte: kopf ? [f ? kurzKopf(f.t) : null, m ? m.t : null].filter(Boolean).join(' · ') : (b.gr.length ? 'passt eher locker' : STIL[p.stil]) };
}
const kurzKopf = (t) => t.replace(/ (zu|mit|wie) deine[mr] .*$/, '').replace(/^./, (c) => c.toUpperCase());

/* ================= Zustand ================= */
const A = { suche: null, habe: [], wirkung: 'auto', budget: 'egal', sort: 'passung' }; // nur im Speicher dieser Seite
let modus = 'start';
const vp = $('#flaeche'), welt = $('#welt'), U = 24, G = 62, HR = 92, B = 15;
const FORM = { sofas: [8, 4], sideboards: [7, 4], teppiche: [6, 4], couchtische: [5, 3], sessel: [4, 4], bilder: [4, 5], stehleuchten: [3, 6], pendelleuchten: [4, 4], tischleuchten: [3, 4], beistelltische: [3, 4], vasen: [3, 4] };
const HAUPT = ['sofas', 'sessel', 'teppiche', 'bilder', 'couchtische', 'stehleuchten'];

const kacheln = new Map();
for (const p of ALLE) {
  const k = el('button', 'kachel'); k.type = 'button'; k._p = p; k.setAttribute('aria-label', p.name + ': ' + p.titel);
  k.append(frei(p, 260), el('span', 'passt'), el('span', 'unter')); welt.append(k); kacheln.set(p, k);
}
const flaeche = K.flaeche(vp, welt, { oben: 100, unten: 112, rand: 12, tipp(ziel) { const k = ziel.closest('.kachel'); if (k && !k.classList.contains('aus')) tippe(k._p); } });

/* ================= Weg 1: Teil-Wand ================= */
let liste = [];
function zeigeTeil(sanft) {
  modus = 'teil'; document.body.dataset.modus = 'teil'; schalteKopf();
  const s = SUCHE.find((x) => x.k === A.suche), kats = s.kats;
  const H = A.habe.map(habeModell), Ab = { ...A, habe: H };
  liste = gruppe(kats).map((p) => ({ p, b: bewerte(p, Ab) })).sort((a, b) => b.b.wert - a.b.wert);
  liste.forEach((e, i) => { e.rang = i; });
  const reihe = A.sort === 'farbe' ? liste.slice().sort((a, b) => b.p.L - a.p.L) : liste;
  /* Raster: oben ein großer Treffer, darunter zwei Spalten. Jede Karte hat unten Platz für den Grund. */
  let y = 0, spalte = 0;
  reihe.forEach((e, i) => {
    const k = kacheln.get(e.p), gross = i === 0 && A.sort === 'passung';
    let w, h, x;
    if (gross) { w = B; h = 11; x = 0; e.y = y; y += h + 1; }
    else { w = 7; h = 8; x = spalte * 8; e.y = y; if (spalte) { y += h + 1; spalte = 0; } else spalte = 1; }
    const g = gruende(e.b, e.p), top = e.rang < 3 && H.length;
    k.hidden = false; k.className = 'kachel teil' + (gross ? ' gross' : '') + (e.rang < 3 && (H.length || A.budget !== 'egal') ? ' top' : '');
    k.style.width = w * U + 'px'; k.style.height = h * U + 'px'; k.style.transform = `translate3d(${x * U}px,${e.y * U}px,0)`; k.style.zIndex = 2;
    k.querySelector('.passt').textContent = top ? (e.rang === 0 ? 'Bester Treffer' : 'Top ' + (e.rang + 1)) : '';
    const zu = H.length ? (gross ? [g.gut.find((x) => x.typ === 'farbe'), g.gut.find((x) => x.typ === 'stoff')].filter(Boolean).map((x) => x.t.replace(/^./, (c) => c.toUpperCase())).join('. ') || g.karte : g.karte) : STIL[e.p.stil];
    const neben = [e.p.mat[0] && STOFF_NAME[e.p.mat[0]], A.budget !== 'egal' && lageVon(A.suche, e.p) === A.budget ? 'im Budget' : null].filter(Boolean).join(' · ');
    k.querySelector('.unter').innerHTML = `<b>${esc(zu)}</b><span>${neben ? esc(neben) + ' · ' : ''}${esc(e.p.preis)} €</span>${g.schwach.length && H.length ? `<i>${esc(kurzKopf(g.schwach[0].t))}</i>` : ''}`;
  });
  if (spalte) y += 9;
  const hoehe = y;
  for (const [p, k] of kacheln) if (!kats.includes(p.kat)) { k.className = 'kachel aus'; }
  flaeche.groesse(B * U, hoehe * U); flaeche.zu(B * U / 2, 0, 1, sanft ? 700 : 0);
  /* nach oben an den Anfang */
  const W = vp.clientWidth; flaeche.Z.x = (W - B * U) / 2; flaeche.Z.y = 100 + 6; flaeche.klemme(); flaeche.setze();
  zeigeFussTeil(s, H);
}
function zeigeFussTeil(s, H) {
  $('#fuss').className = 'fuss teil-fuss';
  $('#fuss').innerHTML = `<div class="fuss-text"><span class="mono">Du suchst · ${liste.length} ${esc(s.mehr)}</span><b>${esc(s.name)}${H.length ? ' zu ' + esc(H.map((h) => h.dat.replace(/^deine[mr] /, 'deine' + (h.artO.f ? 'r ' : 'm '))).join(' und ')) : ''}</b>
    <p class="fehlt">${esc([WIRKUNG.find((w) => w[0] === A.wirkung)[1], A.budget === 'egal' ? 'Budget egal' : 'Budget ' + BUDGET.find((b) => b[0] === A.budget)[1].toLowerCase()].join(' · '))}</p></div>
    <button class="knopf klein" type="button" id="aendern">Ändern</button>`;
  $('#aendern').onclick = (e) => { e.stopPropagation(); oeffneAuswahl(); };
  $('#fuss').onclick = null;
}

/* Blatt zum Produkt im Teil-Modus: Begründung, kleiner Raum mit deinem Teil, Weg zu „Passendes dazu“ */
function zeigeTeilProdukt(p) {
  const e = liste.find((x) => x.p === p); const H = A.habe.map(habeModell), g = gruende(e.b, p);
  const zeilen = [...g.gut.slice(0, 3).map((x) => `<li class="ja">${esc(x.t.replace(/^./, (c) => c.toUpperCase()))}</li>`), ...g.schwach.slice(0, 2).map((x) => `<li class="nein">${esc(x.t.replace(/^./, (c) => c.toUpperCase()))}</li>`)];
  const preis = `<li class="info">${esc(SUCHE.find((s) => s.k === A.suche).mehr)} kosten hier ${euro(rund(DRITTEL[A.suche][2]))} bis ${euro(rund(DRITTEL[A.suche][3]))}. Dieses liegt ${lageVon(A.suche, p) === 'guenstig' ? 'im unteren' : lageVon(A.suche, p) === 'mittel' ? 'im mittleren' : 'im oberen'} Drittel.</li>`;
  const stell = stellvertreter(H, p);
  const extra = `<div class="warum"><p class="mono">${e.rang < 3 && H.length ? 'Platz ' + (e.rang + 1) + ' von ' + liste.length + ' · ' : ''}Warum es passt</p><ul>${zeilen.join('') || '<li class="info">Du hast nichts angegeben, was schon da ist. Sortiert ist nach Vielfalt.</li>'}${preis}</ul></div>
    ${stell.zahl ? '<p class="mono" style="margin:14px 0 6px">So ungefähr mit deinen Sachen</p><div class="raum-halter teil-raum"></div><p class="klein-hinweis">Dein Teil ist durch ein ähnliches aus dem Sortiment ersetzt (gleiche Farbe), nur als grobe Vorschau.</p>' : ''}`;
  const b = zeigeProdukt(p, [{ text: 'Passendes dazu →', cls: 'pink', fn: () => { schliesse(); geheKomplett(p); } }], extra);
  if (stell.zahl) zeigeRaum(b.querySelector('.teil-raum'), raumAus({ ...stell.proKat, [p.kat]: p }, waehleVariante([stell.proKat.sofas || p, p].filter(Boolean)), 400), Math.min(innerWidth - 32, 520));
}
/* Für deinen Bestand das ähnlichste Produkt derselben Art (nur für die Raum-Vorschau) */
function stellvertreter(H, ohne) {
  const proKat = {}; let zahl = 0;
  for (const h of H) {
    const kat = h.artO.platz; if (!kat || !P[kat] || (ohne && ohne.kat === kat)) continue;
    let best = null, bd = 1e9; for (const p of P[kat]) { const d = Math.hypot(p.c1[0] - h.rgb[0], p.c1[1] - h.rgb[1], p.c1[2] - h.rgb[2]) - (h.stoff && p.mat.includes(h.stoff) ? 25 : 0); if (d < bd) { bd = d; best = p; } }
    if (best) { proKat[kat] = best; best._stell = h; zahl++; }
  }
  return { proKat, zahl };
}

/* ================= Weg 2: Kombi-Wand (wie Konzept 1, plus dein Bestand) ================= */
const set = new Map(); let anker = null, seed = 7, stell = { proKat: {}, zahl: 0 };
function geheKomplett(p) {
  const H = A.habe.map(habeModell); stell = stellvertreter(H);
  if (p) { set.set(p.kat, p); anker = p; }
  modus = 'komplett'; document.body.dataset.modus = 'komplett'; schalteKopf();
  ordne(true); zeigeSet(); fussKomplett();
  if (p) toast('Jetzt liegt nah, was zu ' + (/leuchte$|^Vase$/.test(p.name) ? 'der ' : 'dem ') + p.name + ' passt.');
}
function wertBestand(c, H) { if (!H.length) return null; let s = 0, g = 0; for (const h of H) { const f = farbe(h, c, A.wirkung), m = material(h, c); s += (f.w * .45 + (m ? m.w : .6) * .3 + stilWert(h, c) * .25) * h.gew; g += h.gew; } return s / g; }
function ordne(sanft) {
  const S = [...set.values()], H = A.habe.map(habeModell); let reihe;
  if (!anker && !H.length) reihe = K.misch(ALLE, K.zufall(seed)).map((p) => ({ p, f: 1 }));
  else {
    const andere = S.filter((p) => p !== anker);
    const wert = (c) => { let w = 0, g = 0; if (anker) { w += .6 * nah(anker, c); g += .6; } if (andere.length) { w += .4 * andere.reduce((s, q) => s + nah(q, c), 0) / andere.length; g += .4; } const wb = wertBestand(c, H); if (wb != null) { w += .5 * wb; g += .5; }
      w /= g; c._pro = Math.min(99, Math.round(w * 100)); if (!set.has(c.kat) && !stell.proKat[c.kat]) w += .08; else if (anker && c.kat === anker.kat) w -= .06; return w; };
    const rest = ALLE.filter((p) => !S.includes(p)).map((p) => ({ p, w: wert(p) })).sort((a, b) => b.w - a.w);
    reihe = [...(anker ? [{ p: anker, f: 1.5, rolle: 'anker' }] : []), ...andere.map((p) => ({ p, f: 1.25, rolle: 'set' })), ...rest.map((r, i) => ({ p: r.p, f: i < 12 ? 1.25 : i > rest.length * .6 ? .75 : 1, top: i < 8, schwach: i > rest.length * .6 }))];
  }
  if (A.sort === 'farbe') reihe.sort((a, b) => (a.rolle ? -1 : 0) - (b.rolle ? -1 : 0) || b.p.L - a.p.L);
  for (const t of reihe) { const [w, h] = FORM[t.p.kat]; t.w = Math.max(2, Math.round(w * t.f)); t.h = Math.max(2, Math.round(h * t.f)); }
  if (A.sort === 'farbe') { const hoch = K.packeStreifen(reihe, B); reihe.forEach((t) => { t.x += (G - B) / 2; }); void hoch; } else K.packeUm(reihe, G, HR, 1, .8);
  const da = reihe.filter((t) => t.x >= 0), x0 = Math.min(...da.map((t) => t.x)) - 1, y0 = Math.min(...da.map((t) => t.y)) - 1, x1 = Math.max(...da.map((t) => t.x + t.w)) + 1, y1 = Math.max(...da.map((t) => t.y + t.h)) + 1;
  for (const t of reihe) {
    const k = kacheln.get(t.p); k.hidden = t.x < 0; if (t.x < 0) continue;
    k.style.width = t.w * U + 'px'; k.style.height = t.h * U + 'px'; k.style.transform = `translate3d(${(t.x - x0) * U}px,${(t.y - y0) * U}px,0)`; k.style.zIndex = t.rolle ? 3 : 1;
    k.className = 'kachel' + (t.rolle === 'anker' ? ' anker im-set' : t.rolle === 'set' ? ' im-set' : '') + (t.top ? ' top' : '') + (t.schwach ? ' schwach' : '');
    k.querySelector('.passt').textContent = t.top ? 'passt ' + t.p._pro + ' %' : '';
  }
  flaeche.groesse((x1 - x0) * U, (y1 - y0) * U);
  const m = reihe[0];
  if (A.sort === 'farbe') { flaeche.zu((x1 - x0) * U / 2, 0, 1, sanft ? 700 : 0); flaeche.Z.y = 106; flaeche.klemme(); flaeche.setze(); }
  else flaeche.zu(anker ? (m.x - x0 + m.w / 2) * U : (G / 2 - x0) * U, anker ? (m.y - y0 + m.h / 2) * U : (HR / 2 - y0) * U, 1, sanft ? 850 : 0);
}
function tippe(p) {
  if (modus === 'teil') return zeigeTeilProdukt(p);
  if (p === anker) return zeigeProdukt(p, [{ text: 'Aus dem Set nehmen', fn: () => { nimmRaus(p); schliesse(); } }], passtZeile(p));
  const hatte = set.get(p.kat); set.set(p.kat, p); anker = p; ordne(true); zeigeSet();
  if (hatte && hatte !== p) toast(p.name + ' getauscht.'); else if (set.size === 1) toast('Jetzt liegt nah, was dazu passt.');
}
function nimmRaus(p) { set.delete(p.kat); if (anker === p) anker = [...set.values()].pop() || null; ordne(true); zeigeSet(); }
const passtZeile = (p) => { const S = [...set.values()].filter((q) => q !== p); if (!S.length) return ''; const w = Math.round(S.reduce((s, q) => s + nah(p, q), 0) / S.length * 100); return `<p class="mono" style="margin:-4px 0 12px">Passt zu deinem Set: ${w} %</p>`; };
const proKat = () => ({ ...stell.proKat, ...Object.fromEntries(set) });
function gleichklang() { const S = [...set.values()]; if (S.length < 2) return null; let s = 0, n = 0; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { s += nah(S[i], S[j]); n++; } return Math.round(s / n * 100); }
let variante = waehleVariante([]);
function fussKomplett() {
  $('#fuss').className = 'fuss';
  $('#fuss').innerHTML = `<div class="raum-halter" id="mini-raum"></div><div class="fuss-text"><span class="mono" id="f-zeile">Dein Set</span><b id="f-titel">Tipp ein Möbel an</b><div class="plaetze" id="f-plaetze"></div><p class="fehlt" id="f-fehlt">Hier wächst dein Zimmer mit.</p></div><span class="pfeil" aria-hidden="true">↑</span>`;
  $('#fuss').onclick = oeffneSet; zeigeSet();
}
function zeigeSet() {
  if (modus !== 'komplett' || !$('#mini-raum')) return;
  const S = [...set.values()], summe = S.reduce((s, p) => s + p.euro, 0), bestand = Object.keys(stell.proKat);
  variante = waehleVariante([...S, ...Object.values(stell.proKat)]);
  zeigeRaum($('#mini-raum'), raumAus(proKat(), variante, 260), 132);
  $('#f-zeile').textContent = 'Dein Set' + (gleichklang() ? ' · passt zu ' + gleichklang() + ' %' : '');
  $('#f-titel').textContent = S.length ? `${S.length} ${S.length === 1 ? 'Teil' : 'Teile'} · ${euro(summe)}` : 'Tipp ein Möbel an';
  $('#f-plaetze').innerHTML = HAUPT.map((k) => `<i class="${set.has(k) ? 'da' : bestand.includes(k) ? 'hab' : ''}"></i>`).join('');
  const fehlt = HAUPT.filter((k) => !set.has(k) && !bestand.includes(k)).map((k) => KAT[k].eins);
  $('#f-fehlt').textContent = !S.length ? 'Hier wächst dein Zimmer mit.' : fehlt.length ? 'Fehlt noch: ' + fehlt.join(', ') : 'Alle Plätze belegt. Ansehen?';
}
function vorschlag(kat) { const S = [...set.values()]; if (!P[kat]) return null; return P[kat].map((p) => ({ p, w: S.length ? S.reduce((s, q) => s + nah(p, q), 0) / S.length : 0 })).sort((a, b) => b.w - a.w)[0]; }
function oeffneSet() {
  const S = [...set.values()], w = el('div'), breite = Math.min(innerWidth - 32, 520), bestand = Object.entries(stell.proKat);
  if (!S.length) { w.innerHTML = '<p class="mono">Dein Set</p><h2>Noch leer</h2><p style="line-height:1.45;margin:0 0 6px">Tipp auf der Wand an, was dir gefällt. Jedes Teil landet hier in einem Raum, und die Wand zeigt dir, was dazu passt.</p>'; blatt(w); return; }
  const summe = S.reduce((s, p) => s + p.euro, 0), g = gleichklang();
  w.innerHTML = `<p class="mono">Dein Set · ${S.length} ${S.length === 1 ? 'Teil' : 'Teile'}</p><h2>So sieht es zusammen aus</h2><div class="raum-halter set-raum"></div>
    <div class="gleich"><div class="palette">${palette(S, 6).map((c) => `<i style="background:${rgb(c)}"></i>`).join('')}</div>${g ? `<b>passt zu ${g} %</b>` : ''}</div>
    <h3>Im Set</h3><ul class="liste" id="s-liste"></ul><div class="summe"><span>Zusammen</span><span>${euro(summe)}</span></div>
    ${bestand.length ? '<h3>Hast du schon</h3><ul class="liste" id="s-bestand"></ul>' : ''}
    <h3 id="s-dazu-t">Dazu passt noch</h3><ul class="liste" id="s-dazu"></ul>${K.quelle()}`;
  blatt(w); zeigeRaum(w.querySelector('.set-raum'), raumAus(proKat(), variante, 400), breite);
  const zeile = (p, knopf) => { const li = el('li'); li.innerHTML = `<span class="mini"></span><span class="t"><b>${esc(p.titel)}</b><span>${esc(p.name)}${PLATZ_KATS.includes(p.kat) ? '' : ' · steht nicht im Vorschau-Raum'}</span></span><a class="pr" href="${esc(p.url)}" target="_blank" rel="noopener nofollow">${esc(p.preis)} €</a>`; li.querySelector('.mini').append(K.frei(p, 260, true)); if (knopf) li.append(knopf); return li; };
  for (const p of S) { const x = el('button', 'klein-knopf zeichen', '×'); x.type = 'button'; x.setAttribute('aria-label', p.name + ' aus dem Set nehmen'); x.onclick = () => { nimmRaus(p); oeffneSet(); }; w.querySelector('#s-liste').append(zeile(p, x)); }
  for (const [, p] of bestand) { const li = el('li'); li.innerHTML = `<span class="mini" style="background:${rgb(p._stell.rgb)}"></span><span class="t"><b>${esc(p._stell.kurz)}</b><span>Im Raum durch ein ähnliches Teil ersetzt</span></span>`; w.querySelector('#s-bestand').append(li); }
  const offen = HAUPT.filter((k) => !set.has(k) && !stell.proKat[k]).map(vorschlag).filter(Boolean).slice(0, 4);
  if (!offen.length) { w.querySelector('#s-dazu-t').remove(); w.querySelector('#s-dazu').remove(); }
  for (const { p, w: wert } of offen) { const x = el('button', 'klein-knopf zeichen pink', '+'); x.type = 'button'; x.setAttribute('aria-label', p.name + ' ins Set'); x.onclick = () => { set.set(p.kat, p); ordne(true); zeigeSet(); oeffneSet(); }; const li = zeile(p, x); li.querySelector('.t span').textContent = `${p.name} · passt ${Math.round(wert * 100)} %`; w.querySelector('#s-dazu').append(li); }
}

/* ================= Kopf: Umschalter der beiden Wege + Sortierung ================= */
function schalteKopf() {
  for (const b of document.querySelectorAll('#weg button')) b.setAttribute('aria-pressed', String(b.dataset.w === modus));
  for (const b of document.querySelectorAll('#sort button')) b.setAttribute('aria-pressed', String(b.dataset.s === A.sort));
  $('#unterkopf').hidden = modus === 'start';
}
for (const b of document.querySelectorAll('#weg button')) b.onclick = () => {
  if (b.dataset.w === modus) return;
  if (b.dataset.w === 'teil') { if (A.suche) zeigeTeil(true); else oeffneAuswahl(); }
  else geheKomplett(null);
};
for (const b of document.querySelectorAll('#sort button')) b.onclick = () => { A.sort = b.dataset.s; schalteKopf(); if (modus === 'teil') zeigeTeil(true); else if (modus === 'komplett') ordne(true); };
$('#neu').onclick = () => { set.clear(); anker = null; A.suche = null; A.habe = []; A.wirkung = 'auto'; A.budget = 'egal'; A.sort = 'passung'; seed = (seed * 16807 + 11) % 2147483647; schliesse(); zeigeStart(); };

/* ================= Auswahl „Ich suche ein Teil“ (nur Antippen) ================= */
let offeneArt = null;
function oeffneAuswahl() {
  const w = el('div', 'auswahl');
  const male = () => {
    const s = SUCHE.find((x) => x.k === A.suche);
    const habeArt = HABE.find((a) => a.k === offeneArt), aktuell = A.habe.find((h) => h.art === offeneArt);
    w.innerHTML = `<p class="mono">Ich suche ein Teil</p><h2>Was suchst du?</h2>
      <div class="chips drei">${SUCHE.map((x) => `<button type="button" class="chip" data-suche="${x.k}" aria-pressed="${A.suche === x.k}">${esc(x.name)}<small>${gruppe(x.kats).length}</small></button>`).join('')}</div>
      <h3>Was hast du schon? <span class="opt">optional, bis zu 3</span></h3>
      <div class="chips">${HABE.filter((a) => a.k !== A.suche).map((a) => { const h = A.habe.find((x) => x.art === a.k); return `<button type="button" class="chip${h ? ' hat' : ''}" data-habe="${a.k}" aria-pressed="${offeneArt === a.k}">${h ? `<i class="tupfer" style="background:${rgb(habeModell(h).rgb)}"></i>` : ''}${esc(a.name)}</button>`; }).join('')}</div>
      ${habeArt ? `<div class="habe-feld"><p class="feld-t">Farbe ${esc(habeArt.k === 'wand' ? 'deiner Wand' : 'von deinem ' + habeArt.name)}</p>
        <div class="farben">${habeArt.farben.map((f) => `<button type="button" class="farbe${f.bunt ? ' bunt' : ''}" data-farbe="${f.k}" aria-pressed="${aktuell && aktuell.farbe === f.k}" aria-label="${esc(f.name)}"><i style="background:${rgb(f.rgb)}"></i><span>${esc(f.name)}</span></button>`).join('')}</div>
        ${habeArt.stoffe ? `<p class="feld-t">Material <span class="opt">optional</span></p><div class="chips">${habeArt.stoffe.map(([k, n]) => `<button type="button" class="chip klein" data-stoff="${k}" aria-pressed="${!!aktuell && aktuell.stoff === k}" ${aktuell ? '' : 'disabled'}>${esc(n)}</button>`).join('')}</div>` : ''}
        <div class="feld-knoepfe">${aktuell ? '<button type="button" class="text-knopf" data-weg="1">Entfernen</button>' : ''}<button type="button" class="text-knopf fett" data-fertig="1">Fertig</button></div></div>` : ''}
      ${A.habe.length ? `<p class="habe-liste">Du hast: ${A.habe.map((h) => esc(habeModell(h).kurz)).join(' + ')}</p>` : ''}
      <h3>Wie soll es wirken?</h3>
      <div class="segment">${WIRKUNG.map(([k, n]) => `<button type="button" data-wirkung="${k}" aria-pressed="${A.wirkung === k}">${n}</button>`).join('')}</div>
      <h3>Budget${s ? ' für ' + esc(s.mehr === 'Sessel' ? 'Sessel' : s.mehr) : ''}</h3>
      <div class="chips">${BUDGET.map(([k, n]) => { const d = s && DRITTEL[s.k]; const zusatz = !d ? '' : k === 'guenstig' ? 'bis ' + euro(rund(d[0])) : k === 'mittel' ? euro(rund(d[0])) + '–' + euro(rund(d[1])) : k === 'gehoben' ? 'ab ' + euro(rund(d[1])) : ''; return `<button type="button" class="chip" data-budget="${k}" aria-pressed="${A.budget === k}">${n}${zusatz ? `<small>${zusatz}</small>` : ''}</button>`; }).join('')}</div>
      <p class="still">Nur Antippen, kein Foto, kein Text. Deine Auswahl bleibt in diesem Fenster und wird weder gespeichert noch gesendet.</p>
      <div class="los"><button type="button" class="knopf pink" id="los" ${s ? '' : 'disabled'}>${s ? gruppe(s.kats).length + ' ' + esc(s.mehr) + ' zeigen' : 'Erst oben wählen, was du suchst'}</button></div>`;
  };
  w.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.suche) { A.suche = d.suche; A.habe = A.habe.filter((h) => h.art !== d.suche); if (offeneArt === d.suche) offeneArt = null; }
    else if (d.habe) { offeneArt = offeneArt === d.habe ? null : d.habe; }
    else if (d.farbe) { const h = A.habe.find((x) => x.art === offeneArt); if (h) h.farbe = d.farbe; else { if (A.habe.length >= 3) { toast('Höchstens 3 Sachen. Nimm erst eine raus.'); return; } A.habe.push({ art: offeneArt, farbe: d.farbe, stoff: null }); } }
    else if (d.stoff) { const h = A.habe.find((x) => x.art === offeneArt); if (h) h.stoff = h.stoff === d.stoff ? null : d.stoff; }
    else if (d.weg) { A.habe = A.habe.filter((x) => x.art !== offeneArt); offeneArt = null; }
    else if (d.fertig) offeneArt = null;
    else if (d.wirkung) A.wirkung = d.wirkung;
    else if (d.budget) A.budget = d.budget;
    else if (b.id === 'los') { set.clear(); anker = null; modus = 'teil'; schliesse(); zeigeTeil(true); return; }
    else return;
    const y = w.parentElement.scrollTop; male(); w.parentElement.scrollTop = y;
  };
  male(); blatt(w, { voll: true, zu: () => { if (modus === 'start') zeigeStart(); } });
}

/* ================= Start: zwei Wege ================= */
function zeigeStart() {
  modus = 'start'; document.body.dataset.modus = 'start'; schalteKopf();
  set.clear(); anker = null; stell = { proKat: {}, zahl: 0 }; ordne(false);
  $('#fuss').className = 'fuss'; $('#fuss').innerHTML = ''; $('#fuss').onclick = null;
  const alt = $('#start'); if (alt) alt.remove();
  const s = el('div', 'start'); s.id = 'start';
  const zeig = (kat, n) => (P[kat] || []).slice(0, n);
  s.innerHTML = `<div class="start-innen"><p class="mono">Wallcrush · Test mit Westwing-Sortiment</p><h1>Was hast du vor?</h1>
    <button type="button" class="weg-karte" data-w="teil"><span class="bilder b1"></span><b>Ich suche ein Teil</b><span>Du hast schon Möbel und suchst z.&nbsp;B. einen Teppich, der zu deinem Sofa passt.</span><em>Antippen, was du hast · ca. 20 Sek.</em></button>
    <button type="button" class="weg-karte" data-w="komplett"><span class="bilder b2"></span><b>Ich richte neu ein</b><span>Alles auf einer Wand. Tipp an, was dir gefällt, der Rest sortiert sich drumherum.</span><em>Sofort los</em></button>
    <p class="still">Beides ist dieselbe Wand. Du kannst oben jederzeit wechseln.</p></div>`;
  for (const p of [...zeig('teppiche', 1), ...zeig('sofas', 1)]) s.querySelector('.b1').append(K.frei(p, 260, true));
  for (const p of [...zeig('sessel', 1), ...zeig('stehleuchten', 1), ...zeig('bilder', 1)]) s.querySelector('.b2').append(K.frei(p, 260, true));
  s.querySelector('[data-w="teil"]').onclick = () => { s.remove(); oeffneAuswahl(); };
  s.querySelector('[data-w="komplett"]').onclick = () => { s.remove(); A.habe = []; geheKomplett(null); toast('Tipp an, was dir gefällt.'); };
  document.body.append(s);
}
const startOrig = zeigeStart;
/* Start-Karten verschwinden, sobald ein Weg gewählt ist */
const weg = () => { const s = $('#start'); if (s) s.remove(); };
for (const b of document.querySelectorAll('#weg button')) b.addEventListener('click', weg);
startOrig();
});
