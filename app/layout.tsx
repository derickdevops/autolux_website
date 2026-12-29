import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './globals.css';
export const metadata: Metadata = { title: { default: 'AutoLux USA | Premium Cars by Ysairen Wendy', template: '%s | AutoLux USA' }, description: 'Drive Your Dream. Explore AutoLux USA, owned by Ysairen Wendy. Demonstration US inventory, vehicle comparisons, and test drive requests.', robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en-US"><body>{children}</body></html>; }
