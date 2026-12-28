'use strict';
const $=id=>document.getElementById(id);
const key='calendar-lift-v1';
const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateObj=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const shift=(s,n)=>{const d=dateObj(s);d.setDate(d.getDate()+n);return dayKey(d)};
const todayKey=()=>dayKey(new Date());
const dateValid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='1900-01-01'&&s<='2199-12-31'&&dayKey(dateObj(s))===s;
const uid=()=>globalThis.crypto?.randomUUID?.()||('entry-'+Date.now()+'-'+Math.random().toString(36).slice(2));
function canonicalExerciseName(name){
  const trimmed=String(name).trim(), key=trimmed.normalize('NFKC').replace(/\s+/g,'');
  if(['케이블푸시다운','케이블푸쉬다운'].includes(key))return '케이블 푸쉬다운';
  if(['로프푸시다운','로프푸쉬다운','케이블로프푸시다운','케이블로프푸쉬다운','케이블푸시다운(로프)','케이블푸쉬다운(로프)'].includes(key))return '케이블 푸쉬다운(로프)';
  return trimmed;
}
// Each cardio exercise has its own enabled fields; lifting records keep their original sets.
const CARDIO_PROFILES=Object.freeze({
  'treadmill-run':{distance:'km',speed:true,incline:true,calories:true,derived:'speed'},
  'stationary-bike':{distance:'km',calories:true,derived:'speed'},
  'stair-climber':{floors:true,stepSpeed:true,calories:true},
  'elliptical':{distance:'km',calories:true},
  'rowing-machine':{distance:'m',calories:true,derived:'pace'},
  'ski-machine':{distance:'m',calories:true,derived:'pace'},
  'air-bike':{distance:'km',calories:true},
  'jump-rope':{reps:true}
});
const cardioProfile=id=>Object.prototype.hasOwnProperty.call(CARDIO_PROFILES,id)?CARDIO_PROFILES[id]:null;
const selectableExercise=item=>!!item&&(item.mode==='reps'||!!cardioProfile(item.id));
const isCardio=e=>!!e?.cardio;
function boundedInteger(v,min,max,optional=false){
  if(v===undefined||v===null||v===''){if(optional)return null;throw new Error('missing metric');}
  if(typeof v!=='number'||!Number.isInteger(v)||v<min||v>max)throw new Error('invalid metric');
  return v;
}
function cleanCardio(c){
  const profile=cardioProfile(c?.id);
  if(!profile||typeof c!=='object')throw new Error('invalid cardio');
  const out={id:c.id};
  const seconds=boundedInteger(c.seconds,1,86400,true);
  if(seconds!==null)out.seconds=seconds;
  if(profile.distance){const meters=boundedInteger(c.meters,0,1000000,true);if(meters!==null)out.meters=meters;}
  if(profile.calories){const calories=boundedInteger(c.calories,0,99999,true);if(calories!==null)out.calories=calories;}
  if(profile.floors){const floors=boundedInteger(c.floors,0,99999,true);if(floors!==null)out.floors=floors;}
  if(profile.reps){const reps=boundedInteger(c.reps,1,99999,true);if(reps!==null)out.reps=reps;}
  const decimal=(k,min,max)=>{
    const v=c[k];if(v==null||v==='')return;
    if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||Math.abs(v*100-Math.round(v*100))>1e-6)throw new Error('invalid metric');
    out[k]=v;
  };
  if(profile.speed)decimal('speed',0,100);
  if(profile.incline)decimal('incline',-100,100);
  if(profile.stepSpeed){
    decimal('stepSpeed',0,999);
    if(out.stepSpeed!=null){if(!['level','stepsPerMinute'].includes(c.stepUnit))throw new Error('invalid speed unit');out.stepUnit=c.stepUnit;}
  }
  // Reject unknown or unrelated metrics rather than silently dropping imported data.
  if(Object.keys(c).some(k=>!Object.prototype.hasOwnProperty.call(out,k)&&c[k]!=null))throw new Error('invalid cardio field');
  return out;
}
function cloneExercise(e){return isCardio(e)?{name:e.name,cardio:{...e.cardio}}:{name:e.name,sets:e.sets.map(s=>({...s}))};}
function toDraftExercise(e){
  if(!isCardio(e))return {name:e.name,groups:groupSets(e.sets)};
  const c=e.cardio,p=cardioProfile(c.id);
  return {name:e.name,cardio:{id:c.id,min:c.seconds!=null?Math.floor(c.seconds/60):'',sec:c.seconds!=null?c.seconds%60:'',distance:c.meters!=null?(p.distance==='km'?c.meters/1000:c.meters):'',calories:c.calories??'',floors:c.floors??'',reps:c.reps??'',speed:c.speed??'',incline:c.incline??'',stepSpeed:c.stepSpeed??'',stepUnit:c.stepUnit??'level'}};
}
function draftCardioMetrics(c,strict=true){
  const p=cardioProfile(c.id),out={id:c.id};
  const v=k=>c[k]===''||c[k]==null?null:parseLogNumber(c[k]);
  const m=v('min'),s=v('sec');
  if(m!==null||s!==null){
    if((m!==null&&(!Number.isInteger(m)||m<0||m>1440))||(s!==null&&(!Number.isInteger(s)||s<0||s>59)))throw new Error('invalid time');
    const total=(m||0)*60+(s||0);if(total>0)out.seconds=total;
  }
  const distance=v('distance');
  if(p.distance&&distance!==null){const meters=p.distance==='km'?distance*1000:distance;if(!Number.isFinite(meters)||Math.abs(meters-Math.round(meters))>1e-6)throw new Error('invalid distance precision');out.meters=Math.round(meters);}
  for(const k of ['calories','floors','reps'])if(p[k]&&v(k)!==null)out[k]=v(k);
  for(const k of ['speed','incline','stepSpeed'])if(p[k]&&v(k)!==null)out[k]=v(k);
  if(out.stepSpeed!=null)out.stepUnit=c.stepUnit;
  return strict?cleanCardio(out):out;
}
function serializeDraftExercise(e){
  if(isCardio(e)){
    const item=ExerciseCatalog.items.find(x=>x.id===e.cardio.id);
    if(!item||ExerciseSearch.normalize(e.name)!==ExerciseSearch.normalize(item.name))throw new Error('select cardio exercise');
    return {name:item.name,cardio:draftCardioMetrics(e.cardio)};
  }
  return {name:e.name,sets:expandGroups(e.groups)};
}
function backupPayload(list,custom){
  const mixed=list.some(x=>x.exercises.some(isCardio)||x.reference?.exercises.some(isCardio));
  // Old readers reject new metric fields or previously-required metrics being absent.
  const requiresV3=e=>isCardio(e)&&((e.cardio.id!=='jump-rope'&&e.cardio.seconds==null)||
    (['treadmill-run','rowing-machine','ski-machine'].includes(e.cardio.id)&&!(e.cardio.meters>0))||
    (e.cardio.id==='jump-rope'&&e.cardio.seconds==null&&e.cardio.reps==null)||
    ['speed','incline','stepSpeed'].some(k=>e.cardio[k]!=null));
  const v3=list.some(x=>x.exercises.some(requiresV3)||x.reference?.exercises.some(requiresV3));
  return {version:v3?3:mixed?2:1,entries:list,customExercises:custom};
}
function durationText(seconds){
  const s=Math.round(seconds),m=Math.floor(s/60);return m+'분 '+String(s%60).padStart(2,'0')+'초';
}
function parseLogNumber(v){
  const text=String(v).trim().replace(',','.');
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))throw new Error('invalid number');
  const n=Number(text);if(!Number.isFinite(n))throw new Error('invalid number');return n;
}
function cardioDistance(c){
  if(c.meters!=null)return c.meters;
  if(c.id==='treadmill-run'&&c.seconds>0&&c.speed!=null)return Math.round(c.speed*c.seconds/3.6);
  return null;
}
function cardioSpeed(c){
  if(c.speed!=null)return c.speed;
  if(c.seconds>0&&c.meters!=null)return c.meters*3.6/c.seconds;
  return null;
}
function cardioDerived(c){
  const p=cardioProfile(c.id);
  if(!p?.derived||!(c.seconds>0)||!(c.meters>0)||!Number.isFinite(c.seconds)||!Number.isFinite(c.meters))return '';
  if(p.derived==='speed')return c.speed!=null?'':'평균 속도 '+num.format(c.meters*3.6/c.seconds)+'km/h';
  const sec=Math.round(c.seconds*500/c.meters);return '평균 페이스 '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'/500m';
}
function cardioSummary(c){
  const p=cardioProfile(c.id),pieces=[];
  if(c.seconds!=null)pieces.push(durationText(c.seconds));
  const meters=cardioDistance(c);
  if(meters!=null)pieces.push(num.format(p.distance==='km'?meters/1000:meters)+(p.distance==='km'?'km':'m')+(c.meters==null?' (계산)':''));
  if(c.speed!=null)pieces.push(num.format(c.speed)+'km/h');
  if(c.incline!=null)pieces.push('경사 '+num.format(c.incline)+'%');
  if(c.stepSpeed!=null)pieces.push((c.stepUnit==='level'?'레벨 ':'')+num.format(c.stepSpeed)+(c.stepUnit==='stepsPerMinute'?'계단/분':''));

  if(c.calories!=null)pieces.push(num.format(c.calories)+'kcal');
  if(c.floors!=null)pieces.push(num.format(c.floors)+'층');
  if(c.reps!=null)pieces.push(num.format(c.reps)+'회');
  const derived=cardioDerived(c);if(derived)pieces.push(derived);
  return pieces.join(' · ')||'수치 기록 없음';
}
function exerciseRecordText(e){
  return isCardio(e)?cardioSummary(e.cardio):groupSets(e.sets).map(g=>num.format(g.kg)+'kg · '+g.reps+'회 · '+g.count+'세트').join(' / ');
}
function workoutSummary(x){
  const lifting=x.exercises.filter(e=>!isCardio(e)),cardio=x.exercises.filter(isCardio);
  const sets=lifting.reduce((n,e)=>n+e.sets.length,0);
  return x.exercises.length+'종목'+(lifting.length?' · '+sets+'세트':'')+(cardio.length?' · 유산소 '+cardio.length+'종목':'');
}
function draftHasInput(e){
  return isCardio(e)?Object.keys(e.cardio).some(k=>k!=='id'&&k!=='stepUnit'&&e.cardio[k]!==''&&e.cardio[k]!=null):
    e.groups.some(g=>g.kg!==''||g.reps!==''||Number(g.count)>1);
}
function selectExerciseForRow(item,i){
  const e=draft?.exercises[i];if(!e||!selectableExercise(item))return false;
  const profile=cardioProfile(item.id),same=profile&&isCardio(e)&&e.cardio.id===item.id;
  const changingType=!!profile!==isCardio(e)||(profile&&isCardio(e)&&!same);
  if(changingType&&draftHasInput(e)&&!confirm('현재 종목의 입력값을 지우고 ‘'+item.name+'’ 기록 방식으로 바꿀까요?'))return false;
  if(profile){draft.exercises[i]=same?{...e,name:item.name}:{name:item.name,cardio:{id:item.id,min:'',sec:'',distance:'',calories:'',floors:'',reps:'',speed:'',incline:'',stepSpeed:'',stepUnit:'level'}};}
  else if(isCardio(e)){draft.exercises[i]={name:item.name,groups:[{kg:'',reps:'',count:1}]};}
  else e.name=item.name;
  return true;
}
function focusExerciseValue(i){
  const ex=draft.exercises[i],field=isCardio(ex)?'cardio-min':'kg';
  $('exerciseList').querySelector('[data-field="'+field+'"][data-i="'+i+'"]')?.focus({preventScroll:true});
}

