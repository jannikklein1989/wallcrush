'use client';
import Link from 'next/link';
import { useEffect } from 'react';

/** Alte Adresse → neue Adresse (statischer Export kann keine Server-Weiterleitung). */
export default function Weiter({ nach }: { nach: string }) {
  useEffect(() => { location.replace(nach); }, [nach]);
  return <p style={{ padding: 24 }}>Weiter zu <Link href={nach}>{nach}</Link> …</p>;
}
