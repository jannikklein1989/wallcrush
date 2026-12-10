'use client';
/**
 * Eigene AR-Ansicht für Android (WebXR + DOM-Overlay). ERSTER VORSCHLAG, Stand 10.12.2026.
 *
 * Grundsatz: Das Bild ist immer da, es gibt keinen Schritt „Wand suchen“.
 *   1. Schweben: Das Bild schwebt sofort in echter Größe vor dem Handy, im Abstand, den man zur Wand hat
 *      (Vorgabe 2 m, wählbar 1/2/3 m). Liefert das Handy noch gar keine Lage, zeigt die Oberfläche das Bild
 *      selbst (flach in der Bildschirmmitte), damit nie eine leere Kamera zu sehen ist.
 *   2. „Festsetzen“ oder einmal tippen heftet es an die Stelle im Raum.
 *   3. Fest: Anfassen und ziehen verschiebt es, ⟲ löst es wieder. Größe, Rahmen und Motiv wechseln live.
 * Bonus: Erkennt das Handy die Wand, sitzt das Bild genau darauf. Genau einmessen geht auch über die Bodenkante.
 *
 * Technik: lib/ar-sitzung.ts (WebXR, Anker, Eingabe) und lib/ar-wand.ts (Geometrie, in Node getestet).
 * iPhone: Safari kennt kein WebXR, dort bleibt Quick Look (ohne eigene Buttons).
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { baueGruppe, RAHMEN, tafelnEinzel, tafelnSet, type RahmenId, type Tafel } from '@/lib/ar-modell';
import type { ArSitzung, ArStatus } from '@/lib/ar-sitzung';
import { ABSTAND_STANDARD, ABSTAND_WAHL } from '@/lib/ar-wand';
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

const meter = (m: number) => `${m.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m`;
/** Senkrechter Bildwinkel der Kamera vom letzten Mal (Grad). Damit passt die Größe des Bildes schon vor der ersten Lage. */
const gemerkterWinkel = () => { try { const w = Number(localStorage.getItem('wc-ar-winkel')); return w > 30 && w < 110 ? w : 62; } catch { return 62; } };
const debugAn = () => typeof location !== 'undefined' && location.search.includes('debug=ar');

