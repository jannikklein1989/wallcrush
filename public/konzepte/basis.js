/* Wallcrush · Konzept-Vergleich · gemeinsame Basis: Daten entschlüsseln, Produktmodell (Farbe, Stil, Passung),
   Wand zum Ziehen, Freisteller, Produkt-Blatt, Raum aus Ebenen, Bild-Export. Erster Vorschlag, ohne Build-Schritt. */
(() => {
'use strict';
const MERK = 'wc-raum-code';
/* Die Konzept-Seiten liegen in Unterordnern (kombi/, haus/ …), deshalb alle Pfade ab dem Ort dieser Datei. */
const ORT = new URL('.', document.currentScript.src).href;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const skript = (src) => new Promise((ok, fehler) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fehler; document.body.append(s); });
const merke = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Daten: verschlüsselt im Repo, Schlüssel kommt über den Link (#k=…) ---------- */
let paket = null;
async function entsperre(code) {
  if (!code) return false;
  try {
    paket = paket || bytes((await (await fetch(ORT + 'daten.enc', { cache: 'no-cache' })).text()).trim());
    const key = await crypto.subtle.importKey('raw', bytes(code.trim()), 'AES-GCM', false, ['decrypt']);
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: paket.subarray(0, 12) }, key, paket.subarray(12));
    window.WW_DATEN = JSON.parse(new TextDecoder().decode(klar)); merke(MERK, code.trim()); return true;
  } catch { return false; }
}
function frageCode() {
  return new Promise((ok) => {
    const leer = el('div', 'leer', '<form class="code-form"><p class="mono">Wallcrush · Konzept-Vergleich</p><h1>Diese Vorschau braucht den Zugangscode</h1><p>Er steckt im Link, den du bekommen hast (alles hinter #k=). Öffne den ganzen Link noch einmal oder füg den Code hier ein.</p><input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Zugangscode" aria-label="Zugangscode"><button class="knopf voll" type="submit">Öffnen</button><p class="code-fehler" hidden>Der Code passt nicht.</p></form>');
    document.body.append(leer); const form = leer.querySelector('form');
    form.onsubmit = async (e) => { e.preventDefault(); if (await entsperre(form.code.value)) { leer.remove(); ok(); } else form.querySelector('.code-fehler').hidden = false; };
  });
}
const codeAusLink = () => new URLSearchParams(location.hash.slice(1)).get('k');

/* ---------- Farbe ---------- */
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
const rgb = (c, f = 1) => 'rgb(' + c.map((v) => klemm(Math.round(v * f), 0, 255)).join(',') + ')';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lum = (c) => (c[0] * .299 + c[1] * .587 + c[2] * .114);

const STIL = { soft: 'Hell & weich', natur: 'Natur & Holz', dunkel: 'Dunkel & edel', farbe: 'Farbe & Muster', klar: 'Klar & modern' };
const STIL_NAH = { 'natur soft': .72, 'klar soft': .66, 'dunkel natur': .66, 'dunkel klar': .62, 'farbe soft': .56, 'farbe natur': .52, 'farbe klar': .52, 'dunkel farbe': .5, 'dunkel soft': .46, 'klar natur': .46 };
const STOFF = [['boucle', /bouclé|teddy|kunstfell|flausch|hochflor/], ['holz', /holz|eiche|mango|nuss|gummibaum|esche/], ['stein', /marmor|travertin|beton|stein|terrazzo/], ['samt', /samt|cord|chenille/], ['natur', /leinen|woll|jute|rattan|geflecht|washi|papier|federn/], ['metall', /metall|chrom|stahl|gold|messing/], ['glas', /glas|acryl|transparent/], ['leder', /leder/]];

