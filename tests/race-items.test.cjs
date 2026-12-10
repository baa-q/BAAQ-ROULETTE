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
