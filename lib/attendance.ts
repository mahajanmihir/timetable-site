export const statuses=['Present','Absent','Proxy','Cancelled'] as const;
export type Status=typeof statuses[number];
export type RecordItem={id:string;batch:string;day:string;start_time:string;code:string;kind:string;extra:boolean;status:Status|null};

export const classWeights:Record<string,number>={
  Lecture:1,
  Practical:2,
  Tutorial:0.5,
};

export function classWeight(kind?:string):number {
  return classWeights[kind??'Lecture']??1;
}

export function formatUnits(value:number):string {
  const rounded=Math.round(value*2)/2;
  return Number.isInteger(rounded)?String(rounded):rounded.toFixed(1);
}

export function summary(records:Pick<RecordItem,'status'|'kind'>[],target:number) {
  const counts={Present:0,Absent:0,Proxy:0,Cancelled:0};
  for(const row of records) {
    if(row.status) counts[row.status]+=classWeight(row.kind);
  }
  const attended=counts.Present+counts.Proxy;
  const total=attended+counts.Absent;
  const neededRaw=target===100
    ? (counts.Absent?null:total?0:1)
    : total?Math.max(0,(target*total-100*attended)/(100-target)):1;
  // Round to nearest 0.5 unit (one tutorial) without floating-point overshoot.
  const remaining=neededRaw===null?null:neededRaw===0?0:Math.ceil((neededRaw-1e-9)*2)/2;
  const safeRaw=target===100?0:total?((100*attended)/target)-total:0;
  const safeToSkip=total?Math.max(0,Math.floor((safeRaw+1e-9)*2)/2):0;
  return {
    counts,
    attended,
    total,
    percent:total?100*attended/total:null,
    remaining,
    safeToSkip,
  };
}
