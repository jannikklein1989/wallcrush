/**
 * AR-Sitzung (WebXR auf Android): Rendern, Bild schweben lassen, festsetzen, verankern, verschieben.
 * Die Oberfläche liegt in components/WandAr.tsx, die Geometrie in lib/ar-wand.ts.
 *
 * Grundsatz (Stand 10.12.2026): Das Bild ist IMMER da. Es schwebt in echter Größe vor dem Handy, im Abstand,
 * den man zur Wand hat (Vorgabe 2 m, wählbar). Dafür braucht es keine erkannte Wand. „Festsetzen“ heftet es
 * an diese Stelle im Raum. Erkennt das Handy die Wand, sitzt das Bild genau darauf: ein Bonus, keine Bedingung.
 *
 * Was das Bild an seinem Platz hält:
 *  1. XR-Anker. Beim Aufhängen wird ein Anker am Wandtreffer angelegt. Das Handy korrigiert seine Raumkarte
 *     laufend. Der Anker macht diese Korrekturen mit, feste Koordinaten nicht. Das Bild wird in jedem Bild
 *     relativ zum Anker neu gesetzt.
 *  2. Lot. Die Normale wird jedes Mal waagerecht gezogen, das Bild hängt immer gerade.
 *  3. Wandhaftung. Liegt die erste Wandschätzung ein paar Zentimeter daneben, gleicht sie sich aus.
 *  4. Trackingpausen. Verliert das Handy kurz die Orientierung, bleibt die letzte gültige Lage stehen.
 */
import * as T from 'three';
import {
  ABSTAND_STANDARD, Wandfinder, Wandhaftung, Wandschnapp, imBild, passt, strahlAufWand, strahlAusBildschirm, strahlAusPose,
  vorEbene, wandAusBodenkante, wandBasis, wandImAbstand, wandProbe, type Probe, type Strahl,
} from './ar-wand';

export type ArPhase = 'zielen' | 'haengt' | 'boden';
export type ArStatus = {
  phase: ArPhase;
  /** false: Das Handy hat gerade die Orientierung verloren */
  tracking: boolean;
  /** Bild wird gerade mit dem Finger verschoben */
  greift: boolean;
  /** Bodenkante: gesetzte Punkte (0–2) und ob gerade ein Bodenpunkt anvisiert ist */
  bodenPunkte: number;
  bodenZiel: boolean;
  /** Es gibt eine gemerkte Wand (auch wenn gerade nicht darauf gezielt wird) */
  wandBekannt: boolean;
  /** Der Boden wurde schon einmal gesehen (Voraussetzung fürs Einmessen über die Bodenkante) */
  bodenBekannt: boolean;
  /** Ziel bzw. Bild sitzt auf dem angenommenen Abstand, nicht auf einer gemessenen Wand */
  geschaetzt: boolean;
  /** false: Das Handy liefert gerade gar keine Lage. Dann zeigt die Oberfläche das Bild selbst (flach, in der Mitte). */
  lage: boolean;
  /** Abstand zur Wand in Metern: angenommen (geschaetzt) oder gemessen */
  abstand: number;
  /** Senkrechter Bildwinkel der Kamera in Grad (0 = noch unbekannt) */
  fov: number;
};
export type ArRueckruf = {
  status: (s: ArStatus) => void;
  hinweis: (text: string, ms?: number) => void;
  log: (zeile: string) => void;
  hud?: (text: string) => void;
  ende: () => void;
};

type Anker = XRAnchor;
type FrameMitAnker = XRFrame & { createAnchor?: (pose: XRRigidTransform, space: XRSpace) => Promise<Anker> | undefined };
type TrefferMitAnker = XRHitTestResult & { createAnchor?: () => Promise<Anker> | undefined };

const PINK = 0xd9126f;
const vibriere = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* egal */ } };

function schattenTextur() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.filter = 'blur(10px)';
  g.fillStyle = '#000';
  g.fillRect(24, 24, 80, 80);
  return new T.CanvasTexture(c);
}

/** Lage eines Raums abfragen. Chrome wirft bei gelöschten Ankern oder Fingern, die schon weg sind: dann gilt „keine Lage“. */
function lageVon(frame: XRFrame, raum: XRSpace, basis: XRSpace) {
  try { return frame.getPose(raum, basis) ?? null; } catch { return null; }
}

/** Geklonte Materialien der Vorschau freigeben (Geometrie und Texturen gehören dem Modell). */
function raeumeMaterial(o: T.Object3D) {
  o.traverse((k) => { const m = (k as T.Mesh).material as T.Material | undefined; if ((k as T.Mesh).isMesh && m) m.dispose(); });
}

/** Vier Leisten als Umriss um ein Rechteck (Mitte im Ursprung, liegt in der XY-Ebene). */
function umrissLeisten(gruppe: T.Group, w: number, h: number, dicke: number, farbe: number, deckkraft: number, z: number) {
  gruppe.clear();
  const hell = new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: deckkraft, depthTest: false });
  const dunkel = new T.MeshBasicMaterial({ color: 0x1d1c1b, transparent: true, opacity: 0.55, depthTest: false });
  const leisten: [number, number, number, number][] = [
    [0, h / 2, w + dicke, dicke], [0, -h / 2, w + dicke, dicke], [-w / 2, 0, dicke, h], [w / 2, 0, dicke, h],
  ];
  for (const [px, py, sx, sy] of leisten) {
    const rand = new T.Mesh(new T.PlaneGeometry(sx + dicke * 0.9, sy + dicke * 0.9), dunkel);
    rand.position.set(px, py, z);
    rand.renderOrder = 9;
    const m = new T.Mesh(new T.PlaneGeometry(sx, sy), hell);
    m.position.set(px, py, z + 0.0005);
    m.renderOrder = 10;
    gruppe.add(rand, m);
  }
}

export class ArSitzung {
  private renderer!: T.WebGLRenderer;
  private szene = new T.Scene();
  private kamera = new T.PerspectiveCamera(70, 1, 0.01, 40);
  private raum: XRReferenceSpace | null = null;
  private hitQuelle: XRHitTestSource | undefined;
  private aktiv = true;