function clean(x){
  if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id||x.id.length>100||x.id.startsWith('sample-')||
  !dateValid(x.date)||!['done','plan'].includes(x.status)||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||
  !Array.isArray(x.exercises)||!x.exercises.length||x.exercises.length>30||typeof x.note!=='string'||x.note.length>400)throw new Error('invalid entry');
  const result={id:x.id,date:x.date,name:x.name.trim(),status:x.status,note:x.note,exercises:x.exercises.map(e=>{
    if(!e||typeof e.name!=='string'||!e.name.trim()||e.name.length>60)throw new Error('invalid exercise');
    if(e.cardio!=null){if(e.sets!=null)throw new Error('mixed exercise fields');const c=cleanCardio(e.cardio),item=ExerciseCatalog.items.find(x=>x.id===c.id);if(!item)throw new Error('invalid cardio id');return {name:item.name,cardio:c};}
    if(!Array.isArray(e.sets)||!e.sets.length||e.sets.length>30)throw new Error('invalid exercise');
    return {name:canonicalExerciseName(e.name),sets:e.sets.map(s=>{
      if(!s||typeof s.kg!=='number'||!Number.isFinite(s.kg)||s.kg<0||s.kg>9999||!Number.isInteger(s.reps)||s.reps<1||s.reps>999)throw new Error('invalid set');
      return {kg:s.kg,reps:s.reps};
    })};
  })};
  if(x.reference!=null){
    const ref=x.reference;
    if(typeof ref!=='object'||typeof ref.id!=='string'||!ref.id||ref.id.length>100||typeof ref.sample!=='boolean')throw new Error('invalid reference');
    const checked=clean({id:'reference-check',date:ref.date,name:ref.name,status:'done',note:'',exercises:ref.exercises});
    result.reference={id:ref.id,date:checked.date,name:checked.name,sample:ref.sample,exercises:checked.exercises};
  }
  return result;
}
function referenceSnapshot(x){
  return x?{id:x.id,date:x.date,name:x.name,sample:!!x.sample,exercises:x.exercises.map(cloneExercise)}:null;
}
function parseBackup(raw){
  const p=JSON.parse(raw);
  if(!p||![1,2,3].includes(p.version)||!Array.isArray(p.entries)||p.entries.length>10000)throw new Error('invalid backup');
  const normalized=p.entries.map(clean);
  if(new Set(normalized.map(x=>x.id)).size!==normalized.length)throw new Error('duplicate entry');
  return normalized;
}
function startPlanDraft(source,now){
  return {id:uid(),date:now,status:'done',name:source.name,note:'',exercises:source.exercises.map(cloneExercise)};
}
const sample=(i,offset,name,exercises)=>({id:'sample-'+i,date:shift(todayKey(),offset),status:'done',sample:true,name,note:'',exercises:exercises.map(([name,kg,reps,n])=>({name,sets:Array.from({length:n},()=>({kg,reps}))}))});
const samples=[
  sample(1,-1,'가슴·삼두',[['벤치프레스',40,10,3],['케이블 푸쉬다운',15,12,3]]),
  sample(2,-4,'하체 A',[['스쿼트',50,8,3],['레그 프레스',80,10,3]]),
  sample(3,-6,'등·이두',[['랫 풀다운',30,10,3],['덤벨 컬',8,12,3]]),
  {id:'sample-4',date:shift(todayKey(),-2),status:'done',sample:true,name:'유산소',note:'',exercises:[{name:'러닝머신',cardio:{id:'treadmill-run',seconds:1800,meters:3000,calories:180}},{name:'스텝밀',cardio:{id:'stair-climber',seconds:900,floors:40,calories:90}}]},
  sample(5,-8,'가슴·삼두',[['벤치프레스',37.5,10,3],['케이블 푸쉬다운',15,12,3]]),
  sample(6,-12,'가슴·삼두',[['벤치프레스',35,10,3],['케이블 푸쉬다운',12.5,12,3]]),
  sample(7,-16,'가슴·삼두',[['벤치프레스',32.5,12,3],['케이블 푸쉬다운',12.5,10,3]]),
  {id:'sample-8',date:shift(todayKey(),-8),status:'done',sample:true,name:'유산소',note:'',exercises:[{name:'러닝머신',cardio:{id:'treadmill-run',seconds:1500,meters:2500,calories:150}}]},
  {id:'sample-9',date:shift(todayKey(),-12),status:'done',sample:true,name:'유산소',note:'',exercises:[{name:'러닝머신',cardio:{id:'treadmill-run',seconds:1200,meters:1800,calories:120}}]}
];
const fmt=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'});
const num=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let entries=[], selected=todayKey(), month=selected.slice(0,7), mode, draft, sourceHint, comparisonSource=null;
let storageReadable=true,customExercises=[],mergeIds=[],noticeTimer,editorBaseline='';
function notice(s,bad=false){const el=$('notice');el.textContent=s;el.hidden=!s;el.classList.toggle('bad',bad);if(typeof clearTimeout==='function')clearTimeout(noticeTimer);if(s&&!bad&&typeof setTimeout==='function')noticeTimer=setTimeout(()=>{el.hidden=true;el.textContent=''},3000)}
try{const saved=localStorage.getItem(key);if(saved){entries=parseBackup(saved);customExercises=ExerciseSearch.cleanCustoms(JSON.parse(saved).customExercises??[])}}catch{storageReadable=false;notice('저장된 기록 또는 운동 사전을 읽지 못했어요. 백업 파일이 있다면 복원할 수 있어요.',true)}
function save(list,custom=customExercises){
  localStorage.setItem(key,JSON.stringify(backupPayload(list,custom)));
  entries=list;customExercises=custom;
}
const allEntries=()=>entries;
const getById=id=>entries.find(x=>x.id===id);
// Private test build only. For public release set TEST_SEED_ENABLED=false before first launch.
const TEST_SEED_ENABLED=true;
const seedMigrationKey='calendar-lift-seeded-v13-1';
function migrationEntries(records,fixtures){
  const next=records.slice(),occupied=new Set(records.map(x=>x.date)),ids=new Set(records.map(x=>x.id)),byDate=new Map();
  for(const fixture of fixtures){
    const id='seed-workout-v131-'+fixture.id.replace(/^sample-/,'');
    if(occupied.has(fixture.date)||ids.has(id))continue; // never add a second diary to an already occupied date
    const entry=clean({...fixture,id,note:'',name:fixture.name.replace(/ 예시$/,'')});
    const prior=byDate.get(entry.date);
    byDate.set(entry.date,prior?clean({...prior,name:prior.name+' · '+entry.name,exercises:[...prior.exercises,...entry.exercises]}):entry);
    ids.add(id);
  }
  return next.concat([...byDate.values()]);
}
function migrateTestSeed(){
  if(!TEST_SEED_ENABLED||!storageReadable)return;
  try{
    if(localStorage.getItem(seedMigrationKey)==='yes')return;
    const next=migrationEntries(entries,samples);
    if(next.length>10000)throw new Error('entry limit');
    if(next.length!==entries.length)save(next);
    localStorage.setItem(seedMigrationKey,'yes');
  }catch{notice('기존 기록을 유지했어요. 초기 기록을 저장하지 못했습니다. 백업 관리에서 저장 상태를 확인해 주세요.',true);}
}
const pastDone=()=>entries.filter(x=>x.status==='done'&&x.date<=todayKey()).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date));
function setDate(s,moveMonth=true){if(s!==selected&&storageReadable)notice('');selected=s;if(moveMonth)month=s.slice(0,7);render()}
// One calendar date corresponds to one diary. Old duplicates are never silently deleted.
const diariesOn=date=>entries.filter(x=>x.date===date);
function mergeCandidate(items){
  if(items.length<2||new Set(items.map(x=>x.status)).size!==1)return null;
  const refs=[...new Map(items.filter(x=>x.reference).map(x=>[JSON.stringify(x.reference),x.reference])).values()];
  if(refs.length>1)return null; // a single diary cannot preserve two different original snapshots
  try{return clean({...items[0],name:[...new Set(items.map(x=>x.name))].join(' · '),
    note:items.filter(x=>x.note.trim()).map(x=>x.name+': '+x.note).join('\n'),
    exercises:items.flatMap(x=>x.exercises.map(cloneExercise)),reference:refs[0]??null});}catch{return null;}
}
function openDateWorkout(date,{startToday=false}={}){
  if(!dateValid(date))return;
  setDate(date);
  const items=diariesOn(date);
  if(items.length>1){
    if($('editor').open)$('editor').close();
    openLegacyList(date);return;
  }
  if(items.length===1){
    const item=items[0];
    openEditor(startToday&&date===todayKey()&&item.status==='plan'?'start':'edit',item,date);
  }else openEditor(date>todayKey()?'plan':'new',null,date);
}
// Only old backups with duplicate dates need a separate, explicit selection dialog.
function openLegacyList(date){
  const items=diariesOn(date);
  $('legacyTitle').textContent=fmt.format(dateObj(date))+' · 중복 일지';
  $('legacyList').innerHTML='<p class="editor-hint">이전 버전의 중복 기록은 그대로 보존했어요. 각 일지를 수정하거나 안전하게 합칠 수 있어요.</p>'+(mergeCandidate(items)?'<button class="primary legacy-merge" type="button" data-do="merge">한 일지로 합치기</button>':'<p class="editor-hint">자동 통합이 어려워 기존 기록을 보존했어요. 백업 후 각 일지를 확인하세요.</p>')+items.map(card).join('');
  if(!$('legacyDialog').open)$('legacyDialog').showModal();
}
function openLegacyMerge(date){
  const items=diariesOn(date),candidate=mergeCandidate(items);
  if(!candidate){notice('서로 다른 상태·복제 원본 또는 입력 한도 때문에 자동 통합할 수 없어요. 백업 후 기존 내용을 확인해 주세요.',true);return;}
  if(!confirm('기존 '+items.length+'개 일지의 종목과 메모를 한 일지로 모을까요? 운동 저장을 누르기 전에는 기존 기록이 유지돼요.'))return;
  if($('legacyDialog').open)$('legacyDialog').close();
  openEditor('edit',candidate,date);mergeIds=items.map(x=>x.id);renderEditor();renderEditorActions();
  $('workDate').readOnly=true;$('editorTitle').textContent='운동 일지 통합';
  $('copiedHint').textContent='기존 일지를 한 건으로 합쳐요. 종목과 메모를 확인한 뒤 저장하세요.';$('copiedHint').hidden=false;
}
// Calendar state is derived from the records, not stored as an independent badge.
function calendarStates(records){
  const states=new Map();
  for(const entry of records){
    if(!states.has(entry.date))states.set(entry.date,{done:false,plan:false});
    const state=states.get(entry.date);
    if(entry.status==='done')state.done=true;
    else if(entry.status==='plan')state.plan=true;
  }
  return states;
}
function calendarMonthStats(records,monthKey){
  const group=records.filter(entry=>entry.date.startsWith(monthKey+'-'));
  return {completed:new Set(group.filter(entry=>entry.status==='done').map(entry=>entry.date)).size,planned:group.filter(entry=>entry.status==='plan').length};
}
function render(){
  const now=todayKey(), monthStart=dateObj(month+'-01');
  const m=new Date(monthStart.getFullYear(),monthStart.getMonth()+1,0,12);
  const offset=(monthStart.getDay()+6)%7;
  const rows=Math.ceil((offset+m.getDate())/7)*7;
  $('monthLabel').textContent=monthStart.getFullYear()+'년 '+(monthStart.getMonth()+1)+'월';
  const visibleEntries=allEntries();
  const {completed,planned}=calendarMonthStats(visibleEntries,month);
  $('monthFilled').textContent=completed+'칸';
  $('monthSummary').textContent='운동한 날 '+completed+'일 · 예정 '+planned+'건';
  const states=calendarStates(visibleEntries);
  const hits=bodyFilter?calendarBodyDates(visibleEntries,bodyFilter):null;
  $('bodyFilterOpen').textContent=bodyFilter?'부위: '+bodyFilter+' · '+monthMatchCount(hits.done,month)+'일':'전체 운동 ▾';
  $('bodyFilterOpen').setAttribute('aria-pressed',String(!!bodyFilter));
  $('bodyFilterClear').hidden=!bodyFilter;
  $('bodyFilterLegend').hidden=!bodyFilter;
  const dates=Array.from({length:rows},(_,i)=>{
    const s=shift(month+'-01',i-offset), here=s.startsWith(month+'-'), on=s===selected;
    const state=states.get(s)||{};
    const marks=['done','plan'].filter(k=>state[k]);
    const labels={done:'완료',plan:'예정'};
    const info=marks.map(k=>labels[k]).join(', ');
    const mainStatus=marks[0];
    const secondary=marks.slice(1);
    const match=hits&&(state.done?hits.done.has(s):hits.plan.has(s));
    const filterClass=hits&&marks.length?(match?' body-match':state.done?' body-muted':''):'';
    const cls='date'+(here?'':' out')+(s===now?' is-today':'')+(on?' selected':'')+marks.map(k=>' has-'+k).join('')+filterClass;
    return '<button class="'+cls+'" data-date="'+s+'" aria-pressed="'+on+'" aria-label="'+fmt.format(dateObj(s))+(info?', '+info:'')+(match?', '+bodyFilter+' 일치':'')+'"'+(s===now?' aria-current="date"':'')+(!dateValid(s)?' disabled':'')+'><span class="date-number">'+Number(s.slice(-2))+'</span><span class="date-status" aria-hidden="true">'+(mainStatus?'<span class="date-status-text">'+(mainStatus==='done'?'✓ ':'')+labels[mainStatus]+'</span>':'')+(secondary.length?'<span class="date-extra">'+secondary.map(k=>'<i class="mark '+k+'"></i>').join('')+'</span>':'')+'</span></button>';
  });
  $('dates').innerHTML=dates.join('');
  $('prev').disabled=month==='1900-01';$('next').disabled=month==='2199-12';

}
function btn(action,id,label,klass='quiet'){
  return '<button class="'+klass+'" data-do="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
}
// Consecutive identical sets share one row. Saved data stays in the original individual-set format.
function groupSets(sets){
  const groups=[];
  for(const set of sets){
    const last=groups.at(-1);
    if(last&&last.kg===set.kg&&last.reps===set.reps)last.count++;
    else groups.push({kg:set.kg,reps:set.reps,count:1});
  }
  return groups;
}
function expandGroups(groups){
  const counts=groups.map(g=>parseLogNumber(g.count));
  if(groups.some(g=>g.kg!==''&&Math.abs(parseLogNumber(g.kg)*100-Math.round(parseLogNumber(g.kg)*100))>1e-6))throw new Error('invalid weight precision');
  if(counts.some(n=>!Number.isInteger(n)||n<1||n>30)||counts.reduce((a,b)=>a+b,0)>30)throw new Error('set count');
  return groups.flatMap((g,i)=>Array.from({length:counts[i]},()=>({kg:g.kg===''?NaN:parseLogNumber(g.kg),reps:g.reps===''?NaN:parseLogNumber(g.reps)})));
}
function card(x){
  const type=x.status==='plan'?(x.date<todayKey()?'놓친 예정':'예정'):'완료';
  const cl=x.status==='plan'?'plan-chip':'';

  const details='<li class="detail-head"><span>종목</span><span>'+(x.exercises.some(isCardio)?'운동 기록':'중량 · 횟수 · 세트')+'</span></li>'+x.exercises.map(e=>{
    const comparison=comparisonMarkup(e,x.date,x.id,x.reference);
    const exerciseLabel=x.status==='done'?'<button type="button" class="progress-exercise-link" data-do="progress" data-id="'+esc(x.id)+'" data-progress-key="'+esc(progressExerciseKey(e))+'" aria-label="'+esc(e.name)+' 성장 기록">'+esc(e.name)+'</button>':'<strong>'+esc(e.name)+'</strong>';
    return '<li class="detail-row">'+exerciseLabel+'<div class="sets-display"><span class="current-caption">'+(x.status==='plan'?'예정 기록':'이번 기록')+'</span>'+(isCardio(e)?'<span class="current-set cardio-summary">'+esc(cardioSummary(e.cardio))+'</span>':groupSets(e.sets).map(s=>'<span class="current-set">'+num.format(s.kg)+'kg · '+s.reps+'회 · '+s.count+'세트</span>').join(''))+(comparison?'<div class="card-comparison">'+comparison+'</div>':'')+'</div></li>';
  }).join('');
  const actions=x.status==='plan'?btn('start',x.id,'오늘 운동 시작','primary'):'';
  return '<article class="work"><div class="work-top"><h3>'+esc(x.name)+'</h3><span class="chip '+cl+'">'+type+'</span></div><p class="meta">'+workoutSummary(x)+'</p><ul class="detail-list">'+details+'</ul>'+(x.note?'<p class="work-note">'+esc(x.note)+'</p>':'')+'<div class="work-actions">'+actions + btn('edit',x.id,'수정')+btn('delete',x.id,'삭제','quiet danger')+'</div></article>';
}
function jumpMonth(delta){
  const d=dateObj(month+'-01');d.setMonth(d.getMonth()+delta);
  const s=dayKey(d);if(dateValid(s))setDate(s);
}
const blankEx=()=>({name:'',sets:[{kg:'',reps:''}]});
function openEditor(action,item,date=selected){
  mergeIds=[];mode=action;sourceHint='';comparisonSource=(action==='edit'||action==='start')&&item?.reference?referenceSnapshot(item.reference):null;
  if(action==='start'){
    draft=startPlanDraft(item,todayKey());
    draft.id=item.id;draft.note=item.note;
    sourceHint=fmt.format(dateObj(item.date))+' '+item.name+'의 운동 기록을 가져왔어요. 바뀐 숫자만 고치면 돼요.';
  }else if(action==='edit'){
    draft={...item,exercises:item.exercises.map(cloneExercise)};
  }else{
    draft={id:uid(),date,status:action==='plan'?'plan':'done',name:'',note:'',exercises:[blankEx()]};
  }
  if(action==='edit'&&comparisonSource)sourceHint=fmt.format(dateObj(comparisonSource.date))+' '+comparisonSource.name+'에서 복제한 기록입니다.';
  $('editorKicker').textContent=draft.status==='plan'?'운동 계획':'운동 일지';
  $('editorTitle').textContent=action==='edit'?'운동 수정':draft.status==='plan'?'일정 잡기':action==='start'?'오늘 운동 기록':'새 운동 기록';
  $('saveWorkout').textContent=draft.status==='plan'?'일정 저장':'운동 저장';
  $('copiedHint').textContent=sourceHint;$('copiedHint').hidden=!sourceHint;
  $('routineSearchHint').hidden=!['new','plan'].includes(action);hideRoutineSuggestions();
  closeTitleParts();$('workName').value=draft.name;$('workDate').value=draft.date;$('workDate').readOnly=false;$('workDate').min='1900-01-01';$('workDate').max=draft.status==='done'?todayKey():'2199-12-31';
  $('workNote').value=draft.note;$('formError').hidden=true;
  draft.exercises=draft.exercises.map(toDraftExercise);
  renderEditor();renderEditorActions();editorBaseline=editorState();if(!$('editor').open)$('editor').showModal();fitExerciseNames();
}
// Saved record actions live in the existing date editor, not in a second home panel.
function editorState(){
  return JSON.stringify({name:$('workName').value,date:$('workDate').value,note:$('workNote').value,status:draft.status,exercises:draft.exercises});
}
function canSwitchEditor(){
  return !$('editor').open||!draft||editorState()===editorBaseline||confirm('저장하지 않은 변경 내용이 있어요. 현재 변경 내용을 저장하지 않고 이동할까요?');
}
function renderEditorActions(){
  const saved=mode==='edit'?getById(draft.id):null,date=$('workDate').value||draft.date;
  const actions=[];
  if(!mergeIds.length){
    if(date===todayKey()&&((saved?.status==='plan'&&saved.date===todayKey())||(!saved&&['new','plan'].includes(mode)))){
      actions.push('<button type="button" class="quiet" data-editor-action="toggle-plan">'+(draft.status==='plan'?'운동 시작':'일정으로 기록')+'</button>');
    }
    if(saved?.status==='plan'&&saved.date!==todayKey())
      actions.push('<button type="button" class="quiet" data-editor-action="start-plan">오늘 운동 시작</button>');
    if(saved)actions.push('<button type="button" class="quiet danger" data-editor-action="delete">운동 삭제</button>');
  }
  $('editorActions').innerHTML=actions.join('');$('editorActions').hidden=!actions.length;
}
function switchPlanStatus(){
  draft.status=draft.status==='plan'?'done':'plan';
  $('editorKicker').textContent=draft.status==='plan'?'운동 계획':'운동 일지';
  $('editorTitle').textContent=draft.status==='plan'?'일정 잡기':'운동 기록';
  $('saveWorkout').textContent=draft.status==='plan'?'일정 저장':'운동 저장';
  $('workDate').max=draft.status==='done'?todayKey():'2199-12-31';
  renderEditorActions();
}
function deleteDiary(item,fromEditor=false){
  if(!item||!confirm('‘'+item.name+'’ 기록을 삭제할까요?'))return;
  try{
    save(entries.filter(z=>z.id!==item.id));if(fromEditor)$('editor').close();
    if($('legacyDialog').open){if(diariesOn(item.date).length>1)openLegacyList(item.date);else $('legacyDialog').close();}
    setDate(item.date);notice('기록을 삭제했어요.');
  }catch{
    if(fromEditor){$('formError').textContent='기록을 삭제하지 못했어요.';$('formError').hidden=false;}
    else notice('기록을 삭제하지 못했어요.',true);
  }
}
$('editorActions').onclick=e=>{
  const t=e.target.closest('[data-editor-action]');if(!t||mergeIds.length)return;
  const saved=mode==='edit'?getById(draft.id):null,action=t.dataset.editorAction;
  if(action==='toggle-plan')switchPlanStatus();
  else if(action==='delete')deleteDiary(saved,true);
  else if(action==='start-plan'&&saved?.status==='plan'&&canSwitchEditor())startPlannedWorkoutToday(saved);
};
const normalizeName=s=>canonicalExerciseName(s).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const diaryExerciseKey=e=>isCardio(e)?'cardio:'+e.cardio.id:'weight:'+normalizeName(e.name);
function startPlannedWorkoutToday(source){
  if(source?.status!=='plan')return;
  const date=todayKey(),items=diariesOn(date);
  if(!items.length){setDate(date);openEditor('start',source,date);return;}
  if(items.length!==1){openDateWorkout(date);return;}
  const existing=items[0];
  if(existing.id===source.id){openDateWorkout(date,{startToday:true});return;}
  // If today already has a diary, do not create another or replace its rows.
  // A plan on a different date stays on that date; only its missing exercises can be copied.
  const keys=new Set(existing.exercises.map(diaryExerciseKey)),extra=[];
  for(const e of source.exercises){const k=diaryExerciseKey(e);if(!keys.has(k)){keys.add(k);extra.push(e);}}
  if(!extra.length){openDateWorkout(date,{startToday:true});$('copiedHint').textContent='오늘 일지에 같은 종목이 이미 있어요. 기존 기록을 수정하세요.';$('copiedHint').hidden=false;return;}
  if(existing.exercises.length+extra.length>30){openDateWorkout(date,{startToday:true});$('formError').textContent='한 일지는 최대 30종목까지 기록할 수 있어요.';$('formError').hidden=false;return;}
  if(!confirm('오늘 일지를 유지한 채 아직 없는 종목 '+extra.length+'개를 추가할까요? 기존 종목의 무게와 횟수는 바뀌지 않아요.'))return;
  openDateWorkout(date,{startToday:true});
  draft.exercises.push(...extra.map(toDraftExercise));
  if(!comparisonSource)comparisonSource=referenceSnapshot(source);
  $('copiedHint').textContent='기존 일지에 지난 운동의 새 종목을 추가했어요. 기존 기록은 유지돼요.';$('copiedHint').hidden=false;
  renderEditor();
}
// Compare every matching block in each reference diary, not just the first exercise.
function referenceRows(ex,date,id,source){
  const name=normalizeName(ex.name);if(!name)return [];
  const matches=x=>x.exercises.filter(e=>isCardio(ex)?isCardio(e)&&e.cardio.id===ex.cardio.id:!isCardio(e)&&normalizeName(e.name)===name);
  const selected=source?matches(source):[];
  const actual=pastDone().find(x=>x.id!==id&&x.date<date&&matches(x).length);
  const rows=[];
  if(selected.length)rows.push({x:source,exercises:selected,label:'복제 원본'});
  if(actual)rows.push({x:actual,exercises:matches(actual),label:'직전 기록'});
  return rows;
}
function referenceMetricKey(exercises){
  // Compare exact saved metrics, not rounded strings or totals.
  return JSON.stringify(isCardio(exercises[0])?exercises.map(e=>cleanCardio(e.cardio)):exercises.flatMap(e=>e.sets.map(s=>[s.kg,s.reps])));
}
function referenceRecordText(exercises){
  return isCardio(exercises[0])?exercises.map(exerciseRecordText).join(' / '):exerciseRecordText({sets:exercises.flatMap(e=>e.sets)});
}
function comparisonMarkup(ex,date,id,source){
  const rows=referenceRows(ex,date,id,source);
  const day=row=>row.x.date.slice(5).replace('-','/');
  if(rows.length===2&&referenceMetricKey(rows[0].exercises)===referenceMetricKey(rows[1].exercises)){
    const label=rows[0].x.date===rows[1].x.date?'복제·직전 '+day(rows[0]):'복제 '+day(rows[0])+' · 직전 '+day(rows[1]);
    return '<span class="compare-line compare-combined"><span class="compare-date">'+label+'</span><span class="compare-values">'+esc(referenceRecordText(rows[0].exercises))+'</span></span>';
  }
  return rows.map(prev=>'<span class="compare-line"><span class="compare-date">'+prev.label+' '+day(prev)+'</span> <span>'+esc(referenceRecordText(prev.exercises))+'</span></span>').join('');
}
function previousMarkup(ex){
  return comparisonMarkup(ex,$('workDate').value||draft.date,draft.id,comparisonSource);
}
function refreshComparison(){
  for(const row of $('exerciseList').querySelectorAll('[data-compare]')){
    const content=previousMarkup(draft.exercises[Number(row.dataset.compare)]);
    row.innerHTML=content;row.hidden=!content;
  }
}
$('workDate').addEventListener('change',()=>{if(draft){refreshComparison();renderEditorActions()}});
function totalGroups(ex){return ex.groups.reduce((n,g)=>n+(Number(g.count)||0),0)}
// Text inputs with numeric inputmode support selecting all digits, unlike type=number.
function numericAttrs(mode,allowNegative=false){
  const pattern=mode==='numeric'?'[0-9]+':(allowNegative?'-?':'')+'[0-9]+([.,][0-9]+)?';
  return 'type="text" inputmode="'+mode+'" pattern="'+pattern+'" autocomplete="off"';
}
function renderCardioFields(e,i){
  const c=e.cardio,p=cardioProfile(c.id);
  const input=(field,label,mode,negative=false)=>'<input class="log-number" '+numericAttrs(mode,negative)+' data-field="cardio-'+field+'" data-i="'+i+'" aria-label="종목 '+(i+1)+' '+label+'" value="'+esc(c[field]??'')+'">';
  const field=(key,label,mode,negative=false)=>'<label class="cardio-field">'+label+input(key,label,mode,negative)+'</label>';
  let rows='<div class="cardio-fields"><div class="cardio-time"><span>운동 시간</span><div class="cardio-time-inputs"><label>'+input('min','분','numeric')+'<span>분</span></label><label>'+input('sec','초','numeric')+'<span>초</span></label></div></div>';
  if(p.speed)rows+=field('speed','속도(km/h)','decimal');
  if(p.distance)rows+=field('distance','거리('+p.distance+')',p.distance==='km'?'decimal':'numeric');
  if(p.incline)rows+=field('incline','경사(%)','decimal',true);
  if(p.stepSpeed)rows+='<label class="cardio-field">속도 단위<select class="cardio-speed-unit" data-field="cardio-stepUnit" data-i="'+i+'" aria-label="종목 '+(i+1)+' 속도 단위"><option value="level"'+(c.stepUnit==='level'?' selected':'')+'>레벨</option><option value="stepsPerMinute"'+(c.stepUnit==='stepsPerMinute'?' selected':'')+'>계단/분</option></select></label>'+field('stepSpeed','속도','decimal');
  if(p.floors)rows+=field('floors','층수','numeric');
  if(p.calories)rows+=field('calories','칼로리(kcal)','numeric');
  if(p.reps)rows+=field('reps','횟수','numeric');
  if(p.derived)rows+='<p class="cardio-derived" data-cardio-derived="'+i+'" hidden></p>';
  return rows+'</div>';
}
function refreshCardioDerived(i){
  const c=draft.exercises[i].cardio,p=cardioProfile(c.id),root=$('exerciseList');
  const distance=root.querySelector('[data-i="'+i+'"][data-field="cardio-distance"]');
  const speed=root.querySelector('[data-i="'+i+'"][data-field="cardio-speed"]');
  const el=root.querySelector('[data-cardio-derived="'+i+'"]');
  let derived='',computedDistance='',computedSpeed='';
  try{
    const vals=draftCardioMetrics(c);
    if(p.speed){
      if(vals.meters==null&&cardioDistance(vals)!=null)computedDistance=num.format(cardioDistance(vals)/1000)+' (계산)';
      if(vals.speed==null&&cardioSpeed(vals)!=null)computedSpeed=num.format(cardioSpeed(vals))+' (계산)';
    }else derived=cardioDerived(vals);
  }catch{}
  for(const [field,value] of [[distance,computedDistance],[speed,computedSpeed]])if(field){field.placeholder=value;field.classList.toggle('computed-metric',!!value);}
  if(el){el.textContent=derived;el.hidden=!derived;}
}
// Textarea wrapping is visual only. Keep every original character for saving and search.
function fitExerciseName(field){
  if(!field?.style||!field.offsetWidth)return;
  field.style.height='0px';
  field.style.height=Math.max(48,field.scrollHeight+field.offsetHeight-field.clientHeight)+'px';
}
function fitExerciseNames(){
  for(const field of $('exerciseList').querySelectorAll('.log-name'))fitExerciseName(field);
}
if(typeof window!=='undefined')window.addEventListener?.('resize',()=>{if($('editor').open)fitExerciseNames()});
function renderEditor(){
  const labels='<div class="log-cols log-labels"><span>중량(kg)</span><span>횟수</span><span>세트</span><span></span></div>';
  $('exerciseList').innerHTML=draft.exercises.map((e,i)=>{
    const previous=previousMarkup(e);
    const saved=mode==='edit'&&!mergeIds.length&&getById(draft.id)?.status==='done';
    const growth=saved&&getById(draft.id).exercises.some(x=>progressExerciseKey(x)===progressExerciseKey(e))?'<button class="log-action progress-exercise-link" type="button" data-editor-progress="'+esc(progressExerciseKey(e))+'" aria-label="'+esc(e.name)+' 성장 기록">성장 기록</button>':'';
    const header='<div class="log-exercise-head"><textarea class="log-name" data-field="name" data-i="'+i+'" maxlength="60" rows="2" wrap="soft" required aria-label="종목 '+(i+1)+' 이름" placeholder="종목명 검색" aria-controls="inline-suggestions-'+i+'">'+esc(e.name)+'</textarea>'+(isCardio(e)?'<span class="cardio-badge">유산소</span>':'')+growth+'<button class="log-delete exercise-remove danger" type="button" data-edit="removeEx" data-i="'+i+'" aria-label="종목 '+(i+1)+' 삭제"'+(draft.exercises.length===1?' disabled':'')+'>×</button></div>';
    const comparison='<div class="log-previous" data-compare="'+i+'"'+(previous?'':' hidden')+'>'+previous+'</div>';
    const inline='<div class="inline-suggestions" id="inline-suggestions-'+i+'" data-inline-list="'+i+'" role="region" aria-label="종목 '+(i+1)+' 추천 목록" hidden></div>';
    if(isCardio(e))return '<div class="log-exercise">'+header+inline+'<div class="log-body">'+renderCardioFields(e,i)+comparison+'</div></div>';
    const total=totalGroups(e);
    const rows=e.groups.map((g,j)=>{
      const input=(field,label,mode,max,step,min)=>'<input class="log-number" aria-label="종목 '+(i+1)+' 묶음 '+(j+1)+' '+label+'" data-field="'+field+'" data-i="'+i+'" data-j="'+j+'" '+numericAttrs(mode)+' required value="'+esc(g[field])+'">';
      return '<div class="log-cols log-row">'+input('kg','중량','decimal',9999,'0.01',0)+input('reps','횟수','numeric',999,1,1)+input('count','세트','numeric',30,1,1)+'<button class="log-delete danger" data-edit="removeGroup" data-i="'+i+'" data-j="'+j+'" type="button" aria-label="종목 '+(i+1)+' 묶음 '+(j+1)+' 삭제"'+(e.groups.length===1?' disabled':'')+'>×</button></div>';
    }).join('');
    const controls='<div class="log-controls"><button class="log-action" type="button" data-edit="addSet" data-i="'+i+'"'+(total>=30?' disabled':'')+'>+ 다른 세트</button><button class="log-action" type="button" data-edit="split" data-i="'+i+'"'+(!e.groups.some(g=>Number(g.count)>1)?' disabled':'')+'>세트 나누기</button></div>';
    return '<div class="log-exercise">'+header+inline+'<div class="log-body">'+labels+rows+controls+comparison+'</div></div>';
  }).join('');
  fitExerciseNames();
  draft.exercises.forEach((e,i)=>{if(isCardio(e))refreshCardioDerived(i);});
  updateExerciseAddButtons();
}
$('exerciseList').addEventListener('input',e=>{
  const t=e.target,{field,i,j}=t.dataset;if(!field)return;
  if(t===autoSelectField)autoSelectField=null;
  if(field==='name'){fitExerciseName(t);draft.exercises[i].name=t.value;updateExerciseAddButtons();refreshComparison();renderInlineSuggestions(Number(i));}
  else if(field.startsWith('cardio-')){
    const ex=draft.exercises[i],k=field.slice(7);
    if(!isCardio(ex)||!Object.prototype.hasOwnProperty.call(ex.cardio,k)||k==='id')return;
    ex.cardio[k]=t.value;
    refreshCardioDerived(Number(i));
  }
  else {
    const ex=draft.exercises[i];
    if(isCardio(ex))return;
    ex.groups[j][field]=t.value;
    const el=t.closest('.log-exercise');
    if(el){
      const total=totalGroups(ex);
      const add=el.querySelector('[data-edit="addSet"]');if(add)add.disabled=total>=30;
      el.querySelector('[data-edit="split"]').disabled=!ex.groups.some(g=>Number(g.count)>1);
    }
  }
});
$('exerciseList').addEventListener('click',e=>{
  if(e.target===autoSelectField){autoSelectField=null;e.target.select();}
  const growth=e.target.closest('[data-editor-progress]');if(growth){openProgress(growth.dataset.editorProgress,null,getById(draft.id)?.date);return;}
  const zoom=e.target.closest('[data-inline-zoom]');
  if(zoom){openExerciseZoom(zoom.dataset.inlineZoom,Number(zoom.dataset.i));return;}
  const inlinePick=e.target.closest('[data-inline-pick]');
  if(inlinePick){chooseInlineItem(inlinePick.dataset.inlinePick,Number(inlinePick.dataset.i));return;}
  const inlineMore=e.target.closest('[data-inline-more]');
  if(inlineMore){const i=Number(inlineMore.dataset.inlineMore);openCatalog(i,draft.exercises[i]?.name||'');return;}
  const inlineRegister=e.target.closest('[data-inline-register]');
  if(inlineRegister){const i=Number(inlineRegister.dataset.inlineRegister);openCatalog(i,draft.exercises[i]?.name||'');openCustomForm();return;}
  const t=e.target.closest('[data-edit]');if(!t)return;
  const {edit,i,j}=t.dataset, ex=draft.exercises[i];
  if(!ex||!['removeEx','removeGroup','addSet','split'].includes(edit))return;
  if(edit==='removeEx'&&draft.exercises.length>1)draft.exercises.splice(Number(i),1);
  if(isCardio(ex)&&edit!=='removeEx')return;
  if(edit==='removeGroup'&&ex.groups.length>1)ex.groups.splice(Number(j),1);
  if(edit==='addSet'&&totalGroups(ex)<30)ex.groups.push({kg:'',reps:'',count:1});
  if(edit==='split'){
    const counts=ex.groups.map(g=>Number(g.count));
    if(counts.some(n=>!Number.isInteger(n)||n<1||n>30)||counts.reduce((a,b)=>a+b,0)>30){
      $('formError').textContent='종목별 세트 수를 1~30 사이로 맞춰 주세요.';$('formError').hidden=false;return;
    }
    ex.groups=ex.groups.flatMap((g,k)=>Array.from({length:counts[k]},()=>({kg:g.kg,reps:g.reps,count:1})));
  }
  $('formError').hidden=true;
  renderEditor();
  const selector=edit==='addSet'?'[data-field="kg"][data-i="'+i+'"][data-j="'+(ex.groups.length-1)+'"]':edit==='split'?'[data-field="kg"][data-i="'+i+'"][data-j="0"]':'[data-field="name"][data-i="'+Math.min(Number(i),draft.exercises.length-1)+'"]';
  $('exerciseList').querySelector(selector)?.focus({preventScroll:true});
});
function updateExerciseAddButtons(){
  const full=draft.exercises.length>=30&&!draft.exercises.some(e=>!e.name.trim());
  $('addExercise').disabled=full;$('catalogAdd').disabled=full;
}
$('addExercise').onclick=()=>{
  if(!draft)return;
  let i=draft.exercises.findIndex(e=>!e.name.trim());
  if(i<0){if(draft.exercises.length>=30)return;i=draft.exercises.length;draft.exercises.push({name:'',groups:[{kg:'',reps:'',count:1}]});renderEditor();}
  $('exerciseList').querySelector('[data-field="name"][data-i="'+i+'"]')?.focus();
};
// Search and register exact movements, without changing the saved workout schema.
let catalogTarget=null, catalogGroup='가슴',catalogBaseGroup='가슴',catalogQuery='',catalogRegistering=false;
const catalogItems=()=>[...ExerciseCatalog.items,...customExercises];
const catalogFilters=()=>['전체',...ExerciseCatalog.groups,'내 운동'];
function showCatalogForm(show){
  catalogRegistering=show;
  for(const id of ['catalogSearchRow','catalogGroups','catalogCount','catalogGrid','catalogDisclaimer'])$(id).hidden=show;
  $('customExerciseForm').hidden=!show;
  $('catalogTitle').textContent=show?'내 운동 등록':'운동 종목 선택';
  $('customError').hidden=true;
}
function catalogImageStyle(im){
  return 'background-image:url(./assets/exercises/'+im.file+');background-size:'+im.cols*100+'% '+im.rows*100+'%;background-position:'+(im.cols>1?im.col/(im.cols-1)*100:0)+'% '+(im.rows>1?im.row/(im.rows-1)*100:0)+'%';
}
function inlineExerciseThumb(item,i){
  if(item.image)return '<button class="inline-zoom" type="button" data-inline-zoom="'+esc(item.id)+'" data-i="'+i+'" aria-label="'+esc(item.name)+' 그림 확대"><span class="inline-thumb" aria-hidden="true" style="'+catalogImageStyle(item.image)+'"></span><span class="inline-zoom-label" aria-hidden="true">⤢ 확대</span></button>';
  return '<span class="inline-thumb inline-thumb-placeholder" aria-hidden="true">'+(item.custom?'내 운동':'이미지 없음')+'</span>';
}
function chooseInlineItem(id,i){
  const item=catalogItems().find(x=>x.id===id);
  if(!selectExerciseForRow(item,i))return;
  renderEditor();focusExerciseValue(i);
}
let zoomTarget=null;
function openExerciseZoom(id,i){
  const item=catalogItems().find(x=>x.id===id);
  if(!item?.image||!draft?.exercises[i])return;
  zoomTarget={id,i};
  $('exerciseZoomTitle').textContent=item.name;
  $('exerciseZoomArt').setAttribute('style',catalogImageStyle(item.image));
  $('exerciseZoomArt').setAttribute('aria-label',item.name+' 동작 이미지');
  $('exerciseZoomNote').textContent=item.imageNote||'동작 구별용 이미지이며 자세 지침은 아닙니다.';
  $('exerciseZoomDialog').showModal();
}
$('exerciseZoomChoose').onclick=()=>{
  if(!zoomTarget)return;
  const {id,i}=zoomTarget;
  $('exerciseZoomDialog').close();
  chooseInlineItem(id,i);
};
$('exerciseZoomDialog').addEventListener('close',()=>{zoomTarget=null;});
function hideInlineSuggestions(except=-1){
  for(const node of $('exerciseList').querySelectorAll('[data-inline-list]')){
    if(Number(node.dataset.inlineList)!==except){node.hidden=true;node.innerHTML='';}
  }
}
function renderInlineSuggestions(i){
  if(!draft?.exercises[i])return;
  hideInlineSuggestions(i);
  const list=$('inline-suggestions-'+i),q=draft.exercises[i].name.trim();
  if(!q||!ExerciseSearch.normalize(q)){list.hidden=true;list.innerHTML='';return;}
  const found=ExerciseSearch.search(catalogItems(),q).filter(r=>selectableExercise(r.item));
  const shown=found.slice(0,6);
  const title=shown.length?(shown[0].match==='fuzzy'?'비슷한 운동 종목':'운동 종목 추천'):'일치하는 종목이 없어요.';
  const rows=shown.map(r=>{
    const item=r.item;
    const tag=r.match==='fuzzy'?'<span class="inline-match-badge">유사 검색</span>':'';
    const variant=item.imageNote?'<span class="inline-match-badge inline-variant" title="'+esc(item.imageNote)+'">참고 이미지</span>':'';
    return '<div class="inline-result">'+inlineExerciseThumb(item,i)+'<button class="inline-result-info" type="button" data-inline-pick="'+esc(item.id)+'" data-i="'+i+'"><strong>'+esc(item.name)+'</strong>'+tag+variant+'<span class="inline-select-label">선택</span></button></div>';
  }).join('');
  const more=found.length>6?'<button class="quiet inline-more" type="button" data-inline-more="'+i+'">전체 결과 보기 ('+found.length+'종목)</button>':'';
  const register=ExerciseSearch.hasExact(catalogItems(),q)?'':'<button class="quiet inline-register" type="button" data-inline-register="'+i+'">+ 이 이름으로 직접 등록</button>';
  list.innerHTML='<p class="inline-title">'+title+'</p>'+rows+(register||more?'<div class="inline-actions">'+more+register+'</div>':'');
  list.hidden=false;
}
$('exerciseList').addEventListener('compositionend',e=>{
  const t=e.target;if(t.dataset.field==='name'&&draft?.exercises[Number(t.dataset.i)]){draft.exercises[Number(t.dataset.i)].name=t.value;fitExerciseName(t);updateExerciseAddButtons();refreshComparison();renderInlineSuggestions(Number(t.dataset.i));}
});
let autoSelectField=null;
$('exerciseList').addEventListener('focusout',e=>{if(e.target===autoSelectField)autoSelectField=null;});
$('exerciseList').addEventListener('focusin',e=>{
  const t=e.target;if(t.classList?.contains?.('log-number')&&t.value){autoSelectField=t;t.select();}
  if(t.dataset.field==='name')renderInlineSuggestions(Number(t.dataset.i));
  else if(!t.closest('[data-inline-list]'))hideInlineSuggestions();
});
$('exerciseList').addEventListener('keydown',e=>{
  if(e.target===autoSelectField)autoSelectField=null;
  if(e.isComposing||e.keyCode===229)return;
  const t=e.target;if(t.dataset.field!=='name')return;
  const list=$('inline-suggestions-'+t.dataset.i);
  if(list.hidden)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideInlineSuggestions();}
  else if(e.key==='ArrowDown'&&!e.shiftKey&&!e.altKey){const b=list.querySelector('[data-inline-pick]')||list.querySelector('button');if(b){e.preventDefault();b.focus();}}
});
$('workoutForm').addEventListener('focusin',e=>{if(!e.target.closest('#exerciseList'))hideInlineSuggestions();if(e.target.id!=='workName'&&e.target.id!=='titlePartToggle'&&!e.target.closest('#titlePartPanel')&&!e.target.closest('#routineSuggestions'))hideRoutineSuggestions();});
function openCatalog(target=null,initialQuery=''){
  if(!draft)return;
  catalogTarget=Number.isInteger(target)?target:null;
  if(catalogTarget!==null&&!draft.exercises[catalogTarget])return;
  if(catalogTarget===null&&draft.exercises.length>=30&&!draft.exercises.some(e=>!e.name.trim()))return;
  const match=catalogTarget!==null?catalogItems().find(e=>normalizeName(e.name)===normalizeName(draft.exercises[catalogTarget].name)):null;
  if(match)catalogBaseGroup=match.custom?'내 운동':match.group;
  catalogQuery=String(initialQuery||'').slice(0,60);catalogGroup=catalogQuery.trim()?'전체':catalogBaseGroup;$('catalogSearch').value=catalogQuery;hideInlineSuggestions();
  showCatalogForm(false);
  $('catalogHint').textContent=catalogTarget===null?'이름을 검색하거나 그림 카드를 눌러 종목을 추가하세요.':'같은 기록 방식은 기존 입력값을 유지하고, 유형이 달라지면 확인 후 변경돼요.';
  renderCatalog();$('catalogDialog').showModal();
}
function renderCatalog(){
  $('catalogGroups').innerHTML=catalogFilters().map(g=>'<button type="button" aria-pressed="'+(g===catalogGroup)+'" class="catalog-filter" data-catalog-group="'+esc(g)+'">'+esc(g)+(g==='내 운동'?' '+customExercises.length:'')+'</button>').join('');
  const pool=catalogItems().filter(e=>catalogGroup==='전체'||(catalogGroup==='내 운동'?e.custom:e.group===catalogGroup));
  const selected=ExerciseSearch.search(pool,catalogQuery);
  const pending=selected.filter(r=>!selectableExercise(r.item)).length;
  const similar=selected.length>0&&selected.every(r=>r.match==='fuzzy');
  $('catalogCount').textContent=(catalogQuery.trim()?(similar?'비슷한 종목 추천':'검색 결과'):catalogGroup)+' · '+selected.length+'종목'+(pending?' (시간·거리 기록 준비 중 '+pending+'종목)':'');
  $('catalogGrid').innerHTML=selected.length?selected.map(r=>{
    const e=r.item,im=e.image;
    const art=im?'<span class="catalog-art catalog-photo" aria-hidden="true" style="'+catalogImageStyle(im)+'"></span>':'<span class="catalog-art catalog-placeholder">'+(e.custom?'내 운동 · 직접 등록':'그림 확인 중')+'</span>';
    const pending=!selectableExercise(e);
    const detail=e.imageNote?'<span class="catalog-variant">'+esc(e.imageNote)+'</span>':'';
    const mode=pending?'<span class="catalog-mode">'+(e.mode==='distance'?'거리·시간 기록 준비 중':'시간 기록 준비 중')+'</span>':cardioProfile(e.id)?'<span class="catalog-mode">유산소 기록</span>':'';
    const alias=''; // Search aliases are indexed but not emphasized in results.
    const equipment=catalogQuery.trim()?'':'<span class="catalog-equip">'+esc(e.equipment)+'</span>';
    const similarTag=r.match==='fuzzy'?'<span class="catalog-similar">유사 검색</span>':'';
    const type=e.custom?'<span class="catalog-mode">내 운동 · '+esc(e.group)+'</span>':'';
    const button='<button class="catalog-item'+(pending?' catalog-pending':'')+'" type="button" data-catalog-id="'+esc(e.id)+'"'+(pending?' disabled':'')+'>'+art+'<strong>'+esc(e.name)+'</strong>'+equipment+alias+similarTag+detail+mode+type+'</button>';
    return e.custom?'<div class="catalog-custom-card">'+button+'<button class="quiet catalog-custom-delete" type="button" data-custom-delete="'+esc(e.id)+'">사전에서 삭제</button></div>':button;
  }).join(''):'<div class="catalog-no-results"><strong>검색 결과가 없어요.</strong><p>다른 이름이나 전체 부위로 검색하거나 직접 등록해 보세요.</p><button class="primary" type="button" id="catalogEmptyRegister">+ 직접 등록</button></div>';
  $('catalogGrid').scrollTop=0;
}
function chooseCatalogItem(item){
  if(!selectableExercise(item)||!draft)return;
  let i=catalogTarget;
  if(i===null){i=draft.exercises.findIndex(x=>!x.name.trim());if(i<0){if(draft.exercises.length>=30)return;i=draft.exercises.length;draft.exercises.push({name:'',groups:[{kg:'',reps:'',count:1}]});}}
  if(!draft.exercises[i])return;
  if(!selectExerciseForRow(item,i))return;
  catalogTarget=null;$('catalogDialog').close();showCatalogForm(false);renderEditor();focusExerciseValue(i);
}
function openCustomForm(){
  if(customExercises.length>=500){$('catalogCount').textContent='내 운동은 최대 500개까지 등록할 수 있어요.';return;}
  const group=ExerciseCatalog.groups.includes(catalogGroup)?catalogGroup:(matchExistingGroup()||'가슴');
  $('customGroup').innerHTML=ExerciseCatalog.groups.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('');
  $('customName').value=catalogQuery.trim().slice(0,60);$('customGroup').value=group;
  $('customEquipment').value='';$('customAliases').value='';
  showCatalogForm(true);$('customName').focus();
}
function matchExistingGroup(){return ExerciseCatalog.groups.includes(catalogBaseGroup)?catalogBaseGroup:null}
$('catalogAdd').onclick=()=>openCatalog();
function updateCatalogSearch(){
  // Korean IME input events already expose the composed text before focus leaves.
  const was=!!catalogQuery.trim();catalogQuery=$('catalogSearch').value;
  if(!was&&catalogQuery.trim())catalogGroup='전체';
  if(was&&!catalogQuery.trim()&&catalogGroup==='전체')catalogGroup=catalogBaseGroup;
  renderCatalog();
}
$('catalogSearch').addEventListener('input',updateCatalogSearch);
$('catalogSearch').addEventListener('compositionend',updateCatalogSearch);
$('catalogGroups').onclick=e=>{
  const t=e.target.closest('[data-catalog-group]');if(!t||!catalogFilters().includes(t.dataset.catalogGroup))return;
  catalogGroup=t.dataset.catalogGroup;if(catalogGroup!=='전체')catalogBaseGroup=catalogGroup;renderCatalog();
  Array.from($('catalogGroups').querySelectorAll('button')).find(b=>b.dataset.catalogGroup===catalogGroup)?.focus({preventScroll:true});
};
$('catalogRegister').onclick=openCustomForm;
$('customCancel').onclick=()=>{showCatalogForm(false);renderCatalog();$('catalogRegister').focus()};
$('customExerciseForm').onsubmit=e=>{
  e.preventDefault();const err=$('customError');err.hidden=true;
  const name=$('customName').value.trim(),group=$('customGroup').value,equipment=$('customEquipment').value.trim()||'직접 등록';
  const aliases=$('customAliases').value.split(/[,，;；]/).map(x=>x.trim()).filter(Boolean);
  if(!ExerciseSearch.normalize(name)){err.textContent='종목 이름을 입력해 주세요.';err.hidden=false;return;}
  if(ExerciseSearch.hasExact(catalogItems(),name)){err.textContent='이미 같은 이름 또는 별칭의 운동이 있어요. 검색 결과에서 선택해 주세요.';err.hidden=false;return;}
  if(aliases.length>10||aliases.some(a=>a.length>60)){err.textContent='별칭은 10개 이하, 각각 60자 이하로 입력해 주세요.';err.hidden=false;return;}
  try{
    const next=ExerciseSearch.cleanCustoms([...customExercises,{id:'custom-'+uid(),name,group,equipment,aliases}]);
    save(entries,next);
    const item=next.at(-1);catalogBaseGroup='내 운동';catalogGroup='내 운동';chooseCatalogItem(item);
  }catch{err.textContent='등록을 완료하지 못했어요. 입력값이나 브라우저 저장 설정을 확인해 주세요.';err.hidden=false;}
};
$('catalogGrid').onclick=e=>{
  const del=e.target.closest('[data-custom-delete]');
  if(del){const item=customExercises.find(x=>x.id===del.dataset.customDelete);if(item&&confirm('‘'+item.name+'’을 내 운동 사전에서 삭제할까요? 이전 운동 기록은 그대로 유지됩니다.')){try{save(entries,customExercises.filter(x=>x.id!==item.id));renderCatalog();}catch{$('catalogCount').textContent='사전에서 삭제하지 못했어요.';}}return;}
  if(e.target.closest('#catalogEmptyRegister')){openCustomForm();return;}
  const t=e.target.closest('[data-catalog-id]');if(!t||!draft)return;
  chooseCatalogItem(catalogItems().find(x=>x.id===t.dataset.catalogId));
};
$('workoutForm').onsubmit=e=>{
  e.preventDefault();
  const err=$('formError');
  if(!$('titlePartPanel').hidden){$('titlePartError').textContent='부위 선택 완료를 누르거나 목록을 닫아 주세요.';$('titlePartError').hidden=false;return;}
  try{
    const w=clean({...draft,reference:referenceSnapshot(comparisonSource),name:$('workName').value,date:$('workDate').value,note:$('workNote').value,exercises:draft.exercises.map(serializeDraftExercise)});
    if(w.status==='done'&&w.date>todayKey())throw new Error('future completed');
    const previous=getById(w.id),removeIds=new Set([w.id,...mergeIds]);
    if(mergeIds.length&&(!previous||w.date!==previous.date||mergeIds.some(id=>getById(id)?.date!==w.date))){
      err.textContent='통합할 날짜 또는 일지가 변경됐어요. 다시 열어 주세요.';err.hidden=false;return;
    }
    // Do not admit any new date collision. Only editing an unchanged legacy duplicate is allowed.
    if(entries.some(x=>x.date===w.date&&!removeIds.has(x.id))&&(mergeIds.length||previous?.date!==w.date)){
      err.textContent='이 날짜에는 이미 운동 일지가 있어요. 날짜를 바꾸거나 달력에서 기존 일지를 수정하세요.';err.hidden=false;return;
    }
    const firstFilled=w.status==='done'&&!allEntries().some(x=>x.status==='done'&&x.date===w.date);
    try{save([...entries.filter(x=>!removeIds.has(x.id)),w])}catch{err.textContent='이 브라우저에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.';err.hidden=false;return}
    mergeIds=[];$('editor').close();setDate(w.date);notice(w.status==='plan'?'운동 일정을 저장했어요.':firstFilled?'한 칸을 채웠어요! 운동 기록을 저장했어요.':'운동 기록을 저장했어요.');
    if(firstFilled){
      const cell=$('dates').querySelector('[aria-pressed="true"]');
      if(cell){cell.classList.add('newly-filled');cell.scrollIntoView({block:'nearest'});}

    }
  }catch{err.textContent='오늘의 한칸, 날짜와 운동 기록을 확인해 주세요. 웨이트 중량·횟수·세트와 입력한 유산소 숫자의 범위를 확인하고, 종목을 변경했다면 검색 결과에서 선택하세요.';err.hidden=false}
};
$('dates').onclick=e=>{const t=e.target.closest('[data-date]');if(t&&!t.disabled)openDateWorkout(t.dataset.date);};
$('prev').onclick=()=>jumpMonth(-1);$('next').onclick=()=>jumpMonth(1);
$('today').onclick=()=>setDate(todayKey());
const ROUTINE_MAX=5;
// Free-text titles remain the original saved field; these are optional shortcuts, not statistical categories.
const TITLE_PARTS=Object.freeze(['가슴','등','하체','어깨','이두','삼두','복부','유산소','전신']);
const TITLE_SEPARATORS=/[\s·ㆍ,，、/＋+|\-]+/u;
let titlePartSelection=[];
function titlePartsIn(value){
  return [...new Set(String(value).split(TITLE_SEPARATORS).filter(part=>TITLE_PARTS.includes(part)))];
}
function titleWithParts(value,selected){
  const original=String(value),prior=titlePartsIn(original);
  const chosen=[...new Set(selected.filter(part=>TITLE_PARTS.includes(part)))];
  const remove=new Set(prior.filter(part=>!chosen.includes(part)));
  const add=chosen.filter(part=>!prior.includes(part));
  if(!remove.size&&!add.length)return original;
  // Split with separators captured: remove only exact standalone basic tokens, preserve user-authored text.
  const bits=original.split(/([\s·ㆍ,，、/＋+|\-]+)/u);
  for(let i=0;i<bits.length;i+=2){
    if(!remove.has(bits[i]))continue;
    bits[i]='';
    if(bits[i+1])bits[i+1]='';else if(bits[i-1])bits[i-1]='';
  }
  let result=bits.join('').trim();
  if(!result.split(TITLE_SEPARATORS).some(Boolean))result='';
  if(add.length){
    const separator=result&&!TITLE_SEPARATORS.test(result.slice(-1))?'·':'';
    result+=separator+add.join('·');
  }
  return result;
}
function renderTitleParts(){
  $('titlePartChoices').innerHTML=TITLE_PARTS.map(part=>{
    const on=titlePartSelection.includes(part);
    return '<button type="button" class="title-part-choice" data-title-part="'+part+'" aria-pressed="'+on+'">'+(on?'✓ ':'')+part+'</button>';
  }).join('');
  $('titlePartCount').textContent=titlePartSelection.length+'개 선택';
}
function closeTitleParts(){
  const wasOpen=!$('titlePartPanel').hidden;
  $('titlePartPanel').hidden=true;$('titlePartError').hidden=true;
  $('titlePartToggle').setAttribute('aria-expanded','false');$('titlePartToggle').textContent='부위 선택 ▾';titlePartSelection=[];
  return wasOpen;
}
function openTitleParts(){
  titlePartSelection=titlePartsIn($('workName').value);
  $('titlePartPanel').hidden=false;$('titlePartError').hidden=true;
  $('titlePartToggle').setAttribute('aria-expanded','true');$('titlePartToggle').textContent='부위 선택 ▴';
  hideRoutineSuggestions();renderTitleParts();
}
function applyTitleParts(){
  const value=titleWithParts($('workName').value,titlePartSelection);
  if(value.length>60){$('titlePartError').textContent='제목은 60자까지 입력할 수 있어요. 기존 제목을 조금 줄여 주세요.';$('titlePartError').hidden=false;return;}
  $('workName').value=value;closeTitleParts();refreshRoutineSuggestions();
}
$('titlePartToggle').onclick=()=>{if(!draft)return;if($('titlePartPanel').hidden)openTitleParts();else{closeTitleParts();refreshRoutineSuggestions();}};
$('titlePartChoices').onclick=e=>{
  const target=e.target.closest('[data-title-part]');if(!target||$('titlePartPanel').hidden)return;
  const part=target.dataset.titlePart;if(!TITLE_PARTS.includes(part))return;
  if(titlePartSelection.includes(part))titlePartSelection=titlePartSelection.filter(x=>x!==part);else titlePartSelection.push(part);
  $('titlePartError').hidden=true;renderTitleParts();
  $('titlePartChoices').querySelector('[data-title-part="'+part+'"]')?.focus();
};
$('titlePartDone').onclick=()=>{if(!$('titlePartPanel').hidden)applyTitleParts();};
$('editor').addEventListener('cancel',e=>{if(closeTitleParts()){e.preventDefault();refreshRoutineSuggestions();}});

