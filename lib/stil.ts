/**
 * „Find your style“ (16.12.2026, zweite Fassung): eigene KI-Raumfotos (public/stil/NN.jpg, von Jannik in ChatGPT erzeugt)
 * zum Swipen (rechts = gefällt, links = nicht). 10 Wohnstile; jedes Foto zeigt einen Stil pur oder eine Mischung aus zwei.
 * Reihenfolge passt sich an: Bild 1–10 zeigen jeden Stil einmal (Orientierung), danach kommen bevorzugt Räume,
 * die deine Favoriten schärfen oder gegeneinander testen (Eingrenzen, ab 20 Feinschliff mit Mischungen).
 * 10 Bilder = erstes Ergebnis, 20 = gut, 30+ = sehr genau. Prompts: Projektordner livingcrush/stil-swipe/.
 * Bilder 21–30 fehlen noch (nicht generiert), die Liste nimmt sie auf, sobald sie in public/stil liegen.
 */

export type StilId = 'japandi' | 'skandi' | 'mid-century' | 'industrial' | 'altbau' | 'mediterran' | 'boho' | 'luxus' | 'retro' | 'deco';

export type Wohnstil = {
  id: StilId;
  name: string; // Etikett
  hauch: string; // „mit einem Hauch …“
  text: string; // 1–2 Sätze, Ton: trocken, freundlich
  merkmale: string[]; // drei Stichworte
  regeln: string[]; // so kombinierst du richtig (gegen „gewollt, aber nicht gekonnt“)
  farben: [string, string, string]; // Palette für die Ergebnis-Karte
  wand: string[]; // passende Poster-Stilwelten (beste zuerst)
  wohnen: string[]; // passende Möbel-Stilgruppen (lib/welten/wohnen.ts, WOHN_STIL), beste zuerst
};

