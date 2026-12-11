/* Wallcrush · Konzept 2 · Das Haus: Querschnitt aus lauter gleichen Zimmern (Ebenen-Prinzip). Jedes Möbel steht immer am selben Platz,
   getauscht wird nur das Stück. Jedes Zimmer ist ein stimmiges Set, jedes Teil lässt sich an seinem Platz durchwechseln. Erster Vorschlag. */
window.KONZEPT.then((K) => {
'use strict';
const { ALLE, P, KAT, WC, nah, el, $, esc, euro, frei, toast, hinweis, blatt, schliesse, raumAus, zeigeRaum, waehleVariante, rgb, merke, klemm } = K;
const RB = 1200, RH = 800, WAND = 26, DECKE = 46, AUSSEN = 70, DACH = 520, SOCKEL = 120, SP = 3;
const PLATZ = ['sofas', 'sessel', 'teppiche', 'bilder', 'couchtische', 'stehleuchten'];
const vp = $('#flaeche'), welt = $('#welt');
let seed = Number(merke('wc-haus-seed')) || 3, zimmer = [], mitte = null, flaeche, fest = null; // fest = Zimmer, dessen Blatt gerade offen ist

function richteEin() {
  const rng = K.zufall(seed), benutzt = new Map(), varianten = new Set();
  const waehle = (kat, S) => { const best = P[kat].map((c) => ({ c, w: S.reduce((s, q) => s + nah(c, q), 0) / S.length - .1 * (benutzt.get(c) || 0) + rng() * .05 })).sort((a, b) => b.w - a.w)[0].c; benutzt.set(best, (benutzt.get(best) || 0) + 1); return best; };
  zimmer = K.misch(P.sofas, rng).map((sofa, i) => {
    const pro = { sofas: sofa }; for (const kat of ['teppiche', 'sessel', 'couchtische', 'bilder', 'stehleuchten']) pro[kat] = waehle(kat, Object.values(pro));
    const variante = waehleVariante(Object.values(pro), varianten); varianten.add(variante.nr);
    return { i, pro, variante, etage: 0, nr: 0 };
  });
}

function baue() {
  welt.textContent = '';
  const et = Math.ceil(zimmer.length / SP), W = 2 * AUSSEN + SP * RB + (SP - 1) * WAND, hoehe = et * RH + (et - 1) * DECKE, Hges = DACH + hoehe + 2 * AUSSEN + SOCKEL;
  welt.style.width = W + 'px'; welt.style.height = Hges + 'px';
  const stil = (e, css) => { e.style.cssText = css; return e; };
  welt.append(stil(el('div', 'schornstein'), `left:${W * .68}px;top:${DACH * .2}px;width:150px;height:${DACH * .5}px`),
    stil(el('div', 'dach'), `left:-60px;top:0;width:${W + 120}px;height:${DACH}px`), stil(el('div', 'dach-fuss'), `left:-80px;top:${DACH - 6}px;width:${W + 160}px;height:34px`),
    stil(el('div', 'dach-schrift', 'wallcrush'), `left:${W / 2 - 440}px;top:${DACH - 290}px`),
    stil(el('div', 'koerper'), `left:0;top:${DACH + 28}px;width:${W}px;height:${hoehe + 2 * AUSSEN - 28}px`));
  const sockel = stil(el('div', 'sockelzone'), `left:-40px;top:${DACH + hoehe + 2 * AUSSEN}px;width:${W + 80}px;height:${SOCKEL}px`); sockel.append(stil(el('div', 'tuer'), `left:${(W + 80) / 2 - 75}px`)); welt.append(sockel);
  zimmer.forEach((z, n) => {
    const e = Math.floor(n / SP), s = n % SP; z.etage = et - e; z.nr = s + 1; z.x = AUSSEN + s * (RB + WAND); z.y = DACH + AUSSEN + e * (RH + DECKE);
    const zelle = stil(el('div', 'zelle'), `left:${z.x}px;top:${z.y}px`); zelle._z = z; z.zelle = zelle;
    z.halter = el('div', 'raum-halter'); zelle.append(z.halter, el('div', 'tiefe')); welt.append(zelle);
    if (s === 0) welt.append(stil(el('div', 'etage-nr', z.etage + '. Etage'), `left:${AUSSEN - 50}px;top:${z.y}px;height:${RH}px;width:36px`));
    z.gefuellt = false; zeichne(z, true); wache.observe(zelle);
  });
  flaeche.groesse(W, Hges);
}
/* leer = nur Wand und Boden (sofort), sonst mit Möbeln (erst, wenn das Zimmer in die Nähe kommt) */
function zeichne(z, leer) {
  const r = raumAus(leer ? {} : z.pro, z.variante, 320); z.r = r;
  const b = zeigeRaum(z.halter, r, RB); b.style.setProperty('--punkt', '58px'); z.buehne = b; return b._bereit;
}
const wache = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const z = e.target._z; if (!z.gefuellt) { z.gefuellt = true; zeichne(z); } } }, { rootMargin: '300px' });

