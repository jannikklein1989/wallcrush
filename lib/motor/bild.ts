import type { CSSProperties } from 'react';
import type { Teil } from './typen';

/**
 * Stil für ein Bild, das ein Teil in seinem Kartenformat zeigt (Wand, Merkliste, „Ähnliche“).
 * Teile mit `fokus` zeigen nur einen Ausschnitt ihres Fotos: Das Bild füllt das Format und wird senkrecht ausgerichtet.
 */
export function ausschnitt(t: Teil, mitFormat = false): CSSProperties | undefined {
  const zuschnitt: CSSProperties = t.fokus == null ? {} : { objectFit: 'cover', objectPosition: `50% ${t.fokus}%` };
  if (!mitFormat) return t.fokus == null ? undefined : zuschnitt;
  return { aspectRatio: `${t.w} / ${t.h}`, ...zuschnitt };
}
