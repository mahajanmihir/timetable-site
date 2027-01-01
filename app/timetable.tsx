'use client';
import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, Clock3, FlaskConical, GraduationCap, Layers3, MapPin, NotebookPen } from 'lucide-react';

import {Navigation,subjectColor} from './meridian';
import HolidayNotice from './holiday-notice';
import {events,indiaDate,shiftDate,weekday} from '../lib/calendar';
import NowNext, {type Session} from './now-next';
type Batch = {lectureGroup:string; tutorialGroup:string; practicalBatch:string; sessions:Session[]};
const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const dateText = (date:Date, zone:string, options:Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB',{timeZone:zone,...options}).format(date);

export default function Timetable({batches,timezone}:{batches:Batch[]; timezone:string}) {
  const [id,setId] = useState('');
  const [input,setInput] = useState('');
  const [error,setError] = useState('');
  const [week,setWeek] = useState(false);
  const [now,setNow] = useState<Date|null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('daybook.batch');
      const restored = batches.find(b => b.practicalBatch === saved || b.tutorialGroup === saved);
      if (restored) {
        setId(restored.tutorialGroup);
        setInput(restored.tutorialGroup);
      }
    } catch {}
    const override = new URLSearchParams(window.location.search).get('now') ?? '';
    const timestamp = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(override)
      ? Date.parse(override + ':00+05:30') : NaN;
    const offset = Number.isFinite(timestamp) ? timestamp - Date.now() : 0;
    function tick() {
      const minute = Math.floor((Date.now() + offset) / 60000) * 60000;
      setNow(previous => previous?.getTime() === minute ? previous : new Date(minute));
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  },[batches]);
  function choose(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = input.trim().toUpperCase();
    if (!batches.some(b => b.tutorialGroup === value)) {
      setError('No timetable found. Check your batch code and try again.');
      return;
    }
    setError('');
    setInput(value);
    setId(value);
    try {localStorage.setItem('daybook.batch',value);} catch {}
  }
  const batch = batches.find(b => b.tutorialGroup === id);
  const today = now ? dateText(now,timezone,{weekday:'long'}) : '';
  const date=now ? indiaDate(now) : '';
  const monday=date ? shiftDate(date,-((['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].indexOf(weekday(date))))) : '';
  const days = week ? weekdays : today ? [today] : [];

  return <>
    <Navigation/>
    <main className="frame sheet">
      <section className="cover"><p className="cover-date">{now ? dateText(now,timezone,{weekday:'long',day:'numeric',month:'long',year:'numeric'}) : 'Loading date…'}</p>
        <h1>My timetable</h1>
      </section>
      <form className="picker" onSubmit={choose}>
        <Layers3 size={20}/>
        <div className="picktext"><label htmlFor="batch">Your batch</label>
          <small>{batch ? 'Showing ' + batch.tutorialGroup : 'Enter your batch to see your timetable.'}</small>
        </div>
        <div className="entry"><input id="batch" placeholder="e.g. 1A17" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          value={input} aria-invalid={Boolean(error)} aria-describedby={error ? 'batch-error' : undefined}
          onChange={e=>{setInput(e.target.value);setError('');}} required/>
          <button type="submit">Show timetable</button></div>
        {error && <p id="batch-error" role="alert">{error}</p>}
      </form>
      {date && <HolidayNotice date={date}/>}
      {batch && <>
      {now && !events[date] && <NowNext date={date} key={id+date} sessions={batch.sessions} day={today}
        time={dateText(now,timezone,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}/>}
      <div className="toolbar"><div className={week ? "switch weekly" : "switch"}>{['Today','Week'].map((v,i)=><button key={v} aria-pressed={week===Boolean(i)} onClick={()=>setWeek(Boolean(i))}>{i?<CalendarDays size={16}/>:<Clock3 size={16}/>} {v}</button>)}</div><small className="zone">India time · IST</small></div>
      {!days.length && <p role="status">Loading timetable…</p>}
      {days.map((day,index)=>{
        const closure=events[week && monday ? shiftDate(monday,index) : date];
        if (closure) return week ? <section className="schedule" key={day}><h2>{day}</h2><p>{closure.reason}</p></section> : null;
        const sessions = batch.sessions.filter(s=>s.day===day);
        return <section className="schedule" key={id + day + week}><div className="dayhead"><h2>{day}</h2><small>{sessions.length} {sessions.length===1?'class':'classes'}</small></div>
          {sessions.map(s=>{
            const Icon = s.type==='Lecture'?GraduationCap:s.type==='Practical'?FlaskConical:NotebookPen;
            return <article key={s.start} className={'row '+s.type.toLowerCase()}><div className="time"><strong>{s.start}</strong><small>{s.end}</small></div><div className="classinfo" style={{borderColor:subjectColor(s.code)}}><div className="meta"><span>{s.code}</span><span className="badge"><Icon size={13}/>{s.type}</span></div><h3>{s.subject}</h3><p><MapPin size={14}/>{s.room || 'Room unconfirmed'}</p></div></article>;
          })}
          {!sessions.length && <div className="empty">No classes scheduled for {day}.{!week && <button onClick={()=>setWeek(true)}>View the week →</button>}</div>}
        </section>
      })}
      </>}
    </main></>;
}
