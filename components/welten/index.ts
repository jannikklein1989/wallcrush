import type { WeltSlug } from '@/lib/motor/typen';
import type { Erweiterung } from './typen';
import { WAND_ERWEITERUNG } from './wand';
import { WOHNEN_ERWEITERUNG } from './wohnen';

/** Was jede Welt über den Motor hinaus mitbringt. */
export const ERWEITERUNG: Partial<Record<WeltSlug, Erweiterung>> = {
  wand: WAND_ERWEITERUNG,
  wohnen: WOHNEN_ERWEITERUNG,
};
