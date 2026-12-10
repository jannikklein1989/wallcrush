'use client';
/**
 * Eigene AR-Ansicht für Android (WebXR + DOM-Overlay). ERSTER VORSCHLAG, Stand 10.12.2026.
 *
 * Ablauf (bewusst nur drei Schritte):
 *   1. Wand suchen: Kamera auf die Wand, Handy langsam bewegen.
 *   2. Zielen: Zielkreis + Umriss in echter Größe folgen dem Blick. „Hier aufhängen“ oder einmal tippen.
 *   3. Hängt: Das Bild bleibt verankert. Anfassen und ziehen verschiebt es auf der Wand,
 *      ⟲ nimmt es wieder ans Ziel. Größe, Rahmen und Motiv wechseln live.
 * Rückweg für glatte Wände: Wand über zwei Punkte an der Bodenkante einmessen.
 *
 * Technik: lib/ar-sitzung.ts (WebXR, Anker, Eingabe) und lib/ar-wand.ts (Geometrie, in Node getestet).
 * iPhone: Safari kennt kein WebXR, dort bleibt Quick Look (ohne eigene Buttons).
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { baueGruppe, RAHMEN, tafelnEinzel, tafelnSet, type RahmenId, type Tafel } from '@/lib/ar-modell';
import type { ArSitzung, ArStatus } from '@/lib/ar-sitzung';
import type { Anordnung } from '@/lib/wandset';
import type { Motiv } from '@/lib/typen';
import { NeuPlatzieren, Schliessen, ZielKreuz, Zurueck } from './Icons';

export type WandArWahl = { auswahl: number; kante: number; setBreite: number; rahmen: RahmenId };
/** true: läuft. false: WebXR geht hier nicht. 'verboten': Kamerazugriff wurde abgelehnt. */
export type WandArStart = boolean | 'verboten';
export type WandArHandle = { start: (wahl: WandArWahl) => Promise<WandArStart> };
type Props = {
  einzelbilder: Motiv[];
  wandset?: Anordnung;
  modus: 'set' | 'einzeln';
  kanten: number[];
  setBreiten: number[];
  bild: (m: Motiv) => string;
  onLog?: (z: string) => void;
  onEnde?: (wahl: WandArWahl) => void;
};

/** Nach so vielen Millisekunden ohne erkannte Wand erscheint die Hilfe. */
const debugAn = () => typeof location !== 'undefined' && location.search.includes('debug=ar');