/* ---------- Leiste: das Zimmer in der Mitte ---------- */
const nahS = () => Math.min(.62, (vp.clientWidth - 16) / RB), weitS = () => vp.clientWidth / (2 * AUSSEN + SP * RB + (SP - 1) * WAND + 160);
function findeMitte() {
  const [mx, my] = flaeche.mitte(); let best = null, bd = 1e9;
  for (const z of zimmer) { const d = Math.hypot(z.x + RB / 2 - mx, (z.y + RH / 2 - my) * 1.2); if (d < bd) { bd = d; best = z; } }
  if (fest) best = fest;
  if (best !== mitte) { if (mitte) mitte.zelle.classList.remove('mitte'); mitte = best; mitte.zelle.classList.add('mitte'); zeigeLeiste(); }
  $('#zoom').textContent = flaeche.Z.s < nahS() * .7 ? 'Näher ran' : 'Ganzes Haus';
}
function zeigeLeiste() {
  const z = mitte; if (!z) return; const ps = PLATZ.map((k) => z.pro[k]).filter(Boolean), v = z.variante;
  $('#f-zeile').textContent = `Zimmer ${z.etage}.${z.nr} · ${WC.WAND_NAME[v.wand]}, ${WC.MUSTER_NAME[v.muster]}`;
  $('#f-titel').textContent = `${ps.length} Teile · ${euro(ps.reduce((s, p) => s + p.euro, 0))}`;
  const box = $('#f-plaetze'); box.textContent = '';
  for (const p of ps) { const b = el('button', 'platz'); b.type = 'button'; b.setAttribute('aria-label', p.name + ': ' + p.titel); b.append(frei(p, 260, true)); b.onclick = () => oeffne(z, p.kat); box.append(b); }
}

/* ---------- Produkt an seinem Platz: ansehen und durchwechseln ---------- */
function kandidaten(z, kat) { const rest = PLATZ.filter((k) => k !== kat).map((k) => z.pro[k]).filter(Boolean); return P[kat].map((c) => ({ c, w: rest.reduce((s, q) => s + nah(c, q), 0) / rest.length })).sort((a, b) => b.w - a.w); }
function oeffne(z, kat) {
  const liste = kandidaten(z, kat), p = z.pro[kat], i = liste.findIndex((k) => k.c === p), w = el('div');
  fest = z; const s = nahS(), frei = vp.clientHeight - 52 - 140; // Zimmer direkt unter den Kopf schieben, damit es über dem Blatt sichtbar bleibt
  flaeche.zu(z.x + RB / 2, z.y + RH / 2 + (frei / 2 - RH * s / 2 - 4) / s, s, 350);
  w.innerHTML = `<div class="tausch"><button type="button" data-d="-1" aria-label="Voriges Stück"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span>Anderes Stück an diesen Platz<br><span class="mono">${i + 1} von ${liste.length} · passt ${Math.round(liste[i].w * 100)} %</span></span><button type="button" data-d="1" aria-label="Nächstes Stück"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <p class="mono">${esc(p.name)} · ${esc(p.marke)}</p><h2>${esc(p.titel)}</h2><div class="preisreihe">${K.preisHtml(p)}</div>
    <div class="merkmale"><span class="merkmal"><i class="tupfer" style="background:${rgb(p.c1)}"></i>${esc(p.farbe)}</span><span class="merkmal">${K.STIL[p.stil]}</span></div>
    <div class="knopfreihe">${K.haendlerLink(p, 'knopf pink')}</div>${K.quelle()}`;
  const b = blatt(w, { zu: () => { if (fest === z) { fest = null; findeMitte(); } } }); fest = z; findeMitte(); document.querySelector('.blatt-hg').classList.add('klar');
  w.querySelectorAll('.tausch button').forEach((k) => { k.onclick = () => { const n = liste[(i + Number(k.dataset.d) + liste.length) % liste.length].c; z.pro[kat] = n; zeichne(z); zeigeLeiste(); oeffne(z, kat); }; });
  return b;
}

