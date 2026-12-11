'use client';
/**
 * Shop-Block Magnetaufhängung (erster Vorschlag): klar abgesetzt vom Affiliate-Teil (pink getönte Box).
 * Werte in lib/shop.ts. Bestellen ist ein Platzhalter, bis das Checkout-System steht.
 */
import { useEffect, useState } from 'react';
import { MAGNET } from '@/lib/shop';
import { formatPreis } from '@/lib/angebote';
import { zeigeToast } from './speicher';

function Illustration() {
  // Platzhalterbild: Wand, Rahmen von hinten, Magnetpaare
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label="Platzhalterbild: Magnet an der Wand, Gegenstück am Rahmen">
      <rect width="320" height="200" fill="#efe7df" />
      <rect x="0" y="0" width="150" height="200" fill="#e6ddd3" />
      <g transform="translate(40 40)">
        <rect width="70" height="120" rx="3" fill="#d9cfc4" stroke="#b9ab9c" strokeWidth="2" />
        <circle cx="35" cy="22" r="10" fill="#2b2a28" /><circle cx="35" cy="22" r="4" fill="#6f6a63" />
        <circle cx="35" cy="98" r="10" fill="#2b2a28" /><circle cx="35" cy="98" r="4" fill="#6f6a63" />
      </g>
      <g transform="translate(190 40)">
        <rect width="92" height="120" rx="3" fill="#1d1c1b" />
        <rect x="8" y="8" width="76" height="104" fill="#e8a3b5" />
        <circle cx="46" cy="52" r="20" fill="#c81d3a" />
      </g>
      <path d="M128 100h44" stroke="#d9126f" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 7" />
      <path d="M166 92l8 8-8 8" fill="none" stroke="#d9126f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <text x="16" y="188" fontFamily="monospace" fontSize="10" fill="#8a7f74">PLATZHALTERBILD</text>
    </svg>
  );
}

export default function MagnetShop({ anzahl = 1 }: { anzahl?: number }) {
  const [menge, setMenge] = useState(anzahl);
  useEffect(() => setMenge(anzahl), [anzahl]);
  const b = MAGNET.bewertung;

  const bestellen = () => {
    if (MAGNET.bestellUrl) { location.href = `${MAGNET.bestellUrl}${MAGNET.bestellUrl.includes('?') ? '&' : '?'}quantity=${menge}`; return; }
    zeigeToast('Demo: Bestellen kommt, sobald der Checkout steht.', 3000);
  };

  return (
    <section className="shop" aria-labelledby="shop-titel">
      <p className="shop-marke">Aus dem Livingcrush-Shop{MAGNET.platzhalter ? ' · Erster Vorschlag' : ''}</p>
      <h2 id="shop-titel" className="shop-claim">{MAGNET.claim}</h2>
      <p className="shop-name">{MAGNET.name}</p>
      <div className="shop-bild"><Illustration /></div>

      <ul className="shop-vorteile">
        {MAGNET.vorteile.map((v) => (
          <li key={v}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{v}</li>
        ))}
      </ul>

      <ol className="shop-schritte" aria-label="So geht's">
        {MAGNET.schritte.map((s, i) => <li key={s}><span>{i + 1}</span>{s}</li>)}
      </ol>

      <div className="shop-video" aria-label="Erklärvideo">
        {MAGNET.video ? (
          <video src={MAGNET.video} controls playsInline muted preload="metadata" />
        ) : (
          <div className="shop-video-platz">
            <span className="shop-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg></span>
            <span>Erklärvideo, ca. 15 Sekunden · folgt</span>
          </div>
        )}
      </div>

      <figure className="shop-beweis">
        <div className="shop-sterne" aria-label={`${b.sterne} von 5 Sternen, ${b.anzahl} Bewertungen`}>
          <span aria-hidden="true">★★★★★</span> {b.sterne.toLocaleString('de-DE')} · {b.anzahl} Bewertungen <em>Demo</em>
        </div>
        <blockquote>„{b.zitat}“</blockquote>
        <figcaption>{b.von} · Demo-Bewertung</figcaption>
      </figure>

      <div className="shop-kauf">
        <div>
          <p className="shop-preis">{formatPreis(menge * MAGNET.preis)}</p>
          <p className="shop-inhalt">{MAGNET.inhalt}{MAGNET.platzhalter ? ' · Platzhalter-Preis' : ''}</p>
        </div>
        <div className="shop-menge" aria-label="Anzahl Sets">
          <button onClick={() => setMenge((n) => Math.max(1, n - 1))} aria-label="Ein Set weniger">−</button>
          <span aria-live="polite">{menge}</span>
          <button onClick={() => setMenge((n) => Math.min(20, n + 1))} aria-label="Ein Set mehr">+</button>
        </div>
      </div>
      {anzahl > 1 && <p className="shop-inhalt">Für dein Wandset mit {anzahl} Bildern brauchst du {anzahl} Sets.</p>}
      <button className="shop-bestellen" onClick={bestellen}>Bestellen</button>
      <p className="shop-inhalt shop-fuss">Eigenes Produkt von Livingcrush, keine Anzeige.</p>
    </section>
  );
}
