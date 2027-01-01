import data from '../data/timetable.json';
import {configured,student} from '../lib/supabase';
import {indiaDate} from '../lib/calendar';
import type {RecordItem} from '../lib/attendance';
import Timetable from './timetable';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const auth = configured() ? await student() : null;
  let records: RecordItem[] = [];
  if (auth?.user) {
    const {data: rows} = await auth.db
      .from('daybook_records')
      .select('id,batch,day,start_time,code,kind,extra,status')
      .eq('owner', auth.user.id)
      .eq('day', indiaDate());
    records = (rows ?? []) as RecordItem[];
  }
  const batches = data.batches.map(({lectureGroup, tutorialGroup, practicalBatch, sessions}) => ({
    lectureGroup, tutorialGroup, practicalBatch, sessions: sessions.map(({sourceCells, ...session}) => session),
  }));
  return <Timetable batches={batches} timezone={data.timezone} records={records} author={Boolean(auth?.user)}/>;
}
