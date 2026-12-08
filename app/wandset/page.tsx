import type { Metadata } from 'next';
import WandsetAnsicht from '@/components/WandsetAnsicht';
import Toast from '@/components/Toast';

export const metadata: Metadata = { title: 'Dein Wandset' };

export default function Wandset() {
  return (
    <>
      <WandsetAnsicht />
      <Toast />
    </>
  );
}
