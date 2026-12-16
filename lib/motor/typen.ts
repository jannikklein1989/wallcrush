/**
 * Der Motor: eine Wand-Mechanik für alle Welten.
 * Eine „Welt“ (An der Wand, Im Wohnzimmer, später Draußen …) ist nur eine Einstellung:
 * Teile, Bereiche, Wandplan, Akzentfarbe, Texte, Funktionen. Siehe lib/welten/.
 */

export type RGB = [number, number, number];

/** Farb- und Stilwerte eines Teils. Grundlage für „passt zu“ (Kombi-Wand, Brücken). */
export type Profil = {
  c1: RGB; // Hauptfarbe
  c2: RGB; // Zweitfarbe
  anteil: number; // Anteil der Hauptfarbe, 0…1
  L: number; // Helligkeit 0…1
  chroma: number; // Buntheit 0…1
  hue: number; // Farbton in Grad
  warm: number; // > 0 warm, < 0 kühl
  stil: string; // Stilgruppe (Wand: Stilwelt, Wohnen: z. B. „Natur & Holz“)
  stoff?: string[]; // Materialien, falls bekannt
  lage?: number; // Preislage relativ zur eigenen Art (1 = Mitte), falls bekannt
};

/** Ein Teil auf der Wand: Poster, Sofa, Teppich … */
export type Teil = {
  id: string;
  slug: string;
  titel: string;
  bereich: string; // Slug des Bereichs, in dem das Teil beim Stöbern hängt
  art: string; // Anzeigewort, z. B. „Hochformat“ oder „Sofa“
  alt: string;
  w: number; // Bildmaße (für das Seitenverhältnis)
  h: number;
  klein: string; // Bildadresse für die Wand
  gross: string; // Bildadresse für die Einzelansicht
  profil?: Profil;
  // Angaben des Händlers, falls vorhanden (Wohnen: aus dem Feed)
  marke?: string;
  preis?: string; // fertig formatiert ohne Währung, z. B. „2.899“
  preisAlt?: string;
  farbwort?: string; // Farbname des Händlers, z. B. „Beige“
  url?: string; // Seite des Teils beim Händler
  /**
   * Die Karte zeigt nur einen Ausschnitt des Fotos (w und h sind dann die Maße des Ausschnitts):
   * senkrechte Lage in %, wie bei object-position (0 = oberer Rand, 100 = unterer Rand). Die Einzelansicht zeigt das ganze Foto.
   */
  fokus?: number;
};

/** Ein Raumfoto, auf dem mehrere Teile zu sehen sind. Hängt als breite Kachel auf der Wand (Einschub der Art 'raum'). */
export type Raum = {
  id: string;
  titel: string;
  bild: string; // Bildadresse für die Wand
  gross: string; // Bildadresse für die Raum-Ansicht
  w: number; // Maße des ganzen Fotos
  h: number;
  /** Oberkante des Ausschnitts, den die Kachel zeigt, als Anteil der Fotohöhe (0…1). */
  oben: number;
  /** Teile im Bild mit ihrer Lage im Foto in % (für die Punkte in der Raum-Ansicht). Sie hängen auf der Wand rund um die Kachel. */
  teile: { id: string; x: number; y: number }[];
  /** Ein Teil der Welt hängt im Foto (Poster an der Wand): Mitte und Unterkante in % des Fotos, Breite in % der Fotobreite. Tipp öffnet dieses Teil. */
  haengt?: { id: string; mitteX: number; unterkanteY: number; breite: number };
};

/** Bereich einer Welt (Wand: Stilwelt). farbe = Wandton hinter den Karten. */
export type Bereich = { slug: string; name: string; farbe: string };

/** Rechteck eines Bereichs auf der Wand: Spalten c0…c1 (inklusive), Höhe y0…y1 in u. */
export type Region = { bereich: string; c0: number; c1: number; y0: number; y1: number };

export type Zeile = { text?: string; ziel?: string };

/** Stelle ohne Teil, die die Wand auflockert. Beschreibung der Arten: lib/einschuebe.ts */
export type Einschub = {
  id: string;
  art: 'text' | 'riss' | 'rueckwand' | 'abdruck' | 'raum';
  /** Art 'raum': id des Raumfotos (Welt.raeume). */
  raum?: string;
  spalte: number;
  y: number;
  breite: 1 | 2 | 3;
  hoehe: number;
  etikett?: string;
  titel?: string;
  zeilen?: Zeile[];
};

