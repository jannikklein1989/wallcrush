'use client';
/**
 * Was die Welt „Im Wohnzimmer“ über den Motor hinaus mitbringt (Schritt 2, erster Vorschlag):
 *  - Tor: packt die verschlüsselten Testdaten mit dem Code aus dem Vorschau-Link aus (#k=…)
 *  - Detail: Einzelansicht eines Möbels mit dem ganzen Originalfoto, Preis, Händler-Link (ohne Partner-Link) und Merken
 *  - Raum: Raumfoto des Händlers (ganz, unbeschnitten) mit Punkten auf den Teilen und der Liste „Im Bild“
 * Kein gebauter Raum, keine Freisteller. Die Wand zeigt Ausschnitte der Fotos (lib/welten/wohnen.ts, ZUSCHNITT).
 */
import Link from 'next/link';
import { forwardRef, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { ausschnitt } from '@/lib/motor/bild';
import { sortiereNachPassung } from '@/lib/motor/passung';
import type { Raum as RaumFoto, Teil } from '@/lib/motor/typen';
import { WOHNEN, WOHN_QUELLE, WOHN_STIL, fuelleWohnen } from '@/lib/welten/wohnen';
import { Extern, Herz, Sortieren, Zurueck } from '../Icons';
import { useMerkliste, zeigeToast } from '../speicher';
import WeltMenue from '../WeltMenue';
import type { DetailProps, Erweiterung } from './typen';

// ---------- Tor: Daten auspacken ----------

const CODE_MERKER = 'lc-wohnen-code';
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
let datei: Promise<Uint8Array<ArrayBuffer>> | null = null;

/** Packt die Teile mit dem Code aus. true = hat geklappt, die Welt ist gefüllt. */
async function entsperre(code: string | null | undefined): Promise<boolean> {
  if (!code?.trim()) return false;
  try {
    datei ??= fetch('/daten/wohnen.enc', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('Datei fehlt'))))
      .then((t) => bytes(t.trim()));
    const roh = await datei;
    const key = await crypto.subtle.importKey('raw', bytes(code.trim()), 'AES-GCM', false, ['decrypt']);
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: roh.subarray(0, 12) }, key, roh.subarray(12));
    fuelleWohnen(JSON.parse(new TextDecoder().decode(klar)));
    try { localStorage.setItem(CODE_MERKER, code.trim()); } catch {}
    return true;
  } catch {
    datei = null; // Laden fehlgeschlagen oder falscher Code: beim nächsten Versuch frisch holen
    return false;
  }
}

function Tor({ children }: { children: ReactNode }) {
  const [zustand, setZustand] = useState<'laedt' | 'code' | 'da'>(WOHNEN.teile.length ? 'da' : 'laedt');
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    if (WOHNEN.teile.length) return;
    let weg = false;
    (async () => {
      const ausLink = new URLSearchParams(location.hash.slice(1)).get('k');
      let gemerkt: string | null = null;
      try { gemerkt = localStorage.getItem(CODE_MERKER); } catch {}
      const ok = (await entsperre(ausLink)) || (await entsperre(gemerkt));
      if (!weg) setZustand(ok ? 'da' : 'code');
    })();
    return () => { weg = true; };
  }, []);

  if (zustand === 'da') return <>{children}</>;

  const absenden = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') ?? '');
    if (await entsperre(code)) setZustand('da');
    else setFehler(true);
  };

  return (
    <div className="welt-tor">
      <WeltMenue welt="wohnen" />
      {zustand === 'laedt' ? (
        <p className="tor-laedt" role="status">Die Wand wird aufgehängt …</p>
      ) : (
        <form className="bald-tafel tor-form" onSubmit={absenden}>
          <p className="tafel-etikett">Vorschau · {WOHNEN.claim}</p>
          <h1>{WOHNEN.name}</h1>
          <p>Diese Vorschau braucht den Zugangscode. Er steckt im Link, den du bekommen hast (alles hinter #k=). Öffne den ganzen Link noch einmal oder füg den Code hier ein.</p>
          <input name="code" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Zugangscode" aria-label="Zugangscode" aria-invalid={fehler || undefined} />
          <button className="haendler" type="submit">Öffnen</button>
          {fehler ? <p className="tor-fehler" role="alert">Der Code passt nicht.</p> : null}
        </form>
      )}
    </div>
  );
}

// ---------- Einzelansicht ----------

