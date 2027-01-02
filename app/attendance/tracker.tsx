'use client';
import {type CSSProperties,type ReactNode,useEffect,useRef,useState} from 'react';
import {classWeight,formatUnits,statuses,summary,type RecordItem,type Status} from '../../lib/attendance';
import {events,indiaDate,weekday} from '../../lib/calendar';
import {BATCH_EVENT,savedBatch} from '../batch-switcher';
import HolidayNotice from '../holiday-notice';
import {removeRecord,saveRecord,saveTarget} from './actions';

type Batch={
  tutorialGroup:string; practicalBatch:string;
  sessions:{day:string; start:string; code:string; subject:string; type:string}[];
};
type Undo={before:RecordItem|null; after:RecordItem|null};

const weightLabel = (kind:string) => {
  const w = classWeight(kind);
  return `${formatUnits(w)} ${w === 1 ? 'pt' : 'pts'}`;
};

const unitHint = (points:number) => {
  if (points === 0.5) return '1 tutorial';
  if (points === 1) return '1 lecture or 2 tutorials';
  if (points === 2) return '1 lab or 2 lectures';
  if (Number.isInteger(points)) return `${points} lectures`;
  return `${Math.floor(points)} lec + 1 tut`;
};

const statusColors = (status:Status) => {
  if (status === 'Present') return {bg:'#d6ecd0', fg:'#1e4617', bd:'#7eb672'};
  if (status === 'Absent') return {bg:'#f8d6db', fg:'#781f2c', bd:'#d27c89'};
  if (status === 'Proxy') return {bg:'#ffebb8', fg:'#624200', bd:'#d4a63a'};
  return {bg:'#dde5e9', fg:'#324856', bd:'#93a6b2'};
};

const level = (percent:number|null, target:number) =>
  percent===null ? {name:'none',label:'No marks'}
  : percent<target ? {name:'low',label:'Below target'}
  : percent<target+5 ? {name:'near',label:'Close to target'}
  : {name:'safe',label:'Safe'};

const markLabel = (status:Status) => status === 'Cancelled' ? 'Cancel' : status;