function routineMatches(raw,date,id){
  const q=ExerciseSearch.normalize(raw);
  if(!q)return {real:[],demo:[]};
  const tokens=String(raw).trim().split(TITLE_SEPARATORS).map(ExerciseSearch.normalize).filter(Boolean);
  const tokenSignature=parts=>[...parts].sort().join('\u001f');
  const signature=tokenSignature(tokens);
  const ranked=xs=>xs.flatMap((x,index)=>{
    if(x.id===id||x.date>date)return [];
    const name=ExerciseSearch.normalize(x.name);
    const sameParts=tokens.length>1&&tokenSignature(String(x.name).trim().split(TITLE_SEPARATORS).map(ExerciseSearch.normalize).filter(Boolean))===signature;
    const rank=name===q?0:sameParts?1:name.startsWith(q)?2:name.includes(q)?3:
      tokens.length>1&&tokens.every(t=>name.includes(t))?4:null;
    if(rank===null)return [];
    return [{x,rank,gap:Math.abs(name.length-q.length),index}];
  }).sort((a,b)=>a.rank-b.rank||a.gap-b.gap||b.x.date.localeCompare(a.x.date)||a.index-b.index).map(r=>r.x);
  return {real:ranked(pastDone()),demo:[]};
}
function hideRoutineSuggestions(){
  $('routineSuggestions').hidden=true;
}
function renderRoutineSuggestions(){
  const list=$('routineSuggestions'),q=$('workName').value.trim();
  if(!draft||!$('titlePartPanel').hidden||!['new','plan'].includes(mode)||!ExerciseSearch.normalize(q)){hideRoutineSuggestions();list.innerHTML='';return;}
  const {real}=routineMatches(q,$('workDate').value||draft.date,draft.id);
  const visible=real.slice(0,ROUTINE_MAX),remaining=real.length-visible.length;
  const rows=xs=>xs.map(x=>{

    return '<button type="button" class="routine-choice" data-routine-id="'+esc(x.id)+'"><span class="routine-choice-info"><span class="routine-date">'+esc(x.date) + '</span><strong>'+esc(x.name)+'</strong><span class="routine-summary">'+workoutSummary(x)+' · '+esc(x.exercises.map(e=>e.name).join(' · '))+'</span></span><span class="routine-load">불러오기</span></button>';
  }).join('');
  list.innerHTML='<p class="routine-title">일치하는 지난 운동 · 이름 일치순'+(real.length?' ('+visible.length+' / '+real.length+'건)':'')+'</p>'+
    (real.length?rows(visible):'<p class="routine-empty">일치하는 운동이 없어요. 새 운동으로 기록할 수 있어요.</p>')+
    (remaining>0?'<p class="routine-empty">원하는 운동이 없다면 제목을 더 구체적으로 입력해 주세요.</p>':'');
  list.hidden=false;
}
function refreshRoutineSuggestions(){renderRoutineSuggestions();$('routineSuggestions').scrollTop=0;}
$('workName').addEventListener('input',()=>{closeTitleParts();refreshRoutineSuggestions();});
$('workName').addEventListener('compositionend',refreshRoutineSuggestions);
$('workName').addEventListener('focus',()=>{closeTitleParts();refreshRoutineSuggestions();});
$('workName').addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||$('routineSuggestions').hidden)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideRoutineSuggestions();}
  else if(e.key==='ArrowDown'){const b=$('routineSuggestions').querySelector('button');if(b){e.preventDefault();b.focus();}}
});
$('routineSuggestions').addEventListener('click',e=>{
  const choice=e.target.closest('[data-routine-id]');if(!choice||!draft)return;
  const source=getById(choice.dataset.routineId);
  if(!source||source.status!=='done'||source.id===draft.id)return;
  // An explicit selection can replace the blank form; protect any entered sets/notes.
  if(!confirmHistoryReplacement(source))return;
  applyHistoryToDraft(source);
  focusExerciseValue(0);
});
function confirmHistoryReplacement(source){
  const hasInput=draft.exercises.some(e=>e.name.trim()||draftHasInput(e))||$('workNote').value.trim();
  return !hasInput||confirm('현재 입력한 종목과 메모를 ‘'+source.name+'’ 운동으로 교체할까요? 지난 기록은 그대로 유지됩니다.');
}
function applyHistoryToDraft(source){
  comparisonSource=referenceSnapshot(source);
  draft.name=source.name;
  draft.exercises=source.exercises.map(toDraftExercise);
  closeTitleParts();$('workName').value=source.name;$('workNote').value='';
  $('copiedHint').textContent=fmt.format(dateObj(source.date))+' '+source.name+'의 운동 기록을 가져왔어요. 원본은 그대로 유지됩니다.';
  $('copiedHint').hidden=false;$('formError').hidden=true;
  hideRoutineSuggestions();hideInlineSuggestions();renderEditor();
}
$('legacyList').onclick=e=>{
  const t=e.target.closest('[data-do]');if(!t)return;
  const {do:action,id}=t.dataset,x=getById(id);
  if(action==='progress'&&x&&x.status==='done')openProgress(t.dataset.progressKey,null,x.date);
  else if(action==='merge')openLegacyMerge(selected);
  else if(action==='delete')deleteDiary(x);
  else if(x&&action==='edit'){$('legacyDialog').close();openEditor(action,x);}
  else if(x?.status==='plan'&&action==='start'){$('legacyDialog').close();startPlannedWorkoutToday(x);}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-close]');if(t)$(t.dataset.close).close()});
