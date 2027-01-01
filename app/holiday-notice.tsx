import {events,holidayText,shiftDate} from '../lib/calendar';
export default function HolidayNotice({date}:{date:string}) {
  const upcoming=Object.keys(events).filter(d=>d>date).sort();
  return <section className="calendar-note" aria-label="Academic calendar">
    {events[date] && <p>{holidayText(date,'Today')}</p>}
    {events[shiftDate(date,1)] && <p>{holidayText(shiftDate(date,1),'Tomorrow')}</p>}
    {upcoming.length>0 && <details><summary>Upcoming holidays and breaks</summary><ul>{upcoming.map(d=>{
      const days=(Date.parse(d)-Date.parse(date))/86400000;
      return <li key={d}>{d} — {events[d].reason} <small>({days} {days===1?'day':'days'} away)</small></li>;
    })}</ul></details>}
  </section>;
}
