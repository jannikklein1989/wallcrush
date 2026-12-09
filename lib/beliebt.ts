/**
 * Etikett „Gerade beliebt in …“ (ERSTER VORSCHLAG).
 * DEMO: Die Liste ist von Hand gesetzt und wird im Etikett als Demo markiert.
 * Später: täglich aus echten Klickzahlen pro Stadt erzeugen (z. B. Händler-Klicks der letzten 7 Tage,
 * Stadt grob aus der Analytics-Region, keine personenbezogenen Daten) und hier hineinschreiben.
 * Live nur mit echten Daten anzeigen: BELIEBT_DEMO = false setzen, sobald der Import läuft.
 */
export const BELIEBT_DEMO = true;
export const STAEDTE = ['Berlin', 'Wien', 'Zürich'] as const;

export const BELIEBT: { motivId: string; stadt: (typeof STAEDTE)[number] }[] = [
  { motivId: 'poster-18', stadt: 'Berlin' }, // Oktopus am Tresen
  { motivId: 'poster-26', stadt: 'Wien' }, // Rotationsfeld
  { motivId: 'poster-21', stadt: 'Zürich' }, // Der grüne Bote
  { motivId: 'poster-29', stadt: 'Berlin' }, // Fenster im Takt
  { motivId: 'poster-24', stadt: 'Wien' }, // Kirschmond
  { motivId: 'poster-33', stadt: 'Zürich' }, // Bordeauxfalten
];

export const beliebtIn = (motivId: string) => BELIEBT.find((b) => b.motivId === motivId)?.stadt;
