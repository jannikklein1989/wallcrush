import type { Metadata } from 'next';
import StilSwipe from '@/components/StilSwipe';

export const metadata: Metadata = {
  title: 'Find your style',
  description: 'Swipe dich durch 20 Räume und finde deinen Wohnstil. Danach zeigen dir Wallcrush und Livingcrush, was dazu passt.',
};

export default function Stil() {
  return <StilSwipe />;
}
