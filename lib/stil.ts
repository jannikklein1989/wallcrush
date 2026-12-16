/**
 * „Find your style“ (16.12.2026, erster Vorschlag): 20 eigene KI-Raumfotos zum Swipen (rechts = gefällt, links = nicht).
 * Jedes Foto zählt für ein bis zwei Wohnstile. Daraus entsteht ein Stil-Etikett („Warmer Minimalismus · mit einem Hauch Mid-Century“),
 * und das verbindet die Welten: Poster-Stilwelten in Wallcrush, Stilgruppen der Möbel in Livingcrush.
 * Bilder: eigene KI-Raumfotos aus public/raeume (keine Händlerfotos, rechtlich sauber).
 * Ersetzt das alte Wand-Quiz (lib/quiz.ts, 4 Fragen).
 */

export type StilId = 'warm-minimal' | 'mid-century' | 'altbau' | 'loft' | 'bunt' | 'mineralisch' | 'mediterran';

export type Wohnstil = {
  id: StilId;
  name: string; // Etikett
  hauch: string; // „mit einem Hauch …“
  text: string; // 1–2 Sätze, Ton: trocken, freundlich
  merkmale: string[]; // drei Stichworte
  farben: [string, string, string]; // Palette für die Ergebnis-Karte
  wand: string[]; // passende Poster-Stilwelten (beste zuerst)
  wohnen: string[]; // passende Möbel-Stilgruppen (lib/welten/wohnen.ts, WOHN_STIL), beste zuerst
};

export const WOHNSTILE: Wohnstil[] = [
  {
    id: 'warm-minimal', name: 'Warmer Minimalismus', hauch: 'Warmem Minimalismus',
    text: 'Wenig, aber gut. Helles Holz, weiche Stoffe, viel Luft. Dein Zuhause soll durchatmen, nicht beeindrucken.',
    merkmale: ['Helles Holz', 'Leinen & Wolle', 'Viel Luft'], farben: ['#e9e1d3', '#b98f62', '#6f7a5c'],
    wand: ['pigment-und-papier', 'schnitt-und-korn'], wohnen: ['natur', 'soft'],
  },
  {
    id: 'mid-century', name: 'Mid-Century Revival', hauch: 'Mid-Century',
    text: 'Teak, Cognac-Leder und ein Senfgelb, das gute Laune macht. Du magst Möbel mit Beinen und Geschichte.',
    merkmale: ['Teak & Nussbaum', 'Cognac-Leder', 'Senf & Petrol'], farben: ['#b5652c', '#d9a62e', '#1f5a5e'],
    wand: ['aperitif-und-absurdes', 'raster-und-rhythmus'], wohnen: ['natur', 'farbe'],
  },
  {
    id: 'altbau', name: 'Altbau-Klassik', hauch: 'Altbau-Charme',
    text: 'Stuck, Samt und ein Perserteppich, der schon zwei Umzüge mitgemacht hat. Du mischst Erbstück mit Neuem.',
    merkmale: ['Samt & Stuck', 'Dunkles Holz', 'Alte Teppiche'], farben: ['#6b1f2e', '#1f4d57', '#c9b48a'],
    wand: ['pigment-und-papier', 'schnitt-und-korn'], wohnen: ['dunkel', 'soft'],
  },
  {
    id: 'loft', name: 'Industrial Loft', hauch: 'Loft-Kante',
    text: 'Beton, schwarzer Stahl und Leder, das mit der Zeit schöner wird. Klar, ehrlich, ein bisschen roh.',
    merkmale: ['Schwarz & Stahl', 'Beton', 'Dunkles Leder'], farben: ['#2b2a28', '#8c8a85', '#7a4a2e'],
    wand: ['schnitt-und-korn', 'signaltypografie'], wohnen: ['dunkel', 'klar'],
  },
  {
    id: 'bunt', name: 'Bunt & verspielt', hauch: 'Farbe',
    text: 'Streifen, Karos, kräftige Wände. Bei dir darf es knallen, solange es Spaß macht.',
    merkmale: ['Muster-Mix', 'Kräftige Wände', '70er & 80er'], farben: ['#2f47c7', '#e0662e', '#e8b3c2'],
    wand: ['aperitif-und-absurdes', 'signaltypografie', 'raster-und-rhythmus'], wohnen: ['farbe'],
  },
  {
    id: 'mineralisch', name: 'Ruhiger Luxus', hauch: 'Ruhigem Luxus',
    text: 'Bouclé, Travertin, runde Formen. Alles fühlt sich teuer an, ohne laut zu sein.',
    merkmale: ['Bouclé', 'Travertin & Stein', 'Runde Formen'], farben: ['#efe9df', '#cbb9a0', '#8a7d6c'],
    wand: ['raster-und-rhythmus', 'pigment-und-papier'], wohnen: ['soft', 'klar'],
  },
  {
    id: 'mediterran', name: 'Mediterranes Landhaus', hauch: 'Süden',
    text: 'Terrakotta, Rattan und Holz mit Gebrauchsspuren. Bei dir riecht es nach Urlaub, auch im November.',
    merkmale: ['Terrakotta', 'Rattan & Leinen', 'Rustikales Holz'], farben: ['#c46a43', '#e4cfa8', '#6d7a4f'],
    wand: ['pigment-und-papier', 'aperitif-und-absurdes'], wohnen: ['natur', 'farbe'],
  },
];
export const wohnstil = (id: string) => WOHNSTILE.find((s) => s.id === id);

