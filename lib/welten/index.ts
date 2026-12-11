/**
 * Alle Welten von Livingcrush. Eine neue Welt (z. B. „Unter freiem Himmel“) = eine neue Datei hier
 * plus ein Eintrag in WELTEN. Reihenfolge = Reihenfolge im Menü hinter dem Logo.
 */
import type { Welt, WeltSlug } from '@/lib/motor/typen';
import { WAND } from './wand';
import { WOHNEN } from './wohnen';

export { CLAIM, MARKE } from './marke';

export const WELTEN: Welt[] = [WAND, WOHNEN];
/** Welt, die livingcrush.de ohne Pfad zeigt. */
export const START_WELT: WeltSlug = 'wand';

export const weltPerSlug = (slug: string): Welt | undefined => WELTEN.find((w) => w.slug === slug);
export const welt = (slug: WeltSlug): Welt => WELTEN.find((w) => w.slug === slug)!;

/** Später geplant, noch ohne eigene Adresse. Steht blass im Menü. */
export const SPAETER: { kurz: string; name: string; icon: 'draussen' | 'feuer' }[] = [
  { kurz: 'Draußen', name: 'Unter freiem Himmel', icon: 'draussen' },
];
