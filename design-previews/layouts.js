const holidays = {"2027-01-15": {"kind": "holiday", "reason": "Birthday of Sri Guru Gobind Singh Ji"}, "2027-01-25": {"kind": "non-teaching", "reason": "Non-Teaching"}, "2027-01-26": {"kind": "holiday", "reason": "Republic Day"}, "2027-02-20": {"kind": "holiday", "reason": "Birthday of Sri Guru Ravidas Ji"}, "2027-03-06": {"kind": "holiday", "reason": "Maha Shivratri"}, "2027-03-10": {"kind": "holiday", "reason": "Id Ul Fitr"}, "2027-03-18": {"kind": "break", "reason": "Holi Break"}, "2027-03-19": {"kind": "break", "reason": "Holi Break"}, "2027-03-20": {"kind": "break", "reason": "Holi Break"}, "2027-03-22": {"kind": "holiday", "reason": "Holi"}, "2027-03-23": {"kind": "break", "reason": "Holi Break"}, "2027-04-14": {"kind": "holiday", "reason": "Vaisakhi"}, "2027-04-15": {"kind": "holiday", "reason": "Ram Navmi"}, "2027-04-16": {"kind": "non-teaching", "reason": "Non-Teaching"}};
const daysOfWeek = ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const layouts = {timeline:'Class timeline', atlas:'Subject atlas', board:'Room board'};
const requested = new URLSearchParams(location.search).get('layout');
const layout = Object.hasOwn(layouts, requested) ? requested : 'timeline';
const colors = {UCB009:['#c77d3e','#f5e1c9'], UEN008:['#54846f','#dcece1'], UES013:['#6d79a3','#e4e7f3'], UES103:['#996778','#f1e0e5'], UMA022:['#85743c','#ece8cc']};
const get = id => document.getElementById(id);
const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3));
document.body.className = layout;
document.title = 'Daybook · '+layouts[layout];
get('title').textContent = layouts[layout];
const nav = document.querySelector('nav');
nav.querySelector('[href="?layout='+layout+'"]').setAttribute('aria-current','page');
get('choices').innerHTML = nav.innerHTML;
const drawer = document.querySelector('dialog');
get('menu').onclick = () => drawer.showModal();
get('close').onclick = () => drawer.close();
function renderDay(day) {
  const list = sessions.filter(s => s.day === day);
  for (const button of get('days').children) button.setAttribute('aria-pressed',button.dataset.day === day);
  const groups = layout === 'atlas' ? [...new Set(list.map(s=>s.code))].map(code=>list.filter(s=>s.code===code)) : list.map(s=>[s]);
  get('schedule').innerHTML = groups.map((group,index)=>{
    const s = group[0], [accent,tint] = colors[s.code] || ['#72776f','#e6e8df'];
    const attrs = 'style="--accent:'+accent+';--tint:'+tint+';--delay:'+index*45+'ms"';
    const title = '<h3>'+s.subject+'</h3>';
    const info = '<div class="meta">'+s.code+' · '+s.type+'</div>';
    const room = '<span class="room">'+s.room+'</span>';
    if(layout === 'atlas') return '<article '+attrs+'><small>'+s.code+'</small>'+title+group.map(c=>'<p><time>'+c.start+'–'+c.end+'</time><br><span class="meta">'+c.type+' · '+c.room+'</span></p>').join('')+'</article>';
    if(layout === 'board') return '<article '+attrs+'>'+room+'<div><time>'+s.start+'–'+s.end+'</time>'+title+info+'</div></article>';
    const gap = index ? minutes(s.start)-minutes(list[index-1].end) : 0;
    return (gap>0?'<p class="gap">'+gap+' min break</p>':'')+'<article '+attrs+'><time>'+s.start+'<span>'+s.end+'</span></time><i class="rail"></i><div>'+title+info+room+'</div></article>';
  }).join('');
}
for(const day of daysOfWeek){
  const button = document.createElement('button');
  button.textContent = day.slice(0,3);
  button.dataset.day = day;
  button.setAttribute('aria-label',day);
  button.onclick = ()=>renderDay(day);
  get('days').append(button);
}
renderDay('Monday');
get('ticks').innerHTML = Array.from({length:60},(_,i)=>'<path transform="rotate('+i*6+' 130 130)" d="M130 12v'+(i%5?4:10)+'" stroke="#e0cdaa" stroke-width="'+(i%5?1:2)+'"/>').join('');
const formatter = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',weekday:'long',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit'});
function updateClock(){
  const now = new Date();
  const local = Object.fromEntries(formatter.formatToParts(now).map(p=>[p.type,p.value]));
  const time = local.hour+':'+local.minute;
  get('clock').textContent = time;
  get('weekday').textContent = local.weekday.slice(0,3).toUpperCase();
  get('needle').style.transform = 'rotate('+Number(local.second)*6+'deg)';
  const calendarDay = local.year+'-'+local.month+'-'+local.day;
  if (holidays[calendarDay]) {
    get('upnext').innerHTML = '<small>Academic calendar</small><h2>'+holidays[calendarDay].reason+'</h2>';
    return;
  }
  for(let offset=0;offset<8;offset++){
    const date = new Date(now.getTime()+offset*86400000);
    const p = Object.fromEntries(formatter.formatToParts(date).map(part=>[part.type,part.value]));
    if(holidays[p.year+'-'+p.month+'-'+p.day]) continue;
    const session = sessions.find(s=>s.day===p.weekday && (offset || s.end>time));
    if(!session) continue;
    const active = !offset && session.start<=time;
    const wait = offset*1440+minutes(active?session.end:session.start)-minutes(time);
    const text = '<small>'+(active?'In class':'Up next')+'</small><h2>'+session.subject+'</h2><p>'+p.weekday+' · '+session.start+' · '+session.room+'</p><small>'+(active?'Ends':'Starts')+' in '+(wait>=60?Math.floor(wait/60)+'h ':'')+wait%60+'m</small>';
    if(get('upnext').innerHTML!==text)get('upnext').innerHTML=text;
    break;
  }
}
updateClock();
setInterval(updateClock,1000);
