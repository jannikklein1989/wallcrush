'use client';
import { useEffect, useState, useCallback } from 'react';

// Merkliste: lokal im Browser (localStorage), ohne Konto.
const KEY = 'wc-gemerkt';
let speicherFallback: string[] = []; // falls localStorage fehlt (z. B. privater Modus)
const hoerer = new Set<() => void>();

function lesen(): string[] {
  try {
    const v = localStorage.getItem(KEY);
    return v ? JSON.parse(v) : [];
  } catch {
    return speicherFallback;
  }
}
function schreiben(ids: string[]) {
  speicherFallback = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {}
  hoerer.forEach((f) => f());
}

export function useMerkliste() {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const f = () => setIds(lesen());
    f();
    hoerer.add(f);
    window.addEventListener('storage', f);
    return () => {
      hoerer.delete(f);
      window.removeEventListener('storage', f);
    };
  }, []);
  const umschalten = useCallback((id: string) => {
    const akt = lesen();
    const neu = akt.includes(id) ? akt.filter((x) => x !== id) : [id, ...akt];
    schreiben(neu);
    return neu.includes(id);
  }, []);
  return { ids, umschalten, istGemerkt: (id: string) => ids.includes(id) };
}

// Toast: ein globaler, kleiner Hinweis (role=status)
type ToastHoerer = (t: string | null) => void;
const toastHoerer = new Set<ToastHoerer>();
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function zeigeToast(text: string, ms = 2000) {
  toastHoerer.forEach((f) => f(text));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastHoerer.forEach((f) => f(null)), ms);
}
export function useToast() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    toastHoerer.add(setT);
    return () => {
      toastHoerer.delete(setT);
    };
  }, []);
  return t;
}

export const reduzierteBewegung = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
