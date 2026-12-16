import type { Metadata } from 'next';
import Weiter from '@/components/Weiter';

// Das Wand-Quiz ist seit 16.12.2026 im Stil-Test „Find your style“ aufgegangen (/stil/).
export const metadata: Metadata = { title: 'Find your style', robots: { index: false } };

export default function Quiz() {
  return <Weiter nach="/stil/" />;
}
