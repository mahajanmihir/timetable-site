export const statuses=['Present','Absent','Proxy','Cancelled'] as const;
export type Status=typeof statuses[number];
export type RecordItem={id:string;batch:string;day:string;start_time:string;code:string;kind:string;extra:boolean;status:Status|null};
export function summary(records:RecordItem[],target:number) {
  const counts={Present:0,Absent:0,Proxy:0,Cancelled:0};
  for(const row of records) if(row.status) counts[row.status]++;
  const attended=counts.Present+counts.Proxy;
  const total=attended+counts.Absent;
  const remaining=target===100 ? (counts.Absent ? null : total ? 0 : 1)
    : total ? Math.max(0,Math.ceil((target*total-100*attended)/(100-target))) : 1;
  return {counts,percent:total ? 100*attended/total : null,remaining};
}
