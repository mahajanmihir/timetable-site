'use client';
import {useEffect,useState,useRef} from 'react';
import {events,indiaDate,weekday} from '../../lib/calendar';
import {statuses,summary,type RecordItem,type Status} from '../../lib/attendance';
import {removeRecord,saveRecord,saveTarget} from './actions';
import {subjectColor} from '../subject-color';
import HolidayNotice from '../holiday-notice';

type Batch={tutorialGroup:string;practicalBatch:string;sessions:{day:string;start:string;code:string;subject:string;type:string}[]};
type Undo={before:RecordItem|null;after:RecordItem|null};
export default function Tracker({batches,initial,initialTarget,today:initialDay}:{batches:Batch[];initial:RecordItem[];initialTarget:number;today:string}) {
  const [today,setToday]=useState(initialDay);
  const [batch,setBatch]=useState('');
  const [input,setInput]=useState('');
  const [day,setDay]=useState(initialDay);
  const [records,setRecords]=useState(initial);
  const [target,setTarget]=useState(initialTarget);
  const [draftTarget,setDraftTarget]=useState(String(initialTarget));
  const [tab,setTab]=useState('Day');
  const [edit,setEdit]=useState<RecordItem|null>(null);
  const [undo,setUndo]=useState<Undo|null>(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    try {
      const saved=localStorage.getItem('daybook.batch');
      const group=batches.find(b=>b.tutorialGroup===saved||b.practicalBatch===saved);
      if(group){setInput(group.tutorialGroup);setBatch(group.tutorialGroup);}
    } catch {}
    const timer=setInterval(()=>setToday(indiaDate()),30000);
    return ()=>clearInterval(timer);
  },[batches]);
  const group=batches.find(b=>b.tutorialGroup===batch);
  const subjects=new Map(group?.sessions.map(s=>[s.code,s.subject]));
  const own=records.filter(r=>r.batch===batch);
  const entries:RecordItem[]=group && day && !events[day] ? group.sessions.filter(s=>s.day===weekday(day)).map(s=>{
    const id=[batch,day,s.start].join('/');
    return {id,batch,day,start_time:s.start,code:s.code,kind:s.type,extra:false,status:own.find(r=>r.id===id)?.status??null};
  }):[];
  entries.push(...own.filter(r=>r.extra&&r.day===day));
  entries.sort((a,b)=>a.start_time.localeCompare(b.start_time));
  async function run(action:()=>Promise<void>) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');
    try{await action();}catch{setMessage('Could not save this change. Check your connection or sign in again.');}
    finally{lock.current=false;setBusy(false);}
  }
  async function persist(before:RecordItem|null, after:RecordItem|null,isUndo=false) {
    const id=(after??before).id;
    await run(async()=>{
      if(after) await saveRecord(after); else await removeRecord(id);
      setRecords(old=>[...old.filter(r=>r.id!==id),...(after?[after]:[])]);
      setUndo(isUndo?null:{before,after});
      setMessage(isUndo?'Change undone.':'Saved.');
      setEdit(null);
      if(after?.extra)setDay(after.day);
    });
  }
  function previous(id:string){return records.find(r=>r.id===id)??null;}
  return <>
    <form className="picker" onSubmit={e=>{e.preventDefault();const id=input.trim().toUpperCase();
      if(!batches.some(b=>b.tutorialGroup===id)){setMessage('Check your batch code.');return;}
      setBatch(id);setInput(id);setEdit(null);setUndo(null);setMessage('');
      try{localStorage.setItem('daybook.batch',id);}catch{}
    }}><label htmlFor="att-batch">Your batch</label><div className="entry"><input id="att-batch" required placeholder="e.g. 1B17" value={input} onChange={e=>setInput(e.target.value)}/><button disabled={busy}>Show classes</button></div></form>
    <div role="status" className="feedback">{message} {undo&&<button disabled={busy} onClick={()=>persist(undo.after,undo.before,true)}>Undo</button>}</div>
    {group&&<><div className="att-tabs">{['Day','Subjects','History'].map(t=><button key={t} aria-pressed={t===tab} onClick={()=>{setTab(t);setEdit(null);}}>{t}</button>)}</div>
    {tab==='Day'?<>
    <div className="day-tools"><label>Class date <input type="date" value={day} onChange={e=>{if(e.target.value){setDay(e.target.value);setEdit(null);}}}/></label>
    <button disabled={busy} onClick={()=>setEdit({id:'extra-'+crypto.randomUUID(),batch,code:subjects.keys().next().value,kind:'Lecture',day,start_time:'09:00',extra:true,status:null})}>+ Add Extra Class</button></div>
    {day===today?<HolidayNotice date={today}/>:events[day]&&<p>{day} — {events[day].reason}</p>}
    {edit && <dialog aria-labelledby="extra-title" className="class-dialog" ref={node=>{if(node&&!node.open)node.showModal()}} onCancel={()=>setEdit(null)}><form className="extra-form" onSubmit={e=>{e.preventDefault();persist(previous(edit.id),edit);}}>
      <h2 id="extra-title">{previous(edit.id)?'Edit extra class':'Add extra class'}</h2>
      <label>Subject<select value={edit.code} onChange={e=>setEdit({...edit,code:e.target.value})}>{Array.from(subjects,([code,name])=><option key={code} value={code}>{code} — {name}</option>)}</select></label>
      <label>Class type<select value={edit.kind} onChange={e=>setEdit({...edit,kind:e.target.value})}>{['Lecture','Tutorial','Practical'].map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Date<input type="date" required value={edit.day} onChange={e=>setEdit({...edit,day:e.target.value,status:e.target.value>today?null:edit.status})}/></label>
      <label>Start time (IST)<input required type="time" value={edit.start_time} onChange={e=>setEdit({...edit,start_time:e.target.value})}/></label>
      <label>Attendance<select disabled={edit.day>today} value={edit.status??''} onChange={e=>setEdit({...edit,status:(e.target.value||null) as Status|null})}><option value="">Unmarked</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <div><button disabled={busy}>Save extra class</button> <button type="button" onClick={()=>setEdit(null)}>Cancel</button></div></form></dialog>}
    {!entries.length && !events[day]&&<p>No classes scheduled for this date.</p>}
    {entries.map(row=><article className="att-row" key={row.id}><small>{row.start_time} IST / {row.code} / {row.extra?'Extra ':''}{row.kind}</small><h3>{subjects.get(row.code)}</h3>
    <div className="marks">{statuses.map(s=><button key={s} disabled={busy||day>today} className={'mark '+s} aria-pressed={row.status===s} onClick={()=>persist(previous(row.id),{...row,status:s})}>{s}</button>)}</div>
    {row.status&&<button className="text-button" disabled={busy} onClick={()=>persist(previous(row.id),row.extra?{...row,status:null}:null)}>Clear mark</button>}
    {row.extra&&<><button className="text-button" disabled={busy} onClick={()=>setEdit({...row})}>Edit</button><button className="text-button" disabled={busy} onClick={()=>persist(row,null)}>Remove</button></>}</article>)}
    </>:tab==='History'?<section className="mark-history"><h2>Previous records</h2>
    {!own.some(r=>r.status)&&<p>Your marked classes will appear here.</p>}
    {own.filter(r=>r.status).sort((a,b)=>(b.day+b.start_time).localeCompare(a.day+a.start_time)).map(r=><button key={r.id} onClick={()=>{setDay(r.day);setTab('Day')}}><i className={'dot '+r.status}/><time>{r.day} / {r.start_time}</time><b>{subjects.get(r.code)}</b><span>{r.status}</span></button>)}</section>:<>
    <form className="target-form" onSubmit={e=>{e.preventDefault();const n=Number(draftTarget);run(async()=>{await saveTarget(n);setTarget(n);setMessage('Target saved.');});}}>
    <label>Attendance target (%) <input type="number" min="1" max="100" step="1" required value={draftTarget} onChange={e=>setDraftTarget(e.target.value)}/></label><button disabled={busy}>Save target</button></form>
    <div className="subject-cards">{Array.from(subjects,([code,name])=>{
      const stat=summary(own.filter(r=>r.code===code && (r.extra || !events[r.day])),target);
      return <article key={code} className="att-row subject-card" style={{borderTopColor:subjectColor(code)}}><small>{code}</small><h3>{name}</h3><strong>{stat.percent===null?'No marks yet':stat.percent.toFixed(1)+'%'}</strong>
      <div className="gauge"><i style={{width:(stat.percent??0)+'%',background:subjectColor(code)}}/><b style={{left:target+'%'}}/></div>
      <div className="counts">{statuses.map(s=><span key={s}><i className={'dot '+s}/>{stat.counts[s]} {s}</span>)}</div><p>{stat.remaining===null?'100% is unreachable with an absence on record.':stat.remaining===0?'Target reached.':'Attend '+stat.remaining+' consecutive '+(stat.remaining===1?'class':'classes')+' to reach '+target+'%.'}</p></article>;
    })}</div></>}</>}
  </>;
}
