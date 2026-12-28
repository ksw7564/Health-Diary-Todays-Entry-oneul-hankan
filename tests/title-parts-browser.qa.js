const {chromium}=require('playwright'), assert=require('assert');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [360,393,720]){
  const p=await browser.newPage({viewport:{width,height:820},deviceScaleFactor:1,locale:'ko-KR',timezoneId:'Asia/Seoul'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('file://'+require('path').resolve(process.argv[2]||'dist','index.html')); await p.waitForFunction(()=>typeof openEditor==='function');
  await p.evaluate(()=>{entries=[
    {id:'mock1',date:shift(todayKey(),-2),status:'done',name:'가슴·삼두',note:'',exercises:[{name:'벤치프레스',sets:[{kg:40,reps:10}]}]},
    {id:'mock2',date:shift(todayKey(),-3),status:'done',name:'삼두·가슴',note:'',exercises:[{name:'케이블 푸쉬다운',sets:[{kg:15,reps:10}]}]}
   ];setDate(todayKey());openEditor('new',null,todayKey())});
  const el=p.locator('#titlePartToggle');
  let sizes=await p.evaluate(()=>{const title=document.querySelector('.title-label-row'),t=document.getElementById('titlePartToggle'),l=title.querySelector('label');return {width:t.getBoundingClientRect().width,height:t.getBoundingClientRect().height,overlap:l.getBoundingClientRect().right>t.getBoundingClientRect().left+1,overflow:title.scrollWidth>title.clientWidth+1};});
  assert(sizes.height>=44&&!sizes.overlap&&!sizes.overflow,JSON.stringify({width,sizes}));
  assert(!(await p.locator('#titlePartPanel').isVisible()));
  await el.click();await p.locator('[data-title-part="가슴"]').click();await p.locator('[data-title-part="삼두"]').click();
  assert.equal(await p.locator('#titlePartCount').textContent(),'2개 선택');
  assert((await p.locator('[data-title-part="가슴"]').boundingBox()).height>=44);
  await p.locator('#titlePartDone').click();
  assert.equal(await p.locator('#workName').inputValue(),'가슴·삼두');
  assert(await p.locator('#routineSuggestions').isVisible());
  assert.equal(await p.locator('#routineSuggestions .routine-choice').count(),2);
  await p.locator('#workName').fill('전거근·코어');
  await el.click();await p.locator('[data-title-part="어깨"]').click();await p.locator('#titlePartDone').click();
  assert.equal(await p.locator('#workName').inputValue(),'전거근·코어·어깨');
  await el.click();await p.locator('[data-title-part="어깨"]').click();await el.click();assert.equal(await p.locator('#workName').inputValue(),'전거근·코어·어깨');
  await el.click();await p.locator('[data-title-part="어깨"]').click();await p.keyboard.press('Escape');
  assert(await p.locator('#editor').isVisible());assert(!(await p.locator('#titlePartPanel').isVisible()));
  assert.equal(await p.locator('#workName').inputValue(),'전거근·코어·어깨');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px title control',JSON.stringify(sizes),'multi-select, two prior orders, manual title, cancel/escape');
  await p.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