export type Wandplan = {
  spalten: number;
  hoehe: number; // in u (u = Kartenbreite)
  regionen: Region[];
  /** Hier öffnet die Wand. Mit `einschub` (id): mittig auf diesem Einschub, z. B. dem Raumfoto am Start. */
  start: { spalte: number; y: number; einschub?: string };
  seed: number; // fester Zufall: gleiche Wand auf Server und im Browser
  randMischung: number; // Anteil Karten aus dem Nachbarbereich an den Rändern (0…1)
};

export type WeltSlug = 'wand' | 'wohnen';

/** Marke einer Welt (16.12.2026): gleiche Poppins-Wortmarke, eigene Farbe. */
export type WeltMarke = {
  wort: string; // „wallcrush“
  logo: string; // weiße Wortmarke, z. B. /logo/wallcrush-weiss.svg
  farbe: string; // Markenfarbe (Fläche)
};

export type Welt = {
  slug: WeltSlug;
  pfad: string; // z. B. „/wand/“
  status: 'da' | 'bald';
  kurz: string; // kurzes Wort fürs Menü
  name: string; // schöner Name, steht als Überschrift im Bereich
  claim: string;
  beschreibung: string;
  marke: WeltMarke;
  akzent: string; // Akzentfarbe der Welt (Händler-Knopf, Etiketten)
  aufAkzent: string;
  bereiche: Bereich[];
  bereichWort: string; // „Stilwelt“, „Kategorie“ …
  teilWort: string; // „Motiv“, „Teil“ …
  /** Kartenbreite in px, falls die Welt andere Karten braucht als die Vorgabe (104 Handy / 160 Desktop). */
  einheit?: { handy: number; desktop: number; /** Handy, Kombi-Wand: etwas kleiner, damit man um den Anker mehr sieht. */ kombiHandy?: number };
  plan: Wandplan;
  einschuebe: Einschub[];
  /** Raumfotos für Einschübe der Art 'raum'. */
  raeume?: Raum[];
  teile: Teil[];
  /** Adresse der Einzelansicht eines Teils. */
  teilPfad: (t: Teil) => string;
  /** Wie nah sind sich zwei Stilgruppen? 0…1 (1 = gleich). */
  stilNaehe: (a: string, b: string) => number;
  /**
   * Reihenfolge auf der Kombi-Wand. Bekommt alle Teile nach Passung sortiert (beste zuerst) und darf umstellen,
   * z. B. damit um ein Sofa zuerst der beste Teppich, Tisch und die beste Leuchte hängen statt 17 anderer Sofas.
   */
  kombiReihe?: (anker: Teil, sortiert: { teil: Teil; wert: number }[]) => { teil: Teil; wert: number }[];
  /** So viele Karten bekommen auf der Kombi-Wand „passt X %“ (Vorgabe 6). */
  kombiTop?: number;
  funktionen: {
    /** Wann wird ein Teil zum Anker (Wand sortiert sich danach)? 'tipp' = direkt beim Antippen, 'ansicht' = Knopf in der Einzelansicht. */
    anker: 'tipp' | 'ansicht' | false;
    /** true = jedes Teil hat eine eigene Seite (teilPfad). false = die Einzelansicht öffnet auf der Wand über „?teil=…“. */
    teilSeite: boolean;
    /** Bilder erst laden, wenn sie in die Nähe kommen (für Bilder, die beim Händler liegen). */
    bilderNachladen: boolean;
    heranwandern: boolean; // nach dem Merken rücken ähnliche Teile heran
    ar: boolean; // „An meiner Wand ansehen“
    wandset: boolean;
    quiz: boolean;
    drop: boolean;
    zufall: boolean;
    beliebt: boolean; // Sticker „Gerade beliebt in …“
  };
  texte: {
    hinweis: string; // Pille beim ersten Besuch
    wandLabel: string; // für Screenreader
    ankerChip: string; // „Sortiert nach“
    ankerToast?: string; // Hinweis beim ersten Anker (Welten mit anker: 'tipp')
  };
};
