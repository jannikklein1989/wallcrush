/**
 * Räume für die Ansicht „Im Raum“ (Wisch-Galerie in der Motivansicht). ERSTER VORSCHLAG.
 * Jedes Motiv wird per Code in denselben Raum gesetzt, in echter Größe (lange Kante = BILD_KANTE_CM).
 * Später: echte Raumfotos (Projektordner raeume/raum-01.jpg …) nach public/raeume/ kopieren und hier eintragen.
 *  - wandBreiteCm: wie viel Wand die Bildbreite zeigt (für die echte Größe)
 *  - mitteX / unterkanteY: wo das Bild sitzt, in % der Bildbreite bzw. -höhe (Unterkante des Motivs)
 */
export type Raum = {
  id: string;
  name: string;
  foto?: string; // fehlt = gezeichneter Platzhalter
  wandBreiteCm: number;
  mitteX: number;
  unterkanteY: number;
};

export const RAEUME: Raum[] = [
  { id: 'platzhalter', name: 'Wohnzimmer (Platzhalter)', wandBreiteCm: 220, mitteX: 50, unterkanteY: 52 },
];

export const BILD_KANTE_CM = 60;
