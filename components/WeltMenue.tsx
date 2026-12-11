'use client';
/**
 * Logo oben links = Menü der Welten (erster Vorschlag, 11.12.2026).
 * Bewusst kein Reiter: Wer über eine Anzeige kommt, sieht erst nur seinen Bereich.
 * Im Menü stehen die Bereiche als kurzes Wort mit Icon, der schöne Name steht im Bereich selbst.
 */
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { WeltSlug } from '@/lib/motor/typen';
import { CLAIM, MARKE, SPAETER, WELTEN } from '@/lib/welten';
import { Anfang, Aufklappen, WeltDraussen, WeltWand, WeltWohnen } from './Icons';

const ICON: Record<string, (p: { size?: number }) => React.ReactElement> = { wand: WeltWand, wohnen: WeltWohnen, draussen: WeltDraussen };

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
        aria-label={`${MARKE}: Bereiche ${offen ? 'schließen' : 'öffnen'}`}
        onClick={() => setOffen((o) => !o)}
      >
        <img src="/logo/kombi.svg" alt="" width={1251} height={116} />
        <span className={`kopf-pfeil${offen ? ' offen' : ''}`}><Aufklappen size={16} /></span>
      </button>
      {offen ? (
        <nav id={id} className="welt-menue" aria-label="Bereiche">
          <p className="welt-menue-claim">{CLAIM}</p>
          <ul>
            {WELTEN.map((w) => {
              const Icon = ICON[w.slug];
              const hier = w.slug === welt;
              return (
                <li key={w.slug}>
                  <Link href={w.pfad} aria-current={hier ? 'page' : undefined} style={{ ['--welt-akzent' as string]: w.akzent }} onClick={() => setOffen(false)}>
                    <span className="welt-icon"><Icon size={22} /></span>
                    <span className="welt-kurz">{w.kurz}</span>
                    {hier ? <span className="welt-hier" aria-label="hier bist du" /> : w.status === 'bald' ? <span className="welt-bald">bald</span> : null}
                  </Link>
                </li>
              );
            })}
            {SPAETER.map((s) => {
              const Icon = ICON[s.icon];
              return (
                <li key={s.kurz} className="welt-spaeter" aria-disabled="true">
                  <span className="welt-icon">{Icon ? <Icon size={22} /> : null}</span>
                  <span className="welt-kurz">{s.kurz}</span>
                  <span className="welt-bald">später</span>
                </li>
              );
            })}
          </ul>
          {onAnfang ? (
            <button type="button" className="welt-menue-zeile" onClick={() => { setOffen(false); onAnfang(); }}>
              <span className="welt-icon"><Anfang size={20} /></span> Zum Anfang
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
