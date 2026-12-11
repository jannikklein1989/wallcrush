import Link from 'next/link';
import type { WeltSlug } from '@/lib/motor/typen';
import { MARKE, welt as holeWelt } from '@/lib/welten';
import { WAND_PFAD } from '@/lib/welten/pfade';
import Toast from './Toast';
import Wand from './Wand';
import WeltMenue from './WeltMenue';

/**
 * Seite einer Welt: dieselbe Wand, nur mit den Einstellungen der Welt (Akzentfarbe, Teile, Texte).
 * bereich = Einstieg über eine Anzeige (Wand öffnet auf diesem Bereich).
 */
export default function WeltSeite({ welt: slug, bereich }: { welt: WeltSlug; bereich?: string }) {
  const w = holeWelt(slug);
  const farben = {
    ['--aktion' as string]: w.akzent,
    ['--auf-aktion' as string]: w.aufAkzent,
    // Kartenbreite der Welt, falls sie von der Vorgabe abweicht (siehe .welt in globals.css)
    ...(w.einheit ? { ['--u-handy' as string]: `${w.einheit.handy}px`, ['--u-desktop' as string]: `${w.einheit.desktop}px` } : {}),
    ...(w.einheit?.kombiHandy ? { ['--u-kombi-handy' as string]: `${w.einheit.kombiHandy}px` } : {}),
  } as React.CSSProperties;
  const bereichName = bereich ? w.bereiche.find((b) => b.slug === bereich)?.name : undefined;

  if (w.status === 'bald') {
    // Platzhalter, bis eine Welt gebaut ist
    return (
      <div className="welt welt-platzhalter" data-welt={w.slug} style={farben}>
        <WeltMenue welt={w.slug} />
        <main className="bald-tafel">
          <p className="tafel-etikett">{w.claim}</p>
          <h1>{w.name}</h1>
          <p>{w.beschreibung}</p>
          <p className="meta">Dieser Bereich wird gerade eingerichtet. Die Wand dafür hängt als Nächstes.</p>
          <Link className="haendler" href={WAND_PFAD}>Solange an die Wand</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="welt" data-welt={w.slug} style={farben}>
      <h1 className="sr-only">{bereichName ? `${bereichName} · ` : ''}{w.name} · {MARKE} – {w.claim}</h1>
      <Wand welt={w.slug} bereich={bereich} />
      <Toast />
    </div>
  );
}
