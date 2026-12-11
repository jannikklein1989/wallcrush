import type { WeltSlug } from '@/lib/motor/typen';
import type { Erweiterung } from './typen';
import { WAND_ERWEITERUNG } from './wand';

/** Was jede Welt über den Motor hinaus mitbringt. Wohnen folgt in Schritt 2. */
export const ERWEITERUNG: Partial<Record<WeltSlug, Erweiterung>> = {
  wand: WAND_ERWEITERUNG,
};
