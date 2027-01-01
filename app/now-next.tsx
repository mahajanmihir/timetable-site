import {useState,useEffect} from 'react';
import {Dial} from './meridian';
import {events,shiftDate} from '../lib/calendar';
export type Session = {day:string; start:string; end:string; code:string; subject:string; room:string|null; type:string};

const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function duration(total: number) {
  const parts = [
    [Math.floor(total / 1440), 'day'],
    [Math.floor(total % 1440 / 60), 'hour'],
    [total % 60, 'minute'],
  ] as const;
  return parts.filter(([n]) => n > 0).map(([n, unit]) => n + ' ' + unit + (n === 1 ? '' : 's')).join(' ');
}

export default function NowNext({sessions, day, time,date}: {date:string; sessions:Session[]; day:string; time:string}) {
  const [preview,setPreview]=useState<number|null>(null);
  const [playing,setPlaying]=useState(false);
  const minute=preview??minutes(time);
  useEffect(()=>{
    if(!playing)return;
    if(minute>=1030){setPlaying(false);return;}
    const timer=setTimeout(()=>setPreview(Math.min(1030,minute+5)),300);
    return ()=>clearTimeout(timer);
  },[playing,minute]);
  // The import has already joined consecutive slots of the same class.
  const current = sessions.find(s => s.day === day && minutes(s.start) <= minute && minute < minutes(s.end));
  const upcoming = sessions.map(session => {
    let daysAhead = (days.indexOf(session.day) - days.indexOf(day) + 7) % 7;
    if (!daysAhead && minutes(session.start)<=minute) daysAhead=7;
    while(events[shiftDate(date,daysAhead)]) daysAhead+=7;
    const delta = daysAhead * 1440 + minutes(session.start) - minute;
    return {session, wait: delta > 0 ? delta : delta + 7 * 1440};
  }).sort((a,b) => a.wait - b.wait)[0];
  const featured = current ?? upcoming?.session;
  if (!featured) return null;
  return <><section aria-label="Now and next" className="livecard"><div className="phase" key={[current?'now':'next',featured.day,featured.start].join('-')}>
    <strong className="live-label">{current ? 'Now' : 'Next class'}</strong>
    <h3>{featured.subject}</h3>
    <p>{featured.day} · {featured.start}–{featured.end} · <b className="room-chip">{featured.room || 'Room unconfirmed'}</b></p>
    <strong className="countdown" key={minute}>{current ? 'Ends in ' + duration(minutes(current.end) - minute) : 'Starts in ' + duration(upcoming.wait)}</strong>
    {current && upcoming && <p className="following">Next: {upcoming.session.subject} · {upcoming.session.day} {upcoming.session.start}</p>}
  </div><Dial day={day} sessions={sessions.filter(s=>s.day===day)} minute={minute}/></section>
  <div className="playbar"><button onClick={()=>{if(!playing&&(preview===null||minute>=1030))setPreview(480);setPlaying(!playing)}}>{playing?'Pause':'Play the day'}</button>
  <input type="range" aria-label="Preview time" min="480" max="1030" value={Math.max(480,Math.min(1030,minute))} onChange={e=>{setPlaying(false);setPreview(Number(e.target.value))}}/>
  {preview!==null?<button onClick={()=>{setPlaying(false);setPreview(null)}}>Return to live</button>:<small>Live IST</small>}</div></>;
}
