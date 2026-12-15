
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1080}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:new Date('2026-12-11T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-11T00:00:01Z'));
  await page.goto(process.env.CHECK_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.locator('#sample').click();await page.locator('#draw-count').selectOption('2');
  await page.evaluate(()=>{
   const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
   for(let seed=1;seed<60;seed++)
    if(MarbleItems.plan(names.map(()=>({})),rng(seed),10000).some(e=>e.rate<0&&!e.blocked)){
     MarbleItems.uniformUnit=rng(seed);return;
    }
  });
  await page.locator('#start').click();
  await page.clock.fastForward(5000);
  assert.equal(await page.locator('#finish-reactions').isHidden(),true);
  const check=await page.evaluate(()=>{
   const e=events.find(e=>e.rate<0&&!e.blocked),ball=entrants[e.target],a=e.hit+e.durationMs/e.runtime+.006,b=a+.01;
   const only=[e];
   const loss=t=>MarbleItems.distance(ball,e.target,t,[])-MarbleItems.distance(ball,e.target,t,only);
   return {firstLoss:loss(a),laterLoss:loss(b),expected:MarbleCore.selectedRanks(MarbleItems.finishOrder(entrants,events),'first',2),actual:picked};
  });
  assert.ok(check.firstLoss>0);assert.ok(Math.abs(check.firstLoss-check.laterLoss)<1e-12);
  assert.deepEqual(check.expected,check.actual);
  await page.clock.fastForward(5100);
  assert.equal(await page.locator('.finish-reaction').count(),6);
  assert.equal(await page.locator('.finish-reaction[data-selected="true"].happy').count(),2);
  assert.equal(await page.locator('.finish-reaction[data-selected="false"].sad').count(),4);
  const messages=await page.locator('.finish-bubble').allTextContents();
  fs.mkdirSync('artifacts',{recursive:true});
  await page.locator('.canvas-wrap').screenshot({path:'artifacts/reactions-first-desktop.png'});
  await page.setViewportSize({width:390,height:844});
  assert.deepEqual(await page.locator('.finish-bubble').allTextContents(),messages);
  await page.locator('#draw-mode').selectOption('last');
  assert.equal(await page.locator('#finish-reactions').isHidden(),true);
  assert.equal(await page.locator('.finish-reaction').count(),0);
  await page.locator('#start').click();await page.locator('#skip').click();
  assert.equal(await page.locator('.finish-reaction[data-selected="true"].sad').count(),2);
  assert.equal(await page.locator('.finish-reaction[data-selected="false"].happy').count(),4);
  const expected=await page.evaluate(()=>MarbleCore.selectedRanks(MarbleItems.finishOrder(entrants,events),'last',2));
  assert.deepEqual(await page.evaluate(()=>picked),expected);
  await page.locator('.canvas-wrap').screenshot({path:'artifacts/reactions-last-mobile.png'});
  const fits=await page.evaluate(()=>{
   const panel=document.getElementById('finish-reactions');
   return panel.scrollWidth<=panel.clientWidth && document.documentElement.scrollWidth<=innerWidth;
  });assert.equal(fits,true);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#names').fill(Array.from({length:100},(_,i)=>i===0?'<img src=x onerror=alert(1)>':'참가자'+i).join('\n'));
  await page.locator('#draw-count').selectOption('100');
  await page.locator('#start').click();
  assert.equal(await page.locator('.finish-reaction').count(),100);
  assert.equal(await page.locator('.finish-reaction.sad').count(),100);
  assert.equal(await page.locator('#finish-reactions img').count(),0);
  assert.equal(await page.evaluate(()=>{const p=document.getElementById('finish-reactions');return p.scrollHeight>p.clientHeight;}),true);
  await page.locator('#finish-reactions').focus();await page.keyboard.press('End');
  await page.locator('#again').click();
  assert.equal(await page.locator('.finish-reaction').count(),100);
  await page.locator('#clear').click();
  assert.equal(await page.locator('#finish-reactions').isHidden(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: permanent handicap in browser, actual finish-order selection, all four reaction groups, stable speech on resize, skip/reduced motion, 100 participants, accessible scroll, safe names and reset.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
