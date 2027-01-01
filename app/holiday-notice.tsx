import {ChevronDown} from 'lucide-react';
import {events,holidayText,shiftDate} from '../lib/calendar';

export default function HolidayNotice({date}:{date:string}) {
  const upcoming = Object.keys(events).filter(d => d > date).sort();
  const nextDays = upcoming.length ? Math.round((Date.parse(upcoming[0]) - Date.parse(date)) / 86400000) : null;

  return (
    <section className="calendar-note" aria-label="Academic calendar">
      {events[date] && <p className="holiday-alert">{holidayText(date,'Today')}</p>}
      {events[shiftDate(date,1)] && <p className="holiday-alert">{holidayText(shiftDate(date,1),'Tomorrow')}</p>}
      {upcoming.length > 0 && (
        <details className="holiday-card">
          <summary>
            <span className="holiday-summary-left">
              <span className="holiday-dot" aria-hidden="true"/>
              <span>Next holiday in {nextDays} {nextDays === 1 ? 'day' : 'days'}</span>
            </span>
            <ChevronDown size={14} className="holiday-chev" aria-hidden="true"/>
          </summary>
          <ul className="holiday-list">
            {upcoming.map(d => {
              const days = Math.round((Date.parse(d) - Date.parse(date)) / 86400000);
              return (
                <li key={d}>
                  <strong>{d}</strong> — {events[d].reason} ({days} {days === 1 ? 'day' : 'days'} away)
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
