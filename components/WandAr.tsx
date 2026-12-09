'use client';
/** Eigene AR-Ansicht für Android. Nach dem Aufhängen ist die Position gesperrt. */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type * as THREEType from 'three';
import { baueGruppe, RAHMEN, tafelnEinzel, tafelnSet, type RahmenId, type Tafel } from '@/lib/ar-modell';
import type { Anordnung } from '@/lib/wandset';
import type { Motiv } from '@/lib/typen';
import { Foto, NeuPlatzieren, Schliessen, ZielKreuz, Ziehen, Zurueck } from './Icons';
import type { Bodenmass, Bodenmessung } from '@/lib/ar-boden';
import { arFoto } from '@/lib/ar-foto';

export type WandArWahl = { auswahl: number; kante: number; setBreite: number; rahmen: RahmenId };
export type WandArHandle = { start: (wahl: WandArWahl) => Promise<boolean> };
type Props = {
  einzelbilder: Motiv[];
  wandset?: Anordnung;
  modus: 'set' | 'einzeln';
  kanten: number[];
  setBreiten: number[];
  bild: (m: Motiv) => string;
  onLog?: (z: string) => void;
  onEnde?: (wahl: WandArWahl) => void;
};
type Zielmodus = 'auto' | 'boden' | 'manuell';
type Phase = 'aus' | 'suchen' | 'bereit' | 'platziert' | 'bearbeiten';

type XRS = XRSession & {
  requestHitTestSource?: (o: { space: XRSpace }) => Promise<XRHitTestSource>;
};

const MAX_ABSTAND = 5; // m: weiter entfernte Treffer gelten nicht als „deine“ Wand
const WAND_MERKEN_MS = 8000;
const WAND_UMKREIS = 1.5; // Nur den direkten Nachbarbereich des letzten Treffers nutzen.
const WAND_NORMAL_Y = 0.35; // |n.y| darunter = senkrechte Fläche

export function wandBasis(T: typeof THREEType, n: THREEType.Vector3) {
  const z = n.clone().normalize();
  const x = new T.Vector3(0, 1, 0).cross(z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = z.clone().cross(x).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}

/** Weicher Schatten hinter dem Bild (Licht von oben links). */
function schattenTextur(T: typeof THREEType) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.filter = 'blur(10px)';
  g.fillStyle = 'rgba(0,0,0,1)';
  g.fillRect(24, 24, 80, 80);
  const t = new T.CanvasTexture(c);
  return t;
}