const WandAr = forwardRef<WandArHandle, Props>(function WandAr({ einzelbilder, wandset, modus, kanten, setBreiten, bild, onLog, onEnde }, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sitzung = useRef<ArSitzung | null>(null);
  const sessionRef = useRef<XRSession | null>(null);
  const [an, setAn] = useState(false);
  const [status, setStatus] = useState<ArStatus>({ phase: 'zielen', tracking: true, greift: false, bodenPunkte: 0, bodenZiel: false, wandBekannt: false, bodenBekannt: false, geschaetzt: true, lage: false, abstand: ABSTAND_STANDARD, fov: 0 });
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
        // Flächenerkennung ist nur ein Bonus: Das Bild schwebt auch ohne sie.
        requiredFeatures: ['dom-overlay'],
        optionalFeatures: ['hit-test', 'anchors', 'light-estimation'],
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
    setStatus((s) => ({ ...s, phase: 'zielen', tracking: true, geschaetzt: true, lage: false }));
    // Breite Wandsets passen aus 2 m nicht aufs Bild: dafür 3 m vorschlagen
    const abstand0 = modus === 'set' && wandset && w0.setBreite >= 120 ? 3 : ABSTAND_STANDARD;
    setStatus((s) => ({ ...s, abstand: abstand0 }));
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
    s.setzeAbstand(abstand0);
    if (debugAn() || '__arSim' in window) (window as unknown as { __wandAr: unknown }).__wandAr = s;
    const ok = await s.starte();
    if (!ok) { sitzung.current = null; setAn(false); return false; }
    setLaedt(true);
    s.setzeModell(() => baueGruppe(tafelnFuer(w0), w0.rahmen)).finally(() => setLaedt(false));
    return true;
  }, [tafelnFuer, zeigeHinweis, modus, wandset]);

  useImperativeHandle(ref, () => ({ start }), [start]);
  // Seite wird verlassen oder das Sheet geschlossen: Sitzung sauber beenden
  useEffect(() => () => { sitzung.current?.beenden(); }, []);

  const aendere = (neu: Partial<WandArWahl>) => {
    const w = { ...wahlRef.current, ...neu };
    setWahl(w);
    try { if (neu.rahmen) localStorage.setItem('wc-rahmen', neu.rahmen); } catch { /* privater Modus */ }
    ladeModell(w);
  };

  // Die Karte „Wand genau einmessen“ gehört zum Schweben: bei jedem anderen Schritt schließen
  const zielt = an && status.phase === 'zielen';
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

  // Bildwinkel der Kamera fürs nächste Mal merken
  useEffect(() => { if (status.fov > 30) { try { localStorage.setItem('wc-ar-winkel', String(status.fov)); } catch { /* privater Modus */ } } }, [status.fov]);

  // Platzhalter: das Bild als flache Ansicht in der Bildschirmmitte, solange das Handy keine Lage liefert
  const platz = useMemo(() => {
    const t = tafelnFuer(wahl);
    const x0 = Math.min(...t.map((k) => k.x)), y0 = Math.min(...t.map((k) => k.y));
    const w = Math.max(...t.map((k) => k.x + k.w)) - x0, h = Math.max(...t.map((k) => k.y + k.h)) - y0;
    return { tafeln: t, x0, y0, w, h };
  }, [tafelnFuer, wahl]);
  const [hoeheFenster, setHoeheFenster] = useState(800);
  useEffect(() => {
    const miss = () => setHoeheFenster(window.innerHeight);
    miss();
    window.addEventListener('resize', miss);
    return () => window.removeEventListener('resize', miss);
  }, []);

  const [koerper, setKoerper] = useState<HTMLElement | null>(null);
  useEffect(() => setKoerper(document.body), []);
  if (!koerper) return null;
  const { phase } = status;
  const winkel = status.fov > 30 ? status.fov : gemerkterWinkel();
  // Pixel pro Meter in der Entfernung der angenommenen Wand
  const pxJeMeter = hoeheFenster / (2 * status.abstand * Math.tan((winkel * Math.PI) / 360));
  const rahmenFarbe = RAHMEN.find((r) => r.id === wahl.rahmen)?.farbe;
  return createPortal(
    <div ref={overlayRef} className={`xr-overlay${an ? '' : ' aus'}${an && debugAn() ? ' debug' : ''}`} aria-hidden={!an} data-phase={an ? phase : 'aus'}>
      <div className="xr-oben" data-ui>
        <button className="xr-rund" aria-label="AR beenden" onClick={() => { if (sitzung.current) sitzung.current.beenden(); else sessionRef.current?.end().catch(() => {}); }}><Schliessen size={22} /></button>
        {phase === 'boden' ? (
          <button className="xr-pille" onClick={() => sitzung.current?.bodenAbbrechen()}>Abbrechen</button>
        ) : (phase === 'haengt' || (phase === 'zielen' && status.wandBekannt)) && (
          <button className="xr-rund" aria-label={phase === 'haengt' ? 'Bild lösen und neu platzieren' : 'Gemerkte Wand vergessen'} onClick={() => sitzung.current?.zurueck()}>
            <NeuPlatzieren size={24} />
          </button>
        )}
      </div>

      {phase === 'zielen' && !status.lage && !hilfe && (
        <div className="xr-platzhalter" aria-hidden="true" style={{ width: platz.w * pxJeMeter, height: platz.h * pxJeMeter }}>
          {platz.tafeln.map((t, i) => (
            <img key={`${t.bild}-${i}`} src={t.bild} alt="" style={{
              left: `${((t.x - platz.x0) / platz.w) * 100}%`, bottom: `${((t.y - platz.y0) / platz.h) * 100}%`,
              width: `${(t.w / platz.w) * 100}%`, height: `${(t.h / platz.h) * 100}%`,
              boxShadow: wahl.rahmen === 'ohne' ? undefined : `0 0 0 ${Math.max(2, 0.02 * pxJeMeter)}px ${rahmenFarbe}`,
            }} />
          ))}
        </div>
      )}

      {!status.tracking && phase !== 'boden' && (
        <div className="xr-band" role="status">Die Kamera sieht gerade zu wenig vom Raum. Geh einen Schritt zurück oder schwenk kurz über Boden und Möbel.</div>
      )}

      {phase === 'zielen' && status.geschaetzt && status.tracking && !hilfe && !hinweis && (
        <div className="xr-karte oben" role="status">
          <strong>So geht’s</strong>
          <p>Stell dich etwa <b>{meter(status.abstand)} vor die Wand</b>, sodass du auch etwas Boden oder Möbel siehst. Bild ausrichten, dann festsetzen.</p>
        </div>
      )}

      {hilfe && phase === 'zielen' && (
        <div className="xr-karte" data-ui>
          <strong>Wand genau einmessen</strong>
          <p>Die Größe stimmt, wenn dein Abstand zur Wand stimmt. Wer es genau will, misst die Wand über zwei Punkte an der Bodenkante ein. Das geht auch bei glatten weißen Wänden.</p>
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
            <ZielKreuz size={22} /> Festsetzen
          </button>
          <p className="xr-klein mitte">{status.geschaetzt ? `${masse} · echte Größe bei ${meter(status.abstand)} Abstand` : `Wand erkannt in ${meter(status.abstand)} · echte Größe ${masse}`}</p>
          {status.geschaetzt && (
            <div className="xr-chips xr-abstand" role="group" aria-label="Mein Abstand zur Wand">
              <span>Ich stehe</span>
              {ABSTAND_WAHL.map((m) => (
                <button key={m} aria-pressed={status.abstand === m} onClick={() => { sitzung.current?.setzeAbstand(m); setStatus((s) => ({ ...s, abstand: m })); }}>{m} m</button>
              ))}
              <span>vor der Wand</span>
            </div>
          )}
          {status.geschaetzt && <button className="xr-link klein" onClick={() => setHilfe(true)}>Wand lieber genau einmessen</button>}
        </div>
      )}

      {phase === 'haengt' && (
        <div className="xr-unten" data-ui>
          {tipp && <p className="xr-klein mitte">Fest! Zum Verschieben anfassen und ziehen.</p>}
          {status.geschaetzt && (
            <div className="xr-tiefe" role="group" aria-label="Abstand zur Wand nachstellen">
              <button aria-label="Bild 10 cm näher zu mir" onClick={() => sitzung.current?.tiefe(0.1)}>− näher</button>
              <span>Wandert es beim Gehen?<br />Abstand {meter(status.abstand)}</span>
              <button aria-label="Bild 10 cm weiter weg" onClick={() => sitzung.current?.tiefe(-0.1)}>weiter +</button>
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
