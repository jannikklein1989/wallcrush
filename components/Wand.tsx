'use client';
/**
 * Die Wand: ein begrenzter 2D-Bereich, in alle Richtungen ziehbar. Der gleiche Motor für jede Welt
 * (An der Wand, Im Wohnzimmer …). Was eine Welt ausmacht, steht in lib/welten/, was sie zusätzlich
 * mitbringt (Einzelansicht, Leiste unten), in components/welten/.
 *
 * Zwei Arten der Wand (lib/motor/layout.ts): Stöbern (Bereiche) und Kombi (ein Anker in der Mitte,
 * alles andere nach Passung darum herum).
 *
 * Koordinaten: pos = Verschiebung der Wandfläche in px. Layout in Einheiten u (Kartenbreite).
 */
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BELIEBT } from '@/lib/beliebt';
import { ANKER_FUSS, baueKombi, karteNaheStart, punktFuerTeil, stoeberWand, type Karte, type Pt, type Wandbild } from '@/lib/motor/layout';
import { ausschnitt } from '@/lib/motor/bild';
import { sortiereNachPassung } from '@/lib/motor/passung';
import type { Raum, Teil, WeltSlug } from '@/lib/motor/typen';
import { INSTAGRAM_URL } from '@/lib/sozial';
import { MARKE, welt as holeWelt } from '@/lib/welten';
import BeliebtEtikett from './BeliebtEtikett';
import EinschubFeld from './Einschub';
import { Herz, Instagram, Schliessen } from './Icons';
import { reduzierteBewegung, useMerkliste, zeigeToast } from './speicher';
import WeltMenue from './WeltMenue';
import { stilBereich } from '@/lib/stil';
import { ERWEITERUNG } from './welten';

type Offen = { teil: Teil; key: string | null; phase: 'start' | 'offen' | 'schliesst' };
type AnkerZustand = { teil: Teil; sicht: { b: number; h: number } };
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

type Props = {
  welt: WeltSlug;
  /** Einstieg über eine Anzeige: Wand öffnet auf diesem Bereich. */
  bereich?: string;
};

/** Manche Welten müssen ihre Teile erst laden (Wohnen-Vorschau: auspacken mit dem Code aus dem Link). Ihr „Tor“ zeigt die Wand erst danach. */
export default function Wand(props: Props) {
  const Tor = ERWEITERUNG[props.welt]?.Tor;
  return Tor ? <Tor><WandInnen {...props} /></Tor> : <WandInnen {...props} />;
}