export default function Tracker({batches,initial,initialTarget,today:initialDay,account}:{
  batches:Batch[]; initial:RecordItem[]; initialTarget:number; today:string; account?:ReactNode;
}) {
  const [today,setToday]=useState(initialDay);
  const [batch,setBatch]=useState('');
  const [day,setDay]=useState(initialDay);
  const [records,setRecords]=useState(initial);
  const [target,setTarget]=useState(initialTarget);
  const [draftTarget,setDraftTarget]=useState(String(initialTarget));
  const [edit,setEdit]=useState<RecordItem|null>(null);
  const [undo,setUndo]=useState<Undo|null>(null);
  const [message,setMessage]=useState('');
  const [toastKey,setToastKey]=useState(0);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);

  useEffect(()=>{
    const sync = (value?: string) => {
      const code = value ?? savedBatch();
      const group = batches.find(b=>b.tutorialGroup===code||b.practicalBatch===code);
      if (group) { setBatch(group.tutorialGroup); setUndo(null); setMessage(''); }
    };
    const onBatch = (e: Event) => sync((e as CustomEvent<string>).detail);
    const onStorage = () => sync();
    sync();
    window.addEventListener(BATCH_EVENT, onBatch);
    window.addEventListener('storage', onStorage);
    const timer=setInterval(()=>setToday(indiaDate()),30000);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener(BATCH_EVENT, onBatch);
      window.removeEventListener('storage', onStorage);
      if(toastTimer.current) clearTimeout(toastTimer.current);
    };
  },[batches]);

  function notify(text:string, undoState:Undo|null=null) {
    if(toastTimer.current) clearTimeout(toastTimer.current);
    setMessage(text);
    setUndo(undoState);
    setToastKey(k=>k+1);
    toastTimer.current=setTimeout(()=>{
      setMessage('');
      setUndo(null);
    },4200);
  }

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
    lock.current=true;setBusy(true);
    try{await action();}catch{notify('Could not save this change. Check your connection or sign in again.');}
    finally{lock.current=false;setBusy(false);}
  }

  async function persist(before:RecordItem|null, after:RecordItem|null, isUndo=false) {
    const id=(after??before)!.id;
    await run(async()=>{
      if(after) await saveRecord(after); else await removeRecord(id);
      setRecords(old=>[...old.filter(r=>r.id!==id),...(after?[after]:[])]);
      setEdit(null);
      if(after?.extra) setDay(after.day);
      notify(isUndo?'Change undone.':`Marked ${after?.code ?? 'class'} ${after?.status ?? 'as unmarked'}.`, isUndo?null:{before,after});
    });
  }

  function previous(id:string){return records.find(r=>r.id===id)??null;}

  const overall=summary(own.filter(r=>r.extra||!events[r.day]),target);
  const overallPct=overall.percent??0;
  const ringR=24;
  const ringC=2*Math.PI*ringR;
  const ringOffset=ringC-(Math.min(100,Math.max(0,overallPct))/100)*ringC;
  const overallGood=overall.percent===null || overall.percent>=target;
  const overallLevel=level(overall.percent,target);

  return (
    <>
      <div className="desk-lead">
      <section className="cover">
        <div>
          <p className="cover-date">{batch ? `Weighted tracker · ${batch}` : 'Weighted · Lec 1 · Lab 2 · Tut 0.5'}</p>
          <h1>Attendance</h1>
        </div>
        {batch && (
          <button
            type="button"
            className="extra-btn db-tap"
            disabled={busy}
            onClick={()=>setEdit({
              id:'extra-'+crypto.randomUUID(),
              batch,
              code:subjects.keys().next().value??'',
              kind:'Lecture',
              day,
              start_time:'17:20',
              extra:true,
              status:null,
            })}
          >+ Extra class</button>
        )}
      </section>

      {group && (
        <>
          {day===today
            ? <HolidayNotice date={today}/>
            : events[day] && <p className="holiday-alert">{day} — {events[day].reason}</p>
          }

          <section className="summary-card db-card-pop" aria-label="Overall attendance">
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" style={{flexShrink:0}}>
              <circle cx="32" cy="32" r={ringR} fill="none" stroke="var(--rule)" strokeWidth="6"/>
              <circle
                className="db-ring-arc"
                cx="32"
                cy="32"
                r={ringR}
                fill="none"
                stroke={`var(--level-${overallLevel.name})`}
                strokeWidth="6"
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
              />
              <text
                x="32"
                y="36"
                textAnchor="middle"
                fill="var(--ink)"
                style={{fontFamily:'var(--mono)',fontSize:'12px',fontWeight:700}}
              >
                {overall.percent===null?'—':Math.round(overallPct)+'%'}
              </text>
            </svg>
            <div className="summary-info">
              <span className={`level-badge ${overallLevel.name}`}>{overallLevel.label}</span>
              <p className="summary-title">
                {overall.percent===null
                  ? 'Start marking classes'
                  : overallGood
                    ? `On track for ${target}% target`
                    : `Below ${target}% target`}
              </p>
              <p className="summary-sub">
                {formatUnits(overall.attended)} / {formatUnits(overall.total)} pts weighted
              </p>
              <div className="meter">
                <div
                  className={`meter-fill db-bar-fill ${overallLevel.name}`}
                  style={{transform:`scaleX(${Math.min(1,overallPct/100)})`}}
                />
                <div className="meter-target" style={{left:`${target}%`}} title={`${target}% goal`}/>
              </div>
            </div>
          </section>
        </>
      )}
      {account}
      </div>

      <div className="desk-main">
      {!group && (
        <div className="empty">Pick your batch from the chip in the top bar to start tracking.</div>
      )}

      {group && (
        <>
          <h2 className="timeline-title">Class register</h2>
          <div className="day-tools">
            <label>
              Date
              <input
                type="date"
                value={day}
                onChange={e=>{if(e.target.value){setDay(e.target.value);setEdit(null);}}}
              />
            </label>
            <label>
              Target (%)
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                required
                value={draftTarget}
                onChange={e=>setDraftTarget(e.target.value)}
                onBlur={()=>{
                  const n=Number(draftTarget);
                  if(!Number.isInteger(n)||n<1||n>100||n===target){setDraftTarget(String(target));return;}
                  run(async()=>{
                    await saveTarget(n);
                    setTarget(n);
                    notify('Target saved.');
                  });
                }}
              />
            </label>
          </div>

          <div className="space-block">
            <h2 className="block-label">Mark {weekday(day)} classes</h2>
            {!entries.length && !events[day] && (
              <div className="empty">No classes scheduled for this date.</div>
            )}
            <div className="att-list">
              {entries.map((row,idx)=>(
                <article
                  className="att-row mark-row db-stagger"
                  style={{'--i':idx} as CSSProperties}
                  key={row.id}
                >
                  <div className="att-row-head">
                    <div>
                      <small>{row.start_time} · {row.code}{row.extra?' · Extra':''} · {weightLabel(row.kind)}</small>
                      <h3>{subjects.get(row.code) ?? row.code}</h3>
                    </div>
                  </div>
                  <div className="marks">
                    {statuses.map(s=>{
                      const active=row.status===s;
                      const col=statusColors(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          disabled={busy||day>today}
                          className={'mark db-tap '+s}
                          aria-pressed={active}
                          style={active?{background:col.bg,color:col.fg,borderColor:col.bd}:undefined}
                          onClick={()=>persist(previous(row.id),{...row,status:s})}
                        >{markLabel(s)}</button>
                      );
                    })}
                  </div>
                  {(row.status || row.extra) && (
                    <div className="row-links">
                      {row.status && (
                        <button
                          type="button"
                          className="text-button"
                          disabled={busy}
                          onClick={()=>persist(previous(row.id),row.extra?{...row,status:null}:null)}
                        >Clear mark</button>
                      )}
                      {row.extra && (
                        <>
                          <button type="button" className="text-button" disabled={busy} onClick={()=>setEdit({...row})}>Edit</button>
                          <button type="button" className="text-button" disabled={busy} onClick={()=>persist(row,null)}>Remove</button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="space-block">
            <h2 className="block-label">Subject breakdown ({target}% marker)</h2>
            <div className="att-list">
              {Array.from(subjects,([code,name],idx)=>{
                const stat=summary(own.filter(r=>r.code===code && (r.extra || !events[r.day])),target);
                const state=level(stat.percent,target);
                return (
                  <article
                    key={code}
                    className="att-row stat-row db-stagger"
                    style={{'--i':idx} as CSSProperties}
                  >
                    <div className="att-row-head">
                      <div>
                        <small>{code}</small>
                        <h3>{name}</h3>
                      </div>
                      <span className="att-score">
                        <span className="att-pct">{stat.percent===null?'—':stat.percent.toFixed(0)+'%'}</span>
                        <span className={`level-badge ${state.name}`}>{state.label}</span>
                      </span>
                    </div>
                    <div className="meter">
                      <div
                        className={`meter-fill db-bar-fill ${state.name}`}
                        style={{transform:`scaleX(${Math.min(1,(stat.percent??0)/100)})`}}
                      />
                      <div className="meter-target" style={{left:`${target}%`}}/>
                    </div>
                    <p>{statuses.map(s=>formatUnits(stat.counts[s])+' '+s).join(' / ')}</p>
                    <p>
                      {stat.percent===null
                        ? 'No marks yet'
                        : stat.remaining===null
                          ? '100% is unreachable with an absence.'
                          : stat.remaining===0
                            ? stat.safeToSkip>0
                              ? `Target reached. Safe to miss ${formatUnits(stat.safeToSkip)} ${stat.safeToSkip===1?'pt':'pts'} (${unitHint(stat.safeToSkip)}).`
                              : 'Target reached.'
                            : `Attend ${formatUnits(stat.remaining)} more ${stat.remaining===1?'pt':'pts'} for ${target}% (${unitHint(stat.remaining)}).`}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}
      </div>

      {edit && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={previous(edit.id)?'Edit extra class':'Add extra class'}
          onClick={e=>{if(e.target===e.currentTarget)setEdit(null);}}
        >
          <form
            className="sheet-panel extra-form"
            onSubmit={e=>{e.preventDefault();persist(previous(edit.id),edit);}}
          >
            <div className="sheet-handle" aria-hidden="true"/>
            <div className="sheet-head">
              <h2>{previous(edit.id)?'Edit extra class':'Add extra class'}</h2>
              <span className="weight-pill">{weightLabel(edit.kind)}</span>
            </div>

            <label>
              Subject
              <select value={edit.code} onChange={e=>setEdit({...edit,code:e.target.value})}>
                {Array.from(subjects,([code,name])=>(
                  <option key={code} value={code}>{code} — {name}</option>
                ))}
              </select>
            </label>

            <div className="extra-grid-2">
              <label>
                Class type
                <select value={edit.kind} onChange={e=>setEdit({...edit,kind:e.target.value})}>
                  {['Lecture','Tutorial','Practical'].map(k=>(
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Start time (IST)
                <input
                  required
                  type="time"
                  value={edit.start_time}
                  onChange={e=>setEdit({...edit,start_time:e.target.value})}
                />
              </label>
            </div>

            <div className="extra-grid-2">
              <label>
                Date
                <input
                  type="date"
                  required
                  value={edit.day}
                  onChange={e=>setEdit({...edit,day:e.target.value,status:e.target.value>today?null:edit.status})}
                />
              </label>
              <label>
                Attendance
                <select
                  disabled={edit.day>today}
                  value={edit.status??''}
                  onChange={e=>setEdit({...edit,status:(e.target.value||null) as Status|null})}
                >
                  <option value="">Unmarked</option>
                  {statuses.map(s=><option key={s}>{s}</option>)}
                </select>
              </label>
            </div>

            <div className="extra-actions">
              <button type="button" className="db-tap" onClick={()=>setEdit(null)}>Cancel</button>
              <button type="submit" className="db-tap" disabled={busy}>Save class</button>
            </div>
          </form>
        </div>
      )}

      {message && (
        <div className="toast-slot" role="status" aria-live="polite">
          <div className="toast-pill" key={toastKey}>
            <span>{message}</span>
            {undo && (
              <button
                type="button"
                disabled={busy}
                onClick={()=>persist(undo.after,undo.before,true)}
              >Undo</button>
            )}
            <span className="toast-drain" aria-hidden="true"/>
          </div>
        </div>
      )}
    </>
  );
}
