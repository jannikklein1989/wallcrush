'use client';
/**
 * Was die Welt „An der Wand“ über den Motor hinaus mitbringt:
 * Motivansicht (mit AR, Magnetaufhängung), Leiste unten (Drop, Quiz, Kamera, Zufall), Wandset.
 */
import Link from 'next/link';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { DROP, dropLink } from '@/lib/drop';
import type { Teil } from '@/lib/motor/typen';
import type { Motiv } from '@/lib/typen';
import { QUIZ_PFAD, WANDSET_PFAD, WAND_TEILE } from '@/lib/welten/wand';
import ArSheet from '../ArSheet';
import { Drop, Foto, Quiz, Wandset, Zufall } from '../Icons';
import MotivDetail from '../MotivDetail';
import type { DetailProps, Erweiterung, LeisteProps } from './typen';

// Poster sind Teil und Motiv zugleich (gleiche Felder plus Stilwelt und Format)
const alsMotiv = (t: Teil) => t as Teil & Motiv;
const alsTeil = (m: Motiv) => WAND_TEILE.find((t) => t.id === m.id)!;

const Detail = forwardRef<HTMLImageElement, DetailProps>(function WandDetail({ teil, onWechsel, onAnker, istAnker: _istAnker, ...rest }, ref) {
  return (
    <MotivDetail
      ref={ref}
      motiv={alsMotiv(teil)}
      onWechsel={onWechsel ? (m) => onWechsel(alsTeil(m)) : undefined}
      onAnker={onAnker ? () => onAnker(teil) : undefined}
      {...rest}
    />
  );
});

function Leiste({ mitteTeil, gemerkt, zufall, ruhig }: LeisteProps) {
  const [kamera, setKamera] = useState<Motiv[] | null>(null);

  // Hinweis: Wandset / AR (Vorschlag). Ab 10 Favoriten oder nach 60 s (ab 2 Favoriten), einmal pro Sitzung.
  const [angebot, setAngebot] = useState(false);
  const anzahl = useRef(0);
  anzahl.current = gemerkt.length;
  useEffect(() => {
    const schonGezeigt = () => { try { return !!sessionStorage.getItem('wc-angebot'); } catch { return false; } };
    if (schonGezeigt()) return;
    if (gemerkt.length >= 10) setAngebot(true);
    const t = setTimeout(() => { if (anzahl.current >= 2 && !schonGezeigt()) setAngebot(true); }, 60000);
    return () => clearTimeout(t);
  }, [gemerkt.length]);
  const angebotWeg = () => { setAngebot(false); try { sessionStorage.setItem('wc-angebot', '1'); } catch {} };

  const kameraOeffnen = () => {
    const m = alsMotiv(mitteTeil());
    setKamera([m, ...gemerkt.filter((t) => t.id !== m.id).map(alsMotiv)]);
  };

  return (
    <>
      <nav className="wand-leiste glas" aria-label="Entdecken">
        <Link href={dropLink()} aria-label={`Drop der Woche, KW ${DROP.kw}`} title="Drop der Woche"><Drop size={24} /><span className="neu-punkt" aria-hidden="true" /></Link>
        <Link href={QUIZ_PFAD} aria-label="Wand-Quiz: Welcher Wandtyp bist du?" title="Wand-Quiz"><Quiz size={24} /></Link>
        <button onClick={kameraOeffnen} aria-label="Bild in der Mitte an deiner Wand ansehen (Kamera)" title="An meiner Wand ansehen"><Foto size={24} /></button>
        <button onClick={zufall} aria-label="Überrasch mich: zufälliges Motiv" title="Überrasch mich"><Zufall size={24} /></button>
      </nav>
      {kamera ? <ArSheet onSchliessen={() => setKamera(null)} einzelbilder={kamera} startModus="einzeln" /> : null}
      {angebot && ruhig ? (
        <div className="angebot" role="status">
          <p>Aus deinen Favoriten ein Wandset bauen oder an deiner Wand in AR ansehen?</p>
          <div className="zeile">
            <Link href={WANDSET_PFAD} onClick={angebotWeg}>Wandset bauen</Link>
            <button onClick={angebotWeg}>Später</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function MerkFuss({ gemerkt }: { gemerkt: Teil[] }) {
  const zuWenig = gemerkt.length < 2;
  return (
    <>
      <Link className="knopf-sekundaer" href={WANDSET_PFAD} aria-disabled={zuWenig} style={zuWenig ? { opacity: 0.45, pointerEvents: 'none' } : undefined}>
        <Wandset size={20} /> Als Wandset ansehen{gemerkt.length > 5 ? ' (die letzten 5)' : ''}
      </Link>
      {zuWenig ? <p className="meta">Ab 2 gemerkten Motiven</p> : null}
    </>
  );
}

export const WAND_ERWEITERUNG: Erweiterung = { Detail, Leiste, MerkFuss };
