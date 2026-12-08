'use client';
/**
 * Wisch-Galerie im Hauptbild der Motivansicht (erster Vorschlag):
 * 1) Motiv pur  2) mit Rahmen (Farbe wählbar, geteilt mit AR)  3) im Raum (echte Größe, Platzhalter-Raum)
 * Das erste Bild ist zugleich Ziel des Öffnen-Übergangs (ref).
 */
import { forwardRef, useEffect, useRef, useState } from 'react';
import { RAHMEN, type RahmenId } from '@/lib/ar-modell';
import { BILD_KANTE_CM, RAEUME, startRaum } from '@/lib/raeume';
import type { Motiv } from '@/lib/typen';
import Link from 'next/link';
import { aehnliche } from '@/lib/daten';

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

const BEGLEIT_KANTE_CM = 40;
const LUECKE_CM = 10;

const MotivGalerie = forwardRef<HTMLImageElement, { motiv: Motiv; bildVersteckt?: boolean; onWechsel?: (m: Motiv) => void }>(function MotivGalerie({ motiv: m, bildVersteckt, onWechsel }, bildRef) {
  const [index, setIndex] = useState(0);
  const [rahmen, setRahmen] = useState<RahmenId>('schwarz');
  const leiste = useRef<HTMLDivElement>(null);
  const r = m.w / m.h;
  const [raumNr, setRaumNr] = useState(() => startRaum(m.id));
  const raum = RAEUME[raumNr];

  useEffect(() => {
    const g = localStorage.getItem('wc-rahmen');
    if (g && g !== 'ohne' && RAHMEN.some((x) => x.id === g)) setRahmen(g as RahmenId);
  }, []);
  // Neues Motiv: zurück auf Bild 1
  useEffect(() => { leiste.current?.scrollTo({ left: 0 }); setIndex(0); setRaumNr(startRaum(m.id)); }, [m.id]);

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
  const raumBreite = (wCm / raum.wandBreiteCm) * 100;
  const hCm = r >= 1 ? BILD_KANTE_CM / r : BILD_KANTE_CM;
  // Galeriewand (erster Vorschlag): 2 passende Motive links und rechts, mittig zur Bildmitte, antippbar
  const hx = 100 / raum.wandBreiteCm; // % der Bühnenbreite pro cm
  const hy = 100 / (raum.wandBreiteCm * 1.25); // % der Bühnenhöhe pro cm (Bühne 4:5)
  const mitteY = 100 - raum.unterkanteY + (hCm / 2) * hy;
  const begleiter = aehnliche(m).slice(0, 2).map((b, i) => {
    const br = b.w / b.h;
    const bw = br >= 1 ? BEGLEIT_KANTE_CM : BEGLEIT_KANTE_CM * br;
    const bh = br >= 1 ? BEGLEIT_KANTE_CM / br : BEGLEIT_KANTE_CM;
    const seite = i === 0 ? -1 : 1;
    return { b, left: raum.mitteX + seite * (wCm / 2 + LUECKE_CM + bw / 2) * hx, bottom: mitteY - (bh / 2) * hy, width: bw * hx };
  });
  const [galerie, setGalerie] = useState(true);

  return (
    <div className="galerie" style={{ ['--r' as string]: r }}>
      <div className="galerie-leiste" ref={leiste} onScroll={onScroll} aria-roledescription="Karussell" aria-label="Ansichten des Motivs">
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
        <div className="galerie-folie folie-raum" aria-label={`Im Raum: ${raum.name}`}>
          <div className="raum-buehne">
            <img className="raum-foto" src={raum.foto} alt="" loading="lazy" />
            {galerie && begleiter.map(({ b, left, bottom, width }) => (
              <Link
                key={b.id}
                href={`/motiv/${b.slug}/`}
                className="raum-bild begleiter"
                style={{ left: `${left}%`, bottom: `${bottom}%`, width: `${width}%` }}
                aria-label={`Zu ${b.titel}`}
                onClick={(ev) => { if (onWechsel) { ev.preventDefault(); onWechsel(b); } }}
              >
                <Gerahmt m={b} rahmen={rahmen} klasse="im-raum" />
                <span className="puls" aria-hidden="true" />
              </Link>
            ))}
            <div className="raum-bild" style={{ left: `${raum.mitteX}%`, bottom: `${100 - raum.unterkanteY}%`, width: `${raumBreite}%` }}>
              <Gerahmt m={m} rahmen={rahmen} klasse="im-raum" />
            </div>
          </div>
          <button className="raum-wechsel" onClick={() => setRaumNr((n) => (n + 1) % RAEUME.length)} aria-label="Anderen Raum zeigen">
            {raum.name} ↻
          </button>
          <button className="raum-galerie-schalter" aria-pressed={galerie} onClick={() => setGalerie((g) => !g)}>
            {galerie ? 'Nur dieses Bild' : 'Als Galeriewand'}
          </button>
          <span className="raum-mass">{Math.round(wCm)} × {Math.round(r >= 1 ? BILD_KANTE_CM / r : BILD_KANTE_CM)} cm</span>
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
    </div>
  );
});

export default MotivGalerie;
