/**
 * Livingcrush Icons (aus Wallcrush übernommen), Stil „Chunky Fill“ (Jannik, 8.12.2026).
 * 24er-Raster, gefüllte Flächen mit 2px-Rundungen, Linien 3px mit runden Enden.
 * Farbe immer currentColor (tinte), Pink nur über die Hauptaktion.
 * Ausnahme Zustand: „nicht gemerkt“ = kräftige Kontur, „gemerkt“ = gefüllt.
 */
type P = { size?: number };
const svg = (size = 24) => ({ width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true as const });
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const HERZ = 'M12 21.2c-.4 0-.8-.1-1.1-.4C6.2 17 2.5 13.7 2.5 9.3 2.5 6 5 3.5 8 3.5c1.7 0 3.1.8 4 2 .9-1.2 2.3-2 4-2 3 0 5.5 2.5 5.5 5.8 0 4.4-3.7 7.7-8.4 11.5-.3.3-.7.4-1.1.4z';

export const Herz = ({ size, voll }: P & { voll?: boolean }) => (
  <svg {...svg(size)}>
    {voll ? <path d={HERZ} fill="currentColor" /> : <path d={HERZ} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinejoin="round" transform="translate(1.2 1.1) scale(.9)" />}
  </svg>
);
export const Teilen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M17.5 6.5 6.5 12l11 5.5" {...S} />
    <circle cx="18" cy="5.5" r="3.5" fill="currentColor" />
    <circle cx="6" cy="12" r="3.5" fill="currentColor" />
    <circle cx="18" cy="18.5" r="3.5" fill="currentColor" />
  </svg>
);
export const Extern = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13" {...S} />
    <path d="M11 13 19.5 4.5M14 4h6v6" {...S} />
  </svg>
);
export const AR = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fillRule="evenodd" fill="currentColor" d="M3.5 3h12A2.5 2.5 0 0 1 18 5.5V9h-3V6H4.5v9H11v3H3.5A2.5 2.5 0 0 1 1 15.5v-10A2.5 2.5 0 0 1 3.5 3z" />
    <path fill="currentColor" d="m5.5 13.5 3-3.5 2.5 2.5L12 11v2.5zM12 6.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z" />
    <path fillRule="evenodd" fill="currentColor" d="M15 10h5.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zm.5 2.5v6h4.5v-6zm2.2 7.3a1 1 0 1 0 0 2 1 1 0 0 0 0-2z" />
  </svg>
);
export const Wandset = ({ size }: P) => (
  <svg {...svg(size)} fill="currentColor">
    <rect x="2.5" y="2.5" width="11" height="9" rx="2" />
    <rect x="15.5" y="2.5" width="6" height="7" rx="2" />
    <rect x="2.5" y="13.5" width="7" height="8" rx="2" />
    <rect x="11.5" y="13.5" width="10" height="8" rx="2" />
  </svg>
);
export const Schliessen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" {...S} strokeWidth={3.4} />
  </svg>
);
export const Zurueck = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M20 12H5M11 5l-7 7 7 7" {...S} strokeWidth={3.2} />
  </svg>
);
export const Sonne = ({ size }: P) => (
  <svg {...svg(size)}>
    <circle cx="12" cy="12" r="5" fill="currentColor" />
    <path d="M12 1.8v1.7M12 20.5v1.7M1.8 12h1.7M20.5 12h1.7M4.8 4.8 6 6M18 18l1.2 1.2M4.8 19.2 6 18M18 6l1.2-1.2" {...S} strokeWidth={2.6} />
  </svg>
);
export const Mond = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M20.6 14.6A9 9 0 0 1 9.4 3.4a.8.8 0 0 0-1-1A10 10 0 1 0 21.6 15.6a.8.8 0 0 0-1-1z" />
  </svg>
);
export const MiniKarte = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fillRule="evenodd" fill="currentColor" d="M4.5 3h15A2.5 2.5 0 0 1 22 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-13A2.5 2.5 0 0 1 4.5 3zM5 6v12h14V6z" />
    <rect x="9" y="9" width="7" height="6" rx="1.2" fill="currentColor" />
  </svg>
);
export const Ziehen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M12 3v4M12 3l-2 2M12 3l2 2M3 12h4M3 12l2-2M3 12l2 2M21 12h-4M21 12l-2-2M21 12l-2 2M12 21v-4M12 21l-2-2M12 21l2-2" {...S} strokeWidth={2.4} />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
  </svg>
);
export const ZielKreuz = ({ size }: P) => (
  <svg {...svg(size)}>
    <circle cx="12" cy="12" r="7.5" {...S} strokeWidth={2.8} />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
  </svg>
);

