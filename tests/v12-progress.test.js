/* Offline regression: exercise progress only uses completed, recorded values. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const base=process.argv[2]||'dist';
let els=new Map(),saved=null;
const fake=id=>({id,value:'',checked:true,hidden:false,disabled:false,innerHTML:'',textContent:'',classList:{toggle(){},add(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){},close(){},scrollIntoView(){},focus(){}});
const document={getElementById(id){if(!els.has(id))els.set(id,fake(id));return els.get(id)},addEventListener(){}};
const ctx=vm.createContext({document,localStorage:{getItem(k){return k==='calendar-lift-v1'?saved:null},setItem(k,v){if(k==='calendar-lift-v1')saved=v}},console,Date,Intl,JSON,Array,Set,Map,Math,Number,String,Boolean,globalThis:{},confirm:()=>true});
for(const file of ['catalog.js','exercise-search.js','app.js'])vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
const json=s=>JSON.parse(JSON.stringify(run(s)));
run(`
const E=(name,sets)=>({name,sets:sets.map(([kg,reps])=>({kg,reps}))});
const C=(name,cardio)=>({name,cardio});
const R=(id,date,exercises,status='done',sample=false)=>({id,date,name:id,note:'',status,sample,exercises});
const dateAt=n=>shift(todayKey(),n);
entries=[
 R('old',dateAt(-120),[E('벤치프레스',[[60,5]])]),
 R('a',dateAt(-10),[E('벤치프레스',[[40,10],[50,5]])]),
 R('b',dateAt(-10),[E('벤치 프레스',[[50,8]]),E('덤벨 벤치프레스',[[20,10]])]),
 R('c',dateAt(-5),[E('벤치프레스',[[50,8]])]),
 R('d',dateAt(-1),[E('벤치프레스',[[47.5,10]])]),
 R('planned',dateAt(-2),[E('벤치프레스',[[999,1]])],'plan'),
 R('future',dateAt(1),[E('벤치프레스',[[998,1]])]),
 R('push',dateAt(-10),[E('푸쉬업',[[0,10],[0,18]])]),
 R('push2',dateAt(-2),[E('푸쉬업',[[0,20]])]),
 R('tread1',dateAt(-9),[C('러닝머신',{id:'treadmill-run',seconds:900,meters:1500})]),
 R('tread2',dateAt(-9),[C('러닝머신',{id:'treadmill-run',seconds:1200,meters:2000})]),
 R('bike1',dateAt(-9),[C('싸이클',{id:'stationary-bike',seconds:600})]),
 R('bike2',dateAt(-9),[C('싸이클',{id:'stationary-bike',seconds:1200,meters:2000})]),
 R('bike3',dateAt(-2),[C('싸이클',{id:'stationary-bike',seconds:900})]),
 R('stair',dateAt(-2),[C('스텝밀',{id:'stair-climber',seconds:900,floors:40})]),
 R('rope',dateAt(-2),[C('줄넘기',{id:'jump-rope',reps:100})]),
 R('ski',dateAt(-2),[C('스키 머신',{id:'ski-machine',seconds:250,meters:1000})]),
 R('custom',dateAt(-1),[E('<내 운동>',[[10,5]])])
];
const groups=progressGroups(entries);
const bench=groups.find(g=>g.name==='벤치프레스');
const bw=groups.find(g=>g.name==='푸쉬업');
const treadmill=groups.find(g=>g.cardioId==='treadmill-run');
const bike=groups.find(g=>g.cardioId==='stationary-bike');
const bm=progressMetrics(bench)[0], bp=progressPoints(bench,bm);
`);
assert.equal(run('bench.days.length'),4);
assert.deepEqual(json('bp.map(p=>[p.value,p.best.reps])'),[[60,5],[50,8],[50,8],[47.5,10]]);
assert.equal(run('bp[1].rows.length'),2);
assert.equal(run('progressPeak(bp,bm).value'),60);
assert.equal(run('progressPeak(progressPeriod(bp,"30"),bm).date'),run('dateAt(-5)'));
assert.equal(run('progressPeriod(bp,"30").length'),3);
assert.equal(run('progressPeriod(bp,"all").length'),4);
assert.equal(run('progressMetrics(bw)[0].key'),'reps');assert.equal(run('progressPeak(progressPoints(bw,progressMetrics(bw)[0]),progressMetrics(bw)[0]).value'),20);
assert.equal(run('progressSearchGroups(groups,"bench press")[0].id'),run('bench.id'));
assert.equal(run('progressSearchGroups(groups,"벤치프래스")[0].id'),run('bench.id'));
assert(!json('groups.map(g=>g.name)').includes('스쿼트'));
assert.deepEqual(json('progressMetrics(treadmill).map(m=>m.key)'),['meters','seconds']);
assert.equal(run('progressPoints(treadmill,progressMetrics(treadmill)[0])[0].value'),3.5);
assert.equal(run('progressPoints(treadmill,progressMetrics(treadmill)[1])[0].raw'),2100);
assert.equal(run('progressPoints(bike,progressMetrics(bike)[0]).length'),1);
assert.equal(run('progressPoints(bike,progressMetrics(bike)[0])[0].partial'),true);
assert.equal(run('progressPoints(bike,progressMetrics(bike)[1]).length'),2);
assert.equal(run("progressMetrics(groups.find(g=>g.cardioId==='stair-climber'))[0].key"),'floors');
assert.equal(run("progressMetrics(groups.find(g=>g.cardioId==='jump-rope'))[0].key"),'reps');
assert.equal(run("progressMetrics(groups.find(g=>g.cardioId==='ski-machine'))[0].unit"),'m');
const before=run('JSON.stringify(entries)');
run("openProgress(bench.id,false,dateAt(-10))");
assert.equal(els.get('progressDetail').hidden,false);let detail=els.get('progressDetail').innerHTML;
assert(detail.includes('60kg')&&detail.includes('47.5kg')&&detail.includes('최고 중량 (전체)')&&detail.includes('50kg × 8회'));
assert(detail.includes('data-progress-date="'+run('dateAt(-10)')+'"')&&detail.includes('role="button"'));
assert(!detail.includes('999kg')&&!detail.includes('998kg'));
assert.equal(run('JSON.stringify(entries)'),before);assert.equal(saved,null);
run("openProgress(null,true)");
assert(els.get('progressList').innerHTML.includes('가상 운동 기록'));
run("selectProgressExercise(progressExerciseKey(samples[0].exercises[0]))");
assert(els.get('progressDetail').innerHTML.includes('테스트 기록 · 실제 최고 기록 아님'));
assert(els.get('progressDetail').innerHTML.includes('40kg')&&!els.get('progressDetail').innerHTML.includes('60kg'));
assert(run('currentProgressGroups().find(g=>g.id===progressKey).days.length')>=4);
run("openProgress(null,false)");assert(els.get('progressList').innerHTML.includes('&lt;내 운동&gt;'));
run("selectProgressExercise(treadmill.id)");
assert(els.get('progressDetail').innerHTML.includes('3.5km')&&els.get('progressDetail').innerHTML.includes('data-progress-metric="seconds"'));
run("progressMetric='seconds';renderProgressDetail()");
assert(els.get('progressDetail').innerHTML.includes('35분 00초'));
run("selectProgressExercise(bike.id)");
assert(els.get('progressDetail').innerHTML.includes('일부 미입력'));
run("save(entries.filter(x=>x.id!=='old'));openProgress(bench.id,false)");
assert(!els.get('progressDetail').innerHTML.includes('60kg')&&els.get('progressDetail').innerHTML.includes('50kg'));
run("entries=parseBackup(JSON.stringify(backupPayload(entries,customExercises)));openProgress(bench.id,false)");
assert(els.get('progressDetail').innerHTML.includes('50kg'));
run("setDate(dateAt(-10))");assert(els.get('dayBody').innerHTML.includes('data-do="progress"'));
run("setDate(dateAt(-2))");assert(els.get('dayBody').innerHTML.includes('data-do="progress"'));
assert.equal(run("progressGroups([R('only-plan',dateAt(-1),[E('쉴 종목',[[10,5]])],'plan')]).length"),0);
run("entries=[];samplePreference=false;openProgress()");
assert(els.get('progressList').innerHTML.includes('저장한 완료 운동이 없어요'));
console.log('PASS max per date, duplicate sessions, tie by reps/date, peak vs range, bodyweight, cardio totals/optional metrics, recorded-only aliases, demo separation, escaped UI, direct link, changes/reload, empty state and no writes on lookup.');
