/**
 * Preise „ab X €“ für die Motivansicht (nie auf der Wand).
 * Quelle: data/angebote.json. Später täglich per scripts/feed-import.mjs aus den Partner-Feeds erzeugt
 * und beim Build eingelesen (statischer Export, also Preise = Stand des letzten Builds).
 * ACHTUNG: aktuell DEMO-PREISE (platzhalter: true).
 */
import daten from '@/data/angebote.json';

export type Angebot = { motivId: string; partnerId: string; abPreis: number; waehrung: 'EUR'; url: string | null };
type Datei = { stand: string; platzhalter: boolean; angebote: Angebot[] };
const d = daten as Datei;

export const PREIS_STAND = d.stand;
export const PREISE_PLATZHALTER = d.platzhalter;

/** Günstigstes Angebot für ein Motiv (bei mehreren Partnern). */
export function abPreis(motivId: string): Angebot | undefined {
  return d.angebote.filter((a) => a.motivId === motivId).sort((a, b) => a.abPreis - b.abPreis)[0];
}

export const formatPreis = (eur: number) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: eur % 1 ? 2 : 0 }).format(eur);

export const formatStand = (iso: string) => {
  const [y, m, t] = iso.split('-');
  return `${Number(t)}.${Number(m)}.${y}`;
};
