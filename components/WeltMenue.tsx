'use client';
/**
 * Logo oben links = Menü der Welten (11.12.2026, neu gestaltet 16.12.2026).
 * Das Logo zeigt die Wortmarke der Welt, in der man gerade ist (wallcrush, livingcrush …).
 * Im Menü: Übersicht (Startseite mit dem Canvas), alle Welten als Wortmarke auf ihrer Farbe, später geplante Welten blass.
 */
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { WeltSlug } from '@/lib/motor/typen';
import { CLAIM, MARKE, SPAETER, WELTEN } from '@/lib/welten';
import { START_PFAD } from '@/lib/welten/pfade';
import { Anfang, Aufklappen } from './Icons';

type Props = {
  welt: WeltSlug;
  /** Auf der Wand: gleitet zum Anfang zurück. */
  onAnfang?: () => void;
};

export default function WeltMenue({ welt, onAnfang }: Props) {
  const [offen, setOffen] = useState(false);
  const halter = useRef<HTMLDivElement>(null);
  const knopf = useRef<HTMLButtonElement>(null);
  const id = useId();
  const hier = WELTEN.find((w) => w.slug === welt)!;

  useEffect(() => {
    if (!offen) return;
    const daneben = (e: PointerEvent) => { if (!halter.current?.contains(e.target as Node)) setOffen(false); };
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOffen(false); knopf.current?.focus(); } };
    document.addEventListener('pointerdown', daneben, true);
    window.addEventListener('keydown', taste);
    return () => {
      document.removeEventListener('pointerdown', daneben, true);
      window.removeEventListener('keydown', taste);
    };
  }, [offen]);

  return (
    <div className="welt-kopf" ref={halter}>
      <button
        ref={knopf}
        type="button"
        className="kopf-logo glas"
        aria-expanded={offen}
        aria-controls={id}
        aria-label={`${hier.marke.wort} (${MARKE}): Bereiche ${offen ? 'schließen' : 'öffnen'}`}
        onClick={() => setOffen((o) => !o)}
      >
        <img src={hier.marke.logo} alt="" />
        <span className={`kopf-pfeil${offen ? ' offen' : ''}`}><Aufklappen size={16} /></span>
      </button>
      {offen ? (
        <nav id={id} className="welt-menue" aria-label="Bereiche">
          <p className="welt-menue-claim">{CLAIM}</p>
          <ul>
            <li>
              <Link href={START_PFAD} className="welt-zeile uebersicht" onClick={() => setOffen(false)}>
                <span className="welt-kurz">Übersicht</span>
                <span className="welt-wann">So funktioniert’s</span>
              </Link>
            </li>
            {WELTEN.map((w) => (
              <li key={w.slug}>
                <Link
                  href={w.pfad}
                  className="welt-zeile"
                  aria-current={w.slug === welt ? 'page' : undefined}
                  style={{ ['--zeile' as string]: w.marke.farbe }}
                  onClick={() => setOffen(false)}
                >
                  <img src={w.marke.logo} alt={w.marke.wort} />
                  <span className="welt-wann">{w.kurz}</span>
                </Link>
              </li>
            ))}
            {SPAETER.map((s) => (
              <li key={s.kurz}>
                <Link href={s.pfad} className="welt-zeile spaeter" style={{ ['--zeile' as string]: '#102c45' }} onClick={() => setOffen(false)}>
                  <img src={s.logo} alt={s.name} />
                  <span className="welt-wann">{s.wann}</span>
                </Link>
              </li>
            ))}
          </ul>
          {onAnfang ? (
            <button type="button" className="welt-menue-zeile" onClick={() => { setOffen(false); onAnfang(); }}>
              <span className="welt-icon"><Anfang size={20} /></span> Zum Anfang der Wand
            </button>
          ) : null}
          <p className="welt-menue-fuss">
            <Link href="/impressum/">Impressum</Link> · <Link href="/datenschutz/">Datenschutz</Link>
          </p>
        </nav>
      ) : null}
    </div>
  );
}
