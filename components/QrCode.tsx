'use client';
/** QR-Code lokal erzeugt (kein externer Dienst), im Chunky-Look: runde Module, runde Ecken-Marken. */
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

export default function QrCode({ text, size = 176 }: { text: string; size?: number }) {
  const { n, dunkel } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const dunkel: [number, number][] = [];
    const inFinder = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c) && !inFinder(r, c)) dunkel.push([r, c]);
    return { n, dunkel };
  }, [text]);
  const rand = 2;
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.8} fill="none" stroke="currentColor" strokeWidth={1} />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} fill="currentColor" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`${-rand} ${-rand} ${n + 2 * rand} ${n + 2 * rand}`} role="img" aria-label="QR-Code zum Öffnen auf dem Handy" style={{ color: 'var(--tinte)', background: 'var(--papier-weiss)', borderRadius: 12 }}>
      {dunkel.map(([r, c]) => (
        <rect key={`${r}-${c}`} x={c + 0.06} y={r + 0.06} width={0.88} height={0.88} rx={0.36} fill="currentColor" />
      ))}
      {finder(0, 0)}
      {finder(n - 7, 0)}
      {finder(0, n - 7)}
    </svg>
  );
}