export const WOHNSTILE: Wohnstil[] = [
  {
    id: 'japandi', name: 'Japandi', hauch: 'Japandi',
    text: 'Niedrige Möbel, Leinen, Papierlicht und viel Ruhe dazwischen. Bei dir hat jedes Teil Platz zum Atmen.',
    merkmale: ['Helles Holz, niedrig', 'Leinen & Keramik', 'Viel freie Fläche'],
    regeln: ['Max. 3 Farben: Sand, Hafer, ein dunkles Holz', 'Lieber ein großes Teil als fünf kleine', 'Licht weich und tief: Papierleuchte statt Spot'],
    farben: ['#e6dccb', '#a98763', '#3d3a34'], wand: ['pigment-und-papier', 'schnitt-und-korn'], wohnen: ['natur', 'soft'],
  },
  {
    id: 'skandi', name: 'Skandinavisch', hauch: 'Skandi',
    text: 'Weiße Wände, Birke, graue Wolle und ein paar Pflanzen. Hell, praktisch, gemütlich ohne Schnickschnack.',
    merkmale: ['Birke & Esche', 'Weiß & Hellgrau', 'Schlichte Formen'],
    regeln: ['Weiße Wand, warmes Holz: nie nur kalt-weiß', 'Textilien bringen die Wärme (Wolle, Strick)', 'Ein Schwarz-Akzent pro Raum hält es klar'],
    farben: ['#f1efea', '#d8c3a2', '#8c9194'], wand: ['raster-und-rhythmus', 'pigment-und-papier'], wohnen: ['klar', 'natur'],
  },
  {
    id: 'mid-century', name: 'Mid-Century', hauch: 'Mid-Century',
    text: 'Teak, Cognac-Leder und ein Senfgelb, das gute Laune macht. Du magst Möbel mit Beinen und Geschichte.',
    merkmale: ['Teak & Nussbaum', 'Cognac-Leder', 'Senf & Petrol'],
    regeln: ['Möbel auf Beinen: der Boden bleibt sichtbar', 'Holz in einem Ton halten (Teak oder Nussbaum)', 'Senf und Petrol als Paar, nicht beide überall'],
    farben: ['#b5652c', '#d9a62e', '#1f5a5e'], wand: ['aperitif-und-absurdes', 'raster-und-rhythmus'], wohnen: ['natur', 'farbe'],
  },
  {
    id: 'industrial', name: 'Industrial Loft', hauch: 'Loft-Kante',
    text: 'Beton, schwarzer Stahl und Leder, das mit der Zeit schöner wird. Klar, ehrlich, ein bisschen roh.',
    merkmale: ['Schwarzer Stahl', 'Beton & Backstein', 'Dunkles Leder'],
    regeln: ['Roh braucht Weiches: Wollteppich, Leinen, Pflanzen', 'Schwarz-Metall in allen Leuchten wiederholen', 'Altholz statt neuem Holz'],
    farben: ['#2b2a28', '#8c8a85', '#7a4a2e'], wand: ['schnitt-und-korn', 'signaltypografie'], wohnen: ['dunkel', 'klar'],
  },
  {
    id: 'altbau', name: 'Altbau-Klassik', hauch: 'Altbau-Charme',
    text: 'Stuck, Samt und ein Perserteppich, der schon zwei Umzüge mitgemacht hat. Du mischst Erbstück mit Neuem.',
    merkmale: ['Stuck & Fischgrät', 'Samt & dunkles Holz', 'Alte Teppiche'],
    regeln: ['Ein altes Teil pro Raum als Star', 'Samt in einer satten Farbe, der Rest ruhig', 'Goldrahmen in Gruppen hängen, nicht einzeln'],
    farben: ['#6b1f2e', '#1f4d57', '#c9b48a'], wand: ['pigment-und-papier', 'schnitt-und-korn'], wohnen: ['dunkel', 'soft'],
  },
  {
    id: 'mediterran', name: 'Mediterran', hauch: 'Süden',
    text: 'Kalkputz, Terrakotta und Holz mit Gebrauchsspuren. Bei dir riecht es nach Urlaub, auch im November.',
    merkmale: ['Terrakotta & Kalkputz', 'Geflecht & Leinen', 'Rustikales Holz'],
    regeln: ['Warme Erdtöne, dazu Weiß als Ruhe', 'Handgemachtes statt Hochglanz', 'Olive oder Zitrone als lebendes Grün'],
    farben: ['#c46a43', '#e4cfa8', '#6d7a4f'], wand: ['pigment-und-papier', 'aperitif-und-absurdes'], wohnen: ['natur', 'farbe'],
  },
  {
    id: 'boho', name: 'Boho & Natur', hauch: 'Boho',
    text: 'Rattan, Kelims und so viele Pflanzen, wie das Fenster hergibt. Gemütlich, gesammelt, ein bisschen wild.',
    merkmale: ['Rattan & Geflecht', 'Kelim & Makramee', 'Viele Pflanzen'],
    regeln: ['Muster mischen, aber in einer Farbfamilie (Ocker, Terrakotta)', 'Mehr Ebenen: Teppich auf Teppich, Kissen auf Kissen', 'Eine ruhige Wand lassen, sonst wird es Chaos'],
    farben: ['#b8673a', '#d9a75a', '#5d6b3f'], wand: ['pigment-und-papier', 'aperitif-und-absurdes'], wohnen: ['natur', 'farbe'],
  },
  {
    id: 'luxus', name: 'Ruhiger Luxus', hauch: 'Ruhigem Luxus',
    text: 'Bouclé, Travertin, runde Formen. Alles fühlt sich teuer an, ohne laut zu sein.',
    merkmale: ['Bouclé & Seide', 'Travertin & Marmor', 'Runde Formen'],
    regeln: ['Ton in Ton: Creme, Taupe, Sand', 'Wenige Teile, dafür schwere Materialien', 'Messing gebürstet, nie glänzend-gelb'],
    farben: ['#efe9df', '#cbb9a0', '#8a7d6c'], wand: ['raster-und-rhythmus', 'pigment-und-papier'], wohnen: ['soft', 'klar'],
  },
  {
    id: 'retro', name: 'Bunt & Retro', hauch: 'Farbe',
    text: 'Karos, Streifen, Lack und Cord. Bei dir darf es knallen, solange es Spaß macht.',
    merkmale: ['Muster-Mix', 'Lack & Cord', '70er & 80er'],
    regeln: ['3 Hauptfarben festlegen und überall wiederholen', 'Ein Muster groß, die anderen klein', 'Kurvige Formen machen Knallfarben weich'],
    farben: ['#2f47c7', '#e0662e', '#e8b3c2'], wand: ['aperitif-und-absurdes', 'signaltypografie', 'raster-und-rhythmus'], wohnen: ['farbe'],
  },
  {
    id: 'deco', name: 'Art Deco & Glam', hauch: 'Glamour',
    text: 'Samt in Smaragd, Messing, Bögen und Rillen. Dein Zuhause darf ein bisschen Bühne sein.',
    merkmale: ['Samt in Edelsteinfarben', 'Messing & Marmor', 'Bögen & Rillen'],
    regeln: ['Eine Edelsteinfarbe führt, Schwarz und Creme begleiten', 'Messing an 3 Stellen wiederholen', 'Geometrie am Boden oder an der Wand, nicht überall'],
    farben: ['#0f5c4a', '#b8913f', '#1b1b22'], wand: ['raster-und-rhythmus', 'signaltypografie'], wohnen: ['dunkel', 'soft'],
  },
];
export const wohnstil = (id: string) => WOHNSTILE.find((s) => s.id === id);

