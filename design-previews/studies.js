const concepts = {
  split:['Period Index','Helvetica Neue','A fixed next-class column beside a compact schedule. Attendance bars mark the target with a vertical tick.',['#F0F3F7','#182743','#2554BA','#DAE6FF']],
  pastel:['Campus Tabs','Trebuchet MS','A strip of upcoming-class details opens into subject-coloured lesson tiles. Rounded subject tabs carry attendance rings.',['#FFFAF5','#403248','#FFE0B5','#96485D']],
  night:['After Hours','System sans + monospace times','A low-light departures board pairs a large room display with aligned times. Attendance uses wide instrument-style readouts.',['#192132','#222F45','#69CFF2','#E8B955']],
  folio:['The Day Sheet','Georgia + Arial','A daily edition sets the next class in an italic lead column. A two-column subject digest gives the below-target subject more space.',['#FBF8F0','#2F2630','#A53248','#F2D9D7']]
};
const key=new URLSearchParams(location.search).get('concept');
const theme=Object.hasOwn(concepts,key)?key:'split';
const [title,fonts,description,palette]=concepts[theme];
document.body.className=theme;
const names=['Present','Absent','Proxy','Cancelled'];
const colors=['#238251','#bd4052','#8953ba','#75808c'];
const courses=[...new Map(sessions.map(s=>[s.code,s])).values()];
const subjectColors=['#5987bd','#bb7b33','#9070af','#be6865','#488f92'];
const color=code=>subjectColors[courses.findIndex(c=>c.code===code)];
const days=['Monday','Tuesday','Wednesday','Thursday','Friday'];
const totals=[[4,3,1,1],[6,1,1,0],[4,1,0,1],[3,2,1,0],[3,1,1,0]];
let section='Timetable',week=false,selected='2027-01-11';
const extras=[];
links.innerHTML=Object.entries(concepts).map(([k,[v]])=>'<a '+(theme===k?'aria-current="page"':'')+' href="?concept='+k+'">'+v+'</a>').join('');
notes.innerHTML='<div class="scale">'+palette.map(c=>'<i style="background:'+c+'"></i><small>'+c+'</small>').join('')+'</div><p><b>'+fonts+'</b> / '+description+'</p>';
subject.innerHTML=courses.map(s=>'<option value="'+s.code+'">'+s.subject+'</option>').join('');
function go(name){section=name;drawer.close();draw();window.scrollTo(0,0)}
function row(s){return '<article class="slot" style="--sub:'+color(s.code)+'"><time>'+s.start+'–'+s.end+'</time><div><h3>'+s.subject+'</h3><small>'+s.code+' / '+s.type+'</small></div><b>'+s.room+'</b></article>'}
function card(s,i){
 const counts=totals[i].slice();
 for(const e of extras.filter(e=>e.code===s.code&&names.includes(e.status)))counts[names.indexOf(e.status)]++;
 const [p,a,x]=counts,total=p+a+x,pct=Math.round(100*(p+x)/total);
 const remaining=Math.max(0,Math.ceil((75*total-100*(p+x))/25));
 return '<article class="subject" style="--sub:'+color(s.code)+';--pct:'+pct+'%">'+(theme==='pastel'?'<span class="ring"><b>'+pct+'%</b></span>':'')+'<div><small>'+s.code+'</small><h3>'+s.subject+'</h3></div>'+(theme==='pastel'?'':'<strong>'+pct+'%</strong><div class="meter"><i style="width:'+pct+'%"></i></div>')+'<small>'+(remaining?'Below target · attend '+remaining+' in a row':'✓ Target met')+'</small><div class="counts">'+counts.map((n,j)=>'<span style="--status:'+colors[j]+'">'+n+' '+names[j]+'</span>').join('')+'</div></article>';
}
function history(){return '<section class="history"><h2>Recent marks</h2><ol>'+[0,1,0,2,0,3,0].map((j,i)=>'<li><i class="dot" style="--status:'+colors[j]+'"></i>'+['4 Jan','4 Jan','5 Jan','6 Jan','7 Jan','8 Jan','8 Jan'][i]+'<b>'+names[j]+'</b></li>').join('')+'</ol></section>'}
function draw(){
 menu.innerHTML=['Timetable','Attendance','History'].map((s,i)=>'<button aria-pressed="'+(section===s)+'" onclick="go(this.dataset.page)" data-page="'+s+'">'+['▤','◉','◷'][i]+'　'+s+'</button>').join('');
 let content='<div class="bar"><h1>'+section+'</h1><small>Monday, 11 January 2027</small></div>';
 if(section==='Timetable'){
 content+='<div class="bar"><div class="actions">'+['Today','Week'].map((v,i)=>'<button aria-pressed="'+(week===!!i)+'" onclick="week='+!!i+';draw()">'+v+'</button>').join('')+'</div><small>08:40 IST</small></div><div class="layout"><article class="focus"><b>Next in 10 minutes</b><h2>Chemistry</h2><p class="roomline"><b class="room">LP101</b>　08:50–09:40</p></article><div>'+ (week?days:['Monday']).map(d=>'<h2>'+d+'</h2><div class="sessions">'+sessions.filter(s=>s.day===d).map(row).join('')+'</div>').join('')+'</div></div><p class="flag">◷　Holiday on 15 January — Birthday of Sri Guru Gobind Singh Ji</p>';
 }else if(section==='Attendance'){
 content+='<div class="bar"><label>Class date <input type="date" value="'+selected+'" onchange="selected=this.value;draw()"></label><button class="cta extra" onclick="date.value=selected;editor.showModal()">＋ Add extra class</button></div>'+extras.filter(e=>e.date===selected).map(e=>'<p>'+e.time+' / '+e.code+' / Extra '+e.kind+' / '+e.status+'</p>').join('')+'<div class="bar"><h2>Subjects</h2><small>Target 75%</small></div><div class="cards">'+courses.map(card).join('')+'</div>'+history();
 }else content+=history();
 view.innerHTML=content;
}
form.onsubmit=e=>{e.preventDefault();extras.push({date:date.value,time:time.value,kind:kind.value,code:subject.value,status:mark.value});selected=date.value;editor.close();draw()};
draw();
