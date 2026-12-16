'use client';
/**
 * Startseite von Livingcrush (16.12.2026, erster Vorschlag): ein Canvas aus 3 × 3 Feldern, in jede Richtung ziehbar.
 * In der Mitte steht, wofür die Seite steht. Oben „So läuft’s“, links Wallcrush, rechts Livingcrush Wohnen,
 * unten Outdoorcrush (ab Frühjahr). In den Ecken kurze Erklärungen (oben links „Find your style“ als Stil-Test, wie wir Geld verdienen, kein Login, Instagram).
 * Bewusst ohne Produkte auf der Fläche. Erst wenn man in einer Welt-Zone stehen bleibt, poppt eine Karte mit
 * Claim, 3 Lieblingen und „Betreten“ auf. Die Ansicht rastet immer auf ein Feld ein, damit sich niemand verirrt.
 * Mit #wall, #living, #outdoor, #so öffnet die Seite direkt auf der Zone (z. B. für die Instagram-Bio).
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BELIEBT } from '@/lib/beliebt';
import { MOTIVE } from '@/lib/daten';
import type { Teil } from '@/lib/motor/typen';
import { INSTAGRAM_URL } from '@/lib/sozial';
import { meinStil, wohnstil, STIL_FOTOS } from '@/lib/stil';
import { STIL_PFAD, WOHNEN_PFAD, WAND_PFAD, motivPfad } from '@/lib/welten/pfade';
import { Instagram } from './Icons';
import { wohnenStill } from './welten/wohnen';

type Feld = {
  id: string;
  c: number; // Spalte 0…2
  r: number; // Zeile 0…2
  name: string; // für Pfeile und Mini-Karte
  farbe: string;
  stoff: string; // Material-Oberfläche als Hintergrund (public/texturen/<stoff>.jpg)
  welt?: 'wall' | 'living' | 'outdoor';
};

const FELDER: Feld[] = [
  { id: 'stil', c: 0, r: 0, name: 'Find your style', farbe: '#0f3a2d', stoff: 'tapete' },
  { id: 'so', c: 1, r: 0, name: 'So läuft’s', farbe: '#023327', stoff: 'eiche' },
  { id: 'ehrlich', c: 2, r: 0, name: 'Ehrlich gesagt', farbe: '#0a2e24', stoff: 'filz' },
  { id: 'wall', c: 0, r: 1, name: 'wallcrush', farbe: '#4a1c33', stoff: 'samt', welt: 'wall' },
  { id: 'start', c: 1, r: 1, name: 'Start', farbe: '#003427', stoff: 'leinen' },
  { id: 'living', c: 2, r: 1, name: 'livingcrush', farbe: '#013d2c', stoff: 'leder', welt: 'living' },
  { id: 'konto', c: 0, r: 2, name: 'Ohne Konto', farbe: '#0a2e24', stoff: 'boucle' },
  { id: 'outdoor', c: 1, r: 2, name: 'outdoorcrush', farbe: '#102c45', stoff: 'rattan', welt: 'outdoor' },
  { id: 'insta', c: 2, r: 2, name: 'Instagram', farbe: '#0a2e24', stoff: 'terrazzo' },
];
const feldAn = (c: number, r: number) => FELDER.find((f) => f.c === c && f.r === r);
const START = feldAn(1, 1)!;

type Pt = { x: number; y: number };
const klemme = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ruhig = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Startseite() {
  const view = useRef<HTMLDivElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const groesse = useRef({ w: 390, h: 844 });
  const pos = useRef<Pt>({ x: 0, y: 0 }); // Verschiebung der Fläche in px (negativ = nach rechts/unten gewandert)
  const anim = useRef<number | null>(null);
  const [feld, setFeld] = useState<Feld>(START);
  const [popup, setPopup] = useState<Feld | null>(null);
  const [bewegt, setBewegt] = useState(false); // nach der ersten Bewegung verschwindet der Hinweis
  const popupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setze = useCallback((p: Pt) => {
    pos.current = p;
    if (flaeche.current) flaeche.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
  }, []);

  const zielVon = (f: Feld): Pt => ({ x: -f.c * groesse.current.w, y: -f.r * groesse.current.h });

  const gehe = useCallback((f: Feld, dauer = 520) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    if (popupTimer.current) clearTimeout(popupTimer.current);
    setPopup(null);
    setFeld(f);
    const von = { ...pos.current };
    const nach = zielVon(f);
    const fertig = () => {
      if (f.welt) popupTimer.current = setTimeout(() => setPopup(f), 260);
      const hash = f.id === 'start' ? '' : `#${f.id}`;
      if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname);
    };
    if (ruhig() || dauer === 0) { setze(nach); fertig(); return; }
    const t0 = performance.now();
    const schritt = (t: number) => {
      const k = Math.min(1, (t - t0) / dauer);
      const e = 1 - Math.pow(1 - k, 3);
      setze({ x: von.x + (nach.x - von.x) * e, y: von.y + (nach.y - von.y) * e });
      if (k < 1) anim.current = requestAnimationFrame(schritt);
      else { anim.current = null; fertig(); }
    };
    anim.current = requestAnimationFrame(schritt);
  }, [setze]);

  // Welche Felder ihre Oberfläche schon laden dürfen: das aktuelle und seine direkten Nachbarn
  const [geladen, setGeladen] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!feld) return;
    setGeladen((alt) => {
      const neu = new Set(alt);
      FELDER.forEach((f) => { if (Math.abs(f.c - feld.c) + Math.abs(f.r - feld.r) <= 1) neu.add(f.id); });
      return neu.size === alt.size ? alt : neu;
    });
  }, [feld]);

  // Größe messen (echte Bildschirmhöhe, auch mit Safari-Leisten) und am Feld halten
  useEffect(() => {
    const miss = () => {
      groesse.current = { w: window.innerWidth, h: window.innerHeight };
      view.current?.style.setProperty('--fw', `${groesse.current.w}px`);
      view.current?.style.setProperty('--fh', `${groesse.current.h}px`);
    };
    miss();
    const ausHash = FELDER.find((f) => `#${f.id}` === location.hash) ?? START;
    setFeld(ausHash);
    setze(zielVon(ausHash));
    if (ausHash.welt) popupTimer.current = setTimeout(() => setPopup(ausHash), 500);
    const neu = () => { miss(); setFeld((f) => { setze(zielVon(f)); return f; }); };
    window.addEventListener('resize', neu);
    return () => window.removeEventListener('resize', neu);
  }, [setze]);

  // Link auf eine Zone, während man schon auf der Startseite ist (z. B. Menü „outdoorcrush“ → /#outdoor)
  useEffect(() => {
    const hash = () => {
      const f = FELDER.find((x) => `#${x.id}` === location.hash) ?? (location.hash ? null : START);
      if (f) { setBewegt(true); gehe(f); }
    };
    window.addEventListener('hashchange', hash);
    return () => window.removeEventListener('hashchange', hash);
  }, [gehe]);

  // Ziehen mit Finger oder Maus, danach Einrasten (mit Schwung: ein kurzer Wisch reicht für ein Feld)
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    let zieht: { id: number; start: Pt; von: Pt; t: number; letzt: Pt; tl: number; vx: number; vy: number } | null = null;
    const runter = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('a, button')) return;
      if (anim.current) { cancelAnimationFrame(anim.current); anim.current = null; }
      if (popupTimer.current) clearTimeout(popupTimer.current);
      zieht = { id: e.pointerId, start: { x: e.clientX, y: e.clientY }, von: { ...pos.current }, t: performance.now(), letzt: { x: e.clientX, y: e.clientY }, tl: performance.now(), vx: 0, vy: 0 };
      el.setPointerCapture(e.pointerId);
      el.classList.add('zieht');
    };
    const bewegen = (e: PointerEvent) => {
      if (!zieht || e.pointerId !== zieht.id) return;
      const { w, h } = groesse.current;
      const dx = e.clientX - zieht.start.x, dy = e.clientY - zieht.start.y;
      if (Math.hypot(dx, dy) > 6) { setPopup(null); setBewegt(true); }
      // am Rand gummiartig bremsen
      const roh = { x: zieht.von.x + dx, y: zieht.von.y + dy };
      const gummi = (v: number, min: number) => (v > 0 ? v * 0.3 : v < min ? min + (v - min) * 0.3 : v);
      setze({ x: gummi(roh.x, -2 * w), y: gummi(roh.y, -2 * h) });
      const jetzt = performance.now(), dt = Math.max(1, jetzt - zieht.tl);
      zieht.vx = (e.clientX - zieht.letzt.x) / dt; zieht.vy = (e.clientY - zieht.letzt.y) / dt;
      zieht.letzt = { x: e.clientX, y: e.clientY }; zieht.tl = jetzt;
    };
    const hoch = (e: PointerEvent) => {
      if (!zieht || e.pointerId !== zieht.id) return;
      const { w, h } = groesse.current;
      const z = zieht; zieht = null;
      el.classList.remove('zieht');
      // Ziel = Feld unter der Mitte, plus Schwung (0,35 s Weiterrollen)
      const px = pos.current.x + z.vx * 350, py = pos.current.y + z.vy * 350;
      let c = klemme(Math.round(-px / w), 0, 2), r = klemme(Math.round(-py / h), 0, 2);
      // nicht mehr als ein Feld pro Wisch
      const vc = Math.round(-z.von.x / w), vr = Math.round(-z.von.y / h);
      c = klemme(c, vc - 1, vc + 1); r = klemme(r, vr - 1, vr + 1);
      gehe(feldAn(c, r)!, 420);
    };
    el.addEventListener('pointerdown', runter);
    el.addEventListener('pointermove', bewegen);
    el.addEventListener('pointerup', hoch);
    el.addEventListener('pointercancel', hoch);
    return () => {
      el.removeEventListener('pointerdown', runter);
      el.removeEventListener('pointermove', bewegen);
      el.removeEventListener('pointerup', hoch);
      el.removeEventListener('pointercancel', hoch);
    };
  }, [gehe, setze]);

  // Trackpad / Mausrad: ein Feld pro Geste
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    let summe = { x: 0, y: 0 }, sperre = 0;
    const rad = (e: WheelEvent) => {
      e.preventDefault();
      if (performance.now() < sperre) return;
      summe.x += e.deltaX; summe.y += e.deltaY;
      const schwelle = 60;
      if (Math.abs(summe.x) < schwelle && Math.abs(summe.y) < schwelle) return;
      setBewegt(true);
      setFeld((f) => {
        const waag = Math.abs(summe.x) > Math.abs(summe.y);
        const c = klemme(f.c + (waag ? Math.sign(summe.x) : 0), 0, 2);
        const r = klemme(f.r + (waag ? 0 : Math.sign(summe.y)), 0, 2);
        const n = feldAn(c, r)!;
        if (n !== f) queueMicrotask(() => gehe(n));
        return f;
      });
      summe = { x: 0, y: 0 };
      sperre = performance.now() + 700;
    };
    el.addEventListener('wheel', rad, { passive: false });
    return () => el.removeEventListener('wheel', rad);
  }, [gehe]);

  // Pfeiltasten
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const s = d[e.key];
      if (!s) return;
      e.preventDefault();
      setBewegt(true);
      const n = feldAn(klemme(feld.c + s[0], 0, 2), klemme(feld.r + s[1], 0, 2));
      if (n && n !== feld) gehe(n);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [feld, gehe]);

  const nachbar = (dc: number, dr: number) => feldAn(feld.c + dc, feld.r + dr);
  const pfeile: { dc: number; dr: number; klasse: string; zeichen: string }[] = [
    { dc: 0, dr: -1, klasse: 'oben', zeichen: '↑' },
    { dc: 0, dr: 1, klasse: 'unten', zeichen: '↓' },
    { dc: -1, dr: 0, klasse: 'links', zeichen: '←' },
    { dc: 1, dr: 0, klasse: 'rechts', zeichen: '→' },
  ];

  return (
    <div className="start-viewport" ref={view} aria-roledescription="Übersicht zum Ziehen">
      <div className="start-flaeche" ref={flaeche}>
        {FELDER.map((f) => (
          <section
            key={f.id}
            id={`feld-${f.id}`}
            className={`start-feld feld-${f.id}${f.welt ? ' ist-welt' : ''}${f === feld ? ' aktiv' : ''}`}
            style={{
              left: `calc(${f.c} * var(--fw))`,
              top: `calc(${f.r} * var(--fh))`,
              backgroundColor: f.farbe,
              // Oberfläche erst laden, wenn das Feld oder ein Nachbar dran ist (spart Daten beim Einstieg von Instagram)
              backgroundImage: geladen.has(f.id) ? `url(/texturen/${f.stoff}.jpg)` : undefined,
            }}
            aria-hidden={f !== feld}
            aria-label={f.name}
          >
            <FeldInhalt f={f} />
          </section>
        ))}
      </div>

      {/* Pfeile zu den Nachbarn: zeigen, dass es in jede Richtung weitergeht */}
      {pfeile.map((p) => {
        const n = nachbar(p.dc, p.dr);
        if (!n) return null;
        return (
          <button key={p.klasse} type="button" aria-label={`Zu ${n.name}`} className={`start-pfeil ${p.klasse}${popup && p.klasse === 'unten' ? ' versteckt' : ''}`} onClick={() => { setBewegt(true); gehe(n); }}>
            <span aria-hidden="true">{p.zeichen}</span> {n.welt ? <img src={`/logo/${n.name}-weiss.svg`} alt={n.name} /> : <span className="pfeil-name">{n.name}</span>}
          </button>
        );
      })}

      {/* Mini-Karte: wo bin ich? Antippen springt hin */}
      <nav className="start-karte" aria-label="Übersicht">
        {FELDER.map((f) => (
          <button key={f.id} type="button" aria-label={f.name} aria-current={f === feld ? 'true' : undefined} style={{ background: f.welt ? f.farbe : undefined }} className={f.welt ? 'welt' : ''} onClick={() => { setBewegt(true); gehe(f); }} />
        ))}
      </nav>

      {!bewegt && feld === START ? <p className="start-hinweis" aria-hidden="true">Zieh in jede Richtung</p> : null}

      {popup ? <WeltKarte f={popup} onZu={() => setPopup(null)} onWechsel={(id) => gehe(FELDER.find((x) => x.id === id)!)} /> : null}
    </div>
  );
}