const MEHRZAHL: Record<string, string> = {
  Sofa: 'Sofas', Sessel: 'Sessel', Couchtisch: 'Couchtische', Beistelltisch: 'Beistelltische', Sideboard: 'Sideboards',
  Stehleuchte: 'Stehleuchten', Pendelleuchte: 'Pendelleuchten', Tischleuchte: 'Tischleuchten', Vase: 'Vasen', Teppich: 'Teppiche',
  Lowboard: 'Lowboards', Kommode: 'Kommoden', Konsole: 'Konsolen', Schrank: 'Schränke', Regal: 'Regale',
};
// Alle Produktfotos des Händlers sind 3:4 hochkant. Die Karten auf der Wand können einen Ausschnitt zeigen, die Einzelansicht zeigt das ganze Foto.
const FOTO = { w: 3, h: 4 };
const rgb = (c: [number, number, number]) => `rgb(${c.join(',')})`;
const standDeutsch = (iso: string) => iso.split('-').reverse().join('.');

const Detail = forwardRef<HTMLImageElement, DetailProps>(function WohnDetail({ teil: t, onZurueck, onWechsel, onAnker, istAnker, bildVersteckt, blass }, bildRef) {
  const { istGemerkt, umschalten } = useMerkliste('wohnen');
  const gemerkt = istGemerkt(t.id);
  // Alternativen: dieselbe Art, ähnlich in Farbe und Stil (was dazu PASST, zeigt die Wand)
  const aehnlich = useMemo(
    () => sortiereNachPassung(t, WOHNEN.teile.filter((x) => x.art === t.art), WOHNEN.stilNaehe).slice(0, 6).map((x) => x.teil),
    [t],
  );
  const haendler = WOHN_QUELLE.haendler;

  return (
    <div className="detail">
      <header className="detail-kopf">
        <button className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" onClick={onZurueck} data-autofokus>
          <Zurueck />
        </button>
      </header>

      <div className={`detail-raster wechsel${blass ? ' blass' : ''}`}>
        <div className="detail-bild-wrap">
          {/* Originalfoto des Händlers, unverändert. Bis das große Bild da ist, steht das kleine von der Wand dahinter. */}
          <img
            ref={bildRef}
            key={t.id}
            className={`detail-bild wohn-bild${bildVersteckt ? ' versteckt' : ''}`}
            src={t.gross}
            alt={t.alt}
            width={FOTO.w}
            height={FOTO.h}
            style={{ ['--r' as string]: `${FOTO.w} / ${FOTO.h}`, backgroundImage: `url("${t.klein}")` }}
          />
        </div>

        <div className="detail-text">
          <p className="meta etikett wohn-art">{t.art}{t.marke ? ` · ${t.marke}` : ''}</p>
          <h1 className="detail-titel wohn-titel">{t.titel}</h1>
          {t.preis ? (
            <div className="preis">
              <p className="preis-wert">{t.preis} €{t.preisAlt ? <s className="preis-alt">{t.preisAlt} €</s> : null}</p>
              <p className="preis-hinweis">Preis beim Händler kann abweichen · Stand: {standDeutsch(WOHN_QUELLE.stand)}</p>
            </div>
          ) : null}
          {t.profil ? (
            <ul className="merkmale" aria-label="Farbe und Stil">
              <li><i className="tupfer" style={{ background: rgb(t.profil.c1) }} /><i className="tupfer zweit" style={{ background: rgb(t.profil.c2) }} />{t.farbwort}</li>
              <li>{WOHN_STIL[t.profil.stil] ?? t.profil.stil}</li>
            </ul>
          ) : null}

          <div className="aktionen">
            <a className="haendler" href={t.url} target="_blank" rel="noopener nofollow">
              Bei {haendler} ansehen <Extern size={18} />
            </a>
            <button className="icon-knopf" aria-label="Merken" aria-pressed={gemerkt} onClick={() => zeigeToast(umschalten(t.id) ? 'Gemerkt' : 'Aus der Merkliste entfernt')}>
              <Herz voll={gemerkt} />
            </button>
          </div>
          <p className="anzeige">Vorschau ohne Partner-Link · Bild und Preis: {haendler}</p>

          {onAnker && !istAnker ? (
            <>
              <button className="knopf-sekundaer knopf-anker" onClick={() => onAnker(t)}><Sortieren size={20} /> Zeig, was dazu passt</button>
              <p className="meta">Die Wand ordnet sich um dieses Teil: Der passende Teppich, Tisch und die passende Leuchte rücken nah heran.</p>
            </>
          ) : null}

          {aehnlich.length > 0 ? (
            <section className="aehnlich" aria-labelledby="aehnlich-titel">
              <h2 id="aehnlich-titel">Ähnliche {MEHRZAHL[t.art] ?? 'Teile'}</h2>
              <p className="meta">Gleiche Art, ähnlich in Farbe und Stil</p>
              <div className="aehnlich-raster">
                {aehnlich.map((a) => (
                  <a key={a.id} href={WOHNEN.teilPfad(a)} aria-label={`${a.titel}${a.preis ? `, ${a.preis} Euro` : ''}`} onClick={(e) => { if (onWechsel) { e.preventDefault(); onWechsel(a); } }}>
                    <img src={a.klein} alt="" width={a.w} height={a.h} loading="lazy" style={ausschnitt(a, true)} />
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          <footer className="detail-fuss">
            <Link href="/impressum/">Impressum</Link>
            <Link href="/datenschutz/">Datenschutz</Link>
          </footer>
        </div>
      </div>
    </div>
  );
});

// ---------- Raum-Ansicht ----------

function RaumAnsicht({ raum: r, onZurueck, onTeil }: { raum: RaumFoto; onZurueck: () => void; onTeil: (t: Teil) => void }) {
  const imBild = useMemo(
    () => r.teile.map((p) => ({ ...p, teil: WOHNEN.teile.find((t) => t.id === p.id) })).filter((p): p is typeof p & { teil: Teil } => !!p.teil),
    [r],
  );
  const haendler = WOHN_QUELLE.haendler;

  return (
    <div className="detail raum-ansicht">
      <header className="detail-kopf">
        <button className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" onClick={onZurueck} autoFocus>
          <Zurueck />
        </button>
      </header>

      <div className="detail-raster">
        <div className="detail-bild-wrap">
          {/* Ganzes Raumfoto des Händlers, unbeschnitten. Die Punkte liegen auf den Teilen, die es einzeln gibt. */}
          <div className="raum-ganz" style={{ aspectRatio: `${r.w} / ${r.h}`, backgroundImage: `url("${r.bild}")` }}>
            <img src={r.gross} alt={`Wohnzimmer: ${r.titel}`} width={r.w} height={r.h} />
            {imBild.map((p, i) => (
              <button key={p.id} type="button" className="raum-punkt" style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-label={`${p.teil.art}: ${p.teil.titel} ansehen`} onClick={() => onTeil(p.teil)}>
                <span aria-hidden="true">{i + 1}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="detail-text">
          <p className="meta etikett wohn-art">Raum · {imBild.length} Teile im Bild</p>
          <h1 className="detail-titel wohn-titel">{r.titel}</h1>
          <p className="meta">Tipp auf einen Punkt oder ein Teil. In der Einzelansicht bringt „Zeig, was dazu passt“ die Wand dazu, sich um dieses Teil zu ordnen.</p>

          <ol className="raum-liste">
            {imBild.map((p, i) => (
              <li key={p.id}>
                <a href={WOHNEN.teilPfad(p.teil)} onClick={(e) => { e.preventDefault(); onTeil(p.teil); }}>
                  <span className="raum-nr" aria-hidden="true">{i + 1}</span>
                  <img src={p.teil.klein} alt="" width={p.teil.w} height={p.teil.h} loading="lazy" style={ausschnitt(p.teil, true)} />
                  <span className="raum-zeile">
                    <span className="raum-art">{p.teil.art}</span>
                    <b>{p.teil.titel}</b>
                    {p.teil.preis ? <span>{p.teil.preis} €</span> : null}
                  </span>
                </a>
              </li>
            ))}
          </ol>
          <p className="anzeige">Vorschau ohne Partner-Link · Foto und Preise: {haendler}</p>

          <footer className="detail-fuss">
            <Link href="/impressum/">Impressum</Link>
            <Link href="/datenschutz/">Datenschutz</Link>
          </footer>
        </div>
      </div>
    </div>
  );
}

export const WOHNEN_ERWEITERUNG: Erweiterung = { Detail, Raum: RaumAnsicht, Tor };

/**
 * Für die Startseite (Pop-up der Wohnen-Zone): packt die Teile still aus, wenn der Browser den Code schon kennt.
 * Ohne Code bleibt die Welt leer und die Startseite zeigt Skizzen statt Fotos.
 */
export async function wohnenStill(): Promise<Teil[]> {
  if (!WOHNEN.teile.length) {
    let gemerkt: string | null = null;
    try { gemerkt = localStorage.getItem(CODE_MERKER); } catch {}
    await entsperre(gemerkt);
  }
  return WOHNEN.teile;
}
