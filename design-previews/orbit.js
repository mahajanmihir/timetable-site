const subjects=[...new Map(sessions.map(s=>[s.code,s])).values()],monday=sessions.filter(s=>s.day==='Monday');
const colors=['#e88b52','#60bdb0','#be9bc1','#9da9e3','#c2a44d'];
const ink=s=>colors[subjects.findIndex(x=>x.code===s.code)];
const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const angle=m=>-142+(m-480)/550*284;
function pt(a,r){const t=a*Math.PI/180;return [180+r*Math.sin(t),180-r*Math.cos(t)]}
function arc(a,b,r){return 'M'+pt(a,r)+' A'+r+','+r+' 0 '+(b-a>180?1:0)+' 1 '+pt(b,r)}
dial.innerHTML='<svg viewBox="0 0 360 360" role="img" aria-label="Class-day clock with arcs for each session"><circle cx="180" cy="180" r="171" fill="#182120" stroke="#aab2a0"/><g class="engraving">'+Array.from({length:96},(_,i)=>'<path d="M'+pt(i*3.75,158)+' L'+pt(i*3.75,i%4===0?147:154)+'" stroke="#d5c8ab" stroke-width="'+(i%4===0?2:1)+'"/>').join('')+'</g>'+monday.map((s,i)=>'<path class="arc" pathLength="100" stroke-dasharray="100 100" style="--delay:'+i*45+'ms" d="'+arc(angle(min(s.start)),angle(min(s.end))-1.8,130)+'" stroke="'+ink(s)+'" fill="none" stroke-width="16"/>').join('')+'<circle cx="180" cy="180" r="113" fill="#efd9ae"/>'+Array.from({length:9},(_,i)=>'<circle cx="180" cy="180" r="'+(104-i*2)+'" fill="none" stroke="#bfa77e" opacity=".5" stroke-width=".65"/>').join('')+'<g class="hand" id="hand"><path d="M174 68 L180 31 L186 68Z" fill="#fff6df" stroke="#172222"/></g><text x="180" y="156" font-size="12" letter-spacing="2">MON / JAN 11</text><text class="clock" id="face" x="180" y="196"></text><text x="180" y="219" font-size="11" letter-spacing="2">INDIA TIME</text></svg>';
let phase='',timer=null,weekly=false;
function tick(){const n=Number(scrub.value),current=monday.find(s=>min(s.start)<=n&&min(s.end)>n),next=monday.find(s=>min(s.start)>n),s=current||next;
 face.textContent=fmt(n);stamp.textContent=fmt(n)+' IST';hand.style.transform='rotate('+angle(n)+'deg)';
 const key=s?.start+(current?'in':'next');
 if(key!==phase){phase=key;announcement.innerHTML=s?'<div class="flip"><small class="tag">'+(current?'In class':'Up next')+'</small><h1>'+s.subject+'</h1><small>'+s.code+' / '+s.type+'</small><div class="loc"><b class="room">'+s.room+'</b><time>'+s.start+'–'+s.end+'</time></div><p id="count" class="count"></p></div>':'<h1>Day complete</h1><p>All five Monday sessions have ended.</p>'}
 if(s)count.textContent=(current?'Ends in ':'Starts in ')+((current?min(s.end):min(s.start))-n)+' minutes';
}
function stop(){clearInterval(timer);timer=null;play.textContent='▶ Play the day'}
play.onclick=()=>{if(timer){stop();return}if(+scrub.value>=1030)scrub.value=480;play.textContent='Ⅱ Pause';timer=setInterval(()=>{scrub.value=Math.min(1030,+scrub.value+5);tick();if(+scrub.value===1030)stop()},270)};
scrub.oninput=()=>{stop();tick()};
function list(){today.setAttribute('aria-pressed',!weekly);week.setAttribute('aria-pressed',weekly);heading.textContent=weekly?'Week of 11 January':'Monday, 11 January';rows.innerHTML=(weekly?['Monday','Tuesday','Wednesday','Thursday','Friday']:['Monday']).map(d=>(weekly?'<h3>'+d+'</h3>':'')+(weekly&&d==='Friday'?'<p>Holiday — Birthday of Sri Guru Gobind Singh Ji</p>':sessions.filter(s=>s.day===d).map(s=>'<article class="row" style="--c:'+ink(s)+'"><time>'+s.start+'<br>'+s.end+'</time><div><b>'+s.subject+'</b><small>'+s.code+' / '+s.type+'</small></div><span class="pill">'+s.room+'</span></article>').join(''))).join('')}
today.onclick=()=>{weekly=false;list()};week.onclick=()=>{weekly=true;list()};
function show(att){stop();schedule.hidden=att;attendance.hidden=!att;nt.classList.toggle('active',!att);na.classList.toggle('active',att);nav.close();window.scrollTo(0,0)}
nt.onclick=()=>show(false);na.onclick=()=>show(true);nt.className='active';
const totals=[[4,3,1,1],[6,1,1,0],[4,1,0,1],[3,2,1,0],[3,1,1,0]],labels=['Present','Absent','Proxy','Cancelled'],statusColors=['#287c48','#bd4147','#834eaa','#697275'];
function drawCards(){cards.innerHTML=subjects.map((s,i)=>{const [p,a,x]=totals[i],v=Math.round(100*(p+x)/(p+a+x));return '<article class="card" style="--c:'+ink(s)+';--w:'+v+'%"><small>'+s.code+'</small><h3>'+s.subject+'</h3><strong>'+v+'%</strong><div class="meter"><i></i></div><b>'+(v>=75?'Target met':'Below target')+'</b><div class="marks">'+labels.map((l,j)=>'<span style="--s:'+statusColors[j]+'">'+totals[i][j]+' '+l+'</span>').join('')+'</div></article>'}).join('')}
document.querySelector('#history').innerHTML=[0,2,0,1,3].map((v,i)=>'<span><i style="--s:'+statusColors[v]+'"></i> '+(4+i)+' Jan / '+labels[v]+'</span>').join('');
course.innerHTML=subjects.map(s=>'<option>'+s.subject+'</option>').join('');
extra.addEventListener('beforetoggle',e=>{if(e.newState==='open')ed.value=day.value});ed.value=day.value;day.onchange=()=>ed.value=day.value;
form.onsubmit=e=>{e.preventDefault();const j=labels.indexOf(statusChoice.value);if(j>=0)totals[course.selectedIndex][j]++;saved.textContent='Added '+course.value+' / '+ed.value+' / '+et.value+' IST';extra.close();drawCards()};
list();tick();drawCards();
