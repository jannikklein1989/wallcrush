'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { WeltSlug } from '@/lib/motor/typen';

/**
 * Merkliste: lokal im Browser (localStorage), ohne Konto. EINE Liste für alle Welten
 * (wird in Schritt 3 zu „Mein Zuhause“). Einträge heißen „<welt>:<id>“, z. B. „wand:poster-01“.
 */
const KEY = 'lc-gemerkt-v1';
const KEY_ALT = 'wc-gemerkt'; // Wallcrush-Stand: nur Poster-IDs. Wird einmal übernommen.
let speicherFallback: string[] = []; // falls localStorage fehlt (z. B. privater Modus)
const hoerer = new Set<() => void>();

function lesen(): string[] {
  try {
    const v = localStorage.getItem(KEY);
    if (v) return JSON.parse(v);
    const alt = localStorage.getItem(KEY_ALT);
    if (!alt) return [];
    const uebernommen = (JSON.parse(alt) as string[]).map((id) => `wand:${id}`);
    localStorage.setItem(KEY, JSON.stringify(uebernommen));
    return uebernommen;
  } catch {
    return speicherFallback;
  }
}
function schreiben(eintraege: string[]) {
  speicherFallback = eintraege;
  try {
    localStorage.setItem(KEY, JSON.stringify(eintraege));
  } catch {}
  hoerer.forEach((f) => f());
}

/** Gemerktes einer Welt (ids ohne Welt-Vorsatz, neueste zuerst). alle = Einträge aller Welten. */
export function useMerkliste(welt: WeltSlug = 'wand') {
  const [alle, setAlle] = useState<string[]>([]);
  useEffect(() => {
    const f = () => setAlle(lesen());
    f();
    hoerer.add(f);
    window.addEventListener('storage', f);
    return () => {
      hoerer.delete(f);
      window.removeEventListener('storage', f);
    };
  }, []);
  const vorsatz = `${welt}:`;
  const ids = useMemo(() => alle.filter((e) => e.startsWith(vorsatz)).map((e) => e.slice(vorsatz.length)), [alle, vorsatz]);
  const umschalten = useCallback((id: string) => {
    const akt = lesen();
    const e = vorsatz + id;
    const neu = akt.includes(e) ? akt.filter((x) => x !== e) : [e, ...akt];
    schreiben(neu);
    return neu.includes(e);
  }, [vorsatz]);
  return { ids, alle, umschalten, istGemerkt: (id: string) => ids.includes(id) };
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
