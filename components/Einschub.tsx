/**
 * Einschub in der Wand: Raumfoto (seit 11.12., erster Vorschlag) oder die älteren Arten Text, Riss, Rückwand, Abdruck.
 * Inhalte und Positionen: lib/einschuebe.ts (Wand) und lib/welten/wohnen.ts. Lage nach dem Layout: lib/motor/layout.ts.
 */
import type { EinschubFertig } from '@/lib/motor/layout';
import type { Teil } from '@/lib/motor/typen';

type Props = {
  einschub: EinschubFertig;
  gedimmt: boolean;
  onZiel: (stil: string) => void;
  onFokus: () => void;
  /** Raumfoto angetippt. */
  onRaum?: (e: EinschubFertig) => void;
  /** Raumfoto mit Poster an der Wand: das Teil, das dort hängt. */
  haengt?: Teil;
  /** Foto erst laden, wenn es in die Nähe kommt. */
  nachladen?: boolean;
};

// Kleiner fester Zufall je Einschub, damit Loch und Riss bei jedem Laden gleich aussehen
function zufall(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Ausgefranster Umriss eines Lochs in einem Rechteck (Koordinaten in viewBox-Einheiten). */
function lochPfad(w: number, h: number, r: () => number) {
  const pts: [number, number][] = [];
  const rand = Math.min(w, h) * 0.08;
  const n = 7;
  const j = () => (r() - 0.5) * rand * 1.6;
  for (let i = 0; i < n; i++) pts.push([rand + ((w - 2 * rand) * i) / n + j(), rand + j()]);
  for (let i = 0; i < n; i++) pts.push([w - rand + j(), rand + ((h - 2 * rand) * i) / n + j()]);
  for (let i = 0; i < n; i++) pts.push([w - rand - ((w - 2 * rand) * i) / n + j(), h - rand + j()]);
  for (let i = 0; i < n; i++) pts.push([rand + j(), h - rand - ((h - 2 * rand) * i) / n + j()]);
  return 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L') + ' Z';
}

/** Riss: Hauptlinie quer durch, zwei Abzweige. */
function rissPfade(w: number, h: number, r: () => number) {
  const haupt: [number, number][] = [];
  const schritte = 17;
  let y = h * (0.3 + r() * 0.2);
  for (let i = 0; i <= schritte; i++) {
    haupt.push([(w * i) / schritte, y]);
    y = Math.max(h * 0.12, Math.min(h * 0.72, y + (r() - 0.5) * h * 0.38));
  }
  const ast = (start: number, richtung: number) => {
    const [x0, y0] = haupt[start];
    const p: [number, number][] = [[x0, y0]];
    let x = x0, yy = y0;
    for (let i = 0; i < 4; i++) {
      x += w * (0.05 + r() * 0.05);
      yy += richtung * h * (0.08 + r() * 0.1);
      p.push([x, yy]);
    }
    return p;
  };
  const zuPfad = (p: [number, number][]) => 'M' + p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L');
  return [zuPfad(haupt), zuPfad(ast(3, 1)), zuPfad(ast(7, -1))];
}

export default function EinschubFeld({ einschub: e, gedimmt, onZiel, onFokus, onRaum, haengt, nachladen }: Props) {
  const h = e.y1 - e.y0;
  const stil: React.CSSProperties = {
    left: `calc(${e.x} * var(--u))`,
    top: `calc(${e.y0} * var(--u))`,
    width: `calc(${e.w} * var(--u))`,
    height: `calc(${h} * var(--u))`,
  };
  const klasse = `einschub einschub-${e.art}${gedimmt ? ' gedimmt' : ''}`;
  const beschriftung = e.zeilen[0]?.text;
  const etikett = e.etikett ?? (e.zeilen.some((z) => z.ziel) ? 'Wegweiser' : undefined);
  // Saalschild wie im Museum: fetter Titel, darunter eine Zeile
  const schild = (e.titel || beschriftung) && (
    <span className="saalschild" aria-hidden="true">
      {e.titel && <b>{e.titel}</b>}
      {beschriftung && <span>{beschriftung}</span>}
    </span>
  );
  const label = [e.titel, beschriftung].filter(Boolean).join('. ');

  if (e.art === 'raum') {
    const r = e.raumFoto;
    if (!r) return null;
    const n = r.teile.length;
    const schildchen = haengt ? haengt.titel : n > 0 ? `${n} Teile im Bild` : null;
    return (
      <button
        type="button"
        className={klasse}
        style={stil}
        onClick={() => onRaum?.(e)}
        onFocus={onFokus}
        aria-label={haengt ? `Raumfoto: ${haengt.titel} an der Wand. Öffnet das Motiv` : `Raumfoto: ${r.titel}. ${n} Teile im Bild. Öffnet den Raum`}
      >
        {/* Bühne im Format des ganzen Fotos, nach oben verschoben: Die Kachel zeigt nur den Ausschnitt ab r.oben */}
        <span className="foto-buehne" style={{ aspectRatio: `${r.w} / ${r.h}`, transform: `translateY(${-r.oben * 100}%)` }}>
          <img src={r.bild} alt="" draggable={false} decoding="async" loading={nachladen ? 'lazy' : undefined} />
          {haengt && r.haengt ? (
            <img className="foto-poster" src={haengt.klein} alt="" draggable={false} decoding="async" style={{ left: `${r.haengt.mitteX}%`, bottom: `${100 - r.haengt.unterkanteY}%`, width: `${r.haengt.breite}%`, aspectRatio: `${haengt.w} / ${haengt.h}` }} />
          ) : null}
        </span>
        {schildchen ? <span className="passt-etikett foto-schild">{schildchen}</span> : null}
      </button>
    );
  }

  if (e.art === 'text') {
    return (
      <div className={klasse} style={stil}>
        <div className="tafel">
          {etikett && <span className="tafel-etikett">{etikett}</span>}
          {e.titel && <p className="einschub-titel">{e.titel}</p>}
          {e.zeilen.length > 0 && (
            <ul>
              {e.zeilen.map((z, i) => (
                <li key={i}>
                  {z.ziel ? (
                    <button type="button" className="einschub-weg" onClick={() => onZiel(z.ziel!)} onFocus={onFokus}>
                      <span>{z.text}</span>
                      <span className="pfeil" aria-hidden="true">{z.pfeil}</span>
                    </button>
                  ) : (
                    <span className="einschub-zeile">{z.text}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  // Zeichenfläche in 1/100 u, damit die Form auf Handy und Desktop gleich bleibt
  const vw = Math.round(e.w * 100);
  const r = zufall(e.id);

  if (e.art === 'riss') {
    const vh = Math.round(h * 100);
    const pfade = rissPfade(vw, vh * 0.8, r);
    return (
      <div className={klasse} style={stil} role="img" aria-label={`Riss in der Wand${label ? `: ${label}` : ''}`}>
        <svg viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="none" aria-hidden="true">
          {pfade.map((d, i) => (
            <g key={i}>
              <path d={d} transform="translate(0 1.4)" className="riss-licht" strokeWidth={i ? 1.6 : 3} />
              <path d={d} className="riss-linie" strokeWidth={i ? 1.8 : 3.4} />
            </g>
          ))}
        </svg>
        {schild}
      </div>
    );
  }

  if (e.art === 'rueckwand') {
    const lochH = Math.round(h * 100 * 0.74);
    const d = lochPfad(vw, lochH, r);
    const id = `ziegel-${e.id}`;
    return (
      <div className={klasse} style={stil} role="img" aria-label={`Loch in der Wand${label ? `: ${label}` : ''}`}>
        <svg viewBox={`0 0 ${vw} ${lochH}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id={id} width="30" height="16" patternUnits="userSpaceOnUse">
              <rect width="30" height="16" fill="#cdbfab" />
              <rect x="1" y="1" width="28" height="6.5" fill="#a5563d" />
              <rect x="-14" y="9" width="28" height="6.5" fill="#97492f" />
              <rect x="16" y="9" width="28" height="6.5" fill="#ad6045" />
            </pattern>
            <clipPath id={`${id}-clip`}><path d={d} /></clipPath>
          </defs>
          <path d={d} fill={`url(#${id})`} />
          {/* Schatten der Putzkante oben links, damit das Loch Tiefe bekommt */}
          <g clipPath={`url(#${id}-clip)`}>
            <path d={d} fill="none" stroke="rgba(30,20,12,.55)" strokeWidth="14" transform="translate(4 5)" className="loch-schatten" />
          </g>
          <path d={d} fill="none" stroke="#f6f3ee" strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
        {schild}
      </div>
    );
  }

  // Abdruck: hier hing mal ein Poster
  return (
    <div className={klasse} style={stil} role="img" aria-label={`Leerer Platz an der Wand${label ? `: ${label}` : ''}`}>
      <span className="nagel" aria-hidden="true" />
      {schild}
    </div>
  );
}
