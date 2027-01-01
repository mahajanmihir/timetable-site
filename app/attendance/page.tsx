import {Navigation} from '../meridian';
import {BookOpen} from 'lucide-react';
import {configured,student} from '../../lib/supabase';
import {indiaDate} from '../../lib/calendar';
import type {RecordItem} from '../../lib/attendance';
import Tracker from './tracker';
import data from '../../data/timetable.json';

export const dynamic='force-dynamic';
export default async function Attendance({searchParams}:{searchParams:Promise<{signin?:string}>}) {
  const auth=configured()?await student():null;
  const user=auth?.user;
  let records:RecordItem[]=[];
  let target=75;
  let failed=false;
  if(user) {
    for(let from=0;;from+=500) {
      const {data:rows,error}=await auth.db.from('daybook_records').select('id,batch,day,start_time,code,kind,extra,status')
        .eq('owner',user.id).order('id').range(from,from+499);
      if(error){failed=true;break;}
      records=records.concat(rows as RecordItem[]);
      if(rows.length<500)break;
    }
    const result=await auth.db.from('daybook_targets').select('target').eq('owner',user.id).maybeSingle();
    failed ||= Boolean(result.error);
    target=result.data?.target??75;
  }
  return <><Navigation attendance/>
  <main className="frame sheet attendance"><section className="cover"><h1>Attendance</h1></section>
  {user ? <><div className="account"><span>{user.email}</span><form action="/auth/logout" method="post"><button>Sign out</button></form></div>
    {failed?<p role="alert">Attendance could not load. Refresh to try again.</p>:<Tracker batches={data.batches} initial={records} initialTarget={target} today={indiaDate()}/>}</>:
    <section className="signin"><p>Use your Google account to keep a private attendance record.</p>
      {(await searchParams).signin==='failed' && <p role="alert">Sign-in failed. Try your verified Google account.</p>}
      {configured()?<a className="primary" href="/auth/login">Continue with Google</a>:<p className="setup">Google sign-in is awaiting Supabase setup.</p>}
    </section>}</main></>;
}
