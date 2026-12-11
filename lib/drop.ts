/**
 * „Drop der Woche“ (ERSTER VORSCHLAG): ein kuratiertes Wandset, von Hand gepflegt.
 * Jede Woche hier Titel, Text und 3–5 Motiv-IDs austauschen. Die Reihenfolge zählt:
 * das erste Motiv ist das Hauptbild. anordnung: mittellinie | oberkante | zwei-reihen | salon
 */
export const DROP = {
  kw: 50,
  zeitraum: '7.–13. Dezember 2026',
  name: 'Aperitif um vier',
  text: 'Ein Oktopus am Tresen, ein Kirschmond und kein einziger Termin mehr. Für Wohnzimmer, die eigentlich eine Bar sein wollen.',
  motive: ['poster-18', 'poster-24', 'poster-20', 'poster-22'],
  anordnung: 'salon',
};

import { WANDSET_PFAD } from './welten/pfade';

const nr = (id: string) => String(parseInt(id.replace(/\D/g, ''), 10));
/** Link auf die Wandset-Seite (nutzt die vorhandene Übergabe ?m=…&a=…). */
export const dropLink = () => `${WANDSET_PFAD}?m=${DROP.motive.map(nr).join('.')}&a=${DROP.anordnung}&von=drop`;
export const setLink = (ids: string[], anordnung: string, von: string) => `${WANDSET_PFAD}?m=${ids.map(nr).join('.')}&a=${anordnung}&von=${von}`;
