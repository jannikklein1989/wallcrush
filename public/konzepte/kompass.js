/* Wallcrush · Konzept 3 · Farb-Kompass: die Wand ist nach Farbe und Stimmung geordnet statt nach Kategorie.
   Links dunkel und kühl, rechts hell und warm, oben ruhig, unten wild. "Meine Ecke" macht aus dem Ausschnitt ein teilbares Bild. Erster Vorschlag. */
window.KONZEPT.then((K) => {
'use strict';
const { ALLE, el, $, esc, frei, toast, hinweis, blatt, zeigeProdukt, palette, rgb, mix, maleBild, teileBild } = K;
const U = 44, B = 4, BAENDER = 7, RAND = 56;
const FORM = { sofas: [4, 2], sideboards: [4, 2], teppiche: [4, 3], couchtische: [2, 2], sessel: [2, 2], bilder: [2, 3], stehleuchten: [2, 3], pendelleuchten: [2, 2], tischleuchten: [2, 2], beistelltische: [2, 2], vasen: [2, 2] };
const vp = $('#flaeche'), welt = $('#welt');
const block = (p) => rgb(p.L > .62 ? mix(p.c1, [40, 30, 20], .12) : mix(p.c1, [255, 250, 242], p.L < .36 ? .13 : .24)); // Ton in Ton: helle Stücke auf etwas dunklerem, dunkle auf etwas hellerem Grund

/* Ordnung: erst nach hell/warm in Bänder (links → rechts), in jedem Band nach "wild" (oben → unten) */
const reihe = ALLE.map((p) => ({ p, xv: p.L + p.warm * 1.2, w: FORM[p.kat][0], h: FORM[p.kat][1] })).sort((a, b) => a.xv - b.xv);
const je = Math.ceil(reihe.length / BAENDER); let hoch = 0; const teile = [];
for (let b = 0; b < BAENDER; b++) {
  const band = reihe.slice(b * je, (b + 1) * je).sort((x, y) => x.p.wild - y.p.wild);
  hoch = Math.max(hoch, K.packeStreifen(band, B)); band.forEach((t) => { t.x += b * B; teile.push(t); });
}
const W = BAENDER * B * U + 2 * RAND, H = hoch * U + 2 * RAND; welt.style.width = W + 'px'; welt.style.height = H + 'px';
for (const t of teile) {
  const k = el('button', 'kachel'); k.type = 'button'; k._p = t.p; k._t = t; k.setAttribute('aria-label', t.p.name + ': ' + t.p.titel);
  t.cx = RAND + (t.x + t.w / 2) * U; t.cy = RAND + (t.y + t.h / 2) * U;
  k.style.cssText = `width:${t.w * U - 6}px;height:${t.h * U - 6}px;transform:translate3d(${RAND + t.x * U + 3}px,${RAND + t.y * U + 3}px,0);background:${block(t.p)}`;
  k.append(frei(t.p, 260)); welt.append(k);
}

/* Wo stehe ich? */
const NAMEN = [['Kaminzimmer', 'Jazzbar', 'Nachtclub'], ['Teestunde', 'Wochenmarkt', 'Flohmarkt-Fund'], ['Sonntagmorgen', 'Strandhaus', 'Eisdiele']];
const XW = ['dunkel & kühl', 'gedeckt', 'hell & warm'], YW = ['ruhig', 'lebendig', 'wild'];
let ort = { xi: 1, yi: 1 };
function zeigeOrt() {
  const [mx, my] = flaeche.mitte(), fx = K.klemm((mx - RAND) / (W - 2 * RAND), 0, 1), fy = K.klemm((my - RAND) / (H - 2 * RAND), 0, 1);
  const xi = Math.min(2, Math.floor(fx * 3)), yi = Math.min(2, Math.floor(fy * 3)); ort = { xi, yi, fx, fy, mx, my };
  $('#f-name').textContent = '„' + NAMEN[xi][yi] + '“'; $('#f-ort').textContent = XW[xi] + ' · ' + YW[yi];
  $('#nadel').style.left = fx * 100 + '%'; $('#nadel').style.top = fy * 100 + '%';
  $('#w-l').classList.toggle('aus', fx < .12); $('#w-r').classList.toggle('aus', fx > .88); $('#w-o').classList.toggle('aus', fy < .12); $('#w-u').classList.toggle('aus', fy > .88);
}
const flaeche = K.flaeche(vp, welt, { w: W, h: H, oben: 0, unten: 86, rand: 0, aendert: zeigeOrt, ruht: zeigeOrt, tipp(ziel) { const k = ziel.closest('.kachel'); if (k) zeigeProdukt(k._p, [], `<p class="mono" style="margin:-4px 0 12px">Liegt bei: ${XW[Math.min(2, Math.floor((k._t.cx - RAND) / (W - 2 * RAND) * 3))]} · ${YW[Math.min(2, Math.floor((k._t.cy - RAND) / (H - 2 * RAND) * 3))]}</p>`); } });
flaeche.zu(W * .56, H * .42);

/* ---------- Meine Ecke: die sechs Stücke um die Bildmitte als teilbares Bild ---------- */
async function meineEcke() {
  const { mx, my, xi, yi } = ort, nah6 = teile.slice().sort((a, b) => Math.hypot(a.cx - mx, a.cy - my) - Math.hypot(b.cx - mx, b.cy - my)).slice(0, 6).map((t) => t.p), name = NAMEN[xi][yi];
  const w = el('div'); w.innerHTML = `<p class="mono">Meine Ecke</p><h2>„${esc(name)}“</h2><p style="margin:0 0 10px;color:var(--tinte2);font-size:14px">${XW[xi]} · ${YW[yi]} · die sechs Stücke aus deiner Bildmitte</p><div id="e-platz" style="min-height:120px;display:grid;place-items:center" class="mono">Bild wird gebaut …</div>
    <div class="knopfreihe"><button class="knopf pink" id="e-teilen" type="button" disabled>Bild teilen oder sichern</button></div><h3>In deiner Ecke</h3><ul class="liste" id="e-liste"></ul>${K.quelle()}`;
  blatt(w);
  for (const p of nah6) { const li = el('li'); li.innerHTML = `<span class="mini" style="background:${block(p)}"></span><span class="t"><b>${esc(p.titel)}</b><span>${esc(p.name)} · ${K.STIL[p.stil]}</span></span><a class="pr" href="${esc(p.url)}" target="_blank" rel="noopener nofollow">${esc(p.preis)} €</a>`; li.querySelector('.mini').append(frei(p, 260, true)); w.querySelector('#e-liste').append(li); }
  const BW = 455, BH = 262, L = 70, T = 356, GAP = 30, feld = (i) => ({ x: L + (i % 2) * (BW + GAP), y: T + Math.floor(i / 2) * (BH + GAP) }), pal = palette(nah6, 5);
  const c = await maleBild({ hg: '#f4f1ec', teile: nah6.map((p, i) => { const f = feld(i); return { p, x: f.x + 34, y: f.y + 22, w: BW - 68, h: BH - 44 }; }), male(x, lage) {
    if (lage !== 'unten') return;
    x.fillStyle = '#e6177a'; x.font = '800 54px "Bricolage Grotesque", system-ui, sans-serif'; x.textBaseline = 'alphabetic'; x.fillText('wallcrush', L, 112);
    x.fillStyle = '#5c5852'; x.font = '500 24px "IBM Plex Mono", monospace'; x.textAlign = 'right'; x.fillText('MEINE ECKE', 1080 - L, 106); x.textAlign = 'left';
    x.fillStyle = '#161514'; x.font = `800 ${name.length > 12 ? 84 : 104}px "Bricolage Grotesque", system-ui, sans-serif`; x.fillText(name, L - 4, 240);
    x.fillStyle = '#5c5852'; x.font = '600 34px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText(XW[xi] + ' · ' + YW[yi], L, 300);
    nah6.forEach((p, i) => { const f = feld(i); x.fillStyle = block(p); x.beginPath(); x.roundRect(f.x, f.y, BW, BH, 14); x.fill(); });
    const pw = (1080 - 2 * L) / pal.length; pal.forEach((f, i) => { x.fillStyle = rgb(f); x.fillRect(L + i * pw, 1242, pw + 1, 52); });
  } });
  c.className = 'ecke-bild'; const platz = w.querySelector('#e-platz'); if (!platz.isConnected) return; platz.replaceWith(c);
  const knopf = w.querySelector('#e-teilen'); knopf.disabled = false; knopf.onclick = () => teileBild(c, 'wallcrush-meine-ecke.png', 'Meine Ecke bei Wallcrush: ' + name);
}
$('#ecke').onclick = meineEcke;
zeigeOrt();
const h = hinweis('Zieh dahin, wo du dich wohlfühlst.', 92); setTimeout(() => h.weg(), 7000); vp.addEventListener('pointerdown', () => h.weg(), { once: true });
});