export type StilFoto = { id: string; bild: string; raum: string; stile: Partial<Record<StilId, number>> };

const r = (pfad: string) => `/raeume/${pfad}.webp`;
/** Reihenfolge: die ersten 10 decken alle 7 Stile ab (Ergebnis schon ab 10 möglich). */
export const STIL_FOTOS: StilFoto[] = [
  { id: 'japandi', bild: r('04-japandi'), raum: 'Wohnzimmer', stile: { 'warm-minimal': 1 } },
  { id: 'sixties', bild: r('wohnzimmer/04-sixties'), raum: 'Wohnzimmer', stile: { 'mid-century': 1 } },
  { id: 'gruenderzeit', bild: r('wohnzimmer/02-gruenderzeit'), raum: 'Wohnzimmer', stile: { altbau: 1 } },
  { id: 'loft-schlaf', bild: r('schlafzimmer/06-industrie-loft'), raum: 'Schlafzimmer', stile: { loft: 1 } },
  { id: 'farbiger-altbau', bild: r('wohnzimmer/08-farbiger-altbau'), raum: 'Wohnzimmer', stile: { bunt: 1 } },
  { id: 'mineral-wohn', bild: r('wohnzimmer/09-mineralisches-luxusloft'), raum: 'Wohnzimmer', stile: { mineralisch: 1 } },
  { id: 'mediterran-ess', bild: r('essbereich/10-mediterran'), raum: 'Essbereich', stile: { mediterran: 1 } },
  { id: 'mid-ess', bild: r('essbereich/03-mid-century'), raum: 'Essbereich', stile: { 'mid-century': 1 } },
  { id: 'nordisch-schlaf', bild: r('schlafzimmer/04-nordisches-holzhaus'), raum: 'Schlafzimmer', stile: { 'warm-minimal': 1 } },
  { id: 'architekt-ess', bild: r('essbereich/04-architekten-essbereich'), raum: 'Essbereich', stile: { loft: 0.7, mineralisch: 0.4 } },
  { id: 'mediterran-schlaf', bild: r('schlafzimmer/05-mediterranes-landhaus'), raum: 'Schlafzimmer', stile: { mediterran: 1 } },
  { id: 'pariser', bild: r('08-pariser-altbau'), raum: 'Wohnzimmer', stile: { altbau: 1 } },
  { id: 'siebziger', bild: r('wohnzimmer/07-siebziger'), raum: 'Wohnzimmer', stile: { bunt: 0.7, 'mid-century': 0.4 } },
  { id: 'brutal-schlaf', bild: r('schlafzimmer/10-brutalistisches-stadthaus'), raum: 'Schlafzimmer', stile: { loft: 0.6, mineralisch: 0.5 } },
  { id: 'mineral-galerie', bild: r('09-mineralisch-luxus'), raum: 'Wohnzimmer', stile: { mineralisch: 1 } },
  { id: 'landhaus-ess', bild: r('essbereich/05-landhaus'), raum: 'Essbereich', stile: { mediterran: 0.8, 'warm-minimal': 0.3 } },
  { id: 'loft-wohn', bild: r('wohnzimmer/06-loft-ecksofa'), raum: 'Wohnzimmer', stile: { loft: 1 } },
  { id: 'tapete-ess', bild: r('essbereich/06-tapeten-esszimmer'), raum: 'Essbereich', stile: { altbau: 0.7, 'mid-century': 0.3 } },
  { id: 'diner-ess', bild: r('essbereich/08-fensterbank-diner'), raum: 'Essbereich', stile: { bunt: 0.6, 'mid-century': 0.4 } },
  { id: 'skandi', bild: r('03-skandinavisch'), raum: 'Wohnzimmer', stile: { 'warm-minimal': 1 } },
];
export const MIN_FUER_ERGEBNIS = 10;

