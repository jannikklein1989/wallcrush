import { partnerFuer, type TrustArt } from '@/lib/partner';
import type { Motiv } from '@/lib/typen';

const ICON: Record<TrustArt, React.ReactNode> = {
  versand: <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01" />,
  lieferzeit: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
  druck: <path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z" />,
  rahmen: <><rect x="4" y="4" width="16" height="16" /><rect x="8" y="8" width="8" height="8" /></>,
  retoure: <path d="M9 7H5V3M5.5 7A8 8 0 1 1 4 12" />,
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
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[a]}</svg>
            <span>{p.trust[a]}</span>
          </li>
        ))}
      </ul>
      {p.platzhalter && <p className="trust-platzhalter">Platzhalter: Angaben von „{p.name}“, noch keine echten Partnerdaten</p>}
    </div>
  );
}
