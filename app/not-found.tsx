import Textseite from '@/components/Textseite';
import Link from 'next/link';

export default function NichtGefunden() {
  return (
    <Textseite titel="Diese Wand ist leer">
      <p>Die Seite gibt es nicht. <Link href="/">Zurück zur Bilderwand</Link></p>
    </Textseite>
  );
}
