import type { Metadata } from 'next';
import Textseite from '@/components/Textseite';

export const metadata: Metadata = { title: 'Impressum' };

// PLATZHALTER: Gelb markierte Angaben vor dem Livegang ersetzen und rechtlich prüfen lassen.
export default function Impressum() {
  return (
    <Textseite titel="Impressum">
      <p><strong>Prototyp.</strong> Diese Seite ist ein Platzhalter. Die gelb markierten Angaben werden vor dem Livegang ersetzt.</p>
      <h2>Angaben gemäß § 5 DDG</h2>
      <p>
        <span className="platzhalter">Vorname Nachname</span><br />
        <span className="platzhalter">Straße Hausnummer</span><br />
        <span className="platzhalter">PLZ Ort</span><br />
        Deutschland
      </p>
      <h2>Kontakt</h2>
      <p>E-Mail: <span className="platzhalter">hallo@livingcrush.de</span></p>
      <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
      <p><span className="platzhalter">Vorname Nachname, Anschrift wie oben</span></p>
      <h2>Hinweis zu Werbelinks</h2>
      <p>
        Livingcrush zeigt Produkte von Partner-Shops. Links zu Händlern sind Werbelinks (Affiliate-Links) und als „Anzeige“
        gekennzeichnet. Kaufst du über einen solchen Link, erhalten wir eine Provision. Für dich ändert sich der Preis nicht.
      </p>
      <h2>Streitbeilegung</h2>
      <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
    </Textseite>
  );
}
