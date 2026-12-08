'use client';
/**
 * VORSCHLAG v0.1: „An meiner Wand ansehen“ (AR) in echter Größe.
 * Zwei Modi: Wandset als ein Objekt, oder Einzelbilder, zwischen denen man VOR dem AR-Start wechselt
 * (Wischen innerhalb der nativen AR-Ansicht ist technisch nicht möglich).
 * Technik: <model-viewer> → iOS Quick Look (USDZ wird automatisch erzeugt), Android WebXR / Scene Viewer.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { baueGlb, type Tafel } from '@/lib/glb';
import { baueUsdz } from '@/lib/usdz';
import type { Anordnung } from '@/lib/wandset';
import type { Motiv } from '@/lib/typen';
import { bildGross, bildKlein } from './MotivDetail';
import { Schliessen } from './Icons';
import QrCode from './QrCode';

type Props = {
  onSchliessen: () => void;
  einzelbilder: Motiv[]; // erstes = vorausgewählt
  wandset?: Anordnung; // falls vorhanden: Modus „Als Set“ möglich
  startModus?: 'set' | 'einzeln';
  startKante?: number;
  startBreite?: number;
};

const KANTEN = [40, 60, 90]; // lange Kante in cm, Einzelbild
const SET_BREITEN = [100, 150, 200]; // Gesamtbreite in cm, Wandset

export function istInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Bytedance|BytedanceWebview|Line\//i.test(navigator.userAgent);
}

export default function ArSheet({ onSchliessen, einzelbilder, wandset, startModus, startKante, startBreite }: Props) {
  const [modus, setModus] = useState<'set' | 'einzeln'>(wandset && startModus !== 'einzeln' ? 'set' : 'einzeln');
  const [auswahl, setAuswahl] = useState(0);
  const [kante, setKante] = useState(startKante && KANTEN.includes(startKante) ? startKante : 60);
  const [setBreite, setSetBreite] = useState(startBreite && SET_BREITEN.includes(startBreite) ? startBreite : 150);
  const [src, setSrc] = useState<string | null>(null);
  const [iosSrc, setIosSrc] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(true);
  const [arMoeglich, setArMoeglich] = useState<boolean | null>(null);
  const mvRef = useRef<HTMLElement & { activateAR?: () => void; canActivateAR?: boolean }>(null);
  const inApp = useMemo(istInAppBrowser, []);
  const istIos = useMemo(() => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)), []);

  useEffect(() => {
    import('@google/model-viewer');
  }, []);

  const motiv = einzelbilder[auswahl];
  // Übergabe Rechner → Handy: Link auf dieselbe Auswahl, öffnet dort direkt die AR-Ansicht
  const handyUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (modus === 'set' && wandset) {
      const ids = einzelbilder.map((m) => m.id.replace('poster-', '')).join('.');
      return `${location.origin}/wandset/?ar=1&m=${ids}&a=${wandset.id}&b=${setBreite}`;
    }
    return `${location.origin}/motiv/${motiv.slug}/?ar=1&g=${kante}`;
  }, [modus, wandset, einzelbilder, setBreite, motiv, kante]);
  const masse = useMemo(() => {
    if (modus === 'set' && wandset) {
      const s = setBreite / wandset.breite;
      return `${Math.round(wandset.breite * s)} × ${Math.round(wandset.hoehe * s)} cm`;
    }
    const r = motiv.w / motiv.h;
    const w = r >= 1 ? kante : Math.round(kante * r);
    const h = r >= 1 ? Math.round(kante / r) : kante;
    return `${w} × ${h} cm`;
  }, [modus, wandset, setBreite, motiv, kante]);

  // Modell bauen, sobald Auswahl oder Größe wechselt
  useEffect(() => {
    let aktiv = true;
    let url: string | null = null;
    setLaedt(true);
    let tafeln: Tafel[];
    if (modus === 'set' && wandset) {
      const s = setBreite / 100 / wandset.breite;
      tafeln = wandset.plaetze.map((p) => ({ bild: bildGross(p.motiv), x: p.x * s, y: (wandset.hoehe - p.y - p.h) * s, w: p.w * s, h: p.h * s }));
    } else {
      const r = motiv.w / motiv.h;
      const w = (r >= 1 ? kante : kante * r) / 100;
      const h = (r >= 1 ? kante / r : kante) / 100;
      tafeln = [{ bild: bildGross(motiv), x: 0, y: 0, w, h }];
    }
    let iosUrl: string | null = null;
    baueGlb(tafeln).then((b) => {
      if (!aktiv) return;
      url = URL.createObjectURL(b);
      setSrc(url);
    });
    // iOS: eigenes USDZ mit Wand-Verankerung
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      setIosSrc(null);
      baueUsdz(tafeln).then((b) => {
        if (!aktiv) return;
        iosUrl = URL.createObjectURL(b);
        setIosSrc(iosUrl);
      }).catch(() => setIosSrc(null));
    }
    return () => {
      aktiv = false;
      if (url) setTimeout(() => URL.revokeObjectURL(url!), 2000);
      if (iosUrl) setTimeout(() => URL.revokeObjectURL(iosUrl!), 2000);
    };
  }, [modus, wandset, setBreite, motiv, kante]);

  useEffect(() => {
    const mv = mvRef.current;
    if (!mv) return;
    const onLoad = () => {
      setLaedt(false);
      setArMoeglich(!!mv.canActivateAR);
    };
    mv.addEventListener('load', onLoad);
    return () => mv.removeEventListener('load', onLoad);
  }, [src]);

  return (
    <>
      <div className="sheet-grund" onClick={onSchliessen} />
      <div className="sheet ar-sheet" role="dialog" aria-modal="true" aria-label="An meiner Wand ansehen">
        <div className="sheet-kopf">
          <h2>An meiner Wand ansehen</h2>
          <button className="icon-knopf ohne-rand" aria-label="Schließen" onClick={onSchliessen}><Schliessen /></button>
        </div>
        <p className="meta">Vorschlag v0.1 · in echter Größe</p>

        {inApp && (
          <div className="hinweis-box">
            <strong>Im Browser öffnen</strong>
            <span>In Instagram und TikTok funktioniert AR nicht. Tippe oben rechts auf ··· und wähle „Im Browser öffnen“ (Safari oder Chrome).</span>
          </div>
        )}

        {wandset && (
          <div className="segment" role="tablist" aria-label="Modus">
            <button role="tab" aria-selected={modus === 'set'} onClick={() => setModus('set')}>Als Wandset</button>
            <button role="tab" aria-selected={modus === 'einzeln'} onClick={() => setModus('einzeln')}>Einzeln</button>
          </div>
        )}

        <div className="ar-vorschau">
          {src && (
            <model-viewer
              ref={mvRef}
              src={src}
              alt="3D-Vorschau in echter Größe"
              ar=""
              ar-modes="webxr quick-look"
              ios-src={iosSrc ?? undefined}
              ar-placement="wall"
              ar-scale="fixed"
              camera-controls=""
              shadow-intensity="0.6"
              environment-image="neutral"
              interaction-prompt="none"
              style={{ width: '100%', height: '100%', background: 'var(--wand)' }}
            >
              <button slot="ar-button" style={{ display: 'none' }} />
            </model-viewer>
          )}
          {laedt && <span className="ar-laedt">Modell wird gebaut …</span>}
        </div>

        {modus === 'einzeln' && einzelbilder.length > 1 && (
          <>
            <p className="ar-label">Bild wählen (vor dem Start wechseln)</p>
            <div className="ar-auswahl">
              {einzelbilder.map((m, i) => (
                <button key={m.id} aria-pressed={i === auswahl} aria-label={m.titel} onClick={() => setAuswahl(i)}>
                  <img src={bildKlein(m)} alt="" />
                </button>
              ))}
            </div>
          </>
        )}

        <p className="ar-label">{modus === 'set' ? 'Breite des Sets' : 'Größe'} · {masse}</p>
        <div className="chips">
          {(modus === 'set' ? SET_BREITEN : KANTEN).map((v) => {
            const aktiv = modus === 'set' ? v === setBreite : v === kante;
            return (
              <button key={v} aria-pressed={aktiv} onClick={() => (modus === 'set' ? setSetBreite(v) : setKante(v))}>
                {modus === 'set' ? `${v} cm breit` : `${v} cm`}
              </button>
            );
          })}
        </div>

        {arMoeglich === false && !inApp ? (
          <div className="qr-uebergabe">
            <QrCode text={handyUrl} />
            <div>
              <strong>Mit dem Handy scannen</strong>
              <p className="meta">Öffnet genau diese Auswahl ({masse}) auf deinem Handy. Dort nur noch auf „An meiner Wand ansehen“ tippen.</p>
            </div>
          </div>
        ) : (
        <button
          className="haendler ar-start"
          disabled={laedt || inApp || arMoeglich === false || (istIos && !iosSrc)}
          onClick={() => mvRef.current?.activateAR?.()}
        >
          An meiner Wand ansehen
        </button>
        )}
        <p className="anzeige">
          {istIos
            ? 'So geht’s: Kamera auf eine freie Wand richten und das Handy langsam hin und her bewegen, bis die Wand erkannt ist. Das Bild hängt sich dann an die Stelle, auf die du schaust. Mit einem Finger verschieben, mit zwei Fingern drehen.'
            : 'So geht’s: Kamera auf eine freie Wand richten und langsam bewegen, bis die Wand erkannt ist. Antippen setzt das Bild, ziehen verschiebt es, zwei Finger drehen.'}
        </p>
      </div>
    </>
  );
}
