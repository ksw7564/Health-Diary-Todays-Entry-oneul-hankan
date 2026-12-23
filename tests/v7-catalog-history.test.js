const fs=require('fs'),vm=require('vm'),assert=require('assert');
const path=process.argv[2];let elements=new Map();
const fake=id=>({id,value:'',checked:true,hidden:false,disabled:false,scrollTop:0,innerHTML:'',textContent:'',
classList:{toggle(){}},setAttribute(){},addEventListener(t,fn){this['on'+t]=fn},querySelector(){return null},querySelectorAll(){return []},showModal(){},close(){},scrollIntoView(){}});
const doc={getElementById(id){if(!elements.has(id))elements.set(id,fake(id));return elements.get(id)},addEventListener(){}};
const ctx=vm.createContext({document:doc,localStorage:{getItem(){return null},setItem(){}},console,Date,Intl,JSON,Array,Set,Math,Number,String,Boolean,globalThis:{}});
for(const file of ['catalog.js','app.js'])vm.runInContext(fs.readFileSync(path+'/'+file,'utf8'),ctx);
vm.runInContext(`entries=Array.from({length:24},(_,i)=>({id:'mock-'+i,date:'2026-12-'+String(23-i%23).padStart(2,'0'),name:i===13||i===20?'가슴 테스트':'운동 '+i,status:'done',note:'',exercises:[{name:'벤치프레스',sets:[{kg:40,reps:10}]}]}));openHistory('today');`,ctx);
const list=elements.get('historyList');let real=()=>[...list.innerHTML.matchAll(/data-history="mock-[^"]+"/g)].length;
assert.equal(real(),5);assert(list.innerHTML.includes('더 보기 · 10건'));assert(list.innerHTML.includes('5 / 24건'));
const clickMore=()=>list.onclick({target:{closest:s=>s==='#historyMore'?{}:null}});
clickMore();assert.equal(real(),15);clickMore();assert.equal(real(),24);assert(!list.innerHTML.includes('id="historyMore"'));
elements.get('historySearch').value='가슴 테스트';elements.get('historySearch').oninput();assert.equal(real(),2);assert(list.innerHTML.includes('mock-13'));assert(list.innerHTML.includes('mock-20'));assert(list.innerHTML.indexOf('mock-13')<list.innerHTML.indexOf('mock-20'));
elements.get('historySearch').value='운동';elements.get('historySearch').oninput();assert.equal(real(),5);assert(list.innerHTML.includes('5 / 22건'));
console.log('PASS initial 5, more +10/+9, full-history search, duplicate title separate IDs & date order, search resets count.');
const cat=vm.runInContext('ExerciseCatalog',ctx);assert.equal(cat.items.length,69);assert.equal(cat.items.filter(x=>x.image).length,68);assert.equal(new Set(cat.items.map(x=>x.id)).size,69);console.log('PASS 69 unique catalog cards, 68 CC0 matched images');
