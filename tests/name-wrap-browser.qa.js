// Local browser QA only: load after app.js on a disposable copy of index.html.
// The fixture creates an unsaved draft containing all catalog names. No diary is saved.
(() => {
  openEditor('new',null,todayKey());
  const names=ExerciseCatalog.items.map(item=>item.name);
  draft.exercises=names.map(name=>({name,groups:[{kg:40,reps:10,count:3}]}));
  // Model a saved record in memory only to include the growth action beside every name.
  const fixture={id:draft.id,date:draft.date,name:'검증용',status:'done',note:'',exercises:names.map(name=>({name,sets:[{kg:40,reps:10}]}))};
  entries=[...entries,fixture];mode='edit';
  renderEditor();
  fitExerciseNames();
  const fields=Array.from(document.querySelectorAll('.log-name'));
  const result={viewport:innerWidth,checked:fields.length,clipped:[],brokenFittingWords:[],oversizedWords:[],examples:{},minimumNumberWidth:Math.min(...Array.from(document.querySelectorAll('.log-number'),n=>n.getBoundingClientRect().width))};
  for(const field of fields){
    const style=getComputedStyle(field);
    const width=field.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const mirror=document.createElement('div');
    Object.assign(mirror.style,{position:'fixed',left:'-9999px',top:'0',width:width+'px',padding:'0',border:'0',boxSizing:'content-box',font:style.font,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,whiteSpace:style.whiteSpace,wordBreak:style.wordBreak,overflowWrap:style.overflowWrap});
    const text=document.createTextNode(field.value);mirror.append(text);document.body.append(mirror);
    const rows=new Map();
    for(let i=0;i<field.value.length;i++){
      const range=document.createRange();range.setStart(text,i);range.setEnd(text,i+1);
      const r=range.getBoundingClientRect();if(!rows.has(r.top))rows.set(r.top,[]);rows.get(r.top).push({i,ch:field.value[i]});
    }
    const lines=[...rows.values()].map(row=>row.map(x=>x.ch).join('').trim()).filter(Boolean);
    for(const token of field.value.matchAll(/\S+/gu)){
      const range=document.createRange();range.setStart(text,token.index);range.setEnd(text,token.index+token[0].length);
      if(range.getClientRects().length<=1)continue;
      // Measure token without wrapping to distinguish necessary fallback from avoidable mid-word split.
      const span=document.createElement('span');span.textContent=token[0];span.style.whiteSpace='nowrap';mirror.append(span);
      const fits=span.getBoundingClientRect().width<=width+0.5;span.remove();
      (fits?result.brokenFittingWords:result.oversizedWords).push({name:field.value,token:token[0]});
    }
    if(field.scrollHeight>field.clientHeight+1||field.value!==names[Number(field.dataset.i)])result.clipped.push(field.value);
    if(['케이블 푸쉬다운','케이블 푸쉬다운(로프)','덤벨 벤치프레스','컨센트레이션 컬'].includes(field.value))result.examples[field.value]=lines;
    mirror.remove();
  }
  result.ok=result.checked===names.length&&!result.clipped.length&&!result.brokenFittingWords.length&&(innerWidth<360||result.minimumNumberWidth>=44);
  document.body.dataset.wrapAudit=JSON.stringify(result);
  const status=document.createElement('pre');status.id='nameWrapAuditResult';status.textContent=JSON.stringify(result,null,2);document.body.append(status);
})();
