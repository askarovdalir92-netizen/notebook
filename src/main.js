import { cloud, authErrorText } from './cloud.js';
import { platform } from './platform.js';
import { pad, key, fromKey, addDays, toMin, fromMin, monday, httpsUrl, isRec, occursOn, occDone, habitOn, habitStreak, parseLocal, extractActions, parseICS, expandICS, buildXlsx } from './core.js';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()};
const todayK=()=>key(new Date());
const MG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MN=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const WD=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
const WDS=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const wds=d=>WDS[(d.getDay()+6)%7];
const PR={low:{n:'Низкая',o:0},normal:{n:'Обычная',o:1},high:{n:'Высокая',o:2},urgent:{n:'Срочно',o:3}};
const FREQ={none:'Не повторять',daily:'каждый день',weekdays:'по будням',weekly:'каждую неделю',monthly:'каждый месяц'};
const REM=[['','Без напоминания'],['0','В момент начала'],['5','За 5 минут'],['10','За 10 минут'],['15','За 15 минут'],['30','За 30 минут'],['60','За 1 час'],['180','За 3 часа'],['1440','За 1 день']];
const PAL=['#2f3cc9','#0ea5e9','#14b8a6','#65a30d','#e57f00','#ff4a2e','#d946ef','#8b5cf6','#a16207','#64748b'];
const BUILTIN=[
  {id:'b1',name:'Созвон 30 мин',type:'meeting',dur:30,remind:10},
  {id:'b2',name:'Встреча 1 час',type:'meeting',dur:60,remind:15},
  {id:'b3',name:'Планёрка по будням',type:'meeting',title:'Планёрка',start:'10:00',dur:30,remind:10,repeat:{freq:'weekdays',until:null}},
  {id:'b4',name:'Срочная задача',type:'task',priority:'urgent'}];
const H=48;
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const UIK=platform.widget?'planner.ui.w':'planner.ui';const ui=LS.get(UIK,{view:platform.widget?'day':undefined});
const F0=()=>({q:'',status:'all',period:'all',type:'',who:'',sort:'date',prio:[],tags:[]});
const VERSION='1.4.0';
const PLAT={android:'Android',extension:'Chrome',web:'Браузер'};
const S={mine:[],teamItems:[],myGoals:[],teamGoals:[],habits:[],trashMine:[],trashTeam:[],trash:[],dir:[],groups:[],meta:{},tg:null,ext:{},extErr:{},pendingAction:null,goals:[],acc:null,gview:'active',adm:{users:[],act:[],settings:{},q:'',st:'',au:'',arm:null},items:[],set:{tagColors:{},saved:[],templates:[]},tab:ui.tab||'day',view:ui.view||'week',cur:new Date(),f:F0(),ov:'week',pick:null,mode:'init',reset:true};
let teamUnsub=null,dirUnsub=null,metaUnsub=null,tgUnsub=null,purged=false,accUnsub=null,admUnsubs=[],gMode='in',pendingName='',justLogged=false,lastTouch=0,lastTouchJ='',geG=null,col=null,desktop=null,dict=null,sample=null,uid=null,migrated=false,audio=null,lastBadge=null,unsub=null,pendingOpen=null,lastSched='';
const chains={};
const newId=()=>'i'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const findIt=id=>S.items.find(x=>x.id===id);
const myName=()=>(S.acc&&S.acc.name)||(cloud.user()&&cloud.user().email)||'';
const dirName=id=>{const d=S.dir.find(x=>x.uid===id);return d?(d.name||d.email):''};
const colleagues=()=>S.dir.filter(d=>d.uid!==uid).sort((a,b)=>(a.name||a.email||'').localeCompare(b.name||b.email||'','ru'));
const teamOn=()=>S.mode==='cloud'&&colleagues().length>0;
const tagColor=it=>{for(const t of it.tags||[]){const c=S.set.tagColors[t];if(/^#[0-9a-f]{6}$/i.test(c||''))return c}return null};
const tcStyle=it=>{const c=tagColor(it);return c?`--tc:${c}`:''};

/* ---------- хранение и синхронизация ---------- */
const FIELDS=['type','title','date','start','end','priority','tags','remind','comment','done','created','updated','repeat','exdates','doneDates','subtasks','people','place','goalId','focusDate','deletedAt','stage','rank'];
const TEAMF=['owner','ownerName','assignee','assigneeName'];
function clean(it){const o={kind:'item'};for(const f of FIELDS)o[f]=it[f]===undefined?null:it[f];
  o.tags=[...(it.tags||[])];o.people=[...(it.people||[])];o.exdates=[...(it.exdates||[])];o.doneDates=[...(it.doneDates||[])];
  o.subtasks=(it.subtasks||[]).map(s=>({id:s.id,t:s.t,done:!!s.done,who:s.who||null}));o.repeat=isRec(it)?{freq:it.repeat.freq,until:it.repeat.until||null}:null;o.done=!!it.done;return o}
function teamFields(o,it){for(const f of TEAMF)o[f]=it[f]??null;o.members=[...new Set(it.members||[])];return o}
const cleanTeam=it=>teamFields(clean(it),it);
const clone=it=>JSON.parse(JSON.stringify(it));
function write(id,fn){chains[id]=(chains[id]||Promise.resolve()).then(fn).catch(e=>toast(e&&e.code==='quota_exceeded'?'Хранилище заполнено — удалите старые записи':e&&e.code==='permission-denied'?'Нет прав на это изменение':'Не удалось сохранить, проверьте связь'))}
function rebuild(){S.items=[...S.mine,...S.teamItems];S.goals=[...S.myGoals,...S.teamGoals];S.trash=[...S.trashMine,...S.trashTeam].sort((a,b)=>(b.deletedAt||0)-(a.deletedAt||0))}
const upsert=(arr,x)=>{const i=arr.findIndex(y=>y.id===x.id);if(i>=0)arr[i]=x;else arr.push(x)};
function persistLocal(){if(S.mode!=='local')return;LS.set('planner.items',S.mine);LS.set('planner.goals',S.myGoals);LS.set('planner.habits',S.habits);LS.set('planner.trash',S.trashMine)}
function save(it,quiet){
  it.updated=Date.now();if(!it.created)it.created=it.updated;
  if(it.shared){upsert(S.teamItems,it);if(S.mode==='cloud'){const b=cleanTeam(it);write(it.id,()=>cloud.teamSet(it.id,b))}}
  else{upsert(S.mine,it);if(S.mode==='cloud'){const b=clean(it);write(it.id,()=>col.doc(it.id).set(b))}else persistLocal()}
  rebuild();if(!quiet)render();
}
function hardDeletePersonal(id){S.mine=S.mine.filter(x=>x.id!==id);S.myGoals=S.myGoals.filter(x=>x.id!==id);if(S.mode==='cloud')write(id,()=>col.doc(id).delete());else persistLocal()}
/** Корзина: мягкое удаление на 30 дней. */
function trashObj(kind,obj){
  if(!obj)return;const c=clone(obj);c.deletedAt=Date.now();
  if(kind==='item'){if(c.shared){S.teamItems=S.teamItems.filter(x=>x.id!==c.id);if(S.mode==='cloud'){const b=cleanTeam(c);write(c.id,()=>cloud.teamSet(c.id,b))}}else{S.mine=S.mine.filter(x=>x.id!==c.id);if(S.mode==='cloud'){const b=clean(c);write(c.id,()=>col.doc(c.id).set(b))}}}
  else if(kind==='goal'){if(c.shared){S.teamGoals=S.teamGoals.filter(x=>x.id!==c.id);if(S.mode==='cloud'){const b=cleanTeamGoal(c);write(c.id,()=>cloud.teamSet(c.id,b))}}else{S.myGoals=S.myGoals.filter(x=>x.id!==c.id);if(S.mode==='cloud'){const b=cleanGoal(c);write(c.id,()=>col.doc(c.id).set(b))}}}
  else if(kind==='habit'){S.habits=S.habits.filter(x=>x.id!==c.id);if(S.mode==='cloud'){const b=cleanHabit(c);write(c.id,()=>col.doc(c.id).set(b))}}
  (c.shared?S.trashTeam:S.trashMine).push({...c,_kind:kind});persistLocal();rebuild();render();
  toast((kind==='goal'?'Цель':kind==='habit'?'Привычка':'Запись')+' в корзине',{undo:()=>restoreObj({...c,_kind:kind})});
}
function restoreObj(t){
  const c=clone(t),k=c._kind;delete c._kind;delete c.deletedAt;
  S.trashMine=S.trashMine.filter(x=>x.id!==t.id);S.trashTeam=S.trashTeam.filter(x=>x.id!==t.id);
  if(k==='goal')saveGoal(c);else if(k==='habit')saveHabit(c);else save(c);
}
function purgeObj(t){
  S.trashMine=S.trashMine.filter(x=>x.id!==t.id);S.trashTeam=S.trashTeam.filter(x=>x.id!==t.id);
  if(S.mode==='cloud')write(t.id,()=>t.shared?cloud.teamDelete(t.id):col.doc(t.id).delete());else persistLocal();rebuild();render();
}
const removeItem=id=>trashObj('item',findIt(id));
function saveSet(){
  if(S.mode==='cloud'){const body={kind:'settings',...clone(S.set)};write('settings',()=>col.doc('settings').set(body))}else LS.set('planner.settings',S.set);
  render();
}
let syncText='Подключение…';
function setStatus(kind,t){syncText=t;$('#sdot').className='dot '+kind;$('#sync').title=t;$('#sync').setAttribute('aria-label',t)}
function setFrom(d){const s=d||{};S.set={tagColors:{...(s.tagColors||{})},saved:clone(s.saved||[]),templates:clone(s.templates||[]),
  theme:s.theme&&s.theme.pal?{pal:String(s.theme.pal),mode:String(s.theme.mode||'auto')}:null,evening:{on:true,at:'19:00',...(s.evening||{})},weekly:{on:true,at:'17:00',...(s.weekly||{})},extRemind:s.extRemind===undefined?10:s.extRemind,calendars:clone(s.calendars||[])}}
function useLocal(){stopTeam();if(unsub){unsub();unsub=null}S.mode='local';S.mine=LS.get('planner.items',[]);S.myGoals=LS.get('planner.goals',[]);S.habits=LS.get('planner.habits',[]);S.trashMine=LS.get('planner.trash',[]);S.teamItems=[];S.teamGoals=[];S.trashTeam=[];
  setFrom(LS.get('planner.settings',{}));rebuild();purgeOld();setStatus('warn','Только на этом устройстве — нажмите, чтобы войти');loadCalendars();render()}
function purgeOld(){const lim=Date.now()-30*864e5;for(const t of S.trash.filter(x=>x.deletedAt<lim&&(!x.shared||x.owner===uid)))purgeObj(t)}
function startCloud(){
  if(unsub)unsub();migrated=false;purged=false;S.mode='cloud';S.setLoaded=false;col=cloud.collection(uid);setStatus('','Подключение…');
  const timer=setTimeout(()=>setStatus('warn','Нет связи с облаком — данные могут быть неактуальны'),10000);
  unsub=col.onSnapshot(snap=>{
    const its=[],gs=[],hs=[],tr=[];let st=null;
    for(const d of snap.docs){const v=clone({...d.data(),id:d.id});if(d.id==='settings'){st=v;continue}
      const k=v.kind;if(k!=='item'&&k!=='goal'&&k!=='habit')continue;
      if(v.deletedAt){tr.push({...v,_kind:k});continue}(k==='item'?its:k==='goal'?gs:hs).push(v)}
    const first=!S.setLoaded;S.mine=its;S.myGoals=gs;S.habits=hs;S.trashMine=tr;setFrom(st);S.setLoaded=true;rebuild();syncTheme();
    if(!snap.metadata.fromCache){clearTimeout(timer);setStatus('ok','Синхронизировано: '+(cloud.user()?.email||''));migrate(!st);if(!purged){purged=true;purgeOld()}}
    if(first)loadCalendars();
    render();
  },e=>{clearTimeout(timer);setStatus('warn',e&&e.code==='permission-denied'?'Нет доступа к базе — проверьте правила Firestore':'Синхронизация недоступна')});
}
function migrate(noSettings){
  if(migrated)return;migrated=true;
  const loc=LS.get('planner.items',[]),have=new Set(S.mine.map(x=>x.id));
  loc.filter(x=>!have.has(x.id)).forEach(x=>{const b=clean(x);write(x.id,()=>col.doc(x.id).set(b))});
  if(loc.length)LS.set('planner.items',[]);
  const lg=LS.get('planner.goals',[]),hg=new Set(S.myGoals.map(x=>x.id));lg.filter(g=>!hg.has(g.id)).forEach(g=>{const b=cleanGoal(g);write(g.id,()=>col.doc(g.id).set(b))});if(lg.length)LS.set('planner.goals',[]);
  const lh=LS.get('planner.habits',[]),hh=new Set(S.habits.map(x=>x.id));lh.filter(h=>!hh.has(h.id)).forEach(h=>{const b=cleanHabit(h);write(h.id,()=>col.doc(h.id).set(b))});if(lh.length)LS.set('planner.habits',[]);
  const ls=LS.get('planner.settings',null);if(noSettings&&ls){setFrom(ls);saveSet()}
}
/* ---------- команда: данные ---------- */
function startTeam(){
  stopTeam();
  // Коллеги — только участники моих команд (каждый пользователь обособлен, пока его не пригласили по email).
  dirUnsub=cloud.watchGroups(uid,myEmail(),l=>{S.groups=l;S.dir=groupContacts();render();if(!$('#cs').hidden)renderGroups()},()=>{});
  teamUnsub=cloud.watchTeam(uid,docs=>{
    const ti=[],tg=[],tt=[];
    for(const d of docs){const v={...clone(d),shared:true};if(v.deletedAt){if(v.owner===uid)tt.push({...v,_kind:v.kind==='goal'?'goal':'item'});continue}(v.kind==='goal'?tg:ti).push(v)}
    teamDiff(ti,tg);S.teamItems=ti;S.teamGoals=tg;S.trashTeam=tt;rebuild();refreshOpenEditor();render();
  },()=>{});
  metaUnsub=cloud.watchSettings(m=>{S.meta=m||{};if(!$('#cs').hidden)renderTg()},()=>{});
  tgUnsub=cloud.watchTelegram(uid,t=>{S.tg=t;if(!$('#cs').hidden)renderTg()},()=>{});
}
const myEmail=()=>String((cloud.user()&&cloud.user().email)||(S.acc&&S.acc.email)||'').toLowerCase();
const isMember=g=>(g.members||[]).includes(uid);
function groupContacts(){const m=new Map();for(const g of S.groups||[])if(isMember(g))for(const id of g.members||[]){const n=(g.names||{})[id]||{};if(!m.has(id))m.set(id,{uid:id,name:n.name||'',email:n.email||''})}return [...m.values()]}
function renderGroups(){
  const el=$('#s_grp');if(!el)return;const w=$('#s_grpw');if(S.mode!=='cloud'){w.hidden=true;return}w.hidden=false;
  const gs=S.groups||[],mine=gs.filter(isMember),inv=gs.filter(g=>!isMember(g)),me=myEmail();
  el.innerHTML=`${inv.map(g=>`<div class="grpc inv"><div><b>${esc(g.name)}</b><span class="hint2">Вас приглашают в команду${(g.names||{})[g.owner]?' · '+esc((g.names[g.owner].name||g.names[g.owner].email)):''}</span></div><div class="gacts"><button type="button" class="btn sm pri" data-gacc="${esc(g.id)}">Принять</button><button type="button" class="btn sm" data-gdec="${esc(g.id)}">Отклонить</button></div></div>`).join('')}
  ${mine.map(g=>{const own=g.owner===uid,names=g.names||{},memEm=new Set((g.members||[]).map(id=>(names[id]&&names[id].email)||''));const pend=(g.emails||[]).filter(e=>!memEm.has(e));
    return `<div class="grpc"><div class="grph"><b>${esc(g.name)}</b><small>${(g.members||[]).length} уч.</small>${own?`<button type="button" class="lnk" data-gdel="${esc(g.id)}">Удалить команду</button>`:`<button type="button" class="lnk" data-gleave="${esc(g.id)}">Выйти</button>`}</div>
    <div class="gml">${(g.members||[]).map(id=>{const n=names[id]||{};return `<span class="gm">${esc(n.name||n.email||'участник')}${id===g.owner?' <small>владелец</small>':''}${own&&id!==uid?`<button type="button" data-grm="${esc(g.id)}" data-gu="${esc(id)}" data-ge="${esc(n.email||'')}" aria-label="Убрать">×</button>`:''}</span>`}).join('')}${pend.map(e=>`<span class="gm pend">${esc(e)} <small>приглашён</small>${own?`<button type="button" data-grm="${esc(g.id)}" data-gu="" data-ge="${esc(e)}" aria-label="Отменить приглашение">×</button>`:''}</span>`).join('')}</div>
    ${own?`<form class="calf" data-ginv="${esc(g.id)}"><input type="email" placeholder="email коллеги" required maxlength="120"><button class="btn sm">Пригласить</button></form>`:''}</div>`}).join('')}
  <form class="calf" id="s_grpnew"><input placeholder="Название новой команды, например «Отдел продаж»" maxlength="60" required><button class="btn sm">Создать</button></form>
  ${!mine.length&&!inv.length?'<p class="hint2">Создайте команду и пригласите коллег по email. Когда они примут приглашение, вы сможете поручать им задачи, звать на встречи и делиться целями. Чужие записи без приглашения не видны.</p>':''}`;
}
function grpErr(e){toast(e&&e.code==='permission-denied'?'Нет прав на это действие':'Не получилось, попробуйте ещё раз')}
document.addEventListener('submit',e=>{const f=e.target;if(!(f instanceof HTMLFormElement))return;
  if(f.id==='s_grpnew'){e.preventDefault();const n=f.querySelector('input').value.trim();if(!n)return;cloud.createGroup(uid,{name:S.acc&&S.acc.name||'',email:myEmail()},n).then(()=>toast('Команда создана — пригласите коллег по email')).catch(grpErr);return}
  if(f.dataset.ginv){e.preventDefault();const em=f.querySelector('input').value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){toast('Проверьте email');return}
    if(em===myEmail()){toast('Это ваш email');return}cloud.inviteToGroup(f.dataset.ginv,em).then(()=>toast('Приглашение отправлено: '+em+' увидит его в Настройках → Команды')).catch(grpErr)}
},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-gacc],[data-gdec],[data-gleave],[data-gdel],[data-grm]');if(!b||!b.closest('#s_grp'))return;
  const me={name:S.acc&&S.acc.name||'',email:myEmail()};
  if(b.dataset.gacc)cloud.acceptGroup(b.dataset.gacc,uid,me).then(()=>toast('Вы в команде')).catch(grpErr);
  else if(b.dataset.gdec)cloud.declineGroup(b.dataset.gdec,me.email).catch(grpErr);
  else if(b.dataset.gleave){if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Точно выйти?';return}cloud.leaveGroup(b.dataset.gleave,uid,me.email).catch(grpErr)}
  else if(b.dataset.gdel){if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Точно удалить?';return}cloud.deleteGroup(b.dataset.gdel).catch(grpErr)}
  else if(b.dataset.grm)cloud.removeFromGroup(b.dataset.grm,b.dataset.gu||null,b.dataset.ge).catch(grpErr);
});
function stopTeam(){for(const f of [teamUnsub,dirUnsub,metaUnsub,tgUnsub])if(f)try{f()}catch(e){}teamUnsub=dirUnsub=metaUnsub=tgUnsub=null;S.groups=[];S.teamItems=[];S.teamGoals=[];S.trashTeam=[];S.dir=[];S.tg=null}
function teamDiff(ti,tg){
  const k='planner.seen.'+uid,seen=LS.get(k,null),ns={};
  for(const it of [...ti,...tg]){
    const c=(it.comments||[]).length,prev=seen&&seen[it.id];ns[it.id]={c,d:!!it.done};
    if(!seen)continue;
    const when=it.date?' — '+dayLabel(it.date).toLowerCase()+(it.start?' в '+it.start:''):'';
    if(!prev){if(it.owner!==uid){
      if(it.kind==='goal')teamNote(`Командная цель от ${it.ownerName||'коллеги'}: ${it.title}`,it.id,'goal');
      else if(it.assignee===uid)teamNote(`Новое поручение от ${it.ownerName||'коллеги'}: ${it.title}${when}`,it.id);
      else teamNote(`${it.type==='meeting'?'Приглашение на встречу':'Вас добавили в задачу'} от ${it.ownerName||'коллеги'}: ${it.title}${when}`,it.id)}continue}
    if(c>prev.c){const last=(it.comments||[])[c-1];if(last&&last.uid!==uid)teamNote(`${last.name||'Коллега'} в «${it.title}»: ${String(last.t).slice(0,140)}`,it.id,it.kind)}
    if(it.kind!=='goal'&&!prev.d&&it.done&&it.owner===uid&&it.assignee&&it.assignee!==uid)teamNote(`${it.assigneeName||'Исполнитель'} выполнил(а): ${it.title}`,it.id);
  }
  LS.set(k,ns);
}
function teamNote(msg,id,kind){
  toast(msg,{actions:[['Открыть',()=>{if(kind==='goal'){const g=findGoal(id);if(g)openGoal(g,false)}else{const it=findIt(id);if(it)openEd(it,false,null)}}]]});
  platform.notifyNow(msg,{id});
}

/* ---------- повторы и вхождения ---------- */
const forDay=k=>S.items.filter(it=>occursOn(it,k)).map(it=>({it,k,done:occDone(it,k)}));
function occsIn(a,b){const out=[];for(let d=fromKey(a);key(d)<=b;d=addDays(d,1))out.push(...forDay(key(d)));return out}
function nextOcc(it){const t=todayK();let d=fromKey(it.date>t?it.date:t);for(let i=0;i<400;i++,d=addDays(d,1)){const k=key(d);if(it.repeat.until&&k>it.repeat.until)break;if(occursOn(it,k)&&!occDone(it,k))return k}return null}
const byTime=(a,b)=>(toMin(a.it.start)??-1)-(toMin(b.it.start)??-1);
const endMin=it=>{const s=toMin(it.start),e=toMin(it.end);return e!=null&&e>s?e:s+60};
function isLate(o){if(o.done||!o.k||isRec(o.it)||o.it.type==='meeting')return false;return o.k+' '+(o.it.end||o.it.start||'23:59')<todayK()+' '+fromMin(nowMin())}
const allTags=()=>[...new Set(S.items.flatMap(x=>x.tags||[]))].sort((a,b)=>a.localeCompare(b,'ru'));
const allPeople=()=>[...new Set(S.items.flatMap(x=>x.people||[]))].sort((a,b)=>a.localeCompare(b,'ru'));
function toggleOcc(it,k){const c=clone(it);if(isRec(c)){const s=new Set(c.doneDates||[]);s.has(k)?s.delete(k):s.add(k);c.doneDates=[...s]}else c.done=!c.done;save(c)}

/* ---------- отрисовка ---------- */
function render(){
  LS.set(UIK,{tab:S.tab,view:S.view});
  const n=new Date(),tk=key(n),td=forDay(tk).filter(o=>!o.done);
  $('#wd').textContent=WD[n.getDay()];$('#tt').textContent=n.getDate()+' '+MG[n.getMonth()];
  const m=td.filter(o=>o.it.type==='meeting').length,t=td.length-m;
  if(!$('#sum').dataset.busy)$('#sum').textContent=S.items.length?(td.length?'Сегодня '+[m?`${m} ${plural(m,'встреча','встречи','встреч')}`:'',t?`${t} ${plural(t,'задача','задачи','задач')}`:''].filter(Boolean).join(' и '):'На сегодня всё свободно'):'Пока пусто — добавьте первую запись';
  $('#cnt').textContent=S.items.filter(it=>isRec(it)?nextOcc(it):!it.done).length||'';
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  if(S.tab==='adm'&&!isAdmin())S.tab='cal';
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  for(const [t,sel] of [['day','#today'],['cal','#cal'],['list','#list'],['board','#board'],['ov','#ovw'],['goals','#goals'],['adm','#adm']])$(sel).hidden=S.tab!==t;
  document.querySelectorAll('.trn').forEach(e=>e.textContent=S.trash.length||'');
  $('#gcnt').textContent=S.goals.filter(g=>g.status!=='done').length||'';
  if(S.tab==='day')renderToday();else if(S.tab==='cal')renderCal();else if(S.tab==='list')renderList();else if(S.tab==='board')renderBoard();else if(S.tab==='goals')renderGoals();else if(S.tab==='adm')renderAdm();else renderOv();
  if(!$('#cd').hidden)renderClose();if(!$('#tr').hidden)renderTrash();if(!$('#wk').hidden)renderWeek();
  touchAcc();
  const late=S.items.filter(it=>isLate({it,k:it.date,done:it.done})).length,badge=String(td.length+late||'');
  if(desktop?.app?.dock&&badge!==lastBadge){lastBadge=badge;desktop.app.dock.setBadge(badge).catch(()=>{})}
  $('#adot').hidden=!(sample&&td.length&&LS.get('planner.planSeen','')!==tk);
  scheduleSoon();widgetPublish(td.length);
  if(pendingOpen&&S.mode!=='init'){const p=pendingOpen;if(String(p.id).startsWith('__')||String(p.id).startsWith('h:')){pendingOpen=null;openTarget(p.id,p.k)}else{const it=findIt(p.id);if(it){pendingOpen=null;openEd(it,false,p.k||null)}}}
  if(S.pendingAction&&S.mode!=='init'&&$('#gate').hidden){const a=S.pendingAction;S.pendingAction=null;setTimeout(()=>runAction(a.a,a.p),50)}
}
function renderCal(){
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===S.view));
  const c=S.cur,v=$('#calv'),old=$('#scroller'),top=old?old.scrollTop:null;
  const rng=(a,b)=>a.getMonth()===b.getMonth()?`${a.getDate()} – ${b.getDate()} ${MG[b.getMonth()]} ${b.getFullYear()}`:`${a.getDate()} ${MG[a.getMonth()]} – ${b.getDate()} ${MG[b.getMonth()]} ${b.getFullYear()}`;
  if(S.view==='month'){$('#range').textContent=MN[c.getMonth()]+' '+c.getFullYear();v.innerHTML=month()}
  else if(S.view==='agenda'){const a=addDays(c,0),b=addDays(c,13);$('#range').textContent=rng(a,b);v.innerHTML=agenda(a)}
  else{
    const days=S.view==='day'?[addDays(c,0)]:Array.from({length:7},(_,i)=>addDays(monday(c),i));
    const a=days[0],b=days[days.length-1];
    $('#range').textContent=S.view==='day'?`${WD[a.getDay()]}, ${a.getDate()} ${MG[a.getMonth()]} ${a.getFullYear()}`:rng(a,b);
    v.innerHTML=timeline(days);
    const sc=$('#scroller');if(S.reset||top==null){const st=days.flatMap(d=>[...forDay(key(d)).filter(o=>o.it.start).map(o=>toMin(o.it.start)),...extOn(key(d)).filter(e=>!e.allDay).map(e=>toMin(e.startT))]);const first=st.length?Math.min(...st):8*60;sc.scrollTop=Math.max(0,Math.min(first,8*60)-30)/60*H}else sc.scrollTop=top;
  }
  S.reset=false;
}
const badge=it=>it.priority==='urgent'||it.priority==='high'?'<em class="bang">!</em>':'';
const recI=it=>isRec(it)?'<em class="rec-i" title="Повторяется">↻</em>':'';
function timeline(days){
  const tk=todayK();
  const head=days.map(d=>`<button class="dh${key(d)===tk?' is-today':''}" data-goday="${key(d)}"><span>${wds(d)}</span><b>${d.getDate()}</b></button>`).join('');
  const ad=days.map(d=>`<div class="ad">${extOn(key(d)).filter(e=>e.allDay).map(extChip).join('')}${goalsOn(key(d)).map(g=>`<button class="chip goal" data-goal="${esc(g.id)}">Цель: ${esc(g.title)}</button>`).join('')}${forDay(key(d)).filter(o=>!o.it.start).map(o=>`<button class="chip p-${esc(o.it.priority)}${o.done?' done':''}" style="${tcStyle(o.it)}" data-id="${esc(o.it.id)}" data-k="${o.k}">${badge(o.it)}${esc(o.it.title)}${recI(o.it)}</button>`).join('')}</div>`).join('');
  const hrs=Array.from({length:23},(_,h)=>`<span style="top:${(h+1)*H}px">${pad(h+1)}:00</span>`).join('');
  const cols=days.map(d=>{const k=key(d);return `<div class="col" data-date="${k}">${layout([...forDay(k).filter(o=>o.it.start),...extOn(k).filter(e=>!e.allDay).map(extOcc)]).map(o=>{const it=o.it;
    const hh=Math.max(22,(o.e-o.s)/60*H-2),sz=hh<40?' short':hh<70?' mid':'';
    if(o.ext)return `<button class="ev ext${sz}" data-ext="${esc(o.ext.ref)}" style="top:${o.s/60*H+1}px;height:${Math.max(22,(o.e-o.s)/60*H-2)}px;left:calc(${o.l/o.n*100}% + 2px);width:calc(${100/o.n}% - 4px);--tc:${o.ext.color};--pc:${o.ext.color}"><b>${esc(it.title)}</b><span>${esc(it.start)}–${esc(it.end)} · ${esc(o.ext.cal)}</span></button>`;
    const sub=[esc(it.start)+(it.end?'–'+esc(it.end):''),it.place?esc(it.place.slice(0,40)):'',(it.people||[]).length?esc(it.people.join(', ')):''].filter(Boolean).join(' · ');
    return `<button class="ev${sz} p-${esc(it.priority)}${o.done?' done':''}" data-id="${esc(it.id)}" data-k="${k}" style="top:${o.s/60*H+1}px;height:${Math.max(22,(o.e-o.s)/60*H-2)}px;left:calc(${o.l/o.n*100}% + 2px);width:calc(${100/o.n}% - 4px);${tcStyle(it)}"><b>${badge(it)}${esc(it.title)}${recI(it)}</b><span>${sub}</span><i class="rz"></i></button>`}).join('')}${k===tk?`<div class="now" style="top:${nowMin()/60*H}px"></div>`:''}</div>`}).join('');
  return `<div class="tlwrap"><div class="tl" style="--n:${days.length};--mw:${days.length>1?'680px':'0'}"><div class="tl-head"><div></div>${head}</div><div class="tl-ad"><div class="adl">весь день</div>${ad}</div><div class="tl-body" id="scroller"><div class="tl-grid" style="height:${24*H}px"><div class="gut">${hrs}</div>${cols}</div></div></div></div>`;
}
function layout(os){
  const a=os.map(o=>{const s=toMin(o.it.start);return{...o,s,e:Math.max(s+20,endMin(o.it))}}).sort((x,y)=>x.s-y.s||y.e-x.e);
  const out=[];let cl=[],lanes=[],cend=-1;
  const flush=()=>{cl.forEach(o=>o.n=lanes.length);out.push(...cl);cl=[];lanes=[]};
  for(const o of a){if(cl.length&&o.s>=cend)flush();let l=lanes.findIndex(e=>e<=o.s);if(l<0){l=lanes.length;lanes.push(o.e)}else lanes[l]=o.e;o.l=l;cl.push(o);cend=Math.max(cend,o.e)}
  if(cl.length)flush();return out;
}
function month(){
  const c=S.cur,start=monday(new Date(c.getFullYear(),c.getMonth(),1)),tk=todayK();
  let h=WDS.map(w=>`<div class="mh">${w}</div>`).join('');
  for(let i=0;i<42;i++){const d=addDays(start,i),k=key(d),os=forDay(k).sort(byTime);
    h+=`<button class="mc${d.getMonth()!==c.getMonth()?' out':''}${k===tk?' is-today':''}" data-goday="${k}"><span class="mn">${d.getDate()}</span>${extOn(k).slice(0,2).map(e=>`<span class="mi ext" style="--tc:${e.color};--pc:${e.color}">${e.allDay?'':`<i>${esc(e.startT)}</i> `}${esc(e.title)}</span>`).join('')}${goalsOn(k).map(g=>`<span class="mi goal" data-goal="${esc(g.id)}">Цель: ${esc(g.title)}</span>`).join('')}${os.slice(0,3).map(o=>`<span class="mi p-${esc(o.it.priority)}${o.done?' done':''}" style="${tcStyle(o.it)}">${o.it.start?`<i>${esc(o.it.start)}</i> `:''}${esc(o.it.title)}</span>`).join('')}${os.length>3?`<span class="more">ещё ${os.length-3}</span>`:''}${os.length?`<span class="dots">${os.slice(0,5).map(o=>`<em class="p-${esc(o.it.priority)}" style="${tcStyle(o.it)}"></em>`).join('')}</span>`:''}</button>`}
  return `<div class="mg">${h}</div>`;
}
function agenda(a){
  let h='';for(let i=0;i<14;i++){const d=addDays(a,i),k=key(d),os=forDay(k).sort(byTime),gs=goalsOn(k);
    const ex=extOn(k);if(!os.length&&!gs.length&&!ex.length)continue;
    h+=`<div class="grp">${esc(dayLabel(k))}<small>${os.length+ex.length}</small></div>${ex.map(extRow).join('')}${gs.map(g=>`<div class="gtasks"><button data-goal="${esc(g.id)}"><b>Срок цели:</b> ${esc(g.title)} · ${Math.round(goalProg(g)*100)}%</button></div>`).join('')}${dsplit(os,o=>row(o,false),'ag')}`}
  return h||'<div class="empty">На эти две недели записей нет.<br><button class="btn pri" data-new="1">Новая запись</button></div>';
}
function dayLabel(k){const tk=todayK();if(k===tk)return'Сегодня';if(k===key(addDays(new Date(),1)))return'Завтра';if(k===key(addDays(new Date(),-1)))return'Вчера';const d=fromKey(k);return `${wds(d)}, ${d.getDate()} ${MG[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`}
function row(o,showDate){
  const it=o.it,late=isLate(o),url=httpsUrl(it.place),subs=it.subtasks||[],sd=subs.filter(s=>s.done).length;
  const meta=[it.type==='meeting'?'Встреча':'Задача',showDate&&o.k?esc(dayLabel(o.k)):'',it.start?esc(it.start)+(it.end?'–'+esc(it.end):''):'',`<span class="pr">${esc(PR[it.priority]?.n||'')}</span>`,
    isRec(it)?'↻ '+FREQ[it.repeat.freq]:'',late?'<span class="late">просрочено</span>':'',subs.length?`${sd}/${subs.length}`:'',it.remind!=null?'с напоминанием':'',
    it.goalId&&findGoal(it.goalId)?'Цель: '+esc(findGoal(it.goalId).title):'',it.shared?teamMeta(it):'',(it.people||[]).length?esc(it.people.join(', ')):'',it.place&&!url?esc(it.place):''].filter(Boolean).map(x=>x.startsWith('<')?x:`<span>${x}</span>`).join('');
  return `<div class="row p-${esc(it.priority)}${o.done?' is-done':''}"><button class="ck" data-toggle="${esc(it.id)}" data-k="${o.k||''}" aria-label="${o.done?'Вернуть в работу':'Отметить выполненным'}"></button><div class="rbw"><button class="rb" data-id="${esc(it.id)}" data-k="${o.k||''}"><b>${esc(it.title)}</b><span class="meta">${meta}</span>${(it.tags||[]).length?`<span class="tags">${it.tags.map(t=>{const c=S.set.tagColors[t];return `<span${/^#[0-9a-f]{6}$/i.test(c||'')?` style="--tc:${c}"`:''}>#${esc(t)}</span>`}).join('')}</span>`:''}${it.comment?`<span class="cm">${esc(it.comment)}</span>`:''}</button>${url?`<a class="plc" href="${esc(url)}" target="_blank" rel="noopener">${esc(it.place.length>60?url.replace('https://','').slice(0,50)+'…':it.place)}</a>`:''}${subs.length&&!o.done?`<div class="subl">${subs.map(s=>`<button class="sb${s.done?' on':''}" data-sub="${esc(it.id)}" data-si="${esc(s.id)}">${esc(s.t)}</button>`).join('')}</div>`:''}</div>${o.done?'':starBtn(it)}${o.done?'':`<button class="pp" data-pp="${esc(it.id)}" data-k="${o.k||''}" aria-label="Перенести" title="Перенести"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h12M12 6l6 6-6 6"/></svg></button>`}</div>`;
}
// Выполненные — вниз, в свёрнутый блок «Выполнено (N)»; открыт ли блок — запоминается по месту.
const dnOpen=LS.get('planner.dnOpen',{});
function dsplit(arr,fn,id){const a=arr.filter(o=>!o.done),d=arr.filter(o=>o.done);
  return a.map(fn).join('')+(d.length?`<details class="dn" data-dn="${esc(id)}"${dnOpen[id]?' open':''}><summary>Выполнено <small>${d.length}</small></summary>${d.map(fn).join('')}</details>`:'')}
