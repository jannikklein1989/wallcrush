import type { Metadata } from 'next';
import Textseite from '@/components/Textseite';

export const metadata: Metadata = { title: 'Datenschutz' };

// PLATZHALTER: Vor dem Livegang mit Generator oder Anwalt vervollständigen
// (Hosting-Anbieter, Affiliate-Netzwerke, ggf. Analyse-Tool).
export default function Datenschutz() {
  return (
    <Textseite titel="Datenschutz">
      <p><strong>Prototyp.</strong> Diese Erklärung ist ein Platzhalter und noch nicht vollständig.</p>
      <h2>Verantwortlich</h2>
      <p><span className="platzhalter">Name und Anschrift wie im Impressum</span></p>
      <h2>Hosting</h2>
      <p>
        Die Website wird bei <span className="platzhalter">Vercel Inc. (Prototyp) / später Hosting-Anbieter</span> gehostet.
        Beim Aufruf werden technisch notwendige Daten (z. B. IP-Adresse, Zeitpunkt, aufgerufene Seite) in Server-Logs verarbeitet.
      </p>
      <h2>Merkliste auf deinem Gerät</h2>
      <p>
        Wenn du Motive merkst, speichern wir die Motiv-IDs nur in deinem Browser (localStorage). Außerdem merkt sich der Browser,
        dass du den Bedienhinweis schon gesehen hast. Diese Daten verlassen dein Gerät nicht. Du kannst sie über die
        Browser-Einstellungen löschen.
      </p>
      <h2>Schriften</h2>
      <p>Die Schriften werden von unserem eigenen Server geladen. Es findet keine Verbindung zu Google statt.</p>
      <h2>Werbelinks (Affiliate)</h2>
      <p><span className="platzhalter">Angaben zu den Partnernetzwerken folgen, sobald die Partner feststehen.</span></p>
      <h2>Deine Rechte</h2>
      <p><span className="platzhalter">Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch, Datenübertragbarkeit, Beschwerde bei einer Aufsichtsbehörde.</span></p>
    </Textseite>
  );
}
