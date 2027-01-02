"""Now line, motion, calmer phone background, empty days, attendance status.
Run once from the project folder: python3 polish_ui.py"""
from pathlib import Path
T, A, C, S = ('app/timetable.tsx', 'app/attendance/tracker.tsx', 'app/globals.css', 'tests/timetable.spec.ts')
if 'now-line' in Path(T).read_text():
    raise SystemExit('Already applied. Nothing changed.')
pending = {}
def read(f): return pending.get(f, Path(f).read_text())
def sub(f, a, b):
    s = read(f)
    if s.count(a) != 1:
        raise SystemExit(f'{f} differs from the expected code. Nothing changed.')
    pending[f] = s.replace(a, b)

# Now line, and finished classes faded (also on today's tab in Week view)
sub(T, "  const [toastKey,setToastKey] = useState(0);\n", "  const [toastKey,setToastKey] = useState(0);\n  const [slide,setSlide] = useState(1);\n")
sub(T, "    return (\n      <div className=\"rows-stack class-timeline\">\n",
"""    const live = day === today && (!week || focusDate === date);
    const nowIndex = live ? sessions.findIndex(s => toMinutes(s.end) > currentMinute) : -1;
    const nowLine = <div className="now-line"><span>Now · {currentTime}</span></div>;
    return (
      <div className="rows-stack class-timeline">
""")
sub(T, "const isPast = isTodaySection && currentMinute >= endM;", "const isPast = live && currentMinute >= endM;")
sub(T, "const isNow = isTodaySection && currentMinute >= startM && currentMinute < endM;", "const isNow = live && currentMinute >= startM && currentMinute < endM;")
sub(T, "              )}\n              <article\n", "              )}\n              {sIdx === nowIndex && nowLine}\n              <article\n")
sub(T, "          );\n        })}\n      </div>\n    );\n  }\n",
"          );\n        })}\n        {live && sessions.length > 0 && nowIndex === -1 && nowLine}\n      </div>\n    );\n  }\n")

# Slide the list in the direction of the chosen day
sub(T, "onClick={() => { setFocusDay(d); setExpandedKey(null); }}",
"onClick={() => { setSlide(weekdays.indexOf(d) >= dayIndex ? 1 : -1); setFocusDay(d); setExpandedKey(null); }}")
sub(T, "<section className=\"schedule\" key={id + focusDay}>",
"<section className=\"schedule day-slide\" key={id + focusDay} style={{'--dir': slide} as CSSProperties}>")

# Friendlier empty days, with the next class
sub(T, "  const singleDaySessions = batch && week\n",
"""  // First class on the next teaching day, skipping holidays.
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
""")
sub(T, """                        : <div className="empty">
                            <span>No classes scheduled for {today}.</span>
""", """                        : <div className="empty empty-day">
                            <strong>No classes today</strong>
                            {nextClass && (
                              <div className="next-class">
                                <small>Next: {weekday(nextClass.date)} · {nextClass.start}</small>
                                <span>{nextClass.subject}</span>
                                <small>{nextClass.code} · {nextClass.type} · {nextClass.room || 'Room unconfirmed'}</small>
                              </div>
                            )}
""")
sub(S, "getByText('No classes scheduled for Saturday.')", "getByText('No classes today')")

# Green, amber or red attendance, always with words
sub(A, "const markLabel = (status:Status)",
"""const level = (percent:number|null, target:number) =>
  percent===null ? {name:'none',label:'No marks'}
  : percent<target ? {name:'low',label:'Below target'}
  : percent<target+5 ? {name:'near',label:'Close to target'}
  : {name:'safe',label:'Safe'};

const markLabel = (status:Status)""")
sub(A, "  const overallGood=overall.percent===null || overall.percent>=target;\n",
"""  const overallGood=overall.percent===null || overall.percent>=target;
  const overallLevel=level(overall.percent,target);
""")
sub(A, "stroke={overallGood?'var(--lab)':'var(--pencil)'}", "stroke={`var(--level-${overallLevel.name})`}")
sub(A, """            <div className="summary-info">
""", """            <div className="summary-info">
              <span className={`level-badge ${overallLevel.name}`}>{overallLevel.label}</span>
""")
sub(A, "className={`meter-fill db-bar-fill${overallGood?'':' is-low'}`}", "className={`meter-fill db-bar-fill ${overallLevel.name}`}")
sub(A, "const isGood=stat.percent===null || stat.percent>=target;", "const state=level(stat.percent,target);")
sub(A, """                      <span className={`att-pct${isGood?'':' is-low'}`}>
                        {stat.percent===null?'—':stat.percent.toFixed(0)+'%'}
                      </span>""", """                      <span className="att-score">
                        <span className="att-pct">{stat.percent===null?'—':stat.percent.toFixed(0)+'%'}</span>
                        <span className={`level-badge ${state.name}`}>{state.label}</span>
                      </span>""")
sub(A, "className={`meter-fill db-bar-fill${isGood?'':' is-low'}`}", "className={`meter-fill db-bar-fill ${state.name}`}")

pending[C] = read(C) + """
/* Now line and finished classes */
.now-line { display: flex; align-items: center; gap: 8px; color: var(--pencil); font: 700 11px var(--mono); }
.now-line::before, .now-line::after { content: ""; height: 2px; background: var(--pencil); border-radius: 2px; }
.now-line::before { width: 14px; }
.now-line::after { flex: 1; }
.row-card.is-past:not(.is-open) { opacity: 0.48; }

/* Empty day */
.empty.empty-day { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.empty-day strong { font-size: 20px; color: var(--ink); }
.next-class { display: flex; flex-direction: column; gap: 3px; width: 100%; padding: 12px; border: 1px solid var(--rule); border-radius: 14px; }
.next-class span { color: var(--ink); font-weight: 650; }

/* Attendance status */
:root { --level-safe: #3f9a5c; --level-near: #d08a12; --level-low: #cf4455; --level-none: var(--rule); }
.level-badge { align-self: flex-start; display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
.level-badge.safe { background: #d6ecd0; color: #1e4617; }
.level-badge.near { background: #ffebb8; color: #624200; }
.level-badge.low { background: #f8d6db; color: #781f2c; }
.level-badge.none { border: 1px solid var(--rule); color: var(--quiet); }
.att-score { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.att-score .level-badge { align-self: flex-end; }
.meter-fill.safe { background: var(--level-safe); }
.meter-fill.near { background: var(--level-near); }
.meter-fill.low { background: var(--level-low); }

/* Calmer landscape on phones */
@media (max-width: 639px) {
  body:has(.landscape-timetable)::before {
    background: linear-gradient(rgb(8 16 14 / .5), rgb(8 16 14 / .5)), #315a70 url("/daybook-landscape.png") center 51% / cover no-repeat;
  }
}

/* Gentle motion, off when the device asks for reduced motion */
@media (prefers-reduced-motion: no-preference) {
  .day-slide { animation: day-slide .24s ease-out; }
  .db-ring-arc { animation: ring-fill .7s ease-out; transition: stroke-dashoffset .5s ease, stroke .3s; }
  @keyframes day-slide { from { opacity: 0; transform: translateX(calc(var(--dir, 1) * 24px)); } }
  @keyframes ring-fill { from { stroke-dashoffset: 150.8px; } }
}
"""
for f, s in pending.items():
    Path(f).write_text(s)
print('Done. Five UI changes applied.')