export type StilFoto = { id: string; bild: string; raum: string; titel: string; stile: Partial<Record<StilId, number>> };
const f = (id: string, raum: string, titel: string, stile: StilFoto['stile']): StilFoto => ({ id, bild: `/stil/${id}.jpg`, raum, titel, stile });

/** 01–10: jeder Stil einmal pur. 11–20: jeder Stil ein zweites Mal pur. Ab 31: Mischungen aus zwei Stilen. */
export const STIL_FOTOS: StilFoto[] = [
  f('01', 'Wohnzimmer', 'Japandi-Wohnzimmer', { japandi: 1 }),
  f('02', 'Schlafzimmer', 'Skandi-Schlafzimmer', { skandi: 1 }),
  f('03', 'Wohnzimmer', 'Mid-Century-Wohnzimmer', { 'mid-century': 1 }),
  f('04', 'Essbereich', 'Industrial-Essbereich', { industrial: 1 }),
  f('05', 'Wohnzimmer', 'Altbau-Wohnzimmer', { altbau: 1 }),
  f('06', 'Essbereich', 'Mediterraner Essbereich', { mediterran: 1 }),
  f('07', 'Schlafzimmer', 'Boho-Schlafzimmer', { boho: 1 }),
  f('08', 'Wohnzimmer', 'Ruhiger-Luxus-Wohnzimmer', { luxus: 1 }),
  f('09', 'Wohnzimmer', 'Retro-Wohnzimmer', { retro: 1 }),
  f('10', 'Essbereich', 'Art-Deco-Essbereich', { deco: 1 }),
  f('11', 'Schlafzimmer', 'Japandi-Schlafzimmer', { japandi: 1 }),
  f('12', 'Essbereich', 'Skandi-Essbereich', { skandi: 1 }),
  f('13', 'Schlafzimmer', 'Mid-Century-Schlafzimmer', { 'mid-century': 1 }),
  f('14', 'Wohnzimmer', 'Industrial-Wohnzimmer', { industrial: 1 }),
  f('15', 'Schlafzimmer', 'Altbau-Schlafzimmer', { altbau: 1 }),
  f('16', 'Wohnzimmer', 'Mediterranes Wohnzimmer', { mediterran: 1 }),
  f('17', 'Wohnzimmer', 'Boho-Wohnzimmer', { boho: 1 }),
  f('18', 'Schlafzimmer', 'Ruhiger-Luxus-Schlafzimmer', { luxus: 1 }),
  f('19', 'Essbereich', 'Retro-Essbereich', { retro: 1 }),
  f('20', 'Wohnzimmer', 'Art-Deco-Wohnzimmer', { deco: 1 }),
  f('31', 'Essbereich', 'Mid-Century im Loft', { 'mid-century': 0.6, industrial: 0.6 }),
  f('32', 'Schlafzimmer', 'Skandi mit Boho-Wärme', { skandi: 0.6, boho: 0.6 }),
  f('33', 'Wohnzimmer', 'Süden trifft Japandi', { mediterran: 0.6, japandi: 0.6 }),
  f('34', 'Wohnzimmer', 'Leiser Glamour', { deco: 0.6, luxus: 0.6 }),
  f('35', 'Schlafzimmer', 'Bunte Boho-Höhle', { retro: 0.6, boho: 0.6 }),
  f('36', 'Essbereich', 'Altbau mit Teak', { altbau: 0.6, 'mid-century': 0.6 }),
  f('37', 'Schlafzimmer', 'Helles Loft', { industrial: 0.6, skandi: 0.6 }),
  f('38', 'Wohnzimmer', 'Luxus im Süden', { luxus: 0.6, mediterran: 0.6 }),
  f('39', 'Schlafzimmer', 'Glam in Farbe', { deco: 0.6, retro: 0.6 }),
  f('40', 'Wohnzimmer', 'Nordisch-japanisch', { japandi: 0.6, skandi: 0.6 }),
  f('41', 'Wohnzimmer', 'Boho mit Teak', { boho: 0.6, 'mid-century': 0.6 }),
  f('42', 'Wohnzimmer', 'Altbau mit Stahl', { altbau: 0.6, industrial: 0.6 }),
  f('43', 'Essbereich', 'Edle Landhausküche', { mediterran: 0.6, luxus: 0.6 }),
  f('44', 'Wohnzimmer', 'Mid-Century mit Glanz', { deco: 0.6, 'mid-century': 0.6 }),
  f('45', 'Essbereich', 'Skandi edel', { skandi: 0.6, luxus: 0.6 }),
  f('46', 'Schlafzimmer', 'Bunter Süden', { retro: 0.6, mediterran: 0.6 }),
  f('47', 'Essbereich', 'Japandi mit Pflanzen', { japandi: 0.6, boho: 0.6 }),
  f('48', 'Schlafzimmer', 'Dunkler Glamour', { industrial: 0.6, deco: 0.6 }),
];
export const MIN_FUER_ERGEBNIS = 10;
export const GUT_AB = 20;
export const OPTIMAL_AB = 30;