/* Farbwerte kommen aus dem freigestellten Produktbild (einmal gemessen, siehe scripts/konzepte-daten.mjs). */
function modell(p, x) {
  p.c1 = hex(x.slice(0, 6)); p.c2 = hex(x.slice(6, 12)); p.anteil = +x.slice(12, 14) / 100; p.streu = +x.slice(16, 18) / 200; const hue = +x.slice(18, 20) / 99, chr = +x.slice(20, 22) / 200; p.ar = Math.max(.2, +x.slice(22, 24) / 20); p.fuell = +x.slice(24, 26) / 99;
  const h1 = hsl(p.c1), h2 = hsl(p.c2), w1 = p.anteil, w2 = (1 - p.anteil) * .7, ch = (h) => h[1] * (1 - Math.abs(2 * h[2] - 1)), k1 = ch(h1), k2 = ch(h2);
  p.L = (h1[2] * w1 + h2[2] * w2) / (w1 + w2);
  p.warm = (Math.cos((h1[0] - 40) * Math.PI / 180) * k1 * w1 + Math.cos((h2[0] - 40) * Math.PI / 180) * k2 * w2) / (w1 + w2);
  p.chroma = Math.max(chr, (k1 * w1 + k2 * w2) / (w1 + w2));
  p.hue = k1 >= k2 * .8 ? h1[0] : h2[0];
  const t = p.titel.toLowerCase(), kw = (re) => re.test(t), braun = p.hue >= 10 && p.hue <= 50 && p.L < .62, hueEff = hue * Math.min(1, p.chroma / .08);
  const muster = kw(/muster|ornament|abstrakt|streifen|iris apfel|karo|gestreift|klimt|contemporary|bright lights/) || p.farbe === 'Bunt';
  p.wild = p.chroma * (braun ? .9 : 1.6) + p.streu * .9 + hueEff * 2.2 + (muster ? .12 : 0);
  if ((p.chroma > .2 && !braun && p.L > .22) || hueEff > .12 || (muster && p.chroma > .1)) p.stil = 'farbe';
  else if (p.L < .36 || (kw(/samt|marmor|nussbaum|rauch|schwarz/) && p.L < .5)) p.stil = 'dunkel';
  else if (kw(/metall|glas|chrom|led|stahl|acryl|panthella|design|marmor/) && p.chroma < .16 && !braun) p.stil = 'klar';
  else if (braun || (kw(/holz|eiche|mango|nuss|rattan|jute|leinen|woll|travertin|steingut|washi|geflecht|geflocht|handgef|handgew|handget|keramik|papier/) && p.L < .8)) p.stil = 'natur';
  else if (p.L > .66) p.stil = 'soft';
  else p.stil = p.warm > .03 ? 'natur' : 'klar';
  p.stoff = STOFF.filter(([, re]) => re.test(t)).map(([n]) => n);
  p.euro = Number(String(p.preis).replace(/\./g, '').replace(',', '.')) || 0;
  p.farbwort = p.L < .3 ? 'dunkel' : p.L > .74 ? 'hell' : 'mittel';
}

/* Wie gut passen zwei Produkte zusammen? 0…1 aus Farbe, Stilgruppe, Material und Preislage. */
function passt(a, b) {
  if (a === b) return 1;
  const na = a.chroma < .1, nb = b.chroma < .1; let f;
  if (na && nb) f = 1 - Math.min(1, Math.abs(a.L - b.L) * .55);
  else if (na || nb) f = .8 - Math.abs(a.L - b.L) * .15;
  else { let d = Math.abs(a.hue - b.hue) % 360; if (d > 180) d = 360 - d; f = d < 35 ? 1 : d > 150 ? .72 : d < 70 ? .62 : .32; }
  if (Math.sign(a.warm - .04) === Math.sign(b.warm - .04)) f = Math.min(1, f + .06);
  const s = a.stil === b.stil ? 1 : (STIL_NAH[[a.stil, b.stil].sort().join(' ')] || .4);
  const m = a.stoff.some((x) => b.stoff.includes(x)) ? 1 : .45;
  const pr = 1 - Math.min(1, Math.abs(Math.log10((a.lage || 1) / (b.lage || 1))) / .9);
  return .42 * f + .36 * s + .12 * m + .1 * pr;
}

