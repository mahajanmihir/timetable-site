'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Route, PencilRuler, Tickets, Play, RotateCcw} from 'lucide-react';

export const concepts = {
  route: {name:'Campus Line',fonts:'Helvetica Neue for station names and times; Arial fallback.',motion:'The next stop fills when class begins.',colors:[['Harbour','#123B57'],['Platform','#EDF5F6'],['Signal','#FFBF47'],['Rail','#137575']]},
  notebook: {name:'Daybook',fonts:'Palatino for subjects, Courier New for lab entries.',motion:'A pencil stroke underlines the active class.',colors:[['Page','#FFFFF4'],['Graphite','#293A33'],['Grid','#CEDBCB'],['Pencil','#9A3847']]},
  poster: {name:'Studio Pass',fonts:'Arial Black for the subject on the pass, Trebuchet MS for the programme.',motion:'The subject pass turns over as class starts.',colors:[['Marquee','#8D2045'],['Ticket','#FFCCD3'],['Punch','#FFD253'],['Ink','#311429']]},
};
type Theme = keyof typeof concepts;
type Session = {subject:string;code:string;room:string|null;start:string;end:string;type:string};
export default function Concept({theme,sessions}:{theme:Theme;sessions:Session[]}) {
  const [started,setStarted] = useState(false);
  const c=concepts[theme];
  const first=sessions[0];
  const Icon={route:Route,notebook:PencilRuler,poster:Tickets}[theme];
  const stamps=started?'08:50':'08:40';
  return <div className={'preview concept-'+theme}>
    <nav aria-label="Visual directions"><span>Design previews</span><div>{(Object.keys(concepts) as Theme[]).map(key=><Link key={key} aria-current={theme===key?'page':undefined} href={'/previews/'+key}>{concepts[key].name}</Link>)}</div></nav>
    <main><div className="mast"><b><Icon aria-hidden="true"/> {c.name}</b><span>Batch 1B17</span></div>
      <div className="preview-grid"><section className="feature" aria-label="Class status">
        <div className="date">Monday, 4 January <span>2027</span></div>
        <div key={stamps} className={'pass '+(started?'started':'')}>
          <div className="statusline"><span className="indicator"/>{started?'In class':'Up next'} <time>{stamps} IST</time></div>
          <h1>{first.subject}</h1>
          <p className="detail">{first.code} / {first.type}</p>
          <div className="location"><strong>{first.room}</strong><span>{first.start}–{first.end}</span></div>
          <strong className="count">{started?'Ends in 50 minutes':'Starts in 10 minutes'}</strong>
        </div>
      </section>
      <section className="programme"><h2>{theme==='route'?'Monday stops':theme==='notebook'?'Day log':'Monday programme'}</h2>
      <ol>{sessions.map(s=><li key={s.start}><time>{s.start}<small>{s.end}</small></time><div><b>{s.subject}</b><small>{s.code} / {s.type}</small></div><strong>{s.room}</strong></li>)}</ol></section></div>
      <aside><h2>Design notes</h2><div className="notes"><div><h3>Palette</h3><ul>{c.colors.map(([name,hex])=><li key={hex}><i style={{background:hex}}/>{name} <small>{hex}</small></li>)}</ul></div>
      <div><h3>Type</h3><p>{c.fonts}</p></div><div><h3>Motion</h3><p>{c.motion}</p><button onClick={()=>{setStarted(!started); document.querySelector('.feature')?.scrollIntoView({block:'nearest'});}}>{started?<RotateCcw size={15}/>:<Play size={15}/>} {started?'Reset to 08:40':'Preview class start'}</button></div></div></aside>
    </main></div>;
}
