
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID?.()||Date.now()+Math.random()+'', esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), dateKey=d=>{d=new Date(d);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}, parse=s=>new Date(s+'T00:00:00'), add=(d,n)=>{d=new Date(d);d.setDate(d.getDate()+n);return d}, today=()=>dateKey(new Date()), fmt=d=>new Date(d).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'}), mins=n=>n/60000, dur=n=>{let m=Math.round(mins(n));return Math.floor(m/60)+'h '+m%60+'m'}, time=d=>new Date(d).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}), tags=s=>String(s||'').split(/[ ,]+/).filter(Boolean).map(t=>t.replace(/^#/,'')).filter(Boolean);
const categories=[['University','#CDB9EF'],['Machine Learning','#A7C8F6'],['Coding','#A9E3D0'],['Job Applications','#E9A0B4'],['German Learning','#F5DE8C'],['Personal','#F6C8D9'],['Exams and Deadlines','#8E3659']];
let defaults={version:1,created:Date.now(),tasks:[],sessions:[],events:[],reviews:{},categories:categories.map(([name,color])=>({id:uid(),name,color})),settings:{theme:'system',focus:25,break:5,goal:120},goals:[],timer:null}, data;try{data=JSON.parse(localStorage.getItem('pink-hour-v1'))||defaults}catch{data=defaults}let page='Dashboard', selected=today(), calMode='Monthly', collapsed={}, compact=false, hour=null, timerMode='focus', timerTask='', timerCat='', timerTags='', dragId=null;
function save(){try{localStorage.setItem('pink-hour-v1',JSON.stringify(data));window.pinkCloud?.changed()}catch(e){alert('Unable to save: browser storage is unavailable. Export a backup in Settings.')}}function cat(id){return data.categories.find(c=>c.id===id)||{name:'Uncategorized',color:'#b8a6af'}}function task(id){return data.tasks.find(t=>t.id===id)}function theme(){document.documentElement.dataset.theme=data.settings.theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):data.settings.theme}function setTheme(v){data.settings.theme=v;save();theme();render()}function themeNext(){setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark')}matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);
const groups={'MAIN':['Dashboard','Focus Timer','My Tasks','Daily Planner','Calendar'],'ORGANIZATION':['Categories','Hashtags','Focus History'],'ANALYTICS':['Daily Analytics','Weekly Analytics','Monthly Analytics','Yearly Analytics'],'PREFERENCES':['Settings','Theme Switcher']}, icons=['⌂','◷','☑','▤','▦','◉','#','↺','▥','▥','▥','▥','⚙','☾'];function nav(p){page=p;hour=null;selected=today();document.body.classList.remove('open');render()}function sidebar(){let i=0;$('sidebar').innerHTML='<div class="brand"><div class="logo">✿</div><span>PINK HOUR</span></div><button style="width:100%" onclick="document.body.classList.toggle(\'compact\')">⇤ <span class="txt">Compact sidebar</span></button>'+Object.entries(groups).map(([g,ps])=>'<div class="section" onclick="collapsed[\''+g+'\']=!collapsed[\''+g+'\'];sidebar()">'+g+' '+(collapsed[g]?'▸':'⌄')+'</div>'+ps.map(p=>{let icon=icons[i++];return collapsed[g]?'':'<button title="'+p+'" class="nav '+(p===page?'active':'')+'" onclick="nav(\''+p+'\')"><i>'+icon+'</i><span class="txt">'+p+'</span></button>'}).join('')).join('')+'<label>Theme</label><select onchange="setTheme(this.value)">'+['system','light','dark'].map(v=>'<option '+(v===data.settings.theme?'selected':'')+'>'+v+'</option>').join('')+'</select>'}
function card(label,value,sub=''){return '<div class="card"><small>'+label+'</small><div class="metric">'+value+'</div><small>'+sub+'</small></div>'}function panel(title,body){return '<section class="card"><h2>'+title+'</h2>'+body+'</section>'}const empty=s=>'<div class="empty">'+s+'</div>';function range(kind,d=parse(selected)){let a=new Date(d),b; a.setHours(0,0,0,0);if(kind==='week')a=add(a,-(a.getDay()+6)%7);if(kind==='month')a.setDate(1);if(kind==='year'){a.setMonth(0,1)}b=new Date(a);if(kind==='year')b.setFullYear(b.getFullYear()+1);else if(kind==='month')b.setMonth(b.getMonth()+1);else b=add(a,kind==='week'?7:1);return [a,b]}
function overlap(s,a,b){return Math.max(0,Math.min(s.end,+b)-Math.max(s.start,+a))}function amount(s,a,b){if(s.segments)return s.segments.reduce((n,x)=>n+overlap(x,a,b),0);return s.activeMs==null?overlap(s,a,b):s.activeMs*overlap(s,a,b)/Math.max(1,s.end-s.start)}function stats(a,b){let ss=data.sessions.filter(s=>overlap(s,a,b)>0), f=ss.filter(s=>s.mode==='focus'), end=s=>s.end>=+a&&s.end<+b, done=data.tasks.filter(t=>t.completedAt>=+a&&t.completedAt<+b),planned=data.tasks.filter(t=>t.date>=dateKey(a)&&t.date<dateKey(b)),cats={};f.forEach(s=>{let key=s.categoryName||cat(s.category).name;cats[key]=(cats[key]||0)+amount(s,a,b)});return {ss,f,focus:f.reduce((n,s)=>n+amount(s,a,b),0),breaks:ss.filter(s=>s.mode==='break').reduce((n,s)=>n+amount(s,a,b),0),pom:f.filter(s=>s.completed&&end(s)).length,interrupt:f.filter(s=>!s.completed&&end(s)).length,done,planned,cats}}
function goal(a,b){let n=0;for(let d=new Date(a);d<b;d=add(d,1)){let g=[...data.goals].reverse().find(g=>g.date<=dateKey(d));n+=(g?.minutes??data.settings.goal)*60000}return n}function pct(n,d){return d?Math.round(n/d*100):0}function progress(n){return '<div class="progress"><span style="width:'+Math.min(100,n)+'%"></span></div>'}function chart(items,click=''){let max=Math.max(1,...items.map(x=>x[1]));return '<div class="chart">'+items.map(([l,v],i)=>'<div class="barcol" title="'+esc(l)+': '+dur(v)+'" '+(click?'onclick="'+click+'('+i+')"':'')+'><small>'+ (v?Math.round(mins(v))+'m':'')+'</small><div class="bar" style="height:'+Math.max(1,v/max*82)+'%"></div><small>'+esc(l)+'</small></div>').join('')+'</div>'}function dist(s){let entries=Object.entries(s.cats).sort((a,b)=>b[1]-a[1]);if(!entries.length)return empty('No recorded focus time yet.');let offset=0,stops=entries.map(([name,n])=>{let color=data.categories.find(c=>c.name===name)?.color||'#b8a6af',a=offset;offset+=n/s.focus*100;return color+' '+a+'% '+offset+'%'});return '<div class="donut" style="background:conic-gradient('+stops.join(',')+')"></div>'+entries.map(([k,v])=>'<div class="item"><span class="grow">'+esc(k)+'</span><b>'+dur(v)+'</b></div>').join('')}
function taskRow(t,draggable=false){return '<div class="item" '+(draggable?'draggable="true" ondragstart="dragId=\''+t.id+'\'" ondragover="event.preventDefault()" ondrop="reorder(\''+t.id+'\')"':'')+'><button aria-label="Toggle completion" onclick="toggleTask(\''+t.id+'\')">'+(t.completedAt?'✓':'○')+'</button><span class="dot" style="background:'+cat(t.category).color+'"></span><div class="grow"><b style="'+(t.completedAt?'text-decoration:line-through':'')+'">'+esc(t.title)+'</b><br><small>'+esc(t.date)+' · '+esc(cat(t.category).name)+' · '+esc(t.priority)+' · '+t.estimate+' pomodoros '+esc((t.tags||[]).map(x=>'#'+x).join(' '))+'</small></div><button onclick="taskForm(\''+t.id+'\')">Edit</button></div>'}function toggleTask(id){let t=task(id);t.completedAt=t.completedAt?null:Date.now();save();render()}function eventDone(e){return e.taskId?!!task(e.taskId)?.completedAt:!!e.completedAt}function eventRow(e){let delta=Math.round((parse(e.date)-parse(today()))/86400000);return '<div class="item"><span class="dot" style="background:'+cat(e.category).color+'"></span><div class="grow"><b>'+esc(e.title)+(eventDone(e)?' ✓':'')+'</b><br><small>'+esc(e.date)+' · '+esc(e.start)+'–'+esc(e.end)+' · '+(delta<0?Math.abs(delta)+' days overdue':delta===0?'Today':delta+' days left')+'</small></div><button onclick="eventForm(\''+e.id+'\')">Open</button></div>'}
function upcoming(){let list=data.events.filter(e=>!eventDone(e)&&(e.date===today()||e.date===dateKey(add(parse(today()),1))||['Deadline','Exam'].includes(e.type))).sort((a,b)=>a.date.localeCompare(b.date));let overdue=data.tasks.filter(t=>!t.completedAt&&t.date<today());return (list.map(eventRow).join('')||empty('No upcoming events or deadlines.'))+overdue.map(taskRow).join('')}
function dashboard(){let [a,b]=range('day',parse(today())),s=stats(a,b),g=pct(s.focus,goal(a,b));return '<div class="hero row spread"><div><small>YOUR PERSONAL PRODUCTIVITY STUDIO</small><h1>Make today count.</h1><p class="muted">A little focus, a little progress, every day.</p></div><button class="primary" onclick="nav(\'Focus Timer\')">▶ Start focusing</button></div><div class="grid">'+card('Focus today',dur(s.focus),'Actual recorded time')+card('Pomodoros',s.pom,'Completed sessions')+card('Tasks completed',s.done.length,'Today')+card('Daily goal',g+'%',dur(goal(a,b)))+'</div><div class="two">'+panel('Today’s schedule',data.tasks.filter(t=>t.date===today()&&!t.archived).map(t=>taskRow(t)).join('')||empty('Add a task to plan your day.')+'<button onclick="taskForm()">＋ Plan a task</button>')+panel('Daily goal',progress(g)+'<p class="muted">'+dur(s.focus)+' of '+dur(goal(a,b))+'</p><button onclick="nav(\'Daily Analytics\')">View analytics</button>')+'</div><div class="two">'+panel('Upcoming events & deadlines',upcoming())+panel('Focus by category',dist(s))+'</div>'}
function shift(n,kind){let d=parse(selected);if(kind==='month'||kind==='year'){d.setDate(1);d.setMonth(d.getMonth()+n*(kind==='year'?12:1))}else d=add(d,n*(kind==='week'?7:1));selected=dateKey(d);hour=null;render()}function datebar(kind){let [a,b]=range(kind);return '<div class="row spread" style="margin-bottom:18px"><div class="row"><button onclick="shift(-1,\''+kind+'\')">‹</button><b>'+fmt(a)+(kind==='day'?'':' – '+fmt(add(b,-1)))+'</b><button onclick="shift(1,\''+kind+'\')">›</button></div><div class="row"><button onclick="selected=today();render()">Today</button><input style="width:auto" type="date" value="'+selected+'" onchange="selected=this.value;hour=null;render()"></div></div>'}
function heat(days){let max=Math.max(1,...days.map(d=>stats(d,add(d,1)).focus));return '<div class="heat">'+days.map(d=>{let v=stats(d,add(d,1)).focus;return '<button title="'+dateKey(d)+' · '+dur(v)+'" style="background:color-mix(in srgb,var(--pink) '+(v?20+80*v/max:0)+'%,var(--secondary))" onclick="selected=\''+dateKey(d)+'\';page=\'Daily Analytics\';render()">'+(days.length>40?d.getDate():dateKey(d).slice(8))+'</button>'}).join('')+'</div>'}
function analytics(kind){let [a,b]=range(kind),s=stats(a,b),days=[];for(let d=new Date(a);d<b;d=add(d,1))days.push(d);let daily=days.map(d=>stats(d,add(d,1)).focus),known=days.filter(d=>dateKey(d)>=dateKey(data.created)&&dateKey(d)<=today()),active=daily.filter(v=>v>0).length,best=Math.max(...daily),bestDate=best?fmt(days[daily.indexOf(best)]):'—',worst=known.length?fmt(known.reduce((x,y)=>stats(x,add(x,1)).focus<=stats(y,add(y,1)).focus?x:y)):'—',g=pct(s.focus,goal(a,b)),top=Object.entries(s.cats).sort((x,y)=>y[1]-x[1])[0]?.[0]||'—',pa=new Date(a);if(kind==='year')pa.setFullYear(pa.getFullYear()-1);else if(kind==='month')pa.setMonth(pa.getMonth()-1);else pa=add(pa,kind==='week'?-7:-1);let prev=stats(pa,a),prevKnown=+a>data.created&&dateKey(pa)<=today(),comparison=prevKnown?dur(prev.focus)+' → '+dur(s.focus):'Previous period has no recorded history';let html=datebar(kind)+'<div class="grid">'+card('Total focus',dur(s.focus),'Actual recorded time')+card('Completed Pomodoros',s.pom)+card('Tasks completed',s.done.length)+card('Goal progress',g+'%',dur(goal(a,b)) )+'</div>';if(!known.length&&!s.ss.length)html+='<p class="muted">No historical coverage for this period. Zero values mean no records found, not confirmed inactivity.</p>';let series;if(kind==='day'){series=Array.from({length:24},(_,i)=>{let x=new Date(a);x.setHours(i);let y=new Date(x);y.setHours(i+1);return [String(i).padStart(2,'0'),stats(x,y).focus]});let peak=Math.max(...series.map(x=>x[1]));html+='<div class="grid">'+card('Break time',dur(s.breaks))+card('Tasks remaining',s.planned.filter(t=>!t.completedAt||t.completedAt>=+b).length)+card('Most productive hour',peak?series.find(x=>x[1]===peak)[0]+':00':'—')+card('Interrupted sessions',s.interrupt)+'</div><div class="two">'+panel('Hourly productivity · click an hour',chart(series,'chooseHour'))+panel('Category breakdown',dist(s))+'</div>';let list=s.ss;if(hour!==null){let x=new Date(a);x.setHours(hour);let y=new Date(x);y.setHours(hour+1);list=list.filter(t=>overlap(t,x,y)>0)}html+=panel(hour===null?'Daily activity timeline':'Activities at '+hour+':00',list.sort((x,y)=>x.start-y.start).map(sessionRow).join('')||empty('No recorded activities in this interval.'))}else{let streak=0,run=0;daily.forEach(v=>{run=v?run+1:0;streak=Math.max(streak,run)});let tagCount={};s.f.forEach(x=>(x.tags||[]).forEach(t=>tagCount[t]=(tagCount[t]||0)+1));if(kind==='year'){series=Array.from({length:12},(_,i)=>{let x=new Date(a.getFullYear(),i,1),y=new Date(a.getFullYear(),i+1,1);return [x.toLocaleDateString(undefined,{month:'short'}),stats(x,y).focus]})}else series=days.map((d,i)=>[kind==='week'?d.toLocaleDateString(undefined,{weekday:'short'}):String(d.getDate()),daily[i]]);let peak=Math.max(...series.map(x=>x[1]));html+='<div class="grid">'+card(kind==='year'?'Average per month':'Average per tracked day',dur(s.focus/Math.max(1,kind==='year'?12:known.length)))+card(kind==='year'?'Best month':'Best day',kind==='year'?(peak?series.find(x=>x[1]===peak)[0]:'—'):bestDate)+card(kind==='week'?'Least productive day':'Top category',esc(kind==='week'?worst:top))+card(kind==='year'?'Longest streak':'Active days',kind==='year'?streak+' days':active+' / '+known.length)+'</div><div class="two">'+panel(kind==='year'?'January – December focus':'Daily focus trend',chart(series))+panel('Category distribution',dist(s))+'</div><div class="two">'+panel('Tasks completed vs planned','<div class="metric">'+s.planned.filter(t=>t.completedAt&&t.completedAt<+b).length+' / '+s.planned.length+'</div>'+progress(pct(s.planned.filter(t=>t.completedAt&&t.completedAt<+b).length,s.planned.length)))+panel('Previous period comparison','<p>'+comparison+'</p><div class="metric">'+(prevKnown&&prev.focus?Math.round((s.focus-prev.focus)/prev.focus*100)+'%':'—')+'</div><small>Change in focus time</small>')+'</div>'+panel(kind==='week'?'Most used hashtags':'Activity heatmap',kind==='week'?(Object.entries(tagCount).sort((a,b)=>b[1]-a[1]).map(([t,n])=>'<div class="item"><span class="grow">#'+esc(t)+'</span>'+n+'</div>').join('')||empty('No hashtags recorded.')):heat(days))}return html}
function chooseHour(h){hour=h;render()}function sessionRow(s){return '<div class="item"><span class="dot" style="background:'+esc(s.categoryColor||cat(s.category).color)+'"></span><div class="grow"><b>'+esc(s.mode==='break'?'Break':s.taskTitle||s.categoryName||cat(s.category).name)+'</b><br><small>'+fmt(s.start)+' · '+time(s.start)+'–'+time(s.end)+' · '+(s.completed?'Completed':'Interrupted')+'</small></div><b>'+dur(s.activeMs??s.end-s.start)+'</b></div>'}
function options(arr,v){return arr.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(n)+'</option>').join('')}function field(name,type,value='',extra=''){return '<label>'+name+'</label><input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'>'}function select(name,arr,v){return '<label>'+name+'</label><select name="'+name+'">'+options(arr,v)+'</select>'}function openForm(title,body,cb,del){let m=$('modal');m.innerHTML='<form id="form"><div class="row spread"><h2>'+title+'</h2><button type="button" onclick="$(\'modal\').close()">×</button></div>'+body+'<div class="row spread" style="margin-top:20px"><button type="submit" class="primary">Save</button>'+(del?'<button type="button" id="delete">Delete / archive</button>':'')+'</div></form>';m.showModal();$('form').onsubmit=e=>{e.preventDefault();if(cb(Object.fromEntries(new FormData(e.target)))!==false){m.close();save();render()}};if(del)$('delete').onclick=()=>{if(confirm('Remove this item? Historical focus sessions will be preserved.')){del();m.close();save();render()}}}
const catOptions=()=>data.categories.filter(c=>!c.archived).map(c=>[c.id,c.name]), priorities=['Low','Medium','High'].map(x=>[x,x]);function taskForm(id){let t=task(id)||{id:uid(),title:'',date:selected,category:catOptions()[0]?.[0],priority:'Medium',estimate:1,tags:[],start:'',end:''};openForm(id?'Edit task':'New task',field('Title','text',t.title,'required')+field('Date','date',t.date,'required')+select('Category',catOptions(),t.category)+select('Priority',priorities,t.priority)+field('Estimated Pomodoros','number',t.estimate,'min="1" required')+field('Start','time',t.start)+field('End','time',t.end)+field('Hashtags','text',t.tags.join(' ')),v=>{if(v.Start&&v.End&&v.End<=v.Start){alert('End must be after start');return false}Object.assign(t,{title:v.Title,date:v.Date,category:v.Category,priority:v.Priority,estimate:+v['Estimated Pomodoros'],start:v.Start,end:v.End,tags:tags(v.Hashtags)});if(!id)data.tasks.push(t)},id?()=>{t.archived=true}:null)}
function eventForm(id,date=selected){let e=data.events.find(x=>x.id===id)||{id:uid(),title:'',description:'',date,start:'09:00',end:'10:00',category:catOptions()[0]?.[0],priority:'Medium',type:'Study session',reminder:'None',tags:[],taskId:''};openForm(id?'Event details':'New event',field('Title','text',e.title,'required')+'<label>Description</label><textarea name="Description">'+esc(e.description)+'</textarea>'+field('Date','date',e.date,'required')+field('Start','time',e.start,'required')+field('End','time',e.end,'required')+select('Type',['Study session','Event','Deadline','Exam','Milestone','Reminder'].map(x=>[x,x]),e.type)+select('Category',catOptions(),e.category)+select('Priority',priorities,e.priority)+select('Linked task',[['','None'],...data.tasks.filter(t=>!t.archived).map(t=>[t.id,t.title])],e.taskId)+select('Reminder',['None','At start','10 minutes before','1 hour before','1 day before'].map(x=>[x,x]),e.reminder)+field('Hashtags','text',e.tags.join(' '))+'<label><input style="width:auto" type="checkbox" name="Completed" '+(eventDone(e)?'checked':'')+'> Completed</label>',v=>{if(v.End<=v.Start){alert('End must be after start');return false}Object.assign(e,{title:v.Title,description:v.Description,date:v.Date,start:v.Start,end:v.End,type:v.Type,category:v.Category,priority:v.Priority,taskId:v['Linked task'],reminder:v.Reminder,tags:tags(v.Hashtags),completedAt:v.Completed?(e.completedAt||Date.now()):null});if(e.taskId){let t=task(e.taskId);if(t)t.completedAt=v.Completed?(t.completedAt||Date.now()):null}if(!id)data.events.push(e)},id?()=>{data.events=data.events.filter(x=>x.id!==id)}:null)}
function agenda(d){let k=dateKey(d);return data.events.filter(e=>e.date===k).sort((a,b)=>a.start.localeCompare(b.start)).map(eventRow).join('')+data.tasks.filter(t=>t.date===k&&!t.archived).map(t=>taskRow(t)).join('')||empty('No scheduled activities.')}function calendar(){let kind=calMode==='Monthly'?'month':calMode==='Weekly'?'week':'day',[a,b]=range(kind);let html='<div class="row spread" style="margin-bottom:16px"><div class="row">'+['Monthly','Weekly','Daily'].map(x=>'<button class="'+(calMode===x?'primary':'')+'" onclick="calMode=\''+x+'\';render()">'+x+'</button>').join('')+'</div><button class="primary" onclick="eventForm()">＋ New event</button></div>'+datebar(kind);if(kind==='day')return html+panel('Daily agenda',agenda(a));let start=kind==='month'?add(a,-(a.getDay()+6)%7):a, end=kind==='month'?add(b,(7-(b.getDay()+6)%7)%7):b;html+='<div class="card"><div class="calendar">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<small>'+x+'</small>').join('');for(let d=new Date(start);d<end;d=add(d,1)){let k=dateKey(d),ts=data.tasks.filter(t=>t.date===k&&!t.archived),es=data.events.filter(e=>e.date===k),s=stats(d,add(d,1));html+='<div class="day '+(k===today()?'today':'')+'" style="opacity:'+(d<a||d>=b?.55:1)+'" onclick="selected=\''+k+'\';calMode=\'Daily\';render()"><b>'+d.getDate()+'</b><br><small>'+ts.length+' tasks · '+ts.filter(t=>t.completedAt).length+' ✓ · '+s.pom+' ◷</small>'+es.slice(0,3).map(e=>'<span class="event" style="background:'+(['Deadline','Exam'].includes(e.type)?'#8E3659;color:white':cat(e.category).color)+'" onclick="event.stopPropagation();eventForm(\''+e.id+'\')">'+(eventDone(e)?'✓ ':['Deadline','Exam'].includes(e.type)?'! ':'')+esc(e.title)+'</span>').join('')+(es.length>3?'<small>+'+(es.length-3)+' more</small>':'')+'</div>'}return html+'</div></div>'}
function reorder(id){if(!dragId||dragId===id)return;let i=data.tasks.findIndex(t=>t.id===dragId),j=data.tasks.findIndex(t=>t.id===id);data.tasks.splice(j,0,data.tasks.splice(i,1)[0]);save();render()}function planner(){let ts=data.tasks.filter(t=>t.date===selected&&!t.archived),r=data.reviews[selected]||{},questions=['What did I accomplish today?','What distracted me?','What should I improve tomorrow?','Tomorrow’s top three priorities'];return datebar('day')+'<div class="two">'+panel('Daily plan · drag to reorder',ts.map(t=>taskRow(t,true)).join('')+(!ts.length?empty('No tasks planned.'):'')+'<button onclick="taskForm()">＋ Add task</button>')+panel('Planned vs actual',ts.map(t=>{let actual=data.sessions.filter(s=>s.taskId===t.id&&s.mode==='focus'&&dateKey(s.start)===selected).reduce((n,s)=>n+s.activeMs,0);return '<div class="item"><div class="grow">'+esc(t.title)+'<br><small>'+esc(t.start||'Unscheduled')+' '+esc(t.end||'')+' · '+dur(actual)+' / '+t.estimate*data.settings.focus+'m</small>'+progress(pct(actual,t.estimate*data.settings.focus*60000))+'</div></div>'}).join('')+ '<p class="muted">'+ts.filter(t=>!t.completedAt).length+' unfinished tasks</p>')+'</div>'+panel('Daily review','<form onsubmit="saveReview(event)">'+questions.map((q,i)=>'<label>'+q+'</label><textarea name="q'+i+'" rows="3">'+esc(r['q'+i]||'')+'</textarea>').join('')+'<button class="primary" style="margin-top:12px">Save review</button></form>')}
function saveReview(e){e.preventDefault();data.reviews[selected]=Object.fromEntries(new FormData(e.target));save();alert('Review saved.')}
/* PINK HOUR Pomodoro: one timer state for the dashboard and the mini window. */
let pomodoroAudio = null, widgetRoot = null, pipWindow = null, widgetDismissed = false, pipOpening = false;
function timerPreference(name, fallback) {
  return data.settings[name] ?? fallback;
}
function setTimerPreference(name, enabled) {
  data.settings[name] = enabled;
  save();
  if (name === 'softChime' && enabled) unlockPomodoroAudio();
  if (name === 'floatingTimer') {
    widgetDismissed = !enabled;
    if (enabled && data.timer) openTimerWidget();
    else closeTimerWidget();
  }
  render();
}
function unlockPomodoroAudio() {
  if (!timerPreference('softChime',true)) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!pomodoroAudio) pomodoroAudio = new Audio();
    if (pomodoroAudio.state === 'suspended') pomodoroAudio.resume().catch(()=>{});
  } catch { /* a silent timer still works */ }
}
function ringPomodoro() {
  if (!timerPreference('softChime',true) || !pomodoroAudio || pomodoroAudio.state !== 'running') return;
  try {
    const now = pomodoroAudio.currentTime;
    // A soft, short bell notification, not background music.
    for (const [frequency,volume,decay] of [[660,0.055,0.74],[1320,0.012,0.38]]) {
      const tone = pomodoroAudio.createOscillator(), gain = pomodoroAudio.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001,now);
      gain.gain.exponentialRampToValueAtTime(volume,now+0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001,now+decay);
      tone.connect(gain); gain.connect(pomodoroAudio.destination);
      tone.start(now); tone.stop(now+decay+0.03);
      tone.onended=()=>{tone.disconnect();gain.disconnect()};
    }
  } catch { /* Audio availability should never block a session. */ }
}
const widgetStyles = `
#pink-mini-timer { box-sizing:border-box; width:258px; max-width:calc(100vw - 16px); padding:10px 12px 12px; color:#642b43; background:#fff5f8; border:1px solid #ecc4d3; border-radius:20px; box-shadow:0 12px 42px #652b4335; font:500 13px/1.35 system-ui,sans-serif; text-align:center; }
#pink-mini-timer[hidden] {display:none!important}
#pink-mini-timer:not(.in-pip) {position:fixed; bottom:76px; right:20px; z-index:9999; max-height:calc(100dvh - 16px); overflow:auto}
#pink-mini-timer * {box-sizing:border-box}
#pink-mini-timer .mini-top {display:flex; align-items:center; justify-content:space-between; gap:4px; cursor:grab; touch-action:none; user-select:none; padding:0 0 4px; font-size:11px; font-weight:800; letter-spacing:.075em; color:#a15974}
#pink-mini-timer .mini-top:active {cursor:grabbing}
#pink-mini-timer .mini-brand {display:flex; align-items:center; gap:5px}
#pink-mini-timer .mini-icon {padding:2px 6px; min-width:28px; min-height:28px; font-size:16px; border:0; background:transparent; color:#a15974; cursor:pointer}
#pink-mini-timer .mini-mode {display:inline-flex; align-items:center; justify-content:center; padding:3px 12px; border-radius:100px; background:#f6dbe4; color:#a13b62; font-size:11px; font-weight:750}
#pink-mini-timer[data-mode="break"] .mini-mode {background:#dceee0; color:#397248}
#pink-mini-timer .mini-art {height:91px; display:grid; place-items:center; margin:4px 0 2px}
#pink-mini-timer .tomato {position:relative; height:78px; width:104px; background:radial-gradient(ellipse at 29% 20%,#ffb3a5 0%,#fb6a61 23%,#f24149 50%,#d51c38 100%); border-radius:48% 48% 47% 47% / 46% 46% 55% 55%; box-shadow:inset -6px -9px 10px #9f0c2b2e,0 6px 9px #b22b3b20; transform-origin:50% 86%; }
#pink-mini-timer[data-running="true"] .tomato {animation:pink-tomato-tick 1.8s ease-in-out infinite}
#pink-mini-timer .tomato:before {content:""; position:absolute; inset:3px 25px 3px; border-radius:50%; box-shadow:inset 4px 0 6px #ff9a8144,inset -4px 0 6px #cf1c3544; pointer-events:none}
#pink-mini-timer .tomato-stem {position:absolute; left:48%; top:-9px; width:7px; height:17px; background:linear-gradient(90deg,#1d7741,#58a45c); border-radius:3px 3px 0 0; transform:rotate(8deg)}
#pink-mini-timer .tomato-leaves {position:absolute; left:24px; top:-3px; width:56px; height:19px; background:linear-gradient(135deg,#62a459,#21773f); clip-path:polygon(50% 5%,65% 24%,100% 14%,73% 50%,95% 92%,57% 63%,51% 99%,43% 63%,8% 87%,25% 48%,0 17%,34% 24%)}
#pink-mini-timer .tomato-arrow {position:absolute; top:27px; left:calc(50% - 5px); width:10px; height:8px; background:#fff2e9; clip-path:polygon(0 0,100% 0,50% 100%); z-index:1}
#pink-mini-timer .tomato-dial {position:absolute; inset:37px 0 11px; overflow:hidden; border-top:3px solid #ba2340; border-radius:0 0 48% 48% / 0 0 70% 70%; background:#ef4656; color:#fff9ed}
#pink-mini-timer .tomato-ticks {height:9px; background:repeating-linear-gradient(90deg,#fff5e8 0 1px,transparent 1px 5px); background-position:var(--dial-shift,0px) 0; transition:background-position .25s linear}
#pink-mini-timer .tomato-numbers {display:flex; justify-content:space-evenly; font:700 8px/1.2 system-ui,sans-serif; margin:1px 4px 0}
#pink-mini-timer .mini-clock {font:750 38px/1 system-ui,sans-serif; letter-spacing:-2px; font-variant-numeric:tabular-nums; color:#56283e}
#pink-mini-timer .mini-topic {font-size:12px; font-weight:650; color:#9b5670; margin:5px 0 10px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis}
#pink-mini-timer .mini-progress {height:4px;background:#efd4de;border-radius:4px;overflow:hidden;margin:5px 0 9px}
#pink-mini-timer .mini-progress > span {height:100%;display:block;background:#e66a91;border-radius:4px;width:0%;transition:width .25s linear}
#pink-mini-timer[data-mode="break"] .mini-progress > span {background:#6ebd82}
#pink-mini-timer .mini-actions {display:flex; gap:6px; justify-content:center}
#pink-mini-timer .mini-action {font:700 12px/1 system-ui,sans-serif; min-height:34px; padding:8px 14px; border-radius:10px; border:1px solid #ecc4d3; background:#fff; color:#7e3655; cursor:pointer; flex:1}
#pink-mini-timer .mini-action.primary {background:#bc5178;color:white;border-color:#bc5178}
#pink-mini-timer.in-pip {position:relative; width:100%; max-width:none; min-height:100%; border:0; border-radius:0; box-shadow:none; display:flex; flex-direction:column; justify-content:center}
#pink-mini-timer.in-pip .mini-top {cursor:default}
#pink-mini-timer.in-pip .mini-float {display:none}
@keyframes pink-tomato-tick {0%,100%{transform:rotate(-3deg) translateY(0)}50%{transform:rotate(3deg) translateY(-2px)}}
@media (prefers-reduced-motion:reduce) {#pink-mini-timer .tomato {animation:none!important} #pink-mini-timer .tomato-ticks,#pink-mini-timer .mini-progress>span {transition:none!important}}
`;
function installWidgetStyles(doc) {
  if (doc.getElementById('pink-mini-style')) return;
  const style = doc.createElement('style'); style.id='pink-mini-style'; style.textContent=widgetStyles; doc.head.appendChild(style);
}
function getWidgetRoot() {
  if (widgetRoot) return widgetRoot;
  installWidgetStyles(document);
  widgetRoot = document.createElement('div'); widgetRoot.setAttribute('role','complementary');
  widgetRoot.id='pink-mini-timer'; widgetRoot.hidden=true; widgetRoot.setAttribute('aria-label','Floating Pomodoro timer');
  widgetRoot.innerHTML=`
    <div class="mini-top" data-mini-drag><div class="mini-brand">✿ PINK HOUR</div><div>
      <button class="mini-icon mini-float" data-mini-float title="Open always-on-top timer" aria-label="Open always-on-top timer">↗</button>
      <button class="mini-icon" data-mini-hide title="Hide mini timer" aria-label="Hide mini timer">×</button></div></div>
    <div><span class="mini-mode">FOCUS</span></div>
    <div class="mini-art" aria-hidden="true"><div class="tomato"><div class="tomato-stem"></div><div class="tomato-leaves"></div><div class="tomato-arrow"></div><div class="tomato-dial"><div class="tomato-ticks"></div><div class="tomato-numbers"><span>15</span><span>10</span><span>5</span><span>0</span><span>55</span></div></div></div></div>
    <div class="mini-clock" role="timer" aria-label="Time remaining">25:00</div>
    <div class="mini-topic"></div>
    <div class="mini-progress"><span></span></div>
    <div class="mini-actions"><button class="mini-action primary" data-mini-pause>Pause</button><button class="mini-action" data-mini-end>End</button></div>`;
  widgetRoot.querySelector('[data-mini-pause]').onclick=()=>startPause(false);
  widgetRoot.querySelector('[data-mini-end]').onclick=()=>finishTimer(false);
  widgetRoot.querySelector('[data-mini-float]').onclick=()=>openTimerWidget();
  widgetRoot.querySelector('[data-mini-hide]').onclick=()=>{widgetDismissed=true; closeTimerWidget()};
  const handle=widgetRoot.querySelector('[data-mini-drag]');
  let drag=null;
  handle.addEventListener('pointerdown',e=>{
    if (pipWindow || e.target.closest('button') || e.button!==0) return;
    const rect=widgetRoot.getBoundingClientRect();
    drag={x:e.clientX-rect.left,y:e.clientY-rect.top};
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove',e=>{
    if (!drag || pipWindow) return;
    const x=Math.max(0,Math.min(innerWidth-widgetRoot.offsetWidth,e.clientX-drag.x));
    const y=Math.max(0,Math.min(innerHeight-widgetRoot.offsetHeight,e.clientY-drag.y));
    Object.assign(widgetRoot.style,{left:x+'px',top:y+'px',right:'auto',bottom:'auto'});
  });
  const stopDrag=()=>{drag=null};
  handle.addEventListener('pointerup',stopDrag);
  handle.addEventListener('pointercancel',stopDrag);
  handle.addEventListener('lostpointercapture',stopDrag);
  window.addEventListener('resize',()=>{
    if (!pipWindow && widgetRoot.style.left && !widgetRoot.hidden) {
      widgetRoot.style.left=Math.max(0,Math.min(innerWidth-widgetRoot.offsetWidth,parseFloat(widgetRoot.style.left)))+'px';
      widgetRoot.style.top=Math.max(0,Math.min(innerHeight-widgetRoot.offsetHeight,parseFloat(widgetRoot.style.top)))+'px';
    }
  });
  document.body.appendChild(widgetRoot);
  return widgetRoot;
}
function restoreWidgetToPage() {
  if (!widgetRoot) return;
  widgetRoot.classList.remove('in-pip');
  document.body.appendChild(widgetRoot);
  widgetRoot.hidden=!data.timer || widgetDismissed || !timerPreference('floatingTimer',true);
}
function closeTimerWidget() {
  const activeWindow=pipWindow;
  pipWindow=null;
  restoreWidgetToPage();
  if (widgetRoot) widgetRoot.hidden=true;
  if (activeWindow && !activeWindow.closed) activeWindow.close();
}
async function openTimerWidget() {
  if (!data.timer) return;
  widgetDismissed=false;
  const root=getWidgetRoot(); root.hidden=false;
  syncTimerWidget();
  if (pipWindow || pipOpening || !window.documentPictureInPicture?.requestWindow) return;
  // Request the PiP window directly during the Start button's user gesture.
  pipOpening=true;
  try {
    const opened=await window.documentPictureInPicture.requestWindow({width:270,height:278});
    if (!data.timer || widgetDismissed || !timerPreference('floatingTimer',true)) {opened.close();return}
    pipWindow=opened;
    const doc=opened.document;
    doc.title='PINK HOUR · Pomodoro';
    doc.body.style.cssText='margin:0;min-height:100dvh;background:#fff5f8;display:flex;align-items:stretch;';
    installWidgetStyles(doc);
    root.classList.add('in-pip'); doc.body.appendChild(root);
    opened.addEventListener('pagehide',()=>{
      if (pipWindow===opened) {pipWindow=null;restoreWidgetToPage();syncTimerWidget()}
    },{once:true});
    syncTimerWidget();
  } catch {
    // Unsupported, blocked, or no user gesture: the draggable page widget remains.
    restoreWidgetToPage();
  } finally {pipOpening=false}
}
function displayTime(left) {
  const seconds=Math.max(0,left);
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function syncTimerWidget() {
  const t=data.timer;
  if (!t || !timerPreference('floatingTimer',true) || widgetDismissed) {
    if(pipWindow || (widgetRoot&&!widgetRoot.hidden))closeTimerWidget();
    return;
  }
  const root=getWidgetRoot(), left=Math.max(0,Math.ceil((t.target-elapsed(t))/1000));
  const progress=Math.max(0,Math.min(1,elapsed(t)/t.target));
  root.hidden=false; root.dataset.mode=t.mode; root.dataset.running=String(t.running);
  root.querySelector('.mini-mode').textContent=t.mode==='break'?'BREAK':'FOCUS';
  root.querySelector('.mini-clock').textContent=displayTime(left);
  const title=t.taskTitle || t.categoryName || 'Focus session';
  root.querySelector('.mini-topic').textContent=title;
  root.querySelector('.mini-topic').title=title;
  root.querySelector('.mini-progress > span').style.width=progress*100+'%';
  root.querySelector('.tomato').style.setProperty('--dial-shift',(-progress*75)+'px');
  root.querySelector('[data-mini-pause]').textContent=t.running?'Pause':'Resume';
  root.querySelector('[data-mini-float]').hidden=!window.documentPictureInPicture?.requestWindow;
}
function timerView() {
  const t=data.timer,mode=t?.mode||timerMode;
  return '<div class="two">'+panel('Focus timer',
    '<div class="row" style="justify-content:center"><button onclick="switchMode(\'focus\')" class="'+(mode==='focus'?'primary':'')+'">Focus</button><button onclick="switchMode(\'break\')" class="'+(mode==='break'?'primary':'')+'">Break</button></div>'+
    '<div class="timer" id="timerRing" style="--pct:0%"><div class="timerinner"><small>'+mode.toUpperCase()+'</small><div class="clock" id="clock">00:00</div></div></div>'+
    '<div class="row" style="justify-content:center"><button id="pomodoro-start" class="primary" onclick="startPause()">'+(t?.running?'Pause':t?'Resume':'Start')+'</button><button onclick="finishTimer(false)">End session</button>'+(t?'<button onclick="setTimerPreference(\'floatingTimer\',true)">Open mini timer ↗</button>':'')+'</div>')+
    panel('Session setup','<label>Associated task</label><select id="pomodoro-task" '+(t?'disabled':'')+' onchange="timerTask=this.value">'+options([['','None'],...data.tasks.filter(t=>!t.archived&&!t.completedAt).map(t=>[t.id,t.title])],t?.taskId||timerTask)+'</select>'+
    '<label>Category</label><select id="pomodoro-category" '+(t?'disabled':'')+' onchange="timerCat=this.value">'+options([['','Uncategorized'],...catOptions()],t?.category||timerCat)+'</select>'+
    '<label>Hashtags</label><input id="pomodoro-tags" '+(t?'disabled':'')+' value="'+esc(t?.tags?.join(' ')||timerTags)+'" onchange="timerTags=this.value">'+
    '<div style="border-top:1px solid var(--line);margin-top:16px;padding-top:12px"><label style="display:flex;align-items:center;gap:8px"><input id="pomodoro-auto" type="checkbox" style="width:auto" '+(timerPreference('autoCycle',false)?'checked':'')+' onchange="setTimerPreference(\'autoCycle\',this.checked)"> Automatically alternate focus and break</label>'+
    '<small>Focus '+data.settings.focus+' min → break '+data.settings.break+' min → focus on the same topic. End session stops the cycle.</small>'+
    '<label style="display:flex;align-items:center;gap:8px"><input id="pomodoro-float" type="checkbox" style="width:auto" '+(timerPreference('floatingTimer',true)?'checked':'')+' onchange="setTimerPreference(\'floatingTimer\',this.checked)"> Show floating tomato timer</label>'+
    '<label style="display:flex;align-items:center;gap:8px"><input id="pomodoro-chime" type="checkbox" style="width:auto" '+(timerPreference('softChime',true)?'checked':'')+' onchange="setTimerPreference(\'softChime\',this.checked)"> Soft completion bell</label></div>'+
    '<p class="muted" style="margin-top:15px">Only elapsed, recorded focus or break time contributes to your analytics. Always-on-top mode requires a supporting browser; otherwise the mini timer stays inside PINK HOUR.</p>')+
    '</div>'+panel('Recent sessions',data.sessions.slice(-5).reverse().map(sessionRow).join('')||empty('No sessions yet.'));
}
function switchMode(m){if(data.timer)return alert('End the current session first.');timerMode=m;render()}
function elapsed(t){return Math.max(0,t.elapsed+(t.running?Date.now()-t.last:0))}
function freshTimer(mode, context) {
  const now=Date.now(), minutes=Number(data.settings[mode]);
  const target=(Number.isFinite(minutes)&&minutes>0?minutes:(mode==='focus'?25:5))*60000;
  return {
    mode,target,start:now,last:now,elapsed:0,segments:[],running:true,
    category:context.category,categoryName:context.categoryName,categoryColor:context.categoryColor,
    taskId:context.taskId,taskTitle:context.taskTitle,tags:[...(context.tags||[])]
  };
}
function startPause(openWidget=true) {
  unlockPomodoroAudio();
  const t=data.timer;
  if (!t) {
    const taskObj=task(timerTask), c=timerCat||taskObj?.category||'';
    data.timer=freshTimer(timerMode,{category:c,categoryName:cat(c).name,categoryColor:cat(c).color,
      taskId:timerTask,taskTitle:taskObj?.title||'',tags:[...new Set([...tags(timerTags),...(taskObj?.tags||[])])]});
    widgetDismissed=false;
    if(openWidget && timerPreference('floatingTimer',true))openTimerWidget();
  } else if(t.running) {
    if(elapsed(t)>=t.target){finishTimer(true);return}
    const now=Date.now(); t.segments=t.segments||[];
    t.segments.push({start:t.last,end:now});
    t.elapsed=Math.min(t.target,elapsed(t)); t.running=false;
  } else {
    t.running=true;t.last=Date.now();
  }
  save();render();
}
function finishTimer(completed) {
  const t=data.timer;if(!t)return;
  const active=Math.min(t.target,elapsed(t)), now=Date.now();
  const end=t.running?Math.min(now,t.last+Math.max(0,t.target-t.elapsed)):now;
  if(t.running){t.segments=t.segments||[];t.segments.push({start:t.last,end})}
  if(active>0)data.sessions.push({...t,id:uid(),end,activeMs:active,completed});
  if(completed)ringPomodoro();
  if(completed && timerPreference('autoCycle',false)) {
    timerMode=t.mode==='focus'?'break':'focus';
    data.timer=freshTimer(timerMode,t);
  } else {
    timerMode=t.mode; data.timer=null; widgetDismissed=false; closeTimerWidget();
  }
  save();render();
}
function tick() {
  const t=data.timer;
  if(t&&t.running&&elapsed(t)>=t.target){finishTimer(true);return}
  const target=t?.target||Number(data.settings[timerMode])*60000;
  const left=Math.max(0,Math.ceil((target-(t?elapsed(t):0))/1000));
  if($('clock')) {
    $('clock').textContent=displayTime(left);
    $('timerRing').style.setProperty('--pct',Math.max(0,Math.min(100,(1-left*1000/target)*100))+'%');
  }
  syncTimerWidget();
}
setInterval(tick,250);
document.addEventListener('visibilitychange',tick);

function categoryForm(id){let c=data.categories.find(x=>x.id===id)||{id:uid(),name:'',color:'#E88EAD'};openForm('Category',field('Name','text',c.name,'required')+field('Color','color',c.color),v=>{c.name=v.Name;c.color=v.Color;if(!id)data.categories.push(c)},id?()=>{c.archived=true}:null)}function settings(){return panel('Preferences','<label>Appearance</label><select onchange="setTheme(this.value)">'+options([['system','System default'],['light','Blush Pink'],['dark','Midnight Rose']],data.settings.theme)+'</select><form onsubmit="saveSettings(event)">'+field('Focus minutes','number',data.settings.focus,'min="1" max="180" required')+field('Break minutes','number',data.settings.break,'min="1" max="60" required')+field('Daily goal minutes','number',data.settings.goal,'min="1" max="1440" required')+'<button class="primary" style="margin-top:15px">Save settings</button></form><hr style="border:0;border-top:1px solid var(--line);margin:24px 0"><h2>Data & backup</h2><small>Local browser storage · '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'</small><div class="row" style="margin-top:12px"><button onclick="exportData()">Export JSON</button><button onclick="$(\'restore\').click()">Import backup</button><input id="restore" type="file" accept=".json" hidden style="display:none" onchange="importData(this)"></div>')}function saveSettings(e){e.preventDefault();let v=Object.fromEntries(new FormData(e.target));if(!data.goals.length)data.goals.push({date:dateKey(data.created),minutes:data.settings.goal});data.settings.focus=+v['Focus minutes'];data.settings.break=+v['Break minutes'];data.settings.goal=+v['Daily goal minutes'];data.goals.push({date:today(),minutes:data.settings.goal});save();render()}function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='pink-hour-backup.json';a.click();URL.revokeObjectURL(a.href)}async function importData(i){try{let x=JSON.parse(await i.files[0].text());if(x.version!==1||!['tasks','sessions','events','categories','goals'].every(k=>Array.isArray(x[k]))||!x.settings||!x.reviews)throw Error();if(confirm('Replace local data with this backup?')){data=x;save();theme();render()}}catch{alert('Invalid backup')}}
function render(){sidebar();$('heading').textContent=page;$('todaylabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});let html='';if(page==='Dashboard')html=dashboard();else if(page==='Focus Timer')html=timerView();else if(page==='My Tasks')html=panel('All tasks','<button class="primary" onclick="taskForm()">＋ Add task</button>'+data.tasks.filter(t=>!t.archived).map(t=>taskRow(t)).join('')+(!data.tasks.length?empty('Your task list is empty.'):''));else if(page==='Daily Planner')html=planner();else if(page==='Calendar')html=calendar();else if(page==='Categories')html=panel('Your categories','<button class="primary" onclick="categoryForm()">＋ Category</button>'+data.categories.filter(c=>!c.archived).map(c=>'<div class="item"><span class="dot" style="background:'+c.color+'"></span><b class="grow">'+esc(c.name)+'</b><button onclick="categoryForm(\''+c.id+'\')">Edit</button></div>').join(''));else if(page==='Hashtags'){let ts={};[...data.tasks,...data.sessions,...data.events].forEach(t=>(t.tags||[]).forEach(x=>ts[x]=(ts[x]||0)+1));html=panel('Hashtags',Object.entries(ts).map(([k,v])=>'<div class="item"><b class="grow">#'+esc(k)+'</b>'+v+' records</div>').join('')||empty('Add hashtags to tasks, events or sessions.'))}else if(page==='Focus History')html=panel('Recorded sessions',data.sessions.slice().reverse().map(sessionRow).join('')||empty('No recorded sessions.'));else if(page.includes('Analytics'))html=analytics({Daily:'day',Weekly:'week',Monthly:'month',Yearly:'year'}[page.split(' ')[0]]);else html=settings();$('view').innerHTML=html;tick()}theme();save();render();

window.pinkApp = {
 snapshot: () => JSON.parse(JSON.stringify(data)),
 replace: value => { data = value; localStorage.setItem('pink-hour-v1',JSON.stringify(data)); theme();render(); },
 restoreDefault: () => { data = JSON.parse(JSON.stringify(defaults)); localStorage.removeItem('pink-hour-v1'); theme();render(); }
};
window.dispatchEvent(new Event('pink-app-ready'));

