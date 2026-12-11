'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,distance,phase}=require('../race-items.js');

test('alternate cartoon items target another racer at ordered checkpoints',()=>{
  const entrants=Array.from({length:12},(_,i)=>({power:1+i*.02,finish:i===2?1:.9}));
  const events=plan(entrants,()=>.45);
  assert.deepEqual(events.map(e=>e.kind),['bubble','slime','bubble','slime']);
  for (const e of events) {
    assert.ok(e.actor!==e.target);
    assert.equal(phase(e.collect,e),'collect');
    assert.equal(phase(e.use,e),'use');
    assert.equal(phase(e.hit,e),'hit');
    assert.equal(phase(1,e),'');
  }
  assert.deepEqual(plan(entrants.slice(0,1)),[]);
});
test('a hit temporarily reduces speed without reversing or changing the finish',()=>{
  for (let winner=0;winner<6;winner++) {
    const racers=Array.from({length:6},(_,i)=>({power:.8+i*.12,finish:i===winner?1:.72+i*.034}));
    for (const r of [0,.4,.9999]) {
      const events=plan(racers,()=>r);
      for (const e of events) {
        const t=e.hit+.025;
        assert.ok(distance(racers[e.target],e.target,t,events)<distance(racers[e.target],e.target,t,[]));
      }
      for (let i=0;i<racers.length;i++) {
        let last=0;
        for(let step=0;step<=1000;step++){
          const d=distance(racers[i],i,step/1000,events);
          assert.ok(d>=last);last=d;
        }
        assert.equal(last,racers[i].finish);
      }
    }
  }
});

test('longer races extend distance proportionally and keep world speed and item effects unchanged',()=>{
  const side=require('../side-scroll.js');
  const runner={power:1.04,finish:1,finishAt:.96};
  let referenceSpeed,referenceLag;
  for(const seconds of side.RUN_SECONDS){
    const track=side.trackSpec(seconds);
    assert.equal(track.distance/side.trackSpec(10).distance,seconds/10);
    const p=.4,delta=.00001;
    const speed=(distance(runner,0,p+delta,[])-distance(runner,0,p,[]))*track.distance/(delta*track.duration);
    referenceSpeed??=speed;assert.ok(Math.abs(speed-referenceSpeed)<1e-9);
    const events=plan([runner,runner],()=>0,track.duration);
    const e=events[0],time=e.hit+.025*e.scale;
    const lag=(distance(runner,e.target,time,[])-distance(runner,e.target,time,events))*track.distance;
    referenceLag??=lag;assert.ok(Math.abs(lag-referenceLag)<1e-9);
    assert.ok(Math.abs(.12*e.scale*track.duration-1020)<1e-9);
    for(const width of [280,390,1024]){
      const goal=side.START+track.distance-side.camera(1,width,track.distance);
      assert.ok(goal>30&&goal<width);
    }
    assert.equal(distance(runner,0,1,events),1);
  }
  for(const value of [null,-1,0,11,Infinity,'bad'])assert.equal(side.trackSpec(value).duration,10000);
});
