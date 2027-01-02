"""Restyle the Attend tab. Run once from the project folder: python3 restyle_attend.py"""
from pathlib import Path
if 'attendance-page' in Path('app/attendance/page.tsx').read_text():
    raise SystemExit('Already applied. Nothing changed.')
pending={}
def read(f): return pending.get(f, Path(f).read_text())
def sub(f,a,b):
    s=read(f)
    if s.count(a)!=1: raise SystemExit(f'{f} differs from the expected code. Nothing changed.')
    pending[f]=s.replace(a,b)
t='app/attendance/tracker.tsx'
sub(t,"export default function Tracker({batches,initial,initialTarget,today:initialDay}:{","export default function Tracker({batches,initial,initialTarget,today:initialDay,account}:{")
sub(t,"batches:Batch[]; initial:RecordItem[]; initialTarget:number; today:string;\n}","batches:Batch[]; initial:RecordItem[]; initialTarget:number; today:string; account?:ReactNode;\n}")
sub(t,"import {type CSSProperties,useEffect,","import {type CSSProperties,type ReactNode,useEffect,")
sub(t,"""      )}
      </div>

      <div className="desk-main">""","""      )}
      {account}
      </div>

      <div className="desk-main">""")
sub(t,"""          <div className="day-tools">""","""          <h2 className="timeline-title">Class register</h2>
          <div className="day-tools">""")
p='app/attendance/page.tsx'
sub(p,'<div className="app-shell">','<div className="app-shell landscape-timetable attendance-page">')
sub(p,'<main className="sheet attendance">','<main className="sheet timeline-sheet attendance">')
s=read(p)
a=s.index("        {user ? (");b=s.index("      </main>")
new='''        {user && !failed ? (
          <Tracker batches={batches} initial={records} initialTarget={target} today={indiaDate()}
            account={
              <div className="account">
                <span>{user.email}</span>
                <form action="/auth/logout" method="post">
                  <button type="submit">Sign out</button>
                </form>
              </div>
            }/>
        ) : (
          <div className="desk-main attendance-solo">
            <section className="cover">
              <div>
                <p className="cover-date">Weighted · Lec 1 · Lab 2 · Tut 0.5</p>
                <h1>Attendance</h1>
              </div>
            </section>
            {user ? (
              <p role="alert">Attendance could not load. Refresh to try again.</p>
            ) : (
              <section className="signin-card">
                <p>Use your Google account to keep a private attendance record. Lectures count 1, labs count 2, and tutorials count 0.5.</p>
                {(await searchParams).signin === 'failed' && (
                  <p role="alert">Sign-in failed. Try your verified Google account.</p>
                )}
                {configured()
                  ? <a className="primary db-tap" href="/auth/login">Continue with Google</a>
                  : <p>Google sign-in is awaiting Supabase setup.</p>}
              </section>
            )}
          </div>
        )}
'''
pending[p]=(s[:a]+new+s[b:])
pending['app/globals.css']=read('app/globals.css')+('''
/* Attendance tab: same two-panel layout as Today and Week */
.attendance-page .att-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 10px; }
.attendance-page .att-row { min-width: 0; }
.attendance-page .day-tools { flex-wrap: wrap; }
.attendance-page .attendance-solo { grid-column: 1 / -1; }
.attendance-page .account { flex-wrap: wrap; overflow-wrap: anywhere; }
@media (min-width: 640px) {
  .attendance-page .cover h1 { font-size: clamp(28px, 3.6vw, 38px); }
}
''')
for f,s in pending.items(): Path(f).write_text(s)
print('Attend tab restyled.')