/* ---------- Wand zum Ziehen (ein Finger schiebt, zwei Finger zoomen, kurzer Tipp wählt, langer Druck hebt an) ---------- */
function flaeche(vp, welt, opt = {}) {
  const Z = { x: 0, y: 0, s: opt.s || 1, w: opt.w || 0, h: opt.h || 0 };
  const zeiger = new Map(); let weg = 0, t0 = 0, v = { x: 0, y: 0 }, vt = 0, traeg = 0, lang = 0, fremd = null, kneif = null, animT = 0;
  const pad = () => ({ o: opt.oben || 0, u: opt.unten || 0, r: opt.rand == null ? 40 : opt.rand });
  function setze(still) { welt.style.transform = `translate3d(${Z.x.toFixed(1)}px,${Z.y.toFixed(1)}px,0) scale(${Z.s.toFixed(4)})`; if (!still && opt.aendert) opt.aendert(Z); }
  function klemme() {
    const W = vp.clientWidth, H = vp.clientHeight, { o, u, r } = pad(), ww = Z.w * Z.s, hh = Z.h * Z.s;
    Z.x = ww + 2 * r <= W ? (W - ww) / 2 : klemm(Z.x, W - ww - r, r);
    Z.y = hh + 2 * r + o + u <= H ? o + (H - o - u - hh) / 2 : klemm(Z.y, H - u - hh - r, o + r);
  }
  function zoomAn(px, py, s) { s = klemm(s, opt.minS || Z.s, opt.maxS || Z.s); const k = s / Z.s; Z.x = px - (px - Z.x) * k; Z.y = py - (py - Z.y) * k; Z.s = s; }
  function stopp() { cancelAnimationFrame(traeg); traeg = 0; if (animT) { clearTimeout(animT); animT = 0; welt.style.transition = ''; } }
  const ort = (e) => { const r = vp.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  vp.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || (opt.ignoriere && opt.ignoriere(e.target))) return;
    stopp(); try { vp.setPointerCapture(e.pointerId); } catch { /* egal */ }
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY, ziel: e.target });
    if (zeiger.size === 1) { weg = 0; t0 = performance.now(); v = { x: 0, y: 0 }; vt = t0;
      if (opt.lang) lang = setTimeout(() => { lang = 0; if (weg < 8 && zeiger.size === 1) { fremd = opt.lang(e.target, e) || null; if (fremd) vp.classList.remove('zieht'); } }, 280);
    } else { clearTimeout(lang); lang = 0; const [a, b] = [...zeiger.values()]; kneif = { d: Math.hypot(a.x - b.x, a.y - b.y), s: Z.s }; }
  });
  vp.addEventListener('pointermove', (e) => {
    const z = zeiger.get(e.pointerId); if (!z) return;
    const dx = e.clientX - z.x, dy = e.clientY - z.y; z.x = e.clientX; z.y = e.clientY;
    if (fremd) { fremd.zieh && fremd.zieh(e); return; }
    if (zeiger.size === 1) {
      weg += Math.abs(dx) + Math.abs(dy); if (weg > 8) { clearTimeout(lang); lang = 0; vp.classList.add('zieht'); }
      Z.x += dx; Z.y += dy; const jetzt = performance.now(), dt = Math.max(1, jetzt - vt); v = { x: v.x * .6 + dx / dt * .4 * 16, y: v.y * .6 + dy / dt * .4 * 16 }; vt = jetzt; klemme(); setze();
    } else if (zeiger.size === 2 && kneif && opt.maxS) {
      weg += 20; const [a, b] = [...zeiger.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = vp.getBoundingClientRect();
      zoomAn((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, kneif.s * d / kneif.d); klemme(); setze();
    }
  });
  const ende = (e) => {
    const z = zeiger.get(e.pointerId); if (!z) return; zeiger.delete(e.pointerId); clearTimeout(lang); lang = 0;
    if (fremd) { const f = fremd; fremd = null; f.ende && f.ende(e); return; }
    if (zeiger.size) { kneif = null; return; }
    vp.classList.remove('zieht');
    if (e.type === 'pointerup' && weg < 8 && performance.now() - t0 < 600) { opt.tipp && opt.tipp(z.ziel, e, ort(e)); return; }
    if (performance.now() - vt > 90) return;
    const lauf = () => { v.x *= .94; v.y *= .94; Z.x += v.x; Z.y += v.y; klemme(); setze(); if (Math.abs(v.x) + Math.abs(v.y) > .3) traeg = requestAnimationFrame(lauf); else { traeg = 0; opt.ruht && opt.ruht(Z); } };
    if (Math.abs(v.x) + Math.abs(v.y) > 1.5) traeg = requestAnimationFrame(lauf); else opt.ruht && opt.ruht(Z);
  };
  vp.addEventListener('pointerup', ende); vp.addEventListener('pointercancel', ende);
  vp.addEventListener('wheel', (e) => {
    e.preventDefault(); stopp();
    if ((e.ctrlKey || e.metaKey) && opt.maxS) { const [px, py] = ort(e); zoomAn(px, py, Z.s * Math.exp(-e.deltaY * .01)); } else { Z.x -= e.deltaX; Z.y -= e.deltaY; }
    klemme(); setze(); opt.ruht && opt.ruht(Z);
  }, { passive: false });
  const api = {
    Z, setze, klemme,
    groesse(w, h) { Z.w = w; Z.h = h; },
    /* Weltpunkt (wx, wy) in die Mitte des sichtbaren Bereichs holen, optional mit Maßstab und sanft */
    zu(wx, wy, s, ms = 0) {
      stopp(); if (s) Z.s = klemm(s, opt.minS || s, opt.maxS || s);
      const W = vp.clientWidth, H = vp.clientHeight, { o, u } = pad(); Z.x = W / 2 - wx * Z.s; Z.y = o + (H - o - u) / 2 - wy * Z.s; klemme();
      if (ms) { welt.style.transition = `transform ${ms}ms cubic-bezier(.2,.8,.2,1)`; animT = setTimeout(() => { welt.style.transition = ''; animT = 0; opt.ruht && opt.ruht(Z); }, ms + 30); }
      setze(); if (!ms) opt.ruht && opt.ruht(Z);
    },
    mitte() { const W = vp.clientWidth, H = vp.clientHeight, { o, u } = pad(); return [(W / 2 - Z.x) / Z.s, (o + (H - o - u) / 2 - Z.y) / Z.s]; },
    welt(px, py) { return [(px - Z.x) / Z.s, (py - Z.y) / Z.s]; },
  };
  addEventListener('resize', () => { klemme(); setze(); });
  return api;
}

/* ---------- Kacheln dicht packen: der Reihe nach möglichst nah an die Mitte ---------- */
function packeUm(teile, G, H, fx = 1, fy = 1) {
  const belegt = new Uint8Array(G * H), mx = G / 2, my = H / 2;
  const frei = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (belegt[j * G + i]) return false; return true; };
  for (const t of teile) {
    let best = null, bd = 1e9;
    for (let y = 0; y <= H - t.h; y++) for (let x = 0; x <= G - t.w; x++) {
      const d = Math.hypot((x + t.w / 2 - mx) * fx, (y + t.h / 2 - my) * fy); if (d >= bd) continue;
      if (frei(x, y, t.w, t.h)) { bd = d; best = [x, y]; }
    }
    if (!best) { t.x = -99; t.y = -99; continue; }
    t.x = best[0]; t.y = best[1]; for (let j = t.y; j < t.y + t.h; j++) belegt.fill(1, j * G + t.x, j * G + t.x + t.w);
  }
  return teile;
}
/* Streifen packen: von oben nach unten in einer festen Breite (für den Farb-Kompass) */
function packeStreifen(teile, B) {
  const belegt = []; const zeile = (y) => belegt[y] || (belegt[y] = new Uint8Array(B)); let hoch = 0;
  for (const t of teile) {
    let y = 0; for (;;) { let x = -1; for (let i = 0; i <= B - t.w && x < 0; i++) { let ok = true; for (let j = y; j < y + t.h && ok; j++) for (let k = i; k < i + t.w; k++) if (zeile(j)[k]) { ok = false; break; } if (ok) x = i; } if (x >= 0) { t.x = x; t.y = y; break; } y++; }
    for (let j = t.y; j < t.y + t.h; j++) zeile(j).fill(1, t.x, t.x + t.w); hoch = Math.max(hoch, t.y + t.h);
  }
  return hoch;
}

