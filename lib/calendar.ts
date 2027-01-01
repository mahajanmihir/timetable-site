import calendar from '../data/calendar.json';
export const events: Record<string,{kind:string;reason:string}> = calendar;
export function indiaDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
// UTC here represents a calendar date, rather than a user's local instant.
export function shiftDate(date:string, days:number) {
  const d = new Date(date+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
export function weekday(date:string) {
  return new Intl.DateTimeFormat('en-GB',{weekday:'long',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
}
export function holidayText(date:string, when:string) {
  const e=events[date];
  if (!e) return '';
  return e.kind==='holiday' ? when+' is a holiday — '+e.reason : when+' — '+e.reason;
}
