import WeltSeite from '@/components/WeltSeite';
import { START_WELT } from '@/lib/welten';

// livingcrush.de ohne Pfad zeigt direkt „An der Wand“.
export default function Start() {
  return <WeltSeite welt={START_WELT} />;
}
