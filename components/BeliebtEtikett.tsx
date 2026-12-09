/**
 * Etikett „Gerade beliebt in …“ (erster Vorschlag): kleines Papier-Etikett an einem Nagel,
 * das ab und zu nachwackelt, als wäre es gerade aufgehängt worden. Demo-Daten sind markiert.
 */
import { BELIEBT_DEMO } from '@/lib/beliebt';

export default function BeliebtEtikett({ stadt, klein = false }: { stadt: string; klein?: boolean }) {
  // Versatz aus dem Städtenamen, damit nicht alle Etiketten im Takt wackeln
  const versatz = (stadt.charCodeAt(0) * 7 + stadt.length * 13) % 50 / 10;
  return (
    <span className={`beliebt${klein ? ' klein' : ''}`} style={{ ['--bd' as string]: `${versatz}s` }} aria-label={`Gerade beliebt in ${stadt}${BELIEBT_DEMO ? ' (Demo)' : ''}`}>
      <span className="beliebt-nagel" aria-hidden="true" />
      <span className="beliebt-zettel" aria-hidden="true">
        <span>Gerade beliebt</span>
        <strong>in {stadt}</strong>
        {BELIEBT_DEMO && <em>Demo</em>}
      </span>
    </span>
  );
}
