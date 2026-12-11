#!/usr/bin/env node
/**
 * Erzeugt beim Build statische AR-Modelle für Einzelmotive: public/ar/<id>-<kante>-<rahmen>.glb
 * Grund: Android Scene Viewer (Fallback, wenn WebXR nicht startet) kann keine im Browser gebauten blob:-Dateien lesen.
 * Gleiche Geometrie wie lib/ar-modell.ts: matt, Bild gedämpft, 3-mm-Platte, Rahmen 2 cm breit / 2,5 cm tief.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const KANTEN = [40, 60, 90];
const RAHMEN = { ohne: null, schwarz: [0x1d, 0x1c, 0x1b], weiss: [0xef, 0xed, 0xe8], eiche: 'holz', beige: [0xd6, 0xc4, 0xa3] };
const RB = 0.02, RT = 0.025, PLATTE = 0.003;
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const DAEMPF = lin(0xe4);

const quelle = await readFile(new URL('../lib/motive.ts', import.meta.url), 'utf8');
const motive = [...quelle.matchAll(/"id": "(poster-\d+)"[\s\S]*?"w": (\d+),\s*"h": (\d+)/g)].map((m) => ({ id: m[1], w: +m[2], h: +m[3] }));
await mkdir(new URL('../public/ar/', import.meta.url), { recursive: true });

// Holzmaserung (längs X) als kleines JPEG
const HW = 256, HH = 32, holzRoh = Buffer.alloc(HW * HH * 3);
let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const streifen = Array.from({ length: 14 }, () => ({ y: rnd() * HH, a: (rnd() - 0.5) * 0.35, f: 0.02 + rnd() * 0.05 }));
for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
  let k = 1;
  for (const s of streifen) { const d = Math.abs(y - s.y - Math.sin(x * s.f) * 1.5); if (d < 0.8) k += s.a; }
  const i = (y * HW + x) * 3; holzRoh[i] = Math.min(255, 0x9a * k); holzRoh[i + 1] = Math.min(255, 0x6b * k); holzRoh[i + 2] = Math.min(255, 0x42 * k);
}
const holzJpg = await sharp(holzRoh, { raw: { width: HW, height: HH, channels: 3 } }).jpeg({ quality: 80 }).toBuffer();

function box(cx, cy, cz, sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, P = [], N = [], U = [], I = [];
  const faces = [
    [[1, 0, 0], [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]],
    [[-1, 0, 0], [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
    [[0, 1, 0], [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]],
    [[0, -1, 0], [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]],
    [[0, 0, 1], [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]],
    [[0, 0, -1], [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]],
  ];
  for (const [n, vs] of faces) {
    const b = P.length / 3;
    vs.forEach(([x, y, z], j) => { P.push(cx + x, cy + y, cz + z); N.push(...n); U.push(j === 1 || j === 2 ? 1 : 0, j >= 2 ? 0 : 1); });
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { P, N, U, I };
}
const ebene = (cx, cy, z, w, h) => ({
  P: [cx - w / 2, cy - h / 2, z, cx + w / 2, cy - h / 2, z, cx + w / 2, cy + h / 2, z, cx - w / 2, cy + h / 2, z],
  N: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], U: [0, 1, 1, 1, 1, 0, 0, 0], I: [0, 1, 2, 0, 2, 3],
});

function glb(teile, bilder) {
  // teile: [{ geo, material }], material: { tex?: index, farbe?: [r,g,b] linear, rough }
  const chunks = []; let len = 0; const views = [], acc = [], prims = [], mats = [];
  const add = (buf, target) => { const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); len += pad; } views.push({ buffer: 0, byteOffset: len, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); len += buf.length; return views.length - 1; };
  const images = bilder.map((b) => ({ bufferView: add(b), mimeType: 'image/jpeg' }));
  for (const { geo, mat } of teile) {
    const p = new Float32Array(geo.P), mn = [0, 1, 2].map((k) => Math.min(...geo.P.filter((_, i) => i % 3 === k))), mx = [0, 1, 2].map((k) => Math.max(...geo.P.filter((_, i) => i % 3 === k)));
    const a = acc.length;
    acc.push(
      { bufferView: add(Buffer.from(p.buffer), 34962), componentType: 5126, count: p.length / 3, type: 'VEC3', min: mn, max: mx },
      { bufferView: add(Buffer.from(new Float32Array(geo.N).buffer), 34962), componentType: 5126, count: p.length / 3, type: 'VEC3' },
      { bufferView: add(Buffer.from(new Float32Array(geo.U).buffer), 34962), componentType: 5126, count: p.length / 3, type: 'VEC2' },
      { bufferView: add(Buffer.from(new Uint16Array(geo.I).buffer), 34963), componentType: 5123, count: geo.I.length, type: 'SCALAR' },
    );
    const pbr = { metallicFactor: 0, roughnessFactor: mat.rough ?? 1 };
    if (mat.tex != null) pbr.baseColorTexture = { index: mat.tex };
    pbr.baseColorFactor = [...(mat.farbe ?? [1, 1, 1]), 1];
    mats.push({ pbrMetallicRoughness: pbr });
    prims.push({ attributes: { POSITION: a, NORMAL: a + 1, TEXCOORD_0: a + 2 }, indices: a + 3, material: mats.length - 1 });
  }
  const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); len += pad; }
  const json = { asset: { version: '2.0', generator: 'Livingcrush' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: prims }],
    materials: mats, images, textures: images.map((_, i) => ({ source: i, sampler: 0 })), samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
    accessors: acc, bufferViews: views, buffers: [{ byteLength: len }] };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(chunks);
  const kopf = Buffer.alloc(12); kopf.writeUInt32LE(0x46546c67, 0); kopf.writeUInt32LE(2, 4); kopf.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const jk = Buffer.alloc(8); jk.writeUInt32LE(j.length, 0); jk.writeUInt32LE(0x4e4f534a, 4);
  const bk = Buffer.alloc(8); bk.writeUInt32LE(bin.length, 0); bk.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([kopf, jk, j, bk, bin]);
}

let n = 0;
for (const m of motive) {
  const jpg = await sharp(await readFile(new URL(`../public/motive/gross/${m.id}.webp`, import.meta.url))).resize(900, 900, { fit: 'inside' }).jpeg({ quality: 82 }).toBuffer();
  const r = m.w / m.h;
  for (const kante of KANTEN) {
    const w = (r >= 1 ? kante : kante * r) / 100, h = (r >= 1 ? kante / r : kante) / 100;
    for (const [rid, farbe] of Object.entries(RAHMEN)) {
      const zB = farbe ? RT - 0.008 : PLATTE;
      const bilder = [jpg]; const teile = [
        { geo: box(0, 0, zB / 2, w, h, zB), mat: { farbe: [lin(0xf3), lin(0xf1), lin(0xec)] } },
        { geo: ebene(0, 0, zB + 0.0005, w, h), mat: { tex: 0, farbe: [DAEMPF, DAEMPF, DAEMPF] } },
      ];
      if (farbe) {
        let mat;
        if (farbe === 'holz') { bilder.push(holzJpg); mat = { tex: 1, rough: 0.85 }; }
        else mat = { farbe: farbe.map(lin), rough: rid === 'schwarz' ? 0.7 : 0.85 };
        const aw = w + 2 * RB;
        for (const [x, y, sx, sy] of [[0, h / 2 + RB / 2, aw, RB], [0, -h / 2 - RB / 2, aw, RB], [-w / 2 - RB / 2, 0, RB, h], [w / 2 + RB / 2, 0, RB, h]])
          teile.push({ geo: box(x, y, RT / 2, sx, sy, RT), mat });
      }
      await writeFile(new URL(`../public/ar/${m.id}-${kante}-${rid}.glb`, import.meta.url), glb(teile, bilder));
      n++;
    }
  }
}
console.log(`AR: ${n} GLB-Dateien erzeugt`);