const WandAr = forwardRef<WandArHandle, Props>(function WandAr({ einzelbilder, wandset, modus, kanten, setBreiten, bild, onLog, onEnde }, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('aus');
  const [koerper, setKoerper] = useState<HTMLElement | null>(null);
  useEffect(() => setKoerper(document.body), []);
  const [zielmodus, setZielmodus] = useState<Zielmodus>('auto');
  const zielmodusRef = useRef<Zielmodus>('auto');
  const [vorschlag, setVorschlag] = useState<number | null>(null);
  const angezeigt = useRef<number | null>(null);
  const [bodenVerfuegbar, setBodenVerfuegbar] = useState(false);
  const messwand = useRef<Bodenmass | null>(null);
  const [abstand, setAbstand] = useState(2);
  const abstandRef = useRef(2);
  const [wahl, setWahl] = useState<WandArWahl>({ auswahl: 0, kante: 60, setBreite: 150, rahmen: 'ohne' });
  const aktuelleWahl = useRef(wahl);
  aktuelleWahl.current = wahl;
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [blitz, setBlitz] = useState(false);
  const fotoMachen = () => {
    e.current.fotoAnfrage = true;
    setBlitz(true);
    navigator.vibrate?.(12);
    window.setTimeout(() => setBlitz(false), 260);
  };
  const fotoName = () => `wallcrush-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.jpg`;
  const fotoSpeichern = () => {
    if (!foto) return;
    const a = document.createElement('a');
    a.href = foto.url; a.download = fotoName();
    document.body.appendChild(a); a.click(); a.remove();
    zeigeHinweis('Gespeichert. Du findest es in Fotos unter „Downloads“.', 3000);
  };
  const fotoTeilen = async () => {
    if (!foto) return;
    const datei = new File([foto.blob], fotoName(), { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [datei] })) await navigator.share({ files: [datei], title: 'Wallcrush', text: 'So sähe es bei mir aus.' });
      else fotoSpeichern();
    } catch { /* abgebrochen */ }
  };
  const fotoWeg = () => { if (foto) URL.revokeObjectURL(foto.url); setFoto(null); };
  const [laedt, setLaedt] = useState(false);
  const log = useRef(onLog);
  log.current = onLog;
  // Alles, was die Render-Schleife braucht, ohne React-Neurendern
  const e = useRef<{
    T?: typeof THREEType;
    session?: XRS;
    renderer?: THREEType.WebGLRenderer;
    szene?: THREEType.Scene;
    anker?: THREEType.Object3D;
    dreh?: THREEType.Object3D;
    modell?: THREEType.Object3D;
    schatten?: THREEType.Mesh;
    ziel?: THREEType.Object3D;
    umriss?: THREEType.Object3D;
    boden?: Bodenmessung;
    hitSource?: XRHitTestSource;
    fixierung?: { anker?: XRAnchor; wartet?: boolean; versuche: number; fruehestens: number };
    phase: Phase;
    zielPos?: THREEType.Vector3;
    zielN?: THREEType.Vector3;
    wandN?: THREEType.Vector3;
    camPos?: THREEType.Vector3;
    cam?: THREEType.PerspectiveCamera;
    finger: { x: number; y: number } | null;
    xrFinger?: XRInputSource | null;
    letzteWand?: { p: THREEType.Vector3; n: THREEType.Vector3; zeit: number };
    griff?: THREEType.Vector3;
    dreh2?: { start: number; basis: number } | null;

    hud?: HTMLElement | null;
    letzteEingabe?: string;
    modellGroesse: { w: number; h: number };
    fotoAnfrage?: boolean;
    binding?: { getCameraImage: (c: unknown) => WebGLTexture | null };
  }>({ phase: 'aus', finger: null, modellGroesse: { w: 0.4, h: 0.6 } });

  const setzePhase = (p: Phase) => { e.current.phase = p; setPhase(p); };
  const wechsleZielmodus = useCallback((modus: Zielmodus, mass: Bodenmass | null = null) => {
    zielmodusRef.current = modus;
    setZielmodus(modus);
    messwand.current = mass;
    e.current.boden?.reset();
    e.current.letzteWand = undefined;
    angezeigt.current = null;
    setVorschlag(null);
    setzePhase('suchen');
  }, []);

  const uebernimmMass = () => {
    const mass = e.current.boden?.mass;
    if (!mass) return;
    const meter = Math.round(mass.meter * 10) / 10;
    abstandRef.current = meter;
    setAbstand(meter);
    wechsleZielmodus('manuell', mass);
  };
  const zeigeHinweis = useCallback((t: string, ms = 1800) => {
    setHinweis(t);
    window.clearTimeout((zeigeHinweis as unknown as { t?: number }).t);
    (zeigeHinweis as unknown as { t?: number }).t = window.setTimeout(() => setHinweis(null), ms);
  }, []);

  // three vorladen, damit der Start im Klick nicht wartet
  useEffect(() => { if (location.search.includes('debug=ar')) (window as unknown as { __wandAr: unknown }).__wandAr = e.current; }, []);
  useEffect(() => { import('three').then((T) => { e.current.T = T; }); }, []);

  const tafelnFuer = useCallback((w: WandArWahl): Tafel[] => {
    if (modus === 'set' && wandset) return tafelnSet(wandset, w.setBreite, bild as never);
    const m = einzelbilder[w.auswahl] ?? einzelbilder[0];
    return tafelnEinzel(m, bild(m), w.kante);
  }, [modus, wandset, einzelbilder, bild]);

  /** Modell (Bild + Rahmen) neu bauen und an den Anker hängen; Umriss und Schatten anpassen. */
  const baueModell = useCallback(async (w: WandArWahl) => {
    const x = e.current;
    const T = x.T;
    if (!T || !x.dreh || !x.umriss) return;
    setLaedt(true);
    try {
      const g = await baueGruppe(tafelnFuer(w), w.rahmen);
      g.traverse((o) => {
        const m = (o as THREEType.Mesh).material as THREEType.MeshStandardMaterial | undefined;
        if (m && 'roughness' in m) { m.envMapIntensity = 0.6; }
      });
      if (x.modell) { x.dreh.remove(x.modell); }
      x.modell = g;
      x.dreh.add(g);
      const box = new T.Box3().setFromObject(g);
      const gr = box.getSize(new T.Vector3());
      x.modellGroesse = { w: gr.x, h: gr.y };
      // Schatten
      if (x.schatten) {
        x.schatten.scale.set(gr.x * 1.25, gr.y * 1.25, 1);
        x.schatten.position.set(0.006, -0.014, 0.0008);
      }
      // Umriss (Vorschau in echter Größe vor dem Aufhängen)
      x.umriss.clear();
      const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
      const kontrast = new T.MeshBasicMaterial({ color: 0x292524, transparent: true, opacity: 0.8, depthTest: false });
      const d = 0.006;
      for (const [px, py, sx, sy] of [[0, gr.y / 2, gr.x + d, d], [0, -gr.y / 2, gr.x + d, d], [-gr.x / 2, 0, d, gr.y], [gr.x / 2, 0, d, gr.y]]) {
        const rand = new T.Mesh(new T.PlaneGeometry(sx + d, sy + d), kontrast);
        rand.position.set(px, py, 0.001);
        rand.renderOrder = 9;
        x.umriss.add(rand);
        const m = new T.Mesh(new T.PlaneGeometry(sx, sy), mat);
        m.position.set(px, py, 0.002);
        m.renderOrder = 10;
        x.umriss.add(m);
      }
    } finally {
      setLaedt(false);
    }
  }, [tafelnFuer]);

  const beenden = useCallback(() => { e.current.session?.end().catch(() => {}); }, []);

  const loeseFixierung = useCallback(() => {
    const x = e.current;
    x.fixierung?.anker?.delete();
    x.fixierung = undefined;
    x.finger = x.xrFinger = x.dreh2 = null;
    x.griff = undefined;
  }, []);

  const fixieren = useCallback(() => {
    loeseFixierung();
    e.current.fixierung = { versuche: 0, fruehestens: 0 };
    setzePhase('platziert');
  }, [loeseFixierung]);

  const platzieren = useCallback(() => {
    const x = e.current;
    if (x.phase !== 'bereit' || !x.zielPos || !x.zielN || !x.anker || !x.T) return;
    x.anker.position.copy(x.zielPos);
    x.anker.quaternion.copy(wandBasis(x.T, x.zielN));
    x.wandN = x.zielN.clone();
    x.anker.visible = true;
    if (x.ziel) x.ziel.visible = false;
    navigator.vibrate?.(15);
    fixieren();
    log.current?.('AR: platziert');
  }, [fixieren]);

  const neuPlatzieren = useCallback(() => {
    const x = e.current;
    loeseFixierung();
    if (x.anker) x.anker.visible = false;
    if (x.dreh) x.dreh.rotation.z = 0;
    x.letzteWand = undefined;
    x.zielPos = x.zielN = undefined;
    if (x.ziel) x.ziel.visible = false;
    wechsleZielmodus('auto');
  }, [loeseFixierung, wechsleZielmodus]);

  const aendere = useCallback((neu: Partial<WandArWahl>) => {
    setWahl((alt) => {
      const w = { ...alt, ...neu };
      baueModell(w);
      try { if (neu.rahmen) localStorage.setItem('wc-rahmen', neu.rahmen); } catch {}
      return w;
    });
  }, [baueModell]);

  /** Strahl vom Finger (Bildschirmkoordinaten) in die Welt */
  const fingerStrahl = (fx: number, fy: number) => {
    const x = e.current;
    if (!x.T || !x.cam) return null;
    const T = x.T;
    const ndc = new T.Vector3((fx / innerWidth) * 2 - 1, -(fy / innerHeight) * 2 + 1, 0.5);
    const inv = x.cam.projectionMatrix.clone().invert();
    const p = ndc.applyMatrix4(inv).applyMatrix4(x.cam.matrixWorld);
    const o = new T.Vector3().setFromMatrixPosition(x.cam.matrixWorld);
    return { o, d: p.sub(o).normalize() };
  };
  const ebenenTreffer = (s: { o: THREEType.Vector3; d: THREEType.Vector3 }, p0: THREEType.Vector3, n: THREEType.Vector3) => {
    const den = s.d.dot(n);
    if (den > -0.05) return null; // Strahl läuft an der Wand vorbei oder von ihr weg
    const t = p0.clone().sub(s.o).dot(n) / den;
    if (t <= 0 || t > MAX_ABSTAND + 1) return null;
    return { p: s.o.clone().addScaledVector(s.d, t), t };
  };

  const start = useCallback(async (w0: WandArWahl): Promise<boolean> => {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || !overlayRef.current) return false;
    let session: XRS;
    try {
      // Als Erstes, solange der Tipp noch als Nutzeraktion zählt
      session = (await xr.requestSession('immersive-ar', {
        requiredFeatures: ['dom-overlay', 'local'],
        optionalFeatures: ['anchors', 'hit-test', 'light-estimation', 'camera-access'],
        domOverlay: { root: overlayRef.current },
      } as XRSessionInit)) as XRS;
    } catch (err) {
      log.current?.(`AR: requestSession fehlgeschlagen: ${err}`);
      return false;
    }
    log.current?.(`AR: Sitzung gestartet, DOM-Overlay: ${(session as XRSession & { domOverlayState?: { type: string } }).domOverlayState?.type ?? 'nein'}`);
    const x = e.current;
    const T = x.T ?? (await import('three'));
    x.T = T;
    x.session = session;
    setWahl(w0);
    wechsleZielmodus('auto');
    setBodenVerfuegbar(false);
    x.letzteWand = undefined;
    x.zielPos = x.zielN = undefined;

    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(innerWidth, innerHeight);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    renderer.domElement.style.cssText = 'position:fixed;inset:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(renderer.domElement);
    x.renderer = renderer;

    const szene = new T.Scene();
    x.szene = szene;
    const kamera = new T.PerspectiveCamera(70, innerWidth / innerHeight, 0.01, 40);
    // Grundlicht (kalibriert: weißes Papier ≈ 88 % Helligkeit); Lichtschätzung ersetzt es, wenn verfügbar
    const hemi = new T.HemisphereLight(0xffffff, 0xd9d4cc, 2.2);
    const sonne = new T.DirectionalLight(0xffffff, 0.9);
    sonne.position.set(-1, 2, 1.5);
    szene.add(hemi, sonne);
    try {
      const { XREstimatedLight } = await import('three/examples/jsm/webxr/XREstimatedLight.js');
      const geschaetzt = new XREstimatedLight(renderer, false);
      geschaetzt.addEventListener('estimationstart', () => {
        szene.add(geschaetzt);
        hemi.intensity = 0.6; // etwas Grundlicht behalten, Schätzung liefert den Rest
        sonne.intensity = 0;
        log.current?.('AR: Lichtschätzung aktiv');
      });
      geschaetzt.addEventListener('estimationend', () => { szene.remove(geschaetzt); hemi.intensity = 2.2; sonne.intensity = 0.9; });
    } catch { /* ohne Lichtschätzung */ }

    const { Bodenmessung } = await import('@/lib/ar-boden');
    const boden = new Bodenmessung();
    x.boden = boden;
    szene.add(boden.grafik);

    // Zielkreis
    const ziel = new T.Group();
    const ring = new T.Mesh(new T.RingGeometry(0.05, 0.062, 48), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
    const ringDunkel = new T.Mesh(new T.RingGeometry(0.062, 0.068, 48), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthTest: false }));
    const punkt = new T.Mesh(new T.CircleGeometry(0.012, 24), new T.MeshBasicMaterial({ color: 0xd9126f, depthTest: false }));
    [ring, ringDunkel, punkt].forEach((m) => { m.renderOrder = 11; ziel.add(m); });
    const umriss = new T.Group();
    ziel.add(umriss);
    ziel.visible = false;
    szene.add(ziel);
    x.ziel = ziel;
    x.umriss = umriss;

    // Anker an der Wand → Drehung → Modell
    const anker = new T.Group();
    const dreh = new T.Group();
    anker.add(dreh);
    const schatten = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: schattenTextur(T), transparent: true, opacity: 0.32, depthWrite: false, color: 0x000000 }));
    dreh.add(schatten);
    anker.visible = false;
    szene.add(anker);
    Object.assign(x, { anker, dreh, schatten });
    baueModell(w0);

    session.addEventListener('end', () => {
      renderer.setAnimationLoop(null);
      x.hitSource?.cancel();
      loeseFixierung();
      boden.dispose();
      x.boden = undefined;
      renderer.dispose();
      renderer.domElement.remove();
      Object.assign(x, { session: undefined, renderer: undefined, hitSource: undefined, modell: undefined, binding: undefined, fotoAnfrage: false, finger: null, xrFinger: null, dreh2: null });
      setzePhase('aus');
      onEnde?.(aktuelleWahl.current);
      log.current?.('AR: beendet');
    });

    try {
      await renderer.xr.setSession(session);
    } catch (err) {
      log.current?.(`AR-Renderer konnte nicht starten: ${err}`);
      await session.end().catch(() => {});
      return false;
    }
    try {
      const viewer = await session.requestReferenceSpace('viewer');
      x.hitSource = await session.requestHitTestSource?.({ space: viewer });
    } catch { /* Die manuelle Platzierung braucht keinen Flächentreffer. */ }
    if (x.session !== session) return false;
    setBodenVerfuegbar(!!x.hitSource);

    const referenz = renderer.xr.getReferenceSpace();
    const beiReset = (ev: XRReferenceSpaceEvent) => {
      x.letzteWand = undefined;
      x.boden?.reset();
      if (x.phase === 'platziert' || x.phase === 'bearbeiten') {
        // Der neue Ursprung ist im bisherigen Koordinatensystem angegeben.
        if (ev.transform) {
          const wechsel = new T.Matrix4().fromArray(ev.transform.inverse.matrix);
          anker.applyMatrix4(wechsel);
          x.wandN = new T.Vector3(0, 0, 1).applyQuaternion(anker.quaternion);
          x.griff = undefined;
        } else if (!x.fixierung?.anker) {
          zeigeHinweis('Dein Handy hat den Raum neu erfasst. Prüfe die Position des Bildes.', 3500);
        }
      } else {
        wechsleZielmodus('auto');
      }
    };
    referenz?.addEventListener('reset', beiReset);
    session.addEventListener('end', () => referenz?.removeEventListener('reset', beiReset), { once: true });

    session.addEventListener('select', () => { if (x.phase === 'bereit') platzieren(); });
    // Verschieben über die XR-Eingabe selbst (Strahl des Fingers direkt von ARCore), unabhängig von DOM-Touch-Events
    session.addEventListener('selectstart', (ev: XRInputSourceEvent) => {
      if (x.phase !== 'bearbeiten' || x.dreh2) return;
      x.xrFinger = ev.inputSource;
      x.griff = undefined;
      x.letzteEingabe = 'XR-Finger';
      log.current?.('AR: selectstart (XR-Finger)');
    });
    session.addEventListener('selectend', (ev: XRInputSourceEvent) => {
      if (x.xrFinger === ev.inputSource) { x.xrFinger = null; x.griff = undefined; }
    });
    const tmpM = new T.Matrix4();
    const tmpQ = new T.Quaternion();
    const nY = new T.Vector3(0, 1, 0);
    const wandAusPose = (pose: XRPose) => {
      tmpM.fromArray(pose.transform.matrix);
      const p = new T.Vector3().setFromMatrixPosition(tmpM);
      tmpQ.setFromRotationMatrix(tmpM);
      const n = nY.clone().applyQuaternion(tmpQ).normalize();
      return { p, n };
    };

    const blick = new T.Vector3();
    renderer.setAnimationLoop((zeit: number, frame?: XRFrame) => {
      if (!frame) return;
      const raum = renderer.xr.getReferenceSpace();
      const pose = raum ? frame.getViewerPose(raum) : null;
      const xrCam = renderer.xr.getCamera();
      x.cam = xrCam.cameras[0] ?? xrCam;
      x.camPos = new T.Vector3();
      if (pose) {
        tmpM.fromArray(pose.transform.matrix);
        x.camPos.setFromMatrixPosition(tmpM);
        blick.set(0, 0, -1).transformDirection(tmpM);
      }

      if (x.phase === 'suchen' || x.phase === 'bereit') {
        let wand: { p: THREEType.Vector3; n: THREEType.Vector3 } | null = null;
        if (!pose) x.letzteWand = undefined;
        const modus = zielmodusRef.current;
        const hits = pose && modus !== 'manuell' && x.hitSource ? frame.getHitTestResults(x.hitSource) : [];
        for (const h of hits) {
          const treffer = raum && h.getPose(raum);
          if (!treffer) continue;
          const w = wandAusPose(treffer);
          if (modus === 'boden') {
            const hoehe = x.camPos.y - w.p.y;
            if (w.n.y > 0.94 && hoehe > 0.25 && hoehe < 2.8 && blick.y < -0.08) boden.merkeHoehe(w.p.y, zeit);
            break; // Die vorderste sichtbare Fläche liefert die Bodenreferenz.
          }
          if (Math.abs(w.n.y) < WAND_NORMAL_Y && w.p.distanceTo(x.camPos) < MAX_ABSTAND) {
            if (w.n.dot(x.camPos.clone().sub(w.p)) < 0) w.n.negate(); // Normale zur Kamera
            w.n.y = 0; w.n.normalize(); // Bilder hängen lotrecht
            const alt = x.letzteWand;
            if (alt && zeit - alt.zeit < 180 && alt.p.distanceTo(w.p) < 0.15 && alt.n.dot(w.n) > 0.95) {
              w.p.lerp(alt.p, 0.65);
              w.n.lerp(alt.n, 0.75).normalize();
            }
            x.letzteWand = { ...w, zeit };
            wand = w;
            break;
          }
        }
        if (modus === 'boden') {
          if (pose && !pose.emulatedPosition) boden.peile(x.camPos, blick, zeit, MAX_ABSTAND);
          else boden.reset();
          const wert = boden.mass ? Math.round(boden.mass.meter * 10) / 10 : null;
          if (wert !== angezeigt.current) { angezeigt.current = wert; setVorschlag(wert); }
        } else if (pose && modus === 'manuell' && messwand.current) {
          const { fuss, normale } = messwand.current;
          const p = fuss.clone().addScaledVector(normale, -abstandRef.current);
          const schnitt = ebenenTreffer({ o: x.camPos, d: blick }, p, normale);
          if (schnitt) wand = { p: schnitt.p, n: normale };
        } else if (pose && modus === 'manuell') {
          // Abstand senkrecht zur Wand. Die Blickhöhe darf vom Bildmittelpunkt abweichen.
          const horizontal = Math.hypot(blick.x, blick.z);
          if (horizontal > 0.5) {
            const n = new T.Vector3(-blick.x / horizontal, 0, -blick.z / horizontal);
            wand = { p: x.camPos.clone().addScaledVector(blick, abstandRef.current / horizontal), n };
          }
        } else if (pose && !wand && !hits.length && x.letzteWand && zeit - x.letzteWand.zeit < WAND_MERKEN_MS) {
          const letzteWand = x.letzteWand;
          const schnitt = ebenenTreffer({ o: x.camPos, d: blick }, letzteWand.p, letzteWand.n);
          if (schnitt && schnitt.t <= MAX_ABSTAND && schnitt.p.distanceTo(letzteWand.p) <= WAND_UMKREIS) {
            wand = { p: schnitt.p, n: letzteWand.n };
          }
        }
        if (wand) {
          x.zielPos = wand.p;
          x.zielN = wand.n;
          ziel.position.copy(wand.p).addScaledVector(wand.n, 0.003);
          ziel.quaternion.copy(wandBasis(T, wand.n));
          ziel.visible = true;
          if (x.phase !== 'bereit') setzePhase('bereit');
        } else {
          ziel.visible = false;
          x.zielPos = x.zielN = undefined;
          if (x.phase !== 'suchen') setzePhase('suchen');
        }
      }

      // Ein XR-Anker übernimmt räumliche Korrekturen des Geräts. Bei einer
      // Trackinglücke bleibt die zuletzt gültige Pose am Modell erhalten.
      const fix = x.fixierung;
      if (fix && raum && pose && !pose.emulatedPosition) {
        if (fix.anker) {
          const ort = frame.getPose(fix.anker.anchorSpace, raum);
          if (ort && !ort.emulatedPosition) {
            anker.position.copy(ort.transform.position);
            anker.quaternion.copy(ort.transform.orientation);
            x.wandN?.set(0, 0, 1).applyQuaternion(anker.quaternion);
          }
        } else if (frame.createAnchor && !fix.wartet && fix.versuche < 3 && zeit >= fix.fruehestens) {
          const transform = new XRRigidTransform(anker.position, anker.quaternion);
          fix.wartet = true;
          fix.versuche++;
          fix.fruehestens = zeit + 800;
          frame.createAnchor(transform, raum).then((xrAnker) => {
            if (x.fixierung === fix) fix.anker = xrAnker;
            else xrAnker.delete();
          }).catch((err) => {
            if (err?.name === 'NotSupportedError') fix.versuche = 3;
          }).finally(() => { fix.wartet = false; });
        }
      }

      // Nur im expliziten Bearbeitungsmodus auf derselben Wandebene ziehen.
      let strahl: { o: THREEType.Vector3; d: THREEType.Vector3 } | null = null;
      if (x.phase === 'bearbeiten' && pose && !pose.emulatedPosition && !x.dreh2 && raum) {
        if (x.xrFinger) {
          const pose = frame.getPose(x.xrFinger.targetRaySpace, raum);
          if (pose) {
            tmpM.fromArray(pose.transform.matrix);
            const o = new T.Vector3().setFromMatrixPosition(tmpM);
            tmpQ.setFromRotationMatrix(tmpM);
            strahl = { o, d: new T.Vector3(0, 0, -1).applyQuaternion(tmpQ).normalize() };
          }
        } else if (x.finger) {
          strahl = fingerStrahl(x.finger.x, x.finger.y);
        }
      }
      if (strahl && x.wandN) {
        const treffer = ebenenTreffer(strahl, anker.position, x.wandN);
        if (treffer) {
          if (!x.griff) x.griff = anker.position.clone().sub(treffer.p);
          anker.position.copy(treffer.p).add(x.griff);
        }
      }

      if (x.hud) {
        x.hud.textContent = `Phase ${x.phase} · Eingabe ${x.letzteEingabe ?? '–'} · XR-Finger ${x.xrFinger ? 'ja' : 'nein'} · DOM-Finger ${x.finger ? 'ja' : 'nein'} · Strahl ${strahl ? 'ja' : 'nein'} · Wand-N ${x.wandN ? x.wandN.toArray().map((v) => v.toFixed(2)).join(',') : '–'}`;
      }
      renderer.render(szene, kamera);

      // AR-Foto: Kamerabild + Poster, nur innerhalb des Frames möglich
      if (x.fotoAnfrage && raum) {
        x.fotoAnfrage = false;
        let bild: HTMLCanvasElement | null = null;
        try {
          const B = (window as unknown as { XRWebGLBinding?: new (s: XRSession, gl: WebGLRenderingContext | WebGL2RenderingContext) => { getCameraImage: (c: unknown) => WebGLTexture | null } }).XRWebGLBinding;
          if (B && !x.binding) x.binding = new B(session, renderer.getContext());
          if (x.binding) bild = arFoto({ T, renderer, szene, frame, raum, binding: x.binding, xrKamera: x.cam!, ausblenden: [x.ziel] });
        } catch (err) {
          log.current?.(`AR-Foto fehlgeschlagen: ${err}`);
        }
        if (bild) {
          bild.toBlob((blob) => { if (blob) setFoto({ blob, url: URL.createObjectURL(blob) }); }, 'image/jpeg', 0.9);
        } else {
          zeigeHinweis('Dein Handy gibt das Kamerabild nicht frei. Mach einen Screenshot: Power + Leiser gleichzeitig.', 4500);
        }
      }
    });
    return true;
  }, [baueModell, platzieren, loeseFixierung, onEnde, zeigeHinweis, wechsleZielmodus]);

  useImperativeHandle(ref, () => ({ start }), [start]);

  // Gesten im Overlay (nur wenn platziert und nicht auf Bedienelementen)
  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const aufUi = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('[data-ui]');
    const winkel = (a: Touch, b: Touch) => Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX);
    const onStart = (ev: TouchEvent) => {
      const x = e.current;
      if (x.phase !== 'bearbeiten' || aufUi(ev.target)) return;
      x.letzteEingabe = `Touch ×${ev.touches.length}`;
      if (ev.touches.length === 1) {
        x.finger = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
        x.griff = undefined;
      } else if (ev.touches.length === 2 && x.dreh) {
        x.finger = null;
        x.xrFinger = null;
        x.dreh2 = { start: winkel(ev.touches[0], ev.touches[1]), basis: x.dreh.rotation.z };
      }
    };
    const onMove = (ev: TouchEvent) => {
      const x = e.current;
      if (x.phase !== 'bearbeiten') return;
      if (x.dreh2 && ev.touches.length === 2 && x.dreh) {
        let z = x.dreh2.basis - (winkel(ev.touches[0], ev.touches[1]) - x.dreh2.start);
        const grad = ((z * 180) / Math.PI) % 360;
        if (Math.abs(grad) < 3) { if (x.dreh.rotation.z !== 0) navigator.vibrate?.(8); z = 0; } // rastet gerade ein
        x.dreh.rotation.z = z;
      } else if (x.finger && ev.touches.length === 1) {
        x.finger = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      }
    };
    const onEnd = (ev: TouchEvent) => {
      const x = e.current;
      if (x.phase !== 'bearbeiten' || (!x.finger && !x.dreh2)) return;
      if (ev.touches.length === 0) { x.finger = null; x.dreh2 = null; x.griff = undefined; }
      else if (ev.touches.length === 1) { x.dreh2 = null; x.finger = { x: ev.touches[0].clientX, y: ev.touches[0].clientY }; x.griff = undefined; }
    };
    // Tipps auf Buttons sollen kein XR-„select“ auslösen
    const onBeforeSelect = (ev: Event) => { if (aufUi(ev.target)) ev.preventDefault(); };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    el.addEventListener('beforexrselect', onBeforeSelect);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('beforexrselect', onBeforeSelect);
    };
  }, [koerper]);

  const istSet = modus === 'set' && !!wandset;
  const motiv = einzelbilder[wahl.auswahl] ?? einzelbilder[0];

  if (!koerper) return null;
  return createPortal(
    <div ref={overlayRef} className={`xr-overlay${phase === 'aus' ? ' aus' : ''}`} aria-hidden={phase === 'aus'}>
      <div className="xr-oben" data-ui>
        <button className="xr-rund" aria-label="AR beenden" onClick={beenden}><Schliessen size={22} /></button>
        {(phase === 'platziert' || phase === 'bearbeiten') && (
          <div className="xr-rechts">
            <button className="xr-rund" aria-label="Foto machen" onClick={fotoMachen}><Foto size={24} /></button>
            <button className="xr-rund" aria-label="Neu platzieren" onClick={neuPlatzieren}><NeuPlatzieren size={24} /></button>
          </div>
        )}
      </div>

      {zielmodus === 'boden' && phase === 'suchen' && <span className="xr-peilpunkt" aria-hidden="true">+</span>}
      {(phase === 'suchen' || phase === 'bereit') && (
        <div className="xr-unten" data-ui>
          {zielmodus === 'manuell' && (
            <label className="xr-abstand">
              {messwand.current ? 'Abstand am Messpunkt' : 'Abstand zur Wand'} · {abstand.toLocaleString('de-DE', { minimumFractionDigits: 1 })} m
              <input aria-label="Abstand zur Wand" type="range" min="0.5" max="5" step="0.1" value={abstand}
                onChange={(ev) => { abstandRef.current = Number(ev.target.value); setAbstand(abstandRef.current); }} />
            </label>
          )}
          {phase === 'bereit' && <button className="xr-aufhaengen" onClick={platzieren}><ZielKreuz size={22} /> Hier aufhängen</button>}
          {zielmodus === 'boden' && vorschlag !== null && (
            <button className="xr-aufhaengen" onClick={uebernimmMass}>Ca. {vorschlag.toFixed(1).replace('.', ',')} m übernehmen</button>
          )}
          <p className="xr-anleitung">{zielmodus === 'boden'
            ? vorschlag === null ? 'Filme den freien Boden vor der Wand. Richte dann das Kreuz frontal auf die Unterkante der Wand (0,5 bis 5 m).'
              : 'Ziele auf die Stelle, an der die Wand den Boden berührt. Endet die Linie dort, übernimm den Abstand.'
            : zielmodus === 'manuell'
              ? messwand.current ? 'Hebe das Handy und ziele auf die Wunschstelle. Mit dem Regler kannst du die Schätzung korrigieren.'
                : 'Halte das Handy frontal zur Wand und ziele auf die Wunschstelle. Die Vorschaugröße hängt vom eingestellten Abstand ab.'
              : phase === 'bereit' ? 'Ziele auf die Stelle, an der das Bild hängen soll.' : 'Bewege das Handy langsam seitwärts, um die Wand zu erkennen.'}</p>
          <div className="xr-alternativen" role="group" aria-label="Platzierungsmethode">
            <button aria-pressed={zielmodus === 'auto'} onClick={() => { if (zielmodus !== 'auto') wechsleZielmodus('auto'); }}>Wand erkennen</button>
            {bodenVerfuegbar && <button aria-pressed={zielmodus === 'boden'} aria-label="Abstand über Boden schätzen" onClick={() => { if (zielmodus !== 'boden') wechsleZielmodus('boden'); }}>Boden messen</button>}
            <button aria-pressed={zielmodus === 'manuell'} aria-label="Abstand selbst einstellen" onClick={() => { if (zielmodus !== 'manuell') wechsleZielmodus('manuell'); }}>Manuell</button>
          </div>
        </div>
      )}

      {phase === 'platziert' && (
        <div className="xr-unten xr-ruhe" data-ui>
          <button className="xr-anpassen" onClick={() => { loeseFixierung(); setzePhase('bearbeiten'); }}>
            <Ziehen size={18} /> Bild anpassen
          </button>
        </div>
      )}
      {phase === 'bearbeiten' && (
        <div className="xr-unten xr-editor" data-ui>
          {!istSet && einzelbilder.length > 1 && (
            <div className="xr-wechsel">
              <button className="xr-rund klein" aria-label="Vorheriges Bild" onClick={() => aendere({ auswahl: (wahl.auswahl - 1 + einzelbilder.length) % einzelbilder.length })}><Zurueck size={18} /></button>
              <span>{motiv.titel}</span>
              <button className="xr-rund klein spiegeln" aria-label="Nächstes Bild" onClick={() => aendere({ auswahl: (wahl.auswahl + 1) % einzelbilder.length })}><Zurueck size={18} /></button>
            </div>
          )}
          <div className="xr-chips">
            {(istSet ? setBreiten : kanten).map((v) => {
              const aktiv = istSet ? v === wahl.setBreite : v === wahl.kante;
              return (
                <button key={v} aria-pressed={aktiv} onClick={() => aendere(istSet ? { setBreite: v } : { kante: v })}>
                  {v} cm
                </button>
              );
            })}
          </div>
          <div className="xr-rahmen">
            {RAHMEN.map((r) => (
              <button key={r.id} aria-label={`Rahmen ${r.name}`} aria-pressed={wahl.rahmen === r.id} onClick={() => aendere({ rahmen: r.id })}>
                <span className={`rahmen-muster rahmen-${r.id}`} style={r.id === 'ohne' ? undefined : { background: r.farbe }} />
              </button>
            ))}
          </div>
          <p className="xr-anleitung">Ein Finger verschiebt, zwei Finger drehen.</p>
          <button className="xr-aufhaengen" onClick={fixieren}><ZielKreuz size={18} /> Position fixieren</button>
        </div>
      )}

      {blitz && <div className="xr-blitz" aria-hidden="true" />}
      {foto && (
        <div className="xr-foto" data-ui role="dialog" aria-label="Dein AR-Foto">
          <img src={foto.url} alt="Dein Foto mit dem Bild an der Wand" />
          <div className="xr-foto-knoepfe">
            <button className="xr-aufhaengen" onClick={fotoSpeichern}>Speichern</button>
            <button className="xr-foto-zweit" onClick={fotoTeilen}>Teilen</button>
            <button className="xr-rund klein" aria-label="Foto schließen" onClick={fotoWeg}><Schliessen size={18} /></button>
          </div>
        </div>
      )}
      {hinweis && <div className="xr-toast" role="status">{hinweis}</div>}
      {phase !== 'aus' && typeof location !== 'undefined' && location.search.includes('debug=ar') && (
        <div className="xr-hud" ref={(el) => { e.current.hud = el; }} />
      )}
      {laedt && phase !== 'aus' && <div className="xr-laedt" aria-hidden="true" />}
    </div>,
    koerper,
  );
});

export default WandAr;