// ---------- Inhalte der Felder ----------

function FeldInhalt({ f }: { f: Feld }) {
  switch (f.id) {
    case 'start':
      return (
        <div className="feld-mitte">
          <img className="feld-logo" src="/logo/livingcrush-weiss.svg" alt="livingcrush" />
          <h1>FIND YOUR <span className="akzent">crush</span></h1>
          <p className="feld-text">
            Einrichten wie mit einer Innenarchitektin. Keine endlosen Listen, sondern eine Wand zum Stöbern, die dir zeigt, was
            zusammenpasst. Für deine Wände, dein Wohnzimmer und bald für draußen.
          </p>
          <Link className="feld-knopf" href={STIL_PFAD}>Finde deinen Stil <span aria-hidden="true">→</span></Link>
          <Skizze art="kompass" />
        </div>
      );
    case 'so':
      return (
        <div className="feld-mitte">
          <p className="feld-etikett">So läuft’s</p>
          <h2>DREI SCHRITTE, <span className="akzent">kein Katalog</span></h2>
          <ol className="schritte">
            <li><Skizze art="ziehen" /><div><strong>Stöbern</strong><span>Zieh über eine Wand voller Teile, in jede Richtung. Wie ein Moodboard, nur echt.</span></div></li>
            <li><Skizze art="tippen" /><div><strong>Antippen = passt dazu</strong><span>Tipp ein Teil an, und die Wand sortiert sich neu: rundherum hängt, was farblich und im Stil dazu passt.</span></div></li>
            <li><Skizze art="herz" /><div><strong>Merken &amp; teilen</strong><span>Herz drauf, alles landet in „Mein Zuhause“. Gekauft wird direkt beim Händler.</span></div></li>
          </ol>
        </div>
      );
    case 'stil':
      return <StilFeld />;
    case 'ehrlich':
      return (
        <div className="feld-mitte schmal">
          <p className="feld-etikett">Ehrlich gesagt</p>
          <h2>WIR VERKAUFEN <span className="akzent">nichts selbst.</span></h2>
          <p className="feld-text">Du kaufst direkt beim Händler. Kaufst du über unseren Link, bekommen wir eine kleine Provision. Für dich kostet es keinen Cent mehr.</p>
        </div>
      );
    case 'konto':
      return (
        <div className="feld-mitte schmal">
          <p className="feld-etikett">Ohne Konto</p>
          <h2>KEIN LOGIN, <span className="akzent">kein Newsletter-Zwang.</span></h2>
          <p className="feld-text">Deine Merkliste bleibt in deinem Browser. Teilen geht per Link, zum Beispiel an die Person, mit der du wohnst.</p>
        </div>
      );
    case 'insta':
      return (
        <div className="feld-mitte schmal">
          <p className="feld-etikett">Jeden Tag ein Tipp</p>
          <h2>EINRICHTEN <span className="akzent">in 30 Sekunden.</span></h2>
          <p className="feld-text">Maße, Fehler, Kombis: kurze Reels, die dein Zuhause besser machen.</p>
          <a className="feld-knopf hell" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"><Instagram size={20} /> @livingcrush</a>
        </div>
      );
    case 'wall':
      return (
        <div className="feld-mitte">
          <img className="feld-wortmarke" src="/logo/wallcrush-weiss.svg" alt="wallcrush" />
          <p className="feld-claim">FIND YOUR WALL <span className="akzent">crush</span></p>
          <p className="feld-text">Poster und Kunstdrucke auf einer Wand zum Ziehen. Mit „An meiner Wand ansehen“ hängst du sie per Handy probeweise auf.</p>
          <Skizze art="bilder" />
        </div>
      );
    case 'living':
      return (
        <div className="feld-mitte">
          <img className="feld-wortmarke" src="/logo/livingcrush-weiss.svg" alt="livingcrush" />
          <p className="feld-claim">FIND YOUR LIVING <span className="akzent">crush</span></p>
          <p className="feld-text">Sofas, Tische, Leuchten und Teppiche. Tipp eins an, und rundherum hängt, was dazu passt.</p>
          <Skizze art="sofa" />
        </div>
      );
    case 'outdoor':
      return (
        <div className="feld-mitte">
          <span className="feld-bald">Ab Frühjahr</span>
          <img className="feld-wortmarke" src="/logo/outdoorcrush-weiss.svg" alt="outdoorcrush" />
          <p className="feld-claim">FIND YOUR OUTDOOR <span className="akzent">crush</span></p>
          <p className="feld-text">Balkon, Terrasse und Grill. Wir suchen gerade die schönsten Teile für draußen aus.</p>
          <Skizze art="draussen" />
        </div>
      );
  }
  return null;
}

