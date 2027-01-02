import type {CSSProperties} from 'react';
import {Dial} from './meridian';
import {MapPin} from 'lucide-react';
import {events,shiftDate} from '../lib/calendar';
import {subjectTheme} from './subject-color';

export type Session = {day:string; start:string; end:string; code:string; subject:string; room:string|null; type:string};

const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function minutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function duration(total: number) {
  if (total <= 0) return 'now';
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(d || h ? `${m}m` : `${m} min`);
  return parts.join(' ');
}

export default function NowNext({sessions, day, time, date}: {
  date:string; sessions:Session[]; day:string; time:string;
}) {
  const minute = minutes(time);
  // The import has already joined consecutive slots of the same class.
  const current = sessions.find(s => s.day === day && minutes(s.start) <= minute && minute < minutes(s.end));
  const upcoming = sessions.map(session => {
    let daysAhead = (days.indexOf(session.day) - days.indexOf(day) + 7) % 7;
    if (!daysAhead && minutes(session.start) <= minute) daysAhead = 7;
    while (events[shiftDate(date, daysAhead)]) daysAhead += 7;
    const delta = daysAhead * 1440 + minutes(session.start) - minute;
    return {session, wait: delta > 0 ? delta : delta + 7 * 1440};
  }).sort((a,b) => a.wait - b.wait)[0];

  const featured = current ?? upcoming?.session;
  if (!featured) return null;

  const isNow = Boolean(current);
  const theme = subjectTheme(featured.code);
  const progress = current
    ? Math.min(1, Math.max(0, (minute - minutes(current.start)) / (minutes(current.end) - minutes(current.start))))
    : 0;
  const countdownText = current
    ? 'Ends in ' + duration(minutes(current.end) - minute)
    : upcoming ? 'Starts in ' + duration(upcoming.wait) : '';

  const cardVars = isNow ? {
    '--card-bg': theme.liveBg,
    '--card-ink': theme.liveInk,
    '--card-muted': theme.liveMuted,
    '--card-accent': theme.liveAccent,
  } as CSSProperties : undefined;

  return (
    <section
      key={[isNow ? 'now' : 'next', featured.day, featured.start].join('-')}
      aria-label="Now and next"
      className={`livecard db-card-pop${isNow ? ' is-now' : ''}`}
      style={cardVars}
    >
      <Dial day={day} minute={minute} sessions={sessions.filter(s => s.day === day)}/>
      <div className="livecard-top">
        <strong className="live-label">
          <span className="live-dot" aria-hidden="true"/>
          {isNow ? 'In class now' : 'Up next'}
        </strong>
        <span className="live-time-chip">{featured.start}–{featured.end}</span>
      </div>

      <div>
        <h3>
          {featured.subject}
          {isNow && <span className="sketch-underline" aria-hidden="true"/>}
        </h3>
        <p className="live-sub">
          {featured.code} · {featured.type}
        </p>
      </div>

      <div className="livecard-mid">
        <span className="room-chip">
          <MapPin size={12} aria-hidden="true"/>
          {featured.room || 'Room unconfirmed'}
        </span>
        <strong className="countdown-wrap">
          <span className="db-digit" key={minute}>{countdownText}</span>
        </strong>
      </div>

      {isNow && (
        <div className="live-progress">
          <div className="live-track">
            <div className="live-fill db-bar-fill" style={{transform: `scaleX(${progress})`}}/>
          </div>
          <div className="live-foot">
            <span>{Math.round(progress * 100)}% complete</span>
            {upcoming
              ? <span>Next: {upcoming.session.day === day ? upcoming.session.start : upcoming.session.day + ' ' + upcoming.session.start} {upcoming.session.code}</span>
              : <span>Last class today</span>}
          </div>
        </div>
      )}
    </section>
  );
}
