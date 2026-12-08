/**
 * Räume für die Ansicht „Im Raum“ (Wisch-Galerie in der Motivansicht). ERSTER VORSCHLAG.
 * Fotos: public/raeume/*.webp (aus Projektordner wohnzimmer-varianten/, 1120 × 1400, alle gleich aufgebaut).
 * Das Motiv wird per Code in echter Größe eingesetzt (lange Kante = BILD_KANTE_CM).
 *  - wandBreiteCm: wie viel Wand die Fotobreite auf Höhe des Sofas zeigt (Sofa ≈ 220 cm ≈ 90 % der Breite)
 *  - mitteX / unterkanteY: Position des Motivs in % (Unterkante ca. 25 cm über der Sofalehne)
 */
export type Raum = { id: string; name: string; foto: string; wandBreiteCm: number; mitteX: number; unterkanteY: number };

const basis = { wandBreiteCm: 245, mitteX: 49.5, unterkanteY: 54 };
const r = (id: string, name: string): Raum => ({ id, name, foto: `/raeume/${id}.webp`, ...basis });

export const RAEUME: Raum[] = [
  r('01-berliner-wg', 'Berliner WG'),
  r('02-kreuzberg-midcentury', 'Kreuzberg Mid-Century'),
  r('03-skandinavisch', 'Skandinavisch'),
  r('04-japandi', 'Japandi'),
  r('05-vintage-salbei', 'Vintage in Salbei'),
  r('06-achtziger-jahre', 'Design der Achtziger'),
  r('07-industrial', 'Industrial'),
  r('08-pariser-altbau', 'Klassischer Altbau'),
  r('09-mineralisch-luxus', 'Architekten-Altbau'),
  r('10-galerie-luxus', 'Galerie-Luxus'),
];

export const BILD_KANTE_CM = 60;

/** Startraum pro Motiv (fest, damit geteilte Links gleich aussehen). */
export const startRaum = (motivId: string) => (parseInt(motivId.replace(/\D/g, ''), 10) || 0) % RAEUME.length;