// ---------- Pop-up einer Welt ----------

function WeltKarte({ f, onZu, onWechsel }: { f: Feld; onZu: () => void; onWechsel: (id: string) => void }) {
  const [wohnTeile, setWohnTeile] = useState<Teil[] | null>(null);
  useEffect(() => {
    if (f.welt !== 'living') return;
    let weg = false;
    wohnenStill().then((t) => { if (!weg) setWohnTeile(t); });
    return () => { weg = true; };
  }, [f.welt]);

  let titel: React.ReactNode, bilder: { src: string; alt: string; href: string }[] = [], ziel: string | null = null, wort = '';
  if (f.welt === 'wall') {
    titel = <>Gerade <span className="akzent">beliebt</span></>;
    bilder = BELIEBT.slice(0, 3).flatMap((b) => {
      const m = MOTIVE.find((x) => x.id === b.motivId);
      return m ? [{ src: `/motive/klein/${m.id}.webp`, alt: m.titel, href: motivPfad(m.slug) }] : [];
    });
    ziel = WAND_PFAD; wort = 'wallcrush';
  } else if (f.welt === 'living') {
    titel = <>Drei <span className="akzent">Lieblinge</span></>;
    // je ein Sofa, Tisch, Leuchte (falls die Vorschau-Daten im Browser freigeschaltet sind)
    const t = wohnTeile ?? [];
    const je = ['sofas-sessel', 'tische', 'licht-deko'].flatMap((b) => t.find((x) => x.bereich === b) ?? []);
    bilder = je.map((x) => ({ src: x.klein, alt: x.titel, href: `${WOHNEN_PFAD}?teil=${x.slug}` }));
    ziel = WOHNEN_PFAD; wort = 'livingcrush';
  } else {
    titel = <>Kommt <span className="akzent">im Frühjahr</span></>;
    wort = 'outdoorcrush';
  }

  return (
    <aside className="welt-karte" style={{ ['--karte' as string]: f.farbe }} aria-label={`${wort}: Vorschau`}>
      <button type="button" className="welt-karte-zu" aria-label="Schließen" onClick={onZu}>×</button>
      <p className="welt-karte-titel">{titel}</p>
      <div className="welt-karte-bilder">
        {bilder.length
          ? bilder.map((b) => (
              <Link key={b.src} href={b.href} className="welt-karte-bild"><img src={b.src} alt={b.alt} loading="lazy" /></Link>
            ))
          : (f.welt === 'outdoor' ? ['stuhl', 'laterne', 'grill'] : ['sofa-klein', 'tisch', 'leuchte']).map((a) => (
              <span key={a} className="welt-karte-bild skizze"><Skizze art={a} /></span>
            ))}
      </div>
      {ziel ? (
        <Link className="feld-knopf" href={ziel}>
          <img src={`/logo/${wort}-weiss.svg`} alt="" aria-hidden="true" className="knopf-logo-dunkel" /> betreten <span aria-hidden="true">→</span>
        </Link>
      ) : (
        <button type="button" className="feld-knopf leise" onClick={() => onWechsel('living')}>
          Solange: livingcrush ansehen <span aria-hidden="true">→</span>
        </button>
      )}
    </aside>
  );
}

