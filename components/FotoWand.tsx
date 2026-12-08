'use client';
/**
 * „Foto deiner Wand“ (ERSTER VORSCHLAG): eigenes Wandfoto wählen oder aufnehmen, Motiv/Wandset draufsetzen,
 * verschieben, skalieren, Rahmen wählen, optional echte Größe über eine Referenz kalibrieren, als Bild speichern.
 * Das Foto bleibt im Browser (Object-URL), es wird nichts hochgeladen. Läuft auf jedem Gerät, auch iPhone.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RAHMEN, type RahmenId } from '@/lib/ar-modell';
import type { Anordnung } from '@/lib/wandset';
import type { Motiv } from '@/lib/typen';
import { Schliessen } from './Icons';
import { zeigeToast } from './speicher';

const KANTEN = [40, 60, 90];
const SET_BREITEN = [100, 150, 200];
const REFERENZEN = [
  { id: 'tuer', name: 'Tür (Höhe)', cm: 200 },
  { id: 'a4', name: 'A4-Blatt (lange Seite)', cm: 29.7 },
  { id: 'sofa', name: 'Sofa (Breite)', cm: 210 },
  { id: 'schalter', name: 'Lichtschalter (Höhe)', cm: 8 },
  { id: 'eigen', name: 'Eigener Wert', cm: 100 },
];
const RAHMEN_ANTEIL = 0.032; // Rahmenbreite relativ zur Gesamtbreite einer Tafel (wie „Im Raum“)

type Tafel = { m: Motiv; x: number; y: number; w: number; h: number }; // cm, y nach unten
type Props = {
  einzelbilder: Motiv[];
  wandset?: Anordnung;
  startModus?: 'set' | 'einzeln';
  bild: (m: Motiv) => string;
  onSchliessen: () => void;
};

export default function FotoWand({ einzelbilder, wandset, startModus, bild, onSchliessen }: Props) {
  const [foto, setFoto] = useState<{ url: string; w: number; h: number } | null>(null);
  const [modus, setModus] = useState<'set' | 'einzeln'>(wandset && startModus !== 'einzeln' ? 'set' : 'einzeln');
  const [auswahl, setAuswahl] = useState(0);
  const [kante, setKante] = useState(60);
  const [setBreite, setSetBreite] = useState(150);
  const [rahmen, setRahmen] = useState<RahmenId>('schwarz');
  const [licht, setLicht] = useState(95);
  const [pos, setPos] = useState({ x: 0.5, y: 0.4 }); // Mitte des Bildes, relativ zum Foto
  const [freiBreite, setFreiBreite] = useState(0.28); // Breite relativ zur Fotobreite (ohne Kalibrierung)
  const [pxProCm, setPxProCm] = useState<number | null>(null); // Foto-Pixel pro cm
  const [kalib, setKalib] = useState<null | { a: { x: number; y: number }; b: { x: number; y: number }; ref: string; cm: number }>(null);
  const [anzeige, setAnzeige] = useState({ w: 0, h: 0 });
  const buehneRef = useRef<HTMLDivElement>(null);
  const zeiger = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<null | { art: 'ziehen'; start: { x: number; y: number }; pos0: { x: number; y: number } } | { art: 'pinch'; d0: number; b0: number } | { art: 'griff'; welcher: 'a' | 'b' }>(null);

  useEffect(() => {
    const r = localStorage.getItem('wc-rahmen');
    if (r && RAHMEN.some((x) => x.id === r)) setRahmen(r as RahmenId);
    const k = localStorage.getItem('wc-kalibrierung'); // gilt nur für dasselbe Foto, daher nicht übernehmen
    void k;
  }, []);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  // Tafeln in cm
  const tafeln: Tafel[] = useMemo(() => {
    if (modus === 'set' && wandset) {
      const s = setBreite / wandset.breite;
      return wandset.plaetze.map((p) => ({ m: p.motiv, x: p.x * s, y: p.y * s, w: p.w * s, h: p.h * s }));
    }
    const m = einzelbilder[auswahl] ?? einzelbilder[0];
    const r = m.w / m.h;
    return [{ m, x: 0, y: 0, w: r >= 1 ? kante : kante * r, h: r >= 1 ? kante / r : kante }];
  }, [modus, wandset, setBreite, einzelbilder, auswahl, kante]);
  const gesamtCm = useMemo(() => ({ w: Math.max(...tafeln.map((t) => t.x + t.w)), h: Math.max(...tafeln.map((t) => t.y + t.h)) }), [tafeln]);

  // Anzeigegröße des Fotos (passt in die Bühne)
  useEffect(() => {
    const el = buehneRef.current;
    if (!el || !foto) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const s = Math.min(r.width / foto.w, r.height / foto.h);
      setAnzeige({ w: foto.w * s, h: foto.h * s });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [foto]);

  // Breite der Gruppe relativ zur Fotobreite
  const gruppeBreiteRel = pxProCm && foto ? (gesamtCm.w * pxProCm) / foto.w : freiBreite;
  const cmProRel = gruppeBreiteRel / gesamtCm.w; // Fotobreite-Anteil pro cm

  const waehleFoto = (f: File | undefined) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setFoto({ url, w: img.naturalWidth, h: img.naturalHeight });
      setPxProCm(null);
      setPos({ x: 0.5, y: 0.4 });
    };
    img.onerror = () => zeigeToast('Dieses Foto kann der Browser nicht öffnen. Bitte ein JPG oder PNG wählen.', 3500);
    img.src = url;
  };

  // ---------- Gesten ----------
  const relPunkt = (ev: { clientX: number; clientY: number }) => {
    const r = buehneRef.current!.getBoundingClientRect();
    const ox = (r.width - anzeige.w) / 2, oy = (r.height - anzeige.h) / 2;
    return { x: (ev.clientX - r.left - ox) / anzeige.w, y: (ev.clientY - r.top - oy) / anzeige.h };
  };
  const onDown = (ev: React.PointerEvent, ziel: 'bild' | 'a' | 'b' | 'flaeche') => {
    ev.stopPropagation();
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
    zeiger.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ziel === 'a' || ziel === 'b') { geste.current = { art: 'griff', welcher: ziel }; return; }
    if (zeiger.current.size === 2 && !pxProCm) {
      const [p, q] = [...zeiger.current.values()];
      geste.current = { art: 'pinch', d0: Math.hypot(p.x - q.x, p.y - q.y), b0: freiBreite };
    } else if (ziel === 'bild' && zeiger.current.size === 1) {
      geste.current = { art: 'ziehen', start: relPunkt(ev), pos0: pos };
    }
  };
  const onMove = (ev: React.PointerEvent) => {
    if (!zeiger.current.has(ev.pointerId)) return;
    zeiger.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const g = geste.current;
    if (!g) return;
    if (g.art === 'ziehen') {
      const p = relPunkt(ev);
      setPos({ x: Math.min(1, Math.max(0, g.pos0.x + p.x - g.start.x)), y: Math.min(1, Math.max(0, g.pos0.y + p.y - g.start.y)) });
    } else if (g.art === 'pinch' && zeiger.current.size >= 2) {
      const [p, q] = [...zeiger.current.values()];
      setFreiBreite(Math.min(0.95, Math.max(0.05, g.b0 * (Math.hypot(p.x - q.x, p.y - q.y) / g.d0))));
    } else if (g.art === 'griff' && kalib) {
      const p = relPunkt(ev);
      setKalib({ ...kalib, [g.welcher]: { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) } });
    }
  };
  const onUp = (ev: React.PointerEvent) => {
    zeiger.current.delete(ev.pointerId);
    if (zeiger.current.size === 0) geste.current = null;
  };
  const onWheel = (ev: React.WheelEvent) => {
    if (pxProCm) return;
    setFreiBreite((b) => Math.min(0.95, Math.max(0.05, b * (ev.deltaY < 0 ? 1.06 : 1 / 1.06))));
  };

  // ---------- Kalibrieren ----------
  const kalibStarten = () => setKalib({ a: { x: 0.2, y: 0.25 }, b: { x: 0.2, y: 0.75 }, ref: 'tuer', cm: 200 });
  const kalibFertig = () => {
    if (!kalib || !foto) return;
    const dx = (kalib.b.x - kalib.a.x) * foto.w, dy = (kalib.b.y - kalib.a.y) * foto.h;
    const px = Math.hypot(dx, dy);
    if (px < 10 || kalib.cm <= 0) return zeigeToast('Die Messlinie ist zu kurz.');
    setPxProCm(px / kalib.cm);
    setKalib(null);
    zeigeToast('Kalibriert: Das Bild hat jetzt echte Größe');
  };

  // ---------- Speichern ----------
  const speichern = useCallback(async () => {
    if (!foto) return;
    const max = 2000;
    const s = Math.min(1, max / Math.max(foto.w, foto.h));
    const c = document.createElement('canvas');
    c.width = Math.round(foto.w * s);
    c.height = Math.round(foto.h * s);
    const g = c.getContext('2d')!;
    const lade = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
    g.drawImage(await lade(foto.url), 0, 0, c.width, c.height);
    const proCm = (cmProRel * c.width);
    const gx = pos.x * c.width - (gesamtCm.w * proCm) / 2;
    const gy = pos.y * c.height - (gesamtCm.h * proCm) / 2;
    const farbe = RAHMEN.find((r) => r.id === rahmen)!.farbe;
    for (const t of tafeln) {
      const x = gx + t.x * proCm, y = gy + t.y * proCm, w = t.w * proCm, h = t.h * proCm;
      g.save();
      g.shadowColor = 'rgba(40,25,10,.38)';
      g.shadowBlur = w * 0.06;
      g.shadowOffsetX = w * 0.012;
      g.shadowOffsetY = w * 0.03;
      g.fillStyle = rahmen === 'ohne' ? '#ffffff' : farbe;
      g.fillRect(x, y, w, h);
      g.restore();
      const rb = rahmen === 'ohne' ? 0 : w * RAHMEN_ANTEIL;
      g.filter = `brightness(${licht / 100}) saturate(.92)`;
      g.drawImage(await lade(bild(t.m)), x + rb, y + rb, w - 2 * rb, h - 2 * rb);
      g.filter = 'none';
      if (rb) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = Math.max(1, rb * 0.15); g.strokeRect(x + rb, y + rb, w - 2 * rb, h - 2 * rb); }
    }
    g.font = `${Math.round(c.width * 0.022)}px sans-serif`;
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillText('wallcrush.de', c.width * 0.03, c.height * 0.97);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
    const datei = new File([blob], 'wallcrush-meine-wand.jpg', { type: 'image/jpeg' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei], title: 'Meine Wand mit Wallcrush' }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = datei.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, [foto, cmProRel, pos, gesamtCm, tafeln, rahmen, licht, bild]);

  const [koerper, setKoerper] = useState<HTMLElement | null>(null);
  useEffect(() => setKoerper(document.body), []);
  if (!koerper) return null;

  const istSet = modus === 'set' && !!wandset;
  const farbe = RAHMEN.find((r) => r.id === rahmen)!.farbe;
  const masse = `${Math.round(gesamtCm.w)} × ${Math.round(gesamtCm.h)} cm`;

  return createPortal(
    <div className="fw" role="dialog" aria-modal="true" aria-label="Foto deiner Wand">
      <div className="fw-kopf">
        <strong>Foto deiner Wand</strong>
        <span className="fw-erster">Erster Vorschlag</span>
        <button className="icon-knopf ohne-rand" aria-label="Schließen" onClick={onSchliessen}><Schliessen /></button>
      </div>

      {!foto ? (
        <div className="fw-start">
          <p>Fotografiere deine Wand möglichst gerade von vorn. Dann setzen wir das Bild drauf.</p>
          <label className="haendler fw-knopf">
            Foto aufnehmen
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => waehleFoto(e.target.files?.[0])} />
          </label>
          <label className="knopf-sekundaer fw-knopf">
            Aus der Galerie wählen
            <input type="file" accept="image/*" hidden onChange={(e) => waehleFoto(e.target.files?.[0])} />
          </label>
          <p className="meta">Dein Foto bleibt auf deinem Gerät. Es wird nichts hochgeladen.</p>
        </div>
      ) : (
        <>
          <div
            className="fw-buehne"
            ref={buehneRef}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerDown={(e) => onDown(e, 'flaeche')}
            onWheel={onWheel}
          >
            <div className="fw-foto" style={{ width: anzeige.w, height: anzeige.h }}>
              <img src={foto.url} alt="Dein Wandfoto" draggable={false} />
              <div
                className="fw-gruppe"
                style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, width: `${gruppeBreiteRel * 100}%`, aspectRatio: `${gesamtCm.w} / ${gesamtCm.h}` }}
                onPointerDown={(e) => onDown(e, 'bild')}
              >
                {tafeln.map((t) => (
                  <span
                    key={t.m.id + t.x}
                    className={`gerahmt fw-tafel rahmen-${rahmen}`}
                    style={{
                      left: `${(t.x / gesamtCm.w) * 100}%`, top: `${(t.y / gesamtCm.h) * 100}%`,
                      width: `${(t.w / gesamtCm.w) * 100}%`, height: `${(t.h / gesamtCm.h) * 100}%`,
                      padding: rahmen === 'ohne' ? 0 : undefined,
                      ['--rf' as string]: rahmen === 'ohne' ? '#fff' : farbe,
                      ['--licht' as string]: licht / 100,
                    }}
                  >
                    <img src={bild(t.m)} alt="" draggable={false} />
                  </span>
                ))}
              </div>
              {kalib && (
                <svg className="fw-mess" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <line x1={kalib.a.x * 100} y1={kalib.a.y * 100} x2={kalib.b.x * 100} y2={kalib.b.y * 100} />
                </svg>
              )}
              {kalib && (['a', 'b'] as const).map((k) => (
                <span key={k} className="fw-griff" style={{ left: `${kalib[k].x * 100}%`, top: `${kalib[k].y * 100}%` }} onPointerDown={(e) => onDown(e, k)} aria-label={`Messpunkt ${k === 'a' ? 1 : 2}`} />
              ))}
            </div>
          </div>

          <div className="fw-leiste">
            {kalib ? (
              <>
                <p className="ar-label">Lege die Linie über etwas, dessen Größe du kennst</p>
                <div className="chips">
                  {REFERENZEN.map((r) => (
                    <button key={r.id} aria-pressed={kalib.ref === r.id} onClick={() => setKalib({ ...kalib, ref: r.id, cm: r.id === 'eigen' ? kalib.cm : r.cm })}>{r.name}</button>
                  ))}
                </div>
                {kalib.ref === 'eigen' && (
                  <label className="fw-eingabe">Länge in cm <input type="number" inputMode="decimal" min={1} value={kalib.cm} onChange={(e) => setKalib({ ...kalib, cm: Number(e.target.value) })} /></label>
                )}
                <div className="fw-reihe">
                  <button className="knopf-sekundaer" onClick={() => setKalib(null)}>Abbrechen</button>
                  <button className="haendler" onClick={kalibFertig}>Übernehmen ({kalib.cm} cm)</button>
                </div>
              </>
            ) : (
              <>
                {wandset && (
                  <div className="segment" role="tablist" aria-label="Modus">
                    <button role="tab" aria-selected={modus === 'set'} onClick={() => setModus('set')}>Als Wandset</button>
                    <button role="tab" aria-selected={modus === 'einzeln'} onClick={() => setModus('einzeln')}>Einzeln</button>
                  </div>
                )}
                {!istSet && einzelbilder.length > 1 && (
                  <div className="ar-auswahl">
                    {einzelbilder.map((m, i) => (
                      <button key={m.id} aria-pressed={i === auswahl} aria-label={m.titel} onClick={() => setAuswahl(i)}><img src={bild(m).replace('/gross/', '/klein/')} alt="" /></button>
                    ))}
                  </div>
                )}
                <p className="ar-label">
                  {pxProCm ? `Echte Größe · ${masse}` : 'Größe frei: mit zwei Fingern oder Mausrad ändern'}
                </p>
                {pxProCm && (
                  <div className="chips">
                    {(istSet ? SET_BREITEN : KANTEN).map((v) => (
                      <button key={v} aria-pressed={istSet ? v === setBreite : v === kante} onClick={() => (istSet ? setSetBreite(v) : setKante(v))}>{v} cm</button>
                    ))}
                  </div>
                )}
                <div className="rahmen-wahl fw-rahmen" aria-label="Rahmen">
                  {RAHMEN.map((r) => (
                    <button key={r.id} aria-label={`Rahmen ${r.name}`} aria-pressed={rahmen === r.id} onClick={() => { setRahmen(r.id); try { localStorage.setItem('wc-rahmen', r.id); } catch {} }}>
                      <span className={`rahmen-muster rahmen-${r.id}`} style={r.id === 'ohne' ? undefined : { background: r.farbe }} />
                    </button>
                  ))}
                  <label className="fw-licht" title="An das Licht im Foto anpassen">
                    <span>Licht</span>
                    <input type="range" min={70} max={110} value={licht} onChange={(e) => setLicht(Number(e.target.value))} />
                  </label>
                </div>
                <div className="fw-reihe">
                  <button className="knopf-sekundaer" onClick={kalibStarten}>{pxProCm ? 'Neu kalibrieren' : 'Echte Größe einstellen'}</button>
                  <button className="haendler" onClick={speichern}>Bild speichern</button>
                </div>
                <label className="link-knopf">
                  Anderes Foto
                  <input type="file" accept="image/*" hidden onChange={(e) => waehleFoto(e.target.files?.[0])} />
                </label>
              </>
            )}
          </div>
        </>
      )}
    </div>,
    koerper,
  );
}
