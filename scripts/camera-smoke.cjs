
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:new Date('2026-12-11T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-11T00:00:01Z'));
  await page.goto(process.env.CHECK_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.locator('#sample').click();await page.locator('#race-seconds').selectOption('60');
  fs.mkdirSync('artifacts',{recursive:true});
  for(const mode of ['first','last']){
   await page.locator('#draw-mode').selectOption(mode);await page.locator('#start').click();
   await page.clock.fastForward(30000);
   const result=await page.evaluate(()=>{
    for(let i=0;i<40;i++)draw();
    const positions=entrants.map((ball,i)=>MarbleItems.distance(ball,i,progress,events));
    const mode=document.getElementById('draw-mode').value;
    const focus=MarbleSide.focusIndex(positions,mode);
    const map=MarbleSide.minimapState(positions,cameraLeft,width,track.distance,mode);
    return {x:position(positions[focus],focus).x,width,cam:cameraLeft,
     expected:MarbleSide.camera(mode==='last'?Math.min(...positions):Math.max(...positions),width,track.distance,mode),
     name:entrants[focus].name,map};
   });
   assert.ok(Math.abs(result.cam-result.expected)<1);
   assert.ok(result.x>0&&result.x<result.width);
   assert.match(await page.locator('#minimap-title').innerText(),mode==='last'?/꼴찌 추적/:/선두 추적/);
   assert.ok((await page.locator('#minimap-title').innerText()).includes(result.name));
   assert.equal(result.map.points.length,6);
   assert.ok((await page.locator('#minimap-status').innerText()).includes('화면 밖 '+result.map.offscreen+'명'));
   await page.locator('.canvas-wrap').screenshot({path:'artifacts/minimap-'+mode+'.png'});
   await page.locator('#skip').click();
   assert.equal(await page.locator('#race-minimap').isHidden(),true);
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#names').fill(Array.from({length:100},(_,i)=>'주자'+i).join('\n'));
  await page.locator('#start').click();await page.clock.fastForward(30000);
  const mobile=await page.evaluate(()=>{
   for(let i=0;i<40;i++)draw();
   const panel=document.getElementById('race-minimap').getBoundingClientRect();
   const canvas=document.getElementById('track').getBoundingClientRect();
   const positions=entrants.map((ball,i)=>MarbleItems.distance(ball,i,progress,events));
   const map=MarbleSide.minimapState(positions,cameraLeft,width,track.distance,'last');
   return {inside:panel.left>=canvas.left&&panel.right<=canvas.right&&panel.top>=canvas.top,
    offscreen:map.offscreen,expectedOffscreen:positions.filter((p,i)=>position(p,i).x<0||position(p,i).x>width).length,total:map.points.length,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.equal(mobile.inside,true);assert.equal(mobile.total,100);
  assert.equal(mobile.offscreen,mobile.expectedOffscreen);assert.equal(mobile.overflow,false);
  await page.locator('.canvas-wrap').screenshot({path:'artifacts/minimap-mobile.png'});
  await page.locator('#skip').click();await page.locator('#clear').click();
  assert.equal(await page.locator('#race-minimap').isHidden(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS: front/rear camera targets, focus names, actual viewport, all markers, offscreen counts, mobile 100-racer map and finish/reset states.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
