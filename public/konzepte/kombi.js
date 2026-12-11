/* Wallcrush · Konzept 1 · Kombi-Wand: Antippen macht ein Produkt zum Anker, die Wand sortiert sich danach, was dazu passt.
   Alles Angetippte wird zum Set (ein Teil je Art) und steht sofort im Vorschau-Raum. Erster Vorschlag. */
window.KONZEPT.then((K) => {
'use strict';
const { ALLE, P, KAT, nah, el, $, esc, euro, frei, toast, hinweis, blatt, schliesse, zeigeProdukt, raumAus, zeigeRaum, waehleVariante, PLATZ_KATS, palette, rgb, merke } = K;
const U = 24, G = 62, H = 92; // Rastermaß in Pixeln, Raster in Zellen
const FORM = { sofas: [8, 4], sideboards: [7, 4], teppiche: [6, 4], couchtische: [5, 3], sessel: [4, 4], bilder: [4, 5], stehleuchten: [3, 6], pendelleuchten: [4, 4], tischleuchten: [3, 4], beistelltische: [3, 4], vasen: [3, 4] };
const HAUPT = ['sofas', 'sessel', 'teppiche', 'bilder', 'couchtische', 'stehleuchten'];
const vp = $('#flaeche'), welt = $('#welt');
const set = new Map(); let anker = null, seed = Number(merke('wc-kombi-seed')) || 7, ersterTipp = true;

/* Kacheln einmal anlegen */
const kacheln = new Map();
for (const p of ALLE) {
  const k = el('button', 'kachel'); k.type = 'button'; k._p = p; k.setAttribute('aria-label', p.name + ': ' + p.titel);
  k.append(frei(p, 260), el('span', 'passt')); welt.append(k); kacheln.set(p, k);
}
const flaeche = K.flaeche(vp, welt, { oben: 48, unten: 112, rand: 30, tipp(ziel) { const k = ziel.closest('.kachel'); if (k) tippe(k._p); } });

function ordne(sanft) {
  const S = [...set.values()]; let reihe;
  if (!anker) reihe = K.misch(ALLE, K.zufall(seed)).map((p) => ({ p, f: 1 }));
  else {
    const andere = S.filter((p) => p !== anker);
    const wert = (c) => { let w = andere.length ? .6 * nah(anker, c) + .4 * andere.reduce((s, q) => s + nah(q, c), 0) / andere.length : nah(anker, c); c._pro = Math.min(99, Math.round(w * 100)); if (!set.has(c.kat)) w += .08; else if (c.kat === anker.kat) w -= .06; return w; };
    const rest = ALLE.filter((p) => !S.includes(p)).map((p) => ({ p, w: wert(p) })).sort((a, b) => b.w - a.w);
    reihe = [{ p: anker, f: 1.5, rolle: 'anker' }, ...andere.map((p) => ({ p, f: 1.25, rolle: 'set' })), ...rest.map((r, i) => ({ p: r.p, f: i < 12 ? 1.25 : i > rest.length * .6 ? .75 : 1, top: i < 8, schwach: i > rest.length * .6 }))];
  }
  for (const t of reihe) { const [w, h] = FORM[t.p.kat]; t.w = Math.max(2, Math.round(w * t.f)); t.h = Math.max(2, Math.round(h * t.f)); }
  K.packeUm(reihe, G, H, 1, .8);
  const da = reihe.filter((t) => t.x >= 0), x0 = Math.min(...da.map((t) => t.x)) - 2, y0 = Math.min(...da.map((t) => t.y)) - 2, x1 = Math.max(...da.map((t) => t.x + t.w)) + 2, y1 = Math.max(...da.map((t) => t.y + t.h)) + 2;
  for (const t of reihe) {
    const k = kacheln.get(t.p); k.hidden = t.x < 0; if (t.x < 0) continue;
    k.style.width = t.w * U + 'px'; k.style.height = t.h * U + 'px'; k.style.transform = `translate3d(${(t.x - x0) * U}px,${(t.y - y0) * U}px,0)`; k.style.zIndex = t.rolle ? 3 : 1;
    k.className = 'kachel' + (t.rolle === 'anker' ? ' anker im-set' : t.rolle === 'set' ? ' im-set' : '') + (t.top ? ' top' : '') + (t.schwach ? ' schwach' : '');
    k.querySelector('.passt').textContent = t.top ? 'passt ' + t.p._pro + ' %' : '';
  }
  flaeche.groesse((x1 - x0) * U, (y1 - y0) * U);
  const m = reihe[0], ziel = anker ? [(m.x - x0 + m.w / 2) * U, (m.y - y0 + m.h / 2) * U] : [(G / 2 - x0) * U, (H / 2 - y0) * U];
  flaeche.zu(ziel[0], ziel[1], 1, sanft ? 850 : 0);
}

function tippe(p) {
  if (p === anker) return zeigeProdukt(p, [{ text: 'Aus dem Set nehmen', fn: () => { nimmRaus(p); schliesse(); } }], passtZeile(p));
  const hatte = set.get(p.kat); set.set(p.kat, p); anker = p; ordne(true); zeigeSet();
  if (ersterTipp) { ersterTipp = false; start.weg(); toast('Jetzt liegt nah, was dazu passt.'); }
  else if (hatte && hatte !== p) toast(p.name + ' getauscht.');
}
function nimmRaus(p) { set.delete(p.kat); if (anker === p) anker = [...set.values()].pop() || null; ordne(true); zeigeSet(); }
const passtZeile = (p) => { const S = [...set.values()].filter((q) => q !== p); if (!S.length) return ''; const w = Math.round(S.reduce((s, q) => s + nah(p, q), 0) / S.length * 100); return `<p class="mono" style="margin:-4px 0 12px">Passt zu deinem Set: ${w} %</p>`; };

/* ---------- Leiste unten: das Set als kleiner Raum ---------- */
let variante = waehleVariante([]);
const miniRaum = $('#mini-raum');
const proKat = () => Object.fromEntries(set);
function gleichklang() { const S = [...set.values()]; if (S.length < 2) return null; let s = 0, n = 0; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { s += nah(S[i], S[j]); n++; } return Math.round(s / n * 100); }
function zeigeSet() {
  const S = [...set.values()], summe = S.reduce((s, p) => s + p.euro, 0);
  variante = waehleVariante(S);
  zeigeRaum(miniRaum, raumAus(proKat(), variante, 260), 132);
  $('#f-zeile').textContent = S.length ? 'Dein Set' + (gleichklang() ? ' · passt zu ' + gleichklang() + ' %' : '') : 'Dein Set';
  $('#f-titel').textContent = S.length ? `${S.length} ${S.length === 1 ? 'Teil' : 'Teile'} · ${euro(summe)}` : 'Tipp ein Möbel an';
  $('#f-plaetze').innerHTML = HAUPT.map((k) => `<i class="${set.has(k) ? 'da' : ''}"></i>`).join('');
  const fehlt = HAUPT.filter((k) => !set.has(k)).map((k) => KAT[k].eins);
  $('#f-fehlt').textContent = !S.length ? 'Hier wächst dein Zimmer mit.' : fehlt.length ? 'Fehlt noch: ' + fehlt.join(', ') : 'Alle Plätze belegt. Ansehen?';
  merke('wc-kombi-set', S.map((p) => p.id).join(','));
}
function vorschlag(kat) { const S = [...set.values()]; if (!P[kat]) return null; return P[kat].map((p) => ({ p, w: S.length ? S.reduce((s, q) => s + nah(p, q), 0) / S.length : 0 })).sort((a, b) => b.w - a.w)[0]; }

function oeffneSet() {
  const S = [...set.values()], w = el('div'), breite = Math.min(innerWidth - 32, 520);
  if (!S.length) { w.innerHTML = '<p class="mono">Dein Set</p><h2>Noch leer</h2><p style="line-height:1.45;margin:0 0 6px">Tipp auf der Wand an, was dir gefällt. Jedes Teil landet hier in einem Raum, und die Wand zeigt dir, was dazu passt.</p>'; blatt(w); return; }
  const summe = S.reduce((s, p) => s + p.euro, 0), g = gleichklang();
  w.innerHTML = `<p class="mono">Dein Set · ${S.length} ${S.length === 1 ? 'Teil' : 'Teile'}</p><h2>So sieht es zusammen aus</h2><div class="raum-halter set-raum"></div>
    <div class="gleich"><div class="palette">${palette(S, 6).map((c) => `<i style="background:${rgb(c)}"></i>`).join('')}</div>${g ? `<b>passt zu ${g} %</b>` : ''}</div>
    <h3>Im Set</h3><ul class="liste" id="s-liste"></ul><div class="summe"><span>Zusammen</span><span>${euro(summe)}</span></div>
    <h3 id="s-dazu-t">Dazu passt noch</h3><ul class="liste" id="s-dazu"></ul>${K.quelle()}`;
  blatt(w); zeigeRaum(w.querySelector('.set-raum'), raumAus(proKat(), variante, 400), breite);
  const zeile = (p, knopf) => { const li = el('li'); li.innerHTML = `<span class="mini"></span><span class="t"><b>${esc(p.titel)}</b><span>${esc(p.name)}${PLATZ_KATS.includes(p.kat) ? '' : ' · steht nicht im Vorschau-Raum'}</span></span><a class="pr" href="${esc(p.url)}" target="_blank" rel="noopener nofollow">${esc(p.preis)} €</a>`; li.querySelector('.mini').append(frei(p, 260, true)); li.append(knopf); return li; };
  for (const p of S) { const x = el('button', 'klein-knopf zeichen', '×'); x.type = 'button'; x.setAttribute('aria-label', p.name + ' aus dem Set nehmen'); x.onclick = () => { nimmRaus(p); oeffneSet(); }; w.querySelector('#s-liste').append(zeile(p, x)); }
  const offen = HAUPT.filter((k) => !set.has(k)).map(vorschlag).filter(Boolean).slice(0, 4);
  if (!offen.length) { w.querySelector('#s-dazu-t').remove(); w.querySelector('#s-dazu').remove(); }
  for (const { p, w: wert } of offen) { const x = el('button', 'klein-knopf zeichen pink', '+'); x.type = 'button'; x.setAttribute('aria-label', p.name + ' ins Set'); x.onclick = () => { set.set(p.kat, p); ordne(true); zeigeSet(); oeffneSet(); }; const li = zeile(p, x); li.querySelector('.t span').textContent = `${p.name} · passt ${Math.round(wert * 100)} %`; w.querySelector('#s-dazu').append(li); }
}
$('#fuss').onclick = oeffneSet; $('#fuss').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oeffneSet(); } };
$('#neu').onclick = () => { set.clear(); anker = null; seed = (seed * 16807 + 11) % 2147483647; merke('wc-kombi-seed', seed); ordne(true); zeigeSet(); toast('Neu gemischt.'); };

/* Start: gemerktes Set wiederherstellen */
for (const id of (merke('wc-kombi-set') || '').split(',')) { const p = ALLE.find((q) => q.id === id); if (p) { set.set(p.kat, p); anker = p; } }
ersterTipp = !anker; ordne(false); zeigeSet();
const start = anker ? { weg() {} } : hinweis('Tipp an, was dir gefällt.<br>Die Wand sortiert sich drumherum.');
if (!anker) setTimeout(() => start.weg(), 9000);
});