  private finder = new Wandfinder();
  private haftung = new Wandhaftung();
  private schnapp = new Wandschnapp();
  /** Bild rückt gerade an die doch noch erkannte Wand */
  private schnappZiel: Probe | null = null;
  /** Lage des schwebenden Bildes (starr vor dem Handy, im angenommenen Abstand) */
  private schwebe: Probe | null = null;
  private schwebeAbstand = ABSTAND_STANDARD;
  private zielGeschaetzt = true;
  private zielAbstand = ABSTAND_STANDARD;
  private zielWechsel = 0;
  private ohneZielSeit = 0;
  /** Angenommener Abstand zur Wand, solange sie nicht gemessen ist */
  private abstand = ABSTAND_STANDARD;
  /** Ziel folgt der gemessenen Wand ('mess') oder schwebt im angenommenen Abstand ('schweb') */
  private modus: 'mess' | 'schweb' = 'schweb';
  private modusSeit = 0;
  /** Standpunkt beim Festsetzen (bzw. nach dem letzten Verschieben), solange der Abstand nur angenommen ist */
  private fixAuge: T.Vector3 | null = null;
  private jeLage = false;
  private lageZuletzt = 0;
  private lageDa = false;
  private fov = 0;
  private zielRing: T.Object3D[] = [];
  /** Woher die Wand des hängenden Bildes stammt */
  private bildQuelle: 'treffer' | 'boden' | 'abstand' = 'treffer';
  private phase: ArPhase = 'zielen';
  private letzterStatus = '';

  // Szene
  private ziel = new T.Group();
  private zielUmriss = new T.Group();
  private vorschau: T.Object3D | null = null;
  private anker = new T.Group();
  private griffUmriss = new T.Group();
  private schatten!: T.Mesh;
  private modell: T.Object3D | null = null;
  private groesse = { w: 0.4, h: 0.6 };
  private bodenGrafik = new T.Group();
  private bodenRing!: T.Mesh;
  private bodenLinie!: T.Mesh;
  private bodenMarken: T.Mesh[] = [];
  private modellNr = 0;

  // Lage des hängenden Bildes (Referenzraum): Mitte auf der Wand und waagerechte Normale
  private bild: Probe | null = null;
  private v = { anker: null as Anker | null, neu: null as Anker | null, relPos: new T.Vector3(), relN: new T.Vector3(0, 0, 1), gen: 0, geht: true, ohnePoseSeit: 0, neuSeit: 0, neuVersuche: 0, ursprung: new T.Vector3() };
  private ankerM = new T.Matrix4();
  private hilfsM = new T.Matrix4();
  private ankerOk = false;

  // Wünsche aus der Oberfläche, die nur innerhalb eines XR-Bildes erfüllbar sind
  private wunsch = { aufhaengen: false, bodenPunkt: false, neuVerankern: false, tiefe: 0 };
  private sperreBis = 0;

  // Eingabe
  private domZeiger = new Map<number, { x: number; y: number; aufUi: boolean; zeit: number }>();
  private xrQuellen = new Set<XRInputSource>();
  private xrStart = new Map<XRInputSource, number>();
  private greifen: { versatz: T.Vector3; start: T.Vector3; bewegt: boolean } | null = null;
  private fehlgriff = false;
  private fehlgriffHinweis = 0;
  private eingabeArt = '–';

  // Zustände
  private letzteZeit = 0;
  private zielZuletzt = 0;
  private verlorenSeit = 0;
  private trackingGut = true;
  private bodenPunkte: T.Vector3[] = [];
  private bodenZiel: T.Vector3 | null = null;
  /** Höhe des Bodens im Referenzraum, sobald er einmal gesehen wurde */
  private bodenHoehe: number | null = null;
  private hudZeit = 0;
  private abbau: (() => void)[] = [];

  constructor(private session: XRSession, private overlay: HTMLElement, private cb: ArRueckruf) {}

  // ---------------------------------------------------------------- Start

  async starte(): Promise<boolean> {
    const { session, szene } = this;
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer = renderer;
    renderer.setPixelRatio(1);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    // Das Kamerabild und die 3D-Ebene setzt der Browser selbst zusammen. Das Canvas muss nur existieren.
    renderer.domElement.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    renderer.domElement.setAttribute('data-ar-canvas', '');
    document.body.appendChild(renderer.domElement);

    this.baueSzene();
    session.addEventListener('end', this.beiEnde, { once: true });

    try {
      await renderer.xr.setSession(session);
      this.raum = renderer.xr.getReferenceSpace();
    } catch (err) {
      this.cb.log(`AR: Start fehlgeschlagen: ${err}`);
    }
    if (!this.aktiv) return false;
    if (!this.raum) {
      await session.end().catch(() => {});
      return false;
    }
    // Flächenerkennung ist ein Bonus: Ohne sie schwebt das Bild im angenommenen Abstand.
    try {
      const viewer = await session.requestReferenceSpace('viewer');
      this.hitQuelle = await session.requestHitTestSource?.({ space: viewer });
    } catch (err) {
      this.cb.log(`AR: keine Flächenerkennung (${err}), es geht ohne weiter`);
    }
    if (!this.aktiv) return false;

    const merkmale = (session as XRSession & { enabledFeatures?: string[] }).enabledFeatures;
    this.v.geht = merkmale ? merkmale.includes('anchors') : true;
    this.cb.log(`AR: bereit, Anker ${this.v.geht ? 'ja' : 'nein'}, Flächen ${this.hitQuelle ? 'ja' : 'nein'}, Merkmale: ${merkmale?.join(', ') ?? 'unbekannt'}`);

    this.lichtSchaetzung();
    this.verbindeEingabe();
    const raum = this.raum;
    const beiReset = (ev: Event) => this.beiRaumReset(ev as XRReferenceSpaceEvent);
    raum.addEventListener('reset', beiReset);
    this.abbau.push(() => raum.removeEventListener('reset', beiReset));

    renderer.setAnimationLoop((zeit: number, frame?: XRFrame) => {
      if (!frame || !this.aktiv) return;
      try {
        this.schritt(zeit, frame as FrameMitAnker);
      } catch (err) {
        // Ein Fehler in einem Bild darf die Ansicht nicht einfrieren.
        this.cb.log(`AR: Fehler im Bild: ${err}`);
      }
      renderer.render(szene, this.kamera);
    });
    this.melde();
    return true;
  }