document.addEventListener('toggle',e=>{const el=e.target;if(!(el instanceof HTMLElement)||!el.dataset||!el.dataset.dn)return;if(el.open)dnOpen[el.dataset.dn]=1;else delete dnOpen[el.dataset.dn];LS.set('planner.dnOpen',dnOpen)},true);
function listOccs(){return S.items.map(it=>{if(!isRec(it))return{it,k:it.date||null,done:!!it.done};const k=nextOcc(it);return k?{it,k,done:false}:{it,k:it.repeat.until||it.date,done:true}})}
function filtered(){
  const f=S.f,q=f.q.trim().toLowerCase(),n=new Date(),tk=key(n),w0=key(monday(n)),w1=key(addDays(monday(n),6)),mk=tk.slice(0,7);
  return listOccs().filter(o=>{const it=o.it,d=o.k;
    if(f.status==='active'&&o.done)return false;if(f.status==='done'&&!o.done)return false;if(f.status==='late'&&!isLate(o))return false;
    if(f.who&&!whoOk(it,f.who))return false;
    if(f.type&&it.type!==f.type)return false;if(f.prio.length&&!f.prio.includes(it.priority))return false;
    if(f.tags.length&&!f.tags.every(t=>(it.tags||[]).includes(t)))return false;
    if(f.period==='today'&&d!==tk)return false;if(f.period==='week'&&!(d&&d>=w0&&d<=w1))return false;
    if(f.period==='month'&&!(d&&d.slice(0,7)===mk))return false;if(f.period==='future'&&!(d&&d>=tk))return false;if(f.period==='nodate'&&d)return false;
    if(q&&!([it.title,it.comment,it.place,...(it.tags||[]),...(it.people||[]),...(it.subtasks||[]).map(s=>s.t)].join(' ')).toLowerCase().includes(q))return false;
    return true});
}
function syncInputs(){$('#fw').value=S.f.who||'';$('#fq').value=S.f.q;$('#fs').value=S.f.status;$('#fp').value=S.f.period;$('#ft').value=S.f.type;$('#fo').value=S.f.sort}
function renderList(){
  const f=S.f,tags=allTags();
  $('#sfl').innerHTML=S.set.saved.map(s=>`<span class="sf"><button data-sf="${esc(s.id)}">${esc(s.name)}</button><button data-delsf="${esc(s.id)}" aria-label="Удалить фильтр">×</button></span>`).join('');
  $('#fchips').innerHTML=`<span class="fl">Срочность</span>${Object.entries(PR).reverse().map(([k,p])=>`<button class="fc p-${k}${f.prio.includes(k)?' on':''}" data-fp="${k}">${p.n}</button>`).join('')}${tags.length?`<span class="fl">Теги</span>${tags.map(t=>{const c=S.set.tagColors[t];return `<button class="fc tg${f.tags.includes(t)?' on':''}"${/^#[0-9a-f]{6}$/i.test(c||'')?` style="--tc:${c}"`:''} data-ft="${esc(t)}">#${esc(t)}</button>`}).join('')}`:''}${(f.prio.length||f.tags.length||f.q||f.type||f.who||f.period!=='all'||f.status!=='all')?'<button class="fc tg" data-reset="1">Сбросить</button>':''}`;
  $('#fw').hidden=!teamOn()&&!f.who;
  $('#fcount').textContent=(f.status!=='all')+(f.period!=='all')+(!!f.type)+(!!f.who)+f.prio.length+f.tags.length||'';
  const os=filtered(),lr=$('#lr');
  const lateN=listOccs().filter(isLate).length;
  const bnr=lateN&&f.status!=='done'?`<div class="bnr">Просрочено: ${lateN}<button data-moveall="1">Перенести все на сегодня</button></div>`:'';
  if(!os.length){lr.innerHTML=bnr+`<div class="empty">${S.items.length?'По этим фильтрам ничего нет.':'Записей пока нет.'}<br><button class="btn pri" data-new="1">Новая запись</button></div>`;return}
  if(f.sort!=='date'){
    const s=[...os].sort(f.sort==='prio'?(a,b)=>PR[b.it.priority].o-PR[a.it.priority].o||(a.k||'9').localeCompare(b.k||'9'):(a,b)=>(b.it.created||0)-(a.it.created||0));
    lr.innerHTML=bnr+dsplit(s,o=>row(o,true),'list');return}
  // При «все» выполненные собираются в конце, в свёрнутом блоке.
  const act=f.status==='done'?os:os.filter(o=>!o.done),dn=f.status==='done'?[]:os.filter(o=>o.done);
  const dnH=dn.length?`<details class="dn" data-dn="list"${dnOpen.list?' open':''}><summary>Выполнено <small>${dn.length}</small></summary>${dn.sort((a,b)=>(b.k||'').localeCompare(a.k||'')).map(o=>row(o,true)).join('')}</details>`:'';
  if(!act.length){lr.innerHTML=bnr+'<div class="empty">Невыполненных нет.</div>'+dnH;return}
  const g={};act.forEach(o=>{(g[o.k||'']??=[]).push(o)});
  const ks=Object.keys(g).filter(Boolean).sort();if(g[''])ks.push('');const tk=todayK();
  lr.innerHTML=bnr+ks.map(k=>{const arr=g[k].sort((a,b)=>byTime(a,b)||PR[b.it.priority].o-PR[a.it.priority].o);const late=k&&k<tk&&arr.some(o=>!o.done);
    return `<div class="grp${late?' late':''}">${k?esc(dayLabel(k)):'Без даты'}<small>${arr.length}</small></div>${arr.map(o=>row(o,false)).join('')}`}).join('')+dnH;
}
function ovRange(){const n=new Date();if(S.ov==='week')return[key(monday(n)),key(addDays(monday(n),6))];if(S.ov==='month')return[key(new Date(n.getFullYear(),n.getMonth(),1)),key(new Date(n.getFullYear(),n.getMonth()+1,0))];
  const ds=S.items.map(x=>x.date).filter(Boolean).sort();const a=ds[0]||todayK();let b=ds[ds.length-1]||todayK();if(b<todayK())b=todayK();const lim=key(addDays(fromKey(a),1100));return[a,b<lim?b:lim]}
function renderOv(){
  const [a,b]=ovRange(),os=occsIn(a,b);if(S.ov==='all')S.items.filter(x=>!x.date).forEach(it=>os.push({it,k:null,done:!!it.done}));
  const done=os.filter(o=>o.done),late=os.filter(isLate),act=os.filter(o=>!o.done&&!isLate(o));
  const mins=os.filter(o=>o.it.type==='meeting'&&o.it.start).reduce((s,o)=>s+endMin(o.it)-toMin(o.it.start),0);
  const tm={};for(const o of os){for(const t of (o.it.tags||[]).length?o.it.tags:['']){const r=tm[t]??={n:0,d:0,m:0};r.n++;if(o.done)r.d++;if(o.it.type==='meeting'&&o.it.start)r.m+=endMin(o.it)-toMin(o.it.start)}}
  const tr=Object.entries(tm).sort((x,y)=>y[1].n-x[1].n),max=Math.max(1,...tr.map(x=>x[1].n));
  const hrs=m=>m?(Math.round(m/6)/10).toString().replace('.',',')+' ч':'';
  const arch=done.sort((x,y)=>(y.k||'').localeCompare(x.k||'')).slice(0,150);
  $('#ovw').innerHTML=`<div class="ctl"><div class="seg">${[['week','Эта неделя'],['month','Этот месяц'],['all','Всё время']].map(([k,l])=>`<button data-ov="${k}" class="${S.ov===k?'on':''}">${l}</button>`).join('')}</div><button class="btn sm" data-xlsx="ov">Экспорт в Excel</button><button class="btn sm" data-act="week">Итоги недели</button></div>
  <div class="tiles"><div class="tile"><b>${done.length}</b><span>выполнено</span></div><div class="tile"><b>${act.length}</b><span>в работе</span></div><div class="tile late"><b>${late.length}</b><span>просрочено</span></div><div class="tile"><b>${hrs(mins)||'0 ч'}</b><span>на встречах</span></div></div>
  <h3>По тегам</h3>${tr.length?tr.map(([t,r])=>{const c=S.set.tagColors[t],cs=/^#[0-9a-f]{6}$/i.test(c||'')?` style="--tc:${c}"`:'';return `<div class="trow"><div class="tname">${t?`<button class="sw"${cs} data-pick="${esc(t)}" aria-label="Цвет тега ${esc(t)}" title="Цвет тега"></button>#${esc(t)}`:'<span class="sw" style="visibility:hidden"></span>без тега'}</div><div class="tbar"${cs}><i style="width:${r.n/max*100}%"></i></div><div class="tnum">${r.d} из ${r.n}${r.m?' · '+hrs(r.m):''}</div>${t&&S.pick===t?`<div class="pal">${PAL.map(p=>`<button style="--c:${p}" data-color="${p}" aria-label="${p}"></button>`).join('')}<button class="none" data-color="" aria-label="Без цвета" title="Без цвета"></button></div>`:''}</div>`}).join(''):'<div class="empty">За этот период записей нет.</div>'}
  <h3>Архив выполненных</h3>${arch.length?arch.map(o=>row(o,true)).join(''):'<div class="empty">Пока ничего не выполнено.</div>'}`;
}

