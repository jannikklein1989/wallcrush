/* Wallcrush Raum-Test · Lader: Die Testdaten liegen verschlüsselt im Repo (daten.enc).
   Der Schlüssel kommt über den Link (#k=…) und bleibt danach im Browser gemerkt. */
(async () => {
  'use strict';
  const MERK = 'wc-raum-code', leer = document.getElementById('leer');
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const skript = (src) => new Promise((ok, fehler) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fehler; document.body.append(s); });
  const merke = (v) => { try { if (v === undefined) return localStorage.getItem(MERK); localStorage.setItem(MERK, v); } catch { return null; } };
  let paket = null, aktiv = null;
  async function entsperre(code) {
    if (!code) return false;
    try {
      paket = paket || bytes((await (await fetch('daten.enc', { cache: 'no-cache' })).text()).trim());
      const key = await crypto.subtle.importKey('raw', bytes(code.trim()), 'AES-GCM', false, ['decrypt']);
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: paket.subarray(0, 12) }, key, paket.subarray(12));
      window.WW_DATEN = JSON.parse(new TextDecoder().decode(klar));
      aktiv = code.trim(); merke(aktiv); return true;
    } catch { return false; }
  }
  // Beim Build frisch eingelesene Raumfotos (looks.enc). Fehlt die Datei, bleibt es bei denen aus daten.enc.
  async function mehrLooks() {
    try {
      const [a, b] = await Promise.all([fetch('schluessel.enc', { cache: 'no-cache' }), fetch('looks.enc', { cache: 'no-cache' })]);
      if (!a.ok || !b.ok) return;
      const aes = (roh) => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['decrypt']);
      const auf = async (key, paket) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: paket.subarray(0, 12) }, key, paket.subarray(12));
      const privat = await crypto.subtle.importKey('pkcs8', await auf(await aes(bytes(aktiv)), bytes((await a.text()).trim())), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
      const p = JSON.parse(await b.text());
      const klar = JSON.parse(new TextDecoder().decode(await auf(await aes(await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privat, bytes(p.k))), bytes(p.d))));
      if (!klar.looks || klar.looks.length < 8) return;
      const D = window.WW_DATEN, da = new Set(klar.looks.map((l) => l.slug));
      D.looks = klar.looks.concat((D.looks || []).filter((l) => !da.has(l.slug))); D.looksStand = klar.stand;
    } catch { /* bleibt bei den mitgelieferten Looks */ }
  }
  async function starte() { leer.hidden = true; await mehrLooks(); await skript('kern.js'); await skript('app.js'); }
  const ausLink = new URLSearchParams(location.hash.slice(1)).get('k');
  if (await entsperre(ausLink) || await entsperre(merke())) return starte();
  // Kein gültiger Code: nachfragen
  document.getElementById('einstieg').hidden = true; leer.hidden = false;
  leer.innerHTML = '<form class="code-form"><p class="mono">Wallcrush · Raum-Test</p><h1>Diese Vorschau braucht den Zugangscode</h1><p>Er steckt im Link, den du bekommen hast (alles hinter #k=). Öffne den ganzen Link noch einmal oder füg den Code hier ein.</p><input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Zugangscode" aria-label="Zugangscode"><button class="knopf-2" type="submit">Öffnen</button><p class="code-fehler" hidden>Der Code passt nicht.</p></form>';
  const form = leer.querySelector('form');
  form.onsubmit = async (e) => { e.preventDefault(); if (await entsperre(form.code.value)) { document.getElementById('einstieg').hidden = false; starte(); } else form.querySelector('.code-fehler').hidden = false; };
})();
