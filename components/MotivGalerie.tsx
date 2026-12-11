'use client';
/**
 * Wisch-Galerie im Hauptbild der Motivansicht (erster Vorschlag):
 * 1) Motiv pur  2) mit Rahmen (Farbe wählbar, geteilt mit AR)  3) im Raum (wählbare Raumart und Fotovariante)
 * Das erste Bild ist zugleich Ziel des Öffnen-Übergangs (ref).
 */
import { forwardRef, useEffect, useRef, useState } from 'react';
import { RAHMEN, type RahmenId } from '@/lib/ar-modell';
import { BILD_KANTE_CM, RAUMGRUPPEN, startRaum } from '@/lib/raeume';
import type { Motiv } from '@/lib/typen';
import Link from 'next/link';
import { Zurueck } from './Icons';
import { aehnliche } from '@/lib/daten';
import { motivPfad } from '@/lib/welten/pfade';

const bildGross = (m: Motiv) => `/motive/gross/${m.id}.webp`;
const bildKlein = (m: Motiv) => `/motive/klein/${m.id}.webp`;
const FARBEN = RAHMEN.filter((r) => r.id !== 'ohne');
const NAMEN = ['Motiv', 'Mit Rahmen', 'Im Raum'];

function Gerahmt({ m, rahmen, klasse = '' }: { m: Motiv; rahmen: RahmenId; klasse?: string }) {
  return (
    <span className={`gerahmt rahmen-${rahmen} ${klasse}`} style={{ ['--rf' as string]: RAHMEN.find((r) => r.id === rahmen)?.farbe, ['--r' as string]: m.w / m.h }}>
      <img src={bildGross(m)} alt="" loading="lazy" />
    </span>
  );
}

// Galeriewand (erster Vorschlag): bis zu 4 Begleiter in zwei Spalten links/rechts (Salonhängung), echte Größen
const BEGLEIT_MAX_BREITE_CM = 32;
const BEGLEIT_MIN_HOEHE_CM = 24;
const LUECKE_CM = 7;
// Sichtfenster: Anteil der Folienbreite, den Bild bzw. Galeriewand im Startzoom einnehmen
const ANTEIL_EINZEL = 0.46;
const ANTEIL_GALERIE = 0.92;
const ZIEL_Y = 0.42; // Bildmitte sitzt leicht über der Mitte, damit die Sofalehne angeschnitten sichtbar bleibt
const ZOOM_MAX = 4;

function passIn(m: Motiv, maxB: number, maxH: number) {
  const br = m.w / m.h;
  return br >= maxB / maxH ? { w: maxB, h: maxB / br } : { w: maxH * br, h: maxH };
}

