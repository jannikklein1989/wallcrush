'use client';
/**
 * Die Bilderwand: ein begrenzter 2D-Bereich, in alle Richtungen ziehbar.
 * Enthält auch das Overlay der Motivansicht (Öffnen mit Übergang aus der Karte).
 *
 * Koordinaten: pos = Verschiebung der Wandfläche in px (≤ 0).
 * Layout in Einheiten u (Kartenbreite), siehe lib/wand.ts.
 */
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOTIVE, aehnliche, motivPerSlug, stilName } from '@/lib/daten';
import type { Motiv } from '@/lib/typen';
import { EINSCHUB_LISTE, FLAECHEN, KARTEN, NAMENSSCHILDER, WAND_BREITE, WAND_HOEHE, karteNaheStart, punktFuerMotiv, startpunkt, type EinschubFertig, type Karte } from '@/lib/wand';
import EinschubFeld from './Einschub';
import { INSTAGRAM_URL } from '@/lib/sozial';
import ArSheet from './ArSheet';
import { BELIEBT } from '@/lib/beliebt';
import { DROP, dropLink } from '@/lib/drop';
import BeliebtEtikett from './BeliebtEtikett';

import { Drop, Foto, Herz, Instagram, Quiz, Schliessen, Wandset, Zufall } from './Icons';
import MotivDetail, { bildKlein } from './MotivDetail';
import { reduzierteBewegung, useMerkliste } from './speicher';

type Pt = { x: number; y: number };
type Offen = { motiv: Motiv; key: string | null; phase: 'start' | 'offen' | 'schliesst' };
type Flug = { src: string; ziel: DOMRect; von: DOMRect; dauer: number; laeuft: boolean };

// cubic-bezier(0.3, 0.7, 0.2, 1) = kurve-weich
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const a = (a1: number, a2: number) => 1 - 3 * a2 + 3 * a1;
  const b = (a1: number, a2: number) => 3 * a2 - 6 * a1;
  const c = (a1: number) => 3 * a1;
  const f = (t: number, a1: number, a2: number) => ((a(a1, a2) * t + b(a1, a2)) * t + c(a1)) * t;
  const d = (t: number, a1: number, a2: number) => 3 * a(a1, a2) * t * t + 2 * b(a1, a2) * t + c(a1);
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 6; i++) {
      const s = d(t, x1, x2);
      if (Math.abs(s) < 1e-6) break;
      t -= (f(t, x1, x2) - x) / s;
    }
    return f(Math.min(1, Math.max(0, t)), y1, y2);
  };
}
const kurveWeich = bezier(0.3, 0.7, 0.2, 1);

// „Gerade beliebt in …“ (Demo): je Motiv die Karte nahe dem Start, höchstens 3 und mit Abstand, damit die Wand ruhig bleibt
const BELIEBT_KARTEN: Record<string, string> = (() => {
  const gewaehlt: { k: Karte; stadt: string }[] = [];
  for (const b of BELIEBT) {
    if (gewaehlt.length >= 3) break;
    const m = MOTIVE.find((x) => x.id === b.motivId);
    const k = m && karteNaheStart(m.slug);
    if (k && gewaehlt.every((g) => Math.hypot(g.k.x - k.x, g.k.y - k.y) > 3.5)) gewaehlt.push({ k, stadt: b.stadt });
  }
  return Object.fromEntries(gewaehlt.map((g) => [g.k.key, g.stadt]));
})();

// Karten und Einschübe in Lese-Reihenfolge (Spalte für Spalte, oben nach unten), damit Tab sinnvoll durchläuft
const ELEMENTE: ({ typ: 'karte'; k: Karte } | { typ: 'einschub'; e: EinschubFertig })[] = [
  ...KARTEN.map((k) => ({ typ: 'karte' as const, k, s: Number(k.key.split('-')[0]), y: k.y })),
  ...EINSCHUB_LISTE.map((e) => ({ typ: 'einschub' as const, e, s: e.c0, y: e.y0 })),
].sort((a, b) => a.s - b.s || a.y - b.y);

