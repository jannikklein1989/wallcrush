'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { RAHMEN, type RahmenId, type Tafel } from '@/lib/ar-modell';

export default function Wandfoto({ tafeln, rahmen }: { tafeln: Tafel[]; rahmen: RahmenId }) {
  const [datei, setDatei] = useState<File | null>(null);
  const [foto, setFoto] = useState<{ url: string; ratio: number } | null>(null);
  const [fehler, setFehler] = useState(false);
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [groesse, setGroesse] = useState(45);
  const auswahl = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!datei) return;
    let aktiv = true;
    const url = URL.createObjectURL(datei);
    const img = new Image();
    img.onload = () => {
      if (!aktiv) return;
      setFoto({ url, ratio: img.naturalWidth / img.naturalHeight });
      setPosition({ x: 0.5, y: 0.5 });
      setGroesse(45);
    };
    img.onerror = () => { if (aktiv) setFehler(true); };
    img.src = url;
    return () => { aktiv = false; URL.revokeObjectURL(url); };
  }, [datei]);

  const links = Math.min(...tafeln.map(t => t.x));
  const unten = Math.min(...tafeln.map(t => t.y));
  const breite = Math.max(...tafeln.map(t => t.x + t.w)) - links;
  const oben = Math.max(...tafeln.map(t => t.y + t.h));
  const hoehe = oben - unten;
  const farbe = RAHMEN.find(r => r.id === rahmen)?.farbe;
  const w = Math.min(1, breite / hoehe / (foto?.ratio ?? 1)) * groesse / 100;
  const h = w * (foto?.ratio ?? 1) * hoehe / breite;
  const begrenze = (v: number, anteil: number) => Math.min(1 - anteil / 2, Math.max(anteil / 2, v));
  const verschiebe = (ev: PointerEvent<HTMLDivElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    setPosition({ x: (ev.clientX - rect.left) / rect.width, y: (ev.clientY - rect.top) / rect.height });
  };

  return <>
    <p>Fotografiere deine Wand möglichst frontal oder wähle ein vorhandenes Foto. Es bleibt auf deinem Gerät.</p>
    <input ref={auswahl} type="file" accept="image/*" hidden onChange={ev => {
      const file = ev.target.files?.[0];
      if (file) { setFoto(null); setFehler(false); setDatei(file); }
      ev.target.value = '';
    }} />
    <button className="haendler ar-start" onClick={() => auswahl.current?.click()}>{foto ? 'Anderes Wandfoto wählen' : 'Wandfoto auswählen'}</button>
    {fehler && <p role="alert">Das Foto lässt sich nicht öffnen. Wähle ein anderes Bild, zum Beispiel ein JPEG.</p>}
    {foto && <>
      <div className="wandfoto-flaeche" style={{ aspectRatio: foto.ratio, maxWidth: `min(100%, ${foto.ratio * 52}dvh)` }}
        onPointerDown={ev => { if (ev.isPrimary) { ev.currentTarget.setPointerCapture(ev.pointerId); verschiebe(ev); } }}
        onPointerMove={ev => { if (ev.currentTarget.hasPointerCapture(ev.pointerId)) verschiebe(ev); }}
        tabIndex={0} role="group" aria-label="Bild platzieren. Tippen, ziehen oder Pfeiltasten verwenden."
        onKeyDown={ev => {
          const delta: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] };
          const d = delta[ev.key];
          if (d) { ev.preventDefault(); setPosition(p => ({ x: begrenze(begrenze(p.x,w) + d[0],w), y: begrenze(begrenze(p.y,h) + d[1],h) })); }
        }}>
        <img className="wandfoto-hintergrund" src={foto.url} alt="Deine Wand" />
        <svg className="wandfoto-motiv" aria-label="Ausgewählte Bilder an deiner Wand" role="img"
          viewBox={`0 0 ${breite} ${hoehe}`} style={{ width: `${w * 100}%`, left: `${begrenze(position.x,w) * 100}%`, top: `${begrenze(position.y,h) * 100}%` }}>
          {tafeln.map((t, i) => <g key={i}>
            <image href={t.bild} x={t.x - links} y={oben - t.y - t.h} width={t.w} height={t.h} preserveAspectRatio="none" />
            {rahmen !== 'ohne' && <rect x={t.x - links + 0.01} y={oben - t.y - t.h + 0.01} width={t.w - 0.02} height={t.h - 0.02} fill="none" stroke={farbe} strokeWidth="0.02" />}
          </g>)}
        </svg>
      </div>
      <label className="ar-label">Größe im Foto
        <input className="wandfoto-regler" type="range" min="10" max="95" value={groesse} onChange={ev => setGroesse(Number(ev.target.value))} />
      </label>
      <p className="meta">Tippe auf die Wunschstelle oder ziehe das Bild dorthin. Den Maßstab im Foto stellst du nach Augenmaß ein.</p>
    </>}
  </>;
}
