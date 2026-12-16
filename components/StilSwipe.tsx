'use client';
/**
 * „Find your style“ (16.12.2026, erster Vorschlag): Räume swipen wie bei Tinder.
 * Rechts / Herz = gefällt, links / X = gefällt nicht. Ergebnis ab 10 Bildern, gut ab 20, sehr genau ab 30.
 * Die Reihenfolge passt sich an (lib/stil.ts, naechstes): erst jeder Stil einmal, dann wird eingegrenzt.
 * Ergebnis: Stil-Etikett, Palette, passende Poster und Möbel, Wege in beide Welten. Wird im Browser gemerkt.
 * Teilen: /stil/?e=<stil> zeigt das Ergebnis (ohne persönliche Daten).
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import farbenWand from '@/data/farben-wand.json';
import { MOTIVE } from '@/lib/daten';
import type { Teil } from '@/lib/motor/typen';
import {
  GUT_AB, MIN_FUER_ERGEBNIS, OPTIMAL_AB, STIL_FOTOS, WOHNSTILE, genauigkeit, merkeStil, meinStil, naechstes, werte, wohnstil,
  type Antwort, type StilErgebnis, type StilId,
} from '@/lib/stil';
import { WAND_PFAD, WOHNEN_PFAD, motivPfad, stilPfad } from '@/lib/welten/pfade';
import { Herz, Schliessen, Teilen, Zurueck } from './Icons';
import { wohnenStill } from './welten/wohnen';

type Ansicht = { art: 'swipe' } | { art: 'ergebnis'; e: StilErgebnis; geteilt?: boolean };

export default function StilSwipe() {
  const [antworten, setAntworten] = useState<Antwort[]>([]);
  const [ansicht, setAnsicht] = useState<Ansicht>({ art: 'swipe' });
  const [bereit, setBereit] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const geteilt = p.get('e');
    if (geteilt && wohnstil(geteilt)) {
      setAnsicht({ art: 'ergebnis', geteilt: true, e: { haupt: geteilt as StilId, zweit: wohnstil(p.get('z') ?? '')?.id, werte: {} as StilErgebnis['werte'], gemocht: [] } });
    } else if (!p.has('neu')) {
      const s = meinStil();
      if (s) setAnsicht({ art: 'ergebnis', e: { haupt: s.haupt, zweit: s.zweit, werte: {} as StilErgebnis['werte'], gemocht: s.gemocht, anzahl: s.anzahl } });
    }
    setBereit(true);
  }, []);

  const fertig = useCallback((liste: Antwort[]) => {
    const e = werte(liste);
    merkeStil(e);
    setAnsicht({ art: 'ergebnis', e });
    window.scrollTo(0, 0);
  }, []);

  const antworte = useCallback((mag: boolean) => {
    setAntworten((alt) => {
      const f = naechstes(alt);
      if (!f) return alt;
      const neu = [...alt, { id: f.id, mag }];
      if (!naechstes(neu)) setTimeout(() => fertig(neu), 280);
      return neu;
    });
  }, [fertig]);

  const nochmal = () => { setAntworten([]); setAnsicht({ art: 'swipe' }); history.replaceState(null, '', '/stil/'); };

  return (
    <div className="stil-seite">
      <header className="stil-kopf">
        <Link className="icon-knopf" href="/" aria-label="Zur Startseite"><Zurueck /></Link>
        <img src="/logo/livingcrush-weiss.svg" alt="livingcrush" className="stil-logo" />
        <span style={{ width: 44 }} />
      </header>
      {!bereit ? null : ansicht.art === 'swipe' ? (
        <Swipen antworten={antworten} onAntwort={antworte} onFertig={() => fertig(antworten)} onZurueck={() => setAntworten((a) => a.slice(0, -1))} />
      ) : (
        <Ergebnis e={ansicht.e} geteilt={ansicht.geteilt} onNochmal={nochmal} />
      )}
    </div>
  );
}

// ---------- Swipen ----------

function Swipen({ antworten, onAntwort, onFertig, onZurueck }: { antworten: Antwort[]; onAntwort: (mag: boolean) => void; onFertig: () => void; onZurueck: () => void }) {
  const i = antworten.length;
  const karte = useRef<HTMLDivElement>(null);
  const [flug, setFlug] = useState<'links' | 'rechts' | null>(null);
  const zug = useRef<{ x0: number; y0: number; id: number } | null>(null);
  const [dx, setDx] = useState(0);

  const weg = useCallback((mag: boolean) => {
    if (flug) return;
    setFlug(mag ? 'rechts' : 'links');
    setTimeout(() => { setFlug(null); setDx(0); onAntwort(mag); }, 260);
  }, [flug, onAntwort]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') weg(true);
      if (e.key === 'ArrowLeft') weg(false);
    };
    window.addEventListener('keydown', t);
    return () => window.removeEventListener('keydown', t);
  }, [weg]);

  const runter = (e: React.PointerEvent) => {
    zug.current = { x0: e.clientX, y0: e.clientY, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const bewegt = (e: React.PointerEvent) => { if (zug.current?.id === e.pointerId) setDx(e.clientX - zug.current.x0); };
  const hoch = (e: React.PointerEvent) => {
    if (zug.current?.id !== e.pointerId) return;
    zug.current = null;
    if (Math.abs(dx) > 90) weg(dx > 0);
    else setDx(0);
  };

  const f = naechstes(antworten);
  const naechste = f ? naechstes([...antworten, { id: f.id, mag: true }]) : undefined;
  const g = genauigkeit(i);
  const gesamt = STIL_FOTOS.length;
  const kannFertig = i >= MIN_FUER_ERGEBNIS;
  const neigung = flug ? (flug === 'rechts' ? 1 : -1) : Math.max(-1, Math.min(1, dx / 160));
  const verschiebung = flug ? (flug === 'rechts' ? 520 : -520) : dx;

  return (
    <main className="swipe">
      <div className="swipe-titel">
        <p className="feld-etikett">Find your style</p>
        <h1>WAS FÜHLST <span className="akzent">du?</span></h1>
        <p className="swipe-unter">Rechts, wenn du sofort einziehen würdest. Links, wenn nicht. Bauchgefühl reicht.</p>
      </div>

      <div className="swipe-fortschritt" aria-label={`Bild ${Math.min(i + 1, gesamt)} von ${gesamt}`}>
        <span style={{ width: `${(i / gesamt) * 100}%` }} />
        {[MIN_FUER_ERGEBNIS, GUT_AB, OPTIMAL_AB].map((m) => <i key={m} style={{ left: `${(m / gesamt) * 100}%` }} aria-hidden="true" />)}
      </div>

      <div className="swipe-stapel">
        {naechste ? <div className="swipe-karte hinten" aria-hidden="true"><img src={naechste.bild} alt="" /></div> : null}
        {f ? (
          <div
            ref={karte}
            key={f.id}
            className={`swipe-karte${flug ? ' fliegt' : ''}${zug.current ? '' : ' federt'}`}
            style={{ transform: `translateX(${verschiebung}px) rotate(${neigung * 9}deg)` }}
            onPointerDown={runter}
            onPointerMove={bewegt}
            onPointerUp={hoch}
            onPointerCancel={hoch}
            role="img"
            aria-label={`${f.raum}, Bild ${i + 1} von ${gesamt}`}
          >
            <img src={f.bild} alt="" draggable={false} />
            <span className="swipe-stempel ja" style={{ opacity: Math.max(0, neigung) }}>MAG ICH</span>
            <span className="swipe-stempel nein" style={{ opacity: Math.max(0, -neigung) }}>NÖ</span>
            <span className="swipe-raum">{f.raum}</span>
          </div>
        ) : (
          <div className="swipe-karte leer"><p>Gleich da …</p></div>
        )}
      </div>

      <div className="swipe-knoepfe">
        <button type="button" className="swipe-rund" onClick={onZurueck} disabled={!i} aria-label="Letztes Bild nochmal">↶</button>
        <button type="button" className="swipe-rund gross nein" onClick={() => weg(false)} aria-label="Gefällt mir nicht"><Schliessen size={28} /></button>
        <button type="button" className="swipe-rund gross ja" onClick={() => weg(true)} aria-label="Gefällt mir"><Herz size={28} voll /></button>
        <span className="swipe-zaehler">{Math.min(i + 1, gesamt)}/{gesamt}</span>
      </div>

      <div className="swipe-fuss">
        {kannFertig ? (
          <>
            <p className="swipe-genau">Genauigkeit: <strong>{g.stufe}</strong> ({g.prozent} %){i < OPTIMAL_AB ? ' · weiter swipen macht es genauer' : ''}</p>
            <button type="button" className="feld-knopf" onClick={onFertig}>Zeig mir meinen Stil →</button>
          </>
        ) : (
          <p>Noch {MIN_FUER_ERGEBNIS - i} {MIN_FUER_ERGEBNIS - i === 1 ? 'Bild' : 'Bilder'} bis zu deinem Ergebnis. Danach wird es mit jedem Bild genauer.</p>
        )}
      </div>
    </main>
  );
}

// ---------- Ergebnis ----------

function Ergebnis({ e, geteilt, onNochmal }: { e: StilErgebnis; geteilt?: boolean; onNochmal: () => void }) {
  const s = wohnstil(e.haupt)!;
  const z = e.zweit ? wohnstil(e.zweit) : undefined;
  const [moebel, setMoebel] = useState<Teil[]>([]);
  const [kopiert, setKopiert] = useState(false);

  useEffect(() => {
    let weg = false;
    wohnenStill().then((teile) => {
      if (weg) return;
      // je Möbelart das Teil, dessen Stilgruppe am besten passt
      const arten = ['sofas-sessel', 'tische', 'licht-deko', 'teppiche'];
      const wahl = arten.flatMap((b) => {
        const kand = teile.filter((t) => t.bereich === b);
        const rang = (t: Teil) => { const j = s.wohnen.indexOf(t.profil?.stil ?? ''); return j < 0 ? 9 : j; };
        return kand.sort((a, c) => rang(a) - rang(c))[0] ?? [];
      });
      setMoebel(wahl.filter((t) => s.wohnen.includes(t.profil?.stil ?? '')).slice(0, 3));
    });
    return () => { weg = true; };
  }, [s]);

  // Poster aus den passenden Stilwelten, sortiert nach Farbnähe zur Palette des Stils (sonst landet bei Japandi ein Neon-Poster vorn)
  const poster = s.wand
    .flatMap((w) => MOTIVE.filter((m) => m.stil === w && m.h >= m.w))
    .map((m) => ({ m, d: farbAbstand((farbenWand as Record<string, string>)[m.id], s.farben) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => x.m);
  const gemochtBilder = e.gemocht.map((id) => STIL_FOTOS.find((f) => f.id === id)).filter((f): f is (typeof STIL_FOTOS)[number] => !!f).slice(0, 3);
  const teilLink = `${typeof location !== 'undefined' ? location.origin : ''}/stil/?e=${s.id}${z ? `&z=${z.id}` : ''}`;

  const teilen = async () => {
    const text = `Mein Wohnstil: ${s.name}${z ? ` mit einem Hauch ${z.hauch}` : ''}. Find your style:`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Mein Wohnstil', text, url: teilLink }); return; }
      await navigator.clipboard.writeText(`${text} ${teilLink}`);
      setKopiert(true);
      setTimeout(() => setKopiert(false), 2200);
    } catch {}
  };

  return (
    <main className="stil-ergebnis">
      <section className="etikett-karte" style={{ ['--p1' as string]: s.farben[0], ['--p2' as string]: s.farben[1], ['--p3' as string]: s.farben[2] }}>
        <p className="feld-etikett">{geteilt ? 'Dieser Wohnstil' : 'Dein Wohnstil'}</p>
        <h1>{s.name.toUpperCase()}</h1>
        {z ? <p className="etikett-hauch">mit einem Hauch <span className="akzent">{z.hauch}</span></p> : null}
        <p className="feld-text">{s.text}</p>
        <ul className="etikett-merkmale">{s.merkmale.map((m) => <li key={m}>{m}</li>)}</ul>
        {e.anzahl ? <p className="etikett-genau">Aus {e.anzahl} Räumen · Genauigkeit {genauigkeit(e.anzahl).stufe}</p> : null}
        <div className="etikett-palette" aria-label="Farben deines Stils">{s.farben.map((c) => <span key={c} style={{ background: c }} />)}</div>
        {gemochtBilder.length ? (
          <div className="etikett-raeume">{gemochtBilder.map((f) => <img key={f.id} src={f.bild} alt={`${f.raum}, gefällt dir`} />)}</div>
        ) : null}
      </section>

      <section className="ergebnis-block regeln">
        <p className="feld-etikett">So passt es zusammen</p>
        <ol className="stil-regeln">{s.regeln.map((r) => <li key={r}>{r}</li>)}</ol>
        {z ? <p className="feld-text">Den Hauch {z.hauch} holst du dir mit einem Teil: {z.merkmale[0]}. Mehr nicht, sonst kippt es.</p> : null}
      </section>

      <section className="ergebnis-block">
        <div className="ergebnis-kopf">
          <img src="/logo/wallcrush-weiss.svg" alt="wallcrush" />
          <span>Poster in deinem Stil</span>
        </div>
        <div className="ergebnis-reihe">
          {poster.map((m) => (
            <Link key={m.id} href={motivPfad(m.slug)} className="ergebnis-bild"><img src={`/motive/klein/${m.id}.webp`} alt={m.titel} /></Link>
          ))}
        </div>
        <Link className="feld-knopf" href={stilPfad(s.wand[0])}>Wand in deinem Stil öffnen →</Link>
      </section>

      <section className="ergebnis-block gruen">
        <div className="ergebnis-kopf">
          <img src="/logo/livingcrush-weiss.svg" alt="livingcrush" />
          <span>Möbel in deinem Stil</span>
        </div>
        {moebel.length ? (
          <>
            <div className="ergebnis-reihe">
              {moebel.map((t) => (
                <Link key={t.id} href={`${WOHNEN_PFAD}?anker=${t.slug}`} className="ergebnis-bild hell"><img src={t.klein} alt={t.titel} /></Link>
              ))}
            </div>
            <Link className="feld-knopf" href={`${WOHNEN_PFAD}?anker=${moebel[0].slug}`}>Passendes drumherum zeigen →</Link>
          </>
        ) : (
          <Link className="feld-knopf" href={WOHNEN_PFAD}>Möbel ansehen →</Link>
        )}
      </section>

      <div className="ergebnis-aktionen">
        <button type="button" className="feld-knopf hell" onClick={teilen}><Teilen size={20} /> {kopiert ? 'Link kopiert' : 'Ergebnis teilen'}</button>
        <button type="button" className="feld-knopf leise" onClick={onNochmal}>{geteilt ? 'Meinen Stil finden' : 'Nochmal swipen'}</button>
      </div>

      <details className="ergebnis-alle">
        <summary>Alle {WOHNSTILE.length} Wohnstile</summary>
        <ul>{WOHNSTILE.map((x) => <li key={x.id}><strong>{x.name}</strong> · {x.merkmale.join(', ')}</li>)}</ul>
      </details>
      <p className="meta ergebnis-meta">Dein Ergebnis bleibt nur in diesem Browser. Die Wand öffnet ab jetzt in deinem Stil. <Link href={WAND_PFAD}>Zur Wand</Link></p>
    </main>
  );
}

/** Mittlerer Abstand der zwei Hauptfarben eines Posters (data/farben-wand.json: "rrggbb rrggbb n") zur nächsten Palettenfarbe. */
function farbAbstand(eintrag: string | undefined, palette: string[]): number {
  if (!eintrag) return 999;
  const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const pal = palette.map(rgb);
  const teile = eintrag.split(' ').filter((t) => /^[0-9a-f]{6}$/i.test(t)).map(rgb);
  if (!teile.length) return 999;
  return teile.reduce((sum, c) => sum + Math.min(...pal.map((q) => Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]))), 0) / teile.length;
}
