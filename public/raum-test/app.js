/* Wallcrush Raum-Test · Oberfläche: Einstieg, drei Anordnungen (Haus, Galerie, Wischen), Raumansicht. */
(() => {
'use strict';
const { D, KAT, FOKUS, P, LOOKS, nameVon, VORLAGE, FAMILIE, U, EBENEN, VARIANTEN, wuerfle, wuerfleLooks, wuerfleEbenen, zeichneRaum, fuelleRaum, schneide, el } = window.WC;
const $ = (s, r = document) => r.querySelector(s);
const RH = 800, WANDST = 64, WAND_E = 22, AUSSEN = 104, DECKE = 104, DACH = 300, SOCKEL = 170;
const url = new URLSearchParams(location.search);
const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const Z = { fokus: null, anordnung: url.get('a') || merke('wc-raum-anordnung') || 'haus', raumart: ['ebenen', 'zeichnung', 'fotos', 'mix', 'baukasten'].includes(url.get('r') || merke('wc-raum-art3')) ? (url.get('r') || merke('wc-raum-art3')) : 'ebenen', seed: Number(url.get('seed')) || (Date.now() % 2147483647), haus: null, flaeche: null, liste: [] };
const flaeche = $('#flaeche'), mini = $('#mini'), zoomknopf = $('#k-zoom'), ansicht = $('#ansicht');

if (!D.zeilen.length) { $('#leer').hidden = false; $('#einstieg').hidden = true; return; }
$('#stand').textContent = D.stand.split('-').reverse().join('.');

/* ---------- Einstieg und Fokus-Leiste ---------- */
const fokusNamen = FOKUS.filter((k) => P[k]);
function baueEinstieg() {
  const k = $('#kacheln');
  for (const kat of fokusNamen) {
    const b = el('button', 'kachel'); b.type = 'button'; b.innerHTML = `<b>${KAT[kat].name}</b><span>${P[kat].length} im Test</span>`;
    const img = el('img'); img.alt = ''; b.prepend(img); schneide(P[kat][0], 260).then((r) => { img.src = r.url; }).catch(() => {});
    b.onclick = () => setzeFokus(kat); k.append(b);
  }
  const alle = el('button', 'kachel alle'); alle.type = 'button'; alle.innerHTML = '<b>Alles gemischt</b><span>jeder Raum ein anderer Fokus</span>'; alle.onclick = () => setzeFokus('alle'); k.append(alle);
  const leiste = $('#fokus-leiste');
  for (const kat of [...fokusNamen, 'alle']) { const c = el('button', 'chip'); c.type = 'button'; c.dataset.k = kat; c.textContent = kat === 'alle' ? 'Gemischt' : KAT[kat].name; c.onclick = () => setzeFokus(kat); leiste.append(c); }
}
function setzeFokus(kat, neuWuerfeln) {
  if (neuWuerfeln) Z.seed = (Z.seed * 16807 + 12345) % 2147483647;
  Z.fokus = kat; $('#einstieg').hidden = true; schliesse();
  document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.k === kat));
  Z.haus = Z.raumart === 'ebenen' || Z.raumart === 'zeichnung' ? wuerfleEbenen(kat, Z.seed, { wand: WAND_E / U, foto: Z.raumart === 'ebenen' }) : (Z.raumart !== 'baukasten' && wuerfleLooks(kat, Z.seed, { wand: WANDST / U, mix: Z.raumart === 'mix' })) || wuerfle(kat, Z.seed, { wand: WANDST / U });
  Z.liste = Z.haus.etagen.flat();
  zeige();
}
$('#k-wuerfel').onclick = () => setzeFokus(Z.fokus || 'alle', true);
$('#raumart').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; Z.raumart = b.dataset.r; merke('wc-raum-art3', Z.raumart); setzeFokus(Z.fokus || 'alle'); };
if (!LOOKS.length) document.querySelectorAll('#raumart [data-r=fotos]').forEach((b) => { b.disabled = true; b.title = 'Keine Fotos im Datensatz'; });
$('#anordnung').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; Z.anordnung = b.dataset.a; merke('wc-raum-anordnung', Z.anordnung); zeige(); };

