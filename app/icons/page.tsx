import * as I from '@/components/Icons';

// Interne Übersicht der Icons (nicht verlinkt)
export const metadata = { title: 'Icons' };
export default function Icons() {
  const liste = Object.entries(I) as [string, (p: { size?: number; voll?: boolean }) => React.ReactElement][];
  return (
    <div className="textseite"><main style={{ maxWidth: 900 }}>
      <h1>Icons · Chunky Fill</h1>
      {[24, 20].map((g) => (
        <div key={g} style={{ display: 'flex', flexWrap: 'wrap', gap: 20, marginBottom: 24 }}>
          {liste.map(([n, C]) => (
            <div key={n + g} style={{ width: 80, textAlign: 'center', fontSize: 12 }}>
              <C size={g} /><div>{n}</div>
            </div>
          ))}
          <div style={{ width: 80, textAlign: 'center', fontSize: 12 }}><I.Herz size={g} voll /><div>Herz voll</div></div>
        </div>
      ))}
    </main></div>
  );
}
