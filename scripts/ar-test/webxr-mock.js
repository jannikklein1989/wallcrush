/**
 * WebXR-Simulator für die AR-Ansicht (nur Test, wird nicht ausgeliefert).
 * Wird per Playwright vor dem Seitenstart eingespielt und ersetzt navigator.xr.
 *
 * Anders als gängige Emulatoren bildet er die Macken echter Handys nach:
 *  - „wahre Welt“ (Raum, Kamera) und „Handy-Koordinaten“ sind getrennt. Dazwischen liegt eine Drift, die
 *    langsam wandert und springen kann (ARCore korrigiert seine Karte). Anker hängen an der wahren Welt.
 *  - Wände werden nur dort erkannt, wo Struktur ist (Teilflächen), erst nach einer Weile, anfangs ein paar
 *    Zentimeter daneben und mit Rauschen. Anker an einer Fläche folgen deren Verfeinerung.
 *  - Tracking kann ausfallen (Position eingefroren, keine Treffer, Anker ohne Lage).
 *  - Finger erzeugen DOM-Ereignisse und XR-Eingabequellen wie in Chrome (beforexrselect, select…).
 * Das Kamerabild ist ein gezeichneter Raum. Die Soll-Marke zeigt, wo das Bild in der wahren Welt hängen muss.
 */
