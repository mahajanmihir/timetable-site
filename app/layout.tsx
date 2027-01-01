import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Daybook · Class timetable', description: 'Your first-year class timetable.' };
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
