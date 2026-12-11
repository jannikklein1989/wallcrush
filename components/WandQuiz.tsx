'use client';
/**
 * Wand-Quiz (erster Vorschlag): 4 Bildfragen → Stilwelt + fertiges Wandset, teilbar per ?ergebnis=slug.
 * Fragen, Zuordnung und Ergebnistexte: lib/quiz.ts
 */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { MOTIVE, stilName } from '@/lib/daten';
import type { Motiv } from '@/lib/typen';
import { ERGEBNISSE, FRAGEN, auswerten } from '@/lib/quiz';
import { setLink } from '@/lib/drop';
import { anordnungen } from '@/lib/wandset';
import { Buehne } from './WandsetAnsicht';
import { Teilen, Zurueck } from './Icons';
import { zeigeToast } from './speicher';
import { QUIZ_PFAD, WAND_PFAD, stilPfad } from '@/lib/welten/pfade';

export default function WandQuiz() {
  const [antworten, setAntworten] = useState<string[]>([]);
  const [ergebnis, setErgebnis] = useState<string | null>(null);
  const [geteilt, setGeteilt] = useState(false); // per Link geöffnet

  useEffect(() => {
    const e = new URLSearchParams(location.search).get('ergebnis');
    if (e && ERGEBNISSE[e]) { setErgebnis(e); setGeteilt(true); }
  }, []);

  const waehle = (stil: string) => {
    const neu = [...antworten, stil];
    setAntworten(neu);
    if (neu.length === FRAGEN.length) {
      const e = auswerten(neu);
      setErgebnis(e);
      history.replaceState(null, '', `?ergebnis=${e}`);
    }
  };
  const nochmal = () => { setAntworten([]); setErgebnis(null); setGeteilt(false); history.replaceState(null, '', location.pathname); };

  const kopf = (
    <header className="detail-kopf">
      {antworten.length > 0 && !ergebnis ? (
        <button className="icon-knopf ohne-rand" aria-label="Eine Frage zurück" onClick={() => setAntworten((a) => a.slice(0, -1))}><Zurueck /></button>
      ) : (
        <Link className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" href={WAND_PFAD}><Zurueck /></Link>
      )}
      <span className="url">Wand-Quiz</span>
      <span />
    </header>
  );

  if (ergebnis) return <><div className="quiz-seite">{kopf}<Ergebnis stil={ergebnis} geteilt={geteilt} nochmal={nochmal} /></div></>;

  const i = antworten.length;
  const f = FRAGEN[i];
  return (
    <div className="quiz-seite">
      {kopf}
      <div className="quiz-inhalt">
        <div className="quiz-fortschritt" aria-label={`Frage ${i + 1} von ${FRAGEN.length}`}>
          {FRAGEN.map((_, k) => <span key={k} className={k < i ? 'fertig' : k === i ? 'aktiv' : ''} />)}
        </div>
        <p className="etikett quiz-nr">Frage {i + 1} von {FRAGEN.length}</p>
        <h1 className="quiz-frage">{f.frage}</h1>
        <div className={`quiz-optionen art-${f.art}`} key={i}>
          {f.optionen.map((o, k) => (
            <button key={o.label} className="quiz-option" style={{ animationDelay: `${k * 60}ms` }} onClick={() => waehle(o.stil)}>
              {o.bild && <img src={o.bild} alt="" loading={i === 0 ? 'eager' : 'lazy'} />}
              {o.farben && (
                <span className="quiz-palette" aria-hidden="true">
                  {o.farben.map((c) => <span key={c} style={{ background: c }} />)}
                </span>
              )}
              <span className="quiz-label">{o.label}</span>
            </button>
          ))}
        </div>
        <p className="meta quiz-hinweis">Kein Konto, keine Mail. Dauert 20 Sekunden.</p>
      </div>
    </div>
  );
}

function Ergebnis({ stil, geteilt, nochmal }: { stil: string; geteilt: boolean; nochmal: () => void }) {
  const e = ERGEBNISSE[stil];
  const motive = useMemo(() => e.set.map((id) => MOTIVE.find((m) => m.id === id)).filter(Boolean) as Motiv[], [e]);
  const a = useMemo(() => anordnungen(motive).find((x) => x.id === e.anordnung) ?? anordnungen(motive)[0], [motive, e]);

  const teilen = async () => {
    const url = `${location.origin}${QUIZ_PFAD}?ergebnis=${stil}`;
    const text = `Mein Wandtyp: ${e.typ} (${stilName(stil)}). Und deiner?`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Livingcrush Wand-Quiz', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      zeigeToast('Link kopiert');
    } catch { /* abgebrochen */ }
  };

  return (
    <div className="quiz-inhalt quiz-ergebnis">
      <p className="etikett quiz-nr">{geteilt ? 'Wandtyp' : 'Dein Wandtyp'} · {stilName(stil)}</p>
      <h1 className="quiz-frage">{e.typ}</h1>
      <p className="quiz-text">{e.text}</p>
      <div className="quiz-set">{a && <Buehne a={a} />}</div>
      <div className="quiz-knoepfe">
        <Link className="haendler" href={setLink(e.set, e.anordnung, 'quiz') + `&s=${stil}`}>Als Wandset ansehen</Link>
        <Link className="knopf-sekundaer" href={stilPfad(stil)}>{stilName(stil)} an der Wand erkunden</Link>
        {geteilt ? (
          <button className="link-knopf" onClick={nochmal}>Quiz selbst machen</button>
        ) : (
          <div className="quiz-zeile">
            <button className="knopf-sekundaer" onClick={teilen}><Teilen size={18} /> Ergebnis teilen</button>
            <button className="link-knopf" onClick={nochmal}>Nochmal</button>
          </div>
        )}
      </div>
    </div>
  );
}
