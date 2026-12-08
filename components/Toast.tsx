'use client';
import { useToast } from './speicher';

export default function Toast() {
  const t = useToast();
  return (
    <div role="status" aria-live="polite">
      {t && <div className="toast">{t}</div>}
    </div>
  );
}
