/**
 * Einschübe in der Bilderwand (Welt „An der Wand“): Stellen, die die Wand auflockern.
 * ERSTER VORSCHLAG (11.12.2026): Raumfotos, in denen ein Poster der Wand hängt. Sie ersetzen die Texttafeln,
 * den Riss, das Loch und den Abdruck (Jannik, 11.12.: „gewollt, aber nicht gekonnt“, Textblöcke passen nicht).
 * Tipp auf ein Raumfoto öffnet das Poster, das dort hängt. Die Fotos sind die eigenen aus lib/raeume.ts.
 *
 * Frei editierbar: Einträge verschieben, löschen oder ergänzen.
 *  - spalte: 0 bis 23 (25 Spalten, links = 0; ein Raumfoto ist zwei Spalten breit)
 *  - y: ungefähre Oberkante in Kartenbreiten (Wand ist 22,5 hoch). Die Wand schiebt das Foto bis zu ~1,5 nach oben,
 *    damit es sauber an die Karte darüber anschließt.
 *  - raum: Pfad des Fotos wie in lib/raeume.ts (ohne /raeume/ und .webp)
 *  - stil + nr: welches Poster hängt (das nr-te Hochformat der Stilwelt, ab 0)
 *  Stilwelt-Bereiche (Spalten / Höhe): Signaltypografie 0–10 / 0–11, Raster & Rhythmus 11–24 / 0–8,
 *  Schnitt & Korn 0–10 / 11–22,5, Aperitif & Absurdes 11–17 / 8–22,5, Pigment & Papier 18–24 / 8–22,5.
 *
 * Die älteren Arten 'text', 'riss', 'rueckwand', 'abdruck' kann der Motor weiterhin (components/Einschub.tsx).
 */

export type StilSlug = 'signaltypografie' | 'schnitt-und-korn' | 'aperitif-und-absurdes' | 'raster-und-rhythmus' | 'pigment-und-papier';

export type FotoOrt = { id: string; spalte: number; y: number; raum: string; stil: StilSlug; nr: number };

export const FOTO_ORTE: FotoOrt[] = [
  // Gleich am Start sichtbar
  { id: 'start', spalte: 10, y: 10.6, raum: 'wohnzimmer/08-farbiger-altbau', stil: 'aperitif-und-absurdes', nr: 0 },
  { id: 'signal-oben', spalte: 1, y: 2.6, raum: 'wohnzimmer/01-wg-tapete', stil: 'signaltypografie', nr: 1 },
  { id: 'signal-mitte', spalte: 5, y: 6.4, raum: 'essbereich/07-industrie-loft', stil: 'signaltypografie', nr: 3 },
  { id: 'raster', spalte: 20, y: 3.8, raum: 'wohnzimmer/04-sixties', stil: 'raster-und-rhythmus', nr: 0 },
  { id: 'schnitt', spalte: 6, y: 17.4, raum: 'schlafzimmer/06-industrie-loft', stil: 'schnitt-und-korn', nr: 2 },
  { id: 'aperitif', spalte: 14, y: 14.6, raum: 'essbereich/03-mid-century', stil: 'aperitif-und-absurdes', nr: 3 },
  { id: 'pigment', spalte: 20, y: 16.8, raum: '04-japandi', stil: 'pigment-und-papier', nr: 1 },
];
