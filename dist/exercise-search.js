/* Offline, deterministic exercise search and user-created dictionary validation.
   No network requests, AI model, API key or analytics. */
'use strict';
const ExerciseSearch=(()=>{
  const normalize=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const initialKey=value=>[...String(value??'').normalize('NFKC')].map(c=>{
    const n=c.charCodeAt(0);return n>=0xac00&&n<=0xd7a3?CHO[Math.floor((n-0xac00)/588)]:n>=0x1100&&n<=0x1112?CHO[n-0x1100]:'';
  }).join('');
  const onlyInitials=q=>!!q&&[...q].every(c=>{const n=c.charCodeAt(0);return n>=0x1100&&n<=0x1112;});
  // Optimal string alignment distance: insertion, deletion, substitution, adjacent swap.
  function distance(a,b){
    if(a===b)return 0;
    const d=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
    for(let i=0;i<=a.length;i++)d[i][0]=i;
    for(let j=0;j<=b.length;j++)d[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
    }
    return d[a.length][b.length];
  }
  const termCache=new WeakMap();
  function terms(item){
    if(termCache.has(item))return termCache.get(item);
    const values=[item.name,item.englishName,...(Array.isArray(item.aliases)?item.aliases:[])];
    const out=[...new Set(values.filter(v=>typeof v==='string'&&v.trim()).map(v=>v.trim()))].map((raw,index)=>({raw,key:normalize(raw),index})).filter(x=>x.key);termCache.set(item,out);return out;
  }
  function directScore(item,q,raw){
    let best=Infinity,matched='';
    const tokens=String(raw).trim().split(/\s+/).map(normalize).filter(Boolean);
    for(const t of terms(item)){
      let score=Infinity;
      if(t.key===q)score=t.index===0?0:1;
      else if(t.key.startsWith(q))score=10;
      else if(t.key.includes(q))score=20;
      else if(tokens.length>1&&tokens.every(v=>t.key.includes(v)))score=25;
      if(onlyInitials(q)&&initialKey(t.raw).includes(initialKey(q)))score=Math.min(score,30);
      if(score<best){best=score;matched=t.raw;}
    }
    return {score:best,matched};
  }
  function fuzzyScore(item,q){
    if(q.length<3||onlyInitials(q))return {score:Infinity,matched:''};
    const max=q.length>=5?2:1;
    let best=Infinity,matched='';
    for(const t of terms(item)){
      const key=t.key;
      const keyKorean=/[가-힣]/.test(key),qKorean=/[가-힣]/.test(q);
      if(keyKorean!==qKorean)continue;
      const candidates=[key];
      // Partial typo candidates so a suffix or equipment variant is searchable.
      if(q.length>=4&&key.length>q.length){
        for(let len=Math.max(3,q.length-1);len<=Math.min(key.length,q.length+1);len++)
          for(let j=0;j+len<=key.length;j++)candidates.push(key.slice(j,j+len));
      }
      for(const c of candidates){
        if(Math.abs(c.length-q.length)>max)continue;
        const d=distance(q,c);
        if(d>max)continue;
        // Syllable closeness, term length and exact-whole-word fit break ties.
        let score=50+d*8+Math.abs(key.length-q.length)*.15+(c===key?0:2)+t.index*.01;
        if(qKorean)score+=distance(q.normalize('NFD'),c.normalize('NFD'))*.12;
        if(score<best){best=score;matched=t.raw;}
      }
    }
    return {score:best,matched};
  }
  function search(items,raw){
    const q=normalize(raw).slice(0,60);
    if(!q)return items.map(item=>({item,match:'browse',matched:''}));
    const direct=[];
    const rowFamily=q==='로우'||q==='row';
    items.forEach((item,i)=>{
      if(rowFamily&&!item.custom&&!/\brow\b/i.test(item.englishName||''))return;
      const d=directScore(item,q,raw);
      if(Number.isFinite(d.score))direct.push({item,...d,match:'direct',index:i});
    });
    const cmp=(a,b)=>a.score-b.score||a.index-b.index;
    direct.sort(cmp);
    // Only calculate expensive fuzzy suggestions when the exact/prefix/substring pass has no results.
    if(direct.length||rowFamily)return direct;
    if(q.length<3||onlyInitials(q))return [];
    return items.map((item,index)=>({item,index,...fuzzyScore(item,q),match:'fuzzy'})).filter(x=>Number.isFinite(x.score)).sort(cmp).slice(0,20);
  }
  const hasExact=(items,name)=>{const q=normalize(name);return !!q&&items.some(i=>terms(i).some(t=>t.key===q));};
  function cleanCustoms(raw){
    if(!Array.isArray(raw)||raw.length>500)throw new Error('invalid custom exercises');
    const result=raw.map(i=>{
      if(!i||typeof i!=='object'||typeof i.id!=='string'||!/^custom-[a-zA-Z0-9-]+$/.test(i.id)||i.id.length>100||
        typeof i.name!=='string'||i.name.length>60||!normalize(i.name)||!ExerciseCatalog.groups.includes(i.group)||
        typeof i.equipment!=='string'||i.equipment.length>60||
        !Array.isArray(i.aliases)||i.aliases.length>10||i.aliases.some(a=>typeof a!=='string'||a.length>60||!normalize(a)))throw new Error('invalid custom exercise');
      return {id:i.id,name:i.name.trim(),group:i.group,equipment:i.equipment.trim()||'직접 등록',aliases:[...new Set(i.aliases.map(x=>x.trim()))],englishName:'',mode:'reps',custom:true,image:null};
    });
    if(new Set(result.map(i=>i.id)).size!==result.length||new Set(result.map(i=>normalize(i.name))).size!==result.length)throw new Error('duplicate custom exercise');
    return result;
  }
  return Object.freeze({search,normalize,hasExact,cleanCustoms,distance});
})();
