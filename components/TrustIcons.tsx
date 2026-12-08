import { partnerFuer, type TrustArt } from '@/lib/partner';
import type { Motiv } from '@/lib/typen';
import { Druck, Rahmen, Rueckgabe, Uhr, Versand } from './Icons';

const ICON: Record<TrustArt, (p: { size?: number }) => React.ReactElement> = {
  versand: Versand,
  lieferzeit: Uhr,
  druck: Druck,
  rahmen: Rahmen,
  retoure: Rueckgabe,
};
const REIHENFOLGE: TrustArt[] = ['versand', 'lieferzeit', 'druck', 'rahmen', 'retoure'];

export default function TrustIcons({ motiv }: { motiv: Motiv }) {
  const p = partnerFuer(motiv);
  const eintraege = REIHENFOLGE.filter((a) => p.trust[a]);
  if (!eintraege.length) return null;
  return (
    <div className="trust">
      <ul>
        {eintraege.map((a) => (
          <li key={a}>
            {(() => { const I = ICON[a]; return <I size={24} />; })()}
            <span>{p.trust[a]}</span>
          </li>
        ))}
      </ul>
      {p.platzhalter && <p className="trust-platzhalter">Platzhalter: Angaben von „{p.name}“, noch keine echten Partnerdaten</p>}
    </div>
  );
}
