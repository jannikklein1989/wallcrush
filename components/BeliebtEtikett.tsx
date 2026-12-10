/**
 * Sticker „Gerade beliebt in …“ (erster Vorschlag, Runde 2 vom 10.12.): schräg über dem Bild,
 * pink mit weißem Stanzrand, ploppt beim Erscheinen kurz auf. Demo-Daten sind markiert.
 */
import { BELIEBT_DEMO } from '@/lib/beliebt';

export default function BeliebtEtikett({ stadt, klein = false }: { stadt: string; klein?: boolean }) {
  // Leicht unterschiedliche Schräglage je Stadt, damit nicht alle Sticker gleich aussehen
  const neigung = -6 - ((stadt.charCodeAt(0) * 7 + stadt.length * 13) % 5);
  return (
    <span
      className={`sticker${klein ? ' klein' : ''}`}
      style={{ ['--neigung' as string]: `${neigung}deg` }}
      aria-label={`Gerade beliebt in ${stadt}${BELIEBT_DEMO ? ' (Demo)' : ''}`}
    >
      <span className="sticker-inhalt" aria-hidden="true">
        <span className="sticker-oben">Gerade beliebt</span>
        <strong>in {stadt}</strong>
        {BELIEBT_DEMO && <em>Demo</em>}
      </span>
    </span>
  );
}
