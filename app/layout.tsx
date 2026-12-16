import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'BizPoint | Business Decision Simulator', description: 'Understand costs, break-even and profitability.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
