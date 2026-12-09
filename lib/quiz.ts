/**
 * Wand-Quiz (ERSTER VORSCHLAG): 4 Bildfragen → eine der 5 Stilwelten + fertiges Wandset.
 * Kategorisierung: jede Antwort zählt für genau eine Stilwelt (Motive tragen ihre Stilwelt schon,
 * Räume und Farbpaletten sind hier von Hand zugeordnet). Gleichstand: die spätere Antwort gewinnt.
 * Jede Stilwelt kommt mindestens 3-mal vor.
 */
export type QuizOption = { stil: string; bild?: string; farben?: string[]; label: string };
export type QuizFrage = { frage: string; art: 'raum' | 'motiv' | 'farbe'; optionen: QuizOption[] };

const m = (id: string) => `/motive/klein/${id}.webp`;

export const FRAGEN: QuizFrage[] = [
  {
    frage: 'Wo würdest du sofort einziehen?',
    art: 'raum',
    optionen: [
      { stil: 'signaltypografie', bild: '/raeume/01-berliner-wg.webp', label: 'Berliner WG' },
      { stil: 'schnitt-und-korn', bild: '/raeume/07-industrial.webp', label: 'Industrial' },
      { stil: 'aperitif-und-absurdes', bild: '/raeume/02-kreuzberg-midcentury.webp', label: 'Mid-Century' },
      { stil: 'pigment-und-papier', bild: '/raeume/04-japandi.webp', label: 'Japandi' },
    ],
  },
  {
    frage: 'Welches Bild bleibt dir im Kopf?',
    art: 'motiv',
    optionen: [
      { stil: 'schnitt-und-korn', bild: m('poster-11'), label: 'Blaue Stunde' },
      { stil: 'aperitif-und-absurdes', bild: m('poster-19'), label: 'Kirschenservice' },
      { stil: 'raster-und-rhythmus', bild: m('poster-26'), label: 'Rotationsfeld' },
      { stil: 'pigment-und-papier', bild: m('poster-37'), label: 'Dunkler Garten' },
    ],
  },
  {
    frage: 'Welche Farben fühlst du gerade?',
    art: 'farbe',
    optionen: [
      { stil: 'signaltypografie', farben: ['#e3262f', '#141312', '#f2ede4'], label: 'Laut' },
      { stil: 'aperitif-und-absurdes', farben: ['#e8a3b5', '#f2c14e', '#3f7d4e'], label: 'Spritzig' },
      { stil: 'raster-und-rhythmus', farben: ['#1f3bd6', '#f4f1ea', '#e45a2a'], label: 'Klar' },
      { stil: 'pigment-und-papier', farben: ['#7d2e3a', '#c9b79c', '#efe6d6'], label: 'Warm' },
    ],
  },
  {
    frage: 'Und was hängst du in den Flur?',
    art: 'motiv',
    optionen: [
      { stil: 'signaltypografie', bild: m('poster-01'), label: 'Nachtbus' },
      { stil: 'schnitt-und-korn', bild: m('poster-14'), label: 'Gehsteig' },
      { stil: 'raster-und-rhythmus', bild: m('poster-30'), label: 'Querwelle' },
      { stil: 'pigment-und-papier', bild: m('poster-38'), label: 'Sandbank' },
    ],
  },
];

/** Ergebnis je Stilwelt: Typ-Name, Text (Ton: trocken, Berlin, 25–35) und fertiges Wandset (erstes = Hauptbild). */
export const ERGEBNISSE: Record<string, { typ: string; text: string; set: string[]; anordnung: string }> = {
  signaltypografie: {
    typ: 'Die Ansage',
    text: 'Du sagst Dinge lieber direkt. Deine Wand auch. Große Buchstaben, klare Farben, null Smalltalk.',
    set: ['poster-01', 'poster-08', 'poster-03', 'poster-06'],
    anordnung: 'salon',
  },
  'schnitt-und-korn': {
    typ: 'Das Filmkorn',
    text: 'Collage im Kopf, Filmkorn im Herzen. Du besitzt mindestens eine Kamera, die nicht mehr geht, und das ist okay.',
    set: ['poster-11', 'poster-16', 'poster-09', 'poster-14'],
    anordnung: 'salon',
  },
  'aperitif-und-absurdes': {
    typ: 'Die Happy Hour',
    text: 'Spritz um fünf, Surrealismus um sechs. Bei dir ist die Wand schon die halbe Party.',
    set: ['poster-18', 'poster-24', 'poster-19', 'poster-22'],
    anordnung: 'salon',
  },
  'raster-und-rhythmus': {
    typ: 'Der Takt',
    text: 'Ordnung ist bei dir kein Zwang, sondern Ästhetik. Irgendwo nickt gerade jemand vom Bauhaus.',
    set: ['poster-26', 'poster-32', 'poster-29', 'poster-30'],
    anordnung: 'salon',
  },
  'pigment-und-papier': {
    typ: 'Die Ruhe',
    text: 'Warm, leise, ein bisschen poetisch. Deine Wand atmet aus, wenn du nach Hause kommst.',
    set: ['poster-33', 'poster-40', 'poster-34', 'poster-38'],
    anordnung: 'salon',
  },
};

export function auswerten(antworten: string[]): string {
  const punkte: Record<string, number> = {};
  antworten.forEach((s, i) => (punkte[s] = (punkte[s] ?? 0) + 1 + i * 0.01));
  return Object.entries(punkte).sort((a, b) => b[1] - a[1])[0][0];
}