/** Neu platzieren (AR): Zielkreis mit Pfeil */
export const NeuPlatzieren = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" {...S} strokeWidth={2.8} />
    <path fill="currentColor" d="M21 3v7h-7z" />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
  </svg>
);

/** Foto (AR): Kamera, gefüllt mit Linse */
export const Foto = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M8.6 4.5c.4-.6 1-1 1.7-1h3.4c.7 0 1.3.4 1.7 1l.9 1.5H19a3 3 0 0 1 3 3v8.5a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h2.7z" />
    <circle cx="12" cy="13" r="4.6" style={{ fill: 'var(--icon-loch, #3a3633)' }} />
    <circle cx="12" cy="13" r="2.6" fill="currentColor" />
  </svg>
);

/* ---------- Wand-Leiste und Social (9.12.) ---------- */
export const Instagram = ({ size }: P) => (
  <svg {...svg(size)}>
    <rect x="3" y="3" width="18" height="18" rx="5.5" {...S} strokeWidth={2.6} />
    <circle cx="12" cy="12" r="4" {...S} strokeWidth={2.6} />
    <circle cx="17.3" cy="6.7" r="1.5" fill="currentColor" />
  </svg>
);
/** Drop der Woche: Flamme */
export const Drop = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M12.6 2.2c.3 2.7-.8 4.4-2.2 6-1.6 1.8-3.9 3.6-3.9 7A5.5 5.5 0 0 0 12 21a5.5 5.5 0 0 0 5.5-5.5c0-2-.8-3.6-1.8-4.8-.2 1.3-.9 2.3-1.9 2.8.4-3.6-.2-7.9-1.2-11.3z" />
  </svg>
);
/** Wand-Quiz: Sprechblase mit Fragezeichen */
export const Quiz = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-6.2l-4.6 3.6c-.6.5-1.2.1-1.2-.6V18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" />
    <path d="M9.6 8.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.4v.2" fill="none" style={{ stroke: 'var(--icon-loch, #fff)' }} strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="15.3" r="1.2" style={{ fill: 'var(--icon-loch, #fff)' }} />
  </svg>
);
/** Zufall: Würfel */
export const Zufall = ({ size }: P) => (
  <svg {...svg(size)}>
    <rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor" />
    {[[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.7" style={{ fill: 'var(--icon-loch, #fff)' }} />)}
  </svg>
);

/* ---------- Trust-Icons (gleicher Stil) ---------- */
export const Versand = ({ size }: P) => (
  <svg {...svg(size)} fill="currentColor">
    <path d="M2 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9H2z" />
    <path d="M16 9h3.2a2 2 0 0 1 1.6.8l1.7 2.3a2 2 0 0 1 .5 1.3V16h-7z" />
    <circle cx="7" cy="17.5" r="2.5" stroke="var(--papier, #fff)" strokeWidth="1.5" />
    <circle cx="18" cy="17.5" r="2.5" stroke="var(--papier, #fff)" strokeWidth="1.5" />
  </svg>
);
export const Druck = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M6 2.5h12V8H6z" />
    <path fillRule="evenodd" fill="currentColor" d="M4.5 9h15A2.5 2.5 0 0 1 22 11.5V17h-4v-3H6v3H2v-5.5A2.5 2.5 0 0 1 4.5 9zM18 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z" />
    <path fill="currentColor" d="M7.5 15.5h9v6h-9z" />
  </svg>
);
export const Uhr = ({ size }: P) => (
  <svg {...svg(size)}>
    <circle cx="12" cy="12" r="10" fill="currentColor" />
    <path d="M12 7v5.5l3.5 2" fill="none" stroke="var(--papier, #fff)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Rahmen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fillRule="evenodd" fill="currentColor" d="M4.5 2h15A2.5 2.5 0 0 1 22 4.5v15a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 19.5v-15A2.5 2.5 0 0 1 4.5 2zM7 7v10h10V7z" />
    <path fill="currentColor" d="m8.5 15.5 2.5-3 1.8 2 1.2-1.3 1.5 2.3z" />
  </svg>
);
export const Rueckgabe = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H8" {...S} />
    <path d="M8 4.5 3.5 9 8 13.5" {...S} />
  </svg>
);

/* ---------- Welten (Menü hinter dem Logo, 11.12., erster Vorschlag) ---------- */
/** Welt „An der Wand“: gerahmtes Bild am Nagel */
export const WeltWand = ({ size }: P) => (
  <svg {...svg(size)}>
    <circle cx="12" cy="2.6" r="1.6" fill="currentColor" />
    <path d="M6.5 7.5 12 3l5.5 4.5" {...S} strokeWidth={2.2} />
    <path fillRule="evenodd" fill="currentColor" d="M5 7h14a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 19 21H5a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 5 7zm.5 3v8h13v-8z" />
    <path fill="currentColor" d="m7 17 3.2-4 2.3 2.6 1.7-1.7L17 17z" />
  </svg>
);
/** Welt „Im Wohnzimmer“: Sofa */
export const WeltWohnen = ({ size }: P) => (
  <svg {...svg(size)} fill="currentColor">
    <path d="M6.5 5h11A2.5 2.5 0 0 1 20 7.5V10a3.2 3.2 0 0 0-2.6 3.1V14H6.6v-.9A3.2 3.2 0 0 0 4 10V7.5A2.5 2.5 0 0 1 6.5 5z" />
    <path d="M3.2 11.2a2 2 0 0 1 2 2V15.5h13.6V13.2a2 2 0 1 1 4 0V17.5a2 2 0 0 1-2 2H3.2a2 2 0 0 1-2-2V13.2a2 2 0 0 1 2-2z" />
    <rect x="4" y="19" width="2.6" height="3" rx="1" />
    <rect x="17.4" y="19" width="2.6" height="3" rx="1" />
  </svg>
);
/** Welt „Unter freiem Himmel“ (später): Sonne über dem Horizont */
export const WeltDraussen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M5.5 16a6.5 6.5 0 0 1 13 0z" />
    <path d="M12 3.5v2.2M3.6 8.2l1.7 1.5M20.4 8.2l-1.7 1.5M2 20h20" {...S} strokeWidth={2.6} />
  </svg>
);
/** Kleiner Pfeil nach unten: hier klappt etwas auf */
export const Aufklappen = ({ size }: P) => (
  <svg {...svg(size)}>
    <path d="M6 9.5l6 6 6-6" {...S} strokeWidth={3.2} />
  </svg>
);
/** Wand nach einem Teil sortieren: Teil in der Mitte, Passendes darum herum */
export const Sortieren = ({ size }: P) => (
  <svg {...svg(size)} fill="currentColor">
    <rect x="8" y="6.5" width="8" height="11" rx="2" />
    <rect x="2" y="3" width="4" height="6" rx="1.5" />
    <rect x="2" y="12" width="4" height="9" rx="1.5" />
    <rect x="18" y="3" width="4" height="9" rx="1.5" />
    <rect x="18" y="15" width="4" height="6" rx="1.5" />
  </svg>
);
/** Zum Anfang: Haus-Marke */
export const Anfang = ({ size }: P) => (
  <svg {...svg(size)}>
    <path fill="currentColor" d="M10.6 3.3a2 2 0 0 1 2.8 0l7.1 6.9c.4.4.6.9.6 1.4V19a2.5 2.5 0 0 1-2.5 2.5h-3.1v-6a1.5 1.5 0 0 0-1.5-1.5h-4a1.5 1.5 0 0 0-1.5 1.5v6H5.4A2.5 2.5 0 0 1 2.9 19v-7.4c0-.5.2-1 .6-1.4z" />
  </svg>
);
