'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const pageUrl=process.env.CHECK_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  for(const [width,height,mode] of [[390,844,'last'],[1024,768,'first']]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.clock.install({time:new Date('2026-12-15T10:00:00Z')});
   await page.clock.pauseAt(new Date('2026-12-15T10:00:01Z'));
   await page.goto(pageUrl);
   assert.match(await page.locator('#race-feed').innerText(),/기본 속도는 같아요/);
   assert.match(await page.locator('.race-legend').innerText(),/바나나껍질/);
   const sound=page.getByRole('button',{name:'경주 소리'});
   assert.equal(await sound.getAttribute('aria-pressed'),'true');
   await sound.click();
   assert.equal(await sound.getAttribute('aria-pressed'),'false');
   await page.reload();
   assert.equal(await sound.getAttribute('aria-pressed'),'false');
   await sound.click();
   assert.equal(await sound.getAttribute('aria-pressed'),'true');
   await page.locator('#sample').click();
   await page.locator('#race-seconds').selectOption('30');
   await page.locator('#draw-mode').selectOption(mode);
   await page.locator('#draw-count').selectOption('2');
   await page.evaluate(()=>{
    const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    for(let s=1;s<1000;s++){
     const seed=s*1021, events=MarbleItems.plan(names.map(()=>({})),rng(seed),30000);
     if(events.some(e=>e.blocked)&&events.some(e=>e.kind==='banana'&&e.size==='large')&&events.some(e=>e.kind==='bubble'&&e.size==='small')){
      MarbleItems.uniformUnit=rng(seed);return;
     }
    }
    throw Error('No reproducible fixture');
   });
   await page.locator('#start').click();
   const result=await page.evaluate(()=>{
    const show=events.filter(e=>e.blocked||e.kind==='shield'||e.kind==='skate'||e.kind==='banana'||e.kind==='bubble');
    const base=entrants.map((p,i)=>MarbleItems.distance(p,i,.02,events));
    const selected=MarbleCore.selectedRanks(MarbleItems.finishOrder(entrants,events),document.getElementById('draw-mode').value,2);
    const loss=events.filter(e=>['bubble','banana'].includes(e.kind)).map(e=>{
     const ball=entrants[e.target],t=e.hit+e.durationMs/e.runtime+.01;
     const lossAt=p=>MarbleItems.distance(ball,e.target,p,[])-MarbleItems.distance(ball,e.target,p,[e]);
     return {blocked:e.blocked,loss:lossAt(t),later:lossAt(t+.014)};
    });
    return {cuts:show.map(e=>({kind:e.kind,blocked:e.blocked,hit:e.hit*duration})),base,selected,loss,actual:picked};
   });
   assert.equal(new Set(result.base).size,1);
   assert.deepEqual(result.actual,result.selected);
   assert.ok(result.loss.some(e=>e.blocked));assert.ok(result.loss.some(e=>!e.blocked));
   for(const e of result.loss){
    if(e.blocked) assert.equal(e.loss,0);
    else { assert.ok(e.loss>0); assert.ok(Math.abs(e.later-e.loss)<1e-8); }
   }
   let elapsed=0;
   const captured=new Set();
   for(const e of result.cuts){
    const time=Math.ceil(e.hit)+44;
    await page.clock.fastForward(time-elapsed);elapsed=time;
    const line=await page.locator('#race-feed').innerText();
    if(!e.blocked && (e.kind==='bubble'||e.kind==='banana')){
     const view=await page.evaluate(({kind})=>{
      const event=events.find(e=>e.kind===kind&&!e.blocked&&progress>=e.hit&&progress<e.effectEnd);
      return MarbleSide.impactPose(event,progress,2);
     },{kind:e.kind});
     assert.ok(view);
     if(e.kind==='bubble')assert.ok(view.lift>0 && view.bubble>0);
     else assert.ok(view.angle>0);
    }
    if(e.blocked){assert.match(line,/방패로.*방어/);captured.add('blocked');}
    else if(e.kind==='shield'){assert.match(line,/다음 공격 한 번 방어/);captured.add('shield');}
    else if(e.kind==='skate'){assert.match(line,/스케이트보드/);captured.add('skate');}
    else if(e.kind==='banana'){assert.match(line,/바나나껍질.*감속/);captured.add('banana');}
    else {assert.match(line,/물풍선.*감속/);captured.add('bubble');}
   }
   assert.equal(captured.size,5);
   await sound.click(); assert.equal(await sound.getAttribute('aria-pressed'),'false');
   await page.clock.fastForward(30100-elapsed);
   assert.equal(await page.locator('#status').innerText(),'도착 완료');
   assert.equal(await page.locator('#result .winner').count(),2);
   assert.deepEqual((await page.locator('.rank-badge').allTextContents()).map(v=>parseInt(v,10)),result.selected.map(p=>p.rank));
   assert.equal(await page.locator('#history-list li').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log('PASS',width,height,mode,Array.from(captured).join(','));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