$('backup').onclick=()=>{$('backupError').hidden=true;$('backupDialog').showModal()};
$('export').onclick=()=>{
  const u=URL.createObjectURL(new Blob([JSON.stringify(backupPayload(entries,customExercises),null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='오늘한칸-'+todayKey()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);
};
$('import').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{
  const f=e.target.files?.[0],err=$('backupError');e.target.value='';err.hidden=true;if(!f)return;
  try{
    if(f.size>5*1024*1024)throw new Error('large backup');
    const raw=await f.text(),restored=parseBackup(raw),p=JSON.parse(raw);
    const includesCustom=Object.prototype.hasOwnProperty.call(p,'customExercises');
    const restoredCustom=includesCustom?ExerciseSearch.cleanCustoms(p.customExercises):customExercises;
    if((entries.length||(includesCustom&&customExercises.length))&&!confirm('현재 기록 '+entries.length+'건을 백업의 '+restored.length+'건으로 바꿀까요?'+(includesCustom?' 내 운동 사전 '+customExercises.length+'개도 '+restoredCustom.length+'개로 바뀝니다.':' 내 운동 사전은 유지됩니다.')))return;
    save(restored,restoredCustom);$('backupDialog').close();render();notice('백업에서 '+restored.length+'건을 복원했어요.');
  }catch{err.textContent='복원하지 못했어요. 이 앱에서 내보낸 JSON 백업인지, 브라우저가 저장을 허용하는지 확인해 주세요.';err.hidden=false}
};
/* v12: read-only exercise progress. All results come from the existing completed records. */
function progressExerciseKey(ex){
  return isCardio(ex)?'cardio:'+ex.cardio.id:'reps:'+normalizeName(ex.name);
}
function progressGroups(records,asOf=todayKey()){
  const groups=new Map();
  for(const record of records){
    if(record.status!=='done'||record.date>asOf)continue;
    for(const exercise of record.exercises){
      const key=progressExerciseKey(exercise);
      if(!groups.has(key))groups.set(key,{id:key,name:exercise.name,cardioId:isCardio(exercise)?exercise.cardio.id:null,days:new Map(),latest:''});
      const g=groups.get(key);
      if(record.date>=g.latest){g.latest=record.date;g.name=exercise.name;}
      if(!g.days.has(record.date))g.days.set(record.date,[]);
      g.days.get(record.date).push({id:record.id,name:record.name,exercise});
    }
  }
  return [...groups.values()].map(g=>({...g,days:[...g.days].sort(([a],[b])=>a.localeCompare(b)).map(([date,rows])=>({date,rows}))})).sort((a,b)=>a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id));
}
function progressSearchGroups(groups,query){
  if(!ExerciseSearch.normalize(query))return groups;
  const items=groups.map(g=>{
    const hit=catalogItems().find(item=>g.cardioId?item.id===g.cardioId:normalizeName(item.name)===normalizeName(g.name));
    return {...g,englishName:hit?.englishName,aliases:hit?.aliases||[],custom:hit?.custom||!hit};
  });
  return ExerciseSearch.search(items,query).map(r=>r.item);
}
function progressMetrics(g){
  if(!g.cardioId){
    const weighted=g.days.some(d=>d.rows.some(r=>r.exercise.sets.some(s=>s.kg>0)));
    return [{key:weighted?'kg':'reps',name:weighted?'중량':'횟수',unit:weighted?'kg':'회'}];
  }
  const profile=cardioProfile(g.cardioId);
  const supported=[
    ...(profile.distance?[{key:'meters',name:'거리',unit:profile.distance}]:[]),
    ...(profile.floors?[{key:'floors',name:'층수',unit:'층'}]:[]),
    ...(profile.reps?[{key:'reps',name:'횟수',unit:'회'}]:[]),
    {key:'seconds',name:'시간',unit:'분'}
  ];
  return supported.filter(m=>g.days.some(d=>d.rows.some(r=>(m.key==='meters'?cardioDistance(r.exercise.cardio):r.exercise.cardio[m.key])!=null)));
}
function progressBestSet(sets,metric){
  const cmp=(a,b)=>metric.key==='kg'?(a.kg-b.kg||a.reps-b.reps):(a.reps-b.reps);
  let best=null;
  for(const s of sets)if(!best||cmp(s,best)>0)best=s;
  return best;
}
function progressPoints(g,metric){
  return g.days.flatMap(d=>{
    if(!g.cardioId){
      const sets=d.rows.flatMap(r=>r.exercise.sets);
      const best=progressBestSet(sets,metric);
      return best?[{...d,value:best[metric.key],best}]:[];
    }
    const values=d.rows.map(r=>metric.key==='meters'?cardioDistance(r.exercise.cardio):r.exercise.cardio[metric.key]).filter(v=>v!=null);
    if(!values.length)return [];
    const sum=values.reduce((a,b)=>a+b,0);
    return [{...d,value:metric.key==='meters'&&metric.unit==='km'?sum/1000:metric.key==='seconds'?sum/60:sum,raw:sum,partial:values.length<d.rows.length}];
  });
}
function progressPeak(points,metric){
  let best=null;
  for(const point of points){
    if(!best||point.value>best.value||point.value===best.value&&((point.best?.reps??0)>(best.best?.reps??0)||(point.best?.reps??0)===(best.best?.reps??0)&&point.date>best.date))best=point;
  }
  return best;
}
const progressPeriod=(points,range,asOf=todayKey())=>range==='all'?points:points.filter(p=>p.date>=shift(asOf,range==='90'? -89:-29)&&p.date<=asOf);
const progressShortDate=s=>s.slice(5).replace('-','/');
function progressValue(point,metric){
  if(!point)return '—';
  return metric.key==='seconds'?durationText(point.raw):num.format(point.value)+metric.unit;
}
function progressScale(points){
  const min=points.reduce((a,p)=>Math.min(a,p.value),Infinity),max=points.reduce((a,p)=>Math.max(a,p.value),-Infinity);
  if(!points.length)return {lo:0,hi:1,step:.25};
  const span=Math.max(max-min,max===0?1:max*.12,1);
  const scale=Math.pow(10,Math.floor(Math.log10(span/3)));
  const ratio=span/3/scale;
  const step=(ratio<=1?1:ratio<=2?2:ratio<=2.5?2.5:ratio<=5?5:10)*scale;
  let lo=Math.max(0,Math.floor((min-span*.15)/step)*step),hi=Math.ceil((max+span*.15)/step)*step; 
  if(hi<=lo)hi=lo+step*2;
  return {lo,hi,step};
}
function progressChart(points,metric,selectedDate){
  if(!points.length)return '<div class="progress-chart-empty">이 기간에 표시할 기록이 없어요.<br>기간이나 지표를 변경해 보세요.</div>';
  const width=Math.max(340,Math.min(1800,50+points.length*24)),height=194,left=46,right=width-16,top=20,bottom=157;
  const {lo,hi,step}=progressScale(points);
  const first=dateObj(points[0].date).getTime(),last=dateObj(points.at(-1).date).getTime();
  const loc=p=>({x:first===last?(left+right)/2:left+(right-left)*(dateObj(p.date).getTime()-first)/(last-first),y:bottom-(bottom-top)*(p.value-lo)/(hi-lo)});
  let grid='';
  for(let v=lo,i=0;v<=hi+step*.001&&i<10;v+=step,i++){
    const yy=bottom-(bottom-top)*(v-lo)/(hi-lo);
    grid+='<line x1="'+left+'" y1="'+yy+'" x2="'+right+'" y2="'+yy+'" class="progress-gridline"/><text x="'+(left-7)+'" y="'+(yy+4)+'" text-anchor="end" class="progress-axis">'+esc(num.format(v))+'</text>';
  }
  const positions=points.map(loc);
  let labels='',lastX=-Infinity;
  for(let i=0;i<points.length;i++){
    const x=positions[i].x,isLast=i===points.length-1;
    if(!isLast&&(x-lastX<51||positions.at(-1).x-x<51))continue;
    lastX=x;const label=first===last||points[0].date.slice(0,4)===points.at(-1).date.slice(0,4)?progressShortDate(points[i].date):points[i].date.slice(2).replaceAll('-','/');
    labels+='<text x="'+x+'" y="177" text-anchor="middle" class="progress-axis">'+esc(label)+'</text>';
  }
  const active=points.findIndex(p=>p.date===selectedDate);
  const selected=active>=0?positions[active]:null;
  const guide=selected?'<line x1="'+selected.x+'" y1="'+selected.y+'" x2="'+selected.x+'" y2="'+bottom+'" class="progress-guide"/>':'';
  const poly='<polyline points="'+positions.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ')+'" class="progress-line"/>';
  const dots=points.map((p,i)=>'<g role="button" tabindex="0" data-progress-date="'+p.date+'" aria-label="'+p.date+' '+esc(progressValue(p,metric))+'" aria-pressed="'+(p.date===selectedDate)+'" class="progress-point'+(p.date===selectedDate?' current':'')+'"><circle cx="'+positions[i].x+'" cy="'+positions[i].y+'" r="15" class="progress-hit"/><circle cx="'+positions[i].x+'" cy="'+positions[i].y+'" r="'+(p.date===selectedDate?6:3.8)+'" class="progress-dot"/></g>').join('');
  return '<div class="progress-graph-scroll"><svg viewBox="0 0 '+width+' '+height+'" style="min-width:'+(width>340?width:0)+'px" role="group" aria-label="날짜별 '+esc(metric.name)+' 변화" class="progress-chart"><text x="8" y="12" class="progress-axis">'+esc(metric.unit)+'</text>'+grid+guide+poly+dots+labels+'</svg></div>';
}
let progressKey=null,progressMetric=null,progressRange='30',progressDate=null;
const progressRecords=()=>entries;
const currentProgressGroups=()=>progressGroups(progressRecords());
function renderProgressPicker(){
  const groups=currentProgressGroups(),query=$('progressSearch').value;
  const found=progressSearchGroups(groups,query);
  $('progressCount').textContent='기록된 종목 · '+(query.trim()?'검색 결과 ':'전체 ')+found.length+'개';
  $('progressList').innerHTML=(found.length?found.map(g=>'<button type="button" class="progress-choice" data-progress-choice="'+esc(g.id)+'"><span><strong>'+esc(g.name)+'</strong><small>최근 '+esc(progressShortDate(g.latest))+' · '+g.days.length+'일 기록'+(g.cardioId?' · 유산소':'')+'</small></span><span aria-hidden="true" class="progress-choice-arrow">›</span></button>').join(''):'<p class="empty">'+(query.trim()?'검색 결과가 없어요.':'저장한 완료 운동이 없어요. 운동을 기록하면 여기에서 볼 수 있어요.')+'</p>');
}
function showProgressPicker(reset=false){
  $('progressPicker').hidden=false;$('progressDetail').hidden=true;
  if(reset)$('progressSearch').value='';
  renderProgressPicker();
}
function openProgress(key=null,demo=null,date=null){
  progressKey=key;progressMetric=null;progressRange='30';progressDate=date;
  if(key&&currentProgressGroups().some(g=>g.id===key))selectProgressExercise(key,date);
  else showProgressPicker(true);
  $('progressDialog').showModal();
}
function selectProgressExercise(key,date=null){
  const g=currentProgressGroups().find(x=>x.id===key);
  if(!g){showProgressPicker();return;}
  progressKey=key;progressMetric=progressMetrics(g)[0]?.key;progressRange='30';progressDate=date;
  const metrics=progressMetrics(g),points=metrics.length?progressPoints(g,metrics[0]):[];
  if(!progressPeriod(points,'30').length||(date&&date<shift(todayKey(),-29)))progressRange='all';
  $('progressPicker').hidden=true;$('progressDetail').hidden=false;
  renderProgressDetail();
}
function progressPointDetails(point,g,metric){
  if(!point)return '<p class="progress-chart-empty">표시할 기록이 없어요.</p>';
  const title=progressShortDate(point.date)+(g.cardioId?' 운동 기록':' 최고 세트');
  const body=point.rows.map(r=>'<div class="progress-set-row"><strong>'+esc(r.name)+'</strong><span>'+esc(exerciseRecordText(r.exercise))+'</span></div>').join('');
  return '<div class="progress-day"><div class="progress-day-head"><h3>'+esc(title)+'</h3><button class="quiet" type="button" data-progress-jump="'+point.date+'">날짜 기록 보기</button></div><p class="progress-day-value">'+esc(progressValue(point,metric))+(point.best&&metric.key==='kg'?' × '+point.best.reps+'회':'')+(point.partial?' · 일부 미입력 값 제외':'')+'</p>'+body+'</div>';
}
function renderProgressDetail(){
  const g=currentProgressGroups().find(x=>x.id===progressKey);
  if(!g){showProgressPicker();return;}
  const metrics=progressMetrics(g);
  const metric=metrics.find(m=>m.key===progressMetric)||metrics[0];if(!metric){$('progressDetail').innerHTML='<div class="progress-name"><h3>'+esc(g.name)+'</h3><button class="quiet" type="button" data-progress-back>종목 변경</button></div><p class="empty">그래프로 표시할 수치 기록이 아직 없어요.</p>';return;}
  progressMetric=metric.key;
  const all=progressPoints(g,metric),visible=progressPeriod(all,progressRange);
  const latest=all.at(-1),peak=progressPeak(all,metric);
  if(!visible.some(p=>p.date===progressDate))progressDate=visible.at(-1)?.date||null;
  const point=visible.find(p=>p.date===progressDate);
  const sub=p=>p?esc(progressShortDate(p.date))+(p.best&&metric.key==='kg'?' · '+p.best.reps+'회':'')+(p.partial?' · 일부 입력':''):'기록 없음';
  const cards=g.cardioId?'<div class="progress-stat"><span>최근 기록일 '+esc(metric.name)+'</span><strong>'+esc(progressValue(latest,metric))+'</strong><small>'+sub(latest)+'</small></div>':'<div class="progress-stat best"><span>최고 '+esc(metric.name)+' (전체)</span><strong>'+esc(progressValue(peak,metric))+'</strong><small>'+sub(peak)+'</small></div><div class="progress-stat"><span>최근 기록</span><strong>'+esc(progressValue(latest,metric))+'</strong><small>'+sub(latest)+'</small></div>';
  const rangeSelect='<select id="progressRange" aria-label="그래프 기간"><option value="30"'+(progressRange==='30'?' selected':'')+'>최근 30일</option><option value="90"'+(progressRange==='90'?' selected':'')+'>최근 90일</option><option value="all"'+(progressRange==='all'?' selected':'')+'>전체</option></select>';
  const metricSelector=metrics.length>1?'<div class="progress-metrics" aria-label="유산소 지표">'+metrics.map(m=>'<button class="quiet" type="button" data-progress-metric="'+m.key+'" aria-pressed="'+(metric.key===m.key)+'">'+esc(m.name)+'</button>').join('')+'</div>':'';
  const dateSelector=visible.length>1?'<label class="progress-date-label">기록 날짜<select id="progressDateSelect" aria-label="그래프 기록 날짜">'+visible.map(p=>'<option value="'+p.date+'"'+(p.date===progressDate?' selected':'')+'>'+p.date+' · '+esc(progressValue(p,metric))+'</option>').join('')+'</select></label>':'';
  $('progressDetail').innerHTML='<div class="progress-name"><h3>'+esc(g.name)+'</h3><button class="quiet" type="button" data-progress-back>종목 변경</button></div>' + '<div class="progress-stats'+(g.cardioId?' single':'')+'">'+cards+'</div>'+metricSelector+'<section class="progress-chart-card"><div class="progress-chart-head"><h3>날짜별 '+(g.cardioId?'총 ': '최고 ')+esc(metric.name)+'</h3>'+rangeSelect+'</div>'+progressChart(visible,metric,progressDate)+dateSelector+'</section>'+progressPointDetails(point,g,metric)+(g.cardioId?'<p class="progress-footnote">같은 날짜의 입력된 값만 합산해요. 미입력한 값은 0으로 간주하지 않아요.</p>':'<p class="progress-footnote">최고 중량과 반복 횟수는 서로 다른 지표예요. 최고 기록은 전체 완료 기록 기준이에요.</p>');
}
$('progressOpen').onclick=()=>openProgress();
$('progressSearch').addEventListener('input',renderProgressPicker);
$('progressSearch').addEventListener('compositionend',renderProgressPicker);
$('progressList').onclick=e=>{const t=e.target.closest('[data-progress-choice]');if(t)selectProgressExercise(t.dataset.progressChoice);};
$('progressDetail').onclick=e=>{
  const target=e.target;
  if(target.closest('[data-progress-back]')){showProgressPicker(true);return;}
  const metric=target.closest('[data-progress-metric]');if(metric){progressMetric=metric.dataset.progressMetric;renderProgressDetail();return;}
  const point=target.closest('[data-progress-date]');if(point){progressDate=point.dataset.progressDate;renderProgressDetail();return;}
  const jump=target.closest('[data-progress-jump]');if(jump&&canSwitchEditor()){$('progressDialog').close();if($('editor').open)$('editor').close();if($('legacyDialog').open)$('legacyDialog').close();openDateWorkout(jump.dataset.progressJump);}
};
$('progressDetail').onchange=e=>{
  if(e.target.id==='progressRange'){progressRange=e.target.value;renderProgressDetail();}
  if(e.target.id==='progressDateSelect'){progressDate=e.target.value;renderProgressDetail();}
};
$('progressDetail').onkeydown=e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;
  const t=e.target.closest('[data-progress-date]');if(t){e.preventDefault();progressDate=t.dataset.progressDate;renderProgressDetail();$('progressDetail').querySelector('[data-progress-date="'+progressDate+'"]')?.focus({preventScroll:true});}
};

/* v13: read-only body-part calendar filter and automatically derived activity totals. */
const BODY_GROUPS=Object.freeze(['가슴','등','하체','어깨','팔','복부','역도','유산소','기타','미분류']);
let bodyFilter=null;
function bodyGroupMap(items=catalogItems()){
  const names=new Map(),aliases=new Map(),ids=new Map();
  const add=(map,key,group)=>{
    if(!key)return;
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(group);
  };
  for(const item of items){
    const group=BODY_GROUPS.includes(item.group)?item.group:'미분류';
    ids.set(item.id,group);
    add(names,normalizeName(item.name),group);
    for(const alias of [item.englishName,...(item.aliases||[])].filter(Boolean))add(aliases,normalizeName(alias),group);
  }
  return {names,aliases,ids};
}
function exerciseBodyGroup(ex,map){
  if(isCardio(ex))return map.ids.get(ex.cardio.id)||'유산소';
  const key=normalizeName(ex.name);
  const groups=map.names.get(key)||map.aliases.get(key);
  // Exact matches only; don't guess a group from a title or fuzzy search.
  return groups?.size===1?[...groups][0]:'미분류';
}
function calendarBodyDates(records,group,map=bodyGroupMap(),asOf=todayKey()){
  const done=new Set(),plan=new Set();
  for(const record of records){
    if(!record.exercises.some(ex=>exerciseBodyGroup(ex,map)===group))continue;
    if(record.status==='done'&&record.date<=asOf)done.add(record.date);
    else if(record.status==='plan')plan.add(record.date);
  }
  return {done,plan};
}
const monthMatchCount=(dates,monthKey)=>[...dates].filter(d=>d.startsWith(monthKey+'-')).length;
function renderBodyFilterPicker(){
  const visible=allEntries(),map=bodyGroupMap();
  $('bodyFilterIntro').textContent=Number(month.slice(5))+'월 일치일 · 운동 부위 하나 선택';
  $('bodyFilterChoices').innerHTML=BODY_GROUPS.map(group=>{
    const count=monthMatchCount(calendarBodyDates(visible,group,map).done,month);
    return '<button type="button" class="quiet body-choice" data-body-group="'+esc(group)+'" aria-pressed="'+(bodyFilter===group)+'"><strong>'+esc(group)+'</strong><span>'+count+'일</span></button>';
  }).join('');
}
function setBodyFilter(group){
  bodyFilter=BODY_GROUPS.includes(group)?group:null;
  render();
}
$('bodyFilterOpen').onclick=()=>{renderBodyFilterPicker();$('bodyFilterDialog').showModal()};
$('bodyFilterChoices').onclick=e=>{const t=e.target.closest('[data-body-group]');if(t){setBodyFilter(t.dataset.bodyGroup);$('bodyFilterDialog').close();}};
$('bodyFilterClear').onclick=()=>setBodyFilter(null);
$('bodyFilterAll').onclick=()=>{setBodyFilter(null);$('bodyFilterDialog').close()};

const mondayOf=s=>shift(s,-(dateObj(s).getDay()+6)%7);
const monthEnd=s=>{const d=dateObj(s.slice(0,7)+'-01');d.setMonth(d.getMonth()+1,0);return dayKey(d)};
function weekTitle(s){
  // Thursday attaches a full Mon–Sun week to the month containing most of its days.
  const monday=mondayOf(s),thu=shift(monday,3),d=dateObj(thu);
  const first=dateObj(thu.slice(0,7)+'-01'),offset=(first.getDay()+6)%7;
  return (d.getMonth()+1)+'월 '+(Math.floor((d.getDate()-1+offset)/7)+1)+'주차';
}
function statsPeriod(anchor,kind){
  const monthly=kind==='month',start=monthly?anchor.slice(0,7)+'-01':mondayOf(anchor),end=monthly?monthEnd(anchor):shift(start,6);
  const buckets=[];
  if(monthly){
    let d=start,i=1;
    while(d<=end){
      const sunday=shift(mondayOf(d),6),last=sunday<end?sunday:end;
      buckets.push({start:d,end:last,label:i+++'주차'});
      d=shift(last,1);
    }
  }else for(let i=0;i<7;i++){const d=shift(start,i);buckets.push({start:d,end:d,label:'월화수목금토일'[i]});}
  const title=monthly?dateObj(start).getFullYear()+'년 '+Number(start.slice(5,7))+'월':weekTitle(anchor);
  return {start,end,title,buckets};
}
function statsTotals(records,start,end,asOf=todayKey()){
  const dates=new Set();let sets=0,weight=0,seconds=0,timed=0,missing=0,cardio=0;
  for(const record of records){
    if(record.status!=='done'||record.date<start||record.date>end||record.date>asOf)continue;
    dates.add(record.date);
    for(const exercise of record.exercises){
      if(isCardio(exercise)){
        cardio++;
        if(exercise.cardio.seconds!=null){seconds+=exercise.cardio.seconds;timed++;}
        else missing++;
      }else for(const set of exercise.sets){sets++;weight+=set.kg*set.reps;}
    }
  }
  return {days:dates.size,sets,weight,seconds,timed,missing,cardio};
}
const STATS_METRICS=Object.freeze([
  {id:'sets',label:'세트 수',unit:'세트'},
  {id:'weight',label:'총 무게',unit:'kg'},
  {id:'seconds',label:'유산소 시간',unit:'분'}
]);
function statsBuckets(records,period,metric,asOf=todayKey()){
  return period.buckets.map(bucket=>{
    const total=statsTotals(records,bucket.start,bucket.end,asOf);
    return {...bucket,total,future:bucket.start>asOf,missing:metric==='seconds'&&total.missing>0&&!total.timed,
      value:metric==='seconds'?total.seconds/60:total[metric]};
  });
}
function statsTime(total){
  if(total.missing&&!total.timed)return '시간 미입력';
  return total.seconds%60?durationText(total.seconds):num.format(total.seconds/60)+'분';
}
function statsGraph(rows,metric){
  const max=Math.max(1,...rows.filter(r=>!r.future&&!r.missing).map(r=>r.value));
  return '<div class="stats-graph" role="group" aria-label="'+esc(metric.label)+' 막대그래프">'+rows.map(r=>{
    const label=r.future?'—':r.missing?'미입력':num.format(r.value);
    const detail=r.label+' '+r.start+(r.start!==r.end?' ~ '+r.end:'')+' · '+(r.future?'미래':r.missing?'시간 미입력':metric.id==='seconds'&&r.total.seconds%60?durationText(r.total.seconds):label+metric.unit)+(r.total.missing&&r.total.timed&&metric.id==='seconds'?' · 일부 시간 미입력':'');
    const height=r.future||r.missing?0:r.value/max*100;
    return '<div class="stats-bar-item" aria-label="'+esc(detail)+'" title="'+esc(detail)+'"><span class="stats-bar-value">'+esc(label)+'</span><div class="stats-bar-track"><div class="stats-bar-fill'+(height?'':' is-zero')+'" style="height:'+height+'%"'+(r.future||r.missing?' hidden':'')+'></div></div><span class="stats-bar-label">'+esc(r.label)+'</span></div>';
  }).join('')+'</div>';
}
let statsAnchor=todayKey(),statsKind='week',statsMetric='sets';
const statsRecords=()=>entries;
function statsMoveAnchor(delta){
  if(statsKind==='week')return shift(statsAnchor,delta*7);
  const d=dateObj(statsAnchor.slice(0,7)+'-01');d.setMonth(d.getMonth()+delta);return dayKey(d);
}
function statsCanMove(delta){
  const candidate=statsMoveAnchor(delta);
  if(!dateValid(candidate))return false;
  return statsPeriod(candidate,statsKind).start<=todayKey();
}
function openStats(){
  statsAnchor=selected>todayKey()?todayKey():selected;statsKind='week';statsMetric='sets';
  renderStats();$('statsDialog').showModal();
}
const statsDateSmall=s=>s.replaceAll('-','.');
function renderStats(){
  const period=statsPeriod(statsAnchor,statsKind),records=statsRecords(),total=statsTotals(records,period.start,period.end);
  const metric=STATS_METRICS.find(m=>m.id===statsMetric)||STATS_METRICS[0];
  const rows=statsBuckets(records,period,metric.id);
  $('statsModes').innerHTML=['week','month'].map((id,i)=>'<button type="button" class="quiet" data-stats-kind="'+id+'" aria-pressed="'+(statsKind===id)+'">'+['주간','월간'][i]+'</button>').join('');
  $('statsTitle').textContent=period.title;
  $('statsRange').textContent=statsDateSmall(period.start)+' ~ '+statsDateSmall(period.end);
  $('statsPrev').disabled=!statsCanMove(-1);$('statsNext').disabled=!statsCanMove(1);
  const cards=[['운동한 날',total.days+'일'],['세트 수',num.format(total.sets)+'세트'],['들어 올린 총 무게',num.format(total.weight)+'kg'],['유산소 시간',statsTime(total)]];
  $('statsCards').innerHTML=cards.map(([label,value],i)=>'<div class="progress-stat'+(i===0?' best':'')+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>').join('');
  $('statsChartTitle').textContent=(statsKind==='month'?'주차별':'요일별')+' 운동량';
  $('statsMetrics').innerHTML=STATS_METRICS.map(m=>'<button type="button" class="quiet" data-stats-metric="'+m.id+'" aria-pressed="'+(metric.id===m.id)+'">'+esc(m.label)+'</button>').join('');
  $('statsChart').innerHTML='<p class="stats-unit">단위: '+esc(metric.unit)+'</p>'+statsGraph(rows,metric);
  $('statsEmpty').hidden=total.days>0;
  $('statsTimeNote').hidden=!total.missing;
  $('statsTimeNote').textContent=total.missing?'시간을 입력하지 않은 유산소 '+total.missing+'건은 시간 합계에서 제외했어요.':'';
}
$('statsOpen').onclick=openStats;
$('statsModes').onclick=e=>{const t=e.target.closest('[data-stats-kind]');if(t){statsKind=t.dataset.statsKind;renderStats();}};
$('statsPrev').onclick=()=>{if(statsCanMove(-1)){statsAnchor=statsMoveAnchor(-1);renderStats()}};
$('statsNext').onclick=()=>{if(statsCanMove(1)){statsAnchor=statsMoveAnchor(1);if(statsAnchor>todayKey())statsAnchor=todayKey();renderStats()}};
$('statsMetrics').onclick=e=>{const t=e.target.closest('[data-stats-metric]');if(t){statsMetric=t.dataset.statsMetric;renderStats();}};

migrateTestSeed();
render();
