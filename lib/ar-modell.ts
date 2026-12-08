/**
 * AR-Modell (GLB für Android/model-viewer, USDZ für iOS Quick Look) aus einer gemeinsamen three-Szene.
 * Realismus-Stellschrauben (erster Vorschlag):
 *  - Papier matt: roughness 1, metalness 0, keine Emission.
 *  - Bild leicht gedämpft (BILD_DAEMPFUNG), weil AR-Ansichten Texturen heller wirken lassen als ein echter Druck.
 *  - Echte Tiefe: Poster auf 3-mm-Platte, Rahmen 2 cm breit und 2,5 cm tief, Bild 8 mm zurückgesetzt.
 */
export type Tafel = { bild: string; x: number; y: number; w: number; h: number }; // Meter, x/y = linke untere Ecke
export type RahmenId = 'ohne' | 'schwarz' | 'weiss' | 'eiche' | 'beige';

export const RAHMEN: { id: RahmenId; name: string; farbe: string }[] = [
  { id: 'ohne', name: 'Ohne', farbe: 'transparent' },
  { id: 'schwarz', name: 'Schwarz', farbe: '#1d1c1b' },
  { id: 'weiss', name: 'Weiß', farbe: '#efede8' },
  { id: 'eiche', name: 'Eiche', farbe: '#9a6b42' },
  { id: 'beige', name: 'Beige', farbe: '#d6c4a3' },
];

const BILD_DAEMPFUNG = 0xe4e4e4; // ~89 % Helligkeit, multipliziert mit der Textur
const RAHMEN_BREITE = 0.02;
const RAHMEN_TIEFE = 0.025;
const PLATTE = 0.003;

const canvasCache = new Map<string, Promise<HTMLCanvasElement>>();
function ladeCanvas(src: string, maxKante = 1400) {
  const k = `${src}|${maxKante}`;
  if (!canvasCache.has(k)) canvasCache.set(k, ladeCanvasNeu(src, maxKante));
  return canvasCache.get(k)!;
}
async function ladeCanvasNeu(src: string, maxKante: number) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const s = Math.min(1, maxKante / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Einfache Holzmaserung für den Eichenrahmen, längs zur Leiste. */
function holzCanvas(laengs: 'x' | 'y') {
  const c = document.createElement('canvas');
  c.width = laengs === 'x' ? 512 : 64;
  c.height = laengs === 'x' ? 64 : 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9a6b42';
  g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 26; i++) {
    const p = r() * 64, a = 0.05 + r() * 0.12, d = 0.6 + r() * 1.6;
    g.strokeStyle = r() > 0.5 ? `rgba(60,35,15,${a})` : `rgba(200,160,110,${a})`;
    g.lineWidth = d;
    g.beginPath();
    for (let t = 0; t <= 512; t += 16) {
      const q = p + Math.sin(t / 60 + i) * 2;
      if (laengs === 'x') (t ? g.lineTo(t, q) : g.moveTo(t, q));
      else (t ? g.lineTo(q, t) : g.moveTo(q, t));
    }
    g.stroke();
  }
  return c;
}

