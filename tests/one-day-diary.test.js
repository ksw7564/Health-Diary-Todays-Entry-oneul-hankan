const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=process.argv[2]||'dist';
const els=new Map(),store=new Map([['calendar-lift-seeded-v13-1','yes']]);let approve=true,writes=0;
const fake=id=>({id,value:'',hidden:false,disabled:false,innerHTML:'',textContent:'',open:false,classList:{toggle(){},add(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},scrollIntoView(){},focus(){}});
const document={getElementById(id){if(!els.has(id))els.set(id,fake(id));return els.get(id);},addEventListener(){},querySelectorAll(){return []}};
const ctx=vm.createContext({document,window:{},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,v)}},console,Date,Intl,JSON,Array,Set,Map,Math,Number,String,Boolean,globalThis:{},confirm:()=>approve});
for(const file of ['catalog.js','exercise-search.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const run=s=>vm.runInContext(s,ctx);
const clickDate=date=>els.get('dates').onclick({target:{closest:()=>({dataset:{date},disabled:false})}});
const submit=()=>els.get('workoutForm').onsubmit({preventDefault(){}});
const fill=(name,exercise='벤치프레스')=>{els.get('workName').value=name;run('draft.exercises=[{name:'+JSON.stringify(exercise)+',groups:[{kg:40,reps:10,count:3}]}]');};
const today=run('todayKey()'),yesterday=run('shift(todayKey(),-1)'),tomorrow=run('shift(todayKey(),1)');
clickDate(today);assert(els.get('editor').open);assert.equal(run('mode'),'new');assert.equal(els.get('workDate').value,today);
fill('가슴');submit();assert.equal(run('entries.length'),1);assert(!els.get('editor').open);
const id=run('entries[0].id');assert(!els.has('heroAdd')&&!els.has('heroHistory'));
clickDate(today);assert.equal(run('mode'),'edit');assert.equal(run('draft.id'),id);assert.equal(els.get('workName').value,'가슴');
run('draft.exercises.push({name:"랫 풀다운",groups:[{kg:35,reps:12,count:3}]})');submit();assert.equal(run('entries.length'),1);assert.equal(run('entries[0].exercises.length'),2);
clickDate(today);assert.equal(run('draft.id'),id);assert.equal(run('mode'),'edit');els.get('editor').close();
assert(!els.has('dayBody')&&!els.has('dayLabel'));
clickDate(yesterday);assert.equal(run('mode'),'new');assert.equal(els.get('routineSearchHint').hidden,false);assert(els.get('routineSuggestions').hidden);fill('하체','스쿼트');submit();assert.equal(run('entries.length'),2);
clickDate(yesterday);assert.equal(run('mode'),'edit');assert.equal(els.get('workDate').value,yesterday);const pastId=run('draft.id');els.get('workName').value='하체 수정';submit();assert.equal(run('diariesOn(shift(todayKey(),-1))[0].id'),pastId);
clickDate(tomorrow);assert.equal(run('draft.status'),'plan');fill('예정 운동','스쿼트');submit();assert.equal(run('diariesOn(shift(todayKey(),1))[0].status'),'plan');
clickDate(tomorrow);assert.equal(run('mode'),'edit');assert.equal(run('draft.status'),'plan');
els.get('workDate').value=today;const before=store.get('calendar-lift-v1');submit();assert.equal(store.get('calendar-lift-v1'),before);assert(!els.get('formError').hidden);assert(els.get('formError').textContent.includes('이미 운동 일지'));
els.get('editor').close();
// Completed past entries no longer expose an action that copies them into today.
clickDate(yesterday);assert(els.get('editorActions').innerHTML.includes('운동 삭제'));assert(!els.get('editorActions').innerHTML.includes('이 운동으로 시작'));assert(!els.get('editorActions').innerHTML.includes('start-plan'));
const unchanged=store.get('calendar-lift-v1');els.get('editorActions').onclick({target:{closest:()=>({dataset:{editorAction:'repeat'}})}});assert.equal(run('draft.id'),pastId);assert.equal(store.get('calendar-lift-v1'),unchanged);
run('startPlannedWorkoutToday(getById('+JSON.stringify(pastId)+'))');assert.equal(run('draft.id'),pastId);els.get('editor').close();
// Moving/starting an actual plan still works via its own action; when today has a diary, append only missing planned exercises.
clickDate(tomorrow);assert(els.get('editorActions').innerHTML.includes('오늘 운동 시작'));els.get('editorActions').onclick({target:{closest:()=>({dataset:{editorAction:'start-plan'}})}});assert.equal(run('draft.id'),id);assert.equal(run('draft.exercises.length'),3);submit();assert.equal(run('diariesOn(todayKey()).length'),1);assert.equal(run('diariesOn(todayKey())[0].exercises[0].sets[0].kg'),40);assert.equal(run('diariesOn(todayKey())[0].exercises[2].name'),'스쿼트');assert.equal(run('diariesOn(shift(todayKey(),1))[0].status'),'plan');
// A stale form or manual date change cannot insert another diary.
run('openEditor("new",null,todayKey())');fill('duplicate');const pre=store.get('calendar-lift-v1');submit();assert.equal(store.get('calendar-lift-v1'),pre);assert(els.get('formError').textContent.includes('이미 운동 일지'));els.get('editor').close();
// Old backups can still be read. Old duplicates merge only on explicit confirmation and Save.
run('save([...entries,{id:"legacy",date:todayKey(),name:"옛 중복",status:"done",note:"옛 메모",exercises:[{name:"덤벨 컬",sets:[{kg:8,reps:12}]}]}])');
const legacy=store.get('calendar-lift-v1');
clickDate(today);assert(!els.get('editor').open);assert(els.get('legacyDialog').open);assert(els.get('legacyList').innerHTML.includes('data-do="merge"'));assert(!els.get('legacyList').innerHTML.includes('이 운동으로 시작'));
approve=false;run('openLegacyMerge(todayKey())');assert.equal(store.get('calendar-lift-v1'),legacy);
approve=true;run('openLegacyMerge(todayKey())');assert(els.get('editor').open);assert.equal(run('mergeIds.length'),2);assert.equal(els.get('workDate').readOnly,true);assert.equal(run('draft.exercises.length'),4);els.get('editor').close();assert.equal(store.get('calendar-lift-v1'),legacy);
run('openLegacyMerge(todayKey())');submit();assert.equal(run('diariesOn(todayKey()).length'),1);assert.equal(run('diariesOn(todayKey())[0].exercises.length'),4);assert(run('diariesOn(todayKey())[0].note.includes("옛 메모")'));assert.equal(run('getById("legacy")'),undefined);
assert.equal(run('new Set(entries.map(x=>x.date)).size'),run('entries.length'));
// Mixed status cannot be considered completed just to merge, nor can references be silently erased.
run('save([...entries,{id:"plan-conflict",date:todayKey(),name:"예정",status:"plan",note:"",exercises:[{name:"벤치프레스",sets:[{kg:10,reps:1}]}]}])');
assert.equal(run('mergeCandidate(diariesOn(todayKey()))'),null);const mixed=store.get('calendar-lift-v1');run('openLegacyMerge(todayKey())');assert.equal(store.get('calendar-lift-v1'),mixed);
console.log('PASS one-day diary: actual date clicks, new/edit old and today, same ID repeated save, future plan, collision protection, routine append, legacy confirmed merge preserving records and notes.');

const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),css=fs.readFileSync(path.join(root,'app.css'),'utf8'),js=fs.readFileSync(path.join(root,'app.js'),'utf8');
assert(!/heroAdd|heroHistory|hero-actions|hero-button|class="hero"/.test(html));
assert(!/heroAdd|heroHistory|historyContext|data-do="history"|이 운동으로 시작|repeatIntoToday|data-editor-action="repeat"|data-do="repeat"/.test(js));
assert(!/\.hero(?:-actions|-button)?\b/.test(css));
assert(html.indexOf('class="card calendar"')<html.indexOf('id="notice"'));
assert(html.indexOf('class="legend"')<html.indexOf('class="analysis-actions"'));
assert(html.includes('id="catalogAdd"'));assert(!/editorHistory|historyDialog|historySearch|historyList|catalog-replace|data-catalog-row/.test(html+js+css));assert(!/openHistory|renderHistory|historyLimit/.test(js));assert(!/dayBody|dayLabel|class="card day"/.test(html));assert(!/dayBody|dayLabel|day-actions/.test(js));assert(!/\.day-actions|\.recent\b|\.layout\b/.test(css));
console.log('PASS calendar-first: no header buttons, dead CSS/JS or main history action; title recommendations remain; legend precedes feedback and analysis.');

// Zero-record date and direct plan-to-completed change: no second home card, no write until submit.
els.get('legacyDialog').close();run('save(entries.filter(x=>x.date!==todayKey()))');
const clickAction=action=>els.get('editorActions').onclick({target:{closest:()=>({dataset:{editorAction:action}})}});
clickDate(today);assert(els.get('editorActions').innerHTML.includes('일정으로 기록'));
clickAction('toggle-plan');assert.equal(run('draft.status'),'plan');fill('오늘 예정');els.get('workNote').value='계획 메모';submit();
const planId=run('diariesOn(todayKey())[0].id');
clickDate(today);assert(els.get('editorActions').innerHTML.includes('운동 시작'));assert.equal(run('draft.status'),'plan');const savedPlan=store.get('calendar-lift-v1');
clickAction('toggle-plan');assert.equal(run('draft.status'),'done');assert.equal(els.get('saveWorkout').textContent,'운동 저장');assert.equal(store.get('calendar-lift-v1'),savedPlan);
els.get('workNote').value='실제 운동 메모';submit();assert.equal(run('diariesOn(todayKey())[0].id'),planId);assert.equal(run('diariesOn(todayKey())[0].status'),'done');assert.equal(run('diariesOn(todayKey())[0].note'),'실제 운동 메모');
clickDate(today);assert(els.get('exerciseList').innerHTML.includes('data-editor-progress'));assert(els.get('editorActions').innerHTML.includes('운동 삭제'));approve=false;clickAction('delete');assert.equal(run('diariesOn(todayKey()).length'),1);approve=true;clickAction('delete');assert.equal(run('diariesOn(todayKey()).length'),0);assert(!els.get('editor').open);
// Graph point jumps directly to editor, not old home pane.
run('openProgress()');els.get('progressDetail').onclick({target:{closest:s=>s==='[data-progress-jump]'?{dataset:{progressJump:yesterday}}:null}});assert(els.get('editor').open);assert.equal(els.get('workDate').value,yesterday);els.get('editor').close();
// Title-based prior-workout selection is the single entry point; protect draft inputs.
clickDate(today);fill('하체','스쿼트');els.get('workNote').value='임시 메모';els.get('workName').oninput();const unsaved=store.get('calendar-lift-v1');
assert(els.get('routineSuggestions').innerHTML.includes(pastId));assert(!els.get('routineSuggestions').hidden);
const selectRoutine=()=>els.get('routineSuggestions').onclick({target:{closest:s=>s==='[data-routine-id]'?{dataset:{routineId:pastId}}:null}});
approve=false;selectRoutine();assert.equal(els.get('workNote').value,'임시 메모');assert.equal(run('draft.exercises[0].name'),'스쿼트');assert(!els.get('routineSuggestions').hidden);
approve=true;selectRoutine();assert(els.get('routineSuggestions').hidden);assert.equal(els.get('workDate').value,today);assert.equal(store.get('calendar-lift-v1'),unsaved);
assert(!els.get('exerciseList').innerHTML.includes('그림 선택'));assert(!els.get('exerciseList').innerHTML.includes('catalog-row'));
run('openCatalog()');assert(els.get('catalogDialog').open);assert.equal(run('catalogTarget'),null);
console.log('PASS simplified editor: single title lookup, protected copying, shared catalog, no redundant buttons or handlers.');

// Exact comparison and compact editor controls: copy snapshot is not mutated.
assert(!/copySet|\+ 복사/.test(js));assert(!/log-hint/.test(html+css));
assert(html.includes('제목으로 지난 운동을 찾아 불러올 수 있어요.'));
run('save([])');
run('save([{id:"copy",date:shift(todayKey(),-8),name:"가슴",status:"done",note:"",exercises:[{name:"벤치프레스",sets:[{kg:40,reps:10},{kg:40,reps:10},{kg:40,reps:10}]}]},{id:"last",date:shift(todayKey(),-1),name:"가슴",status:"done",note:"",exercises:[{name:"벤치프레스",sets:[{kg:40,reps:10}]},{name:"벤치 프레스",sets:[{kg:40,reps:10},{kg:40,reps:10}]}]}])');
const original=store.get('calendar-lift-v1');
const compare=()=>run('comparisonMarkup({name:"벤치프레스"},todayKey(),"new",referenceSnapshot(getById("copy")))');
let comp=compare();assert(comp.includes('compare-combined'));assert(comp.includes('복제 ')&&comp.includes('직전 '));assert.equal((comp.match(/40kg · 10회 · 3세트/g)||[]).length,1);
assert.equal(run('referenceRows({name:"벤치프레스"},todayKey(),"new",referenceSnapshot(getById("copy")))[1].exercises.length'),2);
run('entries.find(x=>x.id==="last").exercises[1].sets[1].kg=45');
comp=compare();assert(!comp.includes('compare-combined'));assert(comp.includes('복제 원본')&&comp.includes('직전 기록')&&comp.includes('45kg'));assert.equal(store.get('calendar-lift-v1'),original);
run('entries=entries.filter(x=>x.id==="copy")');
comp=compare();assert(comp.includes('복제·직전')&&comp.includes('compare-combined'));
run('entries=[{id:"cardio-source",date:shift(todayKey(),-5),status:"done",exercises:[{name:"러닝머신",cardio:{id:"treadmill-run",seconds:1800,meters:3000,calories:0}}]},{id:"cardio-last",date:shift(todayKey(),-1),status:"done",exercises:[{name:"러닝머신",cardio:{id:"treadmill-run",seconds:1800,meters:3000}}]}]');
const cardioCompare=()=>run('comparisonMarkup({name:"러닝머신",cardio:{id:"treadmill-run"}},todayKey(),"new",referenceSnapshot(getById("cardio-source")))');
assert(!cardioCompare().includes('compare-combined'));run('entries[1].exercises[0].cardio.calories=0');assert(cardioCompare().includes('compare-combined'));
run('openEditor("new",null,todayKey());draft.exercises=[{name:"벤치프레스",groups:[{kg:40,reps:10,count:3}]},{name:"스쿼트",groups:[{kg:50,reps:8,count:1}]}];renderEditor()');
const clickEdit=(edit,i=0,j=0)=>els.get('exerciseList').onclick({target:{closest:s=>s==='[data-edit]'?{dataset:{edit,i:String(i),j:String(j)}}:null}});
assert(els.get('exerciseList').innerHTML.includes('세트 나누기'));assert(els.get('exerciseList').innerHTML.includes('exercise-remove'));assert(!els.get('exerciseList').innerHTML.includes('>종목 삭제<'));
clickEdit('copySet');assert.equal(run('draft.exercises[0].groups[0].count'),3);
clickEdit('split');assert.equal(run('draft.exercises[0].groups.length'),3);assert.equal(run('totalGroups(draft.exercises[0])'),3);assert(run('draft.exercises[0].groups.every(g=>g.kg===40&&g.reps===10&&g.count===1)'));
clickEdit('addSet');assert.equal(run('draft.exercises[0].groups.length'),4);assert.equal(run('draft.exercises[0].groups[3].kg'),'');
clickEdit('removeEx',1);assert.equal(run('draft.exercises.length'),1);clickEdit('removeEx',0);assert.equal(run('draft.exercises.length'),1);
console.log('PASS compact editor: exact weight/cardio comparison, multiple matching blocks, missing vs zero, no duplicate metrics, no copy handler, split/add/delete and preserved storage.');

// Soft wrapping changes visual presentation only; resize grows and shrinks without changing the name.
assert(css.includes('word-break:keep-all'));assert(/\.log-name\{[^}]*word-break:keep-all/.test(css));
assert(els.get('exerciseList').innerHTML.includes('wrap="soft"'));
const simulated={style:{},offsetWidth:96,offsetHeight:48,clientHeight:46,scrollHeight:72,value:'케이블 푸쉬다운'};
ctx.simulated=simulated;run('fitExerciseName(simulated)');assert.equal(simulated.style.height,'74px');assert.equal(simulated.value,'케이블 푸쉬다운');
simulated.scrollHeight=32;run('fitExerciseName(simulated)');assert.equal(simulated.style.height,'48px');
console.log('PASS exercise name wrapping: soft wrap, fit height and unchanged original name.');

// Approved layout and addition flow: retain one blank editable row and preserve existing input.
const cardHtml=els.get('exerciseList').innerHTML;
assert(cardHtml.indexOf('log-exercise-head')<cardHtml.indexOf('log-labels'));
assert(cardHtml.indexOf('log-name')<cardHtml.indexOf('data-field="kg"'));
assert(!/log-left|log-right|log-header|cardio-lifting-labels/.test(js+css));
assert(html.indexOf('id="exerciseList"')<html.indexOf('id="addExercise"'));
assert(html.indexOf('id="exerciseList"')<html.indexOf('id="catalogAdd"'));
assert(html.includes('<span>이름 검색</span>')&&html.includes('<span>그림 선택</span>'));
run('openEditor("new",null,todayKey());');
els.get('addExercise').onclick();els.get('addExercise').onclick();assert.equal(run('draft.exercises.length'),1);
run('draft.exercises[0].name="벤치프레스";draft.exercises[0].groups[0]={kg:40,reps:10,count:3};renderEditor()');
els.get('addExercise').onclick();assert.equal(run('draft.exercises.length'),2);els.get('addExercise').onclick();assert.equal(run('draft.exercises.length'),2);
assert.equal(run('draft.exercises[0].groups[0].kg'),40);
run('draft.exercises=Array.from({length:30},(_,i)=>({name:i===29?"":"스쿼트",groups:[{kg:40,reps:10,count:1}]}));renderEditor()');
assert(!els.get('addExercise').disabled&&!els.get('catalogAdd').disabled);els.get('addExercise').onclick();assert.equal(run('draft.exercises.length'),30);run('draft.exercises[29].name="스쿼트";updateExerciseAddButtons()');assert(els.get('addExercise').disabled&&els.get('catalogAdd').disabled);
const logo=fs.readFileSync(path.join(root,'assets/oneul-hankan-icon.svg'),'utf8');assert(html.includes('assets/oneul-hankan-icon.svg'));assert(logo.includes('M24,23H84')&&logo.includes('M29,63H79'));
console.log('PASS selected exercise header layout, equal bottom add controls, blank reuse, 30-exercise cap, logo asset.');
