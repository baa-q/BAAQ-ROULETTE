'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {BASE_FINISH,ATTACKS,plan,distance,phase,finishTime,finishOrder}=require('../race-items.js');
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const runners=n=>Array.from({length:n},(_,i)=>({kind:i%12,tieBreak:n-i-1}));
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function attack(kind,size,target=0){
  return {kind,size,actor:1,target,hit:.3,runtime:10000,
    durationMs:ATTACKS[kind][size],rate:-ATTACKS[kind].slow};
}
test('all characters and lanes have one identical base speed; only exact ties use randomized priority',()=>{
  const group=runners(12);
  group[0].power=.2;group[0].finishAt=.1; // old speed attributes must be inert
  for(const [i,ball] of group.entries()){
    for(const t of [.1,.3,.65,.89]) eq(distance(ball,i,t,[]),t/BASE_FINISH);
    eq(finishTime(ball,i,[]),BASE_FINISH);
  }
  assert.deepEqual(finishOrder(group,[]),group.map((_,i)=>11-i));
  assert.deepEqual(plan(group.slice(0,1)),[]);
});
test('large attacks last longer; speed recovers but lost ground stays; shield nullifies any one hit',()=>{
  const group=runners(2),ball=group[0];
  const loss=(e,t)=>distance(ball,0,t,[])-distance(ball,0,t,[e]);
  for(const kind of ['bubble','banana']){
    const small=attack(kind,'small'),large=attack(kind,'large');
    const between=.3+(small.durationMs+large.durationMs)/20000;
    assert.ok(loss(large,between)>loss(small,between));
    eq(loss(small,between),loss(small,.55));
    eq(loss(large,.55),large.durationMs*ATTACKS[kind].slow/10000/BASE_FINISH);
    eq(loss(large,.6),loss(large,.7));
    eq(loss({...large,blocked:true},.55),0);
    assert.ok(finishTime(ball,0,[large])>finishTime(ball,0,[]));
  }
  const skate={target:0,kind:'skate',hit:.2,runtime:10000,durationMs:550,rate:.36};
  assert.deepEqual(finishOrder(group,[skate]),[0,1]);
  assert.deepEqual(finishOrder(group,[skate,attack('bubble','large')]),[1,0]);
  assert.deepEqual(finishOrder(group,[skate,{...attack('bubble','large'),blocked:true}]),[0,1]);
});
test('randomized attacks respect strict direction and can skip adjacent racers; no shield blocks twice',()=>{
  let nonAdjacent=0,blocks=0,large=0,banana=0,bubble=0,shields=0,skate=0;
  const group=runners(12);
  for(let seed=1;seed<=150;seed++){
    const events=plan(group,random(seed*1021),30000), active=new Map();
    assert.equal(events[0].kind,'skate');
    for(const [j,e] of events.entries()){
      const before=events.slice(0,j);
      assert.equal(phase(e.collect,e),'collect');assert.equal(phase(e.use,e),'use');
      assert.equal(phase(e.hit,e),'hit');assert.equal(phase(1,e),'');
      if(e.kind==='shield'){shields++;active.set(e.actor,e);assert.equal(e.actor,e.target);continue;}
      if(e.kind==='skate'){skate++;assert.equal(e.actor,e.target);continue;}
      const direction=e.kind==='bubble'?1:-1;
      if(direction===1) bubble++; else banana++;
      const hit=group.map((p,i)=>distance(p,i,e.hit,before));
      const use=group.map((p,i)=>distance(p,i,e.use,before));
      assert.ok((hit[e.target]-hit[e.actor])*direction>0);
      assert.ok((use[e.target]-use[e.actor])*direction>0);
      if(hit.some(p=>(p-hit[e.actor])*direction>0&&(hit[e.target]-p)*direction>0)) nonAdjacent++;
      if(e.size==='large')large++;
      assert.equal(e.durationMs,ATTACKS[e.kind][e.size]);
      if(e.blocked){blocks++;assert.equal(active.get(e.target)?.shieldEnd,e.hit);active.delete(e.target);}
      else assert.ok(!(active.get(e.target)?.shieldEnd>e.hit));
    }
  }
  for(const count of [nonAdjacent,blocks,large,banana,bubble,shields,skate]) assert.ok(count>0);
});
test('all four race times finish smoothly and support genuine leader changes',()=>{
  let reversals=0;
  for(const n of [2,6,12,100])for(const seconds of [10,20,30,60]){
    for(let seed=1;seed<=14;seed++){
      const group=runners(n),events=plan(group,random(seed*179),seconds*1000);
      const order=finishOrder(group,events);
      assert.equal(new Set(order).size,n);
      assert.ok(events.length>=(seconds===60?17:2));
      eq(events[0].collect*seconds,.21);
      const opening=events.filter(e=>e.hit*seconds<3);
      assert.equal(opening.length,4);
      assert.equal(opening[0].kind,'skate');
      assert.ok(opening.filter(e=>['bubble','banana'].includes(e.kind)).length>=2);
      assert.ok(opening.every(e=>e.opening && e.size!=='large'));
      assert.ok(opening[0].hit*seconds<.7);
      if(order[0]!==events[0].actor)reversals++;
      for(const [j,e] of events.entries()){
        if(j>0)assert.ok((e.collect-events[j-1].collect)*seconds>=(e.opening?.6:1));
        assert.ok(distance(group[e.actor],e.actor,e.hit,events.slice(0,j))<1);
      }
      let lastArrival=0;
      for(const i of order){
        const arrival=finishTime(group[i],i,events);
        assert.ok(arrival>=lastArrival-1e-9 && arrival<=1);lastArrival=arrival;
        let previous=0;
        for(let tick=0;tick<=100;tick++){
          const p=distance(group[i],i,tick/100,events);
          assert.ok(p>=previous && p-previous<.016);previous=p;
        }
        assert.equal(previous,1);
      }
    }
  }
  assert.ok(reversals>=75);
});
test('finish reactions keep distinct variants and mode-specific feelings',()=>{
  const {reaction}=require('../side-scroll.js');
  for(const mode of ['first','last'])for(const selected of [true,false]){
    const count=selected?3:6,choices=Array.from({length:count},(_,i)=>reaction(mode,selected,i));
    assert.equal(new Set(choices.map(row=>row.text)).size,count);
    assert.ok(choices.every(row=>row.tone===((mode==='last'?!selected:selected)?'happy':'sad')));
  }
});
test('a slip visibly spins, a balloon lifts and traps; both end with the actual speed penalty',()=>{
 const {impactPose,captiveBubble}=require('../side-scroll');
 for(const kind of ['banana','bubble'])for(const size of ['small','large']){
  const start=.2,end=start+ATTACKS[kind][size]/10000;
  const e={kind,size,hit:start,effectEnd:end};
  assert.equal(impactPose(e,start-.001,2),null);
  assert.equal(impactPose(e,end,2),null);
  assert.equal(impactPose({...e,blocked:true},start+.001,2),null);
  const pose=impactPose(e,start+(end-start)*.43,2);
  if(kind==='banana'){assert.ok(pose.angle>2);assert.equal(pose.bubble,0);}
  else {
   assert.equal(pose.angle,0);assert.ok(pose.lift>15 && pose.bubble>.9);
   const paints=[];captiveBubble({save(){},restore(){},fillRect(x,y,w,h){paints.push([this.fillStyle,x,y,w,h]);}},40,40,2,pose.bubble);
   assert.ok(paints.some(([color])=>color==='#d8ffff'));
   assert.ok(paints.some(([color])=>color==='#0c9eda62'));
  }
 }
});