/* ---------- Beobachter: Räume erst füllen, wenn sie in die Nähe kommen ---------- */
let wache = null;
function neueWache(wurzel) { if (wache) wache.disconnect(); wache = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { wache.unobserve(e.target); (e.target._fuell || (() => {}))(); } }, { root: wurzel, rootMargin: '60% 60%' }); }
const schildText = (r) => r.typ === 'video' ? `<b>${r.etage}.${r.nr}</b><span class="t">UGC-Video (Platzhalter)</span>` : `<b>${r.etage}.${r.nr}</b><span class="t">${r.fokus.titel}</span><span class="pr">${r.fokus.preis} €</span>`;

function zeige() {
  document.querySelectorAll('#anordnung button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.a === Z.anordnung));
  document.querySelectorAll('#raumart button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.r === (Z.haus.ebenen ? (Z.haus.foto ? 'ebenen' : 'zeichnung') : Z.haus.fotos ? 'fotos' : '')));
  document.body.classList.toggle('wisch-an', Z.anordnung === 'wisch');
  flaeche.textContent = ''; flaeche.className = 'flaeche'; document.querySelector('.wisch')?.remove(); document.querySelector('.wisch-lage')?.remove();
  if (Z.flaeche) { Z.flaeche.aus(); Z.flaeche = null; }
  if (Z.anordnung === 'wisch') { flaeche.hidden = true; baueWisch(); return; }
  flaeche.hidden = false;
  const welt = Z.anordnung === 'galerie' ? baueGalerie() : baueHaus();
  flaeche.append(welt.el); neueWache(flaeche);
  welt.el.querySelectorAll('.zelle').forEach((z) => wache.observe(z));
  baueMini(welt);
  Z.flaeche = ziehFlaeche(flaeche, welt.el, welt.w, welt.h, { tipp: (ziel) => { const z = ziel.closest('.zelle'); if (z) oeffne(z._raum); }, aendert: (x, y, s) => zeigeMini(welt, x, y, s) });
  const start = welt.zellen[Math.floor(welt.zellen.length / 2)];
  Z.flaeche.zeige(start.x + start.w / 2, start.y + start.h / 2, Z.flaeche.nah());
}

function zelle(r, x, y, sk) {
  const z = el('div', 'zelle', `left:${x}px;top:${y}px;width:${r.Wm * U * sk}px;height:${RH * sk}px`); z._raum = r;
  const b = zeichneRaum(r); if (sk !== 1) b.style.cssText += `;transform:scale(${sk});transform-origin:0 0`;
  z.append(b); z._fuell = () => fuelleRaum(b, false); return z;
}

/* ---------- A · Haus: Gebäude-Querschnitt mit Wänden und Decken zwischen den Räumen ---------- */
function baueHaus() {
  const h = Z.haus, n = h.etagen.length, WST = h.ebenen ? WAND_E : WANDST, innen = h.breite * U, w = innen + 2 * AUSSEN, koerperH = n * (RH + DECKE) + 60, hoehe = DACH + koerperH + SOCKEL;
  const welt = el('div', 'welt haus' + (h.ebenen ? ' raster' : ''), `width:${w}px;height:${hoehe}px`), zellen = [];
  welt.append(el('div', 'dach', `left:-30px;top:${DACH - 26}px;width:${w + 60}px;height:26px`));
  const s1 = el('div', 'dach-schrift', `left:${AUSSEN}px;top:${DACH - 26 - 178}px`); s1.textContent = 'wallcrush'; welt.append(s1);
  const s2 = el('div', 'dach-zeile', `left:${AUSSEN + 1010}px;top:${DACH - 90}px`); s2.textContent = h.ebenen ? (h.fokus === 'alle' ? 'Ein Raum, jedes Mal anders' : 'Ein Raum · Fokus: ' + KAT[h.fokus].name) : h.ersatz ? 'Kein Foto mit ' + KAT[h.fokus].name + ' im Test, gemischt' : h.fokus === 'alle' ? 'Haus der gemischten Räume' : 'Fokus: ' + KAT[h.fokus].name; welt.append(s2);
  welt.append(el('div', 'koerper', `left:0;top:${DACH}px;width:${w}px;height:${koerperH}px`));
  h.etagen.forEach((reihe, i) => {
    const y = DACH + 60 + i * (RH + DECKE); let x = AUSSEN;
    const nr = el('div', 'etage-nr', `left:30px;top:${y}px;height:${RH}px`); nr.textContent = (n - i) + '. Etage'; welt.append(nr);
    reihe.forEach((r) => {
      const z = zelle(r, x, y, 1); z.append(el('div', 'tiefe')); welt.append(z); const rw = r.Wm * U; zellen.push({ x, y, w: rw, h: RH, r });
      const s = el('div', 'schild', `left:${x + 6}px;top:${y + RH + 30}px;width:${rw - 12}px`); s.innerHTML = schildText(r); welt.append(s);
      x += rw + WST;
    });
  });
  const so = el('div', 'sockelzone', `left:-30px;top:${DACH + koerperH}px;width:${w + 60}px;height:${SOCKEL}px`);
  so.innerHTML = `<span>Test ohne Partner-Links</span><div class="tuer"></div><span>Produkte: ${D.haendler}</span>`; welt.append(so);
  return { el: welt, w, h: hoehe, zellen };
}

/* ---------- B · Galerie: Räume als gerahmte Bilder an der Wallcrush-Wand ---------- */
function baueGalerie() {
  const welt = el('div', 'welt galerie'), zellen = [], rng = window.WC.zufall(Z.seed + 7), raeume = Z.liste.slice().sort(() => rng() - .5);
  const reihenB = 4700, LUFT = 120, R = 18; let x = 0, y = 80, zeileH = 0, maxW = 0; const farben = ['', 'eiche', 'weiss', ''];
  raeume.forEach((r, i) => {
    const sk = [1, .78, 1.18, .9][Math.floor(rng() * 4)], bw = r.Wm * U * sk + 2 * R, bh = RH * sk + 2 * R;
    if (x + bw > reihenB && x > 0) { x = (zellen.length % 2) * 160; y += zeileH + LUFT + 70; zeileH = 0; }
    const dy = Math.round((rng() - .5) * 90);
    const rahmen = el('div', 'rahmen ' + farben[i % 4], `left:${x}px;top:${y + dy + (1.18 * RH - RH * sk) / 2}px`);
    const passe = el('div', 'passe', `width:${bw - 2 * R}px;height:${bh - 2 * R}px`); const z = zelle(r, 0, 0, sk); z.style.position = 'relative'; passe.append(z); rahmen.append(passe); welt.append(rahmen);
    const zy = y + dy + (1.18 * RH - RH * sk) / 2;
    const s = el('div', 'schild', `left:${x}px;top:${zy + bh + 16}px;width:${bw}px`); s.innerHTML = schildText(r); welt.append(s);
    zellen.push({ x, y: zy, w: bw, h: bh, r }); x += bw + LUFT; zeileH = Math.max(zeileH, 1.18 * RH + 2 * R + 40); maxW = Math.max(maxW, x);
  });
  const w = maxW + 40, h = y + zeileH + 160; welt.style.cssText = `width:${w}px;height:${h}px`;
  return { el: welt, w, h, zellen };
}

/* ---------- Mini-Karte ---------- */
function baueMini(welt) {
  mini.textContent = ''; const B = 66, f = B / welt.w, plan = el('div', 'plan', `width:${B}px;height:${welt.h * f}px`);
  welt.zellen.forEach((z) => plan.append(el('i', '', `left:${z.x * f}px;top:${z.y * f}px;width:${Math.max(2, z.w * f - 1)}px;height:${z.h * f}px`)));
  plan.append(el('em')); mini.append(plan); welt.f = f;
}
function zeigeMini(welt, x, y, s) {
  const em = $('em', mini); if (!em) return; const f = welt.f, vw = flaeche.clientWidth, vh = flaeche.clientHeight;
  const l = Math.max(0, -x / s), t = Math.max(0, -y / s), r = Math.min(welt.w, (vw - x) / s), b = Math.min(welt.h, (vh - y) / s);
  em.style.cssText = `left:${l * f}px;top:${t * f}px;width:${Math.max(4, (r - l) * f)}px;height:${Math.max(4, (b - t) * f)}px`;
  zoomknopf.textContent = s < Z.flaeche?.nah() * .8 ? 'Näher ran' : 'Übersicht';
}
zoomknopf.onclick = () => { const F = Z.flaeche; if (!F) return; const m = F.mitte(); F.zeige(m.x, m.y, F.s() < F.nah() * .8 ? F.nah() : F.weit(), true); };

/* ---------- Ziehen in alle Richtungen, Zwei-Finger-Zoom, Schwung ---------- */
function ziehFlaeche(vp, welt, W, H, opt) {
  let x = 0, y = 0, s = 1, vx = 0, vy = 0, raf = 0, weg = 0, anim = 0; const finger = new Map(); let pinch = null, letzte = null;
  const RAND = () => ({ l: 16, r: 16, t: 110, b: 76 });
  const weit = () => Math.min((vp.clientWidth - 32) / W, (vp.clientHeight - 200) / H * 1.0, 1) ;
  const nah = () => Math.max(weit() * 1.05, Math.min(.62, (vp.clientHeight * .46) / RH, vp.clientWidth / ((Z.haus.raumB || 1056) * (Z.haus.raumB ? 1.05 : 1))));
  const smax = () => Math.max(nah() * 2.2, .7);
  function klemme() { const R = RAND(), vw = vp.clientWidth, vh = vp.clientHeight, w = W * s, h = H * s;
    x = w + R.l + R.r <= vw ? (vw - w) / 2 : Math.min(R.l, Math.max(vw - w - R.r, x));
    y = h + R.t + R.b <= vh ? R.t + (vh - R.t - R.b - h) / 2 : Math.min(R.t, Math.max(vh - h - R.b, y)); }
  function setze() { klemme(); welt.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`; opt.aendert && opt.aendert(x, y, s); }
  function zoomUm(px, py, s2) { s2 = Math.max(weit(), Math.min(smax(), s2)); x = px - (px - x) * (s2 / s); y = py - (py - y) * (s2 / s); s = s2; setze(); }
  function schwung() { cancelAnimationFrame(raf); const lauf = () => { vx *= .94; vy *= .94; if (Math.abs(vx) < .1 && Math.abs(vy) < .1) return; x += vx; y += vy; setze(); raf = requestAnimationFrame(lauf); }; raf = requestAnimationFrame(lauf); }
  const ab = (e) => { cancelAnimationFrame(raf); cancelAnimationFrame(anim); finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (finger.size === 1) { weg = 0; vx = vy = 0; letzte = { x: e.clientX, y: e.clientY, t: performance.now(), ziel: e.target }; } if (finger.size === 2) { const [a, b] = [...finger.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; weg = 99; } try { vp.setPointerCapture(e.pointerId); } catch {} };
  const zieh = (e) => { const f = finger.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (finger.size >= 2 && pinch) { const [a, b] = [...finger.values()], dd = Math.hypot(a.x - b.x, a.y - b.y); zoomUm((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.s * dd / pinch.d); return; }
    weg += Math.abs(dx) + Math.abs(dy); if (weg > 6) vp.classList.add('zieht'); x += dx; y += dy; vx = vx * .5 + dx * .5; vy = vy * .5 + dy * .5; setze(); };
  const auf = (e) => { if (!finger.has(e.pointerId)) return; finger.delete(e.pointerId); if (finger.size < 2) pinch = null; if (finger.size) return; vp.classList.remove('zieht');
    if (weg < 8 && letzte && performance.now() - letzte.t < 450) { opt.tipp && opt.tipp(letzte.ziel); return; } if (e.type !== 'pointercancel') schwung(); };
  const rad = (e) => { e.preventDefault(); cancelAnimationFrame(raf); if (e.ctrlKey || e.metaKey) zoomUm(e.clientX, e.clientY, s * Math.exp(-e.deltaY * .01)); else { x -= e.deltaX; y -= e.deltaY; setze(); } };
  const taste = (e) => { if (!ansicht.hidden) return; const d = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key]; if (d) { x += d[0]; y += d[1]; setze(); } };
  const groesse = () => { s = Math.max(weit(), Math.min(smax(), s)); setze(); };
  vp.addEventListener('pointerdown', ab); vp.addEventListener('pointermove', zieh); vp.addEventListener('pointerup', auf); vp.addEventListener('pointercancel', auf); vp.addEventListener('wheel', rad, { passive: false }); addEventListener('keydown', taste); addEventListener('resize', groesse);
  return {
    s: () => s, nah, weit, mitte: () => ({ x: (vp.clientWidth / 2 - x) / s, y: (vp.clientHeight / 2 - y) / s }),
    zeige(wx, wy, s2, weich) { const zx = vp.clientWidth / 2 - wx * s2, zy = (vp.clientHeight + 30) / 2 - wy * s2; if (!weich) { s = s2; x = zx; y = zy; setze(); return; }
      const a = { x, y, s }, t0 = performance.now(); const lauf = (t) => { const k = Math.min(1, (t - t0) / 420), e = 1 - Math.pow(1 - k, 3); s = a.s + (s2 - a.s) * e; x = a.x + (zx - a.x) * e; y = a.y + (zy - a.y) * e; setze(); if (k < 1) anim = requestAnimationFrame(lauf); }; anim = requestAnimationFrame(lauf); },
    aus() { cancelAnimationFrame(raf); cancelAnimationFrame(anim); vp.removeEventListener('pointerdown', ab); vp.removeEventListener('pointermove', zieh); vp.removeEventListener('pointerup', auf); vp.removeEventListener('pointercancel', auf); vp.removeEventListener('wheel', rad); removeEventListener('keydown', taste); removeEventListener('resize', groesse); },
  };
}

/* ---------- Karte: Raum mit antippbaren Punkten + Infos zum Fokus-Produkt ---------- */
function baueKarte(r, opt = {}) {
  const karte = el('article', 'karte'), W = r.Wm * U;
  const halter = el('div', 'halter', `width:min(100%, calc(${opt.maxH || '54dvh'} * ${(W / RH).toFixed(4)}));aspect-ratio:${W} / ${RH}`);
  const b = zeichneRaum(r); halter.append(b); karte.append(halter);
  const passe = () => { const sk = halter.clientWidth / W; if (!sk) return; b.style.transform = `scale(${sk})`; b.style.setProperty('--punkt', Math.round(26 / sk) + 'px'); };
  new ResizeObserver(passe).observe(halter); requestAnimationFrame(passe);
  const info = el('div', 'info'); karte.append(info);
  const neben = el('div'); let aktiv = -1;
  const waehle = (i) => { aktiv = aktiv === i ? -1 : i; halter.querySelectorAll('.punkt').forEach((p) => p.classList.toggle('aktiv', Number(p.dataset.i) === aktiv)); maleNeben(); };
  halter.addEventListener('click', (e) => { const p = e.target.closest('.punkt'); if (p) waehle(Number(p.dataset.i)); });
  function maleNeben() {
    const pk = r.punkte || []; if (!pk.length) { neben.textContent = ''; return; }
    neben.innerHTML = `<div class="neben-titel mono">${r.typ === 'video' ? 'Im Video zu sehen' : 'Auch in diesem Raum'}</div><div class="neben-liste">${pk.map((pt, i) => `<button type="button" data-i="${i}" aria-pressed="${i === aktiv}">${nameVon(pt.p)}</button>`).join('')}</div>`;
    if (aktiv >= 0) { const pt = pk[aktiv]; const k = el('div', 'neben-karte'); k.innerHTML = `<span class="mono">${nameVon(pt.p)} · ${pt.p.marke}${pt.p.preis && r.typ === 'look' ? ' · ' + pt.p.preis + ' €' : ''}</span><b></b><div class="reihe"><a class="knopf-2" target="_blank" rel="noopener nofollow">Bei ${D.haendler} ansehen ↗</a>${FOKUS.includes(pt.kat) ? `<button class="knopf-2" type="button">Mehr ${KAT[pt.kat].name}</button>` : ''}</div>`;
      $('b', k).textContent = pt.p.titel; $('a', k).href = pt.p.url; const mehr = $('button', k); if (mehr) mehr.onclick = () => setzeFokus(pt.kat); neben.append(k); }
    neben.querySelectorAll('.neben-liste button').forEach((bt) => { bt.onclick = () => waehle(Number(bt.dataset.i)); });
  }
  if (r.typ === 'video') {
    info.innerHTML = `<span class="mono">Etage ${r.etage} · Zimmer ${r.nr} · Platzhalter</span><h2>Hier läuft später dein UGC-Video</h2><p class="quelle" style="font-size:14px;margin:0 0 4px">Das Video spielt direkt im Haus. Jedes Produkt, das im Clip vorkommt, bekommt einen Punkt und führt zum Händler. So wirbt ein Bilder-Video auch für Sofa und Teppich.</p>`;
  } else {
    const f = r.fokus;
    info.innerHTML = `<span class="mono">${f.marke} · ${nameVon(f)}</span><h2></h2><div class="preisreihe"><a class="preis" target="_blank" rel="noopener nofollow">${f.preis} €</a>${f.alt ? `<s>${f.alt} €</s>` : ''}<span class="mono">Etage ${r.etage} · Zimmer ${r.nr} · ${r.typ === 'look' ? 'Originalfoto' : r.variante ? 'Variante ' + r.variante.nr + ' von ' + VARIANTEN.length : FAMILIE[r.familie].name}</span></div><a class="knopf-haendler" target="_blank" rel="noopener nofollow">Bei ${D.haendler} ansehen ↗</a>`;
    $('h2', info).textContent = f.titel; $('.preis', info).href = f.url; $('.knopf-haendler', info).href = f.url;
  }
  info.append(neben);
  if (r.variante && r.typ !== 'video') { const e = el('p', 'ebenen-zeile'); e.innerHTML = `<span class="mono">Raum-Variante ${r.variante.nr}</span> ${r.variante.text}. Alle Möbel stehen in jedem Raum am selben Platz.`; info.append(e); }
  const q = el('p', 'quelle'); q.innerHTML = `${r.typ === 'look' ? 'Raumfoto' : 'Bild'} und Preis: <a href="${r.typ === 'look' ? r.look.url : D.basis}" target="_blank" rel="noopener nofollow">${D.haendler}</a>, Stand ${(r.typ === 'look' && D.looksStand || D.stand).split('-').reverse().join('.')}. Test ohne Partner-Link.`; info.append(q);
  karte._fuell = () => fuelleRaum(b, true).then(maleNeben); if (r.typ === 'video') maleNeben();
  return karte;
}

/* ---------- Raumansicht (aus Haus und Galerie) ---------- */
function oeffne(r) {
  ansicht.textContent = ''; ansicht.hidden = false; ansicht.scrollTop = 0;
  const kopf = el('div', 'karte-kopf'); kopf.innerHTML = `<span class="mono">${r.vorlage || 'Video'} · Etage ${r.etage}, Zimmer ${r.nr}</span><button class="rund" type="button" aria-label="Raum schließen" style="margin:0"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button>`;
  $('button', kopf).onclick = schliesse;
  const karte = baueKarte(r); karte.prepend(kopf); ansicht.append(karte); karte._fuell();
  const i = Z.liste.indexOf(r), bl = el('div', 'blaettern karte'); bl.style.display = 'flex';
  bl.innerHTML = '<button class="knopf-2" type="button">← Raum davor</button><button class="knopf-2" type="button">Nächster Raum →</button>';
  const [zur, vor] = bl.querySelectorAll('button'); zur.onclick = () => oeffne(Z.liste[(i - 1 + Z.liste.length) % Z.liste.length]); vor.onclick = () => oeffne(Z.liste[(i + 1) % Z.liste.length]); ansicht.append(bl);
}
function schliesse() { ansicht.hidden = true; ansicht.textContent = ''; }
addEventListener('keydown', (e) => { if (e.key === 'Escape') schliesse(); });

/* ---------- C · Wischen: ein Raum pro Bildschirm, hoch/runter = Etage, links/rechts = Zimmer ---------- */
function baueWisch() {
  const w = el('div', 'wisch'), lage = el('div', 'wisch-lage'); document.body.append(w, lage); neueWache(w);
  const punkte = [];
  Z.haus.etagen.forEach((reihe, ei) => {
    const et = el('div', 'wisch-etage'), zl = el('div', 'zeile'); punkte.push([]);
    reihe.forEach((r, ri) => { const z = el('div', 'wisch-zelle'); z._fuell = () => { const k = baueKarte(r, { maxH: '46dvh' }); const kopf = el('div', 'karte-kopf'); kopf.innerHTML = `<span class="mono">Etage ${r.etage}/${Z.haus.etagen.length} · Zimmer ${r.nr}/${reihe.length} · wischen ↕ ↔</span>`; k.prepend(kopf); z.append(k); k._fuell(); }; et.append(z); wache.observe(z);
      const i = el('i', '', `width:${Math.max(6, Math.round(r.Wm * 3.4))}px`); zl.append(i); punkte[ei].push(i); });
    w.append(et); lage.append(zl);
    et.addEventListener('scroll', () => markiere(), { passive: true });
  });
  const markiere = () => { const ei = Math.round(w.scrollTop / w.clientHeight), et = w.children[ei]; if (!et) return; const ri = Math.round(et.scrollLeft / et.clientWidth); punkte.forEach((z, a) => z.forEach((p, b) => p.classList.toggle('da', a === ei && b === ri))); };
  w.addEventListener('scroll', markiere, { passive: true }); requestAnimationFrame(() => { const mitte = Math.floor(Z.haus.etagen.length / 2); w.scrollTop = mitte * w.clientHeight; markiere(); });
}

/* ---------- Prüfseite (?pruef=1): alle Freisteller je Kategorie mit Symmetrie-Wert (Maß für „frontal“) ---------- */
function pruefe() {
  const s = el('section', 'pruef'); document.body.append(s); $('#einstieg').hidden = true; const erg = (window.WC_PRUEF = []);
  for (const kat of FOKUS.filter((k) => P[k])) {
    const h = el('h2'); h.textContent = KAT[kat].name; const g = el('div', 'pruef-raster'); s.append(h, g);
    P[kat].forEach((p, i) => { const f = el('figure'), img = el('img'), c = el('figcaption'); c.textContent = i + 1; f.append(img, c); g.append(f);
      schneide(p, 260).then((b) => { img.src = b.url; const sym = b.sym == null ? null : Math.round(b.sym * 100); c.textContent = (i + 1) + (sym == null ? '' : ' · ' + sym); erg.push({ kat, i: i + 1, slug: p.slug, sym, ar: +(b.w / b.h).toFixed(2) }); }).catch(() => { c.textContent = (i + 1) + ' · Fehler'; erg.push({ kat, i: i + 1, slug: p.slug, fehler: true }); }); });
  }
}
baueEinstieg();
if (url.get('pruef')) pruefe();
const startFokus = url.get('fokus'); if (startFokus && (startFokus === 'alle' || P[startFokus])) setzeFokus(startFokus);
window.WC_APP = { Z, oeffne, setzeFokus };
})();
