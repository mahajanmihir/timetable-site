'use client';
import {useRef} from 'react';
import Link from 'next/link';
import {CalendarDays,ChartNoAxesColumn,Ellipsis,X} from 'lucide-react';
import type {Session} from './now-next';

import {subjectColor} from './subject-color';
export {subjectColor} from './subject-color';
export function Navigation({attendance=false}:{attendance?:boolean}){
  const ref=useRef<HTMLDialogElement>(null);
  return <header><div className="frame nav mer-nav"><button aria-label="Open navigation" onClick={()=>ref.current?.showModal()}><Ellipsis/></button><Link href="/" className="brand">Daybook</Link><small>Asia/Kolkata</small></div>
  <dialog className="side-menu" aria-label="Navigation" ref={ref} onClick={e=>{if(e.target===ref.current)ref.current.close()}}>
    <nav><button aria-label="Close navigation" onClick={()=>ref.current.close()}><X/></button>
    <Link href="/" aria-current={!attendance?'page':undefined} onClick={()=>ref.current.close()}><CalendarDays/> Timetable</Link>
    <Link href="/attendance" aria-current={attendance?'page':undefined} onClick={()=>ref.current.close()}><ChartNoAxesColumn/> Attendance</Link></nav></dialog></header>
}
const angle=(n:number)=>-142+(Math.max(480,Math.min(1030,n))-480)/550*284;
function point(a:number,r:number){const t=a*Math.PI/180;return [180+r*Math.sin(t),180-r*Math.cos(t)].join(' ')}
export function Dial({sessions,minute,day}:{sessions:Session[];minute:number;day:string}){
  const minuteOf=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
  const clock=[Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':');
  return <svg className="dial" viewBox="0 0 360 360" role="img" aria-label={day+' class clock, '+clock+' IST'}>
    <circle cx="180" cy="180" r="171" fill="#182120" stroke="#aab2a0"/>
    <g className="engraving">{Array.from({length:96},(_,i)=><path key={i} d={'M'+point(i*3.75,158)+' L'+point(i*3.75,i%4?154:147)} stroke="#d5c8ab" strokeWidth={i%4?1:2}/>)}</g>
    {sessions.map(s=>{const a=angle(minuteOf(s.start)),b=angle(minuteOf(s.end))-1.8;return <path key={s.start} className="dial-arc" pathLength="100" strokeDasharray="100 100" fill="none" stroke={subjectColor(s.code)} strokeWidth="16" d={'M'+point(a,130)+' A130 130 0 '+(b-a>180?1:0)+' 1 '+point(b,130)}><title>{s.subject} {s.start}–{s.end}</title></path>})}
    <circle cx="180" cy="180" r="113" fill="#efd9ae"/>{Array.from({length:8},(_,i)=><circle key={i} cx="180" cy="180" r={104-i*2} fill="none" stroke="#bfa77e" strokeWidth=".65"/>)}
    <path className="dial-hand" style={{transform:'rotate('+angle(minute)+'deg)'}} d="M174 68 L180 31 L186 68Z" fill="#fff6df" stroke="#172222"/>
    <g textAnchor="middle" fill="#222b27"><text x="180" y="156" fontSize="13" letterSpacing="2">{day.toUpperCase()}</text><text x="180" y="196" fontFamily="monospace" fontSize="33">{clock}</text><text x="180" y="219" fontSize="11" letterSpacing="2">INDIA TIME</text></g></svg>
}
