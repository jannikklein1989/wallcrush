import Link from 'next/link';
import { Zurueck } from './Icons';

export default function Textseite({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div className="textseite">
      <header className="detail-kopf">
        <Link className="icon-knopf ohne-rand" aria-label="Zurück zur Wand" href="/">
          <Zurueck />
        </Link>
        <span />
        <span />
      </header>
      <main>
        <h1>{titel}</h1>
        {children}
        <p className="meta" style={{ marginTop: 40 }}>
          <Link href="/impressum/">Impressum</Link> · <Link href="/datenschutz/">Datenschutz</Link>
        </p>
      </main>
    </div>
  );
}
