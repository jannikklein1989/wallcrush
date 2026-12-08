/**
 * iOS Quick Look: USDZ mit Wand-Verankerung (vertikale Ebene) selbst erzeugen.
 * Hintergrund: model-viewer lässt bei ar-placement="wall" die Verankerung im
 * automatisch erzeugten USDZ weg. Dann sucht Quick Look den Boden statt der Wand.
 */
import type { Tafel } from './glb';

export async function baueUsdz(tafeln: Tafel[]): Promise<Blob> {
  const THREE = await import('three');
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
  const szene = new THREE.Scene();
  const gruppe = new THREE.Group();
  // Mittelpunkt des Sets auf den Ursprung legen, damit Quick Look es mittig an die Wand hängt
  const minX = Math.min(...tafeln.map((t) => t.x)), maxX = Math.max(...tafeln.map((t) => t.x + t.w));
  const minY = Math.min(...tafeln.map((t) => t.y)), maxY = Math.max(...tafeln.map((t) => t.y + t.h));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  for (const t of tafeln) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = t.bild;
    await img.decode();
    const c = document.createElement('canvas');
    const s = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(t.w, t.h), mat);
    mesh.position.set(t.x + t.w / 2 - cx, t.y + t.h / 2 - cy, 0.004);
    gruppe.add(mesh);
  }
  szene.add(gruppe);
  const exporter = new USDZExporter();
  const daten = await exporter.parseAsync(szene, {
    ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'vertical' } },
    quickLookCompatible: true,
  } as never);
  return new Blob([daten as BlobPart], { type: 'model/vnd.usdz+zip' });
}
