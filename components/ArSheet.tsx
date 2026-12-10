'use client';
/**
 * VORSCHLAG: „An meiner Wand ansehen“ (AR) in echter Größe. Stand 10.12.2026.
 * Wege je Gerät:
 *  - Android (Chrome): eigene AR-Ansicht components/WandAr.tsx (WebXR) mit Zielkreis, „Hier aufhängen“,
 *    Verankerung und Verschieben. Startet sie nicht, öffnen Einzelbilder Googles AR-Ansicht (Scene Viewer).
 *  - iPhone/iPad: Apple Quick Look über <model-viewer> mit eigenem USDZ (lib/ar-modell.ts). Safari kennt kein WebXR.
 *  - Rechner: QR-Code zur Übergabe ans Handy.
 * Zwei Modi: Wandset als ein Objekt oder Einzelbilder.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { baueGlb, baueUsdz, RAHMEN, tafelnEinzel, tafelnSet, type RahmenId, type Tafel } from '@/lib/ar-modell';
import type { Anordnung } from '@/lib/wandset';
import type { Motiv } from '@/lib/typen';
import { bildGross, bildKlein } from './MotivDetail';
import { Schliessen } from './Icons';
import QrCode from './QrCode';
import WandAr, { type WandArHandle } from './WandAr';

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
  const [rahmen, setRahmen] = useState<RahmenId>('ohne');
  // Rahmenwahl merken und aus der QR-Übergabe (?r=) übernehmen
  useEffect(() => {
    const r = new URLSearchParams(location.search).get('r') ?? localStorage.getItem('wc-rahmen');
    if (r && RAHMEN.some((x) => x.id === r)) setRahmen(r as RahmenId);
  }, []);
  const waehleRahmen = (r: RahmenId) => { setRahmen(r); try { localStorage.setItem('wc-rahmen', r); } catch {} };
  const [src, setSrc] = useState<string | null>(null);
  const [iosSrc, setIosSrc] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(true);
  const [arMoeglich, setArMoeglich] = useState<boolean | null>(null);
  const [svFehler, setSvFehler] = useState(false);
  // Diagnose: ?debug=ar an die Adresse hängen, dann steht unten im Sheet, welcher Weg gewählt wurde und warum
  const [diag, setDiag] = useState<string[] | null>(null);
  const log = (z: string) => setDiag((d) => (d ? [...d.slice(-40), `${new Date().toLocaleTimeString('de-DE')} ${z}`] : d));
  const mvRef = useRef<HTMLElement & { activateAR?: () => void; canActivateAR?: boolean }>(null);
  const inApp = useMemo(istInAppBrowser, []);
  // Handy/Tablet erkennen: QR-Übergabe gibt es nur am Rechner
  const istMobil = useMemo(() => typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia('(pointer: coarse)').matches)), []);
  const istAndroid = useMemo(() => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) && !/Firefox/i.test(navigator.userAgent), []);
  const istIos = useMemo(() => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)), []);

  useEffect(() => {
    import('@google/model-viewer');
  }, []);

  const motiv = einzelbilder[auswahl];
  const istSet = modus === 'set' && !!wandset;
  // Android: 1) eigene AR-Ansicht (WebXR), 2) Einzelbild: Googles AR-Ansicht mit vorab erzeugtem Modell
  const wandAr = useRef<WandArHandle>(null);
  const [xrOk, setXrOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!istAndroid) return;
    const nx = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!nx) { setXrOk(false); return; }
    nx.isSessionSupported('immersive-ar').then(setXrOk).catch(() => setXrOk(false));
  }, [istAndroid]);
  const weg: 'inapp' | 'quicklook' | 'webxr' | 'sceneviewer' | 'keins' | 'qr' =
    inApp ? 'inapp'
    : istIos ? 'quicklook'
    : istAndroid ? (xrOk !== false ? 'webxr' : istSet ? 'keins' : 'sceneviewer')
    : istMobil ? 'keins'
    : 'qr';
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get('arfehler') === '1') setSvFehler(true);
    if (q.get('debug') === 'ar') {
      const nx = (navigator as Navigator & { xr?: XRSystem }).xr;
      setDiag([`UA: ${navigator.userAgent}`, `navigator.xr: ${nx ? 'ja' : 'nein'}`]);
      nx?.isSessionSupported('immersive-ar').then((v) => log(`WebXR immersive-ar: ${v}`)).catch((e) => log(`WebXR-Prüfung Fehler: ${e}`));
    }
  }, []);
  const sceneViewerStarten = () => {
    const datei = new URL(`/ar/${motiv.id}-${kante}-${rahmen}.glb`, location.href).href;
    const zurueck = new URL(location.href);
    zurueck.hash = '';
    zurueck.searchParams.set('arfehler', '1');
    if (zurueck.pathname.startsWith('/motiv/')) { zurueck.searchParams.set('ar', '1'); zurueck.searchParams.set('g', String(kante)); zurueck.searchParams.set('r', rahmen); }
    const p = new URLSearchParams({ file: datei, mode: 'ar_preferred', resizable: 'false', enable_vertical_placement: 'true', disable_occlusion: 'true', title: motiv.titel });
    log(`Scene Viewer: ${datei}`);
    location.href = `intent://arvr.google.com/scene-viewer/1.2?${p.toString()}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(zurueck.href)};end;`;
  };
  const [startet, setStartet] = useState(false);
  const [kameraZu, setKameraZu] = useState(false);
  const androidStarten = async () => {
    if (startet) return;
    if (weg === 'webxr' && wandAr.current) {
      log('Eigene AR-Ansicht (WebXR) starten');
      setStartet(true);
      setKameraZu(false);
      const ok = await wandAr.current.start({ auswahl, kante, setBreite, rahmen }).catch((e) => { log(`Start-Fehler: ${e}`); return false as const; });
      setStartet(false);
      if (ok === true) return;
      // Abgelehnter Kamerazugriff ist kein Gerätefehler: erklären statt auf Googles Ansicht auszuweichen
      if (ok === 'verboten') { setKameraZu(true); return; }
      log('WebXR ging nicht, Rückfall');
      setXrOk(false);
      if (istSet) return;
    }
    if (!istSet) sceneViewerStarten();
  };
  const starten = () => {
    if (istAndroid) { androidStarten(); return; }
    log('model-viewer activateAR() (Quick Look)');
    mvRef.current?.activateAR?.();
  };
  // Übergabe Rechner → Handy: Link auf dieselbe Auswahl, öffnet dort direkt die AR-Ansicht
  const handyUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (modus === 'set' && wandset) {
      const ids = einzelbilder.map((m) => m.id.replace('poster-', '')).join('.');
      return `${location.origin}/wandset/?ar=1&m=${ids}&a=${wandset.id}&b=${setBreite}&r=${rahmen}`;
    }
    return `${location.origin}/motiv/${motiv.slug}/?ar=1&g=${kante}&r=${rahmen}`;
  }, [modus, wandset, einzelbilder, setBreite, motiv, kante, rahmen]);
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
    const tafeln: Tafel[] = modus === 'set' && wandset ? tafelnSet(wandset, setBreite, bildGross as never) : tafelnEinzel(motiv, bildGross(motiv), kante);
    let iosUrl: string | null = null;
    if (modus === 'set' && wandset) {
      baueGlb(tafeln, rahmen).then((b) => {
        if (!aktiv) return;
        url = URL.createObjectURL(b);
        setSrc(url);
      });
    } else {
      // Einzelbild: vorab erzeugtes GLB (scripts/ar-glbs.mjs). Echte URL, damit auch Android Scene Viewer es lesen kann.
      setSrc(`/ar/${motiv.id}-${kante}-${rahmen}.glb`);
    }
    // iOS: eigenes USDZ mit Wand-Verankerung
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      setIosSrc(null);
      baueUsdz(tafeln, rahmen).then((b) => {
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
  }, [modus, wandset, setBreite, motiv, kante, rahmen]);

  useEffect(() => {
    const mv = mvRef.current;
    if (!mv) return;
    // canActivateAR wird asynchron ermittelt (WebXR-Prüfung) und ist direkt nach „load“ manchmal noch false.
    // Deshalb mehrfach nachprüfen, bevor wir „geht nicht“ anzeigen.
    const timer: ReturnType<typeof setTimeout>[] = [];
    const onLoad = () => {
      setLaedt(false);
      const pruefe = () => setArMoeglich(!!mv.canActivateAR);
      pruefe();
      [400, 1200, 2500].forEach((ms) => timer.push(setTimeout(pruefe, ms)));
    };
    mv.addEventListener('load', onLoad);
    return () => { mv.removeEventListener('load', onLoad); timer.forEach(clearTimeout); };
  }, [src]);

  return (
    <>
      <div className="sheet-grund" onClick={onSchliessen} />
      <div className="sheet ar-sheet" role="dialog" aria-modal="true" aria-label="An meiner Wand ansehen">
        <div className="sheet-kopf">
          <h2>An meiner Wand ansehen</h2>
          <button className="icon-knopf ohne-rand" aria-label="Schließen" onClick={onSchliessen}><Schliessen /></button>
        </div>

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
              ar-modes={modus === 'set' ? 'webxr quick-look' : 'webxr scene-viewer quick-look'}
              ios-src={iosSrc ?? undefined}
              ar-placement="wall"
              ar-scale="fixed"
              camera-controls=""
              touch-action="pan-y"
              min-camera-orbit="-35deg 70deg auto"
              max-camera-orbit="35deg 110deg auto"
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

        <p className="ar-label">Rahmen · {RAHMEN.find((r) => r.id === rahmen)!.name}</p>
        <div className="chips rahmen-chips">
          {RAHMEN.map((r) => (
            <button key={r.id} aria-pressed={r.id === rahmen} onClick={() => waehleRahmen(r.id)}>
              <span className={`rahmen-muster rahmen-${r.id}`} style={r.id === 'ohne' ? undefined : { background: r.farbe }} aria-hidden="true" />
              {r.name}
            </button>
          ))}
        </div>
        <p className="meta">Rahmen nur zur Ansicht. Welche Rahmen es wirklich gibt, legt der Händler fest.</p>

        {kameraZu && (
          <div className="hinweis-box">
            <strong>Die Kamera wurde nicht freigegeben</strong>
            <span>Für die Ansicht an deiner Wand braucht die Seite die Kamera. Tippe noch einmal auf „An meiner Wand ansehen“ und erlaube den Zugriff. Kommt keine Frage mehr: oben in der Adressleiste auf das Symbol links neben der Adresse tippen, „Berechtigungen“ öffnen und die Kamera erlauben.</span>
          </div>
        )}
        {svFehler && istAndroid && (
          <div className="hinweis-box">
            <strong>Googles AR-Ansicht hat sich nicht geöffnet</strong>
            <span>Bitte die Google-App und „Google Play-Dienste für AR“ im Play Store aktualisieren und es noch einmal versuchen.</span>
          </div>
        )}
        {(weg === 'keins' || (weg === 'quicklook' && arMoeglich === false)) && (
          <div className="hinweis-box">
            <strong>AR startet auf diesem Handy gerade nicht</strong>
            <span>
              {istIos
                ? 'Bitte in Safari öffnen. AR mit Quick Look braucht iOS 12 oder neuer.'
                : modus === 'set'
                  ? 'Das Wandset braucht Chrome und „Google Play-Dienste für AR“ (Play Store). Einzelbilder gehen auch ohne: oben auf „Einzeln“ tippen.'
                  : 'Bitte in Chrome öffnen und „Google Play-Dienste für AR“ im Play Store installieren oder aktualisieren. Danach die Seite neu laden.'}
            </span>
          </div>
        )}
        {weg === 'qr' ? (
          <div className="qr-uebergabe">
            <QrCode text={handyUrl} />
            <div>
              <strong>Mit dem Handy scannen</strong>
              <p className="meta">Öffnet genau diese Auswahl ({masse}, Rahmen: {RAHMEN.find((r) => r.id === rahmen)!.name.toLowerCase()}) auf deinem Handy. Dort nur noch auf „An meiner Wand ansehen“ tippen.</p>
            </div>
          </div>
        ) : (
        <button
          className="haendler ar-start"
          disabled={startet || weg === 'inapp' || weg === 'keins' || (weg === 'quicklook' && (laedt || !iosSrc || arMoeglich === false))}
          onClick={starten}
        >
          {startet ? 'Kamera startet …' : 'An meiner Wand ansehen'}
        </button>
        )}
        {weg === 'webxr' && !istSet && (
          <button className="link-knopf" onClick={sceneViewerStarten}>Klappt nicht? In Googles AR-Ansicht öffnen</button>
        )}
        <p className="anzeige">
          {istIos
            ? 'So geht’s: Kamera auf eine freie Wand richten und das Handy langsam hin und her bewegen, bis die Wand erkannt ist. Das Bild hängt sich dann an die Stelle, auf die du schaust. Mit einem Finger verschieben, mit zwei Fingern drehen.'
            : weg === 'webxr'
              ? 'So geht’s: Stell dich etwa 1 m vor deine Wand und halte das Handy gerade davor. Das Bild erscheint sofort in echter Größe. „Hier aufhängen“ tippen, dann kannst du zurückgehen und herumlaufen, das Bild bleibt an der Stelle. Zum Verschieben das Bild anfassen und ziehen.'
              : 'So geht’s: Kamera auf eine freie Wand richten und langsam bewegen, bis die Wand erkannt ist. Antippen setzt das Bild, ziehen verschiebt es.'}
          {' '}Die Darstellung kann je nach Gerät und Abstand leicht abweichen. Miss vor dem Kauf an deiner Wand nach.
        </p>
        {diag && (
          <pre className="ar-diag">{[`Weg: ${weg} (WebXR geprüft: ${String(xrOk)})`, ...diag].join('\n')}</pre>
        )}
      </div>
      <WandAr
        ref={wandAr}
        einzelbilder={einzelbilder}
        wandset={wandset}
        modus={modus}
        kanten={KANTEN}
        setBreiten={SET_BREITEN}
        bild={bildGross}
        onLog={log}
        onEnde={(w) => { setAuswahl(w.auswahl); setKante(w.kante); setSetBreite(w.setBreite); setRahmen(w.rahmen); }}
      />
    </>
  );
}