const MotivGalerie = forwardRef<HTMLImageElement, { motiv: Motiv; bildVersteckt?: boolean; onWechsel?: (m: Motiv) => void }>(function MotivGalerie({ motiv: m, bildVersteckt, onWechsel }, bildRef) {
  const [index, setIndex] = useState(0);
  const [rahmen, setRahmen] = useState<RahmenId>('schwarz');
  const leiste = useRef<HTMLDivElement>(null);
  const r = m.w / m.h;
  const [auswahl, setAuswahl] = useState(() => startRaum(m.id));
  const gruppe = RAUMGRUPPEN[auswahl.gruppe];
  const raum = gruppe.varianten[auswahl.nr];
  const blaettere = (schritt: number) => setAuswahl((alt) => {
    const anzahl = RAUMGRUPPEN[alt.gruppe].varianten.length;
    return { ...alt, nr: (alt.nr + schritt + anzahl) % anzahl };
  });

  useEffect(() => {
    const g = localStorage.getItem('wc-rahmen');
    if (g && g !== 'ohne' && RAHMEN.some((x) => x.id === g)) setRahmen(g as RahmenId);
  }, []);
  // Neues Motiv: zurück auf Bild 1
  useEffect(() => { leiste.current?.scrollTo({ left: 0 }); setIndex(0); setAuswahl(startRaum(m.id)); }, [m.id]);

  const waehle = (id: RahmenId) => { setRahmen(id); try { localStorage.setItem('wc-rahmen', id); } catch {} };
  const geheZu = (i: number) => {
    const el = leiste.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = leiste.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  // Größe im Raum: lange Kante BILD_KANTE_CM, umgerechnet auf Bühnenbreite
  const wCm = r >= 1 ? BILD_KANTE_CM : BILD_KANTE_CM * r;
  const hCm = r >= 1 ? BILD_KANTE_CM / r : BILD_KANTE_CM;
  const hx = 100 / raum.wandBreiteCm; // % der Bühnenbreite pro cm
  const hy = 100 / (raum.wandBreiteCm * 1.25); // % der Bühnenhöhe pro cm (Bühne 4:5)
  const raumBreite = wCm * hx;
  const mitteYvonUnten = 100 - raum.unterkanteY + (hCm / 2) * hy; // Bildmitte in % von unten
  const [galerie, setGalerie] = useState(true);

  // Begleiter: Spalte links (0,1) und rechts (2,3), je zwei übereinander, mittig zur Bildmitte
  const boxH = Math.max((hCm - LUECKE_CM) / 2, BEGLEIT_MIN_HOEHE_CM);
  const begl = aehnliche(m).slice(0, 4).map((b) => ({ b, ...passIn(b, BEGLEIT_MAX_BREITE_CM, boxH) }));
  const spalten = [begl.slice(0, 2), begl.slice(2, 4)];
  const spaltenB = spalten.map((sp) => Math.max(0, ...sp.map((x) => x.w)));
  const begleiter = spalten.flatMap((sp, si) => {
    const seite = si === 0 ? -1 : 1;
    const xMitte = seite * (wCm / 2 + LUECKE_CM + spaltenB[si] / 2); // cm relativ zur Bildmitte
    const gesamtH = sp.reduce((s, x) => s + x.h, 0) + LUECKE_CM * (sp.length - 1);
    let oben = gesamtH / 2; // cm über der Bildmitte
    return sp.map((x) => {
      const bottomCm = oben - x.h; // Unterkante relativ zur Bildmitte
      oben -= x.h + LUECKE_CM;
      return { b: x.b, left: raum.mitteX + xMitte * hx, bottom: mitteYvonUnten + bottomCm * hy, width: x.w * hx };
    });
  });
  const galerieBreiteCm = wCm + spaltenB.reduce((s, w) => s + (w ? LUECKE_CM + w : 0), 0);

  // Kamera-Ausschnitt: nur gezoomt, Maßstab bleibt echt. Startzoom so, dass das Motiv im Fokus steht.
  const folie = useRef<HTMLDivElement>(null);
  const [fl, setFl] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = folie.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFl({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const buehneB = Math.min(fl.w, fl.h * 0.8);
  const zielCm = galerie ? galerieBreiteCm / ANTEIL_GALERIE : wCm / ANTEIL_EINZEL;
  const startZoom = buehneB ? Math.min(ZOOM_MAX, Math.max(1, (fl.w * raum.wandBreiteCm) / (buehneB * zielCm))) : 1;
  const [zoom, setZoom] = useState<number | null>(1); // null = Nahansicht
  useEffect(() => setZoom(1), [m.id, raum.foto]);
  const z = zoom ?? startZoom;
  const fx = raum.mitteX / 100;
  const fy = 1 - mitteYvonUnten / 100;
  const sw = buehneB * z;
  const sh = sw * 1.25;
  const tx = sw < fl.w ? (fl.w - sw) / 2 : Math.min(0, Math.max(fl.w - sw, fl.w / 2 - fx * sw));
  const ty = sh < fl.h ? (fl.h - sh) / 2 : Math.min(0, Math.max(fl.h - sh, fl.h * ZIEL_Y - fy * sh));
  const herangezoomt = z > 1.05;

  // Pinch-Zoom mit zwei Fingern (ein Finger wischt weiter durch die Galerie)
  const pinch = useRef<{ d: number; z: number } | null>(null);
  useEffect(() => {
    const el = folie.current;
    if (!el) return;
    const abstand = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { pinch.current = { d: abstand(e.touches), z: zRef.current }; el.classList.add('pinch'); } };
    const bewegen = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch.current) return;
      e.preventDefault();
      const nz = Math.min(ZOOM_MAX, Math.max(1, pinch.current.z * (abstand(e.touches) / pinch.current.d)));
      setZoom(nz);
    };
    const ende = (e: TouchEvent) => { if (e.touches.length < 2) { pinch.current = null; el.classList.remove('pinch'); } };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', bewegen, { passive: false });
    el.addEventListener('touchend', ende);
    el.addEventListener('touchcancel', ende);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', bewegen);
      el.removeEventListener('touchend', ende);
      el.removeEventListener('touchcancel', ende);
    };
  }, []);
  const zRef = useRef(z);
  zRef.current = z;

  return (
    <div className="galerie" style={{ ['--r' as string]: r }}>
      <div className={`galerie-leiste${index === 2 ? ' zeigt-raum' : ''}`} ref={leiste} onScroll={onScroll} aria-roledescription="Karussell" aria-label="Ansichten des Motivs">
        <div className="galerie-folie" aria-label="Motiv">
          <img
            ref={bildRef}
            className={`detail-bild${bildVersteckt ? ' versteckt' : ''}`}
            src={bildGross(m)}
            width={m.w}
            height={m.h}
            alt={m.alt}
            style={{ backgroundImage: `url(${bildKlein(m)})` }}
          />
        </div>
        <div className="galerie-folie folie-rahmen" aria-label={`Mit Rahmen, ${RAHMEN.find((x) => x.id === rahmen)?.name}`}>
          <Gerahmt m={m} rahmen={rahmen} />
        </div>
        <div className="galerie-folie folie-raum" ref={folie} aria-label={`Im Raum: ${raum.name}`}>
          <div className="raum-buehne" style={{ width: buehneB || undefined, transform: `translate(${tx}px, ${ty}px) scale(${z})`, ['--z' as string]: z }}>
            <img className="raum-foto" src={raum.foto} alt="" loading="lazy" />
            {galerie && begleiter.map(({ b, left, bottom, width }, i) => (
              <Link
                key={b.id}
                href={motivPfad(b.slug)}
                className="raum-bild begleiter"
                style={{ left: `${left}%`, bottom: `${bottom}%`, width: `${width}%` }}
                aria-label={`Zu ${b.titel}`}
                onClick={(ev) => { if (onWechsel) { ev.preventDefault(); onWechsel(b); } }}
              >
                <Gerahmt m={b} rahmen={rahmen} klasse="im-raum" />
                <span className="puls" aria-hidden="true" style={{ ['--d' as string]: `${i * 0.45}s` }} />
              </Link>
            ))}
            <div className="raum-bild haupt" style={{ left: `${raum.mitteX}%`, bottom: `${100 - raum.unterkanteY}%`, width: `${raumBreite}%` }}>
              <Gerahmt m={m} rahmen={rahmen} klasse="im-raum" />
            </div>
          </div>
          <div className="raum-wechsel" role="group" aria-label="Raumvarianten">
            <button type="button" aria-label="Vorherige Raumvariante" onClick={() => blaettere(-1)}><Zurueck size={16} /></button>
            <span className="raum-aktuell" aria-live="polite" aria-atomic="true">
              <strong>{raum.name}</strong>
              <small>{gruppe.name} · {auswahl.nr + 1}/{gruppe.varianten.length}</small>
            </span>
            <button type="button" aria-label="Nächste Raumvariante" onClick={() => blaettere(1)}><Zurueck size={16} /></button>
          </div>
          <button className="raum-zoom" onClick={() => setZoom(herangezoomt ? 1 : null)} aria-label={herangezoomt ? 'Ganzen Raum zeigen' : 'Näher ran'}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.6" /><path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /><path d={herangezoomt ? 'M7.5 10.5h6' : 'M7.5 10.5h6M10.5 7.5v6'} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
          <button className="raum-galerie-schalter" aria-pressed={galerie} onClick={() => setGalerie((g) => !g)}>
            {galerie ? 'Nur dieses Bild' : 'Als Galeriewand'}
          </button>
          <span className="raum-mass">{Math.round(wCm)} × {Math.round(hCm)} cm</span>
        </div>
      </div>

      <div className="galerie-steuerung">
        <div className="galerie-tabs" role="tablist">
          {NAMEN.map((n, i) => (
            <button key={n} role="tab" aria-selected={index === i} onClick={() => geheZu(i)}>{n}</button>
          ))}
        </div>
        {index > 0 && (
          <div className="rahmen-wahl" aria-label="Rahmenfarbe">
            {FARBEN.map((f) => (
              <button key={f.id} aria-label={`Rahmen ${f.name}`} aria-pressed={rahmen === f.id} onClick={() => waehle(f.id)}>
                <span className={`rahmen-muster rahmen-${f.id}`} style={{ background: f.farbe }} />
              </button>
            ))}
          </div>
        )}
      </div>
      {index === 2 && (
        <div className="raum-arten" role="group" aria-label="Raumart wählen">
          {RAUMGRUPPEN.map((g, i) => <button key={g.name} type="button" aria-pressed={auswahl.gruppe === i}
            onClick={() => { if (i !== auswahl.gruppe) setAuswahl({ gruppe: i, nr: 0 }); }}>{g.name}</button>)}
        </div>
      )}
    </div>
  );
});

export default MotivGalerie;
