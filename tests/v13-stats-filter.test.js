const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const base=process.argv[2]||'dist';let els=new Map(),saved=null,writes=0;
const fake=id=>({id,value:'',checked:true,hidden:false,disabled:false,innerHTML:'',textContent:'',classList:{toggle(){},add(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){},close(){},scrollIntoView(){},focus(){}});
const document={getElementById(id){if(!els.has(id))els.set(id,fake(id));return els.get(id)},addEventListener(){}};
// Fixed clock: the future fixture must stay future regardless of the day the test runs.
class TestDate extends Date { constructor(...args){super(...(args.length?args:[2026,11,24,12]));} static now(){return new TestDate().getTime();} }
const ctx=vm.createContext({document,window:{},localStorage:{getItem(k){return k==='calendar-lift-seeded-v13-1'?'yes':k==='calendar-lift-v1'?saved:null},setItem(k,v){writes++;if(k==='calendar-lift-v1')saved=v}},console,Date:TestDate,Intl,JSON,Array,Set,Map,Math,Number,String,Boolean,globalThis:{},confirm:()=>true});
for(const file of ['catalog.js','exercise-search.js','app.js'])vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx),json=s=>JSON.parse(JSON.stringify(run(s)));
run(`
const E=(name,sets)=>({name,sets:sets.map(([kg,reps])=>({kg,reps}))});
const C=(name,cardio)=>({name,cardio});
const R=(id,date,exercises,status='done')=>({id,date,name:id,note:'',status,exercises});
const fixtures=[
 R('first','2026-12-01',[E('벤치프레스',[[40,10],[40,10],[40,10]])]),
 R('other','2026-12-01',[E('랫 풀다운',[[30,12]])]),
 R('second','2026-12-02',[E('푸시업',[[0,15]])]),
 R('cardio','2026-12-03',[C('러닝머신',{id:'treadmill-run',seconds:900,meters:1000}),C('줄넘기',{id:'jump-rope',reps:100})]),
 R('rope','2026-12-04',[C('줄넘기',{id:'jump-rope',reps:50})]),
 R('unknown','2026-12-04',[E('내 새 운동',[[10,10]])]),
 R('plan','2026-12-05',[E('벤치프레스',[[1000,2]])],'plan'),
 R('future','2026-12-25',[E('벤치프레스',[[900,2]])]),
 R('outside','2026-11-30',[E('벤치프레스',[[25,5]])])
];
`);
assert.deepEqual(json('statsTotals(fixtures,"2026-12-01","2026-12-31","2026-12-24")'),{days:4,sets:6,weight:1660,seconds:900,timed:1,missing:2,cardio:3});
assert.equal(run('statsTime(statsTotals(fixtures,"2026-12-04","2026-12-04","2026-12-24"))'),'시간 미입력');
assert.equal(run('statsTime(statsTotals(fixtures,"2026-12-06","2026-12-06","2026-12-24"))'),'0분');
assert.deepEqual(json('statsPeriod("2026-12-16","week").buckets.map(b=>b.start)'),['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20']);
assert.equal(run('weekTitle("2026-12-16")'),'12월 3주차');
assert.equal(run('weekTitle("2026-12-01")'),'12월 1주차');
assert.deepEqual(json('statsPeriod("2026-12-16","month").buckets.map(b=>[b.label,b.start,b.end])'),[['1주차','2026-12-01','2026-12-06'],['2주차','2026-12-07','2026-12-13'],['3주차','2026-12-14','2026-12-20'],['4주차','2026-12-21','2026-12-27'],['5주차','2026-12-28','2026-12-31']]);
assert.equal(run('statsPeriod("2024-02-20","month").end'),'2024-02-29');
assert.equal(run('statsPeriod("2026-08-01","month").buckets.length'),6);
assert.equal(run('statsPeriod("2027-01-01","week").start'),'2026-12-28');
assert.equal(run('statsBuckets(fixtures,statsPeriod("2026-12-24","week"),"weight","2026-12-24")[4].future'),true);
assert.equal(run('statsBuckets(fixtures,statsPeriod("2026-12-03","week"),"seconds","2026-12-24")[4].missing'),true);
assert.equal(run('statsBuckets(fixtures,statsPeriod("2026-12-03","week"),"seconds","2026-12-24")[3].total.missing'),1);
assert.equal(run('exerciseBodyGroup(E("벤치 프레스",[]),bodyGroupMap())'),'가슴');
assert.equal(run('exerciseBodyGroup(C("이름 달라도",{id:"treadmill-run"}),bodyGroupMap())'),'유산소');
assert.equal(run('exerciseBodyGroup(E("내 새 운동",[]),bodyGroupMap())'),'미분류');
assert.equal(run('exerciseBodyGroup(E("내 새 운동",[]),bodyGroupMap([{id:"custom",name:"내 새 운동",group:"등",aliases:[]}]))'),'등');
assert.deepEqual(json('[...calendarBodyDates(fixtures,"가슴",bodyGroupMap(),"2026-12-24").done].sort()'),['2026-11-30','2026-12-01','2026-12-02']);
assert.equal(run('calendarBodyDates(fixtures,"가슴",bodyGroupMap(),"2026-12-24").plan.has("2026-12-05")'),true);
run('entries=fixtures.filter(e=>e.date<=todayKey());setDate("2026-12-01");const before=JSON.stringify(entries);setBodyFilter("가슴")');
assert.equal(els.get('bodyFilterOpen').textContent,'부위: 가슴 · 2일');
assert(els.get('dates').innerHTML.includes('body-match')&&els.get('dates').innerHTML.includes('body-muted'));
run('openDateWorkout("2026-12-01")');assert(els.get('legacyList').innerHTML.includes('랫 풀다운'));assert.equal(els.get('monthFilled').textContent,'4칸');
run('setBodyFilter(null)');assert(!els.get('dates').innerHTML.includes('body-muted'));assert(els.get('bodyFilterClear').hidden);
run('openStats();statsKind="month";statsAnchor="2026-12-01";renderStats()');
assert(els.get('statsCards').innerHTML.includes('들어 올린 총 무게')&&els.get('statsCards').innerHTML.includes('세트 수'));
assert(els.get('statsChart').innerHTML.includes('1주차')&&!els.get('statsChart').innerHTML.includes('12월 1주차'));
run('statsMetric="weight";renderStats()');assert(els.get('statsChart').innerHTML.includes('kg'));
run('statsMetric="seconds";renderStats()');assert(els.get('statsChart').innerHTML.includes('분'));assert(!els.get('statsTimeNote').hidden);
assert.equal(run('statsRecords()===entries'),true);
assert.equal(run('JSON.stringify(entries)'),run('before'));assert.equal(writes,0);
console.log('PASS v13: week boundaries, monthly clipped rows and leap year, future/plans, duplicate dates, weighted and bodyweight sets, missing cardio, exact group/custom/cardio, filter state, retained details/count, stats metrics/unified source, no record writes.');