// ---------- Skizzen: Linien in Creme, runde Enden, keine Füllung (LIVINGCRUSH-LOOK.md) ----------

function Skizze({ art }: { art: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const svg = (vb: string, kinder: React.ReactNode, klasse = '') => (
    <svg className={`skizze-svg ${klasse}`} viewBox={vb} aria-hidden="true">{kinder}</svg>
  );
  switch (art) {
    case 'kompass':
      return svg('0 0 120 120', <g {...p}><circle cx="60" cy="60" r="10" /><path d="M60 40V12M53 19l7-7 7 7M60 80v28M53 101l7 7 7-7M40 60H12M19 53l-7 7 7 7M80 60h28M101 53l7 7-7 7" /></g>, 'gross');
    case 'ziehen':
      return svg('0 0 48 48', <g {...p}><rect x="6" y="10" width="14" height="18" rx="1" /><rect x="24" y="6" width="18" height="14" rx="1" /><rect x="24" y="24" width="12" height="16" rx="1" /><path d="M4 42h40M8 38l-4 4 4 4M40 38l4 4-4 4" /></g>);
    case 'tippen':
      return svg('0 0 48 48', <g {...p}><rect x="16" y="14" width="16" height="20" rx="1" /><rect x="2" y="18" width="10" height="12" rx="1" opacity=".5" /><rect x="36" y="18" width="10" height="12" rx="1" opacity=".5" /><path d="M24 4v5M24 39v5" opacity=".5" /><circle cx="24" cy="24" r="3" /></g>);
    case 'herz':
      return svg('0 0 48 48', <path {...p} d="M24 40S6 29 6 17a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 12-18 23-18 23Z" />);
    case 'bilder':
      return svg('0 0 200 110', <g {...p}><path d="M4 106h192" opacity=".5" /><rect x="20" y="14" width="44" height="60" /><rect x="28" y="22" width="28" height="44" opacity=".6" /><rect x="76" y="6" width="64" height="44" /><rect x="84" y="14" width="48" height="28" opacity=".6" /><rect x="152" y="20" width="30" height="40" /><rect x="76" y="60" width="30" height="30" /><path d="M42 8v6M108 2v4M167 14v6" opacity=".6" /></g>, 'gross');
    case 'sofa':
      return svg('0 0 200 110', <g {...p}><path d="M30 50V34c0-6 4-10 10-10h120c6 0 10 4 10 10v16" /><path d="M18 52c0-5 4-8 9-8s9 3 9 8v20h128V52c0-5 4-8 9-8s9 3 9 8v32H18Z" /><path d="M100 44v28M36 72h128" opacity=".6" /><path d="M28 84v10M172 84v10" /><path d="M4 102h192" opacity=".5" /></g>, 'gross');
    case 'draussen':
      return svg('0 0 200 110', <g {...p}><circle cx="160" cy="24" r="12" opacity=".7" /><path d="M20 102 52 50h40l-20 52M52 50l-6-14M92 50l12 52M42 76h46" /><path d="M126 102V70h40v32M120 70h52M146 70V54" /><path d="M140 54c0-6 4-10 6-14 2 4 6 8 6 14Z" opacity=".7" /><path d="M4 102h192" opacity=".5" /></g>, 'gross');
    case 'sofa-klein':
      return svg('0 0 64 64', <g {...p}><path d="M12 30v-6c0-3 2-5 5-5h30c3 0 5 2 5 5v6" /><path d="M8 32c0-3 2-4 4-4s4 1 4 4v8h32v-8c0-3 2-4 4-4s4 1 4 4v14H8Z" /><path d="M12 46v4M52 46v4" /></g>);
    case 'tisch':
      return svg('0 0 64 64', <g {...p}><ellipse cx="32" cy="24" rx="22" ry="6" /><path d="M32 30v18M22 50h20" /></g>);
    case 'leuchte':
      return svg('0 0 64 64', <g {...p}><path d="M20 26h24l-6-14H26Z" /><path d="M32 26v22M24 50h16" /></g>);
    case 'stuhl':
      return svg('0 0 64 64', <g {...p}><path d="M14 52 26 22h14l-8 30M26 22l-2-8M40 22l6 30M22 38h18" /></g>);
    case 'laterne':
      return svg('0 0 64 64', <g {...p}><path d="M24 20h16v26H24ZM22 20h20M32 20v-6M28 14h8M24 46h16" /><path d="M32 28c-2 3-3 6 0 9 3-3 2-6 0-9Z" /></g>);
    case 'grill':
      return svg('0 0 64 64', <g {...p}><path d="M12 28h40a20 20 0 0 1-40 0ZM14 28c2-10 34-10 36 0M22 44l-6 10M42 44l6 10M32 48v6" /></g>);
  }
  return null;
}

// ---------- Feld „Find your style“ ----------

function StilFeld() {
  const [gemerkt, setGemerkt] = useState<string | null>(null);
  useEffect(() => { setGemerkt(meinStil()?.haupt ?? null); }, []);
  const s = gemerkt ? wohnstil(gemerkt) : undefined;
  return (
    <div className="feld-mitte schmal">
      <p className="feld-etikett">Find your style</p>
      {s ? (
        <>
          <h2>DEIN STIL: <span className="akzent">{s.name}</span></h2>
          <p className="feld-text">Die Wände öffnen jetzt in deinem Stil. Lust auf eine neue Runde?</p>
          <Link className="feld-knopf" href={STIL_PFAD}>Mein Ergebnis ansehen <span aria-hidden="true">→</span></Link>
        </>
      ) : (
        <>
          <h2>EINZELN SCHÖN, ZUSAMMEN <span className="akzent">gewollt?</span></h2>
          <p className="feld-text">Swipe dich durch Räume aus 10 Wohnstilen. Wir finden deinen Stil und zeigen dir Poster und Möbel, die wirklich zusammenpassen.</p>
          <div className="stil-vorschau" aria-hidden="true">
            {STIL_FOTOS.slice(0, 3).map((f, i) => <img key={f.id} src={f.bild} alt="" style={{ ['--i' as string]: i }} />)}
          </div>
          <Link className="feld-knopf" href={STIL_PFAD}>Stil-Test starten · 1 Min <span aria-hidden="true">→</span></Link>
        </>
      )}
    </div>
  );
}
