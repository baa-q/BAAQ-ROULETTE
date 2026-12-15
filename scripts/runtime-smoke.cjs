
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:new Date('2026-12-11T00:00:00Z')});
 await page.clock.pauseAt(new Date('2026-12-11T00:00:01Z'));
 await page.goto(process.env.CHECK_URL || pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await page.locator('#sample').click();
 await page.locator('#draw-mode').selectOption('last');
 await page.locator('#draw-count').selectOption('2');
 for(const seconds of [10,20,30,60]){
  await page.locator('#race-seconds').selectOption(String(seconds));
  assert.match(await page.locator('#result').innerText(),/꼴찌부터 2명/);
  assert.equal(await page.locator('#race-time').innerText(),'0 / '+seconds+'초');
  await page.locator('#start').click();
  assert.equal(await page.locator('#race-seconds').isDisabled(),true);
  const spec=await page.evaluate(()=>({duration,distance:track.distance}));
  assert.equal(spec.duration,seconds*1000);
  const itemSchedule=await page.evaluate(()=>events.map(e=>e.collect*duration/1000));
  assert.ok(Math.abs(itemSchedule[0]-.21)<1e-8);
  const opening=await page.evaluate(()=>events.filter(e=>e.hit*duration<3000).map(e=>({kind:e.kind,size:e.size,at:e.hit*duration})));
  assert.equal(opening.length,4);
  assert.equal(opening[0].kind,'skate');assert.ok(opening[0].at<700);
  assert.ok(opening.filter(e=>['bubble','banana'].includes(e.kind)).length>=2);
  assert.ok(opening.every(e=>e.size!=='large'));
  if(seconds===60){assert.ok(itemSchedule.length>=17);assert.ok(itemSchedule.at(-1)>45);}
  for(let i=1;i<itemSchedule.length;i++)assert.ok(itemSchedule[i]-itemSchedule[i-1]>=(i<4?.6:1)-1e-8);
  assert.ok(Math.abs(spec.distance-2140*seconds/8.5)<1e-8);
  await page.clock.fastForward(seconds*1000-1000);
  assert.equal(await page.locator('#status').innerText(),'달리는 중');
  assert.doesNotMatch(await page.locator('#result').innerText(),/행운|당첨/);
  await page.clock.fastForward(1100);
  assert.equal(await page.locator('#status').innerText(),'도착 완료');
  assert.equal(await page.locator('.winner').count(),2);
  assert.equal(await page.locator('#race-time').innerText(),seconds+' / '+seconds+'초');
 }
 await page.reload();
 assert.equal(await page.locator('#race-seconds').inputValue(),'60');
 assert.match(await page.locator('#track-length-help').innerText(),/6배/);
 assert.match(await page.locator('#result').innerText(),/선정 결과를 기다리고 있어요/);
 await page.locator('#start').click();await page.locator('#skip').click();
 assert.equal(await page.locator('#status').innerText(),'도착 완료');
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('#again').click();
 assert.equal(await page.locator('#status').innerText(),'도착 완료');
 await page.locator('#draw-mode').selectOption('first');
 assert.match(await page.locator('#result').innerText(),/행운/);
 assert.equal(await page.locator('.winner').count(),0);
 assert.equal(await page.locator('#history-list li').count(),6);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 fs.mkdirSync('artifacts',{recursive:true});
 await page.locator('.draw-options').screenshot({path:'artifacts/runtime-options.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS: 10/20/30/60 seconds, proportional track, exact end times, input locking, persistence, skip, reduced motion, mobile, mode-specific result copy.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
