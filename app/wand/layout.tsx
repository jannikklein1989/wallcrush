/** Alle Seiten unter /wand/ (Motiv, Wandset, Quiz) tragen die Farbe von Wallcrush (siehe :root:has([data-welt]) in globals.css). */
export default function WandLayout({ children }: { children: React.ReactNode }) {
  return <div data-welt="wand" style={{ display: 'contents' }}>{children}</div>;
}
