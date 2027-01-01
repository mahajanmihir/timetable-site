'use client';
import Link from 'next/link';
import {CalendarDays,CheckCircle2,Clock3} from 'lucide-react';

type TimetableNavProps = {
  mode: 'timetable';
  week: boolean;
  onSelectWeek: (week: boolean) => void;
};

type AttendanceNavProps = {
  mode: 'attendance';
};

export default function BottomNav(props: TimetableNavProps | AttendanceNavProps) {
  const activeIndex = props.mode === 'attendance' ? 2 : props.week ? 1 : 0;

  return (
    <div className="bottom-nav-wrap">
      <nav aria-label="Main navigation" className="pill-switch cols-3 bottom-nav">
        <div
          className="pill-indicator"
          style={{transform: `translateX(${activeIndex * 100}%)`}}
          aria-hidden="true"
        />
        {props.mode === 'timetable' ? (
          <>
            <button
              type="button"
              className="db-tap"
              aria-pressed={!props.week}
              onClick={() => props.onSelectWeek(false)}
            >
              <Clock3 size={14} aria-hidden="true"/>
              Today
            </button>
            <button
              type="button"
              className="db-tap"
              aria-pressed={props.week}
              onClick={() => props.onSelectWeek(true)}
            >
              <CalendarDays size={14} aria-hidden="true"/>
              Week
            </button>
            <Link className="db-tap" href="/attendance">
              <CheckCircle2 size={14} aria-hidden="true"/>
              Attend
            </Link>
          </>
        ) : (
          <>
            <Link className="db-tap" href="/">
              <Clock3 size={14} aria-hidden="true"/>
              Today
            </Link>
            <Link className="db-tap" href="/?view=week">
              <CalendarDays size={14} aria-hidden="true"/>
              Week
            </Link>
            <Link className="db-tap" href="/attendance" aria-current="page">
              <CheckCircle2 size={14} aria-hidden="true"/>
              Attend
            </Link>
          </>
        )}
      </nav>
    </div>
  );
}
