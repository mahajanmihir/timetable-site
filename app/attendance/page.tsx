import Link from 'next/link';
import {NotebookPen} from 'lucide-react';
import {configured,student} from '../../lib/supabase';
import {indiaDate} from '../../lib/calendar';
import type {RecordItem} from '../../lib/attendance';
import BatchSwitcher from '../batch-switcher';
import BottomNav from '../bottom-nav';
import ThemeToggle from '../theme-toggle';
import Tracker from './tracker';
import data from '../../data/timetable.json';

export const dynamic='force-dynamic';

export default async function Attendance({searchParams}:{searchParams:Promise<{signin?:string}>}) {
  const auth = configured() ? await student() : null;
  const user = auth?.user;
  let records: RecordItem[] = [];
  let target = 75;
  let failed = false;

  if (user) {
    for (let from = 0; ; from += 500) {
      const {data:rows, error} = await auth.db
        .from('daybook_records')
        .select('id,batch,day,start_time,code,kind,extra,status')
        .eq('owner', user.id)
        .order('id')
        .range(from, from + 499);
      if (error) { failed = true; break; }
      records = records.concat(rows as RecordItem[]);
      if (rows.length < 500) break;
    }
    const result = await auth.db.from('daybook_targets').select('target').eq('owner', user.id).maybeSingle();
    failed ||= Boolean(result.error);
    target = result.data?.target ?? 75;
  }

  const batches = data.batches.map(({lectureGroup, tutorialGroup, practicalBatch, sessions}) => ({
    lectureGroup, tutorialGroup, practicalBatch,
    sessions: sessions.map(({sourceCells, ...session}) => session),
  }));

  return (
    <div className="app-shell landscape-timetable attendance-page">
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

      <main className="sheet timeline-sheet attendance">
        {user && !failed ? (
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
      </main>

      <BottomNav mode="attendance"/>
    </div>
  );
}
