/**
 * AR-Foto (erster Vorschlag): Kamerabild (WebXR Raw Camera Access, Chrome Android ab 107)
 * + gerendertes Poster zu einem Bild zusammensetzen. Muss innerhalb des XR-Frames aufgerufen werden,
 * weil die Kamera-Textur nur dort gültig ist.
 */
import type * as THREEType from 'three';

type CamView = XRView & { camera?: { width: number; height: number } };
type Binding = { getCameraImage: (c: unknown) => WebGLTexture | null };

let prog: WebGLProgram | null = null;
function programm(gl: WebGL2RenderingContext | WebGLRenderingContext) {
  if (prog) return prog;
  const sh = (typ: number, src: string) => { const s = gl.createShader(typ)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}'));
  gl.linkProgram(p);
  prog = p;
  return p;
}

/** Liest das Kamerabild als RGBA (Zeilen von unten nach oben). null, wenn nicht verfügbar. */
function kameraPixel(gl: WebGL2RenderingContext | WebGLRenderingContext, binding: Binding, view: CamView) {
  if (!view.camera) return null;
  const tex = binding.getCameraImage(view.camera);
  if (!tex) return null;
  const { width: w, height: h } = view.camera;
  const ziel = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, ziel);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ziel, 0);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
  const p = programm(gl);
  gl.useProgram(p);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(p, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(gl.getUniformLocation(p, 't'), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.disableVertexAttribArray(loc);
  gl.deleteBuffer(buf); gl.deleteFramebuffer(fb); gl.deleteTexture(ziel);
  return { w, h, px };
}

// linear → sRGB (Render-Targets liefert three linear)
const LUT = new Uint8Array(256).map((_, i) => {
  const c = i / 255;
  return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
});

function aufCanvas(w: number, h: number, px: Uint8Array, linear: boolean) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const q = (h - 1 - y) * w * 4, z = y * w * 4; // vertikal spiegeln
    for (let i = 0; i < w * 4; i += 4) {
      const a = px[q + i + 3];
      // Render-Ziel ist vormultipliziert: an Kanten zurückrechnen
      const f = linear && a > 0 && a < 255 ? 255 / a : 1;
      for (let k = 0; k < 3; k++) {
        const v = Math.min(255, Math.round(px[q + i + k] * f));
        img.data[z + i + k] = linear ? LUT[v] : v;
      }
      img.data[z + i + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function arFoto(opts: {
  T: typeof THREEType;
  renderer: THREEType.WebGLRenderer;
  szene: THREEType.Scene;
  frame: XRFrame;
  raum: XRReferenceSpace;
  binding: Binding;
  xrKamera: THREEType.PerspectiveCamera;
  ausblenden: (THREEType.Object3D | undefined)[];
}): HTMLCanvasElement | null {
  const { T, renderer, szene, frame, raum, binding, xrKamera } = opts;
  const pose = frame.getViewerPose(raum);
  const view = pose?.views[0] as CamView | undefined;
  if (!view) return null;
  const gl = renderer.getContext();
  const kam = kameraPixel(gl, binding, view);
  renderer.resetState();
  if (!kam) return null;
  const { w, h } = kam;

  // Poster mit derselben Kamera in ein eigenes Ziel rendern (transparent)
  const rt = new T.WebGLRenderTarget(w, h, { samples: 4 });
  const cam = new T.PerspectiveCamera();
  cam.projectionMatrix.copy(xrKamera.projectionMatrix);
  cam.projectionMatrixInverse.copy(xrKamera.projectionMatrixInverse);
  cam.matrixWorld.copy(xrKamera.matrixWorld);
  cam.matrixWorldInverse.copy(xrKamera.matrixWorldInverse);
  cam.matrixAutoUpdate = false;
  (cam as unknown as { matrixWorldAutoUpdate: boolean }).matrixWorldAutoUpdate = false;
  const sichtbar = opts.ausblenden.map((o) => o?.visible);
  opts.ausblenden.forEach((o) => o && (o.visible = false));
  const farbe = new T.Color();
  renderer.getClearColor(farbe);
  const alpha = renderer.getClearAlpha();
  renderer.xr.enabled = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(szene, cam);
  const szenePx = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, szenePx);
  renderer.setRenderTarget(null);
  renderer.xr.enabled = true;
  renderer.setClearColor(farbe, alpha);
  opts.ausblenden.forEach((o, i) => o && (o.visible = !!sichtbar[i]));
  rt.dispose();

  const bild = aufCanvas(w, h, kam.px, false);
  const poster = aufCanvas(w, h, szenePx, true);
  const ctx = bild.getContext('2d')!;
  ctx.drawImage(poster, 0, 0);
  // Wasserzeichen
  const fs = Math.round(w * 0.03);
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = fs * 0.4;
  ctx.fillText('wallcrush.de', fs, h - fs);
  return bild;
}
