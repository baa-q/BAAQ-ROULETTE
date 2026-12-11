
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {plan,distance,phase,finishTime,finishOrder}=require('../race-items.js');
test('items have ordered phases and target another racer',()=>{
 const racers=Array.from({length:12},(_,i)=>({power:1,finish:1,finishAt:.88+.04*i/11}));
 const events=plan(racers,()=>.45);
 assert.ok(events.length>=3);
 assert.ok(events.every((e,i)=>e.kind===(i%2===0?'bubble':'slime')));
 for(const e of events){
  assert.notEqual(e.actor,e.target);
  assert.equal(phase(e.collect,e),'collect');assert.equal(phase(e.use,e),'use');
  assert.equal(phase(e.hit,e),'hit');assert.equal(phase(1,e),'');
 }
 assert.deepEqual(plan(racers.slice(0,1)),[]);
});
test('speed recovers without refunding distance; repeated hits accumulate and change the finish order',()=>{
 const racers=[{power:1,finish:1,finishAt:.9},{power:1,finish:1,finishAt:.91}];
 const events=[{target:0,hit:.3,scale:1},{target:0,hit:.5,scale:1}];
 const loss=t=>distance(racers[0],0,t,[])-distance(racers[0],0,t,events);
 assert.ok(loss(.32)>0);assert.ok(loss(.32)<loss(.38));
 assert.ok(Math.abs(loss(.38)-loss(.48))<1e-12);
 assert.ok(Math.abs(loss(.6)-2*loss(.38))<1e-12);
 assert.ok(Math.abs(loss(.6)-loss(.8))<1e-12);
 const delta=1e-5;
 const normalSpeed=(distance(racers[0],0,.7+delta,[])-distance(racers[0],0,.7,[]))/delta;
 const recoveredSpeed=(distance(racers[0],0,.7+delta,events)-distance(racers[0],0,.7,events))/delta;
 assert.ok(Math.abs(normalSpeed-recoveredSpeed)<1e-9);
 assert.deepEqual(finishOrder(racers,[]),[0,1]);
 assert.deepEqual(finishOrder(racers,events),[1,0]);
 assert.ok(finishTime(racers[0],0,events)>finishTime(racers[0],0,[]));
});
test('every path is continuous, never reverses, and reaches the goal within the runtime even with four hits',()=>{
 for(const seconds of [10,20,30,60]){
  for(const power of [.91,1,1.09]){
   const runner={power,finish:1,finishAt:.92};
   const events=[.31,.505,.715,.8].map(hit=>({target:0,hit,scale:8500/(seconds*1000)}));
   let last=0;
   for(let step=0;step<=10000;step++){
    const current=distance(runner,0,step/10000,events);
    assert.ok(current>=last-1e-12);assert.ok(current-last<.001);last=current;
   }
   assert.equal(last,1);assert.ok(finishTime(runner,0,events)<=1);
  }
 }
});
test('reported finish order matches actual goal crossings with up to 100 participants',()=>{
 for(const n of [2,6,100])for(const seconds of [10,20,30,60]){
  const racers=Array.from({length:n},(_,i)=>({power:.91+(i%19)/100,finish:1,finishAt:.88+.04*i/(n-1)}));
  const events=plan(racers,()=>.43,seconds*1000);
  const order=finishOrder(racers,events);
  assert.equal(new Set(order).size,n);
  let previous=0;
  for(const index of order){
   const time=finishTime(racers[index],index,events);
   assert.ok(time>=previous);previous=time;
   assert.ok(time<=1);
   assert.ok(distance(racers[index],index,time-1e-7,events)<1);
   assert.equal(distance(racers[index],index,time+1e-7,events),1);
  }
 }
});
test('longer tracks preserve speed, permanent loss distance and effect duration',()=>{
 const side=require('../side-scroll.js'),runner={power:1.04,finish:1,finishAt:.92};
 let referenceSpeed,referenceLag;
 for(const seconds of side.RUN_SECONDS){
  const track=side.trackSpec(seconds);
  assert.equal(track.distance/side.trackSpec(10).distance,seconds/10);
  const delta=.00001,p=.4;
  const speed=(distance(runner,0,p+delta,[])-distance(runner,0,p,[]))*track.distance/(delta*track.duration);
  referenceSpeed??=speed;assert.ok(Math.abs(speed-referenceSpeed)<1e-9);
  const events=plan([runner,runner],()=>0,track.duration),e=events[0],time=e.hit+.13*e.scale;
  const lag=(distance(runner,e.target,time,[])-distance(runner,e.target,time,events))*track.distance;
  referenceLag??=lag;assert.ok(Math.abs(lag-referenceLag)<1e-9);
  assert.ok(Math.abs(.12*e.scale*track.duration-1020)<1e-9);
  for(const width of [280,390,1024]){
   const goal=side.START+track.distance-side.camera(1,width,track.distance);assert.ok(goal>30&&goal<width);
  }
  assert.equal(distance(runner,0,1,events),1);
 }
});
test('finish reaction groups have three selected and six other variants with mode-specific feelings',()=>{
 const {reaction}=require('../side-scroll.js');
 for(const mode of ['first','last'])for(const selected of [true,false]){
  const count=selected?3:6,choices=Array.from({length:count},(_,i)=>reaction(mode,selected,i));
  assert.equal(new Set(choices.map(row=>row.text)).size,count);
  assert.ok(choices.every(row=>row.tone===((mode==='last'?!selected:selected)?'happy':'sad')));
  assert.deepEqual(reaction(mode,selected,count),choices[0]);
 }
});

test('item cadence uses real seconds throughout long races, not four fixed rounds',()=>{
 const racers=Array.from({length:12},(_,i)=>({power:1,finish:1,finishAt:.88+.04*i/11}));
 for(const seconds of [10,20,30,60]){
  for(const roll of [0,.4,.84,.9,.999]){
   const events=plan(racers,()=>roll,seconds*1000);
   assert.equal(events[0].collect*seconds,1);
   assert.ok(events.length>=Math.floor((seconds*.88-1.9)/3)+1);
   for(let i=1;i<events.length;i++){
    const gap=(events[i].collect-events[i-1].collect)*seconds;
    assert.ok(gap>=1-1e-8&&gap<=3+1e-8);
   }
   for(const e of events){
    assert.ok(Math.abs((e.use-e.collect)*seconds-.45)<1e-8);
    assert.ok(Math.abs((e.hit-e.collect)*seconds-.9)<1e-8);
    assert.ok((e.hit+.12*e.scale)*seconds<seconds);
   }
  }
 }
 assert.ok(plan(racers,()=>.4,60000).length>30);
 assert.ok(plan(racers,()=>.4,60000).at(-1).collect*60>50);
});
test('dense events retain penalties and never target an already finished racer or exceed the runtime',()=>{
 for(const count of [2,6,100])for(const seconds of [10,20,30,60])for(const roll of [0,.4,.99]){
  const racers=Array.from({length:count},(_,i)=>({power:.91+(i%19)/100,finish:1,finishAt:.88+.04*i/(count-1)}));
  const events=plan(racers,()=>roll,seconds*1000);
  const previous=[];
  for(const e of events){
   assert.ok(distance(racers[e.target],e.target,e.hit,previous)<1);
   assert.ok(distance(racers[e.actor],e.actor,e.hit,previous)<1);
   previous.push(e);
  }
  for(let i=0;i<count;i++){
   assert.ok(finishTime(racers[i],i,events)<=1);
   let last=0;
   for(let step=0;step<=1000;step++){
    const current=distance(racers[i],i,step/1000,events);
    assert.ok(current>=last-1e-12);last=current;
   }
  }
 }
});
