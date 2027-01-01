import data from '../data/timetable.json';
import Timetable from './timetable';
export default function Page() {
  const batches = data.batches.map(({lectureGroup, tutorialGroup, practicalBatch, sessions}) => ({
    lectureGroup, tutorialGroup, practicalBatch, sessions: sessions.map(({sourceCells, ...session}) => session)
  }));
  return <Timetable batches={batches} timezone={data.timezone}/>;
}
