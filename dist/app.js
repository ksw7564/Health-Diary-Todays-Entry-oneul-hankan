'use strict';
const $=id=>document.getElementById(id);
const key='calendar-lift-v1';
const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dateObj=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const shift=(s,n)=>{const d=dateObj(s);d.setDate(d.getDate()+n);return dayKey(d)};
const todayKey=()=>dayKey(new Date());
const dateValid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='1900-01-01'&&s<='2199-12-31'&&dayKey(dateObj(s))===s;
const uid=()=>globalThis.crypto?.randomUUID?.()||('entry-'+Date.now()+'-'+Math.random().toString(36).slice(2));
function clean(x){
  if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id||x.id.length>100||x.id.startsWith('sample-')||
  !dateValid(x.date)||!['done','plan'].includes(x.status)||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||
  !Array.isArray(x.exercises)||!x.exercises.length||x.exercises.length>30||typeof x.note!=='string'||x.note.length>400)throw new Error('invalid entry');
  return {id:x.id,date:x.date,name:x.name.trim(),status:x.status,note:x.note,exercises:x.exercises.map(e=>{
    if(!e||typeof e.name!=='string'||!e.name.trim()||e.name.length>60||!Array.isArray(e.sets)||!e.sets.length||e.sets.length>30)throw new Error('invalid exercise');
    return {name:e.name.trim(),sets:e.sets.map(s=>{
      if(!s||typeof s.kg!=='number'||!Number.isFinite(s.kg)||s.kg<0||s.kg>9999||!Number.isInteger(s.reps)||s.reps<1||s.reps>999)throw new Error('invalid set');
      return {kg:s.kg,reps:s.reps};
    })};
  })};
}
function parseBackup(raw){
  const p=JSON.parse(raw);
  if(!p||p.version!==1||!Array.isArray(p.entries)||p.entries.length>10000)throw new Error('invalid backup');
  const normalized=p.entries.map(clean);
  if(new Set(normalized.map(x=>x.id)).size!==normalized.length)throw new Error('duplicate entry');
  return normalized;
}
function repeat(source,now){
  return {id:uid(),date:now,status:'done',name:source.name,note:'',exercises:source.exercises.map(e=>({name:e.name,sets:e.sets.map(s=>({...s}))}))};
}
const sample=(i,offset,name,exercises)=>({id:'sample-'+i,date:shift(todayKey(),offset),status:'done',sample:true,name,note:'',exercises:exercises.map(([name,kg,reps,n])=>({name,sets:Array.from({length:n},()=>({kg,reps}))}))});
const samples=[
  sample(1,-1,'가슴·삼두',[['벤치프레스',40,10,3],['케이블 푸시다운',15,12,3]]),
  sample(2,-4,'하체 A',[['스쿼트',50,8,3],['레그 프레스',80,10,3]]),
  sample(3,-6,'등·이두',[['랫 풀다운',30,10,3],['덤벨 컬',8,12,3]])
];
const fmt=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'});
const num=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let entries=[], selected=todayKey(), month=selected.slice(0,7), mode, draft, sourceHint;
function notice(s,bad=false){const el=$('notice');el.textContent=s;el.hidden=!s;el.classList.toggle('bad',bad)}
try{const saved=localStorage.getItem(key);if(saved)entries=parseBackup(saved)}catch{notice('저장된 기록을 읽지 못했어요. 백업 파일이 있다면 복원할 수 있어요.',true)}
function save(list){
  localStorage.setItem(key,JSON.stringify({version:1,entries:list}));
  entries=list;
}
const allEntries=()=>[...entries,...samples];
const getById=id=>allEntries().find(x=>x.id===id);
function setDate(s,moveMonth=true){selected=s;if(moveMonth)month=s.slice(0,7);render()}
function render(){
  const now=todayKey(), monthStart=dateObj(month+'-01');
  const m=new Date(monthStart.getFullYear(),monthStart.getMonth()+1,0,12);
  const offset=(monthStart.getDay()+6)%7;
  const rows=Math.ceil((offset+m.getDate())/7)*7;
  $('monthLabel').textContent=monthStart.getFullYear()+'년 '+(monthStart.getMonth()+1)+'월';
  const group=entries.filter(x=>x.date.startsWith(month+'-'));
  const completed=new Set(group.filter(x=>x.status==='done').map(x=>x.date)).size;
  const planned=group.filter(x=>x.status==='plan').length;
  $('monthSummary').textContent='운동 '+completed+'일 · 예정 '+planned+'건';
  const dates=Array.from({length:rows},(_,i)=>{
    const s=shift(month+'-01',i-offset), here=s.startsWith(month+'-'), on=s===selected;
    const events=allEntries().filter(x=>x.date===s);
    const marks=[events.some(x=>!x.sample&&x.status==='done')&&'done',events.some(x=>x.status==='plan')&&'plan',events.some(x=>x.sample)&&'sample'].filter(Boolean);
    const info=marks.map(k=>({done:'완료',plan:'예정',sample:'예시'}[k])).join(', ');
    return '<button class="date'+(here?'':' out')+(s===now?' is-today':'')+(on?' selected':'')+'" data-date="'+s+'" aria-pressed="'+on+'" aria-label="'+fmt.format(dateObj(s))+(info?', '+info:'')+'"'+(s===now?' aria-current="date"':'')+(!dateValid(s)?' disabled':'')+'><span>'+Number(s.slice(-2))+'</span><span class="marks" aria-hidden="true">'+marks.map(k=>'<i class="mark '+k+'"></i>').join('')+'</span></button>';
  });
  $('dates').innerHTML=dates.join('');
  $('prev').disabled=month==='1900-01';$('next').disabled=month==='2199-12';
  $('dayLabel').textContent=fmt.format(dateObj(selected));$('todayBadge').hidden=selected!==now;
  const items=allEntries().filter(x=>x.date===selected);
  const prior=allEntries().filter(x=>x.status==='done'&&x.date<now).sort((a,b)=>b.date.localeCompare(a.date)||Number(!!a.sample)-Number(!!b.sample))[0];
  const isFuture=selected>now;
  const dayActions='<div class="day-actions">'+(isFuture?'':'<button class="primary" data-do="new">+ 운동 기록</button>')+(selected>=now?'<button class="quiet" data-do="plan">+ 일정 잡기</button>':'')+'</div>';
  $('dayBody').innerHTML=(items.length?items.map(card).join(''):'<div class="empty"><h3>'+ (isFuture?'예정된 운동이 없어요':'아직 운동 기록이 없어요')+'</h3><p>'+ (isFuture?'이 날짜에 할 운동을 미리 잡아둘 수 있어요.':'새로 기록하거나 달력에서 지난 운동을 열어보세요.')+'</p></div>')+dayActions+(prior&&(selected===now||!items.length)?'<button class="recent" data-do="jump" data-id="'+esc(prior.id)+'">최근 '+(prior.sample?'예시 ':'')+'운동 보기: '+esc(prior.name)+'</button>':'');
}
function btn(action,id,label,klass='quiet'){
  return '<button class="'+klass+'" data-do="'+action+'" data-id="'+esc(id)+'">'+label+'</button>';
}
function card(x){
  const type=x.sample?'예시':x.status==='plan'?(x.date<todayKey()?'놓친 예정':'예정'):'완료';
  const cl=x.sample?'sample-chip':x.status==='plan'?'plan-chip':'';
  const sets=x.exercises.reduce((s,e)=>s+e.sets.length,0);
  const details=x.exercises.map(e=>'<li><strong>'+esc(e.name)+'</strong><span class="sets-display">'+e.sets.map(s=>num.format(s.kg)+'kg × '+s.reps+'회').join(' · ')+'</span></li>').join('');
  const actions=x.status==='plan'?btn('start',x.id,'오늘 운동 시작','primary'):btn('repeat',x.id,'이 운동으로 시작','primary');
  return '<article class="work"><div class="work-top"><h3>'+esc(x.name)+'</h3><span class="chip '+cl+'">'+type+'</span></div><p class="meta">'+x.exercises.length+'종목 · '+sets+'세트</p><ul class="detail-list">'+details+'</ul>'+(x.note?'<p class="work-note">'+esc(x.note)+'</p>':'')+'<div class="work-actions">'+actions+(!x.sample?btn('edit',x.id,'수정')+btn('delete',x.id,'삭제','quiet danger'):'')+'</div></article>';
}
function jumpMonth(delta){
  const d=dateObj(month+'-01');d.setMonth(d.getMonth()+delta);
  const s=dayKey(d);if(dateValid(s))setDate(s);
}
const blankEx=()=>({name:'',sets:[{kg:'',reps:''}]});
function openEditor(action,item,date=selected){
  mode=action;sourceHint='';
  if(action==='repeat'||action==='start'){
    draft=repeat(item,todayKey());
    if(action==='start'){draft.id=item.id;draft.note=item.note}
    sourceHint=fmt.format(dateObj(item.date))+' '+item.name+'의 세트를 가져왔어요. 바뀐 숫자만 고치면 돼요.';
  }else if(action==='edit'){
    draft={...item,exercises:item.exercises.map(e=>({name:e.name,sets:e.sets.map(s=>({...s}))}))};
  }else{
    draft={id:uid(),date,status:action==='plan'?'plan':'done',name:'',note:'',exercises:[blankEx()]};
  }
  $('editorKicker').textContent=draft.status==='plan'?'운동 계획':'운동 일지';
  $('editorTitle').textContent=action==='edit'?'운동 수정':draft.status==='plan'?'일정 잡기':action==='repeat'||action==='start'?'오늘 운동 기록':'새 운동 기록';
  $('saveWorkout').textContent=draft.status==='plan'?'일정 저장':'운동 저장';
  $('copiedHint').textContent=sourceHint;$('copiedHint').hidden=!sourceHint;
  $('workName').value=draft.name;$('workDate').value=draft.date;$('workDate').min='1900-01-01';$('workDate').max=draft.status==='done'?todayKey():'2199-12-31';
  $('workNote').value=draft.note;$('formError').hidden=true;
  renderEditor();$('editor').showModal();
}
function renderEditor(){
  $('exerciseList').innerHTML=draft.exercises.map((e,i)=>{
    const sets=e.sets.map((s,j)=>'<div class="set-grid"><span class="set-no">'+(j+1)+'</span><label>중량 (kg)<input data-field="kg" data-i="'+i+'" data-j="'+j+'" type="number" inputmode="decimal" min="0" max="9999" step="0.01" required value="'+esc(s.kg)+'"></label><label>횟수<input data-field="reps" data-i="'+i+'" data-j="'+j+'" type="number" inputmode="numeric" min="1" max="999" step="1" required value="'+esc(s.reps)+'"></label><button class="icon-btn danger" data-edit="removeSet" data-i="'+i+'" data-j="'+j+'" type="button" aria-label="'+(j+1)+'세트 삭제"'+(e.sets.length===1?' disabled':'')+'>×</button></div>').join('');
    return '<div class="exercise"><div class="exercise-top"><label>종목 '+(i+1)+'<input data-field="name" data-i="'+i+'" maxlength="60" required value="'+esc(e.name)+'" placeholder="예: 벤치프레스"></label><button class="icon-btn danger" type="button" data-edit="removeEx" data-i="'+i+'" aria-label="종목 '+(i+1)+' 삭제"'+(draft.exercises.length===1?' disabled':'')+'>×</button></div>'+sets+'<div class="work-actions"><button class="quiet" type="button" data-edit="addSet" data-i="'+i+'"'+(e.sets.length>=30?' disabled':'')+'>+ 세트 추가</button><button class="quiet" type="button" data-edit="copySet" data-i="'+i+'"'+(e.sets.length>=30?' disabled':'')+'>직전 세트 복사</button></div></div>';
  }).join('');
  $('addExercise').disabled=draft.exercises.length>=30;
}
$('exerciseList').addEventListener('input',e=>{
  const t=e.target,{field,i,j}=t.dataset;if(!field)return;
  if(field==='name')draft.exercises[i].name=t.value;
  else draft.exercises[i].sets[j][field]=t.value;
});
$('exerciseList').addEventListener('click',e=>{
  const t=e.target.closest('[data-edit]');if(!t)return;
  const {edit,i,j}=t.dataset, ex=draft.exercises[i];
  if(edit==='removeEx'&&draft.exercises.length>1)draft.exercises.splice(Number(i),1);
  if(edit==='removeSet'&&ex.sets.length>1)ex.sets.splice(Number(j),1);
  if(edit==='addSet'&&ex.sets.length<30)ex.sets.push({kg:'',reps:''});
  if(edit==='copySet'&&ex.sets.length<30)ex.sets.push({...ex.sets.at(-1)});
  renderEditor();
  const focus=edit==='copySet'||edit==='addSet'?$('exerciseList').querySelector('[data-field="kg"][data-i="'+i+'"][data-j="'+(ex.sets.length-1)+'"]'):$('exerciseList').querySelector('[data-field="name"][data-i="'+Math.min(Number(i),draft.exercises.length-1)+'"]');
  focus?.focus({preventScroll:true});
});
$('addExercise').onclick=()=>{if(draft.exercises.length<30){draft.exercises.push(blankEx());renderEditor();$('exerciseList').querySelector('[data-field="name"][data-i="'+(draft.exercises.length-1)+'"]').focus()}};
$('workoutForm').onsubmit=e=>{
  e.preventDefault();
  const err=$('formError');
  try{
    const w=clean({...draft,name:$('workName').value,date:$('workDate').value,note:$('workNote').value,exercises:draft.exercises.map(ex=>({name:ex.name,sets:ex.sets.map(s=>({kg:s.kg===''?NaN:Number(s.kg),reps:s.reps===''?NaN:Number(s.reps)}))}))});
    if(w.status==='done'&&w.date>todayKey())throw new Error('future completed');
    try{save([...entries.filter(x=>x.id!==w.id),w])}catch{err.textContent='이 브라우저에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.';err.hidden=false;return}
    $('editor').close();setDate(w.date);notice(w.status==='plan'?'운동 일정을 저장했어요.':'운동 기록을 저장했어요.');
    $('dayLabel').scrollIntoView({block:'nearest'});
  }catch{err.textContent='운동 이름, 날짜, 종목과 세트 값을 확인해 주세요.';err.hidden=false}
};
$('dates').onclick=e=>{const t=e.target.closest('[data-date]');if(t&&!t.disabled){setDate(t.dataset.date);$('dates').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});if(matchMedia('(max-width:740px)').matches)$('dayLabel').scrollIntoView({block:'nearest'});}};
$('prev').onclick=()=>jumpMonth(-1);$('next').onclick=()=>jumpMonth(1);
$('today').onclick=()=>setDate(todayKey());
$('heroAdd').onclick=()=>openEditor('new',null,todayKey());
$('dayBody').onclick=e=>{
  const t=e.target.closest('[data-do]');if(!t)return;
  const {do:action,id}=t.dataset,x=getById(id);
  if(action==='new'||action==='plan')openEditor(action,null);
  else if(action==='jump'&&x){setDate(x.date);$('dayLabel').scrollIntoView({block:'nearest'})}
  else if(action==='delete'&&x&&!x.sample&&confirm('‘'+x.name+'’ 기록을 삭제할까요?')){
    try{save(entries.filter(z=>z.id!==x.id));render();notice('기록을 삭제했어요.')}catch{notice('기록을 삭제하지 못했어요.',true)}
  }else if(x&&['repeat','start','edit'].includes(action))openEditor(action,x);
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-close]');if(t)$(t.dataset.close).close()});
$('backup').onclick=()=>{$('backupError').hidden=true;$('backupDialog').showModal()};
$('export').onclick=()=>{
  const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,entries},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='운동달력-'+todayKey()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);
};
$('import').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{
  const f=e.target.files?.[0],err=$('backupError');e.target.value='';err.hidden=true;if(!f)return;
  try{
    if(f.size>5*1024*1024)throw new Error('large backup');
    const restored=parseBackup(await f.text());
    if(entries.length&&!confirm('현재 기록 '+entries.length+'건을 백업의 '+restored.length+'건으로 바꿀까요?'))return;
    save(restored);$('backupDialog').close();render();notice('백업에서 '+restored.length+'건을 복원했어요.');
  }catch{err.textContent='복원하지 못했어요. 이 앱에서 내보낸 JSON 백업인지, 브라우저가 저장을 허용하는지 확인해 주세요.';err.hidden=false}
};
render();
