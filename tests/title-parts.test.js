const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=process.argv[2]||'dist';
const els=new Map(),store=new Map([['calendar-lift-seeded-v13-1','yes']]);
let writes=0,approve=true;
const fake=id=>({id,value:'',hidden:false,disabled:false,innerHTML:'',textContent:'',open:false,classList:{toggle(){},add(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},scrollIntoView(){},focus(){}});
const document={getElementById(id){if(!els.has(id))els.set(id,fake(id));return els.get(id)},addEventListener(){},querySelectorAll(){return []}};
const ctx=vm.createContext({document,window:{},localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){writes++;store.set(k,v)}},console,Date,Intl,JSON,Array,Set,Map,Math,Number,String,Boolean,globalThis:{},confirm:()=>approve});
for(const file of ['catalog.js','exercise-search.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const run=s=>vm.runInContext(s,ctx),get=id=>document.getElementById(id);
const title=(value,selected)=>run('titleWithParts('+JSON.stringify(value)+','+JSON.stringify(selected)+')');
assert.equal(title('', ['가슴','삼두']),'가슴·삼두');
assert.equal(title('전거근·코어', ['가슴','삼두']),'전거근·코어·가슴·삼두');
assert.equal(title('전거근·가슴·코어', ['삼두']),'전거근·코어·삼두');
assert.equal(title('가슴·삼두', ['가슴']),'가슴');
assert.equal(title('가슴, 삼두', []),'');
assert.equal(title('가슴, 삼두', ['가슴','삼두']),'가슴, 삼두');
assert.equal(title('가슴운동 A', ['가슴']),'가슴운동 A·가슴');
assert.equal(title('가슴·삼두', ['가슴','삼두','가슴']),'가슴·삼두');
run(`save([
 {id:'exact',name:'가슴·삼두',date:shift(todayKey(),-3),status:'done',note:'',exercises:[{name:'벤치프레스',sets:[{kg:40,reps:10}]}]},
 {id:'reverse',name:'삼두·가슴',date:shift(todayKey(),-2),status:'done',note:'',exercises:[{name:'케이블 푸쉬다운',sets:[{kg:15,reps:10}]}]},
 {id:'prefix',name:'가슴 삼두 A',date:shift(todayKey(),-1),status:'done',note:'',exercises:[{name:'벤치프레스',sets:[{kg:40,reps:10}]}]}
 ])`);
assert.equal(run('routineMatches("가슴·삼두",todayKey(),"new").real.map(x=>x.id).join(",")'),'exact,reverse,prefix');
assert.equal(run('routineMatches("삼두+가슴",todayKey(),"new").real.map(x=>x.id).slice(0,2).join(",")'),'reverse,exact');
const data=store.get('calendar-lift-v1'), before=writes;
const pick=part=>get('titlePartChoices').onclick({target:{closest:q=>q==='[data-title-part]'?{dataset:{titlePart:part}}:null}});
run('openEditor("new",null,todayKey())');
assert(get('titlePartPanel').hidden);
get('titlePartToggle').onclick();pick('가슴');pick('삼두');
assert.equal(get('workName').value,'');assert.equal(get('titlePartCount').textContent,'2개 선택');
assert.equal(get('titlePartChoices').innerHTML.match(/aria-pressed="true"/g).length,2);
get('titlePartDone').onclick();
assert.equal(get('workName').value,'가슴·삼두');assert(get('titlePartPanel').hidden);
assert(get('routineSuggestions').innerHTML.includes('data-routine-id="reverse"'));
assert.equal(writes,before);
get('titlePartToggle').onclick();pick('삼두');get('titlePartToggle').onclick();
assert.equal(get('workName').value,'가슴·삼두');assert(get('titlePartPanel').hidden);
// Manual title editing remains available and does not mutate the saved records.
get('workName').value='전거근·코어';get('workName').oninput();
get('titlePartToggle').onclick();pick('어깨');get('titlePartDone').onclick();
assert.equal(get('workName').value,'전거근·코어·어깨');
get('workName').value='긴'.repeat(60);get('titlePartToggle').onclick();pick('가슴');get('titlePartDone').onclick();
assert(!get('titlePartPanel').hidden);assert(!get('titlePartError').hidden);assert.equal(get('workName').value,'긴'.repeat(60));
get('titlePartToggle').onclick();get('workName').value='가슴·삼두';get('workName').oninput();
// Copy-confirmation remains the surviving title suggestion path.
run('draft.exercises=[{name:"스쿼트",groups:[{kg:50,reps:10,count:2}]}]');
get('workNote').value='기존 메모';approve=false;
const select=()=>get('routineSuggestions').onclick({target:{closest:q=>q==='[data-routine-id]'?{dataset:{routineId:'exact'}}:null}});
select();assert.equal(get('workNote').value,'기존 메모');assert.equal(run('draft.exercises[0].name'),'스쿼트');
approve=true;select();assert.equal(run('draft.exercises[0].name'),'벤치프레스');assert.equal(store.get('calendar-lift-v1'),data);
assert.equal(writes,before);
console.log('PASS title picker: multi-select, cancellation, editable free text, length protection, unordered exact-token ranking, draft/backup preservation.');
