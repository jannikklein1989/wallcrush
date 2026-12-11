/**
 * Welt „Im Wohnzimmer“: Möbel inklusive Teppiche („Unter den Füßen“ startet als Unterbereich).
 * PLATZHALTER für Schritt 1: Die Welt ist angelegt (Name, Adresse, Akzentfarbe), Teile und Wandplan
 * kommen in Schritt 2. Die Akzentfarbe ist ein erster Vorschlag.
 */
import type { Welt } from '@/lib/motor/typen';
import { WOHNEN_PFAD } from './pfade';

export const WOHNEN: Welt = {
  slug: 'wohnen',
  pfad: WOHNEN_PFAD,
  status: 'bald',
  kurz: 'Wohnen',
  name: 'Im Wohnzimmer',
  claim: 'Find your sofa crush',
  beschreibung: 'Sofas, Sessel, Tische, Leuchten und Teppiche, die zusammenpassen.',
  akzent: '#2447d8', // Kobaltblau, 6,9:1 mit Weiß (erster Vorschlag)
  aufAkzent: '#ffffff',
  bereiche: [],
  bereichWort: 'Kategorie',
  teilWort: 'Teil',
  plan: { spalten: 25, hoehe: 22.5, regionen: [], start: { spalte: 12, y: 10 }, seed: 20261211, randMischung: 0.3 },
  einschuebe: [],
  teile: [],
  teilPfad: (t) => `${WOHNEN_PFAD}?teil=${t.slug}`,
  stilNaehe: (a, b) => (a === b ? 1 : 0.5),
  funktionen: { anker: 'tipp', heranwandern: false, ar: false, wandset: false, quiz: false, drop: false, zufall: true, beliebt: false },
  texte: {
    hinweis: 'Wand ziehen · Teil antippen',
    wandLabel: 'Möbelwand. Mit Pfeiltasten verschieben, mit Tab durch die Teile.',
    ankerChip: 'Passend zu',
  },
};