const WandAr = forwardRef<WandArHandle, Props>(function WandAr({ einzelbilder, wandset, modus, kanten, setBreiten, bild, onLog, onEnde }, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sitzung = useRef<ArSitzung | null>(null);
  const sessionRef = useRef<XRSession | null>(null);
  const [an, setAn] = useState(false);
  const [status, setStatus] = useState<ArStatus>({ phase: 'suchen', tracking: true, greift: false, bodenPunkte: 0, bodenZiel: false, wandBekannt: false, bodenBekannt: false, geschaetzt: false });
  const [wahl, setWahl] = useState<WandArWahl>({ auswahl: 0, kante: 60, setBreite: 150, rahmen: 'ohne' });
  const wahlRef = useRef(wahl);
  wahlRef.current = wahl;
  const [hinweis, setHinweis] = useState<string | null>(null);
  const hinweisTimer = useRef(0);
  const [laedt, setLaedt] = useState(false);
  const [hilfe, setHilfe] = useState(false);
  const [tipp, setTipp] = useState(false);
  const hudRef = useRef<HTMLPreElement>(null);
  const log = useRef(onLog);
  log.current = onLog;
  const ende = useRef(onEnde);
  ende.current = onEnde;

  const zeigeHinweis = useCallback((t: string, ms = 2200) => {
    setHinweis(t);
    window.clearTimeout(hinweisTimer.current);
    hinweisTimer.current = window.setTimeout(() => setHinweis(null), ms);
  }, []);

  // Technik vorladen, damit zwischen Tipp und Kamerabild keine Wartezeit liegt
  useEffect(() => { import('@/lib/ar-sitzung'); }, []);

  const istSet = modus === 'set' && !!wandset;
  const tafelnFuer = useCallback((w: WandArWahl): Tafel[] => {
    if (modus === 'set' && wandset) return tafelnSet(wandset, w.setBreite, bild as never);
    const m = einzelbilder[w.auswahl] ?? einzelbilder[0];
    return tafelnEinzel(m, bild(m), w.kante);
  }, [modus, wandset, einzelbilder, bild]);

  const ladeModell = useCallback(async (w: WandArWahl) => {
    const s = sitzung.current;
    if (!s) return;
    setLaedt(true);
    try { await s.setzeModell(() => baueGruppe(tafelnFuer(w), w.rahmen)); } finally { setLaedt(false); }
  }, [tafelnFuer]);

  const start = useCallback(async (w0: WandArWahl): Promise<WandArStart> => {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    const wurzel = overlayRef.current;
    if (!xr || !wurzel || sitzung.current) return false;
    let session: XRSession;
    try {
      // Als Erstes, solange der Tipp noch als Nutzeraktion zählt
      session = await xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test', 'dom-overlay'],
        optionalFeatures: ['anchors', 'light-estimation'],
        domOverlay: { root: wurzel },
      } as XRSessionInit);
    } catch (err) {
      log.current?.(`AR: requestSession fehlgeschlagen: ${err}`);
      return (err as DOMException)?.name === 'NotAllowedError' ? 'verboten' : false;
    }
    sessionRef.current = session;
    session.addEventListener('end', () => { sessionRef.current = null; setAn(false); }, { once: true });
    setWahl(w0);
    setHilfe(false);
    setHinweis(null);
    setAn(true);
    const { ArSitzung } = await import('@/lib/ar-sitzung');
    const s = new ArSitzung(session, wurzel, {
      status: setStatus,
      hinweis: zeigeHinweis,
      log: (z) => log.current?.(z),
      hud: debugAn() ? (t) => { if (hudRef.current) hudRef.current.textContent = t; } : undefined,
      ende: () => {
        sitzung.current = null;
        setAn(false);
        ende.current?.(wahlRef.current);
      },
    });
    sitzung.current = s;
    if (debugAn() || '__arSim' in window) (window as unknown as { __wandAr: unknown }).__wandAr = s;
    const ok = await s.starte();
    if (!ok) { sitzung.current = null; setAn(false); return false; }
    setLaedt(true);
    s.setzeModell(() => baueGruppe(tafelnFuer(w0), w0.rahmen)).finally(() => setLaedt(false));
    return true;
  }, [tafelnFuer, zeigeHinweis]);

  useImperativeHandle(ref, () => ({ start }), [start]);
  // Seite wird verlassen oder das Sheet geschlossen: Sitzung sauber beenden
  useEffect(() => () => { sitzung.current?.beenden(); }, []);

  const aendere = (neu: Partial<WandArWahl>) => {
    const w = { ...wahlRef.current, ...neu };
    setWahl(w);
    try { if (neu.rahmen) localStorage.setItem('wc-rahmen', neu.rahmen); } catch { /* privater Modus */ }
    ladeModell(w);
  };

  // Hilfe anbieten, wenn länger keine Wand gefunden wird
  // Die Karte „Wand genau einmessen“ gehört zum Zielen: bei jedem anderen Schritt schließen
  const zielt = an && (status.phase === 'zielen' || status.phase === 'suchen');
  useEffect(() => { if (!zielt) setHilfe(false); }, [zielt]);
  // Bedienhinweis nach dem Aufhängen kurz zeigen
  const haengt = an && status.phase === 'haengt';
  useEffect(() => {
    if (!haengt) return;
    setTipp(true);
    const t = window.setTimeout(() => setTipp(false), 7000);
    return () => window.clearTimeout(t);
  }, [haengt]);

  const motiv = einzelbilder[wahl.auswahl] ?? einzelbilder[0];
  const masse = (() => {
    if (istSet && wandset) {
      const f = wahl.setBreite / wandset.breite;
      return `${Math.round(wandset.breite * f)} × ${Math.round(wandset.hoehe * f)} cm`;
    }
    const r = motiv.w / motiv.h;
    return r >= 1 ? `${wahl.kante} × ${Math.round(wahl.kante / r)} cm` : `${Math.round(wahl.kante * r)} × ${wahl.kante} cm`;
  })();

  const [koerper, setKoerper] = useState<HTMLElement | null>(null);
  useEffect(() => setKoerper(document.body), []);
  if (!koerper) return null;
  const { phase } = status;
  return createPortal(
    <div ref={overlayRef} className={`xr-overlay${an ? '' : ' aus'}${an && debugAn() ? ' debug' : ''}`} aria-hidden={!an} data-phase={an ? phase : 'aus'}>
      <div className="xr-oben" data-ui>
        <button className="xr-rund" aria-label="AR beenden" onClick={() => { if (sitzung.current) sitzung.current.beenden(); else sessionRef.current?.end().catch(() => {}); }}><Schliessen size={22} /></button>
        {phase === 'boden' ? (
          <button className="xr-pille" onClick={() => sitzung.current?.bodenAbbrechen()}>Abbrechen</button>
        ) : (phase === 'haengt' || phase === 'zielen') && (
          <button className="xr-rund" aria-label={phase === 'haengt' ? 'Bild neu ausrichten' : 'Wand neu suchen'} onClick={() => sitzung.current?.zurueck()}>
            <NeuPlatzieren size={24} />
          </button>
        )}
      </div>

      {!status.tracking && (
        <div className="xr-band" role="status">Kurz stillhalten, das Handy orientiert sich neu. Mehr Licht und langsame Bewegungen helfen.</div>
      )}

      {phase === 'suchen' && status.tracking && !hilfe && (
        <div className="xr-suchen">
          <span className="xr-handy" aria-hidden="true" />
          {status.wandBekannt ? (
            <>
              <p>Schwenk zurück zu deiner Wand.</p>
              <button className="xr-link" data-ui onClick={() => sitzung.current?.zurueck()}>Andere Wand nehmen</button>
            </>
          ) : (
            <p>Halte das Handy aufrecht vor deine Wand.</p>
          )}
        </div>
      )}

      {phase === 'zielen' && status.geschaetzt && !hilfe && (
        <div className="xr-karte oben" role="status">
          <strong>So geht’s</strong>
          <p>Stell dich etwa <b>1 m vor die Wand</b> und halte das Handy gerade davor. Dann aufhängen und zurückgehen.</p>
        </div>
      )}

      {hilfe && (phase === 'suchen' || phase === 'zielen') && (
        <div className="xr-karte" data-ui>
          <strong>Wand genau einmessen</strong>
          <p>Meist erkennt das Handy die Wand von selbst, sobald es etwas Struktur sieht, zum Beispiel eine Steckdose, ein Möbel oder die Fußleiste. Bei glatten weißen Wänden klappt das oft nicht. Dann hilft das Einmessen über zwei Punkte an der Bodenkante.</p>
          <button className="xr-knopf" onClick={() => { setHilfe(false); sitzung.current?.bodenStarten(); }}>Über den Boden einmessen</button>
          <button className="xr-link" onClick={() => setHilfe(false)}>Zurück</button>
        </div>
      )}

      {phase === 'boden' && (
        <>
          <div className="xr-karte oben" role="status">
            <strong>{!status.bodenBekannt ? 'Zuerst den Boden zeigen' : status.bodenPunkte === 0 ? 'Schritt 1 von 2' : 'Schritt 2 von 2'}</strong>
            <p>
              {!status.bodenBekannt
                ? 'Richte die Kamera auf den Boden vor deinen Füßen und beweg das Handy leicht, bis es weitergeht.'
                : status.bodenPunkte === 0
                  ? 'Ziel auf die Kante, an der die Wand auf den Boden trifft, und setz den ersten Punkt.'
                  : 'Jetzt an derselben Kante ein Stück weiter zielen (mindestens eine Armlänge) und den zweiten Punkt setzen.'}
            </p>
          </div>
          <div className="xr-unten" data-ui>
            <button className="xr-aufhaengen" disabled={!status.bodenZiel} onClick={() => sitzung.current?.bodenPunkt()}>
              <ZielKreuz size={22} /> Punkt setzen
            </button>
            <p className="xr-klein mitte">{status.bodenZiel ? 'Der Ring liegt auf dem Boden' : status.bodenBekannt ? 'Kamera auf den Boden an der Wand richten' : 'Der Boden wird noch gesucht'}</p>
          </div>
        </>
      )}

      {phase === 'zielen' && !hilfe && (
        <div className="xr-unten" data-ui>
          <button className="xr-aufhaengen" onClick={() => sitzung.current?.haengeAuf()}>
            <ZielKreuz size={22} /> Hier aufhängen
          </button>
          <p className="xr-klein mitte">{status.geschaetzt ? `Abstand geschätzt (1 m) · ${masse}` : `Wand erkannt · echte Größe ${masse}`}</p>
          {status.geschaetzt && <button className="xr-link klein" onClick={() => setHilfe(true)}>Wand lieber genau einmessen</button>}
        </div>
      )}

      {phase === 'haengt' && (
        <div className="xr-unten" data-ui>
          {tipp && <p className="xr-klein mitte">Hängt! Zum Verschieben anfassen und ziehen.</p>}
          {status.geschaetzt && (
            <div className="xr-tiefe" role="group" aria-label="Abstand zur Wand nachstellen">
              <button aria-label="Bild 5 cm näher zu mir" onClick={() => sitzung.current?.tiefe(0.05)}>− näher</button>
              <span>Rutscht es beim Gehen?<br />Abstand nachstellen</span>
              <button aria-label="Bild 5 cm weiter weg" onClick={() => sitzung.current?.tiefe(-0.05)}>weiter +</button>
            </div>
          )}
          {!istSet && einzelbilder.length > 1 && (
            <div className="xr-wechsel">
              <button className="xr-rund klein" aria-label="Vorheriges Bild" onClick={() => aendere({ auswahl: (wahl.auswahl - 1 + einzelbilder.length) % einzelbilder.length })}><Zurueck size={18} /></button>
              <span>{motiv.titel}</span>
              <button className="xr-rund klein spiegeln" aria-label="Nächstes Bild" onClick={() => aendere({ auswahl: (wahl.auswahl + 1) % einzelbilder.length })}><Zurueck size={18} /></button>
            </div>
          )}
          <div className="xr-chips" role="group" aria-label={istSet ? 'Breite des Sets' : 'Größe'}>
            {(istSet ? setBreiten : kanten).map((v) => {
              const aktiv = istSet ? v === wahl.setBreite : v === wahl.kante;
              return (
                <button key={v} aria-pressed={aktiv} onClick={() => aendere(istSet ? { setBreite: v } : { kante: v })}>
                  {v} cm
                </button>
              );
            })}
          </div>
          <div className="xr-rahmen" role="group" aria-label="Rahmen">
            {RAHMEN.map((r) => (
              <button key={r.id} aria-label={`Rahmen ${r.name}`} aria-pressed={wahl.rahmen === r.id} onClick={() => aendere({ rahmen: r.id })}>
                <span className={`rahmen-muster rahmen-${r.id}`} style={r.id === 'ohne' ? undefined : { background: r.farbe }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {hinweis && <div className="xr-toast" role="status">{hinweis}</div>}
      {an && debugAn() && <pre className="xr-hud" ref={hudRef} />}
      {laedt && an && <div className="xr-laedt" aria-hidden="true" />}
    </div>,
    koerper,
  );
});

export default WandAr;