(() => {
  // ------------------------------------------------------------ Mathe (Spaltenmatrizen wie WebXR)
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  const M = {
    ident: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul: (a, b) => {
      const o = new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
      return o;
    },
    ausAchsen: (x, y, z, p) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1],
    invStarr: (m) => {
      const x = [m[0], m[1], m[2]], y = [m[4], m[5], m[6]], z = [m[8], m[9], m[10]], p = [m[12], m[13], m[14]];
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, p), -V.dot(y, p), -V.dot(z, p), 1];
    },
    punkt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    richtung: (m, d) => [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]],
    drehY: (w) => { const c = Math.cos(w), s = Math.sin(w); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    schieb: (t) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1],
    perspektive: (fovY, seite, nah, fern) => {
      const f = 1 / Math.tan(fovY / 2);
      return [f / seite, 0, 0, 0, 0, f, 0, 0, 0, 0, (fern + nah) / (nah - fern), -1, 0, 0, (2 * fern * nah) / (nah - fern), 0];
    },
    quat: (m) => {
      const m00 = m[0], m01 = m[4], m02 = m[8], m10 = m[1], m11 = m[5], m12 = m[9], m20 = m[2], m21 = m[6], m22 = m[10];
      const sp = m00 + m11 + m22;
      let x, y, z, w;
      if (sp > 0) { const s = 0.5 / Math.sqrt(sp + 1); w = 0.25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; z = (m10 - m01) * s; }
      else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; }
      else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s; }
      else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s; }
      return { x, y, z, w };
    },
    ausQuat: (q, p) => {
      const { x, y, z, w } = q;
      return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
        2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, p.x, p.y, p.z, 1];
    },
  };
  let saat = 12345;
  const zufall = () => ((saat = (saat * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const gauss = () => (zufall() + zufall() + zufall() + zufall() - 2) / 1.15; // grob normalverteilt, σ ≈ 0,5

  const starr = (matrix) => {
    const m = new Float32Array(matrix);
    const q = M.quat(matrix);
    const t = { matrix: m, position: { x: m[12], y: m[13], z: m[14], w: 1 }, orientation: q };
    Object.defineProperty(t, 'inverse', { get: () => starr(M.invStarr(matrix)) });
    return t;
  };
  if (typeof window.XRRigidTransform === 'undefined') {
    window.XRRigidTransform = function (p = {}, o = {}) {
      return starr(M.ausQuat({ x: o.x || 0, y: o.y || 0, z: o.z || 0, w: o.w === undefined ? 1 : o.w }, { x: p.x || 0, y: p.y || 0, z: p.z || 0 }));
    };
  }

  // ------------------------------------------------------------ Welt
  const flaeche = (name, mitte, n, u, halbU, halbV, erkannt, farbe) => {
    const v = V.cross(n, u);
    return { name, mitte, n, u, v, halbU, halbV, erkannt, farbe };
  };
  /**
   * Raum 4 × 5 m, 2,5 m hoch. Die Kamera startet bei (0, 1.5, 0) und schaut nach −Z auf die Rückwand (z = −2.5).
   * erkannt: { ab: ms, mitteU, mitteV, halbU, halbV, wachstum (m/s), fehler0 (m), tau (ms) } oder null (nie erkannt)
   */
  const raeume = {
    standard: () => [
      flaeche('rueckwand', [0, 1.25, -2.5], [0, 0, 1], [1, 0, 0], 2, 1.25, { ab: 1500, mitteU: 0, mitteV: 0, halbU: 0.5, halbV: 0.4, wachstum: 0.35, fehler0: 0.06, tau: 3500 }, '#e8e4dc'),
      flaeche('links', [-2, 1.25, 0], [1, 0, 0], [0, 0, -1], 2.5, 1.25, { ab: 2500, mitteU: 0, mitteV: 0, halbU: 0.6, halbV: 0.5, wachstum: 0.3, fehler0: 0.05, tau: 3000 }, '#ded9cf'),
      flaeche('rechts', [2, 1.25, 0], [-1, 0, 0], [0, 0, 1], 2.5, 1.25, { ab: 2500, mitteU: 0, mitteV: 0, halbU: 0.6, halbV: 0.5, wachstum: 0.3, fehler0: 0.05, tau: 3000 }, '#ded9cf'),
      flaeche('boden', [0, 0, 0], [0, 1, 0], [1, 0, 0], 2, 2.5, { ab: 800, mitteU: 0, mitteV: 0, halbU: 1, halbV: 1, wachstum: 0.6, fehler0: 0.02, tau: 1500 }, '#b9a58c'),
      flaeche('decke', [0, 2.5, 0], [0, -1, 0], [1, 0, 0], 2, 2.5, null, '#f4f2ee'),
    ],
    /** Glatte weiße Rückwand: Das Handy erkennt nur einen Streifen um ein Sideboard unten links. */
    weiss: () => {
      const r = raeume.standard();
      r[0].erkannt = { ab: 2500, mitteU: -1.1, mitteV: -0.75, halbU: 0.45, halbV: 0.3, wachstum: 0, fehler0: 0.05, tau: 3000 };
      return r;
    },
    /** Rückwand wird erst nach 7 Sekunden erkannt (Platzieren mit festem Abstand, danach rückt das Bild nach). */
    spaet: () => {
      const r = raeume.standard();
      r[0].erkannt = { ab: 7000, mitteU: 0, mitteV: 0, halbU: 1.2, halbV: 1, wachstum: 0.3, fehler0: 0.02, tau: 1500 };
      return r;
    },
    /** Rückwand wird gar nicht erkannt, nur der Boden. */
    nurBoden: () => {
      const r = raeume.standard();
      r[0].erkannt = null;
      r[1].erkannt = null;
      r[2].erkannt = null;
      return r;
    },
  };

  const sim = (window.__arSim = {
    zeit: 0,
    dt: 1000 / 30,
    fovY: (62 * Math.PI) / 180,
    kamera: { pos: [0, 1.5, 0], yaw: 0, pitch: 0 },
    flaechen: raeume.standard(),
    tracking: true,
    /** false: Das Handy liefert gar keine Lage (so verhält sich Chrome, wenn ARCore nichts erkennt, etwa vor einer weißen Wand) */
    lage: true,
    optionen: { hitTest: true, anker: true, xrEingabe: true, domBlock: false, rauschen: 0.004, normalRauschen: 0.4, zittern: true, drift: true, ankerRauschen: 0, bodenRand: 0.15 },
    /** Drift der Handy-Koordinaten gegenüber der wahren Welt */
    drift: { yawGrad: 1.2, weg: 0.04, sprung: M.ident() },
    marke: null,
    session: null,
    protokoll: [],
    raum(name) { sim.flaechen = raeume[name](); },
    // --- Kamerafahrten
    gang: null,
    /** Schritte: [{ ms, pos?, yaw?, pitch? }], Winkel in Grad. Liefert ein Versprechen. */
    gehe(schritte) {
      return new Promise((fertig) => {
        const k = sim.kamera;
        let von = { pos: [...k.pos], yaw: k.yaw, pitch: k.pitch };
        const liste = schritte.map((s) => {
          const nach = { pos: s.pos ? [...s.pos] : [...von.pos], yaw: s.yaw === undefined ? von.yaw : (s.yaw * Math.PI) / 180, pitch: s.pitch === undefined ? von.pitch : (s.pitch * Math.PI) / 180 };
          const e = { von, nach, ms: s.ms };
          von = nach;
          return e;
        });
        sim.gang = { liste, i: 0, t: 0, fertig };
      });
    },
    warte(ms) { return sim.gehe([{ ms }]); },
    /** ARCore korrigiert seine Karte: Handy-Koordinaten springen. */
    driftSprung(dx, dy, dz, yawGrad = 0) {
      sim.drift.sprung = M.mul(M.mul(M.schieb([dx, dy, dz]), M.drehY((yawGrad * Math.PI) / 180)), sim.drift.sprung);
    },
    /** Alle Anker liefern keine Lage mehr (ARCore hat sie aufgegeben). */
    ankerVerlust() { if (sim.session) for (const o of sim.session._anker) o._daten.verloren = true; },
    /** Das Handy setzt seinen Ursprung neu und meldet das als „reset“ am Referenzraum. */
    raumReset(dx, dy, dz, yawGrad = 0) {
      const S = M.mul(M.schieb([dx, dy, dz]), M.drehY((yawGrad * Math.PI) / 180));
      sim.drift.sprung = M.mul(S, sim.drift.sprung);
      const raum = sim.session && sim.session._lokal;
      if (raum) { const e = new Event('reset'); e.transform = starr(M.invStarr(S)); e.referenceSpace = raum; raum.dispatchEvent(e); }
    },
    /** Wahre Lage (Welt) eines Punkts/einer Richtung, die die App in Handy-Koordinaten kennt. */
    wahr(p) { return M.punkt(M.invStarr(driftMatrix()), p); },
    wahrRichtung(d) { return M.richtung(M.invStarr(driftMatrix()), d); },
    /** Bildschirmposition (CSS-Pixel) eines wahren Weltpunkts */
    aufSchirm(p) {
      const c = projiziere(p);
      return c ? { x: c[0], y: c[1] } : null;
    },
    M, V,
  });

  function kameraMatrix() {
    const k = sim.kamera;
    let yaw = k.yaw, pitch = k.pitch, pos = k.pos;
    if (sim.optionen.zittern) {
      const t = sim.zeit / 1000;
      yaw += 0.004 * Math.sin(t * 5.1) + 0.002 * Math.sin(t * 11.3);
      pitch += 0.004 * Math.sin(t * 4.3 + 1) + 0.002 * Math.sin(t * 9.7);
      pos = [pos[0] + 0.003 * Math.sin(t * 3.7), pos[1] + 0.003 * Math.sin(t * 4.9 + 2), pos[2] + 0.002 * Math.sin(t * 2.9)];
    }
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const vor = [-sy * cp, sp, -cy * cp];
    const rechts = [cy, 0, -sy];
    const hoch = V.cross(rechts, vor);
    return M.ausAchsen(rechts, hoch, V.mul(vor, -1), pos);
  }
  function driftMatrix() {
    if (!sim.optionen.drift) return sim.drift.sprung;
    const t = sim.zeit / 1000, d = sim.drift;
    const yaw = ((d.yawGrad * Math.PI) / 180) * Math.sin(t / 9);
    const weg = [d.weg * Math.sin(t / 7), d.weg * 0.4 * Math.sin(t / 11), d.weg * Math.sin(t / 13 + 1)];
    return M.mul(sim.drift.sprung, M.mul(M.schieb(weg), M.drehY(yaw)));
  }
  const lokal = (wahreMatrix) => M.mul(driftMatrix(), wahreMatrix);

  // Erkannte Teilfläche und ihr Schätzfehler zum Zeitpunkt jetzt
  function erkennung(f) {
    const e = f.erkannt;
    if (!e || sim.zeit < e.ab) return null;
    const alter = (sim.zeit - e.ab) / 1000;
    return {
      halbU: Math.min(f.halbU + Math.abs(e.mitteU), e.halbU + e.wachstum * alter),
      halbV: Math.min(f.halbV + Math.abs(e.mitteV), e.halbV + e.wachstum * alter),
      fehler: e.fehler0 * Math.exp(-(sim.zeit - e.ab) / e.tau),
    };
  }
  /** Strahl (wahre Welt) gegen alle erkannten Flächen, nächste zuerst. */
  function strahlTreffer(o, d) {
    const treffer = [];
    for (const f of sim.flaechen) {
      const e = erkennung(f);
      if (!e) continue;
      const den = V.dot(d, f.n);
      if (den > -1e-4) continue;
      const basis = V.add(f.mitte, V.mul(f.n, e.fehler));
      const t = V.dot(V.sub(basis, o), f.n) / den;
      if (t <= 0.05 || t > 12) continue;
      const p = V.add(o, V.mul(d, t));
      const rel = V.sub(p, basis);
      const u = V.dot(rel, f.u), v = V.dot(rel, f.v);
      if (Math.abs(u) > f.halbU || Math.abs(v) > f.halbV) continue; // außerhalb der echten Wand
      // Wie im echten Gerät: Die erkannte Bodenfläche hört ein Stück vor den Wänden auf.
      if (f.name === 'boden' && (Math.abs(u) > f.halbU - sim.optionen.bodenRand || Math.abs(v) > f.halbV - sim.optionen.bodenRand)) continue;
      if (Math.abs(u - f.erkannt.mitteU) > e.halbU || Math.abs(v - f.erkannt.mitteV) > e.halbV) continue; // nicht erkannt
      treffer.push({ t, f, u, v });
    }
    return treffer.sort((a, b) => a.t - b.t);
  }
  /** Wahre Lage eines Punkts auf einer Fläche (folgt der Verfeinerung der Schätzung). Y-Achse = Normale. */
  function flaechenPose(f, u, v, mitRauschen) {
    const e = erkennung(f) || { fehler: 0 };
    let n = f.n;
    let versatz = e.fehler;
    if (mitRauschen) {
      versatz += gauss() * sim.optionen.rauschen;
      const w = (sim.optionen.normalRauschen * Math.PI) / 180;
      n = V.norm(V.add(V.add(f.n, V.mul(f.u, gauss() * w)), V.mul(f.v, gauss() * w)));
    }
    const p = V.add(V.add(V.add(f.mitte, V.mul(f.u, u)), V.mul(f.v, v)), V.mul(f.n, versatz));
    const x = V.norm(V.sub(f.u, V.mul(n, V.dot(f.u, n))));
    return M.ausAchsen(x, n, V.cross(x, n), p);
  }

  // ------------------------------------------------------------ WebXR-Objekte
  class Raum extends EventTarget {
    constructor(art, daten) { super(); this.art = art; this.daten = daten; }
  }
  /** Lage eines Raums in Handy-Koordinaten oder null */
  function lage(raum) {
    if (raum.art === 'local') return M.ident();
    if (raum.art === 'viewer') return viewerLokal();
    if (raum.art === 'anker') {
      const a = raum.daten;
      if (a.geloescht || a.verloren || !sim.tracking || !sim.lage) return null;
      const m = lokal(a.flaeche ? flaechenPose(a.flaeche, a.u, a.v, false) : a.wahr);
      const r = sim.optionen.ankerRauschen;
      if (r) { m[12] += gauss() * r; m[13] += gauss() * r; m[14] += gauss() * r; }
      return m;
    }
    if (raum.art === 'finger') {
      const z = raum.daten;
      const { o, d } = schirmStrahl(z.x, z.y);
      const hilf = Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
      const x = V.norm(V.cross(hilf, V.mul(d, -1)));
      const zAchse = V.mul(d, -1);
      return lokal(M.ausAchsen(x, V.cross(zAchse, x), zAchse, o));
    }
    return null;
  }
  let eingefroren = null;
  function viewerLokal() {
    const m = lokal(kameraMatrix());
    if (sim.tracking) { eingefroren = [m[12], m[13], m[14]]; return m; }
    // Tracking weg: Drehung läuft weiter, die Position bleibt stehen
    const p = eingefroren || [m[12], m[13], m[14]];
    const k = [...m];
    k[12] = p[0]; k[13] = p[1]; k[14] = p[2];
    return k;
  }
  const seite = () => innerWidth / innerHeight;
  function schirmStrahl(x, y) {
    const k = kameraMatrix();
    const th = Math.tan(sim.fovY / 2);
    const dx = ((x / innerWidth) * 2 - 1) * th * seite(), dy = (1 - (y / innerHeight) * 2) * th;
    return { o: [k[12], k[13], k[14]], d: V.norm(M.richtung(k, [dx, dy, -1])) };
  }
  function projiziere(p) {
    const s = M.punkt(M.invStarr(kameraMatrix()), p);
    if (s[2] > -0.05) return null;
    const th = Math.tan(sim.fovY / 2);
    return [((s[0] / -s[2] / (th * seite())) * 0.5 + 0.5) * innerWidth, (0.5 - (s[1] / -s[2] / th) * 0.5) * innerHeight];
  }

  class Pose {
    constructor(matrix, geschaetzt = false) { this.transform = starr(matrix); this.emulatedPosition = geschaetzt; }
  }
  class Frame {
    constructor(session) { this.session = session; this.trackedAnchors = session._anker; this.predictedDisplayTime = sim.zeit; }
    getViewerPose(raum) {
      const b = lage(raum);
      if (!b || !sim.lage) return null;
      const m = M.mul(M.invStarr(b), viewerLokal());
      const pose = new Pose(m, !sim.tracking);
      pose.views = [{ eye: 'none', projectionMatrix: new Float32Array(M.perspektive(sim.fovY, seite(), 0.01, 40)), transform: pose.transform, recommendedViewportScale: 1 }];
      return pose;
    }
    getPose(raum, basis) {
      const a = lage(raum), b = lage(basis);
      if (!a || !b) return null;
      return new Pose(M.mul(M.invStarr(b), a), !sim.tracking);
    }
    getHitTestResults(quelle) {
      if (!sim.tracking || !sim.lage || quelle.beendet) return [];
      const k = kameraMatrix();
      return strahlTreffer([k[12], k[13], k[14]], V.norm(M.richtung(k, [0, 0, -1]))).map((t) => trefferObjekt(this.session, t));
    }
    getHitTestResultsForTransientInput() { return []; }
    createAnchor(transform, raum) {
      const s = this.session;
      if (!s._merkmale.includes('anchors')) return Promise.reject(new DOMException('anchors nicht aktiv', 'NotSupportedError'));
      const b = lage(raum);
      const wahr = M.mul(M.invStarr(driftMatrix()), M.mul(b, Array.from(transform.matrix)));
      return neuerAnker(s, { wahr });
    }
  }
  function trefferObjekt(session, t) {
    const wahr = flaechenPose(t.f, t.u, t.v, true);
    return {
      _flaeche: t.f.name,
      getPose(basis) { const b = lage(basis); return b ? new Pose(M.mul(M.invStarr(b), lokal(wahr))) : null; },
      createAnchor() {
        if (!session._merkmale.includes('anchors')) return Promise.reject(new DOMException('anchors nicht aktiv', 'NotSupportedError'));
        return neuerAnker(session, { flaeche: t.f, u: t.u, v: t.v });
      },
    };
  }
  function neuerAnker(session, daten) {
    const anker = { ...daten, geloescht: false };
    const objekt = { _daten: anker, anchorSpace: new Raum('anker', anker), delete() { anker.geloescht = true; session._anker.delete(objekt); sim.protokoll.push('Anker gelöscht'); } };
    sim.protokoll.push(`Anker angelegt (${daten.flaeche ? `Fläche ${daten.flaeche.name}` : 'frei'})`);
    return new Promise((fertig) => {
      // wie im echten Gerät: erst ein paar Bilder später verfügbar
      let n = 3;
      const warte = () => { if (--n > 0) return requestAnimationFrame(warte); session._anker.add(objekt); fertig(objekt); };
      requestAnimationFrame(warte);
    });
  }

  class Session extends EventTarget {
    constructor(init) {
      super();
      const wunsch = [...(init.requiredFeatures || []), ...(init.optionalFeatures || [])];
      this._merkmale = ['viewer', 'local', ...wunsch.filter((m) => m !== 'light-estimation' && (m !== 'anchors' || sim.optionen.anker) && (m !== 'hit-test' || sim.optionen.hitTest))];
      this.enabledFeatures = this._merkmale;
      this.inputSources = [];
      this.renderState = { baseLayer: null, depthNear: 0.1, depthFar: 1000 };
      this.visibilityState = 'visible';
      this.environmentBlendMode = 'alpha-blend';
      this.domOverlayState = { type: 'screen' };
      this._anker = new Set();
      this._rafs = new Map();
      this._nr = 0;
      this._wurzel = init.domOverlay && init.domOverlay.root;
      this._beendet = false;
    }
    updateRenderState(s) { Object.assign(this.renderState, s); }
    async requestReferenceSpace(art) {
      if (art !== 'local' && art !== 'viewer') throw new DOMException('nicht unterstützt', 'NotSupportedError');
      const raum = new Raum(art);
      if (art === 'local') this._lokal = raum;
      return raum;
    }
    async requestHitTestSource() {
      if (!this._merkmale.includes('hit-test')) throw new DOMException('hit-test nicht aktiv', 'NotSupportedError');
      const q = { beendet: false, cancel() { q.beendet = true; } };
      return q;
    }
    async requestHitTestSourceForTransientInput() { return { cancel() {} }; }
    requestAnimationFrame(cb) { const id = ++this._nr; this._rafs.set(id, cb); return id; }
    cancelAnimationFrame(id) { this._rafs.delete(id); }
    async end() {
      if (this._beendet) return;
      this._beendet = true;
      sim.session = null;
      bild.remove();
      this.dispatchEvent(new Event('end'));
    }
  }

  // ------------------------------------------------------------ Kamerabild (gezeichneter Raum)
  const bild = document.createElement('canvas');
  bild.setAttribute('data-ar-sim', '');
  bild.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:149;pointer-events:none;background:#777';
  function zeichne() {
    const b = innerWidth, h = innerHeight;
    if (bild.width !== b || bild.height !== h) { bild.width = b; bild.height = h; }
    const g = bild.getContext('2d');
    g.fillStyle = '#6f6a63';
    g.fillRect(0, 0, b, h);
    const inv = M.invStarr(kameraMatrix());
    const th = Math.tan(sim.fovY / 2);
    const aufSchirm = (s) => [((s[0] / -s[2] / (th * seite())) * 0.5 + 0.5) * b, (0.5 - (s[1] / -s[2] / th) * 0.5) * h];
    // Vieleck in Kamerakoordinaten an der Nahebene kappen und zeichnen
    const vieleck = (punkte, fuellung, linie, breite = 1) => {
      const k = punkte.map((p) => M.punkt(inv, p));
      const aus = [];
      const nah = -0.05;
      for (let i = 0; i < k.length; i++) {
        const a = k[i], c = k[(i + 1) % k.length];
        const ain = a[2] < nah, cin = c[2] < nah;
        if (ain) aus.push(a);
        if (ain !== cin) { const t = (nah - a[2]) / (c[2] - a[2]); aus.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, nah]); }
      }
      if (aus.length < 2) return;
      g.beginPath();
      aus.forEach((p, i) => { const s = aufSchirm(p); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); });
      g.closePath();
      if (fuellung) { g.fillStyle = fuellung; g.fill(); }
      if (linie) { g.strokeStyle = linie; g.lineWidth = breite; g.stroke(); }
    };
    const ecken = (f, mu, mv, hu, hv, vor = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) =>
      V.add(V.add(V.add(f.mitte, V.mul(f.u, mu + a * hu)), V.mul(f.v, mv + c * hv)), V.mul(f.n, vor)));
    // Flächen von hinten nach vorn
    const kam = sim.kamera.pos;
    const sortiert = [...sim.flaechen].sort((a, c) => V.len(V.sub(c.mitte, kam)) - V.len(V.sub(a.mitte, kam)));
    for (const f of sortiert) {
      vieleck(ecken(f, 0, 0, f.halbU, f.halbV), f.farbe, '#8a8378', 1);
      // Raster als Anhaltspunkt für das Auge (alle 50 cm)
      for (let u = -f.halbU; u <= f.halbU + 1e-6; u += 0.5) vieleck([V.add(V.add(f.mitte, V.mul(f.u, u)), V.mul(f.v, -f.halbV)), V.add(V.add(f.mitte, V.mul(f.u, u)), V.mul(f.v, f.halbV))], null, 'rgba(0,0,0,.07)');
      for (let v = -f.halbV; v <= f.halbV + 1e-6; v += 0.5) vieleck([V.add(V.add(f.mitte, V.mul(f.u, -f.halbU)), V.mul(f.v, v)), V.add(V.add(f.mitte, V.mul(f.u, f.halbU)), V.mul(f.v, v))], null, 'rgba(0,0,0,.07)');
      const e = erkennung(f);
      if (e && f.erkannt) {
        // vom Handy erkannter Bereich (schraffiert angedeutet)
        const hu = Math.min(e.halbU, f.halbU), hv = Math.min(e.halbV, f.halbV);
        vieleck(ecken(f, Math.max(-f.halbU + hu, Math.min(f.halbU - hu, f.erkannt.mitteU)), Math.max(-f.halbV + hv, Math.min(f.halbV - hv, f.erkannt.mitteV)), hu, hv, 0.001), 'rgba(60,120,200,.10)', 'rgba(60,120,200,.5)', 1);
      }
    }
    // Soll-Marke: hier muss das Bild in der wahren Welt hängen
    if (sim.marke) {
      const { p, n, w, h: hh } = sim.marke;
      const rechts = V.norm(V.cross([0, 1, 0], n));
      const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => V.add(V.add(V.add(p, V.mul(rechts, (a * w) / 2)), [0, (c * hh) / 2, 0]), V.mul(n, 0.002)));
      vieleck(e, null, '#00c853', 2);
    }
  }

  // ------------------------------------------------------------ Bildschleife
  function pumpe() {
    const s = sim.session;
    if (!s || s._beendet) return;
    sim.zeit += sim.dt;
    const g = sim.gang;
    if (g) {
      const e = g.liste[g.i];
      g.t += sim.dt;
      const f = e.ms > 0 ? Math.min(1, g.t / e.ms) : 1;
      const w = f * f * (3 - 2 * f);
      const k = sim.kamera;
      k.pos = [0, 1, 2].map((i) => e.von.pos[i] + (e.nach.pos[i] - e.von.pos[i]) * w);
      k.yaw = e.von.yaw + (e.nach.yaw - e.von.yaw) * w;
      k.pitch = e.von.pitch + (e.nach.pitch - e.von.pitch) * w;
      if (f >= 1) { g.i++; g.t = 0; if (g.i >= g.liste.length) { sim.gang = null; g.fertig(); } }
    }
    zeichne();
    const rufe = [...s._rafs.values()];
    s._rafs.clear();
    const frame = new Frame(s);
    for (const cb of rufe) {
      try { cb(sim.zeit, frame); } catch (err) { console.error('XR-Bild:', err); sim.protokoll.push(`FEHLER ${err}`); }
    }
    requestAnimationFrame(pumpe);
  }

  // ------------------------------------------------------------ Finger → XR-Eingabe (wie Chrome)
  const finger = new Map();
  const imOverlay = (ziel) => !!(sim.session && sim.session._wurzel && ziel instanceof Node && sim.session._wurzel.contains(ziel));
  addEventListener('pointerdown', (ev) => {
    const s = sim.session;
    if (!s || !imOverlay(ev.target)) return;
    const vorher = new Event('beforexrselect', { bubbles: true, cancelable: true });
    ev.target.dispatchEvent(vorher);
    if (vorher.defaultPrevented || !sim.optionen.xrEingabe) return;
    const z = { x: ev.clientX, y: ev.clientY };
    const quelle = { handedness: 'none', targetRayMode: 'screen', profiles: ['generic-touchscreen'], targetRaySpace: new Raum('finger', z), gripSpace: null, gamepad: null, hand: null };
    finger.set(ev.pointerId, { z, quelle });
    s.inputSources = [...s.inputSources, quelle];
    const melde = (typ, extra) => { const e = new Event(typ); Object.assign(e, extra); s.dispatchEvent(e); };
    melde('inputsourceschange', { added: [quelle], removed: [] });
    melde('selectstart', { inputSource: quelle, frame: new Frame(s) });
  }, true);
  addEventListener('pointermove', (ev) => { const f = finger.get(ev.pointerId); if (f) { f.z.x = ev.clientX; f.z.y = ev.clientY; } }, true);
  const los = (ev, abbruch) => {
    const f = finger.get(ev.pointerId);
    const s = sim.session;
    if (!f) return;
    finger.delete(ev.pointerId);
    if (!s) return;
    const melde = (typ, extra) => { const e = new Event(typ); Object.assign(e, extra); s.dispatchEvent(e); };
    if (!abbruch) melde('select', { inputSource: f.quelle, frame: new Frame(s) });
    melde('selectend', { inputSource: f.quelle, frame: new Frame(s) });
    s.inputSources = s.inputSources.filter((q) => q !== f.quelle);
    melde('inputsourceschange', { added: [], removed: [f.quelle] });
  };
  addEventListener('pointerup', (ev) => los(ev, false), true);
  addEventListener('pointercancel', (ev) => los(ev, true), true);
  // Test „DOM-Ereignisse kommen auf der freien Fläche nicht an“: nur die XR-Eingabe bleibt
  for (const typ of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'click']) {
    addEventListener(typ, (ev) => {
      if (sim.optionen.domBlock && imOverlay(ev.target) && !(ev.target.closest && ev.target.closest('[data-ui]'))) ev.stopImmediatePropagation();
    }, true);
  }

  // ------------------------------------------------------------ Einhängen
  window.XRWebGLBinding = undefined;
  window.XRWebGLLayer = class {
    constructor(session, gl) {
      this.framebuffer = null;
      this.ignoreDepthValues = true;
      this.antialias = true;
      const c = gl.canvas;
      // Im echten Gerät setzt der Browser Kamerabild und 3D zusammen. Hier wird das Canvas dafür sichtbar gemacht.
      c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:150;pointer-events:none';
      c.width = Math.round(innerWidth * (window.__arSimSkala || 1));
      c.height = Math.round(innerHeight * (window.__arSimSkala || 1));
      this.framebufferWidth = c.width;
      this.framebufferHeight = c.height;
    }
    getViewport() { return { x: 0, y: 0, width: this.framebufferWidth, height: this.framebufferHeight }; }
  };
  for (const K of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (K) K.prototype.makeXRCompatible = async () => {};
  const xr = {
    isSessionSupported: async (modus) => modus === 'immersive-ar',
    requestSession: async (modus, init = {}) => {
      if (modus !== 'immersive-ar') throw new DOMException('nicht unterstützt', 'NotSupportedError');
      if (sim.session) throw new DOMException('läuft schon', 'InvalidStateError');
      const s = new Session(init);
      sim.session = s;
      sim.zeit = 0;
      document.body.appendChild(bild);
      requestAnimationFrame(pumpe);
      return s;
    },
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(Navigator.prototype, 'xr', { get: () => xr, configurable: true });
})();
