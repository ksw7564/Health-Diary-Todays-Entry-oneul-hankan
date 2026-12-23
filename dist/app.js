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
  const result={id:x.id,date:x.date,name:x.name.trim(),status:x.status,note:x.note,exercises:x.exercises.map(e=>{
    if(!e||typeof e.name!=='string'||!e.name.trim()||e.name.length>60||!Array.isArray(e.sets)||!e.sets.length||e.sets.length>30)throw new Error('invalid exercise');
    return {name:e.name.trim(),sets:e.sets.map(s=>{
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
  return x?{id:x.id,date:x.date,name:x.name,sample:!!x.sample,exercises:x.exercises.map(e=>({name:e.name,sets:e.sets.map(s=>({...s}))}))}:null;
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
let entries=[], selected=todayKey(), month=selected.slice(0,7), mode, draft, sourceHint, comparisonSource=null, historyContext='today';
let samplePreference=null;
function notice(s,bad=false){const el=$('notice');el.textContent=s;el.hidden=!s;el.classList.toggle('bad',bad)}
try{const saved=localStorage.getItem(key);if(saved)entries=parseBackup(saved)}catch{notice('저장된 기록을 읽지 못했어요. 백업 파일이 있다면 복원할 수 있어요.',true)}
try{const pref=localStorage.getItem('calendar-lift-show-samples-v2');if(pref==='yes'||pref==='no')samplePreference=pref==='yes'}catch{}
const showSamples=()=>samplePreference??true;
function save(list){
  localStorage.setItem(key,JSON.stringify({version:1,entries:list}));
  entries=list;
}
const allEntries=()=>showSamples()?[...entries,...samples]:entries;
const getById=id=>[...entries,...samples].find(x=>x.id===id);
const pastDone=()=>entries.filter(x=>x.status==='done'&&x.date<=todayKey()).slice().reverse().sort((a,b)=>b.date.localeCompare(a.date));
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
  $('toggleSamples').textContent=showSamples()?'예시 숨기기':'예시 보기';
  $('toggleSamples').setAttribute('aria-pressed',String(showSamples()));
  const prior=pastDone().find(x=>x.date<now)||(showSamples()?samples[0]:null);
  const isFuture=selected>now;
  const dayActions='<div class="day-actions">'+(isFuture?'':'<button class="primary" data-do="new">+ 운동 기록</button>')+(selected>=now?'<button class="quiet" data-do="plan">+ 일정 잡기</button>':'')+(selected===now?'<button class="quiet" data-do="history">지난 운동 불러오기</button>':'')+'</div>';
  $('dayBody').innerHTML=(items.length?items.map(card).join(''):'<div class="empty"><h3>'+ (isFuture?'예정된 운동이 없어요':'아직 운동 기록이 없어요')+'</h3><p>'+ (isFuture?'이 날짜에 할 운동을 미리 잡아둘 수 있어요.':'새로 기록하거나 달력에서 지난 운동을 열어보세요.')+'</p></div>')+dayActions+(prior&&(selected===now||!items.length)?'<button class="recent" data-do="jump" data-id="'+esc(prior.id)+'">최근 '+(prior.sample?'예시 ':'')+'운동 보기: '+esc(prior.name)+'</button>':'');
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
  const counts=groups.map(g=>Number(g.count));
  if(counts.some(n=>!Number.isInteger(n)||n<1||n>30)||counts.reduce((a,b)=>a+b,0)>30)throw new Error('set count');
  return groups.flatMap((g,i)=>Array.from({length:counts[i]},()=>({kg:g.kg===''?NaN:Number(g.kg),reps:g.reps===''?NaN:Number(g.reps)})));
}
function card(x){
  const type=x.sample?'예시':x.status==='plan'?(x.date<todayKey()?'놓친 예정':'예정'):'완료';
  const cl=x.sample?'sample-chip':x.status==='plan'?'plan-chip':'';
  const sets=x.exercises.reduce((s,e)=>s+e.sets.length,0);
  const details='<li class="detail-head"><span>종목</span><span>중량 · 횟수 · 세트</span></li>'+x.exercises.map(e=>{
    const comparison=comparisonMarkup(e,x.date,x.id,x.reference,!!x.sample);
    return '<li class="detail-row"><strong>'+esc(e.name)+'</strong><div class="sets-display"><span class="current-caption">'+(x.status==='plan'?'예정 기록':'이번 기록')+'</span>'+groupSets(e.sets).map(s=>'<span class="current-set">'+num.format(s.kg)+'kg · '+s.reps+'회 · '+s.count+'세트</span>').join('')+(comparison?'<div class="card-comparison">'+comparison+'</div>':'')+'</div></li>';
  }).join('');
  const actions=x.status==='plan'?btn('start',x.id,'오늘 운동 시작','primary'):btn('repeat',x.id,'이 운동으로 시작','primary');
  return '<article class="work"><div class="work-top"><h3>'+esc(x.name)+'</h3><span class="chip '+cl+'">'+type+'</span></div><p class="meta">'+x.exercises.length+'종목 · '+sets+'세트</p><ul class="detail-list">'+details+'</ul>'+(x.note?'<p class="work-note">'+esc(x.note)+'</p>':'')+'<div class="work-actions">'+actions+(!x.sample?btn('edit',x.id,'수정')+btn('delete',x.id,'삭제','quiet danger'):'')+'</div></article>';
}
function jumpMonth(delta){
  const d=dateObj(month+'-01');d.setMonth(d.getMonth()+delta);
  const s=dayKey(d);if(dateValid(s))setDate(s);
}
const blankEx=()=>({name:'',sets:[{kg:'',reps:''}]});
function openEditor(action,item,date=selected){
  mode=action;sourceHint='';comparisonSource=action==='repeat'?referenceSnapshot(item):((action==='edit'||action==='start')&&item?.reference?referenceSnapshot(item.reference):null);
  if(action==='repeat'||action==='start'){
    draft=repeat(item,todayKey());
    if(action==='start'){draft.id=item.id;draft.note=item.note}
    sourceHint=fmt.format(dateObj(item.date))+' '+item.name+'의 세트를 가져왔어요. 바뀐 숫자만 고치면 돼요.';
  }else if(action==='edit'){
    draft={...item,exercises:item.exercises.map(e=>({name:e.name,sets:e.sets.map(s=>({...s}))}))};
  }else{
    draft={id:uid(),date,status:action==='plan'?'plan':'done',name:'',note:'',exercises:[blankEx()]};
  }
  if(action==='edit'&&comparisonSource)sourceHint=fmt.format(dateObj(comparisonSource.date))+' '+comparisonSource.name+'에서 복제한 기록입니다.';
  $('editorKicker').textContent=draft.status==='plan'?'운동 계획':'운동 일지';
  $('editorTitle').textContent=action==='edit'?'운동 수정':draft.status==='plan'?'일정 잡기':action==='repeat'||action==='start'?'오늘 운동 기록':'새 운동 기록';
  $('saveWorkout').textContent=draft.status==='plan'?'일정 저장':'운동 저장';
  $('copiedHint').textContent=sourceHint;$('copiedHint').hidden=!sourceHint;
  $('editorHistory').hidden=!['new','repeat','plan'].includes(action);
  $('workName').value=draft.name;$('workDate').value=draft.date;$('workDate').min='1900-01-01';$('workDate').max=draft.status==='done'?todayKey():'2199-12-31';
  $('workNote').value=draft.note;$('formError').hidden=true;
  draft.exercises=draft.exercises.map(e=>({name:e.name,groups:groupSets(e.sets)}));
  renderEditor();$('editor').showModal();
}
const normalizeName=s=>String(s).trim().normalize('NFKC').toLowerCase().replace(/\s+/g,'');
function referenceRows(ex,date,id,source,example=false){
  const name=normalizeName(ex.name);if(!name||example)return [];
  const match=x=>x.exercises.find(e=>normalizeName(e.name)===name);
  const selected=source&&match(source)?{x:source,e:match(source),label:source.sample?'복제한 예시':'복제 원본'}:null;
  const actual=pastDone().find(x=>x.id!==id&&x.date<date&&match(x));
  const rows=[];
  if(selected)rows.push(selected);
  if(actual&&(!selected||actual.id!==selected.x.id))rows.push({x:actual,e:match(actual),label:'직전 기록'});
  if(!rows.length&&showSamples()){
    const sample=samples.find(x=>x.date<date&&match(x));
    if(sample)rows.push({x:sample,e:match(sample),label:'예시 비교'});
  }
  return rows;
}
function comparisonMarkup(ex,date,id,source,example=false){
  return referenceRows(ex,date,id,source,example).map(prev=>{
    const day=prev.x.date.slice(5).replace('-','/');
    const values=groupSets(prev.e.sets).map(g=>num.format(g.kg)+'kg · '+g.reps+'회 · '+g.count+'세트').join(' / ');
    return '<span class="compare-line"><span class="compare-date">'+prev.label+' '+day+'</span> <span>'+esc(values)+'</span></span>';
  }).join('');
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
$('workDate').addEventListener('change',()=>{if(draft)refreshComparison()});
function totalGroups(ex){return ex.groups.reduce((n,g)=>n+(Number(g.count)||0),0)}
function renderEditor(){
  const head='<div class="log-header"><span>종목</span><div class="log-cols"><span>중량(kg)</span><span>횟수</span><span>세트</span><span></span></div></div>';
  $('exerciseList').innerHTML=head+draft.exercises.map((e,i)=>{
    const total=totalGroups(e);
    const rows=e.groups.map((g,j)=>{
      const input=(field,label,mode,max,step,min)=>'<input class="log-number" aria-label="종목 '+(i+1)+' 묶음 '+(j+1)+' '+label+'" data-field="'+field+'" data-i="'+i+'" data-j="'+j+'" type="number" inputmode="'+mode+'" min="'+min+'" max="'+max+'" step="'+step+'" required value="'+esc(g[field])+'">';
      return '<div class="log-cols log-row">'+input('kg','중량','decimal',9999,'0.01',0)+input('reps','횟수','numeric',999,1,1)+input('count','세트','numeric',30,1,1)+'<button class="log-delete danger" data-edit="removeGroup" data-i="'+i+'" data-j="'+j+'" type="button" aria-label="종목 '+(i+1)+' 묶음 '+(j+1)+' 삭제"'+(e.groups.length===1?' disabled':'')+'>×</button></div>';
    }).join('');
    const previous=previousMarkup(e);
    return '<div class="log-exercise"><div class="log-left"><textarea class="log-name" data-field="name" data-i="'+i+'" maxlength="60" rows="2" required aria-label="종목 '+(i+1)+' 이름" placeholder="종목명">'+esc(e.name)+'</textarea><button class="log-action catalog-replace" type="button" data-catalog-row="'+i+'" aria-label="종목 '+(i+1)+' 그림으로 선택">그림 선택</button><button class="log-action danger" type="button" data-edit="removeEx" data-i="'+i+'" aria-label="종목 '+(i+1)+' 삭제"'+(draft.exercises.length===1?' disabled':'')+'>종목 삭제</button></div><div class="log-right">'+rows+'<div class="log-controls"><button class="log-action" type="button" data-edit="addSet" data-i="'+i+'"'+(total>=30?' disabled':'')+'>+ 다른 세트</button><button class="log-action" type="button" data-edit="copySet" data-i="'+i+'"'+(total>=30?' disabled':'')+'>+ 복사</button><button class="log-action" type="button" data-edit="split" data-i="'+i+'"'+(!e.groups.some(g=>Number(g.count)>1)?' disabled':'')+'>나누기</button></div><div class="log-previous" data-compare="'+i+'"'+(previous?'':' hidden')+'>'+previous+'</div></div></div>';
  }).join('');
  $('addExercise').disabled=draft.exercises.length>=30;
  $('catalogAdd').disabled=draft.exercises.length>=30&&!draft.exercises.some(e=>!e.name.trim());
}
$('exerciseList').addEventListener('input',e=>{
  const t=e.target,{field,i,j}=t.dataset;if(!field)return;
  if(field==='name'){draft.exercises[i].name=t.value;$('catalogAdd').disabled=draft.exercises.length>=30&&!draft.exercises.some(e=>!e.name.trim());refreshComparison()}
  else {
    const ex=draft.exercises[i];
    ex.groups[j][field]=t.value;
    const el=t.closest('.log-exercise');
    if(el){
      const total=totalGroups(ex);
      for(const button of el.querySelectorAll('[data-edit="addSet"],[data-edit="copySet"]'))button.disabled=total>=30;
      el.querySelector('[data-edit="split"]').disabled=!ex.groups.some(g=>Number(g.count)>1);
    }
  }
});
$('exerciseList').addEventListener('click',e=>{
  const picker=e.target.closest('[data-catalog-row]');if(picker){openCatalog(Number(picker.dataset.catalogRow));return;}
  const t=e.target.closest('[data-edit]');if(!t)return;
  const {edit,i,j}=t.dataset, ex=draft.exercises[i];
  if(edit==='removeEx'&&draft.exercises.length>1)draft.exercises.splice(Number(i),1);
  if(edit==='removeGroup'&&ex.groups.length>1)ex.groups.splice(Number(j),1);
  if(edit==='addSet'&&totalGroups(ex)<30)ex.groups.push({kg:'',reps:'',count:1});
  if(edit==='copySet'&&totalGroups(ex)<30){const last=ex.groups.at(-1);last.count=Math.max(1,Number(last.count)||1)+1}
  if(edit==='split'){
    const counts=ex.groups.map(g=>Number(g.count));
    if(counts.some(n=>!Number.isInteger(n)||n<1||n>30)||counts.reduce((a,b)=>a+b,0)>30){
      $('formError').textContent='종목별 세트 수를 1~30 사이로 맞춰 주세요.';$('formError').hidden=false;return;
    }
    ex.groups=ex.groups.flatMap((g,k)=>Array.from({length:counts[k]},()=>({kg:g.kg,reps:g.reps,count:1})));
  }
  $('formError').hidden=true;
  renderEditor();
  const selector=edit==='addSet'?'[data-field="kg"][data-i="'+i+'"][data-j="'+(ex.groups.length-1)+'"]':edit==='copySet'?'[data-field="count"][data-i="'+i+'"][data-j="'+(ex.groups.length-1)+'"]':edit==='split'?'[data-field="kg"][data-i="'+i+'"][data-j="0"]':'[data-field="name"][data-i="'+Math.min(Number(i),draft.exercises.length-1)+'"]';
  $('exerciseList').querySelector(selector)?.focus({preventScroll:true});
});
$('addExercise').onclick=()=>{if(draft.exercises.length<30){draft.exercises.push({name:'',groups:[{kg:'',reps:'',count:1}]});renderEditor();$('exerciseList').querySelector('[data-field="name"][data-i="'+(draft.exercises.length-1)+'"]').focus()}};
// The picture picker chooses a specific exercise, not a body-part label.
let catalogTarget=null, catalogGroup='가슴';
function openCatalog(target=null){
  if(!draft)return;
  catalogTarget=Number.isInteger(target)?target:null;
  if(catalogTarget!==null&&!draft.exercises[catalogTarget])return;
  if(catalogTarget===null&&draft.exercises.length>=30&&!draft.exercises.some(e=>!e.name.trim()))return;
  const match=catalogTarget!==null?ExerciseCatalog.items.find(e=>normalizeName(e.name)===normalizeName(draft.exercises[catalogTarget].name)):null;
  if(match)catalogGroup=match.group;
  $('catalogHint').textContent=catalogTarget===null?'부위를 고른 뒤 운동 그림을 누르면 정확한 종목이 추가됩니다.':'해당 종목의 이름만 바뀝니다. 입력한 중량·횟수·세트는 유지돼요.';
  renderCatalog();$('catalogDialog').showModal();
}
function renderCatalog(){
  $('catalogGroups').innerHTML=ExerciseCatalog.groups.map(g=>'<button type="button" aria-pressed="'+(g===catalogGroup)+'" class="catalog-filter" data-catalog-group="'+esc(g)+'">'+esc(g)+'</button>').join('');
  const selected=ExerciseCatalog.items.filter(e=>e.group===catalogGroup);
  const pending=selected.filter(e=>e.mode!=='reps').length;
  $('catalogCount').textContent=catalogGroup+' · '+selected.length+'종목'+(pending?' (시간·거리 기록 준비 중 '+pending+'종목)':'');
  $('catalogGrid').innerHTML=selected.map(e=>{
    const im=e.image;
    const art=im?'<span class="catalog-art catalog-photo" aria-hidden="true" style="background-image:url(./assets/exercises/'+im.file+');background-size:'+im.cols*100+'% '+im.rows*100+'%;background-position:'+(im.cols>1?im.col/(im.cols-1)*100:0)+'% '+(im.rows>1?im.row/(im.rows-1)*100:0)+'%"></span>':'<span class="catalog-art catalog-placeholder">그림 확인 중</span>';
    const pending=e.mode!=='reps';
    const detail=e.imageNote?'<span class="catalog-variant">'+esc(e.imageNote)+'</span>':'';
    const mode=pending?'<span class="catalog-mode">'+(e.mode==='distance'?'거리·시간 기록 준비 중':'시간 기록 준비 중')+'</span>':'';
    return '<button class="catalog-item'+(pending?' catalog-pending':'')+'" type="button" data-catalog-id="'+esc(e.id)+'"'+(pending?' disabled':'')+'>'+art+'<strong>'+esc(e.name)+'</strong><span class="catalog-equip">'+esc(e.equipment)+'</span>'+detail+mode+'</button>';
  }).join('');
  $('catalogGrid').scrollTop=0;
}
$('catalogAdd').onclick=()=>openCatalog();
$('catalogGroups').onclick=e=>{
  const t=e.target.closest('[data-catalog-group]');if(!t||!ExerciseCatalog.groups.includes(t.dataset.catalogGroup))return;
  catalogGroup=t.dataset.catalogGroup;renderCatalog();
  Array.from($('catalogGroups').querySelectorAll('button')).find(b=>b.dataset.catalogGroup===catalogGroup)?.focus({preventScroll:true});
};
$('catalogGrid').onclick=e=>{
  const t=e.target.closest('[data-catalog-id]');if(!t||!draft)return;
  const item=ExerciseCatalog.items.find(x=>x.id===t.dataset.catalogId);if(!item||item.mode!=='reps')return;
  let i=catalogTarget;
  if(i===null){i=draft.exercises.findIndex(x=>!x.name.trim());if(i<0){if(draft.exercises.length>=30)return;i=draft.exercises.length;draft.exercises.push({name:'',groups:[{kg:'',reps:'',count:1}]});}}
  if(!draft.exercises[i])return;
  draft.exercises[i].name=item.name;
  catalogTarget=null;$('catalogDialog').close();renderEditor();
  $('exerciseList').querySelector('[data-field="kg"][data-i="'+i+'"][data-j="0"]')?.focus({preventScroll:true});
};
$('workoutForm').onsubmit=e=>{
  e.preventDefault();
  const err=$('formError');
  try{
    const w=clean({...draft,reference:referenceSnapshot(comparisonSource),name:$('workName').value,date:$('workDate').value,note:$('workNote').value,exercises:draft.exercises.map(ex=>({name:ex.name,sets:expandGroups(ex.groups)}))});
    if(w.status==='done'&&w.date>todayKey())throw new Error('future completed');
    try{save([...entries.filter(x=>x.id!==w.id),w])}catch{err.textContent='이 브라우저에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.';err.hidden=false;return}
    $('editor').close();setDate(w.date);notice(w.status==='plan'?'운동 일정을 저장했어요.':'운동 기록을 저장했어요.');
    $('dayLabel').scrollIntoView({block:'nearest'});
  }catch{err.textContent='운동 이름, 날짜, 중량·횟수·세트를 확인해 주세요. 종목별 최대 30세트까지 기록할 수 있어요.';err.hidden=false}
};
$('dates').onclick=e=>{const t=e.target.closest('[data-date]');if(t&&!t.disabled){setDate(t.dataset.date);$('dates').querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});if(matchMedia('(max-width:740px)').matches)$('dayLabel').scrollIntoView({block:'nearest'});}};
$('prev').onclick=()=>jumpMonth(-1);$('next').onclick=()=>jumpMonth(1);
$('today').onclick=()=>setDate(todayKey());
$('heroAdd').onclick=()=>openEditor('new',null,todayKey());
$('heroHistory').onclick=()=>openHistory('today');
$('editorHistory').onclick=()=>openHistory('editor');
$('toggleSamples').onclick=()=>{
  samplePreference=!showSamples();
  try{localStorage.setItem('calendar-lift-show-samples-v2',samplePreference?'yes':'no')}catch{}
  render();
};
let historyLimit=5;
function openHistory(context){
  historyContext=context;historyLimit=5;
  $('historySearch').value='';
  $('historyHint').textContent=context==='editor'?'선택한 운동으로 현재 입력 내용을 교체합니다. 날짜와 계획 여부는 유지돼요.':'완료한 운동을 골라 오늘 운동으로 복제하세요. 원본 기록은 변하지 않아요.';
  $('historyExamples').checked=showSamples();
  renderHistory();
  $('historyDialog').showModal();
}
function renderHistory(){
  const q=$('historySearch').value.trim().toLowerCase();
  const matches=x=>(x.name+' '+x.date+' '+x.exercises.map(e=>e.name).join(' ')).toLowerCase().includes(q);
  const real=pastDone().filter(matches), demo=$('historyExamples').checked?samples.filter(matches):[];
  const list=(xs)=>xs.map(x=>{
    const n=x.exercises.reduce((sum,e)=>sum+e.sets.length,0);
    const names=x.exercises.map(e=>e.name).join(' · ');
    return '<div class="history-row"><div class="history-info"><span class="history-date">'+esc(x.date)+(x.sample?' · 예시':'')+'</span><strong>'+esc(x.name)+'</strong><span class="history-detail">'+x.exercises.length+'종목 · '+n+'세트 | '+esc(names)+'</span></div><button class="primary history-copy" type="button" data-history="'+esc(x.id)+'">'+(historyContext==='editor'?'복제로 교체':'복제')+'</button></div>';
  }).join('');
  const visible=real.slice(0,historyLimit);
  const remaining=real.length-visible.length;
  const scrollTop=$('historyList').scrollTop;
  $('historyList').innerHTML=(real.length?'<p class="history-count">최근순 · '+visible.length+' / '+real.length+'건</p>'+list(visible)+(remaining>0?'<button type="button" class="quiet history-more" id="historyMore">더 보기 · '+Math.min(10,remaining)+'건 ('+remaining+'건 남음)</button>':''):'<p class="history-empty">'+(q?'일치하는 실제 운동 기록이 없어요.':'저장한 실제 운동이 아직 없어요. 먼저 운동을 저장하면 다음부터 복제할 수 있어요.')+'</p>')+(demo.length?'<div class="history-demo-title">테스트용 예시 (실제 기록 아님)</div>'+list(demo):'');
  $('historyList').scrollTop=scrollTop;
}
$('historySearch').addEventListener('input',()=>{historyLimit=5;renderHistory();$('historyList').scrollTop=0;});
$('historyExamples').addEventListener('change',renderHistory);
$('historyList').onclick=e=>{
  if(e.target.closest('#historyMore')){const previous=historyLimit;historyLimit+=10;renderHistory();$('historyList').querySelectorAll('[data-history]')[previous]?.focus({preventScroll:true});return;}
  const t=e.target.closest('[data-history]');if(!t)return;
  const source=getById(t.dataset.history);if(!source||source.status!=='done')return;
  $('historyDialog').close();
  if(historyContext==='today')openEditor('repeat',source);
  else {
    comparisonSource=referenceSnapshot(source);
    draft.name=source.name;
    draft.exercises=source.exercises.map(e=>({name:e.name,groups:groupSets(e.sets)}));
    $('workName').value=source.name;$('workNote').value='';
    $('copiedHint').textContent=fmt.format(dateObj(source.date))+' '+source.name+'의 세트를 가져왔어요. 원본은 그대로 유지됩니다.';
    $('copiedHint').hidden=false;$('formError').hidden=true;
    renderEditor();
  }
};
$('dayBody').onclick=e=>{
  const t=e.target.closest('[data-do]');if(!t)return;
  const {do:action,id}=t.dataset,x=getById(id);
  if(action==='new'||action==='plan')openEditor(action,null);
  else if(action==='history')openHistory('today');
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