/* ---------- Bereit machen ---------- */
async function start() {
  if (!(await entsperre(codeAusLink()) || await entsperre(merke(MERK)))) await frageCode();
  window.WC_PFAD = new URL('../raum-test/', ORT).href;
  await skript(window.WC_PFAD + 'kern.js');
  const WC = window.WC, D = WC.D, ALLE = WC.ALLE;
  ALLE.forEach((p, i) => { p.nr = i; p.name = WC.KAT[p.kat].eins; modell(p, D.farben[i]); });
  for (const kat of Object.keys(WC.P)) { const s = WC.P[kat].map((p) => p.euro).sort((a, b) => a - b), med = s[s.length >> 1] || 1; WC.P[kat].forEach((p) => { p.lage = p.euro / med; }); }
  const N = ALLE.length, M = new Float32Array(N * N); for (let i = 0; i < N; i++) for (let j = i; j < N; j++) M[i * N + j] = M[j * N + i] = passt(ALLE[i], ALLE[j]);
  const nah = (a, b) => M[a.nr * N + b.nr];
  const euro = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const stand = D.stand.split('-').reverse().join('.');

  /* Freisteller: erst laden, wenn die Kachel in die Nähe kommt */
  const wache = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { wache.unobserve(e.target); ladeBild(e.target); } }, { rootMargin: '250px' });
  function ladeBild(img) {
    return WC.schneide(img._p, img._W).then((b) => { img._b = b; img.src = b.url; img.classList.add('da'); img._fertig && img._fertig(b); })
      .catch(() => { const h = img.parentElement; if (!h) return; img.remove(); const e = el('div', 'frei da ohne-bild', esc(img._p.name)); e.style.background = rgb(img._p.c1); h.append(e); });
  }
  function frei(p, W = 260, sofort) { const img = el('img', 'frei'); img.alt = p.titel; img.draggable = false; img._p = p; img._W = W; if (sofort) ladeBild(img); else wache.observe(img); return img; }

  /* Toast und Hinweis */
  let toastEl = null, toastT = 0;
  function toast(text) { if (toastEl) toastEl.remove(); toastEl = el('div', 'toast', esc(text)); document.body.append(toastEl); clearTimeout(toastT); toastT = setTimeout(() => { toastEl && toastEl.remove(); toastEl = null; }, 2600); }
  function hinweis(text, oben = 64) { const h = el('div', 'hinweis', text); h.style.top = `calc(var(--oben) + ${oben}px)`; document.body.append(h); const weg = () => { h.classList.add('weg'); setTimeout(() => h.remove(), 500); }; return { el: h, weg }; }

  /* Blatt von unten */
  let offen = null;
  function blatt(inhalt, opt = {}) {
    schliesse();
    const hg = el('div', 'blatt-hg'), b = el('section', 'blatt' + (opt.voll ? ' voll' : '')); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true');
    const zu = el('button', 'blatt-zu', '×'); zu.type = 'button'; zu.setAttribute('aria-label', 'Schließen');
    if (!opt.voll) b.append(el('div', 'blatt-griff')); b.append(zu, inhalt);
    zu.onclick = hg.onclick = () => schliesse(); document.body.append(hg, b); offen = { hg, b, zu: opt.zu }; return b;
  }
  function schliesse() { if (!offen) return; const o = offen; offen = null; o.hg.remove(); o.b.remove(); o.zu && o.zu(); }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') schliesse(); });

  const preisHtml = (p) => `<span class="preis">${esc(p.preis)} €</span>${p.alt ? `<s>${esc(p.alt)} €</s>` : ''}`;
  const haendlerLink = (p, cls = 'knopf') => `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener nofollow">Bei ${esc(D.haendler)} ansehen ↗</a>`;
  const quelle = () => `<p class="quelle">Test ohne Partner-Link. Bild und Preis: ${esc(D.haendler)}, Stand ${stand}. Bilder gehören ${esc(D.haendler)} und werden nur verlinkt.</p>`;
  /* Produkt-Blatt. aktionen: [{ text, cls, fn }] stehen über dem Händler-Link */
  function zeigeProdukt(p, aktionen = [], extra = '') {
    const w = el('div'); w.innerHTML = `<div class="p-bild"></div><p class="mono">${esc(p.name)} · ${esc(p.marke)}</p><h2>${esc(p.titel)}</h2><div class="preisreihe">${preisHtml(p)}</div>
      <div class="merkmale"><span class="merkmal"><i class="tupfer" style="background:${rgb(p.c1)}"></i><i class="tupfer" style="background:${rgb(p.c2)};margin-left:-10px"></i>${esc(p.farbe)}</span><span class="merkmal">${STIL[p.stil]}</span></div>${extra}
      <div class="knopfreihe a"></div><div class="knopfreihe">${haendlerLink(p)}</div>${quelle()}`;
    w.querySelector('.p-bild').append(frei(p, 400, true));
    const reihe = w.querySelector('.knopfreihe.a'); if (!aktionen.length) reihe.remove();
    for (const a of aktionen) { const k = el('button', 'knopf ' + (a.cls || ''), a.text); k.type = 'button'; k.onclick = () => a.fn(k); reihe.append(k); }
    return blatt(w);
  }

  /* ---------- Raum aus Ebenen (fester Raum, feste Plätze) für beliebige Produkte ---------- */
  const { E, EBENEN, U, VARIANTEN_FOTO } = WC;
  const ZUSATZ = [ // Plätze, die der Raum-Test nicht hatte: Vase auf dem Couchtisch, Pendelleuchte von der Decke
    { kat: 'pendelleuchten', art: 'decke', x: 3.85, z: 1.25 },
    { kat: 'vasen', art: 'auf', auf: 'couchtische', rel: .12, nachH: true },
  ];
  const PLATZ_KATS = [...EBENEN.map((e) => e.kat), ...ZUSATZ.map((e) => e.kat)];
  function waehleVariante(ps, schon = new Set()) {
    const anker = ps.find((p) => p.kat === 'sofas') || ps[0], fams = anker ? (WC.FAM_FUER[anker.ton] || ['natur']) : ['natur'];
    const wert = (v) => { const c = WC.WAND[v.wand]; let s = fams.includes(v.familie) ? 2 : 0; if (anker) s += Math.min(1.2, Math.abs(lum(c) - lum(anker.c1)) / 70); if (schon.has(v.nr)) s -= 3; if (v.muster === 'punkte' || v.muster === 'streifen') s -= .4; return s + ((v.nr * 37 + (anker ? anker.nr : 0) * 11) % 10) / 25; };
    return VARIANTEN_FOTO.slice().sort((a, b) => wert(b) - wert(a))[0];
  }
  function raumAus(proKat, variante, aufl = 400) {
    const r = { Wm: E.B / U, Dm: E.D, id: 'r' + Math.random().toString(36).slice(2, 8), teile: [], licht: 'tag', typ: 'ebene', variante, familie: variante.familie, wand: variante.wand, boden: variante.boden, aufl };
    for (const e of EBENEN) { const p = proKat[e.kat]; if (!p) continue; const t = Object.assign({ p, rolle: 'neben' }, e, e.mass ? e.mass(WC.mass(p)) : (e.art === 'wand' ? WC.mass(p) : {})); delete t.mass; delete t.platz; r.teile.push(t); }
    for (const e of ZUSATZ) { const p = proKat[e.kat]; if (!p) continue; const m = WC.mass(p), t = Object.assign({ p, rolle: 'neben' }, e, m);
      if (e.art === 'auf') { t.auf = r.teile.find((q) => q.kat === e.auf); if (!t.auf) continue; t.h = Math.min(.42, m.h || .28); } r.teile.push(t); }
    return r;
  }
  /* Raum in einen Halter zeichnen (breite in CSS-Pixeln). Gibt die Bühne zurück, fertig() meldet die gefüllten Plätze. */
  function zeigeRaum(halter, r, breite) {
    const s = breite / E.B, b = WC.zeichneEbene(r); b.style.transform = `scale(${s})`; b.style.setProperty('--punkt', Math.round(30 / s) + 'px');
    halter.style.width = breite + 'px'; halter.style.height = Math.round(800 * s) + 'px';
    const alt = halter.querySelector('.buehne'); halter.append(b);
    b._bereit = WC.fuelleRaum(b, true).then(() => { if (alt) alt.remove(); return b; }).catch(() => b);
    return b;
  }

  /* ---------- Bild-Export (Collage als PNG): Freisteller liegen als blob im Browser, nichts wird hochgeladen ---------- */
  async function maleBild({ w = 1080, h = 1350, hg = '#f4f1ec', teile = [], male }) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = hg; x.fillRect(0, 0, w, h);
    try { await document.fonts.ready; } catch { /* egal */ }
    const bilder = await Promise.all(teile.map((t) => WC.schneide(t.p, 400).then(async (b) => { const im = new Image(); im.src = b.url; await im.decode(); return im; }).catch(() => null)));
    if (male) male(x, 'unten');
    teile.forEach((t, i) => { const im = bilder[i]; x.save(); x.translate(t.x + t.w / 2, t.y + t.h / 2); if (t.rot) x.rotate(t.rot * Math.PI / 180);
      if (im) { const k = Math.min(t.w / im.width, t.h / im.height), bw = im.width * k, bh = im.height * k; x.shadowColor = 'rgba(40,28,16,.28)'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.drawImage(im, -bw / 2, -bh / 2, bw, bh); }
      else { x.fillStyle = rgb(t.p.c1); x.fillRect(-t.w / 2, -t.h / 2, t.w, t.h); } x.restore(); });
    if (male) male(x, 'oben');
    return c;
  }
  async function teileBild(canvas, name, text) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png')); if (!blob) return toast('Das Bild konnte nicht erzeugt werden.');
    const datei = new File([blob], name, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei], title: 'Wallcrush', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); toast('Bild gespeichert.');
  }
  const palette = (ps, n = 5) => { const alle = []; for (const p of ps) { alle.push({ c: p.c1, g: p.anteil }); alle.push({ c: p.c2, g: (1 - p.anteil) * .7 }); }
    const aus = []; for (const f of alle.sort((a, b) => b.g - a.g)) { if (aus.every((q) => Math.hypot(q[0] - f.c[0], q[1] - f.c[1], q[2] - f.c[2]) > 34)) aus.push(f.c); if (aus.length >= n) break; } return aus.sort((a, b) => lum(a) - lum(b)); };

  return { WC, D, ALLE, P: WC.P, KAT: WC.KAT, STIL, nah, euro, stand, el, $, esc, rgb, mix, lum, hsl, klemm, merke, flaeche, packeUm, packeStreifen, frei, toast, hinweis, blatt, schliesse, zeigeProdukt, preisHtml, haendlerLink, quelle,
    raumAus, zeigeRaum, waehleVariante, PLATZ_KATS, maleBild, teileBild, palette, zufall: WC.zufall, misch: WC.misch };
}
window.KONZEPT = start();
window.KONZEPT.catch((e) => { console.error(e); document.body.append(el('div', 'leer', '<p>Die Vorschau konnte nicht starten. Bitte lade die Seite neu.</p>')); });
})();
