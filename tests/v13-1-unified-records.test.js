const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const base=process.argv[2]||'dist',key='calendar-lift-v1',seedKey='calendar-lift-seeded-v13-1';
const contents=Object.fromEntries(['catalog.js','exercise-search.js','app.js'].map(f=>[f,fs.readFileSync(path.join(base,f),'utf8')]));
function boot(storage){
 const els=new Map();
 const fake=id=>({id,value:'',checked:true,hidden:false,disabled:false,innerHTML:'',textContent:'',classList:{toggle(){},add(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){},close(){},scrollIntoView(){},focus(){}});
 const document={getElementById(id){if(!els.has(id))els.set(id,fake(id));return els.get(id)},addEventListener(){}};
 const ctx=vm.createContext({document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},console,Date,Intl,JSON,Array,Set,Map,Math,Number,String,Boolean,globalThis:{},confirm:()=>true});
 for(const [f,src] of Object.entries(contents))vm.runInContext(src,ctx,{filename:f});
 return {run:s=>vm.runInContext(s,ctx),els};
}
const empty=new Map(),first=boot(empty);
assert.equal(first.run('entries.length'),9);
assert.equal(first.run('entries.every(x=>!x.sample&&x.status==="done")'),true);
assert.equal(empty.get(seedKey),'yes');
assert.equal(JSON.parse(empty.get(key)).version,2);
assert.equal(first.run('allEntries()===entries&&statsRecords()===entries&&progressRecords()===entries'),true);
assert.equal(first.run('pastDone().length'),9);
assert.equal(first.run('getById(entries[0].id).id'),first.run('entries[0].id'));
first.run('setDate(entries[0].date)');
let card=first.els.get('dayBody').innerHTML;
assert(card.includes('data-do="edit"')&&card.includes('data-do="delete"')&&card.includes('완료')&&!card.includes('예시'));
first.run('openProgress();openStats();openHistory("today")');
for(const id of ['progressList','statsCards','historyList'])assert(!first.els.get(id).innerHTML.includes('테스트 기록')&&!first.els.get(id).innerHTML.includes('예시'));
assert(first.els.get('progressList').innerHTML.includes('벤치프레스'));
assert(first.els.get('statsCards').innerHTML.includes('들어 올린 총 무게'));
const before=empty.get(key);const second=boot(empty);assert.equal(second.run('entries.length'),9);assert.equal(empty.get(key),before);
second.run('save(entries.slice(1))');const third=boot(empty);assert.equal(third.run('entries.length'),8);
third.run('save([])');assert.equal(boot(empty).run('entries.length'),0);
const existing=JSON.parse(before);existing.entries=[{...existing.entries[0],id:'existing-actual',note:'개인 메모'}];
const storage=new Map([[key,JSON.stringify(existing)]]);const merged=boot(storage);assert.equal(merged.run('entries.length'),9);assert.equal(merged.run('getById("existing-actual").note'),'개인 메모');
assert.equal(merged.run('migrationEntries(entries,samples).length'),9);
const old=new Map([[key,'broken']]);const broken=boot(old);assert.equal(old.get(key),'broken');assert(!old.has(seedKey));assert.equal(broken.run('entries.length'),0);
const html=fs.readFileSync(path.join(base,'index.html'),'utf8');for(const id of ['toggleSamples','historyExamples','progressSources','statsSource','statsDemoNote'])assert(!html.includes('id="'+id+'"'));
assert.equal(merged.run('parseBackup(JSON.stringify(backupPayload(entries,customExercises))).length'),9);
// The selected calendar cell already displays the date; the day region retains its accessible name.
assert(!html.includes('class="day-head"')&&!html.includes('id="todayBadge"')&&!html.includes('선택한 날짜'));
assert(html.includes('aria-labelledby="dayLabel"')&&html.includes('id="dayLabel" class="visually-hidden"'));
assert(!contents['app.js'].includes("$('dayLabel').scrollIntoView"));
first.run('setDate(todayKey())');
assert(first.els.get('dayBody').innerHTML.includes('data-do="new"'));
assert(first.els.get('dayBody').innerHTML.includes('data-do="history"'));
first.run('setDate(shift(todayKey(),1))');
assert(first.els.get('dayBody').innerHTML.includes('data-do="plan"'));
assert(!first.els.get('dayBody').innerHTML.includes('data-do="new"'));
assert(first.els.get('dayLabel').textContent);

console.log('PASS one-time seed migration, ordinary completed/editable records, no duplicate, retained user note, persistence, deletion no reseed, malformed backup preserved, unified lists/analytics, v2 backup.');
