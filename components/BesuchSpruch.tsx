'use client';
import { useEffect, useState } from 'react';
import { zufallsSpruch } from '@/lib/sprueche';
import type { Motiv } from '@/lib/typen';

/** „Wenn dein Besuch das bei dir sieht …“ – zufälliger Spruch, erster Vorschlag. */
export default function BesuchSpruch({ motiv }: { motiv: Motiv }) {
  const [spruch, setSpruch] = useState<string | null>(null);
  // Erst im Browser würfeln, sonst passt der statische Export nicht zur Hydrierung
  useEffect(() => { setSpruch(zufallsSpruch(motiv.stil)); }, [motiv.id, motiv.stil]);
  if (!spruch) return <div className="besuch" aria-hidden="true" style={{ visibility: 'hidden' }}><p className="besuch-text">&nbsp;</p></div>;
  return (
    <figure className="besuch">
      <figcaption className="etikett">Wenn dein Besuch das bei dir sieht:</figcaption>
      <blockquote className="besuch-text" aria-live="polite">„{spruch}“</blockquote>
      <button className="besuch-neu" onClick={() => setSpruch((s) => zufallsSpruch(motiv.stil, s ?? undefined))}>
        Noch einer
      </button>
    </figure>
  );
}
