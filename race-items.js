(function (root) {
  'use strict';
  const BASE_FINISH = .915;
  const OPENING_SPAWNS = [210, 920, 1630, 2340];
  const OPENING_END_MS = 3000;
  const TIE_EPSILON = 1e-9;
  const ATTACKS = Object.freeze({
    bubble: Object.freeze({small: 600, large: 1200, slow: .43}),
    banana: Object.freeze({small: 400, large: 900, slow: .44})
  });
  const clamp = n => Math.max(0, Math.min(1,n));
  const activeMs = (t,e) => Math.max(0,Math.min(e.durationMs,(t-e.hit)*e.runtime));
  function distance(_ball,index,t,events) {
    let adjusted = Math.max(0,t);
    for (const e of events) {
      if(e.target!==index || e.blocked || !e.rate || t<=e.hit) continue;
      // Return to the one shared base speed without refunding the distance lost/gained.
      adjusted += activeMs(t,e)*e.rate/e.runtime;
    }
    return clamp(adjusted/BASE_FINISH);
  }
  function uniformUnit() {
    const words = new Uint32Array(1);
    root.crypto.getRandomValues(words);
    return words[0]/4294967296;
  }
  function plan(entrants, random = uniformUnit, duration = 10000) {
    const n=entrants.length;
    if(n<2) return [];
    const runtime=Math.max(8500,duration),scale=8500/runtime;
    const events=[], shields=Array(n), busyUntil=Array(n).fill(0), lastHit=Array(n).fill(-Infinity);
    const unit=()=>Math.max(0,Math.min(.999999999,random()));
    const sample=pool=>pool[Math.floor(unit()*pool.length)];
    function weighted(pool,weight) {
      let pick=unit()*pool.reduce((total,x)=>total+weight(x),0);
      for(const x of pool){pick-=weight(x);if(pick<0)return x;}
      return pool.at(-1);
    }
    const positionsAt=t=>entrants.map((runner,i)=>distance(runner,i,t,events));
    const epsilon=TIE_EPSILON;
    for(let slot=0,spawnMs=OPENING_SPAWNS[0];spawnMs<=runtime-2100;slot++) {
      const opening=slot<OPENING_SPAWNS.length;
      const use=(spawnMs+(opening?195:430))/runtime,hitMs=spawnMs+(opening?435:850),hit=hitMs/runtime;
      // Once the leader is about to finish, stand back and let the actual finish play.
      if(Math.max(...positionsAt((hitMs+1100)/runtime))>=1) break;
      const before=positionsAt(use),positions=positionsAt(hit);
      const live=entrants.map((_,i)=>i).filter(i=>positions[i]<1);
      if(live.length<2) break;
      const leader=Math.max(...positions);
      const room={};// List possible actors and directional targets for each attack.
      for(const kind of ['bubble','banana']) {
        const sign=kind==='bubble'?1:-1;
        room[kind]=live.map(actor=>({actor,targets:live.filter(target=>{
          if((before[target]-before[actor])*sign<=epsilon ||
            (positions[target]-positions[actor])*sign<=epsilon) return false;
          const shield=shields[target]?.shieldEnd>hit;
          if(shield) return true;
          if(busyUntil[target]>hitMs || hitMs-lastHit[target]<980) return false;
          const small=ATTACKS[kind];
          return distance(entrants[target],target,1-small.small*small.slow/runtime,events)>=1;
        })})).filter(row=>row.targets.length);
      }
      const skatePool=live.filter(i=>busyUntil[i]<=hitMs && leader-positions[i]>epsilon);
      const shieldPool=live.filter(i=>!(shields[i]?.shieldEnd>hit));
      const involved=new Set(Object.values(room).flatMap(rows=>rows.flatMap(row=>row.targets)));
      const activeDefense=shieldPool.filter(i=>involved.has(i));
      const choices=[];
      if(room.bubble.length) choices.push('bubble','bubble','bubble','bubble');
      if(room.banana.length) choices.push('banana','banana','banana','banana');
      // Establish motion quickly: if an attack is possible in the opening, use it.
      if(!opening || !choices.length){
        if(skatePool.length) choices.push('skate','skate','skate');
        if(shieldPool.length) choices.push('shield','shield');
      }
      // Everyone starts level. A visible, randomly awarded short board ride
      // opens the race before strictly ahead/behind attacks become available.
      const kind=events.length ? sample(choices) : 'skate';
      if(kind){
        const event={kind,collect:spawnMs/runtime,use,hit,scale,runtime,opening,flash:opening?265/runtime:.12*scale};
        if(kind==='skate'){
          const eligible=events.length?skatePool:live;
          // Sample runners at the back rather than always favoring the last slot.
          const trailing=eligible.filter(i=>leader-positions[i]+epsilon>=
            Math.max(0,...eligible.map(j=>leader-positions[j]))*.42);
          const actor=sample(trailing);
          const gapMs=(leader-positions[actor])*BASE_FINISH*runtime;
          const durationMs=events.length?Math.min(880,Math.max(460,gapMs/.36*.9)):550;
          Object.assign(event,{actor,target:actor,durationMs,rate:.36,effectEnd:hit+durationMs/runtime});
          busyUntil[actor]=hitMs+durationMs;
        } else if(kind==='shield'){
          const actor=unit()<.76 && activeDefense.length ? sample(activeDefense) : sample(shieldPool);
          Object.assign(event,{actor,target:actor,shieldEnd:Math.min(1,(hitMs+3200)/runtime)});
          shields[actor]=event;
        } else {
          const {actor,targets}=sample(room[kind]);
          const target=weighted(targets,i=>1/(1+Math.abs(positions[i]-positions[actor])*runtime/280));
          const strength=ATTACKS[kind];
          const blocked=Boolean(shields[target]?.shieldEnd>hit);
          const canUseLarge=blocked || distance(entrants[target],target,1-strength.large*strength.slow/runtime,events)>=1;
          const size=!opening && hitMs>=OPENING_END_MS && hit>.27 && canUseLarge && unit()<.36?'large':'small';
          const durationMs=strength[size];
          Object.assign(event,{actor,target,size,durationMs,rate:-strength.slow,blocked,effectEnd:hit+(blocked?0:durationMs/runtime)});
          if(blocked) shields[target].shieldEnd=hit;
          else {
            busyUntil[target]=hitMs+durationMs+280;
            lastHit[target]=hitMs;
          }
        }
        events.push(event);
      }
      const roll=unit();
      if(slot+1<OPENING_SPAWNS.length){
        spawnMs=OPENING_SPAWNS[slot+1]+Math.floor(roll*85);
      }else if(opening){
        spawnMs=3610+Math.floor(roll*480);
      }else{
        spawnMs+=1150+(roll<.86?roll/.86*760:760+(roll-.86)/.14*1060);
      }
    }
    return events;
  }
  function phase(t,e) {
    if (t>=e.hit && t<e.hit+(e.flash??.12*(e.scale??1))) return 'hit';
    if (t>=e.use && t<e.hit) return 'use';
    if (t>=e.collect && t<e.use) return 'collect';
    return '';
  }
  function finishTime(ball,index,events){
    let low=0,high=2;
    for(let step=0;step<49;step++){
      const mid=(low+high)/2;
      if(distance(ball,index,mid,events)>=1)high=mid;else low=mid;
    }
    return high;
  }
  function finishOrder(entrants,events) {
    return entrants.map((ball,index)=>({index,time:finishTime(ball,index,events),tie:ball.tieBreak??index}))
      .sort((a,b)=>Math.round(a.time/TIE_EPSILON)-Math.round(b.time/TIE_EPSILON) || a.tie-b.tie).map(row=>row.index);
  }
  const api={BASE_FINISH,ATTACKS,uniformUnit,plan,distance,phase,finishTime,finishOrder};
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.MarbleItems=api;
})(globalThis);