  private baueSzene() {
    const { szene, ziel, zielUmriss, anker, griffUmriss, bodenGrafik } = this;
    // Grundlicht (kalibriert: weißes Papier ≈ 88 % Helligkeit). Die Lichtschätzung ersetzt es, wenn verfügbar.
    const hemi = new T.HemisphereLight(0xffffff, 0xd9d4cc, 2.2);
    hemi.name = 'hemi';
    const sonne = new T.DirectionalLight(0xffffff, 0.9);
    sonne.name = 'sonne';
    sonne.position.set(-1, 2, 1.5);
    szene.add(hemi, sonne);

    // Zielkreis mit Umriss in echter Größe
    // Immer als „transparent“ einsortieren: Nur so liegen Zielkreis und Marken sicher über der durchscheinenden Vorschau.
    const flach = (farbe: number, deckkraft = 1) => new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: deckkraft, depthTest: false });
    const ring = new T.Mesh(new T.RingGeometry(0.05, 0.062, 48), flach(0xffffff));
    const ringDunkel = new T.Mesh(new T.RingGeometry(0.062, 0.068, 48), flach(0x000000, 0.35));
    const punkt = new T.Mesh(new T.CircleGeometry(0.012, 24), flach(PINK));
    [ring, ringDunkel, punkt].forEach((m) => { m.renderOrder = 11; m.position.z = 0.003; ziel.add(m); });
    this.zielRing = [ring, ringDunkel, punkt]; // nur auf einer gemessenen Wand sichtbar
    ziel.add(zielUmriss);
    ziel.visible = false;
    szene.add(ziel);

    // Bild an der Wand: Schatten, Modell, Griff-Umriss
    this.schatten = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map: schattenTextur(), transparent: true, opacity: 0.32, depthWrite: false, color: 0x000000 }),
    );
    this.schatten.visible = false; // erst zeigen, wenn das Bild geladen ist
    anker.add(this.schatten);
    griffUmriss.visible = false;
    anker.add(griffUmriss);
    anker.visible = false;
    szene.add(anker);

    // Bodenkante: Ring auf dem Boden, gesetzte Punkte und Linie dazwischen
    this.bodenRing = new T.Mesh(new T.RingGeometry(0.045, 0.06, 40), flach(0xffffff));
    this.bodenRing.rotation.x = -Math.PI / 2;
    this.bodenRing.renderOrder = 11;
    const mitte = new T.Mesh(new T.CircleGeometry(0.014, 20), flach(PINK));
    mitte.position.z = 0.001;
    mitte.renderOrder = 12;
    this.bodenRing.add(mitte);
    this.bodenLinie = new T.Mesh(new T.PlaneGeometry(1, 0.014), flach(PINK));
    this.bodenLinie.renderOrder = 10;
    for (let i = 0; i < 2; i++) {
      const m = new T.Mesh(new T.CircleGeometry(0.03, 24), flach(PINK));
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 12;
      m.visible = false;
      this.bodenMarken.push(m);
      bodenGrafik.add(m);
    }
    bodenGrafik.add(this.bodenRing, this.bodenLinie);
    bodenGrafik.visible = false;
    szene.add(bodenGrafik);
  }

  private async lichtSchaetzung() {
    try {
      const { XREstimatedLight } = await import('three/examples/jsm/webxr/XREstimatedLight.js');
      if (!this.aktiv) return;
      const hemi = this.szene.getObjectByName('hemi') as T.HemisphereLight;
      const sonne = this.szene.getObjectByName('sonne') as T.DirectionalLight;
      const geschaetzt = new XREstimatedLight(this.renderer, false);
      geschaetzt.addEventListener('estimationstart', () => {
        this.szene.add(geschaetzt);
        hemi.intensity = 0.6; // etwas Grundlicht behalten, die Schätzung liefert den Rest
        sonne.intensity = 0;
        this.cb.log('AR: Lichtschätzung aktiv');
      });
      geschaetzt.addEventListener('estimationend', () => { this.szene.remove(geschaetzt); hemi.intensity = 2.2; sonne.intensity = 0.9; });
    } catch { /* ohne Lichtschätzung */ }
  }

  // ---------------------------------------------------------------- Modell

  /** Bild + Rahmen (neu) setzen. `bauen` liefert die Gruppe: Mitte im Ursprung, Rückseite bei z = 0. */
  async setzeModell(bauen: () => Promise<T.Object3D>) {
    const nr = ++this.modellNr;
    let g: T.Object3D;
    try {
      g = await bauen();
    } catch (err) {
      this.cb.log(`AR: Bild konnte nicht geladen werden: ${err}`);
      this.cb.hinweis('Das Bild konnte nicht geladen werden. Prüfe deine Verbindung.', 3500);
      return;
    }
    if (nr !== this.modellNr || !this.aktiv) return; // inzwischen wurde etwas Neueres gewählt
    if (this.modell) this.anker.remove(this.modell);
    this.modell = g;
    this.anker.add(g);
    const gr = new T.Box3().setFromObject(g).getSize(new T.Vector3());
    this.groesse = { w: gr.x, h: gr.y };
    this.schatten.visible = true;
    this.schatten.scale.set(gr.x * 1.25, gr.y * 1.25, 1);
    this.schatten.position.set(0.006, -0.014, 0.0008);
    umrissLeisten(this.zielUmriss, gr.x, gr.y, 0.006, 0xffffff, 0.95, gr.z + 0.002);
    // Beim Zielen schwebt das Bild halb durchsichtig im Umriss: Man sieht vor dem Aufhängen, wie es wirkt.
    if (this.vorschau) { this.ziel.remove(this.vorschau); raeumeMaterial(this.vorschau); }
    const v = g.clone(true);
    v.traverse((o) => {
      const m = o as T.Mesh;
      if (!m.isMesh) return;
      const mat = (m.material as T.Material).clone();
      mat.transparent = true;
      mat.opacity = 0.62;
      mat.depthWrite = false;
      m.material = mat;
    });
    this.vorschau = v;
    this.ziel.add(v);
    umrissLeisten(this.griffUmriss, gr.x + 0.03, gr.y + 0.03, 0.008, 0xffffff, 0.95, gr.z + 0.004);
  }

  // ---------------------------------------------------------------- Befehle der Oberfläche

  haengeAuf = () => { if (this.phase === 'zielen') this.wunsch.aufhaengen = true; };

  /** ⟲: festgesetztes Bild wieder lösen (es schwebt wieder vor dem Handy) bzw. beim Schweben eine gemerkte Wand vergessen. */
  zurueck = () => {
    this.sperre();
    if (this.phase === 'haengt' && this.bild) {
      // Gemessene Wand behalten. Ein nur angenommener Abstand gilt weiter.
      if (this.bildQuelle === 'abstand') this.finder.reset();
      else this.finder.setze(this.bild.p, this.bild.n, this.letzteZeit, this.bildQuelle);
      this.modus = this.finder.wand ? 'mess' : 'schweb';
      this.modusSeit = 0;
      this.schwebe = null;
      this.schnappZiel = null;
      this.fixAuge = null;
      this.loeseAnker();
      this.bild = null;
      this.anker.visible = false;
      this.greifen = null;
      this.setzePhase('zielen');
    } else {
      this.finder.reset();
      this.bodenAbbrechen();
    }
  };

  /** Angenommenen Abstand zur Wand wählen (m). Wirkt, solange die Wand nicht gemessen ist. */
  setzeAbstand = (meter: number) => {
    this.abstand = Math.min(6, Math.max(0.5, meter));
    this.cb.log(`AR: Abstand ${this.abstand.toFixed(1)} m gewählt`);
  };

  bodenStarten = () => {
    this.sperre();
    this.bodenPunkte = [];
    this.bodenMarken.forEach((m) => { m.visible = false; });
    this.bodenGrafik.visible = true;
    this.ziel.visible = false;
    this.setzePhase('boden');
  };
  bodenPunkt = () => { if (this.phase === 'boden') this.wunsch.bodenPunkt = true; };
  bodenAbbrechen = () => {
    this.bodenPunkte = [];
    this.bodenGrafik.visible = false;
    if (this.phase === 'boden') { this.sperre(); this.setzePhase('zielen'); }
  };

  /** Bild von Hand näher (+) oder weiter weg (−) rücken, in Metern. Nur beim angenommenen Abstand. */
  tiefe = (meter: number) => { if (this.phase === 'haengt' && this.bildQuelle === 'abstand') this.wunsch.tiefe += meter; };

  beenden = () => { this.session.end().catch(() => {}); };

  /** Kurz keine Tipps auf die freie Fläche annehmen (derselbe Tipp hat gerade einen Knopf ausgelöst). */
  private sperre(ms = 450) { this.sperreBis = performance.now() + ms; }

  // ---------------------------------------------------------------- Eingabe

  private verbindeEingabe() {
    const el = this.overlay;
    const aufUi = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('[data-ui]');
    const an = <K extends keyof HTMLElementEventMap>(typ: K, f: (ev: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(typ, f as EventListener, o);
      this.abbau.push(() => el.removeEventListener(typ, f as EventListener, o));
    };
    an('pointerdown', (ev) => {
      const jetzt = performance.now();
      for (const [id, z] of this.domZeiger) if (jetzt - z.zeit > 20000) this.domZeiger.delete(id); // Leichen aufräumen
      this.domZeiger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, aufUi: aufUi(ev.target), zeit: jetzt });
    });
    an('pointermove', (ev) => {
      const z = this.domZeiger.get(ev.pointerId);
      if (z) { z.x = ev.clientX; z.y = ev.clientY; z.zeit = performance.now(); }
    });
    const los = (ev: PointerEvent) => { this.domZeiger.delete(ev.pointerId); };
    an('pointerup', los);
    an('pointercancel', los);
    an('touchend', (ev) => { if (ev.touches.length === 0) this.domZeiger.clear(); }, { passive: true });
    an('touchcancel', () => { this.domZeiger.clear(); }, { passive: true });
    // Tipp auf die freie Fläche = bestätigen (Aufhängen bzw. Bodenpunkt)
    an('click', (ev) => { if (!aufUi(ev.target)) this.tipp('DOM'); });
    // Knöpfe sollen keine XR-Eingabe auslösen
    const vorXr = (ev: Event) => { if (aufUi(ev.target)) ev.preventDefault(); };
    el.addEventListener('beforexrselect', vorXr);
    this.abbau.push(() => el.removeEventListener('beforexrselect', vorXr));

    const s = this.session;
    const uiGedrueckt = () => [...this.domZeiger.values()].some((z) => z.aufUi);
    const start = (ev: Event) => {
      const q = (ev as XRInputSourceEvent).inputSource;
      if (q.targetRayMode !== 'screen' || uiGedrueckt()) return;
      this.xrQuellen.add(q);
      this.xrStart.set(q, performance.now());
    };
    const ende = (ev: Event) => { const q = (ev as XRInputSourceEvent).inputSource; this.xrQuellen.delete(q); this.xrStart.delete(q); };
    const select = (ev: Event) => {
      const q = (ev as XRInputSourceEvent).inputSource;
      const seit = this.xrStart.get(q);
      // Chrome meldet „select“ auch nach langem Halten oder Wischen. Als Tipp zählt nur kurzes Antippen.
      if (q.targetRayMode === 'screen' && !uiGedrueckt() && seit !== undefined && performance.now() - seit < 600) this.tipp('XR');
    };
    s.addEventListener('selectstart', start);
    s.addEventListener('selectend', ende);
    s.addEventListener('select', select);
    this.abbau.push(() => { s.removeEventListener('selectstart', start); s.removeEventListener('selectend', ende); s.removeEventListener('select', select); });
  }

  private tipp(art: string) {
    // Ein Tipp kommt oft doppelt an (DOM-Klick und XR-select): nur einmal werten
    const jetzt = performance.now();
    if (jetzt < this.sperreBis) return;
    this.sperreBis = jetzt + 350;
    if (this.phase === 'zielen') { this.wunsch.aufhaengen = true; this.eingabeArt = `Tipp ${art}`; }
    else if (this.phase === 'boden') { this.wunsch.bodenPunkt = true; this.eingabeArt = `Tipp ${art}`; }
  }

  /** Strahl des einen Fingers, der gerade auf der freien Fläche liegt. Bevorzugt der Strahl von ARCore selbst. */
  private fingerStrahl(frame: XRFrame, view: XRView | undefined): Strahl | null {
    const dom = [...this.domZeiger.values()];
    if (dom.some((z) => z.aufUi)) return null;
    for (const q of this.xrQuellen) if (![...this.session.inputSources].includes(q)) this.xrQuellen.delete(q);
    if (dom.length > 1 || this.xrQuellen.size > 1) return null;
    if (this.xrQuellen.size === 1 && this.raum) {
      const [q] = this.xrQuellen;
      const pose = lageVon(frame, q.targetRaySpace, this.raum);
      if (pose) { this.eingabeArt = 'XR-Finger'; return strahlAusPose(pose.transform.matrix); }
    }
    if (dom.length === 1 && view) {
      const r = this.overlay.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        this.eingabeArt = 'DOM-Finger';
        return strahlAusBildschirm((dom[0].x - r.left) / r.width, (dom[0].y - r.top) / r.height, view.projectionMatrix, view.transform.matrix);
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- Verankerung

  private loeseAnker() {
    const v = this.v;
    v.gen++;
    try { v.anker?.delete(); } catch { /* schon weg */ }
    try { v.neu?.delete(); } catch { /* schon weg */ }
    v.anker = v.neu = null;
    v.neuSeit = 0;
    v.ohnePoseSeit = 0;
    this.ankerOk = false;
  }

  /** Anker für die aktuelle Bildlage anfordern. Mit Treffer hängt er an der erkannten Wandfläche selbst. */
  private verankere(frame: FrameMitAnker, treffer: TrefferMitAnker | null) {
    const v = this.v;
    if (!v.geht || !this.bild || !this.raum) return;
    const gen = ++v.gen;
    let versprechen: Promise<Anker> | undefined;
    try {
      if (treffer?.createAnchor) versprechen = treffer.createAnchor();
      if (!versprechen && frame.createAnchor) {
        const q = wandBasis(this.bild.n);
        versprechen = frame.createAnchor(new XRRigidTransform(
          { x: this.bild.p.x, y: this.bild.p.y, z: this.bild.p.z, w: 1 }, { x: q.x, y: q.y, z: q.z, w: q.w },
        ), this.raum);
      }
    } catch (err) {
      this.cb.log(`AR: Anker nicht möglich: ${err}`);
    }
    if (!versprechen) { v.geht = false; this.cb.log('AR: Anker werden nicht unterstützt, Bild bleibt in Raumkoordinaten'); return; }
    versprechen.then((a) => {
      if (gen !== v.gen || !this.aktiv) { try { a.delete(); } catch { /* egal */ } return; }
      v.neu = a;
      this.cb.log(`AR: Anker angelegt (${treffer ? 'an der Wandfläche' : 'frei im Raum'})`);
    }).catch((err) => {
      this.cb.log(`AR: Anker abgelehnt: ${err}`);
      if ((err as DOMException)?.name === 'NotSupportedError') v.geht = false;
      else if (treffer && gen === v.gen) this.wunsch.neuVerankern = true; // zweiter Versuch frei im Raum
    });
  }

  /** Bildlage aus dem Anker lesen und einen frisch angelegten Anker übernehmen. */
  private folgeAnker(frame: XRFrame, zeit: number, trackingGut: boolean) {
    const v = this.v;
    const raum = this.raum!;
    const b = this.bild!;
    this.ankerOk = false;
    if (v.anker) {
      const pose = lageVon(frame, v.anker.anchorSpace, raum);
      if (pose) {
        this.ankerM.fromArray(pose.transform.matrix);
        b.p.copy(v.relPos).applyMatrix4(this.ankerM);
        b.n.copy(v.relN).transformDirection(this.ankerM).setY(0).normalize();
        v.ursprung.setFromMatrixPosition(this.ankerM);
        v.ohnePoseSeit = 0;
        this.ankerOk = true;
      } else if (trackingGut) {
        // Der Anker liefert trotz gutem Tracking keine Lage mehr: nach 2,5 s ersetzen
        if (!v.ohnePoseSeit) v.ohnePoseSeit = zeit;
        else if (zeit - v.ohnePoseSeit > 2500) {
          this.cb.log('AR: Anker verloren, wird ersetzt');
          this.loeseAnker();
          this.wunsch.neuVerankern = true;
        }
      }
    }
    if (v.neu) {
      const pose = lageVon(frame, v.neu.anchorSpace, raum);
      if (pose) {
        const m = new T.Matrix4().fromArray(pose.transform.matrix);
        const inv = m.clone().invert();
        v.relPos.copy(b.p).applyMatrix4(inv);
        v.relN.copy(b.n).transformDirection(inv);
        try { v.anker?.delete(); } catch { /* egal */ }
        v.anker = v.neu;
        v.neu = null;
        v.neuSeit = 0;
        v.neuVersuche = 0;
        v.ohnePoseSeit = 0;
        v.ursprung.setFromMatrixPosition(m);
        this.ankerM.copy(m);
        this.ankerOk = true;
      } else if (trackingGut) {
        // Ein frischer Anker, der nie eine Lage liefert: nach 3 s verwerfen und (höchstens dreimal) neu anfordern
        if (!v.neuSeit) v.neuSeit = zeit;
        else if (zeit - v.neuSeit > 3000) {
          try { v.neu.delete(); } catch { /* egal */ }
          v.neu = null;
          v.neuSeit = 0;
          if (++v.neuVersuche <= 3) this.wunsch.neuVerankern = true;
          else this.cb.log('AR: Anker liefert keine Lage, Bild bleibt in Raumkoordinaten');
        }
      }
    }
  }

  /** Nach einer Änderung der Bildlage (Ziehen, Wandhaftung) die Lage relativ zum Anker neu merken. */
  private merkeRelativ() {
    if (!this.v.anker || !this.ankerOk || !this.bild) return;
    const inv = this.ankerM.clone().invert();
    this.v.relPos.copy(this.bild.p).applyMatrix4(inv);
    this.v.relN.copy(this.bild.n).transformDirection(inv);
  }

  /** Das Bild darf nur bewegt werden, wenn seine Lage gerade verlässlich ist. */
  private get bewegbar() { return !this.v.anker || this.ankerOk; }

  private beiRaumReset(ev: XRReferenceSpaceEvent) {
    this.cb.log('AR: Referenzraum neu gesetzt');
    if (!ev.transform) return;
    // Der neue Ursprung ist im bisherigen Koordinatensystem angegeben.
    const wechsel = new T.Matrix4().fromArray(ev.transform.inverse.matrix);
    this.finder.transformiere(wechsel);
    this.schwebe = null;
    this.schnappZiel = null;
    this.schnapp.reset();
    this.bodenPunkte.forEach((p) => p.applyMatrix4(wechsel));
    if (this.bodenHoehe !== null) this.bodenHoehe = new T.Vector3(0, this.bodenHoehe, 0).applyMatrix4(wechsel).y;
    this.fixAuge?.applyMatrix4(wechsel);
    if (this.bild && !this.v.anker) {
      this.bild.p.applyMatrix4(wechsel);
      this.bild.n.transformDirection(wechsel).setY(0).normalize();
    }
  }

  // ---------------------------------------------------------------- Ein Bild der Schleife

  private schritt(zeit: number, frame: FrameMitAnker) {
    const raum = this.raum!;
    const dt = Math.min(100, this.letzteZeit ? zeit - this.letzteZeit : 16);
    this.letzteZeit = zeit;

    const vp = frame.getViewerPose(raum);
    const gut = !!vp && !vp.emulatedPosition;
    if (gut) this.verlorenSeit = 0;
    else if (!this.verlorenSeit) this.verlorenSeit = zeit;
    const verlorenMs = this.verlorenSeit ? zeit - this.verlorenSeit : 0;
    this.trackingGut = verlorenMs < 700;
    const blick = vp ? strahlAusPose(vp.transform.matrix) : null;
    const hoch = vp ? new T.Vector3(0, 1, 0).transformDirection(this.hilfsM.fromArray(vp.transform.matrix)) : null;
    if (vp) {
      this.jeLage = true;
      this.lageZuletzt = zeit;
      const pm = vp.views[0]?.projectionMatrix;
      if (pm && pm[5] > 0) this.fov = Math.round((2 * Math.atan(1 / pm[5]) * 180) / Math.PI);
    }
    // Einzelne Bilder ohne Lage überbrückt die stehende Kamera. Erst nach einer Viertelsekunde gilt „keine Lage“.
    this.lageDa = !!vp || (this.jeLage && zeit - this.lageZuletzt < 250);

    // Nächster Flächentreffer in der Bildmitte: Wand oder Boden
    let probe: Probe | null = null;
    let probeTreffer: TrefferMitAnker | null = null;
    let boden: T.Vector3 | null = null;
    let bodenAbstand = Infinity;
    if (gut && blick && this.hitQuelle) {
      let erster: XRHitTestResult | undefined;
      let pose: XRPose | undefined;
      try { erster = frame.getHitTestResults(this.hitQuelle)[0]; pose = erster?.getPose(raum); } catch { /* Quelle gerade nicht bereit */ }
      if (pose) {
        const m = new T.Matrix4().fromArray(pose.transform.matrix);
        const p = new T.Vector3().setFromMatrixPosition(m);
        const n = new T.Vector3(0, 1, 0).transformDirection(m);
        probe = wandProbe(p, n, blick.o);
        if (probe) probeTreffer = erster as TrefferMitAnker;
        const tiefe = blick.o.y - p.y;
        if (!probe && n.y > 0.9 && tiefe > 0.35 && tiefe < 2.6) {
          boden = p;
          bodenAbstand = p.distanceTo(blick.o);
          // Der Boden ist die tiefste waagerechte Fläche: Tische und Sideboards liegen deutlich höher.
          if (this.bodenHoehe === null || p.y < this.bodenHoehe - 0.12) this.bodenHoehe = p.y;
          else if (Math.abs(p.y - this.bodenHoehe) < 0.12) this.bodenHoehe += (p.y - this.bodenHoehe) * 0.1;
        }
      }
    }

    if (this.phase === 'zielen') {
      if (this.finder.update(probe, zeit) === 'neu') this.cb.log('AR: Wand erkannt');
      const mess = gut && blick ? this.finder.ziel(blick) : null;
      // Liegt der Boden näher als der Schnitt mit der Wandebene, zielt man auf den Boden, nicht auf die Wand.
      const messOk = !!mess && !(bodenAbstand < mess.abstand - 0.1);
      // Eine erkannte Wand, die 1,5 s nicht mehr im Blick ist, wird vergessen: an der neuen Stelle neu beginnen.
      // Eine von Hand über den Boden eingemessene Wand bleibt.
      if (gut && !messOk && this.finder.wand && this.finder.wand.quelle !== 'boden') {
        if (!this.ohneZielSeit) this.ohneZielSeit = zeit;
        else if (zeit - this.ohneZielSeit > 1500) { this.finder.reset(); this.ohneZielSeit = 0; this.cb.log('AR: Wand aus dem Blick, neu'); }
      } else if (gut) this.ohneZielSeit = 0;
      // Zwischen „gemessene Wand“ und „schwebt“ nicht flattern: Ein Wechsel muss 200 ms anhalten.
      const will = messOk ? 'mess' : 'schweb';
      if (will === this.modus) this.modusSeit = 0;
      else {
        if (!this.modusSeit) this.modusSeit = zeit;
        if (zeit - this.modusSeit >= 200 || (this.modus === 'mess' && !mess)) {
          this.modus = will;
          this.modusSeit = 0;
          if (this.ziel.visible) this.zielWechsel = zeit;
        }
      }
      let z: { p: T.Vector3; n: T.Vector3; abstand: number } | null = null;
      let geschaetzt = false;
      if (this.modus === 'mess' && mess) z = mess;
      else if (blick && hoch) {
        // Ohne gemessene Wand schwebt das Bild im angenommenen Abstand vor dem Handy. Das geht immer,
        // auch wenn das Handy seine Position gerade nicht kennt: Die Lage ist relativ zur Kamera.
        const s = wandImAbstand(blick, this.abstand, hoch);
        // Starr an der Bildmitte, ohne Nachziehen: Das Bild soll vor dem Festsetzen nie „schwimmen“.
        // Nur ein Wechsel des Abstands gleitet kurz.
        if (this.schwebe && Math.abs(this.schwebeAbstand - this.abstand) > 1e-3) this.zielWechsel = zeit;
        this.schwebeAbstand = this.abstand;
        this.schwebe = { p: s.p, n: s.n };
        z = { p: s.p.clone(), n: s.n.clone(), abstand: this.abstand };
        geschaetzt = true;
      }
      if (!geschaetzt) this.schwebe = null;
      if (z) {
        this.zielGeschaetzt = geschaetzt;
        this.zielAbstand = z.abstand;
        this.zielZuletzt = zeit;
        // Beim Wechsel zwischen angenommener und gemessener Wand kurz gleiten statt springen
        if (zeit - this.zielWechsel < 350) this.ziel.position.lerp(z.p, 0.3);
        else this.ziel.position.copy(z.p);
        wandBasis(z.n, this.ziel.quaternion);
        this.ziel.visible = true;
        this.zielRing.forEach((m) => { m.visible = !geschaetzt; });
        if (this.wunsch.aufhaengen && !gut) {
          // Ohne verlässliche Position lässt sich nichts im Raum festmachen. Das Bild bleibt da und schwebt weiter.
          this.cb.hinweis('Die Kamera sieht gerade zu wenig vom Raum. Geh einen Schritt zurück, dann lässt sich das Bild festsetzen.', 3800);
        } else if (this.wunsch.aufhaengen && blick) {
          const amTreffer = !geschaetzt && probe && this.finder.wand && passt(this.finder.wand, probe, 10, 0.05) ? probeTreffer : null;
          this.bild = { p: z.p.clone(), n: z.n.clone() };
          this.bildQuelle = geschaetzt ? 'abstand' : this.finder.wand?.quelle ?? 'treffer';
          this.fixAuge = geschaetzt ? blick.o.clone() : null;
          this.schnapp.reset();
          this.schnappZiel = null;
          this.haftung.reset();
          this.loeseAnker();
          this.verankere(frame, amTreffer);
          this.ziel.visible = false;
          this.setzeAnkerLage();
          this.anker.visible = true;
          this.setzePhase('haengt');
          vibriere(15);
          this.cb.log(`AR: festgesetzt in ${z.abstand.toFixed(2)} m, ${geschaetzt ? 'Abstand angenommen' : `Wand aus ${this.bildQuelle}`}`);
        }
      } else {
        // Gar keine Lage vom Handy: Die Oberfläche zeigt das Bild so lange selbst. Kurze Aussetzer überbrücken.
        if (!this.lageDa) this.ziel.visible = false;
        if (this.wunsch.aufhaengen) this.cb.hinweis('Die Kamera findet sich noch zurecht. Schwenk kurz über Boden und Möbel, dann lässt sich das Bild festsetzen.', 3800);
      }
      this.wunsch.aufhaengen = false;
    } else if (this.phase === 'boden') {
      this.schrittBoden(boden, blick, gut);
    } else if (this.phase === 'haengt' && this.bild) {
      this.schrittHaengt(zeit, dt, frame, vp, gut, probe, blick?.o ?? null);
    }
    this.wunsch.bodenPunkt = false;

    this.melde();
    if (this.cb.hud && zeit - this.hudZeit > 250) {
      this.hudZeit = zeit;
      const w = this.finder.wand;
      this.cb.hud([
        `Phase ${this.phase} · Tracking ${gut ? 'gut' : vp ? 'nur Drehung' : 'keine Lage'} · Treffer ${probe ? 'Wand' : boden ? 'Boden' : this.hitQuelle ? '–' : 'aus'} · Winkel ${this.fov}°`,
        `Wand ${w ? `${w.quelle} n=${w.n.x.toFixed(2)},${w.n.z.toFixed(2)} Proben ${w.proben}` : '–'} · Bild ${this.bild ? this.bildQuelle : this.zielGeschaetzt ? `schwebt ${this.abstand} m` : `Wand in ${this.zielAbstand.toFixed(2)} m`}`,
        `Anker ${this.v.anker ? (this.ankerOk ? 'aktiv' : 'ohne Lage') : this.v.neu ? 'kommt' : this.v.geht ? '–' : 'nicht unterstützt'} · Eingabe ${this.eingabeArt} · DOM ${this.domZeiger.size} · XR ${this.xrQuellen.size}`,
      ].join('\n'));
    }
  }

  private schrittBoden(treffer: T.Vector3 | null, blick: Strahl | null, gut: boolean) {
    // Direkt an der Wand hört die erkannte Bodenfläche oft ein Stück vorher auf. Ist die Bodenhöhe bekannt,
    // reicht der Blickstrahl: Er wird mit der (unendlichen) Bodenebene geschnitten.
    let boden: T.Vector3 | null = null;
    const h = this.bodenHoehe;
    if (gut && blick && h !== null) {
      if (treffer && Math.abs(treffer.y - h) < 0.12) boden = treffer;
      else if (blick.d.y < -0.17) {
        const t = (h - blick.o.y) / blick.d.y;
        if (t > 0.3 && t < 7) boden = blick.o.clone().addScaledVector(blick.d, t);
      }
    }
    if (boden) this.bodenZiel = this.bodenZiel ? this.bodenZiel.lerp(boden, 0.5) : boden.clone();
    else this.bodenZiel = null;
    const z = this.bodenZiel;
    this.bodenRing.visible = !!z;
    if (z) this.bodenRing.position.copy(z).setY(z.y + 0.004);
    const a = this.bodenPunkte[0];
    this.bodenLinie.visible = !!(a && z);
    if (a && z) {
      const mitte = new T.Vector3().addVectors(a, z).multiplyScalar(0.5);
      const laenge = Math.max(0.01, Math.hypot(z.x - a.x, z.z - a.z));
      this.bodenLinie.position.copy(mitte).setY(Math.max(a.y, z.y) + 0.003);
      this.bodenLinie.scale.set(laenge, 1, 1);
      this.bodenLinie.rotation.set(-Math.PI / 2, Math.atan2(-(z.z - a.z), z.x - a.x), 0, 'YXZ');
    }
    if (!this.wunsch.bodenPunkt) return;
    if (!z || !gut || !blick) {
      this.cb.hinweis(h === null ? 'Der Boden ist noch nicht erkannt. Schwenk kurz über den Boden vor dir.' : 'Ziel auf die Kante zwischen Boden und Wand, bis der Ring erscheint.', 2800);
      return;
    }
    if (!a) {
      this.bodenPunkte.push(z.clone());
      this.bodenMarken[0].position.copy(z).setY(z.y + 0.005);
      this.bodenMarken[0].visible = true;
      vibriere(10);
      return;
    }
    const wand = wandAusBodenkante(a, z, blick.o);
    if (!wand) { this.cb.hinweis('Der zweite Punkt liegt zu nah am ersten. Geh an der Wand ein Stück weiter.', 2800); return; }
    this.finder.setze(wand.p, wand.n, this.letzteZeit, 'boden');
    this.bodenPunkte = [];
    this.bodenGrafik.visible = false;
    vibriere(15);
    this.cb.log('AR: Wand über die Bodenkante eingemessen');
    this.cb.hinweis('Wand eingemessen. Schwenk jetzt nach oben zur Stelle für dein Bild.', 3200);
    this.modus = 'mess';
    this.modusSeit = 0;
    this.setzePhase('zielen');
  }

  private schrittHaengt(zeit: number, dt: number, frame: FrameMitAnker, vp: XRViewerPose | undefined, gut: boolean, probe: Probe | null, auge: T.Vector3 | null) {
    const b = this.bild!;
    this.folgeAnker(frame, zeit, gut);
    if (this.wunsch.neuVerankern && gut) { this.wunsch.neuVerankern = false; this.verankere(frame, null); }

    if (this.bildQuelle === 'abstand') this.schrittGeschaetzt(zeit, dt, gut, probe, auge);
    this.wunsch.tiefe = 0;

    // Wandhaftung: passende Treffer nahe am Bild messen den Versatz zur echten Wand
    if (this.bildQuelle !== 'abstand' && gut && probe && !this.greifen && this.bewegbar && b.n.dot(probe.n) > 0.978
      && imBild(probe.p, b.p, b.n, this.groesse.w, this.groesse.h, 0.35)) {
      this.haftung.messe(vorEbene(b, probe.p), zeit);
    }
    const nach = this.bewegbar && !this.greifen ? this.haftung.schritt(dt) : 0;
    if (nach) { b.p.addScaledVector(b.n, nach); this.merkeRelativ(); }

    // Verschieben: Bild anfassen und auf der Wandebene ziehen
    const s = gut && vp ? this.fingerStrahl(frame, vp.views[0]) : null;
    // Fingerrichtung relativ zum Handy: Nur eine Bewegung des Fingers auf dem Bildschirm löst das Ziehen aus,
    // nicht das Gehen oder Schwenken mit ruhendem Finger.
    const sKam = s && vp ? s.d.clone().transformDirection(this.hilfsM.fromArray(vp.transform.inverse.matrix)) : null;
    if (!s || !sKam) {
      if (this.greifen?.bewegt) {
        // Nach größeren Wegen einen frischen Anker nah am Bild holen
        if (this.v.geht && (!this.v.anker || this.v.ursprung.distanceTo(b.p) > 0.6)) this.wunsch.neuVerankern = true;
        // Ab jetzt gilt der Standpunkt, von dem aus das Bild zurechtgerückt wurde
        if (this.fixAuge && auge) this.fixAuge.copy(auge);
        this.cb.log('AR: verschoben');
      }
      this.greifen = null;
      if (!this.domZeiger.size && !this.xrQuellen.size) this.fehlgriff = false;
    } else if (!this.greifen && !this.fehlgriff) {
      const t = strahlAufWand(s, b, 82, 12);
      const rand = Math.max(0.08, 0.05 * (t?.t ?? 1));
      if (t && imBild(t.p, b.p, b.n, this.groesse.w, this.groesse.h, rand)) {
        this.greifen = { versatz: b.p.clone().sub(t.p), start: sKam, bewegt: false };
      } else {
        this.fehlgriff = true;
        if (zeit - this.fehlgriffHinweis > 6000) { this.fehlgriffHinweis = zeit; this.cb.hinweis('Zum Verschieben das Bild anfassen und ziehen.', 2400); }
      }
    } else if (this.greifen && this.bewegbar) {
      const g = this.greifen;
      const t = strahlAufWand(s, b, 82, 12);
      if (t && !g.bewegt && sKam.angleTo(g.start) > 0.012) {
        // Erst ab einer kleinen Bewegung ziehen, damit ein Tipp nichts verrückt. Ohne Sprung einsetzen.
        g.bewegt = true;
        g.versatz.copy(b.p).sub(t.p);
        this.haftung.reset();
        this.schnapp.reset();
        this.schnappZiel = null;
        vibriere(8);
      }
      if (t && g.bewegt) {
        b.p.copy(t.p).add(g.versatz);
        this.merkeRelativ();
      }
    }
    this.griffUmriss.visible = !!this.greifen?.bewegt;

    this.setzeAnkerLage();
    // Das Bild bleibt immer sichtbar. Ohne Lage vom Handy steht die Kamera still, das Bild bleibt am Bildschirm
    // stehen und sitzt wieder an seiner Stelle, sobald das Handy sich zurechtfindet.
    this.anker.visible = true;
  }

  /**
   * Bild hängt nur über den angenommenen Abstand: von Hand nachstellbar, und sobald das Handy die Wand an
   * dieser Stelle doch erkennt, rückt das Bild von selbst an die echte Wand. Beides entlang des Blicks vom
   * Standpunkt beim Festsetzen: Von dort aus gesehen bleibt das Bild, wo es ist, es ändert nur die Entfernung.
   */
  private schrittGeschaetzt(zeit: number, dt: number, gut: boolean, probe: Probe | null, auge: T.Vector3 | null) {
    const b = this.bild!;
    if (!this.bewegbar || this.greifen) return;
    if (this.wunsch.tiefe) {
      const von = this.fixAuge ?? auge;
      const zu = von ? new T.Vector3().subVectors(von, b.p) : b.n.clone();
      const weite = zu.length();
      // nie näher als 40 cm an den Standpunkt heran und höchstens 8 m weg
      const schritt = Math.max(Math.min(this.wunsch.tiefe, weite - 0.4), weite - 8);
      if (weite > 1e-3) b.p.addScaledVector(zu.divideScalar(weite), schritt);
      this.merkeRelativ();
      this.schnapp.reset();
      this.schnappZiel = null;
    }
    if (!this.schnappZiel && gut && probe && imBild(probe.p, b.p, b.n, this.groesse.w, this.groesse.h, 0.4)) {
      this.schnappZiel = this.schnapp.messe(probe, b, zeit, this.fixAuge);
      if (this.schnappZiel) this.cb.log(`AR: Wand am Bild erkannt, Versatz ${vorEbene(b, this.schnappZiel.p).toFixed(2)} m`);
    }
    const ziel = this.schnappZiel;
    if (!ziel) return;
    const weg = ziel.p.distanceTo(b.p);
    const max = (0.6 * dt) / 1000;
    if (weg <= max) b.p.copy(ziel.p);
    else b.p.lerp(ziel.p, max / weg);
    b.n.lerp(ziel.n, Math.min(1, dt / 200)).setY(0).normalize();
    if (weg <= max && b.n.dot(ziel.n) > 0.99999) {
      b.n.copy(ziel.n);
      this.bildQuelle = 'treffer';
      this.fixAuge = null;
      this.schnappZiel = null;
      this.haftung.reset();
      if (this.v.geht) this.wunsch.neuVerankern = true;
      vibriere(10);
      this.cb.hinweis('Wand erkannt. Das Bild sitzt jetzt genau.', 2600);
    }
    this.merkeRelativ();
  }

  private setzeAnkerLage() {
    if (!this.bild) return;
    this.anker.position.copy(this.bild.p);
    wandBasis(this.bild.n, this.anker.quaternion);
  }

  // ---------------------------------------------------------------- Status und Ende

  private setzePhase(p: ArPhase) {
    if (this.phase === p) return;
    this.phase = p;
    this.cb.log(`AR: Phase ${p}`);
    this.melde();
  }

  private get geschaetzt() { return this.phase === 'haengt' ? this.bildQuelle === 'abstand' : this.phase === 'zielen' && this.zielGeschaetzt; }

  /** Abstand zur Wand für die Anzeige (m): beim Schweben die Annahme, sonst der gemessene bzw. nachgestellte Wert. */
  private get abstandJetzt() {
    if (this.phase === 'haengt' && this.bild && this.fixAuge) {
      return Math.round(Math.hypot(this.bild.p.x - this.fixAuge.x, this.bild.p.z - this.fixAuge.z) * 20) / 20;
    }
    if (this.phase === 'zielen' && !this.zielGeschaetzt) return Math.round(this.zielAbstand * 10) / 10;
    return this.abstand;
  }

  private melde() {
    const s: ArStatus = {
      phase: this.phase,
      tracking: this.trackingGut,
      greift: !!this.greifen?.bewegt,
      bodenPunkte: this.bodenPunkte.length,
      bodenZiel: !!this.bodenZiel,
      wandBekannt: !!this.finder.wand,
      bodenBekannt: this.bodenHoehe !== null,
      geschaetzt: this.geschaetzt,
      lage: this.lageDa,
      abstand: this.abstandJetzt,
      fov: this.fov,
    };
    const k = JSON.stringify(s);
    if (k === this.letzterStatus) return;
    this.letzterStatus = k;
    this.cb.status(s);
  }

  /** Für Tests und die Diagnose: aktuelle Lage in Referenzraum-Koordinaten. */
  diagnose() {
    return {
      phase: this.phase,
      bild: this.bild ? { p: this.bild.p.toArray(), n: this.bild.n.toArray() } : null,
      ziel: this.ziel.visible ? { p: this.ziel.position.toArray() } : null,
      wand: this.finder.wand ? { p: this.finder.wand.p.toArray(), n: this.finder.wand.n.toArray(), quelle: this.finder.wand.quelle } : null,
      anker: this.v.anker ? (this.ankerOk ? 'aktiv' : 'ohne Lage') : this.v.neu ? 'kommt' : 'keiner',
      sichtbar: this.anker.visible,
      greift: !!this.greifen?.bewegt,
      geschaetzt: this.geschaetzt,
      groesse: this.groesse,
      tracking: this.trackingGut,
      lage: this.lageDa,
      abstand: this.abstandJetzt,
      modus: this.modus,
      auge: this.fixAuge ? this.fixAuge.toArray() : null,
    };
  }

  private beiEnde = () => {
    if (!this.aktiv) return;
    this.aktiv = false;
    this.renderer.setAnimationLoop(null);
    try { this.hitQuelle?.cancel(); } catch { /* egal */ }
    this.v.gen++;
    this.abbau.forEach((f) => f());
    this.abbau = [];
    this.domZeiger.clear();
    this.xrQuellen.clear();
    this.xrStart.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.cb.log('AR: beendet');
    this.cb.ende();
  };
}