/* ---------- меню переноса ---------- */
let ppCtx=null;
function openPP(btn){
  const it=findIt(btn.dataset.pp);if(!it)return;ppCtx={id:it.id,k:btn.dataset.k};const m=$('#ppm');
  m.innerHTML=isRec(it)?'<button data-mv="skip">Пропустить этот раз</button><button data-mv="done1">Выполнено в этот раз</button>':'<button data-mv="0">На сегодня</button><button data-mv="1">На завтра</button><button data-mv="2">На послезавтра</button><button data-mv="7">Через неделю</button><button data-mv="mon">На следующий понедельник</button><button data-mv="none">Убрать дату</button>';
  m.hidden=false;const r=btn.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=(r.bottom+h+8>innerHeight?Math.max(8,r.top-h-4):r.bottom+4)+'px';
}
function doMove(v){
  const it=findIt(ppCtx?.id);$('#ppm').hidden=true;if(!it)return;const c=clone(it),k=ppCtx.k;
  if(v==='skip'){c.exdates=[...new Set([...(c.exdates||[]),k])];save(c);toast('Этот раз пропущен',{undo:()=>save(it)});return}
  if(v==='done1'){toggleOcc(it,k);return}
  const n=new Date();
  c.date=v==='none'?null:v==='mon'?key(addDays(monday(n),7)):key(addDays(n,+v));
  if(!c.date){c.start=null;c.end=null;if(c.type==='meeting')c.type='task'}
  save(c);toast(c.date?'Перенесено: '+dayLabel(c.date).toLowerCase():'Дата убрана',{undo:()=>save(it)});
}
function moveAllLate(){const tk=todayK(),late=listOccs().filter(isLate);late.forEach(o=>{const c=clone(o.it);c.date=tk;if(c.start&&c.start<fromMin(nowMin())){c.start=null;c.end=null}save(c,true)});render();toast(`Перенесено на сегодня: ${late.length}`)}

/* ---------- перетаскивание в календаре ---------- */
let drag=null,suppressUntil=0;
document.addEventListener('pointerdown',e=>{
  const ev=e.target.closest('.ev');if(!ev||e.pointerType==='touch'||e.button!==0)return;
  const it=findIt(ev.dataset.id);if(!it||ev.dataset.ext)return;const r=ev.getBoundingClientRect();
  drag={ev,it,k:ev.dataset.k,mode:e.target.closest('.rz')?'resize':'move',x:e.clientX,y:e.clientY,moved:false,s:toMin(it.start),e:endMin(it),off:e.clientY-r.top,col:ev.parentElement,id:e.pointerId};
});
document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;drag.moved=true;drag.ev.classList.add('drag');try{drag.ev.setPointerCapture(e.pointerId)}catch(_){}}
  const dur=drag.e-drag.s,snap=m=>Math.round(m/15)*15;
  if(drag.mode==='move'){
    const cols=[...document.querySelectorAll('.col')],c=cols.find(c=>{const r=c.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right})||drag.col;
    if(c!==drag.col){c.append(drag.ev);drag.col=c;drag.ev.style.left='2px';drag.ev.style.width='calc(100% - 4px)'}
    const r=c.getBoundingClientRect();drag.ns=Math.max(0,Math.min(1440-dur,snap((e.clientY-r.top-drag.off)/H*60)));drag.ne=drag.ns+dur;
    drag.ev.style.top=drag.ns/60*H+1+'px';
  }else{
    const r=drag.col.getBoundingClientRect();drag.ns=drag.s;drag.ne=Math.max(drag.s+15,Math.min(1439,snap((e.clientY-r.top)/H*60)));
    drag.ev.style.height=Math.max(22,(drag.ne-drag.s)/60*H-2)+'px';
  }
  const sp=drag.ev.querySelector('span');if(sp)sp.textContent=fromMin(drag.ns)+'–'+fromMin(drag.ne);
});
function endDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return;const d=drag;drag=null;
  if(!d.moved||d.ns==null)return;suppressUntil=Date.now()+400;
  const c=clone(d.it);c.start=fromMin(d.ns);c.end=fromMin(Math.min(d.ne,1439));
  const nd=d.col.dataset.date;let msg='Время изменено';
  if(nd!==d.k){if(isRec(c))msg='Повторяющаяся запись: изменено только время';else{c.date=nd;msg='Перенесено: '+dayLabel(nd).toLowerCase()}}
  save(c);toast(msg,{undo:()=>save(d.it)});
}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',()=>{if(drag){drag=null;render()}});

