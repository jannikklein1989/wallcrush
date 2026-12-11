'use client';
import Link from 'next/link';
import { forwardRef, useEffect, useState } from 'react';
import { MOTIVE } from '@/lib/daten';
import ArSheet from './ArSheet';
import TrustIcons from './TrustIcons';
import BesuchSpruch from './BesuchSpruch';
import MotivGalerie from './MotivGalerie';
import BeliebtEtikett from './BeliebtEtikett';
import MagnetShop from './MagnetShop';
import { beliebtIn } from '@/lib/beliebt';
import { abPreis, formatPreis, formatStand, PREIS_STAND, PREISE_PLATZHALTER } from '@/lib/angebote';
import { aehnliche, stilName } from '@/lib/daten';
import type { Motiv } from '@/lib/typen';
import { MARKE } from '@/lib/welten';
import { WAND_PFAD, motivPfad } from '@/lib/welten/pfade';
import { AR, Extern, Herz, Sortieren, Teilen, Zurueck } from './Icons';
import { useMerkliste, zeigeToast } from './speicher';

type Props = {
  motiv: Motiv;
  /** Im Overlay: schließt zur Wand. Ohne: Link auf die Wand. */
  onZurueck?: () => void;
  /** Im Overlay: tauscht das Motiv in der offenen Ansicht. Ohne: normaler Link. */
  onWechsel?: (m: Motiv) => void;
  /** Im Overlay: Wand nach diesem Motiv sortieren (Kombi-Wand). Ohne: Link auf die sortierte Wand. */
  onAnker?: () => void;
  bildVersteckt?: boolean;
  blass?: boolean;
};

export const bildGross = (m: Motiv) => `/motive/gross/${m.id}.webp`;
export const bildKlein = (m: Motiv) => `/motive/klein/${m.id}.webp`;

async function teilen(m: Motiv) {
  const url = `${location.origin}${motivPfad(m.slug)}`;
  const kurz = `${location.host}${motivPfad(m.slug).replace(/\/$/, '')}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: `${m.titel} · ${MARKE}`, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    zeigeToast(`Link kopiert: ${kurz}`);
  } catch {
    zeigeToast(kurz, 4000);
  }
}

const MotivDetail = forwardRef<HTMLImageElement, Props>(function MotivDetail(
  { motiv: m, onZurueck, onWechsel, onAnker, bildVersteckt, blass },
  bildRef,
) {
  const { istGemerkt, umschalten } = useMerkliste();
  const gemerkt = istGemerkt(m.id);
  const liste = aehnliche(m);
  const { ids } = useMerkliste();
  const [ar, setAr] = useState(false);
  const [startKante, setStartKante] = useState<number | undefined>();
  // QR-Übergabe vom Rechner: ?ar=1&g=60 öffnet direkt die AR-Ansicht (nur als eigene Seite)
  useEffect(() => {
    if (onZurueck) return;
    const q = new URLSearchParams(location.search);
    if (q.get('ar') === '1') {
      setStartKante(Number(q.get('g')) || undefined);
      setAr(true);
    }
  }, [onZurueck]);
  const favoriten = ids.filter((id) => id !== m.id).map((id) => MOTIVE.find((x) => x.id === id)).filter(Boolean) as Motiv[];

  return (
    <div className="detail">
      <header className="detail-kopf">
        {onZurueck ? (
          <button className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" onClick={onZurueck} data-autofokus>
            <Zurueck />
          </button>
        ) : (
          <Link className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" href={`${WAND_PFAD}?teil=${m.slug}`}>
            <Zurueck />
          </Link>
        )}
      </header>

      <div className={`detail-raster wechsel${blass ? ' blass' : ''}`}>
        <div className="detail-bild-wrap">
          <MotivGalerie ref={bildRef} motiv={m} bildVersteckt={bildVersteckt} onWechsel={onWechsel} />
        </div>

        <div className="detail-text">
          {beliebtIn(m.id) && <BeliebtEtikett stadt={beliebtIn(m.id)!} />}
          <h1 className="detail-titel">{m.titel}</h1>
          <p className="meta etikett">
            {stilName(m.stil)} · {m.format} · Beispielmotiv
          </p>
          {(() => {
            const a = abPreis(m.id);
            if (!a) return null;
            return (
              <div className="preis">
                <p className="preis-wert"><span>ab</span> {formatPreis(a.abPreis)}</p>
                <p className="preis-hinweis">
                  Preis beim Händler kann abweichen · Stand: {formatStand(PREIS_STAND)}
                  {PREISE_PLATZHALTER && <span className="preis-demo"> · Demo-Preis</span>}
                </p>
              </div>
            );
          })()}

          <div className="aktionen">
            <a
              className="haendler"
              href="#demo-haendler"
              rel="sponsored noopener"
              onClick={(e) => {
                e.preventDefault();
                zeigeToast('Demo-Link: Hier geht es später zum Händler.', 3000);
              }}
            >
              Zum Händler <Extern size={18} />
            </a>
            <button
              className="icon-knopf"
              aria-label="Merken"
              aria-pressed={gemerkt}
              onClick={() => zeigeToast(umschalten(m.id) ? 'Gemerkt' : 'Aus der Merkliste entfernt')}
            >
              <Herz voll={gemerkt} />
            </button>
            <button className="icon-knopf" aria-label="Teilen" onClick={() => teilen(m)}>
              <Teilen />
            </button>
          </div>
          <p className="anzeige">Anzeige · Demo-Link</p>
          <TrustIcons motiv={m} />
          <BesuchSpruch motiv={m} />
          <button className="knopf-ar" onClick={() => setAr(true)}><AR size={22} /> An meiner Wand ansehen</button>
          <MagnetShop />
          {ar && <ArSheet onSchliessen={() => setAr(false)} einzelbilder={[m, ...favoriten]} startModus="einzeln" startKante={startKante} />}

          <section className="aehnlich" aria-labelledby="aehnlich-titel">
            <h2 id="aehnlich-titel">Visuell ähnlich</h2>
            <p className="meta">Vorerst aus derselben und benachbarten Stilwelten</p>
            <div className="aehnlich-raster">
              {liste.map((a) => (
                <Link
                  key={a.id}
                  href={motivPfad(a.slug)}
                  aria-label={`${a.titel}, ${stilName(a.stil)}`}
                  onClick={(e) => {
                    if (onWechsel) {
                      e.preventDefault();
                      onWechsel(a);
                    }
                  }}
                >
                  <img src={bildKlein(a)} alt="" width={a.w} height={a.h} loading="lazy" style={{ aspectRatio: `${a.w} / ${a.h}` }} />
                </Link>
              ))}
            </div>
            {/* Erster Vorschlag (11.12.): gleiche Mechanik wie die Kombi-Wand im Wohnzimmer */}
            {onAnker ? (
              <button className="knopf-sekundaer knopf-anker" onClick={onAnker}><Sortieren size={20} /> Wand danach sortieren</button>
            ) : (
              <Link className="knopf-sekundaer knopf-anker" href={`${WAND_PFAD}?anker=${m.slug}`}><Sortieren size={20} /> Wand danach sortieren</Link>
            )}
            <p className="meta">Die ganze Wand ordnet sich um dieses Motiv: Was farblich und im Stil passt, rückt nah heran.</p>
          </section>

          <footer className="detail-fuss">
            <Link href="/impressum/">Impressum</Link>
            <Link href="/datenschutz/">Datenschutz</Link>
          </footer>
        </div>
      </div>
    </div>
  );
});

export default MotivDetail;
