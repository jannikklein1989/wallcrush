import type { ComponentType, ForwardRefExoticComponent, RefAttributes } from 'react';
import type { Teil } from '@/lib/motor/typen';

/** Einzelansicht eines Teils. Der Ref zeigt auf das große Bild (Ziel des Flugs von der Karte). */
export type DetailProps = {
  teil: Teil;
  /** Im Overlay: schließt zur Wand. Ohne: eigene Seite mit Link zur Wand. */
  onZurueck?: () => void;
  /** Im Overlay: tauscht das Teil in der offenen Ansicht. */
  onWechsel?: (t: Teil) => void;
  /** Im Overlay: macht das Teil zum Anker, die Wand sortiert sich danach. */
  onAnker?: (t: Teil) => void;
  bildVersteckt?: boolean;
  blass?: boolean;
};

/** Leiste unten auf der Wand (und alles, was die Welt sonst über die Wand legt). */
export type LeisteProps = {
  /** Teil, das gerade in der Bildschirmmitte hängt. */
  mitteTeil: () => Teil;
  gemerkt: Teil[];
  zufall: () => void;
  /** false, solange ein Blatt (z. B. Merkliste) offen ist: dann keine Hinweise einblenden. */
  ruhig: boolean;
};

/** Was eine Welt über den Motor hinaus mitbringt. */
export type Erweiterung = {
  Detail: ForwardRefExoticComponent<DetailProps & RefAttributes<HTMLImageElement>>;
  Leiste?: ComponentType<LeisteProps>;
  /** Zusatz unten in der Merkliste (z. B. „Als Wandset ansehen“). */
  MerkFuss?: ComponentType<{ gemerkt: Teil[] }>;
};
