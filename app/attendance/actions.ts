'use server';
import {student} from '../../lib/supabase';
import {events,indiaDate,weekday} from '../../lib/calendar';
import {statuses,type RecordItem} from '../../lib/attendance';
import data from '../../data/timetable.json';

export async function saveRecord(record:RecordItem) {
  const {db,user}=await student();
  if(!user) throw Error('Sign in with your Google account.');
  const {id,batch,day,start_time,code,kind,extra,status}=record;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0,10)!==day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start_time) ||
    !['Lecture','Practical','Tutorial'].includes(kind) || typeof extra!=='boolean' ||
    (status!==null && (!statuses.includes(status)||day>indiaDate()))) throw Error('Invalid class.');
  const group=data.batches.find(b=>b.tutorialGroup===batch);
  if(!group?.sessions.some(s=>s.code===code)) throw Error('Unknown subject.');
  if(extra ? !/^extra-[\da-f-]{36}$/i.test(id) :
    events[day] || id!==[batch,day,start_time].join('/') ||
    !group.sessions.some(s=>s.day===weekday(day)&&s.start===start_time&&s.type===kind&&s.code===code))
    throw Error('This class cannot be marked.');
  if(!extra && !status) return removeRecord(id);
  const {error}=await db.from('daybook_records').upsert({owner:user.id,id,batch,day,start_time,code,kind,extra,status},{onConflict:'owner,id'});
  if(error) throw Error('Could not save class.');
}
export async function removeRecord(id:string) {
  const {db,user}=await student();
  if(!user) throw Error('Sign in again.');
  const {error}=await db.from('daybook_records').delete().eq('owner',user.id).eq('id',id);
  if(error) throw Error('Could not remove class.');
}
export async function saveTarget(target:number) {
  const {db,user}=await student();
  if(!user || !Number.isInteger(target)||target<1||target>100) throw Error('Invalid target.');
  const {error}=await db.from('daybook_targets').upsert({owner:user.id,target});
  if(error) throw Error('Could not save target.');
}