function WandInnen({ welt: weltSlug, bereich }: Props) {
  const welt = holeWelt(weltSlug);
  const E = ERWEITERUNG[weltSlug];
  const tippAnker = welt.funktionen.anker === 'tipp';
  const teilVon = useCallback((id: string) => welt.teile.find((t) => t.id === id), [welt]);
  const bereichName = useCallback((slug: string) => welt.bereiche.find((b) => b.slug === slug)?.name ?? slug, [welt]);

  // ---------- Stöbern oder Kombi ----------
  const [anker, setAnker] = useState<AnkerZustand | null>(null);
  const wandbild = useMemo(() => (anker ? baueKombi(welt, anker.teil, anker.sicht) : stoeberWand(welt)), [anker, welt]);
  const wb = useRef<Wandbild>(wandbild);
  wb.current = wandbild;
  const basis = useRef('/'); // Adresse der Wand (ohne Teil), gesetzt beim Start

  // „Gerade beliebt in …“ (Demo): je Teil die Karte nahe dem Start, höchstens 3 und mit Abstand, damit die Wand ruhig bleibt
  const beliebtKarten = useMemo(() => {
    if (!welt.funktionen.beliebt) return {} as Record<string, string>;
    const sw = stoeberWand(welt);
    const gewaehlt: { k: Karte; stadt: string }[] = [];
    for (const b of BELIEBT) {
      if (gewaehlt.length >= 3) break;
      const t = welt.teile.find((x) => x.id === b.motivId);
      const k = t && karteNaheStart(sw, t.slug);
      if (k && gewaehlt.every((g) => Math.hypot(g.k.x - k.x, g.k.y - k.y) > 3.5)) gewaehlt.push({ k, stadt: b.stadt });
    }
    return Object.fromEntries(gewaehlt.map((g) => [g.k.key, g.stadt]));
  }, [welt]);

  // Karten und Einschübe in Lese-Reihenfolge (Spalte für Spalte, oben nach unten), damit Tab sinnvoll durchläuft
  const elemente = useMemo(() => {
    const liste: ({ typ: 'karte'; k: Karte; s: number; y: number } | { typ: 'einschub'; e: Wandbild['einschuebe'][number]; s: number; y: number })[] = [
      ...wandbild.karten.map((k) => ({ typ: 'karte' as const, k, s: k.spalte, y: k.y })),
      ...wandbild.einschuebe.map((e) => ({ typ: 'einschub' as const, e, s: e.c0, y: e.y0 })),
    ];
    // Kombi: Reihenfolge bleibt stabil (nach Schlüssel), damit Karten beim Umsortieren gleiten statt neu zu entstehen
    return wandbild.art === 'kombi' ? liste.sort((a, b) => (a.typ === 'karte' && b.typ === 'karte' ? a.k.key.localeCompare(b.k.key) : 0)) : liste.sort((a, b) => a.s - b.s || a.y - b.y);
  }, [wandbild]);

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
  const [chip, setChip] = useState(!!bereich);
  const [gedimmt, setGedimmt] = useState<string | null>(null); // Bereich, der hervorgehoben wird (Rest gedimmt)
  const [offen, setOffen] = useState<Offen | null>(null);
  const [raumOffen, setRaumOffen] = useState<Raum | null>(null); // Raum-Ansicht (Raumfoto angetippt)
  const [flug, setFlug] = useState<Flug | null>(null);
  const [blass, setBlass] = useState(false);
  const [sheet, setSheet] = useState(false);
  const { ids: gemerkt, umschalten: merkeUm } = useMerkliste(weltSlug);

  // ---------- Ähnliches wandert heran (Vorschlag) ----------
  const [ersetzt, setErsetzt] = useState<Record<string, { teil: Teil; vx: number; vy: number; delay: number }>>({});
  const vorherIds = useRef<string[] | null>(null);
  const offenKarte = useRef<string | null>(null);
  const heranPending = useRef<{ key: string; teil: Teil } | null>(null);
  const ersetztRef = useRef(ersetzt);
  ersetztRef.current = ersetzt;

  // ---------- Verschieben ----------
  const grenzen = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const W = wb.current.breite * u.current;
    const H = wb.current.hoehe * u.current;
    // Ist die Wand kleiner als der Bildschirm (kleine Kombi-Wand), steht sie mittig
    return { minX: Math.min(0, vw - W), minY: Math.min(0, vh - H), mitteX: W < vw ? (vw - W) / 2 : null, mitteY: H < vh ? (vh - H) / 2 : null, vw, vh };
  }, []);

  const setze = useCallback((p: Pt) => {
    const g = grenzen();
    const x = g.mitteX ?? Math.max(g.minX, Math.min(0, p.x));
    const y = g.mitteY ?? Math.max(g.minY, Math.min(0, p.y));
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
    if (wb.current.art !== 'stoebern') return; // gemerkt wird nur die Lage auf der Stöber-Wand
    try {
      history.replaceState({ ...(history.state || {}), wand: pos.current }, '');
    } catch {}
  };
  const zuPx = (p: Pt): Pt => ({ x: window.innerWidth / 2 - p.x * u.current, y: window.innerHeight / 2 - p.y * u.current });

  /** Kartenbreite in px. Gleiche Regel wie im CSS (.welt und .wand-viewport.kombi): Welten können sie vorgeben, auf dem Handy auch kleiner für die Kombi-Wand. */
  const einheit = useCallback((kombiWand: boolean) => {
    const e = welt.einheit;
    if (window.matchMedia('(min-width: 640px)').matches) return e?.desktop ?? 160;
    return (kombiWand ? e?.kombiHandy : undefined) ?? e?.handy ?? 104;
  }, [welt]);

  /** Macht ein Teil zum Anker (Wand sortiert sich danach) oder löst den Anker wieder (null). */
  const waehleAnker = useCallback((t: Teil | null) => {
    stoppAnim();
    u.current = einheit(!!t);
    setAnker(t ? { teil: t, sicht: { b: window.innerWidth / u.current, h: window.innerHeight / u.current } } : null);
    setRaumOffen(null);
    setPille((p) => (p === 'an' ? 'weg' : p));
    if (t && welt.texte.ankerToast) {
      // Beim ersten Anker kurz sagen, was gerade passiert ist (einmal pro Sitzung)
      try {
        if (!sessionStorage.getItem(`lc-anker-${welt.slug}`)) {
          sessionStorage.setItem(`lc-anker-${welt.slug}`, '1');
          zeigeToast(welt.texte.ankerToast, 3200);
        }
      } catch {}
    }
    try {
      const { anker: _alt, raum: _raum, ...rest } = history.state || {};
      history.replaceState(t ? { ...rest, anker: t.slug } : rest, '', t ? `${basis.current}?anker=${t.slug}` : basis.current);
    } catch {}
  }, [welt, einheit]);

  const pilleWeg = useCallback(() => setPille((p) => (p === 'an' ? 'weg' : p)), []);

  // ---------- Start ----------
  useLayoutEffect(() => {
    const messe = () => { u.current = einheit(wb.current.art === 'kombi'); };
    messe();
    basis.current = location.pathname;
    const params = new URLSearchParams(location.search);
    const teilParam = params.get('teil');
    const ankerTeil = welt.funktionen.anker ? welt.teile.find((t) => t.slug === params.get('anker')) : undefined;
    const sw = wb.current;
    // Ohne Bereich aus dem Link: Wand öffnet im gemerkten Stil (Find your style, lib/stil.ts)
    const startBereich = bereich ?? stilBereich(welt.slug);
    const zielPunkt = (teilParam && punktFuerTeil(sw, teilParam)) || sw.startpunkt(startBereich);
    start.current = setze(zuPx(sw.startpunkt(startBereich)));
    const gespeichert = history.state?.wand as Pt | undefined;
    const ziel = zuPx(zielPunkt);
    if (teilParam) history.replaceState(history.state, '', ankerTeil ? `${basis.current}?anker=${ankerTeil.slug}` : basis.current);
    // Welten ohne eigene Seite je Teil: „?teil=…“ öffnet die Einzelansicht direkt auf der Wand
    const teilOffen = !welt.funktionen.teilSeite && teilParam ? welt.teile.find((t) => t.slug === teilParam) : undefined;
    const raumStart = welt.raeume?.find((x) => x.id === params.get('raum') && !x.haengt);

    if (ankerTeil) u.current = einheit(true);
    if (ankerTeil) setAnker({ teil: ankerTeil, sicht: { b: window.innerWidth / u.current, h: window.innerHeight / u.current } }); // Lage setzt der Effekt weiter unten
    else if (gespeichert) setze(gespeichert);
    else if (!bereich && !teilParam && !reduzierteBewegung() && !sessionStorage.getItem('wc-angestupst')) {
      // Anstupsen: einmal pro Sitzung
      sessionStorage.setItem('wc-angestupst', '1');
      const desk = window.innerWidth >= 640;
      setze({ x: ziel.x + (desk ? 120 : 70), y: ziel.y + (desk ? 80 : 50) });
      requestAnimationFrame(() => gleite(ziel, 900));
    } else setze(ziel);
    setBereit(true);
    if (teilOffen) requestAnimationFrame(() => oeffne(teilOffen, null));
    else if (raumStart) setRaumOffen(raumStart);

    // Hinweis-Pille: einmal pro Gerät und Welt
    const hinweisKey = welt.slug === 'wand' ? 'wc-hinweis' : `lc-hinweis-${welt.slug}`;
    try {
      if (!teilOffen && !raumStart && !localStorage.getItem(hinweisKey)) {
        localStorage.setItem(hinweisKey, '1');
        setPille('an');
      }
    } catch {}

    if (bereich && !ankerTeil && !reduzierteBewegung()) {
      setGedimmt(bereich);
      setTimeout(() => setGedimmt(null), 1800);
    }

    const onResize = () => {
      const alt = u.current;
      const mitte = { x: (window.innerWidth / 2 - pos.current.x) / alt, y: (window.innerHeight / 2 - pos.current.y) / alt };
      messe();
      start.current = zuPx(wb.current.startpunkt(bereich));
      setze(zuPx(mitte));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wand hat gewechselt (Anker gewählt, getauscht oder gelöst): Blick neu ausrichten
  const vorWandbild = useRef<Wandbild | null>(null);
  useLayoutEffect(() => {
    const alt = vorWandbild.current;
    vorWandbild.current = wandbild;
    if (!alt || alt === wandbild) return;
    if (wandbild.art === 'kombi') {
      const ziel = zuPx(wandbild.startpunkt());
      if (alt.art === 'kombi' && !reduzierteBewegung()) gleite(ziel, 700); // Karten gleiten um, der Blick folgt dem neuen Anker
      else setze(ziel);
      start.current = ziel;
    } else {
      // Zurück auf die Stöber-Wand: dort weiter, wo der Anker hängt
      const p = alt.anker && punktFuerTeil(wandbild, alt.anker.slug);
      setze(zuPx(p ?? wandbild.startpunkt(bereich)));
      start.current = zuPx(wandbild.startpunkt(bereich));
      merkePosition();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wandbild]);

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

  // Wegweiser (Einschub-Text): Wand gleitet zum Bereich, der kurz hervorgehoben wird
  const dimmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zumBereich = (ziel: string) => {
    const dauer = reduzierteBewegung() ? 0 : 1100;
    gleite(zuPx(wb.current.startpunkt(ziel)), dauer);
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
  const karteEl = (key: string | null) => (key ? (flaecheRef.current?.querySelector(`[data-key="${CSS.escape(key)}"]`) as HTMLElement | null) : null);
  const ankerNachSchliessen = useRef<Teil | null>(null);

  /** Adresse der offenen Einzelansicht. Welten ohne eigene Seite je Teil bleiben auf der Wand und behalten den Anker. */
  const teilAdresse = (m: Teil) => {
    if (welt.funktionen.teilSeite) return welt.teilPfad(m);
    const a = wb.current.anker;
    return `${basis.current}?${a ? `anker=${a.slug}&` : ''}teil=${m.slug}`;
  };
  const bildVon = (el: HTMLElement) => (el.querySelector('img') ?? el).getBoundingClientRect(); // Anker hat unter dem Bild eine Zeile

  const oeffne = (m: Teil, key: string | null, viaHistory = false) => {
    stoppAnim();
    merkePosition();
    if (!viaHistory) history.pushState({ ...(history.state || {}), teil: m.slug, wand: pos.current }, '', teilAdresse(m));
    setChip(false);
    setPille('aus');
    offenKarte.current = key;
    heranPending.current = null;
    setOffen({ teil: m, key: reduzierteBewegung() ? null : key, phase: 'start' });
  };

  // ---------- Raum-Ansicht (Raumfoto angetippt): ganzes Foto und die Teile darauf ----------
  const oeffneRaum = (r: Raum) => {
    stoppAnim();
    merkePosition();
    history.pushState({ ...(history.state || {}), raum: r.id, wand: pos.current }, '', `${basis.current}?raum=${r.id}`);
    setPille('aus');
    setRaumOffen(r);
  };
  const schliesseRaum = () => {
    setRaumOffen(null);
    if (history.state?.raum) history.back();
    else history.replaceState(history.state, '', basis.current); // direkt über „?raum=…“ geöffnet
    viewRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!raumOffen || offen) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') schliesseRaum(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raumOffen, offen]);

  useEffect(() => {
    const vorher = vorherIds.current;
    vorherIds.current = gemerkt;
    if (!vorher || !offen || !offenKarte.current) return;
    const neu = gemerkt.find((id) => !vorher.includes(id));
    const m = neu && teilVon(neu);
    if (m) heranPending.current = { key: offenKarte.current, teil: m };
    else if (heranPending.current && !gemerkt.includes(heranPending.current.teil.id)) heranPending.current = null;
  }, [gemerkt]); // eslint-disable-line react-hooks/exhaustive-deps

  const lasseHeranwandern = () => {
    const p = heranPending.current;
    heranPending.current = null;
    if (!p || !welt.funktionen.heranwandern || wb.current.art !== 'stoebern') return;
    const KARTEN = wb.current.karten;
    const k0 = KARTEN.find((k) => k.key === p.key);
    if (!k0) return;
    const c0 = { x: k0.x + 0.5, y: k0.y + k0.h / 2 };
    // Was am besten passt zuerst (Farbe + Bereich). Nur gleiche Art (z. B. Hochformat), damit nichts überlappt.
    const pool = sortiereNachPassung(p.teil, welt.teile, welt.stilNaehe).map((x) => x.teil);
    const nah = KARTEN.filter((k) => k.key !== k0.key)
      .map((k) => ({ k, d: Math.hypot(k.x + 0.5 - c0.x, k.y + k.h / 2 - c0.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((x) => x.k);
    // Je Zielkarte ein passendes Teil wählen, das in der Nähe noch nicht hängt
    const zuordnung: { k: Karte; m: Teil }[] = [];
    const teilAn = (k: Karte) => (zuordnung.find((z) => z.k.key === k.key)?.m ?? ersetztRef.current[k.key]?.teil ?? k.teil);
    for (const k of nah) {
      if (zuordnung.length >= 4) break;
      const umgebung = KARTEN.filter((o) => o.key !== k.key && Math.hypot(o.x - k.x, o.y + o.h / 2 - (k.y + k.h / 2)) < 3).map(teilAn);
      const m = pool.find((x) => !zuordnung.some((z) => z.m.id === x.id) && !umgebung.some((o) => o.id === x.id) && x.id !== k.teil.id && x.art === k.teil.art);
      if (m) zuordnung.push({ k, m });
    }
    const u0 = u.current;
    setErsetzt((alt) => {
      const n = { ...alt };
      zuordnung.forEach(({ k, m }, i) => {
        const dx = k.x + 0.5 - c0.x, dy = k.y + k.h / 2 - c0.y;
        const l = Math.hypot(dx, dy) || 1;
        n[k.key] = { teil: m, vx: (dx / l) * 1.4 * u0, vy: (dy / l) * 1.4 * u0, delay: 120 + i * 110 };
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
    if (!kEl || !zielEl || offen.teil.fokus != null) {
      // Kein Flug, wenn die Karte nur einen Ausschnitt zeigt: Karte und Einzelansicht haben verschiedene Formate
      requestAnimationFrame(() => setOffen((o) => (o ? { ...o, phase: 'offen' } : o)));
      return;
    }
    setFlug({ src: offen.teil.klein, von: bildVon(kEl), ziel: zielEl.getBoundingClientRect(), dauer: 420, laeuft: false });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setFlug((f) => (f ? { ...f, laeuft: true } : f));
      setOffen((o) => (o ? { ...o, phase: 'offen' } : o));
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offen?.phase, offen?.teil]);

  const schliesse = useCallback((viaHistory = false) => {
    setOffen((o) => {
      if (!o || o.phase === 'schliesst') return o;
      const kEl = karteEl(o.key);
      const bEl = bildRef.current;
      if (kEl && bEl && !reduzierteBewegung() && o.teil.fokus == null) {
        // Flieger startet am Detailbild und landet auf der Karte
        setFlug({ src: o.teil.klein, von: bEl.getBoundingClientRect(), ziel: bildVon(kEl), dauer: 340, laeuft: false });
        requestAnimationFrame(() => requestAnimationFrame(() => setFlug((f) => (f ? { ...f, laeuft: true } : f))));
      }
      setTimeout(() => {
        setOffen(null);
        setFlug(null);
        const neuerAnker = ankerNachSchliessen.current;
        ankerNachSchliessen.current = null;
        if (neuerAnker) { heranPending.current = null; waehleAnker(neuerAnker); return; }
        lasseHeranwandern();
        const k = karteEl(o.key);
        if (k) k.focus({ preventScroll: true });
        else viewRef.current?.focus({ preventScroll: true });
      }, reduzierteBewegung() ? 150 : 360);
      return { ...o, phase: 'schliesst' };
    });
    if (!viaHistory && history.state?.teil) history.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waehleAnker]);

  // Browser-Zurück / -Vor
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const slug = e.state?.teil as string | undefined;
      const raumId = e.state?.raum as string | undefined;
      setRaumOffen((raumId && welt.raeume?.find((x) => x.id === raumId)) || null);
      if (!slug) schliesse(true);
      else {
        const m = welt.teile.find((t) => t.slug === slug);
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
  }, [offen?.teil, schliesse]); // eslint-disable-line react-hooks/exhaustive-deps

  const wechsle = (m: Teil) => {
    setBlass(true);
    setTimeout(() => {
      history.replaceState({ ...(history.state || {}), teil: m.slug }, '', teilAdresse(m));
      setOffen((o) => (o ? { teil: m, key: null, phase: 'offen' } : o));
      if (overlayRef.current) overlayRef.current.scrollTo({ top: 0 });
      setBlass(false);
    }, reduzierteBewegung() ? 0 : 200);
  };
  // Aus der Einzelansicht: erst schließen, dann sortiert sich die Wand um dieses Teil
  const ankerAusAnsicht = (m: Teil) => {
    ankerNachSchliessen.current = m;
    schliesse();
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

  // ---------- Für die Leiste der Welt ----------
  const karteInDerMitte = (): Karte | undefined => {
    const cx = (window.innerWidth / 2 - pos.current.x) / u.current;
    const cy = (window.innerHeight / 2 - pos.current.y) / u.current;
    let best: Karte | undefined;
    let bd = Infinity;
    for (const k of wb.current.karten) {
      const d = Math.hypot(k.x + k.w / 2 - cx, k.y + k.h / 2 - cy);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const teilAufKarte = (k: Karte) => (wb.current.art === 'stoebern' ? ersetztRef.current[k.key]?.teil : undefined) ?? k.teil;
  const mitteTeil = () => {
    const k = karteInDerMitte();
    return k ? teilAufKarte(k) : welt.teile[0];
  };
  const zufall = () => {
    const KARTEN = wb.current.karten;
    if (tippAnker) {
      // „Tipp macht Anker“: Zufall wählt ein neues Teil, die Wand sortiert sich danach
      const andere = welt.teile.filter((t) => t.id !== wb.current.anker?.id);
      waehleAnker(andere[Math.floor(Math.random() * andere.length)]);
      return;
    }
    const k = KARTEN[Math.floor(Math.random() * KARTEN.length)];
    gleite(zuPx({ x: k.x + k.w / 2, y: k.y + k.h / 2 }), 700);
    setTimeout(() => oeffne(teilAufKarte(k), k.key), reduzierteBewegung() ? 50 : 760);
  };

  const bereichTitel = bereich ? bereichName(bereich) : null;
  const merkTeile = gemerkt.map(teilVon).filter(Boolean) as Teil[];
  const kombi = wandbild.art === 'kombi';

  return (
    <>
      <div
        ref={viewRef}
        className={`wand-viewport${kombi ? ' kombi' : ''}`}
        tabIndex={0}
        role="region"
        aria-label={welt.texte.wandLabel}
        onKeyDown={onKeyDown}
        aria-hidden={offen || raumOffen ? true : undefined}
      >
        <div
          ref={flaecheRef}
          className={`wand-flaeche${kombi ? ' kombi' : ''}`}
          style={{
            width: `calc(${wandbild.breite} * var(--u))`,
            height: `calc(${wandbild.hoehe} * var(--u))`,
            visibility: bereit ? 'visible' : 'hidden',
          }}
        >
          {wandbild.flaechen.map((f, i) => (
            <div key={i} className="flaeche" style={{ left: `calc(${f.x} * var(--u))`, top: `calc(${f.y} * var(--u))`, width: `calc(${f.w} * var(--u))`, height: `calc(${f.h} * var(--u))`, background: f.farbe }} />
          ))}
          {wandbild.schilder.map((z) => (
            <span key={z.bereich} className="zone-name" aria-hidden="true" style={{ left: `calc(${z.x} * var(--u))`, top: `calc(${z.y} * var(--u))` }}>{z.name}</span>
          ))}
          {elemente.map((el) => {
            if (el.typ === 'einschub') {
              const ein = el.e;
              return (
                <EinschubFeld
                  key={ein.id}
                  einschub={ein}
                  gedimmt={!!gedimmt && ein.bereichHier !== gedimmt}
                  onZiel={zumBereich}
                  onFokus={() => karteFokus({ x: ein.x, y: ein.y0, h: ein.y1 - ein.y0, w: ein.w })}
                  haengt={ein.raumFoto?.haengt ? teilVon(ein.raumFoto.haengt.id) : undefined}
                  nachladen
                  onRaum={(x) => {
                    if (unterdrueckeKlick.current || !x.raumFoto) return;
                    const poster = x.raumFoto.haengt ? teilVon(x.raumFoto.haengt.id) : undefined;
                    if (poster) oeffne(poster, null); // Poster im Raum: öffnet das Motiv
                    else oeffneRaum(x.raumFoto);
                  }}
                />
              );
            }
            const k0 = el.k;
            const e = kombi ? undefined : ersetzt[k0.key];
            const k = e ? { ...k0, teil: e.teil, h: e.teil.h / e.teil.w } : k0;
            const versteckt = offen?.key === k.key && (offen.phase !== 'schliesst' || !!flug);
            const istAnker = k.rolle === 'anker';
            const mitFuss = istAnker && tippAnker;
            return (
              <a
                key={kombi ? k.key : k.key + k.teil.id}
                data-key={k.key}
                href={welt.teilPfad(k.teil)}
                aria-label={`${k.teil.titel}, ${bereichName(k.teil.bereich)}${istAnker ? `, danach ist die Wand sortiert${tippAnker ? '. Öffnet die Einzelansicht' : ''}` : tippAnker ? '. Zeigt, was dazu passt' : ''}${k.prozent ? `, passt ${k.prozent} Prozent` : ''}`}
                className={`karte${gedimmt && k.teil.bereich !== gedimmt ? ' gedimmt' : ''}${versteckt ? ' versteckt' : ''}${e ? ' heran' : ''}${kombi ? ' einflug' : ''}${istAnker ? ' anker' : ''}${mitFuss ? ' mit-fuss' : ''}`}
                style={{
                  left: `calc(${k.x} * var(--u))`, top: `calc(${k.y} * var(--u))`, height: `calc(${k.h} * var(--u))`,
                  ...(k.w !== 1 ? { width: `calc(${k.w} * var(--u))` } : {}),
                  ...(kombi ? { ['--rang' as string]: Math.min(k.rang ?? 0, 48) } : {}),
                  ...(mitFuss ? { ['--fuss' as string]: ANKER_FUSS } : {}),
                  ...(e ? { ['--vx' as string]: `${e.vx}px`, ['--vy' as string]: `${e.vy}px`, animationDelay: `${e.delay}ms` } : {}),
                }}
                draggable={false}
                onPointerMove={hover}
                onFocus={() => karteFokus(k)}
                onClick={(ev) => {
                  ev.preventDefault();
                  if (unterdrueckeKlick.current) return;
                  // Welten mit „Tipp macht Anker“: erster Tipp sortiert, Tipp auf den Anker öffnet die Einzelansicht
                  if (tippAnker && !istAnker) waehleAnker(k.teil);
                  else oeffne(k.teil, k.key);
                }}
              >
                <img src={k.teil.klein} alt="" width={k.teil.w} height={k.teil.h} decoding="async" draggable={false} loading={welt.funktionen.bilderNachladen && !istAnker ? 'lazy' : undefined} style={ausschnitt(k.teil)} />
                {!e && !kombi && beliebtKarten[k.key] ? <BeliebtEtikett stadt={beliebtKarten[k.key]} klein /> : null}
                {k.prozent ? <span className="passt-etikett">passt {k.prozent} %</span> : null}
                {k.raum && !e ? <span className="passt-etikett im-bild">im Bild</span> : null}
                {mitFuss ? (
                  <span className="anker-fuss">
                    <span className="anker-titel">{k.teil.titel}</span>
                    <span className="anker-zeile">{k.teil.preis ? <b>{k.teil.preis} €</b> : null}<span className="anker-ansehen">Ansehen</span></span>
                  </span>
                ) : null}
              </a>
            );
          })}
          {/* Anker direkt merken (nur Welten mit „Tipp macht Anker“): liegt als eigener Knopf über der Ecke der Ankerkarte */}
          {kombi && tippAnker && wandbild.anker && !offen ? (() => {
            const ak = wandbild.karten[0];
            const drin = gemerkt.includes(ak.teil.id);
            return (
              <button
                key="anker-herz"
                type="button"
                className="anker-herz"
                aria-pressed={drin}
                aria-label={drin ? `${ak.teil.titel} aus der Merkliste nehmen` : `${ak.teil.titel} merken`}
                style={{ left: `calc(${ak.x + ak.w} * var(--u))`, top: `calc(${ak.y} * var(--u))` }}
                onClick={() => { if (!unterdrueckeKlick.current) zeigeToast(merkeUm(ak.teil.id) ? 'Gemerkt' : 'Aus der Merkliste entfernt'); }}
              >
                <Herz size={20} voll={drin} />
              </button>
            );
          })() : null}
        </div>
      </div>

      <WeltMenue welt={weltSlug} onAnfang={() => gleite(start.current, 600)} />

      <div className="kopf-rechts">
        <a className="merk-knopf glas" href={INSTAGRAM_URL} target="_blank" rel="noopener" aria-label={`${MARKE} auf Instagram`}>
          <Instagram size={20} />
        </a>
        <button className="merk-knopf glas" onClick={() => setSheet(true)} aria-label={`Merkliste, ${gemerkt.length} gemerkt`}>
          <Herz size={20} voll={gemerkt.length > 0} />
          {gemerkt.length > 0 ? <span>{gemerkt.length}</span> : null}
        </button>
      </div>

      {kombi && wandbild.anker ? (
        <div className="stil-chip anker-chip glas">
          <span>{welt.texte.ankerChip}: {wandbild.anker.titel}</span>
          <button aria-label="Sortierung aufheben, zurück zur ganzen Wand" onClick={() => waehleAnker(null)}><Schliessen size={18} /></button>
        </div>
      ) : chip && bereichTitel ? (
        <div className="stil-chip glas">
          <span>Aus dem Video: {bereichTitel}</span>
          <button aria-label="Hinweis schließen" onClick={() => setChip(false)}><Schliessen size={18} /></button>
        </div>
      ) : null}

      {pille !== 'aus' ? <div className={`pille${pille === 'weg' ? ' weg' : ''}`} onTransitionEnd={() => setPille('aus')}>{welt.texte.hinweis}</div> : null}

      {!offen && !raumOffen && E?.Leiste ? <E.Leiste mitteTeil={mitteTeil} gemerkt={merkTeile} zufall={zufall} ruhig={!sheet} /> : null}

      {raumOffen && E?.Raum ? (
        <div className="overlay offen" role="dialog" aria-modal="true" aria-label={raumOffen.titel} aria-hidden={offen ? true : undefined}>
          <div className="overlay-grund" />
          <div className="overlay-inhalt">
            <E.Raum raum={raumOffen} onZurueck={schliesseRaum} onTeil={(t) => oeffne(t, null)} />
          </div>
        </div>
      ) : null}

      {offen && (
        <div
          ref={overlayRef}
          className={`overlay${offen.phase === 'offen' ? ' offen' : ''}${offen.phase === 'schliesst' ? ' schliesst' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={offen.teil.titel}
        >
          <div className="overlay-grund" />
          <div className="overlay-inhalt">
            {E ? (
              <E.Detail
                ref={bildRef}
                teil={offen.teil}
                onZurueck={() => schliesse()}
                onWechsel={wechsle}
                onAnker={welt.funktionen.anker ? ankerAusAnsicht : undefined}
                istAnker={wandbild.anker?.id === offen.teil.id}
                bildVersteckt={!!flug}
                blass={blass}
              />
            ) : null}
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
            {merkTeile.length === 0 ? (
              <p className="leer">Noch nichts gemerkt. Öffne ein {welt.teilWort} und tippe auf das Herz.</p>
            ) : (
              <div className="aehnlich-raster">
                {merkTeile.map((m) => (
                  <a key={m.id} href={welt.teilPfad(m)} aria-label={m.titel} onClick={(e) => { e.preventDefault(); setSheet(false); oeffne(m, null); }}>
                    <img src={m.klein} alt="" width={m.w} height={m.h} style={ausschnitt(m, true)} />
                  </a>
                ))}
              </div>
            )}
            {E?.MerkFuss ? <E.MerkFuss gemerkt={merkTeile} /> : null}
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
