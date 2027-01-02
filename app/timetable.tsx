'use client';
import {type CSSProperties,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {MapPin,NotebookPen} from 'lucide-react';
import {classWeight,formatUnits,type RecordItem,type Status} from '../lib/attendance';
import {events,indiaDate,shiftDate,weekday} from '../lib/calendar';
import {removeRecord,saveRecord} from './attendance/actions';
import BatchSwitcher,{BATCH_EVENT,savedBatch,type BatchOption} from './batch-switcher';
import {subjectColor} from './subject-color';
import {downloadTimetable} from './timetable-png';
import BottomNav from './bottom-nav';
import HolidayNotice from './holiday-notice';
import NowNext, {type Session} from './now-next';
import ThemeToggle from './theme-toggle';

type Batch = BatchOption & {sessions:Session[]};
type Toast = {text:string; undo?:() => void};

const weekdays = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const shortDay: Record<string,string> = {Monday:'Mon',Tuesday:'Tue',Wednesday:'Wed',Thursday:'Thu',Friday:'Fri'};
const typeShort: Record<string,string> = {Lecture:'Lec',Practical:'Lab',Tutorial:'Tut'};

const dateText = (date:Date, zone:string, options:Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB',{timeZone:zone,...options}).format(date);

const toMinutes = (time:string) => {
  const [h,m] = time.split(':').map(Number);
  return h * 60 + m;
};

const formatGap = (mins:number) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m} min`;
};

const formatWeight = (kind:string) => {
  const w = classWeight(kind);
  return `${formatUnits(w)} ${w === 1 ? 'pt' : 'pts'}`;
};

const statusColors = (status:Status) => {
  if (status === 'Present') return {bg:'#d6ecd0', fg:'#1e4617', bd:'#7eb672'};
  if (status === 'Absent') return {bg:'#f8d6db', fg:'#781f2c', bd:'#d27c89'};
  if (status === 'Proxy') return {bg:'#ffebb8', fg:'#624200', bd:'#d4a63a'};
  return {bg:'#dde5e9', fg:'#324856', bd:'#93a6b2'};
};

export default function Timetable({batches,timezone,records,author}:{
  batches:Batch[]; timezone:string; records:RecordItem[]; author:boolean;
}) {
  const [id,setId] = useState('');
  const [week,setWeek] = useState(false);
  const [focusDay,setFocusDay] = useState('Monday');
  const [expandedKey,setExpandedKey] = useState<string|null>(null);
  const [now,setNow] = useState<Date|null>(null);
  const [marks,setMarks] = useState<RecordItem[]>(records);
  const [toast,setToast] = useState<Toast|null>(null);
  const [toastKey,setToastKey] = useState(0);
  const [slide,setSlide] = useState(1);
  const [busy,setBusy] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>|null>(null);

  useEffect(() => {
    setId(savedBatch());
    const onBatch = (event: Event) => {
      const value = (event as CustomEvent<string>).detail;
      setId(value);
      setExpandedKey(null);
      showToast(`Switched to ${value}`);
    };
    window.addEventListener(BATCH_EVENT, onBatch);
    window.addEventListener('storage', onBatch);
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'week') setWeek(true);
    const override = params.get('now') ?? '';
    const timestamp = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(override)
      ? Date.parse(override + ':00+05:30') : NaN;
    const offset = Number.isFinite(timestamp) ? timestamp - Date.now() : 0;
    function tick() {
      const minute = Math.floor((Date.now() + offset) / 60000) * 60000;
      setNow(previous => previous?.getTime() === minute ? previous : new Date(minute));
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      window.removeEventListener(BATCH_EVENT, onBatch);
      window.removeEventListener('storage', onBatch);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function showToast(text: string, undo?: () => void) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({text, undo});
    setToastKey(k => k + 1);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  }

  const batch = batches.find(b => b.tutorialGroup === id);
  const today = now ? dateText(now,timezone,{weekday:'long'}) : '';
  const date = now ? indiaDate(now) : '';
  const currentTime = now ? dateText(now,timezone,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}) : '';
  const currentMinute = currentTime ? toMinutes(currentTime) : -1;
  const monday = date ? shiftDate(date,-((['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].indexOf(weekday(date))))) : '';

  useEffect(() => {
    if (weekdays.includes(today)) setFocusDay(today);
  }, [today]);

  async function quickMark(session: Session) {
    if (busy || !batch || !date) return;
    const recordId = [batch.tutorialGroup,date,session.start].join('/');
    const before = marks.find(r => r.id === recordId) ?? null;
    const after: RecordItem = {
      id: recordId,
      batch: batch.tutorialGroup,
      day: date,
      start_time: session.start,
      code: session.code,
      kind: session.type,
      extra: false,
      status: 'Present',
    };
    setBusy(true);
    try {
      await saveRecord(after);
      setMarks(old => [...old.filter(r => r.id !== recordId), after]);
      showToast(`Marked ${session.code} Present`, async () => {
        try {
          if (before) await saveRecord(before);
          else await removeRecord(recordId);
          setMarks(old => [...old.filter(r => r.id !== recordId), ...(before ? [before] : [])]);
          showToast('Change undone.');
        } catch { showToast('Could not undo. Check your connection.'); }
      });
    } catch {
      showToast('Could not save. Sign in with Google to mark attendance.');
    } finally { setBusy(false); }
  }

  function renderRows(sessions: Session[], day: string, animate: boolean) {
    const isTodaySection = !week && day === today;
    const live = day === today && (!week || focusDate === date);
    const nowIndex = live ? sessions.findIndex(s => toMinutes(s.end) > currentMinute) : -1;
    const nowLine = <div className="now-line"><span>Now · {currentTime}</span></div>;
    return (
      <div className="rows-stack class-timeline">
        {sessions.map((s, sIdx) => {
          const startM = toMinutes(s.start);
          const endM = toMinutes(s.end);
          const dur = endM - startM;
          const isDouble = dur >= 90;
          const isPast = live && currentMinute >= endM;
          const isNow = live && currentMinute >= startM && currentMinute < endM;
          const rowPct = isNow ? Math.min(100, Math.max(0, ((currentMinute - startM) / dur) * 100)) : 0;
          const rowKey = `${id}-${day}-${s.start}`;
          const isOpen = expandedKey === rowKey;
          const prevEnd = sIdx > 0 ? toMinutes(sessions[sIdx - 1].end) : -1;
          const gap = prevEnd > 0 ? startM - prevEnd : 0;
          const mark = isTodaySection
            ? marks.find(r => r.id === [id,date,s.start].join('/'))?.status ?? null
            : null;
          const markStyle = mark ? statusColors(mark) : null;

          return (
            <div key={rowKey} className="rows-stack">
              {gap > 0 && (
                <div className="free-gap">
                  <span>Free · {formatGap(gap)}</span>
                </div>
              )}
              {sIdx === nowIndex && nowLine}
              <article
                className={`row-card ${s.type.toLowerCase()}${isDouble ? ' is-double' : ''}${isNow ? ' is-now' : ''}${isPast ? ' is-past' : ''}${isOpen ? ' is-open' : ''}${animate ? ' db-stagger' : ''}`}
                style={{'--i': sIdx, '--subject-accent': subjectColor(s.code)} as CSSProperties}
              >
                <button
                  type="button"
                  className="row-trigger db-tap"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedKey(isOpen ? null : rowKey)}
                >
                  <div className="time-rail">
                    <strong>{s.start}</strong>
                    <small>{s.end}</small>
                  </div>
                  <div className="spine" aria-hidden="true">
                    <div className="spine-base"/>
                    {isNow && <div className="spine-live" style={{height: `${rowPct}%`}}/>}
                  </div>
                  <div className="classinfo">
                    <div className="meta">
                      <span className="type-pill" title={s.type}>{typeShort[s.type] ?? s.type}</span>
                      <span className="code-text">{s.code}</span>
                      {isDouble && <span>· 2 slots</span>}
                      {mark && markStyle
                        ? <span
                            className="mark-pill"
                            style={{background:markStyle.bg, color:markStyle.fg}}
                          >{mark === 'Cancelled' ? 'Cancel' : mark}</span>
                        : isPast && <span className="done-tag">✓ Done</span>}
                    </div>
                    <h3>{s.subject}</h3>
                    <div className="class-foot">
                      <span className="room-text"><MapPin size={12} aria-hidden="true"/>{s.room || 'Room unconfirmed'}</span>
                      <span>{dur} min</span>
                    </div>
                  </div>
                </button>
                <div className="db-collapse" data-open={isOpen} inert={!isOpen}>
                  <div>
                    <div className="row-drawer">
                      <span>
                        {isDouble ? 'Combined 2-slot lab session' : 'Single 50-minute slot'} · Attendance weight: <strong>{formatWeight(s.type)}</strong>
                      </span>
                      {author ? (
                        <button
                          type="button"
                          className="quick-mark db-tap"
                          disabled={busy}
                          onClick={() => quickMark(s)}
                        >Quick mark Present</button>
                      ) : (
                        <Link href="/attendance" className="quick-mark db-tap">Quick mark Present</Link>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            </div>
          );
        })}
        {live && sessions.length > 0 && nowIndex === -1 && nowLine}
      </div>
    );
  }

  // First class on the next teaching day, skipping holidays.
  const nextClass = (() => {
    if (!batch || !date) return null;
    for (let i = 1; i <= 14; i++) {
      const day = shiftDate(date, i);
      const first = events[day] ? undefined : batch.sessions.find(s => s.day === weekday(day));
      if (first) return {...first, date: day};
    }
    return null;
  })();

  const singleDaySessions = batch && week
    ? batch.sessions.filter(s => s.day === focusDay)
    : [];
  const dayIndex = Math.max(0, weekdays.indexOf(focusDay));
  const focusDate = week && monday ? shiftDate(monday, dayIndex) : '';
  const focusClosure = focusDate ? events[focusDate] : null;

  return (
    <div className="app-shell landscape-timetable">
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-badge" aria-hidden="true"><NotebookPen size={16}/></span>
          Daybook
        </Link>
        <div className="topbar-actions">
          <BatchSwitcher batches={batches}/>
          <ThemeToggle/>
        </div>
      </header>

      <main className="sheet timeline-sheet">
        <div className="desk-lead">
          <section className="cover">
            <div>
              <p className="cover-date">
                {now
                  ? `${dateText(now,timezone,{weekday:'long'})} · ${dateText(now,timezone,{day:'numeric',month:'short',year:'numeric'})}`
                  : 'Loading date…'}
              </p>
              <h1>{batch ? (week ? 'Week view' : 'Today') : 'My timetable'}</h1>
            </div>
            {currentTime && <span className="time-pill">{currentTime} IST</span>}
          </section>

          {date && <HolidayNotice date={date}/>}

          {batch && now && !events[date] && (
            <NowNext date={date} key={id} sessions={batch.sessions} day={today} time={currentTime}/>
          )}
        </div>

        <div className="desk-main">
        {batch && <div className="timeline-heading">
          <h2 className="timeline-title">Class timeline</h2>
          <button className="download-timetable" type="button" onClick={() =>
            downloadTimetable(batch.tutorialGroup, batch.sessions).catch(() => showToast('Could not download the timetable. Please try again.'))
          }>Download as PNG</button>
        </div>}
        {!batch && (
          <div className="empty">
            <span>Pick your batch from the chip in the top bar to see today and the week.</span>
            <button type="button" onClick={() => document.querySelector<HTMLButtonElement>('.batch-chip')?.click()}>
              Choose batch
            </button>
          </div>
        )}

        {batch && week && (
          <div className="pill-switch cols-5 accent-active" role="group" aria-label="Jump to weekday">
            <div
              className="pill-indicator accent"
              style={{transform: `translateX(${dayIndex * 100}%)`}}
              aria-hidden="true"
            />
            {weekdays.map(d => {
              const count = batch.sessions.filter(s => s.day === d).length;
              return (
                <button
                  key={d}
                  type="button"
                  className="day-pill-btn db-tap"
                  aria-pressed={focusDay === d}
                  onClick={() => { setSlide(weekdays.indexOf(d) >= dayIndex ? 1 : -1); setFocusDay(d); setExpandedKey(null); }}
                >
                  <span>{shortDay[d]}</span>
                  <small>{count}</small>
                </button>
              );
            })}
          </div>
        )}

        {batch && week && (
          <section className="schedule day-slide" key={id + focusDay} style={{'--dir': slide} as CSSProperties}>
            {focusClosure
              ? <div className="empty">{focusClosure.reason}</div>
              : singleDaySessions.length
                ? renderRows(singleDaySessions, focusDay, true)
                : <div className="empty">No classes scheduled for {focusDay}.</div>}
          </section>
        )}

        {batch && !week && (
          <section className="schedule" key={id + date}>
            {events[date]
              ? <div className="empty">{events[date].reason}</div>
              : (() => {
                  const sessions = batch.sessions.filter(s => s.day === today);
                  return (
                    <>
                      <div className="section-meta">
                        <strong>{today} schedule · {sessions.length} classes</strong>
                        <span>Tap row to expand</span>
                      </div>
                      {sessions.length
                        ? renderRows(sessions, today, true)
                        : <div className="empty empty-day">
                            <strong>No classes today</strong>
                            {nextClass && (
                              <div className="next-class">
                                <small>Next: {weekday(nextClass.date)} · {nextClass.start}</small>
                                <span>{nextClass.subject}</span>
                                <small>{nextClass.code} · {nextClass.type} · {nextClass.room || 'Room unconfirmed'}</small>
                              </div>
                            )}
                            <button type="button" onClick={() => setWeek(true)}>View the week →</button>
                          </div>}
                    </>
                  );
                })()}
          </section>
        )}
        </div>
      </main>

      <BottomNav mode="timetable" week={week} onSelectWeek={setWeek}/>

      {toast && (
        <div className="toast-slot" role="status" aria-live="polite">
          <div className="toast-pill" key={toastKey}>
            <span>{toast.text}</span>
            {toast.undo && (
              <button type="button" disabled={busy} onClick={toast.undo}>Undo</button>
            )}
            <span className="toast-drain" aria-hidden="true"/>
          </div>
        </div>
      )}
    </div>
  );
}