/** Gruppe mit Bild(ern), Platte und Rahmen. Mitte im Ursprung, Rückseite bei z = 0, Vorderseite zeigt nach +Z. */
export async function baueGruppe(tafeln: Tafel[], rahmen: RahmenId) {
  const THREE = await import('three');
  const szene = new THREE.Group();
  const minX = Math.min(...tafeln.map((t) => t.x)), maxX = Math.max(...tafeln.map((t) => t.x + t.w));
  const minY = Math.min(...tafeln.map((t) => t.y)), maxY = Math.max(...tafeln.map((t) => t.y + t.h));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;

  const rd = RAHMEN.find((r) => r.id === rahmen)!;
  const holz = rahmen === 'eiche';
  const texHolz = (l: 'x' | 'y') => {
    const t = new THREE.CanvasTexture(holzCanvas(l));
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.mimeType = 'image/jpeg';
    return t;
  };
  const rahmenMat = (l: 'x' | 'y') => new THREE.MeshStandardMaterial(
    holz
      ? { map: texHolz(l), roughness: 0.85, metalness: 0 }
      : { color: new THREE.Color(rd.farbe), roughness: rahmen === 'schwarz' ? 0.7 : 0.85, metalness: 0 },
  );
  const matX = rahmen !== 'ohne' ? rahmenMat('x') : null;
  const matY = rahmen !== 'ohne' ? rahmenMat('y') : null;
  const kanteMat = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 1, metalness: 0 });

  // Im Wandset liegt der Rahmen innerhalb des Platzes, sonst würden sich Rahmen in engen Lücken überlappen
  const innen = rahmen !== 'ohne' && tafeln.length > 1;
  for (const t0 of tafeln) {
    const t = innen ? { ...t0, x: t0.x + RAHMEN_BREITE, y: t0.y + RAHMEN_BREITE, w: t0.w - 2 * RAHMEN_BREITE, h: t0.h - 2 * RAHMEN_BREITE } : t0;
    const mx = t.x + t.w / 2 - cx, my = t.y + t.h / 2 - cy;
    const tex = new THREE.CanvasTexture(await ladeCanvas(t.bild));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.mimeType = 'image/jpeg';
    const bildMat = new THREE.MeshStandardMaterial({ map: tex, color: BILD_DAEMPFUNG, roughness: 1, metalness: 0 });

    // Trägerplatte (gibt dem Poster eine sichtbare Kante statt „Aufkleber“-Look)
    const zBild = rahmen === 'ohne' ? PLATTE : RAHMEN_TIEFE - 0.008;
    const platte = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, zBild), kanteMat);
    platte.position.set(mx, my, zBild / 2);
    szene.add(platte);
    const bild = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), bildMat);
    bild.position.set(mx, my, zBild + 0.0005);
    szene.add(bild);

    if (matX && matY) {
      const b = RAHMEN_BREITE, d = RAHMEN_TIEFE;
      const aussenW = t.w + 2 * b;
      const leisten: [number, number, number, number, 'x' | 'y'][] = [
        [mx, my + t.h / 2 + b / 2, aussenW, b, 'x'],
        [mx, my - t.h / 2 - b / 2, aussenW, b, 'x'],
        [mx - t.w / 2 - b / 2, my, b, t.h, 'y'],
        [mx + t.w / 2 + b / 2, my, b, t.h, 'y'],
      ];
      for (const [x, y, w, h, l] of leisten) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), l === 'x' ? matX : matY);
        m.position.set(x, y, d / 2);
        szene.add(m);
      }
    }
  }
  return szene;
}

async function baueSzene(tafeln: Tafel[], rahmen: RahmenId) {
  const THREE = await import('three');
  const s = new THREE.Scene();
  s.add(await baueGruppe(tafeln, rahmen));
  return s;
}

export async function baueGlb(tafeln: Tafel[], rahmen: RahmenId = 'ohne'): Promise<Blob> {
  const szene = await baueSzene(tafeln, rahmen);
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const daten = await new GLTFExporter().parseAsync(szene, { binary: true });
  return new Blob([daten as ArrayBuffer], { type: 'model/gltf-binary' });
}

/**
 * iOS Quick Look: eigenes USDZ mit Wand-Verankerung (vertikale Ebene).
 * model-viewer lässt bei ar-placement="wall" die Verankerung im Auto-USDZ weg, dann sucht Quick Look den Boden.
 */
export async function baueUsdz(tafeln: Tafel[], rahmen: RahmenId = 'ohne'): Promise<Blob> {
  const szene = await baueSzene(tafeln, rahmen);
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
  const daten = await new USDZExporter().parseAsync(szene, {
    ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'vertical' } },
    quickLookCompatible: true,
  } as never);
  return new Blob([daten as BlobPart], { type: 'model/vnd.usdz+zip' });
}

/** Tafeln für ein Einzelbild: lange Kante in cm. */
export function tafelnEinzel(m: { w: number; h: number }, bild: string, kanteCm: number): Tafel[] {
  const r = m.w / m.h;
  return [{ bild, x: 0, y: 0, w: (r >= 1 ? kanteCm : kanteCm * r) / 100, h: (r >= 1 ? kanteCm / r : kanteCm) / 100 }];
}

/** Tafeln für ein Wandset: Gesamtbreite in cm. Anordnung hat y nach unten, Tafel y nach oben. */
export function tafelnSet(
  a: { breite: number; hoehe: number; plaetze: { motiv: { id: string }; x: number; y: number; w: number; h: number }[] },
  breiteCm: number,
  bild: (m: { id: string }) => string,
): Tafel[] {
  const s = breiteCm / 100 / a.breite;
  return a.plaetze.map((p) => ({ bild: bild(p.motiv), x: p.x * s, y: (a.hoehe - p.y - p.h) * s, w: p.w * s, h: p.h * s }));
}
