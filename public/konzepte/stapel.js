/* Wallcrush · Konzept 4 · Lieblings-Stapel: Produkte liegen als Karten auf der Wand. Mit + oder per Halten und Ziehen wandern sie
   in den Stapel unten. Aus dem Stapel wird Schritt für Schritt eine Collage des eigenen Zimmers. Erster Vorschlag. */
window.KONZEPT.then((K) => {
'use strict';
const { ALLE, KAT, el, $, esc, euro, frei, toast, hinweis, blatt, schliesse, zeigeProdukt, palette, rgb, merke, maleBild, teileBild } = K;
const U = 26, G = 66, H = 100;
const FORM = { sofas: [7, 5], sideboards: [7, 5], teppiche: [6, 5], couchtische: [5, 4], sessel: [4, 5], bilder: [4, 6], stehleuchten: [4, 6], pendelleuchten: [4, 5], tischleuchten: [4, 5], beistelltische: [4, 5], vasen: [4, 5] };
const EIN = { sofas: 'ein Sofa', teppiche: 'ein Teppich', bilder: 'ein Bild', stehleuchten: 'eine Stehleuchte', sessel: 'ein Sessel', couchtische: 'ein Couchtisch', vasen: 'eine Vase', pendelleuchten: 'eine Pendelleuchte' };
const FOLGE = Object.keys(EIN);
const vp = $('#flaeche'), welt = $('#welt'), fuss = $('#fuss');
let stapel = [];

/* ---------- Wand aus Karten ---------- */
const karten = new Map(), reihe = K.misch(ALLE, K.zufall(21)).map((p) => ({ p, w: FORM[p.kat][0], h: FORM[p.kat][1] }));
K.packeUm(reihe, G, H, 1, .8);
const da = reihe.filter((t) => t.x >= 0), x0 = Math.min(...da.map((t) => t.x)) - 2, y0 = Math.min(...da.map((t) => t.y)) - 2, W = (Math.max(...da.map((t) => t.x + t.w)) + 2 - x0) * U, Hh = (Math.max(...da.map((t) => t.y + t.h)) + 2 - y0) * U;
for (const t of da) {
  const k = el('button', 'kachel karte'); k.type = 'button'; k._p = t.p; k.setAttribute('aria-label', t.p.name + ': ' + t.p.titel);
  const dreh = ((t.p.nr * 37) % 7 - 3) * .45;
  k.style.cssText = `width:${t.w * U - 12}px;height:${t.h * U - 12}px;transform:translate3d(${(t.x - x0) * U + 6}px,${(t.y - y0) * U + 6}px,0) rotate(${dreh}deg)`;
  const plus = el('span', 'plus', '+'); plus.setAttribute('aria-hidden', 'true'); k.append(frei(t.p, 260), plus); welt.append(k); karten.set(t.p, k);
}
const flaeche = K.flaeche(vp, welt, { w: W, h: Hh, oben: 48, unten: 120, rand: 26,
  tipp(ziel) { const k = ziel.closest('.karte'); if (!k) return; const p = k._p; if (ziel.closest('.plus')) return stapel.includes(p) ? nimmRaus(p) : fliege(p, k); zeigeKarte(p); },
  lang(ziel, e) { const k = ziel.closest('.karte'); if (!k || stapel.includes(k._p)) return null; return hebe(k, e); } });
flaeche.zu(W / 2, Hh / 2);

function zeigeKarte(p) { const drin = stapel.includes(p); zeigeProdukt(p, [{ text: drin ? 'Vom Stapel nehmen' : '+ Auf meinen Stapel', cls: drin ? '' : 'voll', fn: () => { schliesse(); if (drin) nimmRaus(p); else fliege(p, karten.get(p)); } }]); }

/* ---------- Karte fliegt oder wird gezogen ---------- */
function geistVon(k) { const r = k.getBoundingClientRect(), g = el('div', 'geist'); g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; const im = el('img', 'frei da'); im.src = (k.querySelector('img') || {}).src || ''; im.alt = ''; g.append(im); g._r = r; document.body.append(g); return g; }
const zielPunkt = () => { const r = $('#stapel').getBoundingClientRect(); return [r.left + 12, r.top + 10]; };
function lande(g, p) { const [zx, zy] = zielPunkt(); g.classList.add('flug'); requestAnimationFrame(() => { g.style.transform = `translate(${zx}px,${zy}px) scale(${56 / g._r.width})`; g.style.opacity = '.6'; }); setTimeout(() => { g.remove(); lege(p); }, 480); }
function fliege(p, k) { const g = geistVon(k); g.style.transform = `translate(${g._r.left}px,${g._r.top}px)`; g.getBoundingClientRect(); lande(g, p); }
function hebe(k, e) {
  const g = geistVon(k), r = g._r, dx = e.clientX - r.left, dy = e.clientY - r.top; k.classList.add('gehoben'); if (navigator.vibrate) navigator.vibrate(12);
  const setze = (ev) => { g.style.transform = `translate(${ev.clientX - dx}px,${ev.clientY - dy - 14}px) scale(1.06) rotate(-3deg)`; fuss.classList.toggle('ziel', ev.clientY > fuss.getBoundingClientRect().top - 10); };
  setze(e);
  return { zieh: setze, ende(ev) { k.classList.remove('gehoben'); const drueber = ev.type === 'pointerup' && ev.clientY > fuss.getBoundingClientRect().top - 10; fuss.classList.remove('ziel'); if (drueber) lande(g, k._p); else { g.classList.add('flug'); g.style.transform = `translate(${r.left}px,${r.top}px)`; setTimeout(() => g.remove(), 420); } } };
}

/* ---------- Stapel ---------- */
function lege(p) { if (stapel.includes(p)) return; stapel.push(p); zeigeStapel(); if (stapel.length === 1) { start.weg(); toast('Liegt auf dem Stapel. Weiter so!'); } }
function nimmRaus(p) { stapel = stapel.filter((q) => q !== p); lage.delete(p); zeigeStapel(); }
function naechste() { return FOLGE.find((k) => !stapel.some((p) => p.kat === k)); }
function zeigeStapel() {
  const box = $('#stapel'); box.textContent = '';
  if (!stapel.length) box.append(el('div', 'sk leer-k', '+'));
  stapel.slice(-4).forEach((p, i, a) => { const s = el('div', 'sk'); s.style.transform = `translate(${i * 6}px,${-i * 1.5}px) rotate(${[-7, 5, -3, 3][(a.length - 1 - i) % 4] * (i === a.length - 1 ? .4 : 1)}deg)`; s.append(frei(p, 260, true)); box.append(s); });
  if (stapel.length) box.append(el('span', 'zahl', String(stapel.length)));
  const n = stapel.length, kat = naechste();
  $('#f-titel').textContent = n ? `${n} ${n === 1 ? 'Teil' : 'Teile'} · ${euro(stapel.reduce((s, p) => s + p.euro, 0))}` : 'Noch leer';
  $('#f-tipp').textContent = !n ? 'Tipp auf + oder halt eine Karte und zieh sie hier runter.' : kat ? `Als Nächstes vielleicht ${EIN[kat]}?` : 'Dein Zimmer ist komplett. Ansehen?';
  for (const [p, k] of karten) { const drin = stapel.includes(p); k.classList.toggle('drin', drin); k.querySelector('.plus').textContent = drin ? '✓' : '+'; k.classList.toggle('wink', !!n && !drin && p.kat === kat); }
  merke('wc-stapel', stapel.map((p) => p.id).join(','));
}

/* ---------- Mein Zimmer: Collage. Jede Art hat ihre Zone, danach frei verschiebbar ---------- */
const ZONE = { teppiche: [.5, .8, .7, .26, 1], sideboards: [.3, .93, .46, .13, 2], sofas: [.5, .53, .64, .25, 3], bilder: [.5, .2, .25, .27, 3], pendelleuchten: [.83, .12, .2, .2, 6], stehleuchten: [.12, .45, .2, .44, 4], sessel: [.84, .6, .27, .23, 4], couchtische: [.52, .76, .3, .15, 5], beistelltische: [.17, .8, .16, .17, 5], tischleuchten: [.8, .84, .14, .16, 6], vasen: [.62, .68, .08, .12, 6] };
const lage = new Map();
function legeAus(neu) {
  const zahl = {}; for (const p of stapel) {
    if (lage.has(p) && !neu) continue; const [cx, cy, w, h, z] = ZONE[p.kat], i = zahl[p.kat] = (zahl[p.kat] || 0) + (lage.has(p) && !neu ? 0 : 1), schon = stapel.filter((q) => q.kat === p.kat && lage.has(q) && q !== p).length, k = neu ? i - 1 : schon;
    /* Am Rand weichen weitere Stücke nur zur Mitte hin aus, sonst lägen sie genau übereinander. */
    const rand = cx < .3 ? 1 : cx > .7 ? -1 : 0, seite = rand || (k % 2 ? -1 : 1), schritt = rand ? k : Math.ceil(k / 2), f = k ? .86 : 1;
    const breit = w > .4; /* breite Stücke (Sofa, Teppich) staffeln sich schräg nach unten statt zur Seite */
    lage.set(p, { x: K.klemm(cx + seite * schritt * w * (breit ? .2 : .62) - w * f / 2, 0, 1 - w * f), y: K.klemm(cy + (breit ? k * .075 : schritt * .03) - h * f / 2, 0, 1 - h * f), w: w * f, h: h * f, z: z * 10 + k });
  }
}
function oeffneZimmer() {
  const w = el('div'), breite = Math.min(innerWidth - 32, 460), hoehe = Math.round(breite * 1.25), n = stapel.length;
  w.innerHTML = `<p class="mono">Mein Zimmer · ${n} ${n === 1 ? 'Teil' : 'Teile'}</p><h2>Deine Collage</h2><div class="collage" style="width:${breite}px;height:${hoehe}px"><span class="c-schrift">wallcrush</span></div>
    <div class="knopfreihe"><button class="knopf" id="c-neu" type="button">Neu legen</button><button class="knopf pink" id="c-bild" type="button">Als Bild sichern</button></div>
    <h3>Deine Farben</h3><div class="palette">${palette(stapel, 6).map((c) => `<i style="background:${rgb(c)}"></i>`).join('')}</div>
    <h3>Einkaufsliste</h3><ul class="liste" id="c-liste"></ul><div class="summe"><span>Zusammen</span><span>${euro(stapel.reduce((s, p) => s + p.euro, 0))}</span></div>${K.quelle()}`;
  blatt(w, { voll: true }); const col = w.querySelector('.collage');
  if (!n) { col.append(el('div', 'c-leer', 'Dein Stapel ist noch leer.<br>Leg auf der Wand ein paar Lieblinge drauf, dann wächst hier dein Zimmer.')); w.querySelectorAll('.knopfreihe, h3, .palette, .summe').forEach((e) => e.remove()); return; }
  legeAus(false); let oben = 100;
  for (const p of stapel) {
    const l = lage.get(p), t = el('div', 'c-teil'); t.style.cssText = `left:${l.x * breite}px;top:${l.y * hoehe}px;width:${l.w * breite}px;height:${l.h * hoehe}px;z-index:${l.z}`; t.append(frei(p, 400, true)); col.append(t);
    t.onpointerdown = (e) => { e.preventDefault(); t.setPointerCapture(e.pointerId); t.classList.add('zieht'); l.z = ++oben; t.style.zIndex = l.z; const sx = e.clientX, sy = e.clientY, ax = l.x, ay = l.y;
      t.onpointermove = (ev) => { l.x = K.klemm(ax + (ev.clientX - sx) / breite, -l.w * .4, 1 - l.w * .6); l.y = K.klemm(ay + (ev.clientY - sy) / hoehe, -l.h * .4, 1 - l.h * .6); t.style.left = l.x * breite + 'px'; t.style.top = l.y * hoehe + 'px'; };
      t.onpointerup = t.onpointercancel = () => { t.onpointermove = null; t.classList.remove('zieht'); }; };
    const li = el('li'); li.innerHTML = `<span class="mini"></span><span class="t"><b>${esc(p.titel)}</b><span>${esc(p.name)}</span></span><a class="pr" href="${esc(p.url)}" target="_blank" rel="noopener nofollow">${esc(p.preis)} €</a>`; li.querySelector('.mini').append(frei(p, 260, true));
    const x = el('button', 'klein-knopf zeichen', '×'); x.type = 'button'; x.setAttribute('aria-label', p.name + ' vom Stapel nehmen'); x.onclick = () => { nimmRaus(p); oeffneZimmer(); }; li.append(x); w.querySelector('#c-liste').append(li);
  }
  w.querySelector('#c-neu').onclick = () => { legeAus(true); oeffneZimmer(); };
  w.querySelector('#c-bild').onclick = async (e) => {
    e.target.disabled = true; const pal = palette(stapel, 6), sorte = stapel.slice().sort((a, b) => lage.get(a).z - lage.get(b).z);
    const c = await maleBild({ teile: sorte.map((p) => { const l = lage.get(p); return { p, x: l.x * 1080, y: l.y * 1350, w: l.w * 1080, h: l.h * 1350 }; }), male(x, wo) {
      if (wo === 'unten') { x.strokeStyle = 'rgba(0,0,0,.035)'; x.lineWidth = 2; for (let i = 54; i < 1350; i += 54) { x.beginPath(); x.moveTo(0, i); x.lineTo(1080, i); x.stroke(); if (i < 1080) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1350); x.stroke(); } } return; }
      x.fillStyle = '#e6177a'; x.font = '800 46px "Bricolage Grotesque", system-ui, sans-serif'; x.fillText('wallcrush', 40, 66);
      x.fillStyle = '#5c5852'; x.font = '500 22px "IBM Plex Mono", monospace'; x.textAlign = 'right'; x.fillText('MEIN ZIMMER · ' + n + (n === 1 ? ' TEIL' : ' TEILE'), 1040, 60); x.textAlign = 'left';
      const pw = 1000 / pal.length; pal.forEach((f, i) => { x.fillStyle = rgb(f); x.fillRect(40 + i * pw, 1290, pw + 1, 30); });
    } });
    await teileBild(c, 'wallcrush-mein-zimmer.png', 'Mein Zimmer bei Wallcrush'); e.target.disabled = false;
  };
}
$('#bauen').onclick = oeffneZimmer; $('#stapel').onclick = oeffneZimmer;
$('#neu').onclick = () => { if (!stapel.length) return toast('Der Stapel ist schon leer.'); stapel = []; lage.clear(); zeigeStapel(); toast('Stapel geleert.'); };

for (const id of (merke('wc-stapel') || '').split(',')) { const p = ALLE.find((q) => q.id === id); if (p) stapel.push(p); }
const start = stapel.length ? { weg() {} } : hinweis('Tipp auf <b>+</b>, was dir gefällt.<br>Oder halt eine Karte und zieh sie nach unten.');
if (!stapel.length) setTimeout(() => start.weg(), 9000);
zeigeStapel();
});
