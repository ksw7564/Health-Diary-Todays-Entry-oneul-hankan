const {chromium}=require('playwright'),assert=require('assert'),path=require('path');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
for(const width of [360,393,720]){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,hasTouch:width<500,isMobile:width<500,locale:'ko-KR',timezoneId:'Asia/Seoul'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('file://'+path.resolve(process.argv[2]||'dist','index.html'));await page.waitForFunction(()=>typeof openEditor==='function');
 await page.evaluate(()=>{entries=[];openEditor('new',null,todayKey());$('workName').value='운동';draft.exercises=[{name:'벤치프레스',groups:[{kg:40,reps:10,count:3}]},{name:'러닝머신',cardio:{id:'treadmill-run',min:'',sec:'',distance:'',calories:'',floors:'',reps:'',speed:'',incline:'',stepSpeed:'',stepUnit:'level'}},{name:'스텝밀',cardio:{id:'stair-climber',min:'',sec:'',distance:'',calories:'',floors:'',reps:'',speed:'',incline:'',stepSpeed:'',stepUnit:'level'}}];renderEditor()});
 const pick=(i,k)=>page.locator('[data-i="'+i+'"][data-field="'+k+'"]');
 const kg=pick(0,'kg');if(width<500)await kg.tap();else await kg.click();
 assert.deepEqual(await kg.evaluate(e=>[e.selectionStart,e.selectionEnd]),[0,2]);
 await page.keyboard.type('45');assert.equal(await kg.inputValue(),'45');
 assert.equal(await pick(0,'reps').inputValue(),'10');
 assert.equal(await pick(0,'count').inputValue(),'3');
 await pick(1,'cardio-min').fill('30');await pick(1,'cardio-speed').fill('6');await pick(1,'cardio-incline').fill('10');
 assert.equal(await pick(1,'cardio-distance').getAttribute('placeholder'),'3 (계산)');
 assert.equal(await pick(1,'cardio-distance').inputValue(),'');
 await pick(1,'cardio-distance').fill('2.5');assert.equal(await pick(1,'cardio-speed').inputValue(),'6');
 await pick(1,'cardio-distance').fill('');assert.equal(await pick(1,'cardio-distance').getAttribute('placeholder'),'3 (계산)');
 await pick(2,'cardio-min').fill('20');await pick(2,'cardio-stepSpeed').fill('8');
 await pick(2,'cardio-stepUnit').selectOption('stepsPerMinute');assert.equal(await page.evaluate(()=>draft.exercises[2].cardio.stepUnit),'stepsPerMinute');
 await pick(2,'cardio-stepUnit').selectOption('level');
 assert(await page.locator('#workoutForm').evaluate(e=>e.checkValidity()));
 assert.equal(await page.locator('.cardio-fields').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
 if(width===393&&process.env.SCREEN_DIR){await page.locator('.log-exercise').nth(0).screenshot({path:process.env.SCREEN_DIR+'/number.png'});await page.locator('.log-exercise').nth(1).screenshot({path:process.env.SCREEN_DIR+'/treadmill.png'});await page.locator('.log-exercise').nth(2).screenshot({path:process.env.SCREEN_DIR+'/stepmill.png'});}
 await page.locator('#workoutForm').evaluate(e=>e.requestSubmit());
 assert.equal(await page.evaluate(()=>entries.length),1);assert.equal(await page.evaluate(()=>entries[0].exercises[0].sets[0].kg),45);
 assert.equal(await page.evaluate(()=>entries[0].exercises[1].cardio.speed),6);assert.equal(await page.evaluate(()=>entries[0].exercises[1].cardio.meters),undefined);
 await page.reload();assert.equal(await page.evaluate(()=>entries.find(e=>e.name==='운동').exercises[2].cardio.stepSpeed),8);
 assert.deepEqual(errors,[]);await page.close();console.log('PASS touch/keyboard, optional cardio, save/reload',width);
}
await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
