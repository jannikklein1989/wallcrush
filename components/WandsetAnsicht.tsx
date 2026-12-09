'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MOTIVE, stilName } from '@/lib/daten';
import type { Motiv } from '@/lib/typen';
import { anordnungen, type Anordnung } from '@/lib/wandset';
import ArSheet from './ArSheet';
import FotoWand from './FotoWand';
import { bildGross as bildG } from './MotivDetail';
import { AR, Extern, Zurueck } from './Icons';
import { bildGross, bildKlein } from './MotivDetail';
import { useMerkliste, zeigeToast } from './speicher';
import { DROP } from '@/lib/drop';
import { ERGEBNISSE } from '@/lib/quiz';

const MAX = 5;

export function Buehne({ a }: { a: Anordnung }) {
  const ref = useRef<HTMLDivElement>(null);
  const [g, setG] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setG({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const rand = Math.min(g.w, g.h) * 0.14;
  const s = g.w ? Math.min((g.w - 2 * rand) / a.breite, (g.h - 2 * rand) / a.hoehe) : 0;
  const ox = (g.w - a.breite * s) / 2, oy = (g.h - a.hoehe * s) / 2;
  return (
    <div className="wandset-wand" ref={ref}>
      {s > 0 && a.plaetze.map((p) => (
        <div key={p.motiv.id} className="bild" style={{ left: ox + p.x * s, top: oy + p.y * s, width: p.w * s, height: p.h * s }}>
          <img src={p.w * s > 220 ? bildGross(p.motiv) : bildKlein(p.motiv)} alt={p.motiv.alt} />
        </div>
      ))}
    </div>
  );
}

export default function WandsetAnsicht() {
  const { ids } = useMerkliste();
  const [bereit, setBereit] = useState(false);
  useEffect(() => setBereit(true), []);
  // QR-Übergabe vom Rechner: ?ar=1&m=24.29.17&a=salon&b=150 bringt die Auswahl mit
  const [uebergabe, setUebergabe] = useState<{ ids: string[]; a?: string; b?: number; von?: string; s?: string } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const m = q.get('m');
    if (m) setUebergabe({ ids: m.split('.').map((x) => `poster-${x.padStart(2, '0')}`), a: q.get('a') ?? undefined, b: Number(q.get('b')) || undefined, von: q.get('von') ?? undefined, s: q.get('s') ?? undefined });
  }, []);
  const quelle = uebergabe?.ids ?? ids;
  const motive = useMemo(
    () => quelle.map((id) => MOTIVE.find((m) => m.id === id)).filter(Boolean).slice(0, MAX) as Motiv[],
    [quelle.join(',')], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const liste = useMemo(() => anordnungen(motive), [motive]);
  const [aktiv, setAktiv] = useState(0);
  const [ar, setAr] = useState(false);
  const [fotoWand, setFotoWand] = useState(false);
  const buehneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!uebergabe || !liste.length) return;
    const i = Math.max(0, liste.findIndex((x) => x.id === uebergabe.a));
    setAktiv(i);
    requestAnimationFrame(() => buehneRef.current?.scrollTo({ left: i * buehneRef.current.clientWidth }));
    if (new URLSearchParams(location.search).get('ar') === '1') setAr(true);
  }, [uebergabe, liste.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const quiz = uebergabe?.von === 'quiz' && uebergabe.s ? ERGEBNISSE[uebergabe.s] : undefined;
  const kopfTitel = uebergabe?.von === 'drop' ? `Drop der Woche · KW ${DROP.kw}` : quiz ? `Dein Quiz-Set: ${quiz.typ}` : 'Dein Wandset';

  const onScroll = () => {
    const el = buehneRef.current;
    if (el) setAktiv(Math.round(el.scrollLeft / el.clientWidth));
  };
  const geheZu = (i: number) => buehneRef.current?.scrollTo({ left: i * buehneRef.current.clientWidth, behavior: 'smooth' });

  return (
    <div className="wandset-seite">
      <header className="detail-kopf">
        <Link className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" href="/"><Zurueck /></Link>
        <span className="url">{kopfTitel}</span>
        <span />
      </header>

      {bereit && motive.length < 2 ? (
        <div className="wandset-info">
          <h1 className="detail-titel">Dein Wandset</h1>
          <p>Merke dir mindestens zwei Motive mit dem Herz. Dann stellen wir sie hier als kleine Galeriewand zusammen.</p>
          <Link className="haendler" href="/" style={{ marginTop: 16, display: 'flex' }}>Zur Wand</Link>
        </div>
      ) : (
        <>
          <div className="wandset-buehne" ref={buehneRef} onScroll={onScroll} aria-roledescription="Karussell" aria-label="Anordnungen">
            {liste.map((a, i) => (
              <div className="wandset-folie" key={a.id} aria-label={`${a.name}, ${i + 1} von ${liste.length}`} role="group">
                <Buehne a={a} />
              </div>
            ))}
          </div>
          {liste.length > 1 && (
            <div className="wandset-punkte">
              {liste.map((a, i) => (
                <button key={a.id} aria-label={a.name} aria-current={i === aktiv} onClick={() => geheZu(i)}><span /></button>
              ))}
            </div>
          )}

          <div className="wandset-info">
            {uebergabe?.von === 'drop' && (
              <div className="drop-kopf">
                <p className="etikett drop-marke">Drop der Woche · KW {DROP.kw} · {DROP.zeitraum}</p>
                <h1 className="detail-titel">{DROP.name}</h1>
                <p>{DROP.text}</p>
                <p className="meta">Kuratiert von Wallcrush · Anordnung: {liste[aktiv]?.name}</p>
              </div>
            )}
            {quiz && (
              <div className="drop-kopf">
                <p className="etikett drop-marke">Dein Quiz-Ergebnis</p>
                <h1 className="detail-titel">{quiz.typ}</h1>
                <p className="meta">Anordnung: {liste[aktiv]?.name} · <Link href={`/quiz/?ergebnis=${uebergabe?.s}`}>zum Ergebnis</Link></p>
              </div>
            )}
            {!uebergabe?.von && <h1 className="detail-titel">{liste[aktiv]?.name ?? 'Dein Wandset'}</h1>}
            <p className="meta">
              {motive.length} Motive · Wischen für weitere Anordnungen
              {!uebergabe && ids.length > MAX ? ` · die ${MAX} zuletzt gemerkten` : ''}
            </p>
            <button className="knopf-sekundaer" onClick={() => setAr(true)} disabled={!liste.length}><AR size={20} /> An meiner Wand ansehen</button>
            <button className="link-knopf" onClick={() => setFotoWand(true)} disabled={!liste.length}>Oder: mit einem Foto deiner Wand ausprobieren</button>

            <h2 className="abschnitt-titel" style={{ fontSize: 17, lineHeight: '24px', margin: '32px 0 0' }}>Im Set</h2>
            <ul className="wandset-liste">
              {motive.map((m) => (
                <li key={m.id}>
                  <Link href={`/motiv/${m.slug}/`}><img src={bildKlein(m)} alt="" width={m.w} height={m.h} /></Link>
                  <div>
                    <h3>{m.titel}</h3>
                    <p className="meta etikett" style={{ margin: 0 }}>{stilName(m.stil)} · {m.format}</p>
                    <a className="haendler" href="#demo-haendler" rel="sponsored noopener" onClick={(e) => { e.preventDefault(); zeigeToast('Demo-Link: Hier geht es später zum Händler.', 3000); }}>
                      Zum Händler <Extern size={16} />
                    </a>
                    <p className="anzeige" style={{ marginTop: 4 }}>Anzeige · Demo-Link</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {ar && liste[aktiv] && (
        <ArSheet onSchliessen={() => setAr(false)} einzelbilder={motive} wandset={liste[aktiv]} startModus="set" startBreite={uebergabe?.b} />
      )}
      {fotoWand && liste[aktiv] && (
        <FotoWand einzelbilder={motive} wandset={liste[aktiv]} startModus="set" bild={bildG} onSchliessen={() => setFotoWand(false)} />
      )}
    </div>
  );
}