export type Antwort = { id: string; mag: boolean };
export type StilErgebnis = { haupt: StilId; zweit?: StilId; werte: Record<StilId, number>; gemocht: string[]; anzahl?: number };

/** Gefällt = +Gewicht, gefällt nicht = −0,5 × Gewicht. Zweitstil nur, wenn er nah dran ist (≥ 55 % vom Hauptstil). */
export function werte(antworten: Antwort[]): StilErgebnis {
  const w = Object.fromEntries(WOHNSTILE.map((s) => [s.id, 0])) as Record<StilId, number>;
  for (const a of antworten) {
    const foto = STIL_FOTOS.find((x) => x.id === a.id);
    if (!foto) continue;
    for (const [s, g] of Object.entries(foto.stile) as [StilId, number][]) w[s] += a.mag ? g : -0.5 * g;
  }
  const sortiert = (Object.entries(w) as [StilId, number][]).sort((a, b) => b[1] - a[1]);
  const [haupt, hw] = sortiert[0];
  const zweit = sortiert[1] && sortiert[1][1] > 0 && sortiert[1][1] >= hw * 0.55 ? sortiert[1][0] : undefined;
  return { haupt, zweit, werte: w, gemocht: antworten.filter((a) => a.mag).map((a) => a.id), anzahl: antworten.length };
}

/**
 * Nächstes Bild. 1–10 fest (jeder Stil einmal). Danach das Bild, das am meisten verrät:
 * Stile, die vorn liegen oder noch unsicher sind (wenig gesehen), zählen mehr. Bis 20 lieber reine Stile, danach Mischungen.
 */
export function naechstes(antworten: Antwort[]): StilFoto | undefined {
  const gesehen = new Set(antworten.map((a) => a.id));
  const rest = STIL_FOTOS.filter((x) => !gesehen.has(x.id));
  if (!rest.length) return undefined;
  if (antworten.length < 10) return rest[0];
  const { werte: w } = werte(antworten);
  const vals = Object.values(w);
  const min = Math.min(...vals), max = Math.max(...vals);
  const rel = (s: StilId) => (max > min ? (w[s] - min) / (max - min) : 0.5);
  const oft = Object.fromEntries(WOHNSTILE.map((s) => [s.id, 0])) as Record<StilId, number>;
  for (const a of antworten) for (const s of Object.keys(STIL_FOTOS.find((x) => x.id === a.id)?.stile ?? {}) as StilId[]) oft[s]++;
  const phase2 = antworten.length < GUT_AB;
  let best = rest[0], bestP = -Infinity;
  for (const foto of rest) {
    const stile = Object.keys(foto.stile) as StilId[];
    const pur = stile.length === 1;
    let p = stile.reduce((sum, s) => sum + rel(s) + 0.35 / (1 + oft[s]), 0) / stile.length;
    if (!pur) p += 0.25 * Math.min(...stile.map(rel)); // Mischung zweier Favoriten testet, ob sie zusammen funktionieren
    if (phase2 ? pur : !pur) p += 0.4;
    if (p > bestP) { bestP = p; best = foto; }
  }
  return best;
}

/** Wie genau ist das Ergebnis? Für Fortschritt und Ergebnis-Karte. */
export function genauigkeit(n: number): { stufe: string; prozent: number } {
  if (n < MIN_FUER_ERGEBNIS) return { stufe: 'noch zu wenig', prozent: Math.round((n / MIN_FUER_ERGEBNIS) * 40) };
  if (n < GUT_AB) return { stufe: 'erste Richtung', prozent: 40 + Math.round(((n - 10) / 10) * 30) };
  if (n < OPTIMAL_AB) return { stufe: 'gut', prozent: 70 + Math.round(((n - 20) / 10) * 20) };
  return { stufe: 'sehr genau', prozent: Math.min(100, 90 + (n - 30)) };
}

/** Ergebnis im Browser merken (kein Login). Die Welten öffnen dann in deinem Stil. v2 seit den 10 Stilen. */
export const STIL_SPEICHER = 'lc-stil-v2';
export type GemerkterStil = { haupt: StilId; zweit?: StilId; gemocht: string[]; anzahl?: number; am: string };

export function merkeStil(e: StilErgebnis) {
  try {
    localStorage.setItem(STIL_SPEICHER, JSON.stringify({ haupt: e.haupt, zweit: e.zweit, gemocht: e.gemocht, anzahl: e.anzahl, am: new Date().toISOString() } satisfies GemerkterStil));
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
