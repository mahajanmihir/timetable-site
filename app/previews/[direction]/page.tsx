import { notFound } from 'next/navigation';
import timetable from '../../../data/timetable.json';
import Concept, { concepts } from '../concept';
import '../previews.css';

export function generateStaticParams() {
  return ['route','notebook','poster'].map(direction => ({direction}));
}

export default async function Page({params}:{params:Promise<{direction:string}>}) {
  const {direction} = await params;
  if (!['route','notebook','poster'].includes(direction)) notFound();
  const batch = timetable.batches.find(b => b.tutorialGroup === '1B17')!;
  return <Concept theme={direction as keyof typeof concepts} sessions={batch.sessions.filter(s=>s.day==='Monday')}/>;
}