/* ---------- Start ---------- */
flaeche = K.flaeche(vp, welt, { oben: 52, unten: 140, rand: 24, minS: .05, maxS: .9,
  aendert: () => { findeMitte(); }, ruht: () => findeMitte(),
  tipp(ziel, e, [px, py]) {
    const zelle = ziel.closest('.zelle'); if (!zelle) return; const z = zelle._z, s = flaeche.Z.s;
    if (s < nahS() * .7) return flaeche.zu(z.x + RB / 2, z.y + RH / 2, nahS(), 500);
    const [wx, wy] = flaeche.welt(px, py), lx = wx - z.x, ly = wy - z.y; let best = null, bd = 150;
    for (const pt of z.r.punkte || []) { const d = Math.hypot(pt.x - lx, pt.y - ly); if (d < bd) { bd = d; best = pt; } }
    if (!best) for (const t of z.r.teile) { const q = t.box; if (q && lx >= q.l && lx <= q.l + q.w && ly >= q.t && ly <= q.t + q.h) best = { kat: t.kat }; }
    if (best) oeffne(z, best.kat); else flaeche.zu(z.x + RB / 2, z.y + RH / 2, 0, 350);
  } });
function neu(alles) {
  if (alles) { seed = (seed * 16807 + 11) % 2147483647; merke('wc-haus-seed', seed); richteEin(); baue(); mitte = null; const z = zimmer[Math.floor(zimmer.length / 2) - 1]; flaeche.zu(z.x + RB / 2, z.y + RH / 2, nahS()); toast('Neu eingerichtet.'); return; }
  const z = mitte; if (!z) return; const rng = K.zufall(Date.now() % 100000), S = [z.pro.sofas];
  for (const kat of ['teppiche', 'sessel', 'couchtische', 'bilder', 'stehleuchten']) { const l = P[kat].map((c) => ({ c, w: S.reduce((s, q) => s + nah(c, q), 0) / S.length + rng() * .12 })).sort((a, b) => b.w - a.w); z.pro[kat] = l[0].c === z.pro[kat] ? l[1].c : l[0].c; S.push(z.pro[kat]); }
  z.variante = waehleVariante(Object.values(z.pro), new Set([z.variante.nr])); zeichne(z); zeigeLeiste();
}
$('#neu').onclick = () => neu(true); $('#f-neu').onclick = () => neu(false);
$('#zoom').onclick = () => { const [mx, my] = flaeche.mitte(); if (flaeche.Z.s < nahS() * .7) flaeche.zu(mitte.x + RB / 2, mitte.y + RH / 2, nahS(), 500); else flaeche.zu(mx, my, weitS(), 500); };
richteEin(); baue();
const z0 = zimmer[Math.floor(zimmer.length / 2) - 1]; flaeche.zu(z0.x + RB / 2, z0.y + RH / 2, nahS());
const h = hinweis('Zieh durchs Haus. Tipp ein Möbel an,<br>um es an seinem Platz zu tauschen.'); setTimeout(() => h.weg(), 8000); vp.addEventListener('pointerdown', () => h.weg(), { once: true });
});
