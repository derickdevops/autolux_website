import { AutoLux } from '@/components/autolux';
import { Suspense } from 'react';
export default function Page() { return <Suspense fallback={<main className="loading">Opening AutoLux USA...</main>}><AutoLux /></Suspense>; }
