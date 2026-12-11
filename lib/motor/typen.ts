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
};

/** Bereich einer Welt (Wand: Stilwelt). farbe = Wandton hinter den Karten. */
export type Bereich = { slug: string; name: string; farbe: string };

/** Rechteck eines Bereichs auf der Wand: Spalten c0…c1 (inklusive), Höhe y0…y1 in u. */
export type Region = { bereich: string; c0: number; c1: number; y0: number; y1: number };

export type Zeile = { text?: string; ziel?: string };

/** Stelle ohne Teil, die die Wand auflockert. Beschreibung der Arten: lib/einschuebe.ts */
export type Einschub = {
  id: string;
  art: 'text' | 'riss' | 'rueckwand' | 'abdruck';
  spalte: number;
  y: number;
  breite: 1 | 2;
  hoehe: number;
  etikett?: string;
  titel?: string;
  zeilen?: Zeile[];
};

export type Wandplan = {
  spalten: number;
  hoehe: number; // in u (u = Kartenbreite)
  regionen: Region[];
  start: { spalte: number; y: number }; // hier öffnet die Wand
  seed: number; // fester Zufall: gleiche Wand auf Server und im Browser
  randMischung: number; // Anteil Karten aus dem Nachbarbereich an den Rändern (0…1)
};

export type WeltSlug = 'wand' | 'wohnen';

export type Welt = {
  slug: WeltSlug;
  pfad: string; // z. B. „/wand/“
  status: 'da' | 'bald';
  kurz: string; // kurzes Wort fürs Menü
  name: string; // schöner Name, steht als Überschrift im Bereich
  claim: string;
  beschreibung: string;
  akzent: string; // Akzentfarbe der Welt (Händler-Knopf, Etiketten)
  aufAkzent: string;
  bereiche: Bereich[];
  bereichWort: string; // „Stilwelt“, „Kategorie“ …
  teilWort: string; // „Motiv“, „Teil“ …
  plan: Wandplan;
  einschuebe: Einschub[];
  teile: Teil[];
  /** Adresse der Einzelansicht eines Teils. */
  teilPfad: (t: Teil) => string;
  /** Wie nah sind sich zwei Stilgruppen? 0…1 (1 = gleich). */
  stilNaehe: (a: string, b: string) => number;
  funktionen: {
    /** Wann wird ein Teil zum Anker (Wand sortiert sich danach)? 'tipp' = direkt beim Antippen, 'ansicht' = Knopf in der Einzelansicht. */
    anker: 'tipp' | 'ansicht' | false;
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
  };
};
