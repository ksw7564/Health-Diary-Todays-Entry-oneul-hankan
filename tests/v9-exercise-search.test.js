/* Offline regression tests: no personal data, browser or network. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const base=process.argv[2]||'dist';let el=new Map(),saved=null;
const fake=id=>({id,value:'',checked:true,hidden:false,disabled:false,scrollTop:0,innerHTML:'',textContent:'',classList:{toggle(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){},close(){},scrollIntoView(){},focus(){}});
const document={getElementById(id){if(!el.has(id))el.set(id,fake(id));return el.get(id)},addEventListener(){}};
const ctx=vm.createContext({document,localStorage:{getItem(k){return k==='calendar-lift-v1'?saved:null},setItem(k,v){if(k==='calendar-lift-v1')saved=v}},console,Date,Intl,JSON,Array,Set,Math,Number,String,Boolean,globalThis:{},confirm:()=>true});
for(const file of ['catalog.js','exercise-search.js','app.js'])vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),ctx);
const E=vm.runInContext('ExerciseCatalog.items',ctx),S=vm.runInContext('ExerciseSearch',ctx);
assert.equal(E.length,242);assert(E.every(x=>x.englishName&&x.image));assert.equal(S.search(E,'벤치 프레스')[0].item.name,'벤치프레스');assert.equal(S.search(E,'bench press')[0].item.name,'벤치프레스');assert.equal(S.search(E,'벤치프래스')[0].item.name,'벤치프레스');assert.equal(S.search(E,'밴치 프래스')[0].item.name,'벤치프레스');assert.equal(S.search(E,'bnech pres')[0].item.name,'벤치프레스');assert.equal(S.search(E,'벤프')[0].item.name,'벤치프레스');assert.equal(S.search(E,'RDL')[0].item.name,'루마니안 데드리프트');assert.equal(S.search(E,'사레레')[0].item.name,'사이드 레터럴 레이즈');assert.equal(S.search(E,'ㅂㅊㅍㄹㅅ')[0].item.name,'벤치프레스');assert.equal(S.search(E,'zzzzzyyy').length,0);
assert(S.hasExact(E,'벤치 프레스'));assert(S.hasExact(E,'bench press'));
const custom={id:'custom-test-1',name:'테스트 케이블 운동',group:'등',equipment:'케이블',aliases:['test cable','테케']};
let c=S.cleanCustoms([custom]);assert.equal(c[0].mode,'reps');assert.equal(S.search([...E,...c],'테케')[0].item.id,custom.id);assert.throws(()=>S.cleanCustoms([custom,custom]));
// Simulate selecting an existing and a custom item.
vm.runInContext("draft={id:'mock',date:todayKey(),exercises:[{name:'벤치프레스',groups:[{kg:40,reps:10,count:3}]}]};catalogTarget=0;chooseCatalogItem(ExerciseCatalog.items.find(x=>x.name==='덤벨 벤치프레스'))",ctx);
let draft=vm.runInContext('draft',ctx);assert.equal(draft.exercises[0].name,'덤벨 벤치프레스');assert.equal(draft.exercises[0].groups[0].kg,40);assert.equal(draft.exercises[0].groups[0].count,3);
el.get('customName')||document.getElementById('customName');
document.getElementById('customName').value=custom.name;document.getElementById('customGroup').value='등';document.getElementById('customEquipment').value='케이블';document.getElementById('customAliases').value='test cable,테케';document.getElementById('customExerciseForm').onsubmit({preventDefault(){}});
let persisted=JSON.parse(saved);assert.equal(persisted.customExercises.length,1);assert.equal(persisted.customExercises[0].name,custom.name);assert.equal(vm.runInContext('draft.exercises[1].name',ctx),custom.name);
assert.equal(S.search(vm.runInContext('catalogItems()',ctx),'test cable')[0].item.name,custom.name);
assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('parseBackup(JSON.stringify({version:1,entries:[]}))',ctx))),[]);
vm.runInContext("catalogGroup='내 운동';catalogQuery='테케';renderCatalog();",ctx);assert(el.get('catalogGrid').innerHTML.includes('테스트 케이블 운동'));
assert.equal(S.cleanCustoms(persisted.customExercises)[0].name,custom.name);
console.log('PASS 242 English/aliases, Korean+English typos, initials, no results, duplicate rejection, custom persistence and search, selected set preservation, v1 backup compatibility.');
// v9.1: inline autocomplete includes the corresponding image and name.
vm.runInContext("draft={id:'thumb-test',date:todayKey(),exercises:[{name:'벤치',groups:[{kg:40,reps:10,count:3}]}]};renderInlineSuggestions(0);",ctx);
const thumbHtml=el.get("inline-suggestions-0").innerHTML;assert(thumbHtml.includes("inline-thumb"));assert(thumbHtml.includes("assets/exercises/chest-1.webp"));assert(thumbHtml.includes("벤치프레스"));assert(!thumbHtml.includes("플랫 벤치"));console.log("PASS inline image thumbnails and exercise name display.");
// v9.2: preview is independent from selecting, and preserves the recorded set.
const id=E.find(x=>x.name==='벤치프레스').id;
assert(thumbHtml.includes('data-inline-zoom="'+id+'"'));
assert(thumbHtml.includes('data-inline-pick="'+id+'"'));
vm.runInContext('openExerciseZoom('+JSON.stringify(id)+',0)',ctx);
assert.equal(el.get('exerciseZoomTitle').textContent,'벤치프레스');
assert.equal(vm.runInContext('draft.exercises[0].name',ctx),'벤치');
el.get('exerciseZoomChoose').onclick();
assert.equal(vm.runInContext('draft.exercises[0].name',ctx),'벤치프레스');
assert.equal(vm.runInContext('draft.exercises[0].groups[0].kg',ctx),40);
assert.equal(vm.runInContext('draft.exercises[0].groups[0].reps',ctx),10);
assert.equal(vm.runInContext('draft.exercises[0].groups[0].count',ctx),3);
const css=fs.readFileSync(path.join(base,'app.css'),'utf8');
assert(css.includes('grid-template-columns:144px minmax(0,1fr)'));
assert(css.includes('grid-template-columns:120px minmax(0,1fr)'));
console.log('PASS larger responsive thumbnails, independent preview, selection preserves sets.');

// v9.3: disambiguate Row from Low/Hollow and preserve the old pushdown names.
const qr=S.search(E,'로우'), er=S.search(E,'row');
assert.equal(qr.length,17);assert.equal(er.length,17);
for(const row of [...qr,...er])assert(/\brow\b/i.test(row.item.englishName));
assert(!qr.some(r=>r.item.id==='rope-pushdown'||r.item.id==='cable-pushdown'));
assert.equal(S.search(E,'로우 풀리')[0].item.id,'cable-fly-low-to-high');
assert.equal(S.search(E,'할로우 락')[0].item.id,'hollow-body-rock');
assert.equal(S.search(E,'케이블 푸시다운')[0].item.name,'케이블 푸쉬다운');
assert.equal(S.search(E,'로프 푸시다운')[0].item.name,'케이블 푸쉬다운(로프)');
assert.equal(S.search(E,'rope pushdown')[0].item.id,'rope-pushdown');
assert.equal(S.search(E,'케이블 푸쉬다운')[0].item.id,'cable-pushdown');
assert.equal(vm.runInContext("canonicalExerciseName('케이블 푸시다운')",ctx),'케이블 푸쉬다운');
assert.equal(vm.runInContext("canonicalExerciseName('로프 푸시다운')",ctx),'케이블 푸쉬다운(로프)');
assert.notEqual(vm.runInContext("normalizeName('케이블 푸시다운')",ctx),vm.runInContext("normalizeName('로프 푸시다운')",ctx));
// Simulate Korean IME: a partial query then the completed composition.
vm.runInContext("draft.exercises[0].name='로';renderInlineSuggestions(0);",ctx);
const partial=el.get('inline-suggestions-0').innerHTML;assert(partial.includes('rope-pushdown'));
el.get('exerciseList').oncompositionend({target:{dataset:{field:'name',i:'0'},value:'로우'}});
let finalRows=el.get('inline-suggestions-0').innerHTML;
assert(finalRows.includes('시티드 로우')&&!finalRows.includes('푸쉬다운')&&!finalRows.includes('로우 풀리'));
vm.runInContext("catalogGroup='전체';catalogQuery='로우';renderCatalog();",ctx);
assert.equal(el.get('catalogCount').textContent,'검색 결과 · 17종목');
assert(!el.get('catalogGrid').innerHTML.includes('푸쉬다운'));
console.log('PASS exact Korean/English row, partial IME refresh, full names, canonical labels and separate historical identities.');

// v9.4: native Korean IME sends input events while still composing. Update immediately.
const inlineInput=document.getElementById('exerciseList').oninput;
inlineInput({target:{dataset:{field:'name',i:'0'},value:'로'},isComposing:true});
assert(el.get('inline-suggestions-0').innerHTML.includes('rope-pushdown'));
inlineInput({target:{dataset:{field:'name',i:'0'},value:'로우'},isComposing:true});
assert(el.get('inline-suggestions-0').innerHTML.includes('시티드 로우'));
assert(!el.get('inline-suggestions-0').innerHTML.includes('푸쉬다운'));
assert(el.get('inline-suggestions-0').innerHTML.includes('전체 결과 보기 (17종목)'));
inlineInput({target:{dataset:{field:'name',i:'0'},value:'로우'},isComposing:false});
el.get('exerciseList').oncompositionend({target:{dataset:{field:'name',i:'0'},value:'로우'}});
assert.equal(vm.runInContext('draft.exercises[0].name',ctx),'로우');
assert(!el.get('inline-suggestions-0').innerHTML.includes('푸쉬다운'));
const galleryInput=el.get('catalogSearch');
galleryInput.value='로';galleryInput.oninput({isComposing:true});
assert(el.get('catalogGrid').innerHTML.includes('케이블 푸쉬다운(로프)'));
galleryInput.value='로우';galleryInput.oninput({isComposing:true});
assert.equal(el.get('catalogCount').textContent,'검색 결과 · 17종목');
assert(!el.get('catalogGrid').innerHTML.includes('푸쉬다운'));
galleryInput.oncompositionend({isComposing:false});
assert.equal(el.get('catalogCount').textContent,'검색 결과 · 17종목');
// Arrow and escape events while an IME owns the keyboard must not be hijacked by autocomplete.
let prevented=false;
el.get('exerciseList').onkeydown({target:{dataset:{field:'name',i:'0'}},isComposing:true,key:'Escape',preventDefault(){prevented=true},stopPropagation(){prevented=true}});
assert(!prevented);
console.log('PASS immediate composing input updates in both search fields, composition end and native keyboard handling.');

// v9.5: name-driven routine lookup, not a date query or global frequency ranking.
vm.runInContext(`
mode='new';draft={id:'new-routine',date:todayKey(),status:'done',name:'',exercises:[{name:'',groups:[{kg:'',reps:'',count:1}]}]};
const mockRoutine=(id,offset,name,status='done',kg=50)=>({id,date:shift(todayKey(),offset),name,status,note:'',exercises:[{name:'스쿼트',sets:[{kg,reps:8},{kg,reps:8},{kg,reps:8}]}]});
entries=[mockRoutine('older',-10,'하체 A'),mockRoutine('newer',-2,'하체 A','done',70),mockRoutine('different',-1,'가슴'),mockRoutine('planned',0,'하체 예정','plan'),mockRoutine('same-date',-2,'하체 B','done',60),mockRoutine('new-routine',-1,'하체 자기 자신')];
samplePreference=true;
$('workName').value='하체';$('workDate').value=todayKey();$('workNote').value='';
`,ctx);
let matching=vm.runInContext("routineMatches('하체',todayKey(),'new-routine')",ctx);
assert.deepEqual(Array.from(matching.real.map(x=>x.id)),['same-date','newer','older']);
assert.equal(matching.demo.length,1);
assert.equal(vm.runInContext("routineMatches('하체',shift(todayKey(),-3),'new-routine').real.length",ctx),1);
assert.equal(vm.runInContext("routineMatches('하체 A',todayKey(),'new-routine').real.length",ctx),2);
assert.equal(vm.runInContext("routineMatches('가슴',todayKey(),'new-routine').real.length",ctx),1);
el.get('workName').oninput({isComposing:true});
const routineHtml=el.get('routineSuggestions').innerHTML;
assert(routineHtml.includes('data-routine-id="newer"')&&routineHtml.includes('data-routine-id="older"'));
assert(routineHtml.indexOf('data-routine-id="same-date"')<routineHtml.indexOf('data-routine-id="newer"'));
assert(routineHtml.includes('테스트용 예시')&&!routineHtml.includes('하체 예정'));
vm.runInContext("samplePreference=false;renderRoutineSuggestions();",ctx);
assert(!el.get('routineSuggestions').innerHTML.includes('테스트용 예시'));
vm.runInContext("samplePreference=true;entries.push(...Array.from({length:12},(_,i)=>mockRoutine('extra-'+i,-20-i,'하체 C')));renderRoutineSuggestions();",ctx);
assert.equal((el.get('routineSuggestions').innerHTML.match(/data-routine-id=/g)||[]).length,5);
assert(!el.get('routineSuggestions').innerHTML.includes('data-routine-id="extra-11"'));
assert(!el.get('routineSuggestions').innerHTML.includes('테스트용 예시'));
assert(!el.get('routineSuggestions').innerHTML.includes('routineMore'));
// Exact matches, even older, outrank longer titles; equal names are newest first.
vm.runInContext("entries.push(mockRoutine('exact-old',-15,'하체'),mockRoutine('exact-new',-5,'하체'),mockRoutine('contains-new',-1,'전신 하체'));$('workName').value='하체';renderRoutineSuggestions();",ctx);
const ranked=vm.runInContext("routineMatches('하체',todayKey(),'new-routine').real",ctx);
assert.deepEqual(Array.from(ranked.slice(0,2).map(x=>x.id)),['exact-new','exact-old']);
assert(ranked.findIndex(x=>x.id==='older')<ranked.findIndex(x=>x.id==='contains-new'));
const rankedHtml=el.get('routineSuggestions').innerHTML;
assert.equal((rankedHtml.match(/data-routine-id=/g)||[]).length,5);
assert(rankedHtml.indexOf('data-routine-id="exact-new"')<rankedHtml.indexOf('data-routine-id="exact-old"'));
assert(rankedHtml.indexOf('data-routine-id="exact-old"')<rankedHtml.indexOf('data-routine-id="newer"'));
assert(!rankedHtml.includes('data-routine-id="contains-new"'));
const beforeDate=el.get('workDate').value;
el.get('routineSuggestions').onclick({target:{closest(sel){return sel==='[data-routine-id]'?{dataset:{routineId:'newer'}}:null}}});
assert.equal(el.get('workName').value,'하체 A');
assert.equal(el.get('workDate').value,beforeDate);
assert.equal(vm.runInContext('draft.id',ctx),'new-routine');
assert.equal(vm.runInContext('draft.exercises[0].groups[0].kg',ctx),70);
assert.equal(vm.runInContext('draft.exercises[0].groups[0].count',ctx),3);
assert.equal(vm.runInContext('comparisonSource.id',ctx),'newer');
assert.equal(el.get('routineSuggestions').hidden,true);
vm.runInContext("draft.exercises[0].groups[0].kg=80",ctx);
assert.equal(vm.runInContext("getById('newer').exercises[0].sets[0].kg",ctx),70);
vm.runInContext("mode='plan';draft.status='plan';applyHistoryToDraft(getById('older'));",ctx);
assert.equal(vm.runInContext('draft.status',ctx),'plan');
console.log('PASS contextual routine lookup, duplicate titles, dates and plans, examples, five-result cap, relevance ranking, independent copy and original comparison.');

(async()=>{
 const imp=document.getElementById('importFile');
 const before=JSON.parse(saved);
 const f=raw=>({size:raw.length,text:async()=>raw});
 // An older backup lacking customExercises must not discard the user's dictionary.
 await imp.onchange({target:{files:[f(JSON.stringify({version:1,entries:[]}))],value:''}});
 assert.equal(JSON.parse(saved).customExercises.length,before.customExercises.length);
 // Current format restores the explicit dictionary.
 await imp.onchange({target:{files:[f(JSON.stringify({version:1,entries:[],customExercises:[]}))],value:''}});
 assert.equal(JSON.parse(saved).customExercises.length,0);
 await imp.onchange({target:{files:[f(JSON.stringify({version:1,entries:[],customExercises:before.customExercises}))],value:''}});
 assert.equal(JSON.parse(saved).customExercises[0].name,custom.name);
 const valid=saved;
 await imp.onchange({target:{files:[f(JSON.stringify({version:1,entries:[],customExercises:[{id:'malformed'}]}))],value:''}});
 assert.equal(saved,valid);
 console.log('PASS v1 legacy backup preserves dictionary, current backup restores dictionary, malformed import leaves stored data unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;});