export default function Wand({ stil }: { stil?: string }) {
  const viewRef = useRef<HTMLDivElement>(null);
  const flaecheRef = useRef<HTMLDivElement>(null);
  const bildRef = useRef<HTMLImageElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const pos = useRef<Pt>({ x: 0, y: 0 });
  const start = useRef<Pt>({ x: 0, y: 0 });
  const u = useRef(104);
  const anim = useRef<number | null>(null);
  const unterdrueckeKlick = useRef(false);

  const [bereit, setBereit] = useState(false);
  const [pille, setPille] = useState<'aus' | 'an' | 'weg'>('aus');
  const [chip, setChip] = useState(!!stil);
  const [gedimmt, setGedimmt] = useState<string | null>(null); // Stilwelt, die hervorgehoben wird (Rest gedimmt)
  const [offen, setOffen] = useState<Offen | null>(null);
  const [flug, setFlug] = useState<Flug | null>(null);
  const [blass, setBlass] = useState(false);
  const [sheet, setSheet] = useState(false);
  const { ids: gemerkt } = useMerkliste();

  // ---------- Hinweis: Wandset / AR (Vorschlag) ----------
  const [angebot, setAngebot] = useState(false);
  const anzahlRef = useRef(0);
  anzahlRef.current = gemerkt.length;
  useEffect(() => {
    const schonGezeigt = () => { try { return !!sessionStorage.getItem('wc-angebot'); } catch { return false; } };
    if (schonGezeigt()) return;
    if (gemerkt.length >= 10) setAngebot(true);
    const t = setTimeout(() => { if (anzahlRef.current >= 2 && !schonGezeigt()) setAngebot(true); }, 60000);
    return () => clearTimeout(t);
  }, [gemerkt.length]);
  const angebotWeg = () => { setAngebot(false); try { sessionStorage.setItem('wc-angebot', '1'); } catch {} };

  // ---------- Ähnliches wandert heran (Vorschlag) ----------
  const [ersetzt, setErsetzt] = useState<Record<string, { motiv: Motiv; vx: number; vy: number; delay: number }>>({});
  const vorherIds = useRef<string[] | null>(null);
  const offenKarte = useRef<string | null>(null);
  const heranPending = useRef<{ key: string; motiv: Motiv } | null>(null);
  const ersetztRef = useRef(ersetzt);
  ersetztRef.current = ersetzt;

  // ---------- Verschieben ----------
  const grenzen = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const W = WAND_BREITE * u.current;
    const H = WAND_HOEHE * u.current;
    return { minX: Math.min(0, vw - W), minY: Math.min(0, vh - H), vw, vh };
  }, []);

  const setze = useCallback((p: Pt) => {
    const g = grenzen();
    const x = Math.max(g.minX, Math.min(0, p.x));
    const y = Math.max(g.minY, Math.min(0, p.y));
    pos.current = { x, y };
    if (flaecheRef.current) flaecheRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    return { x, y };
  }, [grenzen]);

  const stoppAnim = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  const gleite = useCallback((ziel: Pt, dauer: number) => {
    stoppAnim();
    if (reduzierteBewegung() || dauer <= 0) {
      setze(ziel);
      return;
    }
    const von = { ...pos.current };
    const t0 = performance.now();
    const schritt = (t: number) => {
      const k = kurveWeich(Math.min(1, (t - t0) / dauer));
      setze({ x: von.x + (ziel.x - von.x) * k, y: von.y + (ziel.y - von.y) * k });
      anim.current = k < 1 ? requestAnimationFrame(schritt) : null;
    };
    anim.current = requestAnimationFrame(schritt);
  }, [setze]);

  const merkePosition = () => {
    try {
      history.replaceState({ ...(history.state || {}), wand: pos.current }, '');
    } catch {}
  };

  const pilleWeg = useCallback(() => setPille((p) => (p === 'an' ? 'weg' : p)), []);

  // ---------- Start ----------
  useLayoutEffect(() => {
    const messe = () => {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u'));
      if (v) u.current = v;
    };
    messe();
    const params = new URLSearchParams(location.search);
    const motivParam = params.get('motiv');
    const zielPunkt = (motivParam && punktFuerMotiv(motivParam)) || startpunkt(stil);
    const zuPx = (p: Pt): Pt => ({ x: window.innerWidth / 2 - p.x * u.current, y: window.innerHeight / 2 - p.y * u.current });
    start.current = setze(zuPx(startpunkt(stil)));
    const gespeichert = history.state?.wand as Pt | undefined;
    const ziel = zuPx(zielPunkt);
    if (motivParam) history.replaceState(history.state, '', stil ? `/stil/${stil}/` : '/');

    if (gespeichert) setze(gespeichert);
    else if (!stil && !motivParam && !reduzierteBewegung() && !sessionStorage.getItem('wc-angestupst')) {
      // Anstupsen: einmal pro Sitzung
      sessionStorage.setItem('wc-angestupst', '1');
      const desk = window.innerWidth >= 640;
      setze({ x: ziel.x + (desk ? 120 : 70), y: ziel.y + (desk ? 80 : 50) });
      requestAnimationFrame(() => gleite(ziel, 900));
    } else setze(ziel);
    setBereit(true);

    // Hinweis-Pille: einmal pro Gerät
    try {
      if (!localStorage.getItem('wc-hinweis')) {
        localStorage.setItem('wc-hinweis', '1');
        setPille('an');
      }
    } catch {}

    if (stil && !reduzierteBewegung()) {
      setGedimmt(stil);
      setTimeout(() => setGedimmt(null), 1800);
    }

    const onResize = () => {
      const alt = u.current;
      const mitte = { x: (window.innerWidth / 2 - pos.current.x) / alt, y: (window.innerHeight / 2 - pos.current.y) / alt };
      messe();
      start.current = { x: window.innerWidth / 2 - startpunkt(stil).x * u.current, y: window.innerHeight / 2 - startpunkt(stil).y * u.current };
      setze({ x: window.innerWidth / 2 - mitte.x * u.current, y: window.innerHeight / 2 - mitte.y * u.current });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pille !== 'an') return;
    const t = setTimeout(pilleWeg, reduzierteBewegung() ? 10000 : 6000);
    return () => clearTimeout(t);
  }, [pille, pilleWeg]);

  // ---------- Ziehen (Touch + Maus), Ausgleiten ----------
  useEffect(() => {
    const el = viewRef.current!;
    let aktiv: { id: number; sx: number; sy: number; px: number; py: number; zieht: boolean; proben: { t: number; x: number; y: number }[] } | null = null;
    const zeiger = new Set<number>();

    const down = (e: PointerEvent) => {
      zeiger.add(e.pointerId);
      if (zeiger.size > 1) { aktiv = null; el.classList.remove('zieht'); return; } // Pinch: Browser zoomt
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stoppAnim();
      unterdrueckeKlick.current = false;
      aktiv = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: pos.current.x, py: pos.current.y, zieht: false, proben: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }] };
    };
    const move = (e: PointerEvent) => {
      if (!aktiv || e.pointerId !== aktiv.id) return;
      const dx = e.clientX - aktiv.sx;
      const dy = e.clientY - aktiv.sy;
      if (!aktiv.zieht) {
        if (Math.hypot(dx, dy) < 6) return;
        aktiv.zieht = true;
        el.classList.add('zieht');
        try { el.setPointerCapture(e.pointerId); } catch {}
        pilleWeg();
      }
      setze({ x: aktiv.px + dx, y: aktiv.py + dy });
      aktiv.proben.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (aktiv.proben.length > 6) aktiv.proben.shift();
    };
    const up = (e: PointerEvent) => {
      zeiger.delete(e.pointerId);
      if (!aktiv || e.pointerId !== aktiv.id) return;
      const a = aktiv;
      aktiv = null;
      el.classList.remove('zieht');
      if (!a.zieht) return;
      unterdrueckeKlick.current = true;
      setTimeout(() => (unterdrueckeKlick.current = false), 50);
      // Geschwindigkeit aus den letzten Proben (px/ms)
      const jetzt = e.timeStamp;
      const p = a.proben.filter((q) => jetzt - q.t < 100);
      let vx = 0, vy = 0;
      if (p.length >= 2) {
        const dt = Math.max(1, p[p.length - 1].t - p[0].t);
        vx = (p[p.length - 1].x - p[0].x) / dt;
        vy = (p[p.length - 1].y - p[0].y) / dt;
      }
      if (reduzierteBewegung() || Math.hypot(vx, vy) < 0.05) { merkePosition(); return; }
      let t0 = performance.now();
      const schritt = (t: number) => {
        const dt = Math.min(40, t - t0);
        t0 = t;
        const r = Math.pow(0.94, dt / 16.67);
        vx *= r; vy *= r;
        const vorher = pos.current;
        const nach = setze({ x: vorher.x + vx * dt, y: vorher.y + vy * dt });
        if (nach.x !== vorher.x + vx * dt) vx = 0; // harter Halt am Rand
        if (nach.y !== vorher.y + vy * dt) vy = 0;
        if (Math.hypot(vx, vy) > 0.01) anim.current = requestAnimationFrame(schritt);
        else { anim.current = null; merkePosition(); }
      };
      anim.current = requestAnimationFrame(schritt);
    };
    const cancel = (e: PointerEvent) => { zeiger.delete(e.pointerId); if (aktiv?.id === e.pointerId) { aktiv = null; el.classList.remove('zieht'); } };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // Trackpad-Zoom dem Browser überlassen
      e.preventDefault();
      stoppAnim();
      const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      let dx = e.deltaX * f, dy = e.deltaY * f;
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }
      setze({ x: pos.current.x - dx, y: pos.current.y - dy });
      pilleWeg();
    };
    const klickFang = (e: MouseEvent) => {
      if (unterdrueckeKlick.current) { e.preventDefault(); e.stopPropagation(); unterdrueckeKlick.current = false; }
    };
    const ende = () => merkePosition();
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('click', klickFang, true);
    el.addEventListener('scrollend', ende);
    // Verhindert Kontextmenü/Bild-Drag beim langen Drücken auf iOS
    const dragStart = (e: Event) => e.preventDefault();
    el.addEventListener('dragstart', dragStart);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('click', klickFang, true);
      el.removeEventListener('scrollend', ende);
      el.removeEventListener('dragstart', dragStart);
    };
  }, [setze, pilleWeg]);

  // ---------- Tastatur ----------
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== viewRef.current) return;
    const d: Record<string, Pt> = { ArrowLeft: { x: 120, y: 0 }, ArrowRight: { x: -120, y: 0 }, ArrowUp: { x: 0, y: 120 }, ArrowDown: { x: 0, y: -120 } };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    pilleWeg();
    gleite({ x: pos.current.x + v.x, y: pos.current.y + v.y }, 200);
  };
  const karteFokus = (k: { x: number; y: number; h: number; w?: number }) => {
    const g = grenzen();
    const l = k.x * u.current + pos.current.x, t = k.y * u.current + pos.current.y;
    const r = l + (k.w ?? 1) * u.current, b = t + k.h * u.current;
    const rand = 72;
    let nx = pos.current.x, ny = pos.current.y;
    if (l < rand) nx += rand - l; else if (r > g.vw - rand) nx -= r - (g.vw - rand);
    if (t < rand) ny += rand - t; else if (b > g.vh - rand) ny -= b - (g.vh - rand);
    if (nx !== pos.current.x || ny !== pos.current.y) gleite({ x: nx, y: ny }, 300);
  };

  // Wegweiser (Einschub-Text): Wand gleitet zur Stilwelt, die kurz hervorgehoben wird
  const dimmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zurStilwelt = (ziel: string) => {
    const p = startpunkt(ziel);
    const dauer = reduzierteBewegung() ? 0 : 1100;
    gleite({ x: window.innerWidth / 2 - p.x * u.current, y: window.innerHeight / 2 - p.y * u.current }, dauer);
    pilleWeg();
    setTimeout(merkePosition, dauer + 20);
    if (reduzierteBewegung()) return;
    if (dimmTimer.current) clearTimeout(dimmTimer.current);
    dimmTimer.current = setTimeout(() => {
      setGedimmt(ziel);
      dimmTimer.current = setTimeout(() => setGedimmt(null), 1400);
    }, dauer * 0.6);
  };

  // ---------- Motiv öffnen / schließen ----------
  const karteEl = (key: string | null) => (key ? (document.querySelector(`[data-key="${key}"]`) as HTMLElement | null) : null);

  const oeffne = (m: Motiv, key: string | null, viaHistory = false) => {
    stoppAnim();
    merkePosition();
    if (!viaHistory) history.pushState({ motiv: m.slug, wand: pos.current }, '', `/motiv/${m.slug}/`);
    setChip(false);
    setPille('aus');
    offenKarte.current = key;
    heranPending.current = null;
    setOffen({ motiv: m, key: reduzierteBewegung() ? null : key, phase: 'start' });
  };

  useEffect(() => {
    const vorher = vorherIds.current;
    vorherIds.current = gemerkt;
    if (!vorher || !offen || !offenKarte.current) return;
    const neu = gemerkt.find((id) => !vorher.includes(id));
    const m = neu && MOTIVE.find((x) => x.id === neu);
    if (m) heranPending.current = { key: offenKarte.current, motiv: m };
    else if (heranPending.current && !gemerkt.includes(heranPending.current.motiv.id)) heranPending.current = null;
  }, [gemerkt]); // eslint-disable-line react-hooks/exhaustive-deps

  const lasseHeranwandern = () => {
    const p = heranPending.current;
    heranPending.current = null;
    if (!p) return;
    const k0 = KARTEN.find((k) => k.key === p.key);
    if (!k0) return;
    const c0 = { x: k0.x + 0.5, y: k0.y + k0.h / 2 };
    // Ähnliche zuerst, dann weitere aus derselben Stilwelt. Nur gleiches Format, damit nichts überlappt.
    const pool = [...aehnliche(p.motiv, 6), ...MOTIVE.filter((x) => x.stil === p.motiv.stil && x.id !== p.motiv.id)];
    const nah = KARTEN.filter((k) => k.key !== k0.key)
      .map((k) => ({ k, d: Math.hypot(k.x + 0.5 - c0.x, k.y + k.h / 2 - c0.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((x) => x.k);
    // Je Zielkarte ein ähnliches Motiv wählen, das in der Nähe noch nicht hängt
    const zuordnung: { k: Karte; m: Motiv }[] = [];
    const motivAn = (k: Karte) => (zuordnung.find((z) => z.k.key === k.key)?.m ?? ersetztRef.current[k.key]?.motiv ?? k.motiv);
    for (const k of nah) {
      if (zuordnung.length >= 4) break;
      const umgebung = KARTEN.filter((o) => o.key !== k.key && Math.hypot(o.x - k.x, o.y + o.h / 2 - (k.y + k.h / 2)) < 3).map(motivAn);
      const m = pool.find((x) => !zuordnung.some((z) => z.m.id === x.id) && !umgebung.some((o) => o.id === x.id) && x.id !== k.motiv.id && x.format === k.motiv.format);
      if (m) zuordnung.push({ k, m });
    }
    const neue = zuordnung.map((z) => z.m);
    const nahGewaehlt = zuordnung.map((z) => z.k);
    const u0 = u.current;
    setErsetzt((alt) => {
      const n = { ...alt };
      nahGewaehlt.forEach((k, i) => {
        const dx = k.x + 0.5 - c0.x, dy = k.y + k.h / 2 - c0.y;
        const l = Math.hypot(dx, dy) || 1;
        n[k.key] = { motiv: neue[i], vx: (dx / l) * 1.4 * u0, vy: (dy / l) * 1.4 * u0, delay: 120 + i * 110 };
      });
      return n;
    });
  };

  // Phase start: Flug von der Karte zum Bildplatz vorbereiten
  useLayoutEffect(() => {
    if (!offen || offen.phase !== 'start') return;
    if (overlayRef.current) overlayRef.current.scrollTop = 0;
    const kEl = karteEl(offen.key);
    const zielEl = bildRef.current;
    if (!kEl || !zielEl) {
      requestAnimationFrame(() => setOffen((o) => (o ? { ...o, phase: 'offen' } : o)));
      return;
    }
    setFlug({ src: bildKlein(offen.motiv), von: kEl.getBoundingClientRect(), ziel: zielEl.getBoundingClientRect(), dauer: 420, laeuft: false });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setFlug((f) => (f ? { ...f, laeuft: true } : f));
      setOffen((o) => (o ? { ...o, phase: 'offen' } : o));
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offen?.phase, offen?.motiv]);

  const schliesse = useCallback((viaHistory = false) => {
    setOffen((o) => {
      if (!o || o.phase === 'schliesst') return o;
      const kEl = karteEl(o.key);
      const bEl = bildRef.current;
      if (kEl && bEl && !reduzierteBewegung()) {
        // Flieger startet am Detailbild und landet auf der Karte
        setFlug({ src: bildKlein(o.motiv), von: bEl.getBoundingClientRect(), ziel: kEl.getBoundingClientRect(), dauer: 340, laeuft: false });
        requestAnimationFrame(() => requestAnimationFrame(() => setFlug((f) => (f ? { ...f, laeuft: true } : f))));
      }
      setTimeout(() => {
        setOffen(null);
        setFlug(null);
        lasseHeranwandern();
        const k = karteEl(o.key);
        if (k) k.focus({ preventScroll: true });
        else viewRef.current?.focus({ preventScroll: true });
      }, reduzierteBewegung() ? 150 : 360);
      return { ...o, phase: 'schliesst' };
    });
    if (!viaHistory && history.state?.motiv) history.back();
  }, []);

  // Browser-Zurück / -Vor
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const slug = e.state?.motiv as string | undefined;
      if (!slug) schliesse(true);
      else {
        const m = motivPerSlug(slug);
        if (m) oeffne(m, null, true);
      }
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schliesse]);

  // Esc + Fokus im Dialog halten
  useEffect(() => {
    if (!offen) return;
    const ov = overlayRef.current;
    (ov?.querySelector('[data-autofokus]') as HTMLElement | null)?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') schliesse();
      if (e.key === 'Tab' && ov) {
        const f = Array.from(ov.querySelectorAll<HTMLElement>('a[href], button')).filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [offen?.motiv, schliesse]); // eslint-disable-line react-hooks/exhaustive-deps

  const wechsle = (m: Motiv) => {
    setBlass(true);
    setTimeout(() => {
      history.replaceState({ ...(history.state || {}), motiv: m.slug }, '', `/motiv/${m.slug}/`);
      setOffen((o) => (o ? { motiv: m, key: null, phase: 'offen' } : o));
      if (overlayRef.current) overlayRef.current.scrollTo({ top: 0 });
      setBlass(false);
    }, reduzierteBewegung() ? 0 : 200);
  };

  // Hover: Bild folgt der Maus bis 4px
  const hover = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--hx', `${((e.clientX - r.left) / r.width - 0.5) * 8}px`);
    e.currentTarget.style.setProperty('--hy', `${((e.clientY - r.top) / r.height - 0.5) * 8}px`);
  };

  const flugStil = (f: Flug): React.CSSProperties => {
    // Flieger liegt am Ziel, startet per Transform an der Quelle (FLIP)
    const sx = f.von.width / f.ziel.width, sy = f.von.height / f.ziel.height;
    return {
      left: f.ziel.left, top: f.ziel.top, width: f.ziel.width, height: f.ziel.height,
      transform: f.laeuft ? 'none' : `translate(${f.von.left - f.ziel.left}px, ${f.von.top - f.ziel.top}px) scale(${sx}, ${sy})`,
      transition: f.laeuft ? `transform ${f.dauer}ms var(--kurve-weich)` : 'none',
    };
  };

  // ---------- Icon-Leiste (erster Vorschlag) ----------
  const [kamera, setKamera] = useState<Motiv[] | null>(null);
  const karteInDerMitte = (): Karte | undefined => {
    const cx = (window.innerWidth / 2 - pos.current.x) / u.current;
    const cy = (window.innerHeight / 2 - pos.current.y) / u.current;
    let best: Karte | undefined;
    let bd = Infinity;
    for (const k of KARTEN) {
      const d = Math.hypot(k.x + 0.5 - cx, k.y + k.h / 2 - cy);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const kameraOeffnen = () => {
    const k = karteInDerMitte();
    const m = k ? (ersetzt[k.key]?.motiv ?? k.motiv) : MOTIVE[0];
    const favs = gemerkt.map((id) => MOTIVE.find((x) => x.id === id)).filter((x): x is Motiv => !!x && x.id !== m.id);
    setKamera([m, ...favs]);
  };
  const zufall = () => {
    const k = KARTEN[Math.floor(Math.random() * KARTEN.length)];
    const ziel = { x: window.innerWidth / 2 - (k.x + 0.5) * u.current, y: window.innerHeight / 2 - (k.y + k.h / 2) * u.current };
    gleite(ziel, 700);
    setTimeout(() => oeffne(ersetzt[k.key]?.motiv ?? k.motiv, k.key), reduzierteBewegung() ? 50 : 760);
  };

  const stilwelt = stil ? stilName(stil) : null;
  const merkMotive = gemerkt.map((id) => MOTIVE.find((m) => m.id === id)).filter(Boolean) as Motiv[];

  return (
    <>
      <div
        ref={viewRef}
        className="wand-viewport"
        tabIndex={0}
        role="region"
        aria-label="Bilderwand. Mit Pfeiltasten verschieben, mit Tab durch die Motive."
        onKeyDown={onKeyDown}
        aria-hidden={offen ? true : undefined}
      >
        <div
          ref={flaecheRef}
          className="wand-flaeche"
          style={{
            width: `calc(${WAND_BREITE} * var(--u))`,
            height: `calc(${WAND_HOEHE} * var(--u))`,
            visibility: bereit ? 'visible' : 'hidden',
          }}
        >
          {FLAECHEN.map((f, i) => (
            <div key={i} className="flaeche" style={{ left: `calc(${f.x} * var(--u))`, top: `calc(${f.y} * var(--u))`, width: `calc(${f.w} * var(--u))`, height: `calc(${f.h} * var(--u))`, background: f.farbe }} />
          ))}
          {NAMENSSCHILDER.map((z) => (
            <span key={z.stil} className="zone-name" aria-hidden="true" style={{ left: `calc(${z.x} * var(--u))`, top: `calc(${z.y} * var(--u))` }}>{z.name}</span>
          ))}
          {ELEMENTE.map((el) => {
            if (el.typ === 'einschub') {
              const ein = el.e;
              return (
                <EinschubFeld
                  key={ein.id}
                  einschub={ein}
                  gedimmt={!!gedimmt && ein.stilHier !== gedimmt}
                  onZiel={zurStilwelt}
                  onFokus={() => karteFokus({ x: ein.x, y: ein.y0, h: ein.y1 - ein.y0, w: ein.w })}
                />
              );
            }
            const k0 = el.k;
            const e = ersetzt[k0.key];
            const k = e ? { ...k0, motiv: e.motiv, h: e.motiv.h / e.motiv.w } : k0;
            const versteckt = offen?.key === k.key && (offen.phase !== 'schliesst' || !!flug);
            return (
              <a
                key={k.key + k.motiv.id}
                data-key={k.key}
                href={`/motiv/${k.motiv.slug}/`}
                aria-label={`${k.motiv.titel}, ${stilName(k.motiv.stil)}`}
                className={`karte${gedimmt && k.motiv.stil !== gedimmt ? ' gedimmt' : ''}${versteckt ? ' versteckt' : ''}${e ? ' heran' : ''}`}
                style={{
                  left: `calc(${k.x} * var(--u))`, top: `calc(${k.y} * var(--u))`, height: `calc(${k.h} * var(--u))`,
                  ...(e ? { ['--vx' as string]: `${e.vx}px`, ['--vy' as string]: `${e.vy}px`, animationDelay: `${e.delay}ms` } : {}),
                }}
                draggable={false}
                onPointerMove={hover}
                onFocus={() => karteFokus(k)}
                onClick={(e) => {
                  e.preventDefault();
                  if (unterdrueckeKlick.current) return;
                  oeffne(k.motiv, k.key);
                }}
              >
                <img src={bildKlein(k.motiv)} alt="" width={k.motiv.w} height={k.motiv.h} decoding="async" draggable={false} />
                {!e && BELIEBT_KARTEN[k.key] && <BeliebtEtikett stadt={BELIEBT_KARTEN[k.key]} klein />}
              </a>
            );
          })}
        </div>
      </div>

      <Link href={stil ? `/stil/${stil}/` : '/'} className="kopf-logo glas" aria-label="Wallcrush, zum Start" onClick={(e) => { e.preventDefault(); gleite(start.current, 600); }}>
        <img src="/logo/kombi.svg" alt="" width={1034} height={116} />
      </Link>

      <div className="kopf-rechts">
        <a className="merk-knopf glas" href={INSTAGRAM_URL} target="_blank" rel="noopener" aria-label="Wallcrush auf Instagram">
          <Instagram size={20} />
        </a>
        <button className="merk-knopf glas" onClick={() => setSheet(true)} aria-label={`Merkliste, ${gemerkt.length} gemerkt`}>
          <Herz size={20} voll={gemerkt.length > 0} />
          {gemerkt.length > 0 && <span>{gemerkt.length}</span>}
        </button>
      </div>

      {chip && stilwelt && (
        <div className="stil-chip glas">
          <span>Aus dem Video: {stilwelt}</span>
          <button aria-label="Hinweis schließen" onClick={() => setChip(false)}><Schliessen size={18} /></button>
        </div>
      )}

      {pille !== 'aus' && <div className={`pille${pille === 'weg' ? ' weg' : ''}`} onTransitionEnd={() => setPille('aus')}>Wand ziehen · Motiv antippen</div>}

      {!offen && (
        <nav className="wand-leiste glas" aria-label="Entdecken">
          <Link href={dropLink()} aria-label={`Drop der Woche, KW ${DROP.kw}`} title="Drop der Woche"><Drop size={24} /><span className="neu-punkt" aria-hidden="true" /></Link>
          <Link href="/quiz/" aria-label="Wand-Quiz: Welcher Wandtyp bist du?" title="Wand-Quiz"><Quiz size={24} /></Link>
          <button onClick={kameraOeffnen} aria-label="Bild in der Mitte an deiner Wand ansehen (Kamera)" title="An meiner Wand ansehen"><Foto size={24} /></button>
          <button onClick={zufall} aria-label="Überrasch mich: zufälliges Motiv" title="Überrasch mich"><Zufall size={24} /></button>
        </nav>
      )}
      {kamera && <ArSheet onSchliessen={() => setKamera(null)} einzelbilder={kamera} startModus="einzeln" />}

      {angebot && !offen && !sheet && (
        <div className="angebot" role="status">
          <p>Aus deinen Favoriten ein Wandset bauen oder an deiner Wand in AR ansehen?</p>
          <div className="zeile">
            <Link href="/wandset/" onClick={angebotWeg}>Wandset bauen</Link>
            <button onClick={angebotWeg}>Später</button>
          </div>
        </div>
      )}

      {offen && (
        <div
          ref={overlayRef}
          className={`overlay${offen.phase === 'offen' ? ' offen' : ''}${offen.phase === 'schliesst' ? ' schliesst' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={offen.motiv.titel}
        >
          <div className="overlay-grund" />
          <div className="overlay-inhalt">
            <MotivDetail
              ref={bildRef}
              motiv={offen.motiv}
              onZurueck={() => schliesse()}
              onWechsel={wechsle}
              bildVersteckt={!!flug}
              blass={blass}
            />
          </div>
        </div>
      )}
      {flug && (
        <div
          className="flieger"
          style={flugStil(flug)}
          onTransitionEnd={() => { if (offen?.phase === 'offen') setFlug(null); }}
        >
          <img src={flug.src} alt="" />
        </div>
      )}

      {sheet && (
        <>
          <div className="sheet-grund" onClick={() => setSheet(false)} />
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Merkliste">
            <div className="sheet-kopf">
              <h2>Gemerkt</h2>
              <button className="icon-knopf ohne-rand" aria-label="Schließen" onClick={() => setSheet(false)} autoFocus><Schliessen /></button>
            </div>
            {merkMotive.length === 0 ? (
              <p className="leer">Noch nichts gemerkt. Öffne ein Motiv und tippe auf das Herz.</p>
            ) : (
              <div className="aehnlich-raster">
                {merkMotive.map((m) => (
                  <a key={m.id} href={`/motiv/${m.slug}/`} aria-label={m.titel} onClick={(e) => { e.preventDefault(); setSheet(false); oeffne(m, null); }}>
                    <img src={bildKlein(m)} alt="" width={m.w} height={m.h} style={{ aspectRatio: `${m.w} / ${m.h}` }} />
                  </a>
                ))}
              </div>
            )}
            <Link className="knopf-sekundaer" href="/wandset/" aria-disabled={merkMotive.length < 2} style={merkMotive.length < 2 ? { opacity: 0.45, pointerEvents: 'none' } : undefined}>
              <Wandset size={20} /> Als Wandset ansehen{merkMotive.length > 5 ? ' (die letzten 5)' : ''}
            </Link>
            {merkMotive.length < 2 && <p className="meta">Ab 2 gemerkten Motiven</p>}
            <p className="meta" style={{ marginTop: 24 }}>Die Merkliste liegt nur auf diesem Gerät, ohne Konto.</p>
            <footer className="detail-fuss">
              <Link href="/impressum/">Impressum</Link>
              <Link href="/datenschutz/">Datenschutz</Link>
            </footer>
          </div>
        </>
      )}
    </>
  );
}