/* ---------- редактор ---------- */
let edItem=null,edK=null;
function segSet(id,v){document.querySelectorAll('#'+id+' button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))}
const segGet=id=>$('#'+id+' button.on')?.dataset.v;
function remOptions(v){const s=$('#erem'),opts=[...REM];if(v!==''&&v!=null&&!opts.some(o=>o[0]===String(v)))opts.push([String(v),`За ${v} мин`]);s.innerHTML=opts.map(([k,l])=>`<option value="${k}">${l}</option>`).join('');s.value=v==null?'':String(v)}
const splitTags=v=>[...new Set(String(v||'').split(/[\s,;]+/).map(s=>s.trim().toLowerCase().replace(/^#+/,'')).filter(Boolean))];
const splitPeople=v=>[...new Set(String(v||'').split(/[,;]+/).map(s=>s.trim()).filter(Boolean))].slice(0,20);
function renderSubs(){$('#esubs').innerHTML=(edItem.subtasks||[]).map(s=>`<div class="si"><input type="checkbox" data-sck="${esc(s.id)}"${s.done?' checked':''} aria-label="Готово"><input data-stx="${esc(s.id)}" value="${esc(s.t)}" aria-label="Пункт"><button type="button" data-sdel="${esc(s.id)}" aria-label="Удалить пункт">×</button></div>`).join('')}
// Форма: обязательные поля видны всегда, остальные — по кнопкам «+». Поле с заполненным значением показывается само.
const OPTS=[['rem','Напоминание'],['prio','Срочность'],['tags','Теги'],['place','Место / ссылка'],['rep','Повтор'],['people','Участники'],['subs','Подзадачи'],['cm','Комментарий'],['goal','Цель']];
let edOpen=new Set();
const PLUS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
function applyOpts(){
  document.querySelectorAll('#ef [data-opt]').forEach(el=>el.classList.toggle('opt-off',!edOpen.has(el.dataset.opt)));
  const hasGoals=S.goals.some(g=>g.status!=='done')||!!(edItem&&edItem.goalId);
  $('#eopts').innerHTML=OPTS.filter(([k])=>!edOpen.has(k)&&(k!=='goal'||hasGoals)).map(([k,n])=>`<button type="button" data-optadd="${k}">${PLUS}${n}</button>`).join('');
}
$('#eopts').addEventListener('click',e=>{const b=e.target.closest('[data-optadd]');if(!b)return;const k=b.dataset.optadd;edOpen.add(k);applyOpts();
  const el=document.querySelector(`#ef [data-opt="${k}"] input:not([type=checkbox]), #ef [data-opt="${k}"] select, #ef [data-opt="${k}"] textarea, #ef [data-opt="${k}"] button`);if(el)el.focus()});
function fillForm(it){
  segSet('etype',it.type||'task');$('#etitle').value=it.title||'';$('#edate').value=it.date||'';$('#estart').value=it.start||'';$('#eend').value=it.end||'';
  $('#erep').value=isRec(it)?it.repeat.freq:'none';$('#euntil').value=isRec(it)?it.repeat.until||'':'';$('#euntilw').style.visibility=isRec(it)?'visible':'hidden';
  segSet('eprio',it.priority||'normal');$('#etags').value=(it.tags||[]).join(' ');$('#epeople').value=(it.people||[]).join(', ');$('#eplace').value=it.place||'';
  remOptions(it.remind);$('#ecm').value=it.comment||'';
  const gl=S.goals.filter(g=>g.status!=='done'||g.id===it.goalId);$('#egoalw').hidden=!gl.length;$('#egoal').innerHTML='<option value="">Без цели</option>'+gl.map(g=>`<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('');$('#egoal').value=it.goalId&&gl.some(g=>g.id===it.goalId)?it.goalId:'';
  $('#edone').checked=edK&&isRec(it)?occDone(it,edK):!!it.done;
  renderSubs();sugg();renderTeamFields(it);renderComments();
  $('#esum').hidden=!dict||it._new||it.type!=='meeting';
  const has={rem:it.remind!=null,prio:(it.priority||'normal')!=='normal',tags:!!(it.tags||[]).length,place:!!it.place,rep:isRec(it),people:!!(it.people||[]).length,subs:!!(it.subtasks||[]).length,cm:!!it.comment,goal:!!it.goalId};
  for(const k in has)if(has[k])edOpen.add(k);
  $('#edonew').hidden=!!it._new;applyOpts();
}
function readForm(){
  const rv=$('#erem').value,rep=$('#erep').value;
  return {...edItem,type:segGet('etype')||'task',title:$('#etitle').value.trim(),date:$('#edate').value||null,start:$('#estart').value||null,end:$('#eend').value||null,
    repeat:rep!=='none'?{freq:rep,until:$('#euntil').value||null}:null,priority:segGet('eprio')||'normal',tags:splitTags($('#etags').value).slice(0,15),
    people:splitPeople($('#epeople').value),place:$('#eplace').value.trim(),assigneeSel:$('#eassign').value||null,remind:rv===''?null:+rv,goalId:$('#egoal').value||null,comment:$('#ecm').value.trim(),subtasks:(edItem.subtasks||[]).filter(s=>s.t.trim())};
}
function renderTpl(){
  const all=[...BUILTIN,...S.set.templates];
  $('#etpl').innerHTML=edItem._new?all.map(t=>`<span><button type="button" data-tpl="${esc(t.id)}">${esc(t.name)}</button>${t.id[0]==='b'?'':`<button type="button" data-deltpl="${esc(t.id)}" aria-label="Удалить шаблон">×</button>`}</span>`).join(''):'';
}
function openEd(it,isNew,k){
  edItem=clone(it);edItem._new=!!isNew;edK=k||null;edOpen=new Set();edItem._inv=new Set((it.members||[]).filter(m=>m!==it.owner&&m!==it.assignee));
  $('#eh').textContent=isNew?'Новая запись':'Редактирование';$('#edel').hidden=!!isNew||(it.shared&&it.owner!==uid);$('#edel').classList.remove('arm');$('#edel').textContent=isRec(it)&&!isNew?'Удалить серию':'Удалить';$('#eerr').textContent='';
  const rec=isRec(it)&&!isNew&&edK;$('#eskip').hidden=!rec;
  $('#enote').hidden=!rec;if(rec)$('#enote').textContent=`Повторяется ${FREQ[it.repeat.freq]}. Изменения применятся ко всей серии; отметка «выполнено» — только к ${dayLabel(edK).toLowerCase()}.`;
  $('#edonel').textContent=rec?'Выполнено в этот раз':'Выполнено';
  renderTpl();fillForm(edItem);$('#ed').hidden=false;setTimeout(()=>$('#etitle').focus(),30);
}
const blank=o=>({goalId:null,id:newId(),type:'task',title:'',date:key(S.tab==='cal'&&S.view!=='month'&&S.view!=='agenda'?S.cur:new Date()),start:null,end:null,priority:'normal',tags:[],people:[],place:'',remind:null,comment:'',done:false,subtasks:[],repeat:null,exdates:[],doneDates:[],...o});
function sugg(){
  const ct=splitTags($('#etags').value);$('#esug').innerHTML=allTags().filter(t=>!ct.includes(t)).slice(0,12).map(t=>`<button type="button" data-addtag="${esc(t)}">+${esc(t)}</button>`).join('');
  const cp=splitPeople($('#epeople').value).map(s=>s.toLowerCase());$('#epsug').innerHTML=allPeople().filter(p=>!cp.includes(p.toLowerCase())).slice(0,10).map(p=>`<button type="button" data-addp="${esc(p)}">+${esc(p)}</button>`).join('');
}
function closeEd(){$('#ed').hidden=true;edItem=null;edK=null;if(document.body.classList.contains('quick'))setTimeout(()=>platform.quickClose(),300)}
$('#ef').addEventListener('submit',e=>{
  e.preventDefault();if(!edItem)return;const it=readForm(),err=t=>{$('#eerr').textContent=t};
  if(!it.title)return err('Укажите название');
  if(it.end&&!it.start)return err('Укажите время начала');
  if(it.start&&it.end&&it.end<=it.start)return err('Конец должен быть позже начала');
  if(it.type==='meeting'&&!it.date)return err('Для встречи нужна дата');
  if(it.repeat&&!it.date)return err('Для повтора нужна дата начала');
  if(it.repeat&&it.repeat.until&&it.repeat.until<it.date)return err('Дата окончания повтора раньше даты начала');
  if(it.start&&!it.date)it.date=todayK();
  const dn=$('#edone').checked;
  if(isRec(it)&&edK){const s=new Set(it.doneDates||[]);dn?s.add(edK):s.delete(edK);it.doneDates=[...s];it.done=false}else it.done=dn;
  applyTeam(it);delete it._new;delete it._inv;delete it.assigneeSel;save(it);closeEd();
});
$('#ecancel').onclick=closeEd;
$('#edel').onclick=()=>{const b=$('#edel');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Точно удалить?';return}const id=edItem.id;closeEd();removeItem(id)};
$('#eskip').onclick=()=>{const it=findIt(edItem.id);if(!it||!edK)return;const c=clone(it);c.exdates=[...new Set([...(c.exdates||[]),edK])];closeEd();save(c);toast('Этот раз пропущен',{undo:()=>save(it)})};
$('#etplsave').onclick=()=>{const it=readForm();const t={id:'u'+newId(),name:(it.title||'Шаблон').slice(0,40),type:it.type,title:it.title,priority:it.priority,tags:it.tags,remind:it.remind,people:it.people,place:it.place,subtasks:(it.subtasks||[]).map(s=>s.t),repeat:it.repeat};
  if(it.start&&it.end)t.dur=toMin(it.end)-toMin(it.start);if(it.repeat&&it.start)t.start=it.start;
  S.set.templates=[...S.set.templates,t].slice(-30);saveSet();if(edItem)renderTpl();toast('Шаблон «'+t.name+'» сохранён')};
function applyTpl(t){
  const cur=readForm(),m={...cur};
  m.type=t.type||cur.type;if(t.title&&!cur.title)m.title=t.title;if(t.priority)m.priority=t.priority;if('remind' in t)m.remind=t.remind??null;
  if(t.tags)m.tags=[...new Set([...cur.tags,...t.tags])];if(t.people)m.people=[...new Set([...cur.people,...t.people])];if(t.place)m.place=t.place;
  if(t.subtasks)m.subtasks=[...cur.subtasks,...t.subtasks.map(x=>({id:newId(),t:x,done:false}))];if(t.repeat)m.repeat=clone(t.repeat);
  if(t.start&&!cur.start)m.start=t.start;if(t.dur&&m.start)m.end=fromMin(Math.min(toMin(m.start)+t.dur,1439));
  if(m.type==='meeting'&&!m.date)m.date=todayK();
  edItem={...m,_new:true};fillForm(edItem);
}
document.querySelectorAll('#etype,#eprio').forEach(el=>el.onclick=e=>{const b=e.target.closest('button');if(b)segSet(el.id,b.dataset.v)});
$('#etags').addEventListener('input',sugg);$('#epeople').addEventListener('input',sugg);
$('#erep').addEventListener('change',()=>{$('#euntilw').style.visibility=$('#erep').value!=='none'?'visible':'hidden';if($('#erep').value!=='none'&&!$('#edate').value)$('#edate').value=todayK()});
$('#estart').addEventListener('change',()=>{const s=toMin($('#estart').value);if(s!=null&&!$('#eend').value&&segGet('etype')==='meeting')$('#eend').value=fromMin(Math.min(s+60,1439))});
function addSub(){const v=$('#esubin').value.trim();if(!v)return;edItem.subtasks=[...(edItem.subtasks||[]),{id:newId(),t:v,done:false}];$('#esubin').value='';renderSubs();$('#esubin').focus()}
$('#esubin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addSub()}});$('#esubadd').onclick=addSub;
$('#esubs').addEventListener('input',e=>{const id=e.target.dataset.stx;if(id){const s=edItem.subtasks.find(x=>x.id===id);if(s)s.t=e.target.value}});
$('#esubs').addEventListener('change',e=>{const id=e.target.dataset.sck;if(id){const s=edItem.subtasks.find(x=>x.id===id);if(s)s.done=e.target.checked}});
$('#ef').addEventListener('click',e=>{const t=e.target;let el;
  if(el=t.closest('[data-sdel]')){edItem.subtasks=edItem.subtasks.filter(s=>s.id!==el.dataset.sdel);renderSubs()}
  else if(el=t.closest('[data-addtag]')){const v=$('#etags').value.trim();$('#etags').value=(v?v+' ':'')+el.dataset.addtag+' ';sugg()}
  else if(el=t.closest('[data-addp]')){const v=$('#epeople').value.trim().replace(/,$/,'');$('#epeople').value=(v?v+', ':'')+el.dataset.addp;sugg()}
  else if(el=t.closest('[data-qd]')){$('#edate').value=key(addDays(new Date(),+el.dataset.qd))}
  else if(el=t.closest('[data-tpl]')){const tp=[...BUILTIN,...S.set.templates].find(x=>x.id===el.dataset.tpl);if(tp)applyTpl(tp)}
  else if(el=t.closest('[data-deltpl]')){S.set.templates=S.set.templates.filter(x=>x.id!==el.dataset.deltpl);saveSet();renderTpl()}
});

/* ---------- разбор фразы ---------- */
function normalize(o){
  if(!o||typeof o!=='object')return null;const r={};const tm=v=>typeof v==='string'&&/^\d{2}:\d{2}$/.test(v)?v:null,dt=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
  r.type=o.type==='meeting'?'meeting':'task';r.title=String(o.title||'').slice(0,200).trim();
  r.date=dt(o.date);r.start=tm(o.start);r.end=tm(o.end);if(r.end&&(!r.start||r.end<=r.start))r.end=null;
  r.priority=PR[o.priority]?o.priority:'normal';
  r.tags=Array.isArray(o.tags)?splitTags(o.tags.join(' ')).slice(0,10):[];
  r.people=Array.isArray(o.people)?splitPeople(o.people.map(String).join(',')):[];
  r.place=String(o.place||'').slice(0,500);
  r.repeat=FREQ[o.repeat]&&o.repeat!=='none'?{freq:o.repeat,until:dt(o.until)}:null;if(r.repeat&&!r.date)r.date=todayK();
  r.remind=o.remind!==null&&o.remind!==''&&Number.isFinite(+o.remind)?Math.max(0,Math.round(+o.remind)):null;
  r.subtasks=Array.isArray(o.subtasks)?o.subtasks.slice(0,20).map(x=>({id:newId(),t:String(x).slice(0,200),done:false})).filter(x=>x.t.trim()):[];
  r.comment=String(o.comment||'').slice(0,4000);return r.title?r:null;
}
const HIDE=['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed'];
async function parseAI(text){
  if(!sample)return null;const n=new Date();
  const p=`Разбери фразу пользователя в одну запись ежедневника.
Сейчас: ${key(n)} ${fromMin(nowMin())}, ${WD[n.getDay()]}.
Фраза: """${text.slice(0,2000)}"""
Ответь только JSON-объектом:
{"type":"meeting"|"task","title":"короткое название без даты, времени и тегов","date":"YYYY-MM-DD"|null,"start":"HH:MM"|null,"end":"HH:MM"|null,"priority":"low"|"normal"|"high"|"urgent","tags":["слово"],"people":["Имя"],"place":"место или ссылка"|"","repeat":"none"|"daily"|"weekdays"|"weekly"|"monthly","until":"YYYY-MM-DD"|null,"remind":минуты_до_начала|null,"subtasks":["пункт"],"comment":"прочие детали или пустая строка"}
Правила: относительные даты считай от текущей даты; встреча/созвон/звонок/переговоры/планёрка → meeting, иначе task; если названа длительность — посчитай end; у встречи без конца end = start + 60 мин; «срочно» → urgent, «важно» → high, «не горит» → low, иначе normal; теги — слова после «тег/теги» и слова с #, каждое слово отдельный тег, нижний регистр; people — названные участники (с кем встреча); repeat — «каждый день», «по будням», «по понедельникам/каждую неделю», «каждый месяц»; «напомни за N» → remind в минутах; у встречи со временем без указания напоминания remind = 15; subtasks — если перечислены шаги («нужно: …, …»).`;
  try{return normalize(await sample.json(p,{modelTier:'quick'}))}catch(e){return null}
}
async function parseAndApply(text,target){
  const sm=$('#sum');sm.dataset.busy='1';sm.textContent='Разбираю запись…';
  const r=(await parseAI(text))||parseLocal(text);delete sm.dataset.busy;render();
  if(target==='form'&&edItem){const cur=readForm(),m={...cur};
    for(const k of ['type','title','date','start','end','remind','place','repeat'])if(r[k]!=null&&r[k]!=='')m[k]=r[k];if(r.priority!=='normal')m.priority=r.priority;
    m.tags=[...new Set([...cur.tags,...r.tags])];m.people=[...new Set([...cur.people,...(r.people||[])])];m.subtasks=[...cur.subtasks,...(r.subtasks||[])];
    if(r.comment)m.comment=(cur.comment?cur.comment+'\n':'')+r.comment;edItem={...m,_new:edItem._new};fillForm(edItem)}
  else{openEd(blank(r),true);$('#eh').textContent='Проверьте и сохраните'}
}
$('#qadd').onclick=()=>openEd(blank({}),true);

/* ---------- голос ---------- */
let vTarget='new',vText='',vPart='',vOpen=false,vStopping=false;
function showVt(){const t=(vText+' '+vPart).trim();$('#vt').innerHTML=t?esc(t):vTarget==='ask'?'<i>Например: «Когда у меня свободный час в четверг?»</i>':'<i>Например: «Созвон с Тлеули в пятницу с 11 до 12, тег банк, напомни за полчаса»</i>'}
function startVoice(target){
  if(!dict)return;unlockAudio();vTarget=target;vText='';vPart='';vStopping=false;
  dict.start().catch(e=>{closeVoice();if(e&&e.code==='not_granted'){dict=null;setupVoice();toast('Нет доступа к микрофону — пишите текстом')}else toast(e&&e.code==='unavailable'?'Распознавание речи недоступно на этом устройстве':'Не удалось включить микрофон')});
  vOpen=true;$('#vo').hidden=false;showVt();
}
function closeVoice(){vOpen=false;$('#vo').hidden=true}
function finishVoice(){if(!vOpen)return;const t=(vText+' '+vPart).trim();closeVoice();if(!t){toast('Ничего не распознано, попробуйте ещё раз');return}
  if(vTarget==='ask'){$('#ain').value=t;ask(t)}else if(vTarget==='summary')addSummary(t);else parseAndApply(t,vTarget)}
function setupVoice(){
  ['#qmic','#emic','#amic','#wqmic'].forEach(s=>$(s).hidden=!dict);
  if(!dict||setupVoice.done)return;setupVoice.done=true;
  dict.onPartial(({text})=>{vPart=text||'';if(vOpen)showVt()});
  dict.onFinal(({text})=>{if(text)vText=(vText?vText+' ':'')+text;vPart='';if(vOpen)showVt()});
  dict.onState(({state})=>{if(state==='idle'&&vOpen&&!vStopping)finishVoice()});
}
$('#qmic').onclick=()=>startVoice('new');$('#emic').onclick=()=>startVoice('form');$('#amic').onclick=()=>startVoice('ask');
$('#vstop').onclick=async()=>{vStopping=true;try{await dict.stop()}catch(e){}finishVoice()};
$('#vcancel').onclick=async()=>{vStopping=true;vOpen=false;$('#vo').hidden=true;try{await dict.stop()}catch(e){}};

/* ---------- помощник ---------- */
let actl=null;
function context(){
  const t=new Date(),a=addDays(t,-7),L=[];
  for(let i=0;i<22;i++){const k=key(addDays(a,i));for(const o of forDay(k).sort(byTime)){const it=o.it,sb=it.subtasks||[];
    L.push(`${k} ${wds(fromKey(k))} | ${it.start?it.start+'–'+fromMin(Math.min(endMin(it),1439)):'без времени'} | ${it.type==='meeting'?'встреча':'задача'} | ${it.title} | ${PR[it.priority].n} | ${o.done?'выполнено':isLate(o)?'просрочено':'не выполнено'}${it.tags?.length?' | теги: '+it.tags.join(' '):''}${it.people?.length?' | участники: '+it.people.join(', '):''}${sb.length?` | подзадачи ${sb.filter(s=>s.done).length}/${sb.length}`:''}${isRec(it)?' | повтор':''}`)}}
  const nd=S.items.filter(x=>!x.date&&!x.done).map(it=>`без даты | задача | ${it.title} | ${PR[it.priority].n}${it.tags?.length?' | теги: '+it.tags.join(' '):''}`);
  return [...L,...nd].join('\n').slice(0,60000)||'(записей нет)';
}
const ASK={plan:'Составь мой план на сегодня: по времени, что важно не забыть, что срочное, где свободные окна для задач без времени. Предложи порядок выполнения задач.',
  free:'Найди мои свободные окна от 30 минут на сегодня и ближайшие 7 дней в рабочее время 09:00–19:00 (кроме выходных). Списком по дням.',
  week:'Подведи итог этой недели (с понедельника по сегодня): что сделано, что просрочено, что стоит перенести, на что ушло больше всего времени по тегам. В конце — 3 рекомендации на следующую неделю.',
  late:'Что у меня горит: просроченное, срочное и важное на ближайшие 3 дня. Коротко, по приоритету.'};
function fmtAnswer(t){return esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm,'<b>$1</b>').replace(/^\s*[-*]\s+/gm,'• ')}
async function ask(q,preset){
  if(!sample){$('#aout').textContent='Помощник недоступен в этом окне.';return}
  actl?.abort();actl=new AbortController();const n=new Date(),out=$('#aout');out.innerHTML='<i>Думаю…</i>';
  const p=`Ты — помощник по ежедневнику пользователя. Сейчас ${key(n)} ${fromMin(nowMin())}, ${WD[n.getDay()]}.
Записи пользователя (прошлая неделя и две недели вперёд), формат: дата | время | тип | название | срочность | статус | теги | участники:
${context()}

Запрос: ${q.slice(0,2000)}

Отвечай по-русски, коротко и по делу, без вступлений, списками. Даты пиши как «чт, 26 ноября». Опирайся только на эти записи и не выдумывай новых.`;
  try{await sample(p,{signal:actl.signal,cache:preset?{gcTime:600000}:false,onText:({text})=>{out.innerHTML=fmtAnswer(text)}})}
  catch(e){if(e.code==='cancelled')return;if(e.code==='not_enabled'){out.innerHTML='ИИ ещё не включён в проекте. Администратору: консоль Firebase → <b>AI Logic</b> → <b>Get started</b> → <b>Gemini Developer API</b>.'}else if(HIDE.includes(e.code)){sample=null;$('#asst').hidden=true;out.textContent='Помощник недоступен.'}else out.innerHTML=(e.text?fmtAnswer(e.text)+'\n\n':'')+(e.code==='rate_limited'?'Слишком много запросов, попробуйте позже.':'Не удалось получить ответ, попробуйте ещё раз.')}
}
$('#asst').onclick=()=>{const auto=!$('#adot').hidden;$('#as').hidden=false;if(auto){LS.set('planner.planSeen',todayK());$('#adot').hidden=true;ask(ASK.plan,true)}};
$('#aclose').onclick=()=>{actl?.abort();$('#as').hidden=true};
$('#as').addEventListener('click',e=>{const b=e.target.closest('[data-ask]');if(b){if(b.dataset.ask==='plan')LS.set('planner.planSeen',todayK());ask(ASK[b.dataset.ask],true)}else if(e.target===$('#as'))$('#aclose').click()});
$('#af').addEventListener('submit',e=>{e.preventDefault();const q=$('#ain').value.trim();if(q)ask(q)});

/* ---------- напоминания ---------- */
const notified=LS.get('planner.notified',{}),snoozed=LS.get('planner.snooze',{});
function unlockAudio(){try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch(e){}}
function beep(){try{if(!audio)return;[0,.22].forEach(d=>{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,audio.currentTime+d);g.gain.exponentialRampToValueAtTime(.25,audio.currentTime+d+.02);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d+.18);o.connect(g).connect(audio.destination);o.start(audio.currentTime+d);o.stop(audio.currentTime+d+.2)})}catch(e){}}
function snooze(e,min){snoozed[e.key+'|s'+Date.now()]={...e,at:Date.now()+min*60000};LS.set('planner.snooze',snoozed);toast(`Напомню через ${min>=60?min/60+' ч':min+' мин'}`)}
function notifyEntry(e){
  toast(e.body,{alarm:true,actions:[['Открыть',()=>openTarget(e.id,e.k)],['+10 мин',()=>snooze(e,10)],['+1 ч',()=>snooze(e,60)]]});beep();
  platform.webNotify(e.body);
}
const remText=m=>m>=1440?(m%1440?Math.round(m/60)+' ч':m/1440+' дн'):m>=60?(m%60?m+' мин':m/60+' ч'):m+' мин';
/** Все напоминания в окне [from,to]: записи, привычки, внешние календари, «закрыть день», итоги недели. */
function remList(from,to){
  const out=[],n=new Date();
  for(let dd=-1;dd<15;dd++){const d=addDays(n,dd),k=key(d),day0=fromKey(k).getTime();
    for(const o of forDay(k)){const it=o.it;if(o.done||it.remind==null)continue;
      if(it.shared&&it.type!=='meeting'&&it.assignee&&it.assignee!==uid)continue;
      if(it.shared&&it.type==='meeting'&&(it.responses||{})[uid]==='no')continue;
      const st=day0+(toMin(it.start)??9*60)*60000,at=st-it.remind*60000;if(at<from||at>to)continue;
      const when=it.start?(it.remind?`через ${remText(it.remind)}, в ${it.start}`:`начинается сейчас, ${it.start}`):dayLabel(k).toLowerCase();
      out.push({key:it.id+'|'+k+'|'+at,at,id:it.id,k,body:`${it.title} — ${when}`})}
    for(const h of S.habits){if(!h.remindAt||!habitOn(h,d)||(h.log||[]).includes(k))continue;const at=day0+toMin(h.remindAt)*60000;if(at<from||at>to)continue;out.push({key:'h:'+h.id+'|'+k,at,id:'h:'+h.id,k,body:`Привычка: ${h.title}`})}
    if(S.set.extRemind)for(const e of extOn(k)){if(e.allDay||key(new Date(e.start))!==k)continue;const at=e.start-S.set.extRemind*60000;if(at<from||at>to)continue;out.push({key:'x:'+e.cal+e.start+e.title,at,id:'x:'+e.ref,k,body:`${e.title} — через ${S.set.extRemind} мин, в ${e.startT} (${e.cal})`})}
    const ev=S.set.evening;if(ev&&ev.on&&ev.at){const at=day0+toMin(ev.at)*60000;if(at>=from&&at<=to){const left=dd===0?closeList().length:-1;if(left!==0)out.push({key:'__close|'+k,at,id:'__close',k,body:left>0?`Закройте день: осталось задач — ${left}`:'Закройте день: отметьте сделанное и перенесите остальное'})}}
    const wk=S.set.weekly;if(wk&&wk.on&&wk.at&&d.getDay()===5){const at=day0+toMin(wk.at)*60000;if(at>=from&&at<=to)out.push({key:'__week|'+k,at,id:'__week',k,body:'Итоги недели: что сделано, что отстаёт, что перенести'})}
  }
  return out.sort((a,b)=>a.at-b.at);
}
const upcoming=()=>remList(Date.now()+1000,Date.now()+15*864e5).slice(0,60);
let schedT=null;
function scheduleSoon(){if(!platform.nativeReminders||S.mode==='init')return;clearTimeout(schedT);schedT=setTimeout(()=>{const l=upcoming(),j=JSON.stringify(l);if(j!==lastSched){lastSched=j;Promise.resolve(platform.schedule(l)).catch(()=>{})}},1500)}
let lastMin=-1;
function tick(){
  const now=Date.now();let ch=false;
  if(!platform.nativeReminders&&S.mode!=='init')for(const e of remList(now-3*3600000,now))if(!notified[e.key]){notified[e.key]=now;ch=true;notifyEntry(e)}
  for(const sk in snoozed){const e=snoozed[sk];if(now>=e.at){delete snoozed[sk];LS.set('planner.snooze',snoozed);notifyEntry(e)}}
  for(const k in notified)if(now-notified[k]>8*864e5){delete notified[k];ch=true}
  if(ch)LS.set('planner.notified',notified);
  const m=nowMin();if(m!==lastMin){lastMin=m;if(m%30===0){lastSched='';scheduleSoon()}const nl=$('.now');if(nl)nl.style.top=m/60*H+'px'}
}
async function notifUI(){
  const {text:t,act}=await platform.notifState();
  const b=$('#nbell');b.title=t;b.setAttribute('aria-label',t);$('#ndot').hidden=!act;
  b.onclick=async()=>{unlockAudio();if(!act){toast(t);return}try{await act()}catch(e){}notifUI();lastSched='';scheduleSoon()};
}
function drawIcon(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle='#2f3cc9';x.beginPath();x.roundRect(8,8,240,240,56);x.fill();
  x.fillStyle='#fff';x.beginPath();x.roundRect(56,52,144,156,16);x.fill();
  x.fillStyle='#dfe2f5';for(let i=0;i<4;i++)x.fillRect(76,92+i*26,104,8);
  x.fillStyle='#ff4f33';x.beginPath();x.moveTo(160,40);x.lineTo(184,40);x.lineTo(184,132);x.lineTo(172,120);x.lineTo(160,132);x.closePath();x.fill();
  return c.toDataURL('image/png')}

/* ---------- toasts ---------- */
function toast(msg,o={}){
  if(!msg)return;const t=document.createElement('div');t.className='toast'+(o.alarm?' al':'');const s=document.createElement('span');s.textContent=msg;t.append(s);
  const acts=[...(o.actions||[])];if(o.undo)acts.push(['Вернуть',o.undo]);
  for(const [l,fn] of acts){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{fn();t.remove()};t.append(b)}
  const x=document.createElement('button');x.textContent='✕';x.setAttribute('aria-label','Закрыть');x.onclick=()=>t.remove();t.append(x);
  $('#toasts').append(t);setTimeout(()=>t.remove(),o.alarm?120000:6000);
}

/* ---------- события ---------- */
document.addEventListener('click',e=>{
  unlockAudio();const t=e.target;let el;
  if(Date.now()<suppressUntil&&t.closest('.ev,.col'))return;
  if(featureClick(e))return;
  if(!t.closest('#ppm,[data-pp]'))$('#ppm').hidden=true;
  if(el=t.closest('[data-mv]')){doMove(el.dataset.mv);return}
  if(el=t.closest('[data-pp]')){openPP(el);return}
  if(el=t.closest('[data-tab]')){S.tab=el.dataset.tab;S.reset=true;if(S.tab==='adm')admStart();render();return}
  if(el=t.closest('[data-gms]')){const g=findGoal(el.dataset.gms);if(g){const c=clone(g),m=(c.milestones||[]).find(x=>x.id===el.dataset.mi);if(m){m.done=!m.done;saveGoal(c)}}return}
  if(el=t.closest('[data-goal]')){const g=findGoal(el.dataset.goal);if(g)openGoal(g,false);return}
  if(el=t.closest('[data-gtask]')){openEd(blank({goalId:el.dataset.gtask}),true);return}
  if(t.closest('[data-gnew]')){openGoal({id:newId(),title:'',why:'',deadline:null,status:'active',metric:null,milestones:[]},true);return}
  if(el=t.closest('[data-gview]')){S.gview=el.dataset.gview;renderGoals();return}
  if(el=t.closest('[data-ua]')){admAct(el.dataset.ua,el.dataset.uid);return}
  if(el=t.closest('[data-regmode]')){setReg(el.dataset.regmode);return}
  if(el=t.closest('[data-ast]')){S.adm.st=el.dataset.ast;renderAdm();return}
  if(el=t.closest('[data-au]')){S.adm.au=el.dataset.au;renderAdm();if(S.adm.au)$('#aacth').scrollIntoView({behavior:'smooth'});return}
  if(el=t.closest('[data-view]')){S.view=el.dataset.view;S.reset=true;if(S.view==='agenda')S.cur=new Date();render();return}
  if(el=t.closest('[data-ov]')){S.ov=el.dataset.ov;renderOv();return}
  if(el=t.closest('[data-pick]')){S.pick=S.pick===el.dataset.pick?null:el.dataset.pick;renderOv();return}
  if(el=t.closest('[data-color]')){const c=el.dataset.color;if(c)S.set.tagColors[S.pick]=c;else delete S.set.tagColors[S.pick];S.pick=null;saveSet();return}
  if(el=t.closest('[data-toggle]')){const it=findIt(el.dataset.toggle);if(it)toggleOcc(it,el.dataset.k||it.date);return}
  if(el=t.closest('[data-sub]')){const it=findIt(el.dataset.sub);if(it){const c=clone(it),s=c.subtasks.find(x=>x.id===el.dataset.si);if(s){s.done=!s.done;save(c)}}return}
  if(el=t.closest('[data-id]')){const it=findIt(el.dataset.id);if(it)openEd(it,false,el.dataset.k||null);return}
  if(el=t.closest('[data-goday]')){S.cur=fromKey(el.dataset.goday);S.view='day';S.reset=true;render();return}
  if(el=t.closest('[data-fp]')){const k=el.dataset.fp,a=S.f.prio;S.f.prio=a.includes(k)?a.filter(x=>x!==k):[...a,k];renderList();return}
  if(el=t.closest('[data-ft]')){const k=el.dataset.ft,a=S.f.tags;S.f.tags=a.includes(k)?a.filter(x=>x!==k):[...a,k];renderList();return}
  if(t.closest('[data-reset]')){S.f={...F0(),sort:S.f.sort};syncInputs();renderList();return}
  if(el=t.closest('[data-sf]')){const s=S.set.saved.find(x=>x.id===el.dataset.sf);if(s){S.f={...F0(),...clone(s.f)};syncInputs();renderList()}return}
  if(el=t.closest('[data-delsf]')){S.set.saved=S.set.saved.filter(x=>x.id!==el.dataset.delsf);saveSet();return}
  if(t.closest('[data-moveall]')){moveAllLate();return}
  if(t.closest('[data-new]')){openEd(blank({}),true);return}
  if(el=t.closest('.col')){const y=e.clientY-el.getBoundingClientRect().top,m=Math.max(0,Math.min(23*60,Math.floor(y/H*2)*30));openEd(blank({type:'meeting',date:el.dataset.date,start:fromMin(m),end:fromMin(Math.min(m+60,1439)),remind:15}),true);return}
  if(t===$('#ed'))closeEd();
});
$('#sync').onclick=openSettings;
$('#sfadd').onclick=()=>{const name=$('#sfname').value.trim();if(!name){$('#sfname').focus();return}S.set.saved=[...S.set.saved,{id:newId(),name,f:clone(S.f)}].slice(-20);$('#sfname').value='';saveSet();toast('Фильтр «'+name+'» сохранён')};
$('#ftog').onclick=()=>{const p=$('#fpanel');p.hidden=!p.hidden;$('#ftog').setAttribute('aria-expanded',String(!p.hidden))};
const shift=dir=>{const c=S.cur;S.cur=S.view==='month'?new Date(c.getFullYear(),c.getMonth()+dir,1):addDays(c,dir*(S.view==='week'?7:S.view==='agenda'?14:1));S.reset=true;render()};
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);
$('#today').onclick=()=>{S.cur=new Date();S.reset=true;render()};
$('#fq').addEventListener('input',e=>{S.f.q=e.target.value;renderList()});
[['#fs','status'],['#fp','period'],['#ft','type'],['#fo','sort'],['#fw','who']].forEach(([s,k])=>$(s).addEventListener('change',e=>{S.f[k]=e.target.value;renderList()}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#ppm').hidden)$('#ppm').hidden=true;else if(!$('#vo').hidden)$('#vcancel').click();else if(!$('#as').hidden)$('#aclose').click();else if(!$('#ed').hidden)closeEd();else if(!$('#ge').hidden)closeGoal();else if(!$('#cs').hidden)$('#cs').hidden=true;else for(const id of ['acm','hbm','cd','wk','tr'])if(!$('#'+id).hidden){$('#'+id).hidden=true;break}}});

/* ---------- цели ---------- */
const GF=['title','why','deadline','created','updated','status','metric','milestones','doneAt'];
function cleanGoal(g){const o={kind:'goal'};for(const f of GF)o[f]=g[f]===undefined?null:g[f];
  o.milestones=(g.milestones||[]).map(m=>({id:m.id,t:m.t,done:!!m.done,due:m.due||null,owner:m.owner||null}));o.deletedAt=g.deletedAt||null;
  o.metric=g.metric&&+g.metric.target>0?{unit:String(g.metric.unit||''),target:+g.metric.target,current:+g.metric.current||0}:null;o.status=g.status==='done'?'done':'active';return o}
const cleanTeamGoal=g=>{const o=teamFields(cleanGoal(g),g);o.kind='goal';return o};
function saveGoal(g){g.updated=Date.now();if(!g.created)g.created=g.updated;
  if(g.shared){upsert(S.teamGoals,g);if(S.mode==='cloud'){const b=cleanTeamGoal(g);write(g.id,()=>cloud.teamSet(g.id,b))}}
  else{upsert(S.myGoals,g);if(S.mode==='cloud'){const b=cleanGoal(g);write(g.id,()=>col.doc(g.id).set(b))}else persistLocal()}
  rebuild();render()}
const removeGoal=id=>trashObj('goal',findGoal(id));
const findGoal=id=>S.goals.find(g=>g.id===id);
const goalTasks=g=>S.items.filter(i=>i.goalId===g.id);
function goalProg(g){if(g.status==='done')return 1;if(g.metric&&+g.metric.target>0)return Math.max(0,Math.min(1,(+g.metric.current||0)/+g.metric.target));
  const ms=g.milestones||[],ts=goalTasks(g).filter(t=>!isRec(t)),tot=ms.length+ts.length;return tot?(ms.filter(m=>m.done).length+ts.filter(t=>t.done).length)/tot:0}
const dlTs=g=>g.deadline?fromKey(g.deadline).getTime()+864e5-1:null;
const startTs=g=>Math.min(g.created||Date.now(),dlTs(g)-864e5);
function goalPace(g){if(g.status==='done')return{t:'Достигнута',c:'ok'};if(!g.deadline)return{t:'Без срока',c:''};
  const now=Date.now(),b=dlTs(g),a=startTs(g),p=goalProg(g);if(now>b)return{t:'Срок прошёл',c:'late'};
  return p+0.1>=(now-a)/Math.max(1,b-a)?{t:'В графике',c:'ok'}:{t:'Отстаёт',c:'warn'}}
const plural=(n,a,b,c)=>{const m=Math.abs(n)%100,l=m%10;return m>10&&m<20?c:l===1?a:l>=2&&l<=4?b:c};
const fmtNum=v=>(+v).toLocaleString('ru-RU',{maximumFractionDigits:2});
function dlText(g){if(!g.deadline)return'Без срока';const d=fromKey(g.deadline),n=Math.round((d-fromKey(todayK()))/864e5);
  const ds=`до ${d.getDate()} ${MG[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`;
  if(g.status==='done')return ds;return ds+' · '+(n>0?`осталось ${n} ${plural(n,'день','дня','дней')}`:n===0?'срок сегодня':`просрочено на ${-n} ${plural(-n,'день','дня','дней')}`)}
const goalsOn=k=>S.goals.filter(g=>g.status!=='done'&&g.deadline===k);
function goalCard(g){
  const p=goalProg(g),pc=goalPace(g),ts=goalTasks(g),nr=ts.filter(t=>!isRec(t)),open=ts.filter(t=>isRec(t)?nextOcc(t):!t.done),ms=g.milestones||[],tk=todayK();
  let mark='';if(g.status!=='done'&&g.deadline){const b=dlTs(g),a=startTs(g);mark=`<em style="left:${Math.max(0,Math.min(100,(Date.now()-a)/Math.max(1,b-a)*100)).toFixed(1)}%" title="Где нужно быть сейчас"></em>`}
  const num=g.metric&&+g.metric.target?`${fmtNum(g.metric.current||0)} из ${fmtNum(g.metric.target)} ${esc(g.metric.unit||'')}`:(ms.length||nr.length)?`этапы ${ms.filter(m=>m.done).length}/${ms.length} · задачи ${nr.filter(t=>t.done).length}/${nr.length}`:'добавьте этапы или задачи';
  const tl=open.slice(0,3).map(t=>{const k=isRec(t)?nextOcc(t):t.date;return `<button data-id="${esc(t.id)}">• ${esc(t.title)}${k?' — '+esc(dayLabel(k).toLowerCase()):''}</button>`}).join('');
  return `<div class="gc${g.status==='done'?' is-done':''}"><div class="gct"><button data-goal="${esc(g.id)}">${esc(g.title)}</button><span class="pill ${pc.c}">${pc.t}</span></div>
  <div class="gdl">${esc(dlText(g))}${g.shared?` · командная, ${(g.members||[]).length} уч.${g.owner!==uid?' · от '+esc(g.ownerName||''):''}`:''}</div>
  <div class="gnum"><b>${Math.round(p*100)}%</b><span>${num}</span></div>
  <div class="gbar"><i style="width:${(p*100).toFixed(1)}%"></i>${mark}</div>
  ${g.why?`<div class="cm">${esc(g.why)}</div>`:''}
  ${ms.length?`<div class="gms">${ms.map(m=>`<button class="sb${m.done?' on':''}${!m.done&&m.due&&m.due<tk?' late':''}" data-gms="${esc(g.id)}" data-mi="${esc(m.id)}">${esc(m.t)}${m.owner&&g.shared?` <small>${esc(dirName(m.owner)||'')}</small>`:''}${m.due?`<small>${esc(dayLabel(m.due))}</small>`:''}</button>`).join('')}</div>`:''}
  ${open.length?`<div class="gtasks">Задачи в работе: ${open.length}${tl}</div>`:''}
  <div class="gacts">${g.status!=='done'?`<button class="btn sm" data-gtask="${esc(g.id)}">+ задача</button>`:''}<button class="btn sm" data-goal="${esc(g.id)}">Изменить</button></div></div>`;
}
/* ---------- Доска (канбан): колонки, перетаскивание, декомпозиция, ответственные ---------- */
const STAGES=[['todo','К выполнению'],['doing','В работе'],['review','На проверке'],['done','Готово']];
const BF=LS.get('planner.boardF',{who:'',q:''});let bOpen=null,bDrag=null,bBusy=false;
const stageOf=it=>it.done?'done':(STAGES.some(([k])=>k===it.stage)&&it.stage!=='done'?it.stage:'todo');
const rankOf=it=>typeof it.rank==='number'?it.rank:(it.created||0);
const initial=n=>esc(((n||'?').trim()[0]||'?').toUpperCase());
function boardItems(){
  const old=Date.now()-14*864e5,q=(BF.q||'').toLowerCase();
  return S.items.filter(it=>it.kind!=='goal'&&it.type!=='meeting'&&!isRec(it)&&!it.deletedAt&&(!it.done||(it.updated||0)>old)).filter(it=>{
    if(BF.who==='me'&&!(it.assignee?it.assignee===uid:(!it.shared||it.owner===uid)))return false;
    if(BF.who==='byme'&&!(it.shared&&it.owner===uid&&it.assignee&&it.assignee!==uid))return false;
    if(BF.who&&BF.who!=='me'&&BF.who!=='byme'&&it.assignee!==BF.who&&!(it.subtasks||[]).some(s=>s.who===BF.who))return false;
    if(q&&!([it.title,it.comment,...(it.tags||[]),...(it.subtasks||[]).map(s=>s.t)].join(' ')).toLowerCase().includes(q))return false;
    return true});
}
function whoName(id){return id===uid?'Я':(dirName(id)||'участник')}
function avatar(id,title){if(!id)return '';return `<span class="kav${id===uid?' me':''}" title="${esc(title||whoName(id))}">${initial(whoName(id))}</span>`}
function cardHTML(it){
  const subs=it.subtasks||[],sd=subs.filter(x=>x.done).length,o={it,k:it.date,done:it.done},late=isLate(o);
  const owner=it.assignee||(it.shared?it.owner:uid),open=bOpen===it.id,canEdit=!it.shared||it.owner===uid;
  const pr=it.priority&&it.priority!=='normal'?`<i class="kp p-${esc(it.priority)}" title="${esc(PR[it.priority]?.n||'')}"></i>`:'';
  let h=`<div class="kc${open?' open':''}${late?' late':''}" data-kc="${esc(it.id)}"><div class="kct">${pr}<span class="kti">${esc(it.title||'Без названия')}</span>${avatar(owner,'Ответственный: '+whoName(owner))}</div>
  <div class="kcm">${it.date?`<span class="kd${late?' late':''}">${esc(dayLabel(it.date))}${it.start?' '+esc(it.start):''}</span>`:''}${subs.length?`<span class="ksp"><i style="width:${Math.round(sd/subs.length*100)}%"></i></span><span>${sd}/${subs.length}</span>`:''}${(it.tags||[]).slice(0,2).map(t=>`<span class="ktg">#${esc(t)}</span>`).join('')}${it.shared&&it.owner!==uid?`<span class="kfrom">от ${esc(it.ownerName||'коллеги')}</span>`:''}</div>`;
  if(open){
    const cl=colleagues(),opt=(sel,none)=>`<option value="">${none}</option><option value="${esc(uid)}"${sel===uid?' selected':''}>Я</option>`+cl.map(u=>`<option value="${esc(u.uid)}"${sel===u.uid?' selected':''}>${esc(u.name||u.email)}</option>`).join('');
    h+=`<div class="kx">
      ${teamOn()||it.shared?`<label class="kfl">Ответственный<select data-kasg="${esc(it.id)}"${canEdit?'':' disabled'}>${opt(it.assignee||'', it.shared&&it.owner!==uid?esc(it.ownerName||'автор'):'Я (не назначен)')}</select></label>`:''}
      <div class="ksubs">${subs.map(x=>`<div class="ksi${x.done?' dn':''}"><input type="checkbox" data-ksck="${esc(x.id)}"${x.done?' checked':''} aria-label="Готово"><span>${esc(x.t)}</span>
        ${teamOn()||it.shared?`<select class="kwho" data-kswho="${esc(x.id)}" title="Кто делает"${canEdit?'':' disabled'}>${opt(x.who||'','—')}</select>`:''}
        ${canEdit?`<button type="button" class="kib" data-kspl="${esc(x.id)}" title="Сделать отдельной карточкой">↗</button><button type="button" class="kib" data-ksdel="${esc(x.id)}" title="Удалить">×</button>`:''}</div>`).join('')}</div>
      <form class="kadd" data-ksadd="${esc(it.id)}"><input placeholder="Подзадача… (Enter)" maxlength="200"><button class="btn sm">Добавить</button></form>
      <div class="kbtns">${sample?`<button type="button" class="btn sm" data-kai="${esc(it.id)}">✨ Разбить с ИИ</button>`:''}<button type="button" class="btn sm" data-kopen="${esc(it.id)}">Открыть полностью</button></div>
    </div>`;
  }
  return h+'</div>';
}
function renderBoard(){
  const el=$('#board'),items=boardItems(),cl=colleagues();
  const cols=STAGES.map(([k,n])=>{const arr=items.filter(it=>stageOf(it)===k).sort((a,b)=>rankOf(a)-rankOf(b));
    return `<div class="kcol" data-kcol="${k}"><div class="kh"><b>${n}</b><small>${arr.length}</small></div><div class="kl" data-kl="${k}">${arr.map(cardHTML).join('')||'<div class="kempty">Перетащите сюда</div>'}</div>
    ${k!=='done'?`<form class="kq" data-kq="${k}"><input placeholder="+ Новая задача" maxlength="200"></form>`:''}</div>`}).join('');
  el.innerHTML=`<div class="kbar"><input class="fi" id="kq" placeholder="Поиск по доске" value="${esc(BF.q||'')}">
    <select class="fi" id="kwho"><option value="">Все ответственные</option><option value="me"${BF.who==='me'?' selected':''}>Мои</option>${teamOn()?`<option value="byme"${BF.who==='byme'?' selected':''}>Поручено мной</option>`+cl.map(u=>`<option value="${esc(u.uid)}"${BF.who===u.uid?' selected':''}>${esc(u.name||u.email)}</option>`).join(''):''}</select>
    <span class="hint2 khint">Перетаскивайте карточки между колонками${matchMedia('(pointer:coarse)').matches?' (удерживайте палец)':''}. Нажмите на карточку — подзадачи и ответственные.</span></div>
    <div class="kb">${cols}</div>`;
}
function bSave(it,patch){const c=clone(it);Object.assign(c,patch);save(c)}
function ensureMembers(c,ids){
  ids=ids.filter(x=>x&&x!==uid);if(!ids.length)return true;
  if(c.shared&&c.owner!==uid){toast('Добавлять участников может только автор');return false}
  if(!c.shared){hardDeletePersonal(c.id);c.shared=true;c.owner=uid;c.ownerName=myName();c.members=[uid];c.assignee=c.assignee||null}
  c.members=[...new Set([...(c.members||[]),uid,...ids])];return true;
}
function setAssignee(it,asg){
  const c=clone(it);if(c.shared&&c.owner!==uid){toast('Менять ответственного может только автор');return}
  if(asg===uid)asg=null;
  if(asg&&!ensureMembers(c,[asg]))return;
  if(c.shared){c.assignee=asg;c.assigneeName=asg?dirName(asg):null}
  save(c);toast(asg?'Ответственный: '+dirName(asg):'Ответственный: вы');
}
function moveCard(id,stage,before){
  const it=findIt(id);if(!it)return;
  const arr=boardItems().filter(x=>stageOf(x)===stage&&x.id!==id).sort((a,b)=>rankOf(a)-rankOf(b));
  const i=before?arr.findIndex(x=>x.id===before):-1,next=i>=0?arr[i]:null,prev=i>=0?arr[i-1]:arr[arr.length-1];
  const rank=next&&prev?(rankOf(prev)+rankOf(next))/2:next?rankOf(next)-1000:prev?rankOf(prev)+1000:Date.now();
  const c=clone(it);c.rank=rank;c.stage=stage;
  if(stage==='done'&&!c.done){c.done=true;(c.subtasks||[]).forEach(x=>x.done=true)}else if(stage!=='done'&&c.done)c.done=false;
  save(c);
}
// Клики и формы на доске.
$('#board').addEventListener('click',async e=>{
  if(bDrag&&bDrag.moved)return;const t=e.target;let el;
  if(t.closest('select,input,form'))return;
  if(el=t.closest('[data-kopen]')){const it=findIt(el.dataset.kopen);if(it)openEd(it,false,it.date);return}
  if(el=t.closest('[data-ksdel]')){const it=findIt(el.closest('[data-kc]').dataset.kc);if(it)bSave(it,{subtasks:it.subtasks.filter(x=>x.id!==el.dataset.ksdel)});return}
  if(el=t.closest('[data-kspl]')){const it=findIt(el.closest('[data-kc]').dataset.kc);if(!it)return;const sb=it.subtasks.find(x=>x.id===el.dataset.kspl);if(!sb)return;
    const n={...blank(),title:sb.t,stage:stageOf(it)==='done'?'todo':stageOf(it),rank:rankOf(it)+1,tags:[...(it.tags||[])],goalId:it.goalId||null,priority:it.priority||'normal',date:it.date||null,comment:'Из задачи: '+(it.title||'')};
    bSave(it,{subtasks:it.subtasks.filter(x=>x.id!==sb.id)});
    if(sb.who&&sb.who!==uid){const c=clone(n);if(ensureMembers(c,[sb.who])){c.assignee=sb.who;c.assigneeName=dirName(sb.who)}save(c)}else save(n);
    toast('Подзадача стала отдельной карточкой');return}
  if(el=t.closest('[data-kai]')){if(bBusy)return;const it=findIt(el.dataset.kai);if(!it||!sample)return;bBusy=true;el.textContent='Думаю…';el.disabled=true;
    try{const r=await sample.json(`Разбей задачу на 3–7 конкретных шагов (подзадач), каждый — короткое действие с глаголом, по-русски.
Задача: """${(it.title||'').slice(0,300)}"""${it.comment?`\nДетали: """${it.comment.slice(0,1000)}"""`:''}${(it.subtasks||[]).length?`\nУже есть шаги (не повторяй): ${it.subtasks.map(x=>x.t).join('; ').slice(0,800)}`:''}
Ответь только JSON: {"subtasks":["шаг 1","шаг 2"]}`);
      const add=(r&&Array.isArray(r.subtasks)?r.subtasks:[]).map(x=>String(x).trim().slice(0,200)).filter(Boolean).slice(0,10);
      const cur=findIt(it.id)||it;if(add.length)bSave(cur,{subtasks:[...(cur.subtasks||[]),...add.map(x=>({id:newId(),t:x,done:false,who:null}))]});else toast('ИИ не предложил шагов');
    }catch(err){toast(err&&err.code==='not_enabled'?'ИИ не включён в проекте Firebase (AI Logic)':'ИИ сейчас недоступен')}finally{bBusy=false}return}
  if(el=t.closest('[data-kc]')){if(t.closest('.kx'))return;bOpen=bOpen===el.dataset.kc?null:el.dataset.kc;renderBoard()}
});
$('#board').addEventListener('change',e=>{const t=e.target,card=t.closest('[data-kc]');
  if(t.id==='kwho'){BF.who=t.value;LS.set('planner.boardF',BF);renderBoard();return}
  if(!card)return;const it=findIt(card.dataset.kc);if(!it)return;
  if(t.dataset.kasg!==undefined){setAssignee(it,t.value||null);return}
  if(t.dataset.ksck){const c=clone(it),x=c.subtasks.find(y=>y.id===t.dataset.ksck);if(x){x.done=t.checked;save(c)}return}
  if(t.dataset.kswho){const c=clone(it),x=c.subtasks.find(y=>y.id===t.dataset.kswho);if(!x)return;const w=t.value||null;
    if(w&&w!==uid&&!ensureMembers(c,[w])){renderBoard();return}x.who=w;save(c);if(w&&w!==uid)toast(dirName(w)+' видит эту задачу и свою подзадачу')}
});
$('#board').addEventListener('input',e=>{if(e.target.id==='kq'){BF.q=e.target.value;LS.set('planner.boardF',BF);const pos=e.target.selectionStart;renderBoard();const q=$('#kq');q.focus();q.setSelectionRange(pos,pos)}});
$('#board').addEventListener('submit',e=>{const f=e.target;e.preventDefault();const inp=f.querySelector('input'),v=inp.value.trim();if(!v)return;
  if(f.dataset.kq){const arr=boardItems().filter(x=>stageOf(x)===f.dataset.kq);const r=parseLocal(v);
    const n={...blank(),title:r.title||v,date:r.date||null,start:r.start,end:r.end,priority:r.priority||'normal',tags:r.tags||[],stage:f.dataset.kq,rank:arr.length?Math.max(...arr.map(rankOf))+1000:Date.now()};
    save(n);setTimeout(()=>{const q=document.querySelector(`[data-kq="${f.dataset.kq}"] input`);if(q)q.focus()},0);return}
  if(f.dataset.ksadd){const it=findIt(f.dataset.ksadd);if(!it)return;bSave(it,{subtasks:[...(it.subtasks||[]),{id:newId(),t:v.slice(0,200),done:false,who:null}]});setTimeout(()=>{const q=document.querySelector(`[data-ksadd="${it.id}"] input`);if(q)q.focus()},0)}
});
// Перетаскивание указателем: мышь — сразу после сдвига, палец — после удержания 300 мс (иначе это прокрутка).
$('#board').addEventListener('pointerdown',e=>{
  const card=e.target.closest('[data-kc]');if(!card||e.button>0||e.target.closest('.kx,select,input,button,form'))return;
  const touch=e.pointerType!=='mouse',r=card.getBoundingClientRect();
  bDrag={id:card.dataset.kc,card,x0:e.clientX,y0:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,w:r.width,moved:false,ready:!touch,pid:e.pointerId,timer:null};
  if(touch)bDrag.timer=setTimeout(()=>{if(bDrag&&!bDrag.moved){bDrag.ready=true;card.classList.add('lift');navigator.vibrate&&navigator.vibrate(15);bStartDrag(e.clientX,e.clientY)}},300);
});
function bStartDrag(x,y){const d=bDrag;if(!d||d.moved)return;d.moved=true;
  try{d.card.setPointerCapture(d.pid)}catch(e){}
  const g=d.card.cloneNode(true);g.classList.add('kghost');g.style.width=d.w+'px';document.body.appendChild(g);d.ghost=g;
  const ph=document.createElement('div');ph.className='kph';ph.style.height=d.card.offsetHeight+'px';d.card.after(ph);d.ph=ph;d.card.classList.add('kgone');
  document.body.classList.add('kdragging');bPosDrag(x,y)}
function bPosDrag(x,y){const d=bDrag;d.ghost.style.transform=`translate(${x-d.dx}px,${y-d.dy}px) rotate(2deg)`;
  d.ghost.style.display='none';const under=document.elementFromPoint(x,y);d.ghost.style.display='';
  const list=under&&under.closest('[data-kcol]')?.querySelector('[data-kl]');
  document.querySelectorAll('.kcol.over').forEach(c=>c.classList.remove('over'));
  if(!list)return;list.closest('.kcol').classList.add('over');
  const cards=[...list.querySelectorAll('[data-kc]:not(.kgone)')];const after=cards.find(c=>{const r=c.getBoundingClientRect();return y<r.top+r.height/2});
  const emp=list.querySelector('.kempty');if(emp)emp.remove();
  if(after)list.insertBefore(d.ph,after);else list.appendChild(d.ph);
  // Прокрутка доски у краёв (на телефоне колонки листаются по горизонтали).
  const kb=document.querySelector('.kb');if(kb){const r=kb.getBoundingClientRect();if(x>r.right-40)kb.scrollLeft+=14;else if(x<r.left+40)kb.scrollLeft-=14}
  if(y>innerHeight-50)scrollBy(0,14);else if(y<70)scrollBy(0,-14);
}
addEventListener('pointermove',e=>{const d=bDrag;if(!d||e.pointerId!==d.pid)return;
  if(!d.moved){const far=Math.abs(e.clientX-d.x0)+Math.abs(e.clientY-d.y0)>6;if(!far)return;if(!d.ready){clearTimeout(d.timer);bDrag=null;return}bStartDrag(e.clientX,e.clientY)}
  e.preventDefault();bPosDrag(e.clientX,e.clientY)},{passive:false});
function bEndDrag(e,cancel){const d=bDrag;if(!d||(e&&e.pointerId!==d.pid))return;clearTimeout(d.timer);d.card.classList.remove('lift');
  if(!d.moved){bDrag=null;return}
  const list=d.ph&&d.ph.closest('[data-kl]'),stage=list&&list.dataset.kl,next=d.ph&&d.ph.nextElementSibling&&d.ph.nextElementSibling.dataset?d.ph.nextElementSibling.dataset.kc:null;
  d.ghost.remove();document.body.classList.remove('kdragging');document.querySelectorAll('.kcol.over').forEach(c=>c.classList.remove('over'));
  setTimeout(()=>{bDrag=null},0);
  if(cancel||!stage){renderBoard();return}
  moveCard(d.id,stage,next&&next!==d.id?next:null);
}
// На iPhone/Android после удержания блокируем прокрутку страницы, иначе браузер отменит перетаскивание.
document.addEventListener('touchmove',e=>{if(bDrag&&bDrag.ready)e.preventDefault()},{passive:false});
addEventListener('pointerup',e=>bEndDrag(e,false));addEventListener('pointercancel',e=>bEndDrag(e,true));
addEventListener('contextmenu',e=>{if(bDrag&&bDrag.ready&&e.target.closest&&e.target.closest('[data-kc]'))e.preventDefault()});

function renderGoals(){
  const v=S.gview,list=S.goals.filter(g=>v==='all'||(v==='done'?g.status==='done':g.status!=='done')).sort((a,b)=>(a.status==='done')-(b.status==='done')||(a.deadline||'9').localeCompare(b.deadline||'9'));
  $('#goals').innerHTML=`<div class="ghead"><div class="seg">${[['active','Активные'],['done','Достигнутые'],['all','Все']].map(([k,l])=>`<button data-gview="${k}" class="${v===k?'on':''}">${l}</button>`).join('')}</div><button class="btn pri sm" data-gnew="1">Новая цель</button></div>
  ${list.length?`<div class="ggrid">${list.map(goalCard).join('')}</div>`:`<div class="empty">${v==='done'?'Достигнутых целей пока нет.':'Целей пока нет. Задайте цель со сроком и этапами, привяжите к ней задачи — прогресс и темп посчитаются сами.'}<br><button class="btn pri" data-gnew="1">Новая цель</button></div>`}
  ${habitsBlock()}`;
}
function renderGms(){const team=$('#gteam').checked,mem=geMembers();$('#gms').innerHTML=(geG.milestones||[]).map(m=>`<div class="si"><input type="checkbox" data-gck="${esc(m.id)}"${m.done?' checked':''} aria-label="Готово"><input data-gtx="${esc(m.id)}" value="${esc(m.t)}" aria-label="Этап"><input type="date" data-gdue="${esc(m.id)}" value="${esc(m.due||'')}" style="max-width:150px" aria-label="Срок этапа">${team?`<select data-gown="${esc(m.id)}" style="max-width:150px" aria-label="Ответственный"><option value="">Ответственный</option>${mem.map(u=>`<option value="${esc(u)}"${m.owner===u?' selected':''}>${esc(u===uid?'Я':dirName(u)||'—')}</option>`).join('')}</select>`:''}<button type="button" data-gdel="${esc(m.id)}" aria-label="Удалить этап">×</button></div>`).join('')}
function openGoal(g,isNew){
  geG=clone(g);geG._new=!!isNew;$('#geh').textContent=isNew?'Новая цель':'Цель';$('#gdel').hidden=!!isNew;$('#gdel').classList.remove('arm');$('#gdel').textContent='Удалить';$('#geerr').textContent='';
  $('#gtitle').value=g.title||'';$('#gwhy').value=g.why||'';$('#gdl').value=g.deadline||'';$('#gcur').value=g.metric?.current??'';$('#gtgt').value=g.metric?.target??'';$('#gunit').value=g.metric?.unit||'';
  $('#gdone').checked=g.status==='done';
  const canTeam=teamOn(),own=!g.shared||g.owner===uid;$('#gteamw').hidden=!canTeam&&!g.shared;$('#gteam').checked=!!g.shared;$('#gteam').disabled=!!g.shared;
  geG._mem=new Set(g.shared?(g.members||[]):colleagues().map(u=>u.uid).concat(uid));renderGmem(own);
  $('#gdel').hidden=!!isNew||(g.shared&&!own);renderGms();$('#ge').hidden=false;setTimeout(()=>$('#gtitle').focus(),30);
}
const closeGoal=()=>{$('#ge').hidden=true;geG=null};
$('#gef').addEventListener('submit',e=>{
  e.preventDefault();if(!geG)return;const err=t=>{$('#geerr').textContent=t};
  const title=$('#gtitle').value.trim();if(!title)return err('Сформулируйте цель');
  const tgt=$('#gtgt').value,cur=$('#gcur').value;if(tgt!==''&&!(+tgt>0))return err('Целевое значение должно быть больше нуля');
  const g={...geG,title,why:$('#gwhy').value.trim(),deadline:$('#gdl').value||null,metric:tgt!==''?{target:+tgt,current:cur===''?0:+cur,unit:$('#gunit').value.trim()}:null,milestones:(geG.milestones||[]).filter(m=>m.t.trim())};
  if($('#gteam').checked){const mem=[...new Set([uid,...geG._mem])];if(!g.shared){if(!geG._new)hardDeletePersonal(g.id);g.shared=true;g.owner=uid;g.ownerName=myName()}if(g.owner===uid)g.members=mem}
  delete g._mem;
  const dn=$('#gdone').checked,justDone=dn&&geG.status!=='done';g.status=dn?'done':'active';g.doneAt=dn?(geG.doneAt||Date.now()):null;
  delete g._new;saveGoal(g);closeGoal();if(justDone)toast('Цель достигнута!');
});
$('#gcancel').onclick=closeGoal;
$('#gdel').onclick=()=>{const b=$('#gdel');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Точно удалить?';return}const id=geG.id;closeGoal();removeGoal(id)};
function geMembers(){return [...new Set([uid,...(geG&&geG._mem?geG._mem:[])])].filter(Boolean)}
function renderGmem(own){const all=colleagues();$('#gmem').innerHTML=$('#gteam').checked?all.map(u=>`<button type="button" class="${geG._mem.has(u.uid)?'on':''}" data-gm="${esc(u.uid)}"${own?'':' disabled'}>${esc(u.name||u.email)}</button>`).join(''):''}
$('#gteam').addEventListener('change',()=>{renderGmem(true);renderGms()});
$('#gmem').addEventListener('click',e=>{const b=e.target.closest('[data-gm]');if(!b||b.disabled)return;const id=b.dataset.gm;geG._mem.has(id)?geG._mem.delete(id):geG._mem.add(id);renderGmem(true);renderGms()});
$('#gms').addEventListener('change',e=>{const x=e.target.dataset.gown;if(x){const o=geG.milestones.find(y=>y.id===x);if(o)o.owner=e.target.value||null}});
function addMs(){const v=$('#gmsin').value.trim();if(!v)return;geG.milestones=[...(geG.milestones||[]),{id:newId(),t:v,done:false,due:$('#gmsdue').value||null}];$('#gmsin').value='';$('#gmsdue').value='';renderGms();$('#gmsin').focus()}
$('#gmsin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addMs()}});$('#gmsadd').onclick=addMs;
$('#gms').addEventListener('input',e=>{const m=t=>geG.milestones.find(x=>x.id===t);let x;if(x=e.target.dataset.gtx){const o=m(x);if(o)o.t=e.target.value}if(x=e.target.dataset.gdue){const o=m(x);if(o)o.due=e.target.value||null}});
$('#gms').addEventListener('change',e=>{const x=e.target.dataset.gck;if(x){const o=geG.milestones.find(y=>y.id===x);if(o)o.done=e.target.checked}});
$('#gef').addEventListener('click',e=>{const t=e.target;let el;
  if(el=t.closest('[data-gdel]')){geG.milestones=geG.milestones.filter(m=>m.id!==el.dataset.gdel);renderGms()}
  else if(el=t.closest('[data-gq]')){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),q=el.dataset.gq;$('#gdl').value=key(q==='m'?new Date(y,m+1,0):q==='q'?new Date(y,Math.floor(m/3)*3+3,0):new Date(y,11,31))}});
$('#ge').addEventListener('click',e=>{if(e.target===$('#ge'))closeGoal()});

/* ---------- учётная запись и вход ---------- */
const isAdmin=()=>!!(S.acc&&S.acc.role==='admin'&&S.acc.status==='active');
function gate(state,msg){
  const g=$('#gate');if(!state){g.hidden=true;return}g.hidden=false;$('#gform').hidden=state!=='form';$('#gmsg').hidden=state!=='msg';
  if(state==='msg'){$('#gmsgh').textContent=msg[0];$('#gmsgt').textContent=msg[1]||'';$('#gmsg .acts').hidden=!msg[2];return}
  setGMode(gMode);fillRemembered();$('#gcfgw').hidden=cloud.baked;
  if(!cloud.baked){if(!$('#gcfg').value)$('#gcfg').value=cloud.savedText();$('#gcfgw').open=!cloud.savedText()}
  $('#glocal').hidden=cloud.baked||!!cloud.savedText();
}
// Запоминание входа: email хранится на устройстве, пароль — в менеджере паролей браузера/системы.
const REMK='planner.remember';
function fillRemembered(){
  const r=LS.get(REMK,null);$('#grem').checked=r?r.on!==false:true;
  if(r&&r.email&&!$('#gemail').value)$('#gemail').value=r.email;
  if(gMode==='in'&&!$('#gpass').value&&window.PasswordCredential&&navigator.credentials){
    navigator.credentials.get({password:true,mediation:'optional'}).then(c=>{if(c&&c.password&&!$('#gpass').value){$('#gemail').value=c.id;$('#gpass').value=c.password}}).catch(()=>{})}
}
function saveRemembered(email,pass){
  const on=$('#grem').checked;LS.set(REMK,on?{on:true,email}:{on:false});
  if(on&&window.PasswordCredential&&navigator.credentials){try{navigator.credentials.store(new PasswordCredential({id:email,password:pass,name:pendingName||email})).catch(()=>{})}catch(e){}}
}
function setGMode(m){gMode=m;segSet('gmode',m);$('#gnamew').hidden=m!=='up';$('#gpass2w').hidden=m!=='up';$('#gsubmit').textContent=m==='up'?'Создать аккаунт':'Войти';$('#gpass').autocomplete=m==='up'?'new-password':'current-password';$('#gerr').textContent=''}
$('#gmode').onclick=e=>{const b=e.target.closest('button');if(b)setGMode(b.dataset.v)};
const emailOk=v=>/^\S+@\S+\.\S+$/.test(v);
$('#gf').addEventListener('submit',async e=>{
  e.preventDefault();const err=t=>{$('#gerr').textContent=t};
  const r=cloud.useConfig($('#gcfg').value);
  if(r==='bad')return err('Вставьте настройки сервера — объект firebaseConfig из консоли Firebase');
  if(r==='reload'){toast('Сервер изменён — перезапускаю');setTimeout(()=>location.reload(),700);return}
  const email=$('#gemail').value.trim(),pass=$('#gpass').value;
  if(!emailOk(email))return err('Проверьте email');if(pass.length<6)return err('Пароль — минимум 6 символов');
  if(gMode==='up'){const name=$('#gname').value.trim();if(!name)return err('Укажите имя');if(pass!==$('#gpass2').value)return err('Пароли не совпадают');pendingName=name}
  err('');$('#gf').classList.add('busy');justLogged=true;
  try{if(gMode==='up'){await cloud.signUp(email,pass,$('#grem').checked);cloud.setName(pendingName).catch(()=>{});saveRemembered(email,pass)}else await cloud.signIn(email,pass,$('#grem').checked);saveRemembered(email,pass);$('#gpass').value='';$('#gpass2').value=''}
  catch(x){justLogged=false;err(authErrorText(x))}
  finally{$('#gf').classList.remove('busy')}
});
$('#greset').onclick=async()=>{const email=$('#gemail').value.trim(),err=t=>{$('#gerr').textContent=t};
  if(!emailOk(email))return err('Введите email — на него придёт ссылка для сброса пароля');
  const r=cloud.useConfig($('#gcfg').value);if(r==='bad')return err('Сначала вставьте настройки сервера');if(r==='reload'){location.reload();return}
  try{await cloud.resetPassword(email);err('');toast('Ссылка для сброса пароля отправлена на '+email)}catch(x){err(authErrorText(x))}};
$('#glocal').onclick=()=>{LS.set('planner.localOnly',true);gate(null);useLocal()};
$('#glogout').onclick=()=>logout();
$('#gretry').onclick=()=>location.reload();
function stopCloud(){if(unsub){unsub();unsub=null}stopTeam();S.mode='init';S.mine=[];S.myGoals=[];S.habits=[];S.trashMine=[];rebuild();admStop()}
function stopData(){if(accUnsub){accUnsub();accUnsub=null}stopCloud()}
async function logout(){const u=cloud.user();if(u)await cloud.log(u,'logout',platform.kind).catch(()=>{});await cloud.signOut().catch(()=>{});$('#cs').hidden=true}
async function onUser(u){
  stopData();
  if(!u){S.acc=null;uid=null;$('#tabAdm').hidden=true;
    if(LS.get('planner.localOnly',false)&&!cloud.savedText()&&!cloud.baked){gate(null);useLocal()}else{render();gate('form')}return}
  LS.set('planner.localOnly',false);uid=u.uid;
  // Быстрый запуск: если доступ уже подтверждён на этом устройстве, открываем сразу, а сервер проверяем в фоне.
  const cached=LS.get('planner.acc.'+u.uid,null),fast=!!(cached&&cached.status==='active');
  if(fast)applyAcc(cached);else gate('msg',['Проверяем доступ…','Подключаемся к серверу']);
  let res;try{res=await cloud.ensureAccount(u,pendingName,platform.kind)}catch(e){
    if(fast){setStatus('warn','Нет связи с сервером — работаем офлайн, синхронизируем позже');accUnsub=cloud.watchAccount(u.uid,applyAcc,()=>{});return}
    gate('msg',['Нет связи с сервером',authErrorText(e),1]);return}
  pendingName='';
  if(res.closed){gate('msg',['Регистрация закрыта','Администратор закрыл регистрацию новых пользователей.',1]);return}
  if(res.created)cloud.log(u,'register',platform.kind).catch(()=>{});
  else if(justLogged)cloud.log(u,'login',platform.kind).catch(()=>{});
  else{const k='planner.open.'+u.uid;if(LS.get(k,'')!==todayK()){LS.set(k,todayK());cloud.log(u,'open',platform.kind).catch(()=>{})}}
  justLogged=false;
  accUnsub=cloud.watchAccount(u.uid,applyAcc,e=>gate('msg',['Нет доступа',authErrorText(e),1]));
}
let accTouched=false;
function applyAcc(a){
  S.acc=a;if(uid){if(a)LS.set('planner.acc.'+uid,{status:a.status,role:a.role,name:a.name||'',email:a.email||''});else LS.set('planner.acc.'+uid,null)}
  if(!a){stopCloud();gate('msg',['Учётная запись не найдена','Обратитесь к администратору.',1]);return}
  if(a.status==='pending'){stopCloud();gate('msg',['Заявка отправлена',`Администратор должен одобрить доступ для ${a.email}. Экран обновится сам, как только это произойдёт.`,1]);return}
  if(a.status==='blocked'){stopCloud();gate('msg',['Доступ закрыт','Ваша учётная запись заблокирована администратором.',1]);return}
  gate(null);if(S.mode!=='cloud'){startCloud();startTeam()}
  $('#tabAdm').hidden=!isAdmin();if(isAdmin())admStart();else admStop();
  // Отметка активности — один раз за запуск, иначе запись в аккаунт снова вызывает applyAcc (бесконечный цикл).
  if(!accTouched){accTouched=true;touchAcc(true)}render();
}
function touchAcc(force){
  if(S.mode!=='cloud'||!uid||!isActive())return;const now=Date.now(),w=now-7*864e5;
  const st={late:listOccs().filter(isLate).length,habits:S.habits.length,items:S.items.length,open:S.items.filter(it=>isRec(it)?nextOcc(it):!it.done).length,done7:S.items.filter(it=>it.done&&(it.updated||0)>w).length,goals:S.goals.filter(g=>g.status!=='done').length,goalsDone:S.goals.filter(g=>g.status==='done').length};
  const j=JSON.stringify(st);if(!force&&(now-lastTouch<60000||(now-lastTouch<5*60000&&j===lastTouchJ)))return;
  lastTouch=now;lastTouchJ=j;cloud.touch(uid,{lastSeen:now,platform:platform.kind,version:VERSION,stats:st}).catch(()=>{});
}
const isActive=()=>!!(S.acc&&S.acc.status==='active');
function openAcc(){
  const u=cloud.user();if(S.mode==='local'||!u){gate('form');return}
  const a=S.acc||{};$('#csava').textContent=((a.name||u.email||'?').trim()[0]||'?').toUpperCase();$('#csname').textContent=a.name||'';$('#csme').textContent=u.email||'';
  $('#csrole').textContent=a.role==='admin'?'Администратор':'Пользователь';$('#cssync').textContent=syncText;$('#cs').hidden=false;
}
$('#csclose').onclick=()=>{$('#cs').hidden=true};
$('#cs').addEventListener('click',e=>{if(e.target===$('#cs'))$('#cs').hidden=true});
$('#csreset').onclick=async()=>{try{await cloud.resetPassword(cloud.user().email);toast('Ссылка для смены пароля отправлена на почту')}catch(e){toast(authErrorText(e))}};
$('#csout1').onclick=logout;

/* ---------- админка ---------- */
function admStart(){if(admUnsubs.length||!isAdmin())return;
  admUnsubs=[cloud.watchAccounts(u=>{S.adm.users=u;admRender()},()=>{}),cloud.watchActivity(a=>{S.adm.act=a;admRender()},()=>{}),cloud.watchSettings(s=>{S.adm.settings=s;admRender()},()=>{}),cloud.watchTeamGoalsAll(g=>{S.adm.goals=g;admRender()},()=>{})]}
function admStop(){admUnsubs.forEach(f=>{try{f()}catch(e){}});admUnsubs=[];S.adm.users=[];S.adm.act=[];const el=$('#adm');el.innerHTML='';delete el.dataset.built}
function admRender(){$('#acnt').textContent=S.adm.users.filter(u=>u.status==='pending').length||'';if(S.tab==='adm')renderAdm()}
const fmtDate=ts=>{if(!ts)return'—';const d=new Date(ts);return `${d.getDate()} ${MG[d.getMonth()]}${d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():''}`};
const hm=ts=>{const d=new Date(ts);return pad(d.getHours())+':'+pad(d.getMinutes())};
function fmtTime(ts){const k=key(new Date(ts));return k===todayK()?'сегодня '+hm(ts):k===key(addDays(new Date(),-1))?'вчера '+hm(ts):fmtDate(ts)+' '+hm(ts)}
function ago(ts){if(!ts)return'давно';const m=Math.floor((Date.now()-ts)/60000);if(m<1)return'только что';if(m<60)return m+' мин назад';const h=Math.floor(m/60);if(h<24)return h+' ч назад';const d=Math.floor(h/24);return d<7?`${d} ${plural(d,'день','дня','дней')} назад`:fmtDate(ts)}
const ACT={register:'регистрация',login:'вход',open:'открыл(а) приложение',logout:'выход'};
const ADM={approve:'одобрил(а) доступ',block:'заблокировал(а)',unblock:'разблокировал(а)',admin:'назначил(а) администратором',unadmin:'снял(а) права администратора',regmode:'режим регистрации'};
const actText=a=>a.type==='admin'?`${ADM[a.action]||a.action||''}${a.target?': '+a.target:''}`:(ACT[a.type]||a.type||'');
function renderAdm(){
  const A=S.adm,el=$('#adm');
  if(!el.dataset.built){el.dataset.built='1';
    el.innerHTML='<div class="tiles" id="atiles"></div><h3>Регистрация новых пользователей</h3><div class="seg" id="areg"></div><p class="note" id="aregn" style="margin-top:8px"></p><h3>Пользователи</h3><div class="lbar"><input class="fi" id="aq" type="search" placeholder="Поиск по имени или email" aria-label="Поиск пользователей"></div><div class="afilter" id="afil"></div><div class="ausers" id="aus"></div><h3>Отчёт по команде</h3><div class="ctl"><button class="btn sm" data-xlsx="team">Экспорт в Excel</button></div><div class="rep" id="arep"></div><h3>Командные цели</h3><div id="agoals"></div><h3>Интеграции</h3><div class="srow"><span>Telegram-бот для напоминаний и задач</span><span class="mrow" style="grid-template-columns:minmax(0,1fr) auto;display:grid;gap:6px"><input class="fi" id="atgbot" placeholder="@имя_бота" style="font-size:14px"><button class="btn sm" data-atg="1">Сохранить</button></span></div><p class="hint2">Бот работает после установки серверной части (инструкция, раздел «Telegram»).</p><h3 id="aacth">Журнал активности</h3><div class="afilter" id="aactf"></div><div id="aact"></div>';
    $('#aq').value=A.q;$('#aq').addEventListener('input',e=>{A.q=e.target.value;renderAdm()})}
  const now=Date.now(),U=A.users,mode=A.settings.regMode||'approval',cnt=f=>U.filter(f).length;
  $('#atiles').innerHTML=[[U.length,'пользователей'],[cnt(u=>now-(u.lastSeen||0)<5*60000),'в сети сейчас'],[cnt(u=>now-(u.lastSeen||0)<864e5),'активны за 24 ч'],[cnt(u=>now-(u.lastSeen||0)<7*864e5),'за 7 дней'],[cnt(u=>u.status==='pending'),'ждут одобрения',1],[cnt(u=>u.status==='blocked'),'заблокированы']].map(([n,l,w])=>`<div class="tile${w&&n?' late':''}"><b>${n}</b><span>${l}</span></div>`).join('');
  $('#areg').innerHTML=[['open','Открытая'],['approval','По одобрению'],['closed','Закрыта']].map(([k,l])=>`<button data-regmode="${k}" class="${mode===k?'on':''}">${l}</button>`).join('');
  $('#aregn').textContent={open:'Любой может зарегистрироваться и сразу начать работу.',approval:'Новые пользователи ждут, пока администратор одобрит доступ.',closed:'Новые регистрации запрещены. Одобренные пользователи работают как обычно.'}[mode]||'';
  const STN={pending:'Ожидает',active:'Активен',blocked:'Заблокирован'};
  $('#afil').innerHTML=[['','Все'],['pending','Ожидают'],['active','Активные'],['blocked','Заблокированы']].map(([k,l])=>`<button class="fc tg${A.st===k?' on':''}" data-ast="${k}">${l}</button>`).join('');
  const q=A.q.trim().toLowerCase();
  const list=U.filter(u=>(!A.st||u.status===A.st)&&(!q||((u.email||'')+' '+(u.name||'')).toLowerCase().includes(q))).sort((a,b)=>(a.status!=='pending')-(b.status!=='pending')||(b.lastSeen||0)-(a.lastSeen||0));
  const btn=(u,act,l,cls='')=>{const armed=A.arm===u.id+'|'+act;return `<button class="btn ${armed?'del arm':cls}" data-ua="${act}" data-uid="${esc(u.id)}">${armed?'Подтвердить':l}</button>`};
  $('#aus').innerHTML=list.length?list.map(u=>{const on=now-(u.lastSeen||0)<5*60000,s=u.stats||{};
    const acts=u.id===uid?'<span class="pill">это вы</span>':[u.status==='pending'?btn(u,'approve','Одобрить','ok'):'',u.status==='pending'?btn(u,'block','Отклонить'):'',u.status==='active'?btn(u,'block','Заблокировать'):'',u.status==='blocked'?btn(u,'unblock','Разблокировать'):'',u.status==='active'?(u.role==='admin'?btn(u,'unadmin','Снять админа'):btn(u,'admin','Сделать админом')):''].join('');
    return `<div class="urow"><span class="ava${on?' on':''}">${esc(((u.name||u.email||'?').trim()[0]||'?').toUpperCase())}</span><div><div class="uname">${esc(u.name||u.email)}${u.role==='admin'?'<small>администратор</small>':''}</div><div class="umeta"><span>${esc(u.email)}</span><span class="pill ${u.status==='active'?'ok':u.status==='pending'?'warn':'late'}">${STN[u.status]||esc(u.status)}</span><span>${on?'в сети':'заходил(а) '+ago(u.lastSeen)}</span>${u.platform?`<span>${esc(PLAT[u.platform]||u.platform)}${u.version?' '+esc(u.version):''}</span>`:''}<span>записей ${+s.items||0} · в работе ${+s.open||0} · выполнено за неделю ${+s.done7||0} · целей ${+s.goals||0}</span><span>с ${fmtDate(u.createdAt)}</span><button class="lnk" data-au="${esc(u.id)}">журнал</button></div></div><div class="uacts">${acts}</div></div>`}).join(''):'<div class="empty">Пользователи не найдены.</div>';
  const au=A.au&&U.find(u=>u.id===A.au),act=A.act.filter(a=>!A.au||a.uid===A.au);
  $('#aactf').innerHTML=A.au?`<span class="fl">Только ${esc(au?au.email:'пользователь')}</span><button class="fc tg" data-au="">Показать всех</button>`:'';
  renderAdmExtra();
  $('#aact').innerHTML=act.length?act.slice(0,150).map(a=>`<div class="act"><time>${esc(fmtTime(a.at))}</time><div><b>${esc(a.email||'')}</b> <span>${esc(actText(a))}${a.platform?' · '+esc(PLAT[a.platform]||a.platform):''}</span></div></div>`).join(''):'<div class="empty">Событий пока нет.</div>';
}
async function admAct(act,id){
  const A=S.adm,u=A.users.find(x=>x.id===id);if(!u||id===uid)return;
  if((act==='block'||act==='unadmin')&&A.arm!==id+'|'+act){A.arm=id+'|'+act;renderAdm();clearTimeout(A.armT);A.armT=setTimeout(()=>{A.arm=null;renderAdm()},4000);return}
  A.arm=null;const data={approve:{status:'active'},block:{status:'blocked'},unblock:{status:'active'},admin:{role:'admin'},unadmin:{role:'user'}}[act];if(!data)return;
  try{await cloud.setAccount(id,data);cloud.log(cloud.user(),'admin',platform.kind,{action:act,target:u.email||''}).catch(()=>{});toast('Готово: '+(u.name||u.email))}catch(e){toast(authErrorText(e))}
}
async function setReg(m){if((S.adm.settings.regMode||'approval')===m)return;try{await cloud.setRegMode(m);cloud.log(cloud.user(),'admin',platform.kind,{action:'regmode',target:{open:'открытая',approval:'по одобрению',closed:'закрыта'}[m]}).catch(()=>{})}catch(e){toast(authErrorText(e))}}

/* ---------- команда: редактор ---------- */
function whoOk(it,w){
  if(w==='mine')return !it.shared;
  if(w==='tome')return !!(it.shared&&it.assignee===uid&&it.owner!==uid);
  if(w==='byme')return !!(it.shared&&it.owner===uid&&it.assignee&&it.assignee!==uid);
  if(w==='inv')return !!(it.shared&&it.type==='meeting');
  return true;
}
const mineToDo=o=>!(o.it.shared&&o.it.assignee&&o.it.assignee!==uid);
function teamMeta(it){
  const p=[];
  if(it.owner&&it.owner!==uid)p.push('от '+esc(it.ownerName||dirName(it.owner)||'коллеги'));
  if(it.assignee&&it.assignee!==uid)p.push('исполнитель: '+esc(it.assigneeName||dirName(it.assignee)||'—'));
  const n=(it.members||[]).length;
  if(it.type==='meeting'&&n>1){const r=it.responses||{},y=Object.values(r).filter(v=>v==='yes').length;p.push(`участников ${n}, подтвердили ${y}`)}
  const c=(it.comments||[]).length;if(c)p.push('обсуждение: '+c);
  return p.join(' · ');
}
function starBtn(it){const on=it.focusDate===todayK();return `<button class="star${on?' on':''}" data-star="${esc(it.id)}" aria-label="Главное на сегодня" title="Главное на сегодня"><svg viewBox="0 0 24 24" fill="${on?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg></button>`}
function renderTeamFields(it){
  const on=teamOn()||!!it.shared;$('#eteamw').hidden=!on;if(!on)return;
  const own=!it.shared||it.owner===uid,cl=colleagues();
  $('#eown').hidden=!it.shared;
  if(it.shared)$('#eown').textContent=own?'Вы автор. Участники видят запись, отмечают выполнение и пишут в обсуждении.':`Автор: ${it.ownerName||dirName(it.owner)||'коллега'}. Менять исполнителя и участников может только автор.`;
  const extra=it.assignee&&it.assignee!==uid&&!cl.some(u=>u.uid===it.assignee)?`<option value="${esc(it.assignee)}">${esc(it.assigneeName||'—')}</option>`:'';
  $('#eassign').innerHTML='<option value="">'+(own?'Себе':'—')+'</option>'+cl.map(u=>`<option value="${esc(u.uid)}">${esc(u.name||u.email)}</option>`).join('')+extra;
  $('#eassign').value=it.assignee&&it.assignee!==uid?it.assignee:'';$('#eassign').disabled=!own;
  $('#einv').innerHTML=cl.length?cl.map(u=>`<button type="button" class="${edItem._inv.has(u.uid)?'on':''}" data-inv="${esc(u.uid)}"${own?'':' disabled'}>${esc(u.name||u.email)}</button>`).join(''):'<span class="hint2">Других пользователей пока нет</span>';
  renderResp(it);
}
function renderResp(it){
  const r=it.responses||{},mem=(it.members||[]).filter(m=>m!==it.owner),el=$('#eresp');
  if(!(it.shared&&it.type==='meeting'&&mem.length)){el.hidden=true;return}
  const lab={yes:'придёт',no:'не придёт'};el.hidden=false;
  el.innerHTML=`<b>Ответы:</b> ${mem.map(m=>`${esc(m===uid?'вы':dirName(m)||'участник')} — ${lab[r[m]]||'нет ответа'}`).join('; ')}${it.owner!==uid&&mem.includes(uid)?`<div class="resp"><button type="button" class="btn sm${r[uid]==='yes'?' pri':''}" data-resp="yes">Приду</button><button type="button" class="btn sm${r[uid]==='no'?' pri':''}" data-resp="no">Не приду</button></div>`:''}`;
}
function applyTeam(it){
  const own=!it.shared||it.owner===uid;if(!own||(!teamOn()&&!it.shared))return;
  const asg=it.assigneeSel||null,inv=[...(edItem&&edItem._inv?edItem._inv:[])];
  const members=[...new Set([uid,...(asg?[asg]:[]),...inv])];
  if(members.length>1||it.shared){
    if(!it.shared){if(!it._new)hardDeletePersonal(it.id);it.shared=true;it.owner=uid;it.ownerName=myName()}
    it.members=members;it.assignee=asg;it.assigneeName=asg?dirName(asg):null;
  }
}
function renderComments(){
  const it=edItem,show=!!(it&&it.shared&&!it._new);$('#ecmw').hidden=!show;if(!show)return;
  const cs=it.comments||[],el=$('#ecmts');
  el.innerHTML=cs.length?cs.slice(-100).map(c=>`<div class="cmt${c.uid===uid?' me':''}"><b>${esc(c.name||'')}</b><small>${esc(fmtTime(c.at))}</small><br>${esc(c.t)}</div>`).join(''):'<span class="hint2">Пока без комментариев</span>';
  el.scrollTop=el.scrollHeight;
}
async function sendComment(){
  const t=$('#ecmin').value.trim();if(!t||!edItem||!edItem.shared)return;
  const c={id:newId(),uid,name:myName(),t:t.slice(0,1000),at:Date.now()};$('#ecmin').value='';
  edItem.comments=[...(edItem.comments||[]),c];renderComments();
  try{await cloud.teamComment(edItem.id,c)}catch(e){toast('Не удалось отправить комментарий')}
}
$('#ecmsend').onclick=sendComment;$('#ecmin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();sendComment()}});
function refreshOpenEditor(){
  if(!edItem||!edItem.shared||$('#ed').hidden)return;const it=S.teamItems.find(x=>x.id===edItem.id);if(!it)return;
  edItem.comments=it.comments;edItem.responses=it.responses;edItem.members=it.members;renderComments();renderResp(edItem);
}
async function respond(v){
  if(!edItem||!edItem.shared)return;edItem.responses={...(edItem.responses||{}),[uid]:v};renderResp(edItem);
  try{await cloud.teamRespond(edItem.id,uid,v);toast(v==='yes'?'Ответ отправлен: придёте':'Ответ отправлен: не придёте')}catch(e){toast('Не удалось отправить ответ')}
}

/* ---------- итоги встречи и задачи из текста ---------- */
$('#esum').onclick=()=>startVoice('summary');
function addSummary(t){if(!edItem)return;const cur=$('#ecm').value.trim();$('#ecm').value=(cur?cur+'\n\n':'')+`Итоги, ${dayLabel(todayK()).toLowerCase()}: `+t;openActions(t)}
$('#eact').onclick=()=>{const t=$('#ecm').value.trim();if(!t){toast('Комментарий пуст — надиктуйте или впишите итоги');return}openActions(t)};
let acmList=[];
function openActions(text){
  acmList=extractActions(text);
  if(!acmList.length){toast('Не нашёл поручений. Пишите «нужно…», «подготовить…», «договорились…»');return}
  $('#acmb').innerHTML=acmList.map((a,i)=>`<div class="si" style="margin-bottom:6px"><input type="checkbox" data-ai="${i}" checked aria-label="Создать"><input data-at="${i}" value="${esc(a.title)}" aria-label="Задача"><input type="date" data-ad="${i}" value="${esc(a.date||key(addDays(new Date(),1)))}" style="max-width:160px" aria-label="Срок"></div>`).join('');
  $('#acm').hidden=false;
}
$('#acmgo').onclick=()=>{
  const src=edItem?readForm():null;let n=0;
  document.querySelectorAll('#acmb [data-ai]').forEach(cb=>{if(!cb.checked)return;const i=cb.dataset.ai,a=acmList[i],t=$(`#acmb [data-at="${i}"]`).value.trim();if(!t)return;
    save(blank({title:t,date:$(`#acmb [data-ad="${i}"]`).value||null,start:a.start||null,priority:a.priority||'normal',goalId:src?.goalId||null,tags:src?.tags||[],comment:src&&src.title?`Из встречи «${src.title}»`:''}),true);n++});
  $('#acm').hidden=true;render();toast(`Создано задач: ${n}`);
};

/* ---------- внешние календари ---------- */
const CALC=['#0ea5e9','#8b5cf6','#14b8a6','#e57f00','#d946ef','#64748b'];
function extRebuild(){
  const by={};let i=0;
  for(const c of (S.set.calendars||[])){if(c.on===false)continue;const color=/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#64748b';
    for(const e of (S.ext[c.id]||[])){const ref=c.id+':'+(i++),st=new Date(e.start),en=new Date(e.end);
      const base={ref,cal:c.name||'Календарь',color,title:e.title,location:e.location,desc:e.desc,start:e.start,end:e.end,allDay:e.allDay,startT:fromMin(st.getHours()*60+st.getMinutes()),endT:fromMin(en.getHours()*60+en.getMinutes())};
      if(e.allDay){let d=new Date(st.getFullYear(),st.getMonth(),st.getDate()),g=0;do{(by[key(d)]??=[]).push(base);d=addDays(d,1)}while(d.getTime()<e.end&&++g<60)}
      else{const k=key(st);(by[k]??=[]).push(key(en)===k?base:{...base,endT:'23:59'})}}}
  S.extByDay=by;S.extRef={};for(const l of Object.values(by))for(const e of l)S.extRef[e.ref]=e;
}
const extOn=k=>(S.extByDay&&S.extByDay[k])||[];
const extOcc=e=>({it:{id:'x',title:e.title,start:e.startT,end:e.endT,priority:'low'},k:'',done:false,ext:e});
const extChip=e=>`<button class="chip ext" data-ext="${esc(e.ref)}" style="--tc:${e.color};--pc:${e.color}">${esc(e.title)}</button>`;
const extRow=e=>`<button class="xrow" data-ext="${esc(e.ref)}" style="--tc:${e.color};width:100%;background:none;border-width:0 0 1px;text-align:left"><i></i><time>${e.allDay?'весь день':esc(e.startT+'–'+e.endT)}</time><span>${esc(e.title)}</span><small>${esc(e.cal)}</small></button>`;
let calLoading=false;
async function loadCalendars(force){
  if(calLoading)return;calLoading=true;
  try{
    const cals=S.set.calendars||[],now=Date.now(),from=now-60*864e5,to=now+120*864e5;
    for(const c of cals){if(c.on===false)continue;const ck='planner.ics.'+c.id,cache=LS.get(ck,null);let text=cache&&cache.text;
      if(force||!cache||now-cache.at>25*60000){try{text=await platform.fetchText(c.url);try{localStorage.setItem(ck,JSON.stringify({at:now,text:text.slice(0,1500000)}))}catch(e){}delete S.extErr[c.id]}catch(e){S.extErr[c.id]=String(e&&e.message||e).slice(0,80)}}
      if(text){try{S.ext[c.id]=expandICS(parseICS(text),from,to)}catch(e){S.extErr[c.id]='не удалось прочитать календарь'}}}
    for(const id of Object.keys(S.ext))if(!cals.some(c=>c.id===id))delete S.ext[id];
    extRebuild();
  }finally{calLoading=false}
  render();if(!$('#cs').hidden)renderCals();
}
function showExt(ref){
  const e=S.extRef&&S.extRef[ref];if(!e)return;const url=httpsUrl(e.location)||httpsUrl(e.desc);
  toast(`${e.title} — ${e.allDay?'весь день':dayLabel(key(new Date(e.start))).toLowerCase()+', '+e.startT+'–'+e.endT}${e.location&&!httpsUrl(e.location)?' · '+e.location:''} (${e.cal})`,{actions:url?[['Открыть ссылку',()=>openUrl(url)]]:[]});
}
function openUrl(u){if(!/^https:\/\//.test(u))return;const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';document.body.append(a);a.click();a.remove()}
function renderCals(){
  $('#s_cals').innerHTML=(S.set.calendars||[]).map(c=>`<div class="calr" style="--tc:${/^#[0-9a-f]{6}$/i.test(c.color||'')?c.color:'#64748b'}"><i></i><b>${esc(c.name)}</b><small>${S.extErr[c.id]?'ошибка: '+esc(S.extErr[c.id]):S.ext[c.id]?S.ext[c.id].length+' событий':'загрузка…'}</small><button type="button" data-calrel="${esc(c.id)}" title="Обновить" aria-label="Обновить">↻</button><button type="button" data-caldel="${esc(c.id)}" aria-label="Удалить календарь">×</button></div>`).join('')||'<p class="hint2">Календари не подключены.</p>';
}
$('#s_caladd').onclick=async()=>{
  const url=$('#s_calurl').value.trim().replace(/^webcal:\/\//i,'https://'),name=$('#s_calname').value.trim()||'Календарь';
  if(!/^https:\/\/\S+$/i.test(url)){toast('Нужна ссылка https:// на календарь в формате ICS');return}
  const ok=await platform.ensureHost(url);if(!ok){toast('Без разрешения браузер не даст загрузить календарь');return}
  const c={id:'c'+newId(),name,url,color:CALC[(S.set.calendars||[]).length%CALC.length],on:true};
  S.set.calendars=[...(S.set.calendars||[]),c];$('#s_calurl').value='';$('#s_calname').value='';saveSet();renderCals();
  await loadCalendars(true);toast(S.extErr[c.id]?'Не удалось загрузить: '+S.extErr[c.id]:`Календарь подключён: ${(S.ext[c.id]||[]).length} событий`);
};

/* ---------- настройки ---------- */
function openSettings(){
  const u=cloud.user(),loc=S.mode!=='cloud'||!u;$('#csprof').hidden=loc;$('#cslocal').hidden=!loc;
  if(!loc){const a=S.acc||{};$('#csava').textContent=((a.name||u.email||'?').trim()[0]||'?').toUpperCase();$('#csname').textContent=a.name||'';$('#csme').textContent=u.email||'';
    $('#csrole').textContent=a.role==='admin'?'Администратор':'Пользователь';$('#cssync').textContent=syncText}
  $('#s_eve').checked=!!S.set.evening.on;$('#s_eveat').value=S.set.evening.at||'19:00';$('#s_wk').checked=!!S.set.weekly.on;$('#s_wkat').value=S.set.weekly.at||'17:00';
  $('#s_extrem').value=S.set.extRemind==null?'':String(S.set.extRemind);
  renderPals();renderCals();renderGroups();renderTg();$('#s_restnote').hidden=true;$('#cs').hidden=false;
}
const setOpt=()=>{S.set.evening={on:$('#s_eve').checked,at:$('#s_eveat').value||'19:00'};S.set.weekly={on:$('#s_wk').checked,at:$('#s_wkat').value||'17:00'};const v=$('#s_extrem').value;S.set.extRemind=v===''?null:+v;lastSched='';saveSet()};
['#s_eve','#s_eveat','#s_wk','#s_wkat','#s_extrem'].forEach(x=>$(x).addEventListener('change',setOpt));
$('#cslogin').onclick=()=>{$('#cs').hidden=true;gate('form')};

/* ---------- Telegram ---------- */
const tzName=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Almaty'}catch(e){return 'Asia/Almaty'}};
function renderTg(){
  const w=$('#s_tgw'),el=$('#s_tg'),bot=String(S.meta&&S.meta.tgBot||'').replace(/^@/,'');
  if(S.mode!=='cloud'){w.hidden=true;return}w.hidden=false;
  if(!/^[A-Za-z0-9_]{3,40}$/.test(bot)){el.innerHTML='<p class="hint2">Бот пока не подключён. Администратор указывает его в админке.</p>';return}
  if(S.tg&&S.tg.chatId){
    el.innerHTML=`<p class="note">Подключено${S.tg.name?' — '+esc(S.tg.name):''}. Пишите боту задачи текстом или надиктуйте голосовым: «Позвонить Антону завтра в 11 #туризм». Команды: /today, /week.</p><div class="srow"><label class="chk"><input type="checkbox" id="s_tgrem"${S.tg.remind!==false?' checked':''}>Напоминания в Telegram</label><button type="button" class="btn sm del" id="s_tgoff">Отключить</button></div>`;
    $('#s_tgrem').onchange=e=>cloud.tgUpdate(uid,{remind:e.target.checked,tz:tzName(),chatId:S.tg.chatId}).catch(()=>toast('Не удалось сохранить'));
    $('#s_tgoff').onclick=()=>cloud.tgUnlink(uid).then(()=>toast('Telegram отключён')).catch(()=>{});return}
  el.innerHTML=`<p class="hint2">Напоминания в Telegram и добавление задач текстом или голосом боту @${esc(bot)}.</p><button type="button" class="btn sm pri" id="s_tglink">Подключить Telegram</button><div id="s_tgcode"></div>`;
  $('#s_tglink').onclick=async()=>{
    const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');
    try{await cloud.tgLink(code,{uid,at:Date.now(),tz:tzName(),name:myName()});const url=`https://t.me/${bot}?start=${code}`;
      $('#s_tgcode').innerHTML=`<p class="note">Откройте <a href="${esc(url)}" target="_blank" rel="noopener">@${esc(bot)}</a> и нажмите «Start» или отправьте боту: /start ${code}. Код действует 15 минут.</p>`;openUrl(url)}
    catch(e){toast(authErrorText(e))}
  };
}

/* ---------- мой день ---------- */
function greet(){const h=new Date().getHours();return h<5?'Доброй ночи':h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер'}
const PACE={late:0,warn:1,ok:2,'':3};
function renderToday(){
  const n=new Date(),tk=key(n),os=forDay(tk).filter(mineToDo),ex=extOn(tk),name=String(S.acc&&S.acc.name||'').split(' ')[0];
  const timed=os.filter(o=>o.it.start).sort(byTime);
  const focus=S.items.filter(it=>it.focusDate===tk).map(it=>({it,k:isRec(it)?tk:(it.date||tk),done:isRec(it)?occDone(it,tk):!!it.done}));
  const fids=new Set(focus.map(o=>o.it.id));
  const rest=os.filter(o=>!o.it.start&&!fids.has(o.it.id));
  const late=listOccs().filter(o=>isLate(o)&&mineToDo(o)&&!fids.has(o.it.id));
  const lim=key(addDays(n,2));
  const cand=focus.filter(o=>!o.done).length>=3?[]:listOccs().filter(o=>!o.done&&mineToDo(o)&&!fids.has(o.it.id)&&!o.it.start&&o.k&&o.k<=lim).sort((a,b)=>(isLate(b)-isLate(a))||PR[b.it.priority].o-PR[a.it.priority].o||a.k.localeCompare(b.k)).slice(0,3-focus.filter(o=>!o.done).length);
  const hs=S.habits.filter(h=>habitOn(h,n));
  const gs=S.goals.filter(g=>g.status!=='done').sort((a,b)=>PACE[goalPace(a).c]-PACE[goalPace(b).c]||(a.deadline||'9').localeCompare(b.deadline||'9')).slice(0,2);
  const tome=S.items.filter(it=>it.shared&&it.assignee===uid&&it.owner!==uid&&!it.done&&!fids.has(it.id)&&it.date!==tk).map(it=>({it,k:it.date,done:false}));
  const meet=[...timed.filter(o=>!o.done).map(o=>({t:toMin(o.it.start),h:row(o,false)})),...ex.map(e=>({t:e.allDay?-1:toMin(e.startT),h:extRow(e)}))].sort((a,b)=>a.t-b.t).map(x=>x.h).join('')+dsplit(timed.filter(o=>o.done),o=>row(o,false),'meet');
  const doneN=os.filter(o=>o.done).length;
  $('#today').innerHTML=`<div class="dhead"><h2>${esc(greet())}${name?', '+esc(name):''}</h2>${os.length?`<span class="pill ${doneN===os.length?'ok':''}">сделано ${doneN} из ${os.length}</span>`:''}<button class="btn sm" data-act="close">Закрыть день</button><button class="btn sm" data-act="week">Итоги недели</button></div>
  <div class="dgrid"><div>
    <div class="dcard"><h3>Главное на сегодня <small>${focus.length?focus.filter(o=>o.done).length+' из '+focus.length:'отметьте звёздочкой до трёх задач'}</small></h3>${dsplit(focus,o=>row(o,true),'focus')}${cand.length?`<div class="sug3"><p class="hint2">Предлагаю в главное:</p>${cand.map(o=>row(o,true)).join('')}</div>`:''}${!focus.length&&!cand.length?'<div class="empty">Срочного нет. Отметьте звёздочкой задачи в списке.</div>':''}</div>
    <div class="dcard"><h3>Встречи <small>${timed.length+ex.length||''}</small></h3>${meet||'<div class="empty">Встреч сегодня нет.</div>'}</div>
    ${rest.length?`<div class="dcard"><h3>Ещё на сегодня <small>${rest.length}</small></h3>${dsplit(rest,o=>row(o,false),'rest')}</div>`:''}
    ${late.length?`<div class="dcard"><h3 style="color:var(--coral)">Просрочено <small>${late.length}</small></h3><div class="bnr">Перенести всё разом<button data-moveall="1">На сегодня</button></div>${late.map(o=>row(o,true)).join('')}</div>`:''}
  </div><div>
    ${tome.length?`<div class="dcard"><h3>Поручено мне <small>${tome.length}</small></h3>${tome.map(o=>row(o,true)).join('')}</div>`:''}
    <div class="dcard"><h3>Привычки <small>${hs.length?hs.filter(h=>(h.log||[]).includes(tk)).length+' из '+hs.length:''}</small></h3>${hs.length?`<div class="hbl">${hs.map(h=>habitChip(h,tk)).join('')}</div>`:'<div class="empty">На сегодня привычек нет.</div>'}<div class="gacts" style="margin-top:8px"><button class="btn sm" data-hnew="1">+ привычка</button></div></div>
    <div class="dcard"><h3>Цели <small>${S.goals.filter(g=>g.status!=='done').length||''}</small></h3>${gs.length?gs.map(goalCard).join(''):'<div class="empty">Целей нет. <button class="lnk" data-gnew="1">Поставить цель</button></div>'}</div>
  </div></div>`;
}

/* ---------- привычки ---------- */
const cleanHabit=h=>({kind:'habit',title:h.title,days:[...(h.days||[])],log:[...new Set(h.log||[])].sort().slice(-400),remindAt:h.remindAt||null,created:h.created||Date.now(),updated:h.updated||Date.now(),deletedAt:h.deletedAt||null});
function saveHabit(h){h.updated=Date.now();if(!h.created)h.created=h.updated;upsert(S.habits,h);if(S.mode==='cloud'){const b=cleanHabit(h);write(h.id,()=>col.doc(h.id).set(b))}else persistLocal();render()}
function toggleHabit(id,k){const h=S.habits.find(x=>x.id===id);if(!h)return;const c=clone(h),st=new Set(c.log||[]);st.has(k)?st.delete(k):st.add(k);c.log=[...st];saveHabit(c)}
const habitChip=(h,k)=>{const on=(h.log||[]).includes(k),st=habitStreak(h);return `<button class="hb${on?' on':''}" data-hb="${esc(h.id)}" data-hk="${k}">${esc(h.title)}${st?`<small>серия ${st}</small>`:''}</button>`};
let hbE=null;
function openHabit(h){
  hbE=clone(h||{id:newId(),title:'',days:[],log:[],remindAt:null});$('#hbh').textContent=h?'Привычка':'Новая привычка';$('#hbtitle').value=hbE.title;$('#hbat').value=hbE.remindAt||'';
  $('#hbdel').hidden=!h;$('#hbdel').classList.remove('arm');$('#hbdel').textContent='Удалить';$('#hberr').textContent='';
  const ds=new Set(hbE.days.length?hbE.days:[0,1,2,3,4,5,6]);document.querySelectorAll('#hbdays button').forEach(b=>b.classList.toggle('on',ds.has(+b.dataset.d)));
  $('#hbm').hidden=false;setTimeout(()=>$('#hbtitle').focus(),30);
}
$('#hbdays').onclick=e=>{const b=e.target.closest('button');if(b)b.classList.toggle('on')};
$('#hbf').addEventListener('submit',e=>{e.preventDefault();const t=$('#hbtitle').value.trim();if(!t){$('#hberr').textContent='Назовите привычку';return}
  const days=[...document.querySelectorAll('#hbdays button.on')].map(b=>+b.dataset.d);if(!days.length){$('#hberr').textContent='Выберите хотя бы один день';return}
  hbE.title=t;hbE.days=days.length===7?[]:days;hbE.remindAt=$('#hbat').value||null;$('#hbm').hidden=true;saveHabit(hbE)});
$('#hbdel').onclick=()=>{const b=$('#hbdel');if(!b.classList.contains('arm')){b.classList.add('arm');b.textContent='Точно удалить?';return}$('#hbm').hidden=true;trashObj('habit',S.habits.find(x=>x.id===hbE.id))};
function habitsBlock(){
  const n=new Date(),days=Array.from({length:14},(_,i)=>addDays(n,i-13));
  return `<h3 style="margin-top:22px">Привычки</h3>${S.habits.length?`<div class="hgrid"><table><thead><tr><th>Привычка</th>${days.map(d=>`<th>${d.getDate()}<br>${wds(d)}</th>`).join('')}<th>Серия</th><th>7 дней</th></tr></thead><tbody>${S.habits.map(h=>{const log=new Set(h.log||[]),wk=days.slice(-7).filter(d=>habitOn(h,d)),wd=wk.filter(d=>log.has(key(d))).length;
    return `<tr><td><button class="lnk" data-hedit="${esc(h.id)}">${esc(h.title)}</button></td>${days.map(d=>{const k=key(d),on=habitOn(h,d);return `<td><button class="hd${log.has(k)?' on':''}${on?'':' off'}" ${on?`data-hb="${esc(h.id)}" data-hk="${k}"`:'disabled'} aria-label="${esc(h.title)}, ${k}"></button></td>`}).join('')}<td class="sk">${habitStreak(h)}</td><td class="sk">${wk.length?Math.round(wd/wk.length*100)+'%':'—'}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="hint2">Регулярные действия с серией дней подряд: звонки клиентам, отчёт в CRM, спорт.</p>'}<div class="gacts"><button class="btn sm" data-hnew="1">+ привычка</button></div>`;
}

/* ---------- закрыть день ---------- */
function closeList(){
  const tk=todayK(),seen=new Set(),out=[];
  const foc=S.items.filter(it=>it.focusDate===tk).map(it=>({it,k:isRec(it)?tk:(it.date||tk),done:isRec(it)?occDone(it,tk):!!it.done}));
  for(const o of [...foc,...forDay(tk),...listOccs().filter(isLate)]){if(o.done||(o.it.type==='meeting'&&o.it.start)||!mineToDo(o))continue;const kk=o.it.id+'|'+o.k;if(seen.has(kk))continue;seen.add(kk);out.push(o)}
  return out;
}
function openClose(){$('#cd').hidden=false;renderClose()}
function renderClose(){
  const L=closeList(),tk=todayK(),hs=S.habits.filter(h=>habitOn(h,new Date())&&!(h.log||[]).includes(tk));
  const b=(a,id,k,l,c='')=>`<button class="btn ${c}" data-cd="${a}" data-id2="${esc(id)}" data-k="${k}">${l}</button>`;
  $('#cdb').innerHTML=(L.length?`<p class="hint2">Отметьте сделанное, остальное перенесите.</p>${L.map(o=>{const it=o.it,rec=isRec(it);return `<div class="cdr"><b>${esc(it.title)}<small>${o.k!==tk?'просрочено с '+esc(dayLabel(o.k).toLowerCase()):'сегодня'}${it.start?' · '+esc(it.start):''}</small></b>${b('done',it.id,o.k,'Готово','ok')}${rec?b('skip',it.id,o.k,'Пропустить'):b('1',it.id,o.k,'Завтра')+b('7',it.id,o.k,'+неделя')}${!it.shared||it.owner===uid?b('del',it.id,o.k,'Удалить','del'):''}</div>`}).join('')}<div class="acts"><button class="btn pri" data-cdall="1">Всё оставшееся — на завтра</button></div>`:'<div class="empty">Все задачи на сегодня закрыты.</div>')
    +(hs.length?`<h3>Привычки сегодня</h3><div class="hbl">${hs.map(h=>habitChip(h,tk)).join('')}</div>`:'');
}
function cdAct(a,id,k){
  const it=findIt(id);if(!it)return;
  if(a==='done'){toggleOcc(it,k);return}
  if(a==='skip'){const c=clone(it);c.exdates=[...new Set([...(c.exdates||[]),k])];save(c);return}
  if(a==='del'){trashObj('item',it);return}
  const c=clone(it);c.date=key(addDays(new Date(),+a));c.focusDate=null;save(c);
}
function cdAll(){const L=closeList(),t=key(addDays(new Date(),1));for(const o of L){const c=clone(o.it);if(isRec(c))c.exdates=[...new Set([...(c.exdates||[]),o.k])];else{c.date=t;c.focusDate=null}save(c,true)}render();toast(`Перенесено на завтра: ${L.length}`)}

/* ---------- итоги недели ---------- */
function openWeek(){$('#wk').hidden=false;renderWeek()}
function renderWeek(){
  const n=new Date(),a=monday(n),b=addDays(a,6),tk=key(n);
  const os=occsIn(key(a),key(b)).filter(mineToDo),done=os.filter(o=>o.done),late=listOccs().filter(isLate).filter(mineToDo),open=os.filter(o=>!o.done&&o.k>=tk);
  const mins=os.filter(o=>o.it.type==='meeting'&&o.it.start).reduce((s,o)=>s+endMin(o.it)-toMin(o.it.start),0);
  const behind=S.goals.filter(g=>g.status!=='done'&&(goalPace(g).c==='warn'||goalPace(g).c==='late'));
  const hs=S.habits.map(h=>{const ds=Array.from({length:7},(_,i)=>addDays(a,i)).filter(d=>key(d)<=tk&&habitOn(h,d));const d=ds.filter(x=>(h.log||[]).includes(key(x))).length;return{h,p:ds.length?Math.round(d/ds.length*100):null}});
  const na=addDays(a,7),nb=addDays(a,13),next=occsIn(key(na),key(nb)).filter(o=>o.it.type==='meeting').length,dl=S.goals.filter(g=>g.status!=='done'&&g.deadline&&g.deadline>=key(na)&&g.deadline<=key(nb));
  $('#wkh').textContent=`Итоги недели, ${a.getDate()} ${MG[a.getMonth()]} – ${b.getDate()} ${MG[b.getMonth()]}`;
  $('#wkb').innerHTML=`<div class="tiles"><div class="tile"><b>${done.length}</b><span>сделано</span></div><div class="tile"><b>${open.length}</b><span>осталось на неделе</span></div><div class="tile late"><b>${late.length}</b><span>просрочено</span></div><div class="tile"><b>${(Math.round(mins/6)/10).toString().replace('.',',')} ч</b><span>на встречах</span></div></div>
  ${done.length?`<h3>Сделано</h3><ul class="wkl">${done.slice(0,15).map(o=>`<li>${esc(o.it.title)}</li>`).join('')}${done.length>15?`<li>и ещё ${done.length-15}</li>`:''}</ul>`:''}
  ${late.length?`<h3>Просрочено</h3><ul class="wkl">${late.slice(0,10).map(o=>`<li>${esc(o.it.title)} — с ${esc(dayLabel(o.k).toLowerCase())}</li>`).join('')}${late.length>10?`<li>и ещё ${late.length-10}</li>`:''}</ul><div class="acts"><button class="btn sm" data-movemon="1">Перенести просроченное на понедельник</button></div>`:''}
  ${behind.length?`<h3>Цели отстают</h3><ul class="wkl">${behind.map(g=>`<li>${esc(g.title)} — ${Math.round(goalProg(g)*100)}%, ${esc(dlText(g))}</li>`).join('')}</ul>`:''}
  ${hs.length?`<h3>Привычки</h3><ul class="wkl">${hs.map(x=>`<li>${esc(x.h.title)} — ${x.p==null?'не по плану':x.p+'%'}, серия ${habitStreak(x.h)}</li>`).join('')}</ul>`:''}
  <h3>Следующая неделя</h3><ul class="wkl"><li>Встреч: ${next}</li>${dl.map(g=>`<li>Срок цели «${esc(g.title)}» — ${esc(dayLabel(g.deadline).toLowerCase())}</li>`).join('')}</ul>
  <div class="acts"><button class="btn sm" data-xlsx="week">Экспорт недели в Excel</button></div>`;
}
function moveLateMonday(){const t=key(addDays(monday(new Date()),7)),L=listOccs().filter(isLate).filter(mineToDo);for(const o of L){const c=clone(o.it);c.date=t;c.focusDate=null;save(c,true)}render();renderWeek();toast(`Перенесено на понедельник: ${L.length}`)}

/* ---------- Excel ---------- */
async function saveX(name,sheets){try{await platform.saveFile(name,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buildXlsx(sheets));toast('Файл готов: '+name)}catch(e){toast('Не удалось сохранить файл')}}
async function exportXlsx(scope){
  const n=new Date();
  if(scope==='team'){
    const rows=[['Сотрудник','Email','Статус','Выполнено за неделю','В работе','Просрочено','Целей','Привычек','Последний вход','Платформа']];
    for(const u of S.adm.users){const s=u.stats||{};rows.push([u.name||'',u.email||'',{active:'активен',pending:'ожидает',blocked:'заблокирован'}[u.status]||u.status||'',+s.done7||0,+s.open||0,+s.late||0,+s.goals||0,+s.habits||0,u.lastSeen?fmtTime(u.lastSeen):'',PLAT[u.platform]||u.platform||''])}
    const gr=[['Цель','Автор','Участников','Срок','Прогресс, %','Темп']];for(const g of (S.adm.goals||[]).filter(g=>!g.deletedAt))gr.push([g.title,g.ownerName||'',(g.members||[]).length,g.deadline||'',Math.round(goalProg(g)*100),goalPace(g).t]);
    await saveX(`Отчёт по команде ${todayK()}.xlsx`,[{name:'Команда',rows},{name:'Командные цели',rows:gr}]);return;
  }
  let a,b;if(scope==='week'){a=key(monday(n));b=key(addDays(monday(n),6))}else[a,b]=ovRange();
  const os=occsIn(a,b);if(scope!=='week'&&S.ov==='all')S.items.filter(x=>!x.date).forEach(it=>os.push({it,k:null,done:!!it.done}));
  const tr=[['Дата','Начало','Конец','Тип','Название','Срочность','Статус','Теги','Цель','Автор','Исполнитель','Участники','Место','Подзадачи','Комментарий']];
  for(const o of os.sort((x,y)=>(x.k||'9').localeCompare(y.k||'9')||byTime(x,y))){const it=o.it,sb=it.subtasks||[],g=it.goalId&&findGoal(it.goalId);
    tr.push([o.k||'',it.start||'',it.end||'',it.type==='meeting'?'Встреча':'Задача',it.title,PR[it.priority]?.n||'',o.done?'выполнено':isLate(o)?'просрочено':'в работе',(it.tags||[]).join(' '),g?g.title:'',it.shared?(it.ownerName||''):'',it.shared&&it.assignee?(it.assigneeName||''):'',(it.people||[]).join(', '),it.place||'',sb.length?`${sb.filter(s=>s.done).length}/${sb.length}`:'',it.comment||''])}
  const gr=[['Цель','Срок','Прогресс, %','Темп','Показатель','Этапы','Командная']];
  for(const g of S.goals)gr.push([g.title,g.deadline||'',Math.round(goalProg(g)*100),goalPace(g).t,g.metric?`${g.metric.current} из ${g.metric.target} ${g.metric.unit||''}`:'',(g.milestones||[]).map(m=>(m.done?'✓ ':'○ ')+m.t).join('; '),g.shared?'да':'нет']);
  const hr=[['Привычка','Дней по плану','Выполнено','%','Серия']];
  for(const h of S.habits){let p=0,d=0;for(let x=fromKey(a);key(x)<=b&&key(x)<=todayK();x=addDays(x,1))if(habitOn(h,x)){p++;if((h.log||[]).includes(key(x)))d++}hr.push([h.title,p,d,p?Math.round(d/p*100):0,habitStreak(h)])}
  await saveX(`Ежедневник ${a} — ${b}.xlsx`,[{name:'Задачи и встречи',rows:tr},{name:'Цели',rows:gr},{name:'Привычки',rows:hr}]);
}

/* ---------- резервная копия ---------- */
function backup(){
  const d={app:'ezhednevnik',version:VERSION,exportedAt:new Date().toISOString(),items:S.mine.map(x=>({...clean(x),id:x.id})),goals:S.myGoals.map(x=>({...cleanGoal(x),id:x.id})),habits:S.habits.map(x=>({...cleanHabit(x),id:x.id})),settings:S.set};
  platform.saveFile(`Ежедневник копия ${todayK()}.json`,'application/json',JSON.stringify(d,null,1)).then(()=>toast('Резервная копия сохранена')).catch(()=>toast('Не удалось сохранить файл'));
}
let restData=null;
$('#s_restore').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const d=JSON.parse(await f.text());if(!d||d.app!=='ezhednevnik')throw 0;restData=d;const n=$('#s_restnote');n.hidden=false;
    n.innerHTML=`Копия от ${esc(String(d.exportedAt||'').slice(0,10))}: записей ${(d.items||[]).length}, целей ${(d.goals||[]).length}, привычек ${(d.habits||[]).length}. Совпадающие записи заменятся версией из копии. <button type="button" class="btn sm pri" data-restgo="1">Восстановить</button>`}
  catch(x){toast('Это не резервная копия ежедневника')}
});
function putPersonal(kind,x){x.updated=Date.now();
  if(kind==='item'){upsert(S.mine,x);if(S.mode==='cloud'){const b=clean(x);write(x.id,()=>col.doc(x.id).set(b))}}
  else if(kind==='goal'){upsert(S.myGoals,x);if(S.mode==='cloud'){const b=cleanGoal(x);write(x.id,()=>col.doc(x.id).set(b))}}
  else{upsert(S.habits,x);if(S.mode==='cloud'){const b=cleanHabit(x);write(x.id,()=>col.doc(x.id).set(b))}}}
function doRestore(){
  const d=restData;if(!d)return;const ok=x=>x&&typeof x.id==='string'&&/^[\w.~:@+-]{1,120}$/.test(x.id);let n=0;
  for(const x of (d.items||[]).filter(ok)){putPersonal('item',{...x,shared:false,deletedAt:null});n++}
  for(const x of (d.goals||[]).filter(ok)){putPersonal('goal',{...x,shared:false,deletedAt:null});n++}
  for(const x of (d.habits||[]).filter(ok)){putPersonal('habit',{...x,deletedAt:null});n++}
  if(d.settings&&typeof d.settings==='object'){setFrom({...S.set,...d.settings});saveSet()}
  persistLocal();rebuild();render();restData=null;$('#s_restnote').hidden=true;toast(`Восстановлено: ${n}`);loadCalendars();
}
$('#s_backup').onclick=backup;$('#s_xlsx').onclick=()=>exportXlsx('ov');

/* ---------- корзина ---------- */
let trArm=null;
function openTrash(){$('#cs').hidden=true;$('#tr').hidden=false;trArm=null;renderTrash()}
function renderTrash(){
  const L=S.trash,K={goal:'Цель',habit:'Привычка'};
  $('#trb').innerHTML=L.length?L.map(t=>`<div class="cdr"><b>${esc(t.title||'(без названия)')}<small>${K[t._kind]||(t.type==='meeting'?'Встреча':'Задача')} · удалено ${esc(ago(t.deletedAt))}${t.shared?' · командная':''}</small></b><button class="btn" data-trr="${esc(t.id)}">Восстановить</button><button class="btn del${trArm===t.id?' arm':''}" data-trd="${esc(t.id)}">${trArm===t.id?'Точно?':'Удалить навсегда'}</button></div>`).join('')+`<div class="acts"><button class="btn del${trArm==='*'?' arm':''}" data-trall="1">${trArm==='*'?'Точно очистить?':'Очистить корзину'}</button></div>`:'<div class="empty">Корзина пуста.</div>';
}

/* ---------- быстрые действия: ярлыки, виджет, окно плагина ---------- */
function runAction(a,p={}){
  if(a==='add'||a==='quick'){
    const text=String(p.text||'').trim(),url=/^https:\/\//.test(p.url||'')?p.url:'',parsed=text&&text.length<200?parseLocal(text):null;
    openEd(blank({...(parsed||{}),title:parsed?parsed.title:text.slice(0,200),place:url||(parsed&&parsed.place)||'',comment:text.length>=200?text.slice(0,4000):''}),true);
    if(p.quick)document.body.classList.add('quick');
  }else if(a==='voice'){if(dict)startVoice('new');else openEd(blank({}),true)}
  else if(a==='today'){S.tab='day';render()}
  else if(a==='close')openClose();else if(a==='week')openWeek();
}
function openTarget(id,k){
  id=String(id||'');
  if(id==='__close'){openClose();return}if(id==='__week'){openWeek();return}
  if(id.startsWith('h:')){S.tab='day';render();return}if(id.startsWith('x:')){S.tab='cal';render();return}
  const it=findIt(id);if(it)openEd(it,false,k||null);
}

/* ---------- админка: отчёт, командные цели, интеграции ---------- */
function renderAdmExtra(){
  const A=S.adm,now=Date.now(),act=A.users.filter(u=>u.status==='active').sort((a,b)=>(b.stats?.done7||0)-(a.stats?.done7||0));
  $('#arep').innerHTML=act.length?`<table><thead><tr><th>Сотрудник</th><th>Выполнено за неделю</th><th>В работе</th><th>Просрочено</th><th>Целей</th><th>Привычек</th><th>Заходил(а)</th></tr></thead><tbody>${act.map(u=>{const s=u.stats||{},idle=now-(u.lastSeen||0)>7*864e5;
    return `<tr class="${idle?'idle':''}"><td>${esc(u.name||u.email)}${idle?' <span class="pill late">неактивен</span>':''}</td><td class="n">${+s.done7||0}</td><td class="n">${+s.open||0}</td><td class="n${(+s.late||0)>0?' bad':''}">${+s.late||0}</td><td class="n">${+s.goals||0}</td><td class="n">${+s.habits||0}</td><td>${esc(ago(u.lastSeen))}</td></tr>`}).join('')}</tbody></table>`:'<div class="empty">Нет активных пользователей.</div>';
  const gs=(A.goals||[]).filter(g=>!g.deletedAt).map(g=>({...g,shared:true}));
  $('#agoals').innerHTML=gs.length?`<div class="ggrid">${gs.map(goalCard).join('')}</div>`:'<div class="empty">Командных целей пока нет.</div>';
  const tb=$('#atgbot');if(tb&&document.activeElement!==tb)tb.value=A.settings.tgBot?'@'+A.settings.tgBot:'';
}

/* ---------- обработчик нажатий для новых функций ---------- */
function featureClick(e){
  const t=e.target;let el;
  if(t.classList&&t.classList.contains('ov')&&['cd','wk','hbm','acm','tr'].includes(t.id)){t.hidden=true;return true}
  if(el=t.closest('[data-palette]')){applyTheme({...curTheme(),pal:el.dataset.palette},true);return true}
  if(el=t.closest('[data-tmode]')){applyTheme({...curTheme(),mode:el.dataset.tmode},true);return true}
  if(el=t.closest('[data-ext]')){showExt(el.dataset.ext);return true}
  if(el=t.closest('[data-star]')){const it=findIt(el.dataset.star);if(it){const c=clone(it),tk=todayK();c.focusDate=c.focusDate===tk?null:tk;save(c)}return true}
  if(el=t.closest('[data-hb]')){toggleHabit(el.dataset.hb,el.dataset.hk);return true}
  if(el=t.closest('[data-hedit]')){openHabit(S.habits.find(h=>h.id===el.dataset.hedit));return true}
  if(t.closest('[data-hnew]')){openHabit(null);return true}
  if(el=t.closest('[data-act]')){el.dataset.act==='close'?openClose():openWeek();return true}
  if(el=t.closest('[data-close]')){$('#'+el.dataset.close).hidden=true;if(el.dataset.close==='cd'&&!closeList().length)toast('День закрыт');return true}
  if(el=t.closest('[data-cd]')){cdAct(el.dataset.cd,el.dataset.id2,el.dataset.k);return true}
  if(t.closest('[data-cdall]')){cdAll();return true}
  if(t.closest('[data-movemon]')){moveLateMonday();return true}
  if(el=t.closest('[data-xlsx]')){exportXlsx(el.dataset.xlsx);return true}
  if(t.closest('[data-trash]')){openTrash();return true}
  if(el=t.closest('[data-trr]')){const x=S.trash.find(y=>y.id===el.dataset.trr);if(x){restoreObj(x);toast('Восстановлено')}renderTrash();return true}
  if(el=t.closest('[data-trd]')){const id=el.dataset.trd;if(trArm!==id){trArm=id;renderTrash();return true}trArm=null;const x=S.trash.find(y=>y.id===id);if(x)purgeObj(x);renderTrash();return true}
  if(t.closest('[data-trall]')){if(trArm!=='*'){trArm='*';renderTrash();return true}trArm=null;for(const x of [...S.trash])if(!x.shared||x.owner===uid)purgeObj(x);renderTrash();return true}
  if(el=t.closest('[data-inv]')){if(edItem&&!el.disabled){const id=el.dataset.inv;edItem._inv.has(id)?edItem._inv.delete(id):edItem._inv.add(id);el.classList.toggle('on')}return true}
  if(el=t.closest('[data-resp]')){respond(el.dataset.resp);return true}
  if(t.closest('[data-calrel]')){loadCalendars(true);return true}
  if(el=t.closest('[data-caldel]')){const id=el.dataset.caldel;S.set.calendars=(S.set.calendars||[]).filter(c=>c.id!==id);delete S.ext[id];try{localStorage.removeItem('planner.ics.'+id)}catch(x){}extRebuild();saveSet();renderCals();return true}
  if(t.closest('[data-atg]')){const v=$('#atgbot').value.trim().replace(/^@/,'');if(v&&!/^[A-Za-z0-9_]{3,40}$/.test(v)){toast('Имя бота: латиница, цифры и _');return true}cloud.setMeta({tgBot:v}).then(()=>toast('Сохранено')).catch(x=>toast(authErrorText(x)));return true}
  if(t.closest('[data-restgo]')){doRestore();return true}
  return false;
}

/* ---------- оформление ---------- */
/* global __PALETTES__ */
const PALS=typeof __PALETTES__!=='undefined'?__PALETTES__:{};
const curTheme=()=>{const t=LS.get('planner.theme',{});return{pal:PALS[t.pal]?t.pal:'indigo',mode:['light','dark'].includes(t.mode)?t.mode:'auto'}};
function applyTheme(t,sync){
  const r=document.documentElement;if(!PALS[t.pal])t.pal='indigo';r.setAttribute('data-pal',t.pal);
  if(t.mode==='light'||t.mode==='dark')r.setAttribute('data-mode',t.mode);else r.removeAttribute('data-mode');
  LS.set('planner.theme',t);if(sync&&S.mode!=='init'){S.set.theme=t;saveSet()}renderPals();setTimeout(publishTheme,50);
}
function syncTheme(){const t=S.set.theme;if(t&&PALS[t.pal]){const c=curTheme();if(c.pal!==t.pal||c.mode!==t.mode)applyTheme(t,false)}}
const isDark=()=>{const m=curTheme().mode;return m==='dark'||(m!=='light'&&!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches))};
function renderPals(){
  const el=$('#s_pals');if(!el)return;const t=curTheme(),d=isDark()?'dark':'light';
  $('#s_mode').innerHTML=[['auto','Как в системе'],['light','Светлая'],['dark','Тёмная']].map(([k,l])=>`<button type="button" data-tmode="${k}" class="${t.mode===k?'on':''}">${l}</button>`).join('');
  el.innerHTML=Object.entries(PALS).map(([id,p])=>{const c=p[d];return `<button type="button" class="palb${t.pal===id?' on':''}" data-palette="${id}" aria-pressed="${t.pal===id}" title="Палитра «${esc(p.name)}»"><span class="pv" style="background:${c.band}"><i style="background:${c.onband};opacity:.9"></i><i style="background:${c.onband};opacity:.5;width:14px"></i>${id==='light'?'':`<b style="background:${c.accent}"></b>`}</span><span class="pb" style="background:${c.bg};color:${c.ink}">${esc(p.name)}<em style="background:${c.urgent}" title="Срочно"></em><em style="background:${c.high}" title="Высокая"></em><em style="background:${c.normal}" title="Обычная"></em><em style="background:${c.ok}" title="Выполнено"></em></span></button>`}).join('');
}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>renderPals())}catch(e){}

/* ---------- плавающий виджет (плагин Chrome) ---------- */
let lastWB=null;
function widgetPublish(n){if(platform.kind!=='extension'||n===lastWB)return;lastWB=n;platform.widgetSet({widgetBadge:n||''})}
function publishTheme(){
  if(platform.kind!=='extension')return;
  const el=document.createElement('i');el.style.display='none';document.body.append(el);
  const g=v=>{el.style.color=`var(${v})`;return getComputedStyle(el).color};
  const t={band:g('--blue'),onband:g('--on-band'),accent:g('--coral'),onaccent:g('--on-accent'),bg:g('--bg'),ink:g('--ink'),line:g('--line')};el.remove();
  platform.widgetSet({widgetTheme:t});
}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>setTimeout(publishTheme,50))}catch(e){}
if(platform.widget){
  document.body.classList.add('widget');$('#wq').hidden=false;
  $('#wq').addEventListener('submit',e=>{e.preventDefault();const v=$('#wqi').value.trim();if(!v)return;
    const r=parseLocal(v),it=blank({...r,date:r.date||todayK()});save(it);$('#wqi').value='';
    toast(`Добавлено: ${it.title}${it.date?' — '+dayLabel(it.date).toLowerCase()+(it.start?' в '+it.start:''):''}`,{actions:[['Открыть',()=>{const x=findIt(it.id);if(x)openEd(x,false)}]]})});
  $('#wqmic').onclick=()=>startVoice('new');
}
$('#wbtn').onclick=async()=>{const open=await platform.toggleWidget();if(open===true)toast('Виджет включён: он появится поверх других вкладок. Скрыть — Alt+Shift+W');else if(open===false)toast('Виджет скрыт')};

// Без облака: вкладка ежедневника и виджет видят изменения друг друга.
addEventListener('storage',e=>{
  if(S.mode!=='local'||!e.key)return;
  if(e.key==='planner.items')S.mine=LS.get('planner.items',[]);else if(e.key==='planner.goals')S.myGoals=LS.get('planner.goals',[]);
  else if(e.key==='planner.habits')S.habits=LS.get('planner.habits',[]);else if(e.key==='planner.trash')S.trashMine=LS.get('planner.trash',[]);
  else if(e.key==='planner.settings')setFrom(LS.get('planner.settings',{}));else if(e.key==='planner.theme'){applyTheme(curTheme(),false);return}else return;
  rebuild();render();
});

/* ---------- запуск ---------- */
async function init(){
  render();setInterval(tick,15000);
  dict=platform.speech();setupVoice();
  sample=null;$('#asst').hidden=true;
  await platform.init({onOpen:(id,k)=>{if(S.mode==='init'){pendingOpen={id,k};return}openTarget(id,k)},onOpenLater:(id,k)=>{pendingOpen={id,k}},onAction:(a,p)=>{S.pendingAction={a,p};if(S.mode!=='init'&&$('#gate').hidden)render()}}).catch(()=>{});
  setInterval(()=>loadCalendars(),30*60000);
  notifUI();$('#wbtn').hidden=platform.kind!=='extension'||platform.widget;publishTheme();
  if(cloud.boot()){gate('msg',['Загрузка…','']);sample=cloud.aiSample();$('#asst').hidden=!sample}
  cloud.onAuth(onUser);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){notifUI();render();touchAcc(true)}});
  tick();
}
init();
}
