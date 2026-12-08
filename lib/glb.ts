/**
 * Baut im Browser ein kleines GLB (glTF binär) aus flachen Bildtafeln in echter Größe (Meter).
 * Die Vorderseite zeigt nach +Z, damit model-viewer sie mit ar-placement="wall" an die Wand hängt.
 * iOS: model-viewer erzeugt daraus selbst das USDZ für Quick Look.
 */
export type Tafel = { bild: string; x: number; y: number; w: number; h: number }; // Meter, x/y = linke untere Ecke

async function alsJpeg(src: string, maxKante = 1400): Promise<ArrayBuffer> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const s = Math.min(1, maxKante / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.88));
  return blob.arrayBuffer();
}

export async function baueGlb(tafeln: Tafel[]): Promise<Blob> {
  const teile: ArrayBuffer[] = [];
  let laenge = 0;
  const bufferViews: object[] = [];
  const add = (buf: ArrayBuffer, target?: number) => {
    const pad = (4 - (laenge % 4)) % 4;
    if (pad) { teile.push(new ArrayBuffer(pad)); laenge += pad; }
    bufferViews.push({ buffer: 0, byteOffset: laenge, byteLength: buf.byteLength, ...(target ? { target } : {}) });
    teile.push(buf);
    laenge += buf.byteLength;
    return bufferViews.length - 1;
  };
  const accessors: object[] = [];
  const primitives: object[] = [];
  const materials: object[] = [];
  const images: object[] = [];
  const textures: object[] = [];
  const dicke = 0.004; // 4 mm vor der Wand

  for (let i = 0; i < tafeln.length; i++) {
    const t = tafeln[i];
    const pos = new Float32Array([t.x, t.y, dicke, t.x + t.w, t.y, dicke, t.x + t.w, t.y + t.h, dicke, t.x, t.y + t.h, dicke]);
    const nor = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
    const uv = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
    const idx = new Uint16Array([0, 1, 2, 0, 2, 3]);
    const bp = add(pos.buffer, 34962), bn = add(nor.buffer, 34962), bu = add(uv.buffer, 34962), bi = add(idx.buffer, 34963);
    const a0 = accessors.length;
    accessors.push(
      { bufferView: bp, componentType: 5126, count: 4, type: 'VEC3', min: [t.x, t.y, dicke], max: [t.x + t.w, t.y + t.h, dicke] },
      { bufferView: bn, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: bu, componentType: 5126, count: 4, type: 'VEC2' },
      { bufferView: bi, componentType: 5123, count: 6, type: 'SCALAR' },
    );
    const bildView = add(await alsJpeg(t.bild));
    images.push({ bufferView: bildView, mimeType: 'image/jpeg' });
    textures.push({ source: i, sampler: 0 });
    materials.push({ pbrMetallicRoughness: { baseColorTexture: { index: i }, metallicFactor: 0, roughnessFactor: 0.9 } });
    primitives.push({ attributes: { POSITION: a0, NORMAL: a0 + 1, TEXCOORD_0: a0 + 2 }, indices: a0 + 3, material: i });
  }

  const json = {
    asset: { version: '2.0', generator: 'Wallcrush' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives }],
    materials, images, textures,
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    accessors, bufferViews,
    buffers: [{ byteLength: laenge + ((4 - (laenge % 4)) % 4) }],
  };
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jsonLen = Math.ceil(enc.length / 4) * 4;
  const jsonChunk = new Uint8Array(jsonLen).fill(0x20);
  jsonChunk.set(enc);
  const binLen = laenge + ((4 - (laenge % 4)) % 4);
  const bin = new Uint8Array(binLen);
  let o = 0;
  for (const tl of teile) { bin.set(new Uint8Array(tl), o); o += tl.byteLength; }
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const kopf = new DataView(new ArrayBuffer(20));
  kopf.setUint32(0, 0x46546c67, true); kopf.setUint32(4, 2, true); kopf.setUint32(8, total, true);
  kopf.setUint32(12, jsonLen, true); kopf.setUint32(16, 0x4e4f534a, true);
  const binKopf = new DataView(new ArrayBuffer(8));
  binKopf.setUint32(0, binLen, true); binKopf.setUint32(4, 0x004e4942, true);
  return new Blob([kopf.buffer, jsonChunk, binKopf.buffer, bin], { type: 'model/gltf-binary' });
}