export type Antwort = { id: string; mag: boolean };
export type StilErgebnis = { haupt: StilId; zweit?: StilId; werte: Record<StilId, number>; gemocht: string[] };

/** Gefällt = +Gewicht, gefällt nicht = −0,5 × Gewicht. Zweitstil nur, wenn er nah dran ist (≥ 60 % vom Hauptstil). */
export function werte(antworten: Antwort[]): StilErgebnis {
  const w = Object.fromEntries(WOHNSTILE.map((s) => [s.id, 0])) as Record<StilId, number>;
  for (const a of antworten) {
    const f = STIL_FOTOS.find((x) => x.id === a.id);
    if (!f) continue;
    for (const [s, g] of Object.entries(f.stile) as [StilId, number][]) w[s] += a.mag ? g : -0.5 * g;
  }
  const sortiert = (Object.entries(w) as [StilId, number][]).sort((a, b) => b[1] - a[1]);
  const [haupt, hw] = sortiert[0];
  const zweit = sortiert[1] && sortiert[1][1] > 0 && sortiert[1][1] >= hw * 0.6 ? sortiert[1][0] : undefined;
  return { haupt, zweit, werte: w, gemocht: antworten.filter((a) => a.mag).map((a) => a.id) };
}

/** Ergebnis im Browser merken (kein Login). Die Welten öffnen dann in deinem Stil. */
export const STIL_SPEICHER = 'lc-stil-v1';
export type GemerkterStil = { haupt: StilId; zweit?: StilId; gemocht: string[]; am: string };

export function merkeStil(e: StilErgebnis) {
  try {
    localStorage.setItem(STIL_SPEICHER, JSON.stringify({ haupt: e.haupt, zweit: e.zweit, gemocht: e.gemocht, am: new Date().toISOString() } satisfies GemerkterStil));
  } catch {}
}
export function meinStil(): GemerkterStil | null {
  try {
    const roh = localStorage.getItem(STIL_SPEICHER);
    const s = roh ? (JSON.parse(roh) as GemerkterStil) : null;
    return s && wohnstil(s.haupt) ? s : null;
  } catch { return null; }
}

/** Startbereich einer Welt passend zum gemerkten Stil (Wand: Poster-Stilwelt). Wohnen hat Bereiche nach Möbelart, dort nicht. */
export function stilBereich(welt: string): string | undefined {
  const s = meinStil();
  if (!s || welt !== 'wand') return undefined;
  return wohnstil(s.haupt)?.wand[0];
}
