import type { Metadata } from 'next';
import WandQuiz from '@/components/WandQuiz';
import Toast from '@/components/Toast';

export const metadata: Metadata = { title: 'Wand-Quiz: Welcher Wandtyp bist du?' };

export default function Quiz() {
  return (
    <>
      <WandQuiz />
      <Toast />
    </>
  );
}
