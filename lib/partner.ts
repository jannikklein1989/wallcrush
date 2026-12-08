/**
 * Partner-Konfiguration für Trust-Icons unter „Zum Händler“.
 * Angezeigt wird nur, was für den Partner hinterlegt ist.
 * ACHTUNG: Alle Werte unten sind DEMO-PLATZHALTER, bis echte Partnerdaten vorliegen.
 */
import type { Motiv } from './typen';

export type TrustArt = 'versand' | 'lieferzeit' | 'druck' | 'rahmen' | 'retoure';
export type Partner = {
  id: string;
  name: string;
  platzhalter: boolean; // true = Demo-Werte, in der UI markiert
  trust: Partial<Record<TrustArt, string>>;
};

export const PARTNER: Partner[] = [
  {
    id: 'demo-shop-a',
    name: 'Demo-Shop A',
    platzhalter: true,
    trust: {
      versand: 'Versand aus Deutschland',
      lieferzeit: '1–3 Werktage',
      druck: 'Giclée-Druck, 200 g Papier',
      rahmen: 'Rahmen wählbar',
    },
  },
  {
    id: 'demo-shop-b',
    name: 'Demo-Shop B',
    platzhalter: true,
    trust: {
      lieferzeit: '3–5 Werktage',
      druck: 'Museumsqualität',
      retoure: '30 Tage Rückgabe',
    },
  },
];

/** Demo-Zuordnung Motiv → Partner. Später aus dem Partner-Feed. */
export function partnerFuer(m: Motiv): Partner {
  const n = parseInt(m.id.replace(/\D/g, ''), 10) || 0;
  return PARTNER[n % 3 === 0 ? 1 : 0];
}
