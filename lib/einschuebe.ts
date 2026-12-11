/**
 * Einschübe in der Bilderwand (Welt „An der Wand“): Stellen ohne Poster, die die Wand auflockern.
 * ERSTER VORSCHLAG (10.12.2026). Frei editierbar: Texte ändern, Einträge löschen oder ergänzen.
 *
 * Arten:
 *  - 'text'      Ruhige Tafel mit Rahmen. Zeilen mit `ziel` sind Wegweiser: antippen = Wand gleitet zur Stilwelt.
 *  - 'riss'      Ein Riss im Putz, mit Saalschild wie im Museum.
 *  - 'rueckwand' Ein Loch, durch das man die Ziegel dahinter sieht.
 *  - 'abdruck'   Heller Abdruck mit Nagel: hier hing mal ein Poster.
 *
 * Position:
 *  - spalte: 0 bis 24 (25 Spalten, links = 0)
 *  - y: ungefähre Oberkante in Kartenbreiten (Wand ist 22,5 hoch). Die Wand schiebt den Einschub
 *    bis zu ~1,5 nach oben, damit er sauber an die Karten darüber anschließt.
 *  - breite: Spalten (1 oder 2), hoehe: in Kartenbreiten (1 = so hoch wie eine Karte breit ist)
 *  Stilwelt-Bereiche (Spalten / Höhe): Signaltypografie 0–10 / 0–11, Raster & Rhythmus 11–24 / 0–8,
 *  Schnitt & Korn 0–10 / 11–22,5, Aperitif & Absurdes 11–17 / 8–22,5, Pigment & Papier 18–24 / 8–22,5.
 *  Einschübe möglichst ganz in einem Bereich halten.
 *
 * Platzhalter in Texten:
 *  - {richtung}  wird automatisch zu „links“, „rechts unten“ usw., je nachdem, wo das Ziel liegt.
 *  - Der Pfeil vor einer Wegweiser-Zeile wird ebenfalls automatisch gesetzt.
 *  - Zeile ohne `text` zeigt einfach den Namen der Stilwelt.
 *
 * Tonalität: trocken, kurz, deutsch. Lieber ein Satz zu wenig.
 */

import type { Einschub as MotorEinschub, Zeile as MotorZeile } from './motor/typen';

export type StilSlug = 'signaltypografie' | 'schnitt-und-korn' | 'aperitif-und-absurdes' | 'raster-und-rhythmus' | 'pigment-und-papier';

// Wie im Motor (lib/motor/typen.ts), nur mit geprüften Stilwelt-Namen als Ziel
export type Zeile = MotorZeile & { ziel?: StilSlug };
export type Einschub = Omit<MotorEinschub, 'zeilen'> & { zeilen?: Zeile[] };

export const EINSCHUEBE: Einschub[] = [
  {
    // Gleich am Start sichtbar: Name des Bereichs als Überschrift, darunter die Wegweiser
    id: 'start',
    art: 'text',
    spalte: 10,
    y: 11,
    breite: 2,
    hoehe: 2,
    etikett: 'Find your wall crush',
    titel: 'An der Wand',
    zeilen: [{ ziel: 'signaltypografie' }, { ziel: 'raster-und-rhythmus' }, { ziel: 'schnitt-und-korn' }, { ziel: 'pigment-und-papier' }],
  },
  {
    id: 'signal-weg',
    art: 'text',
    spalte: 3,
    y: 6.4,
    breite: 2,
    hoehe: 1.35,
    titel: 'Zu laut hier?',
    zeilen: [{ text: 'Geh nach {richtung}, da wird’s körnig.', ziel: 'schnitt-und-korn' }],
  },
  {
    id: 'raster-weg',
    art: 'text',
    spalte: 21,
    y: 3.8,
    breite: 2,
    hoehe: 1.35,
    titel: 'Alles im Raster.',
    zeilen: [{ text: 'Geh nach {richtung}, da läuft die Farbe.', ziel: 'pigment-und-papier' }],
  },
  {
    id: 'schnitt-weg',
    art: 'text',
    spalte: 6,
    y: 17.4,
    breite: 2,
    hoehe: 1.35,
    titel: 'Durst?',
    zeilen: [{ text: 'Geh nach {richtung}. Da gibt’s Drinks und Unsinn.', ziel: 'aperitif-und-absurdes' }],
  },
  {
    id: 'riss',
    art: 'riss',
    spalte: 15,
    y: 13,
    breite: 2,
    hoehe: 1.1,
    titel: 'Ohne Titel (Riss)',
    zeilen: [{ text: 'Putz auf Wand. War schon so.' }],
  },
  {
    id: 'loch',
    art: 'rueckwand',
    spalte: 20,
    y: 16.8,
    breite: 2,
    hoehe: 1.6,
    titel: 'Blick dahinter',
    zeilen: [{ text: 'Nur Ziegel. Wir haben nachgesehen.' }],
  },
  {
    id: 'abdruck',
    art: 'abdruck',
    spalte: 1,
    y: 2.6,
    breite: 1,
    hoehe: 1.5,
    titel: 'Hier hing mal was',
    zeilen: [{ text: 'Jemand hatte einen Crush.' }],
  },
];
