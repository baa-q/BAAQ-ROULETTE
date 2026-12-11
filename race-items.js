(function (root) {
  'use strict';
  const clamp = n => Math.max(0, Math.min(1, n));
  const base = (ball, t) => Math.pow(Math.max(0,t) / (ball.finishAt ?? 1), ball.power) * ball.finish;
  function slowAt(t, hit, scale = 1) {
    const age = (t - hit) / scale;
    if (age <= 0) return 0;
    if (age < .065) return scale * age * .34;
    // Speed returns to normal; distance already lost is never refunded.
    return scale * .065 * .34;
  }
  function distance(ball, index, t, events) {
    return clamp(base(ball, t) - events.reduce((lag, e) =>
      lag + (e.target === index ? slowAt(t, e.hit, e.scale) : 0), 0));
  }

  function plan(entrants, random = Math.random, duration = 8500) {
    if (entrants.length < 2) return [];
    const runtime=Math.max(8500,duration),scale=8500/runtime;
    const events=[];
    let lastTarget=-1,spawnMs=1000,round=0;
    // Schedule in wall-clock seconds, not fractions of the course.
    // Leave enough time for the last throw and slowdown before the finish.
    while(spawnMs<=runtime-2400){
      const kind=round++%2===0?'bubble':'slime';
      const event={kind,collect:spawnMs/runtime,use:(spawnMs+450)/runtime,hit:(spawnMs+900)/runtime,scale};
      const order=entrants.map((ball,i)=>({i,p:distance(ball,i,event.hit,events)}))
        .filter(row=>row.p<1).sort((a,b)=>a.p-b.p || a.i-b.i);
      const pairs=order.slice(0,-1).map((entry,i)=>kind==='bubble'
        ? [entry.i,order[i+1].i] : [order[i+1].i,entry.i]);
      // Never cancel an existing penalty or force a late racer to teleport.
      // Only target racers who can still finish within the chosen runtime.
      const eligible=pairs.filter(([actor,target])=>
        distance(entrants[target],target,1,[...events,{...event,actor,target}])>=1);
      const alternatives=eligible.filter(pair=>pair[1]!==lastTarget);
      const pool=alternatives.length?alternatives:eligible;
      if(pool.length){
        const [actor,target]=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
        events.push({...event,actor,target});lastTarget=target;
      }
      // Usually 1–2 seconds, occasionally 2–3 seconds.
      const roll=Math.max(0,Math.min(.999999,random()));
      spawnMs+=1000+(roll<.85?roll/.85:1+(roll-.85)/.15)*1000;
    }
    return events;
  }
  function phase(t, e) {
    if (t >= e.hit && t < e.hit+.12*(e.scale ?? 1)) return 'hit';
    if (t >= e.use && t < e.hit) return 'use';
    if (t >= e.collect && t < e.use) return 'collect';
    return '';
  }
  function finishTime(ball,index,events){
    let low=0,high=2;
    for(let step=0;step<60;step++){
      const mid=(low+high)/2;
      if(distance(ball,index,mid,events)>=1)high=mid;
      else low=mid;
    }
    return high;
  }
  function finishOrder(entrants,events){
    return entrants.map((ball,index)=>({index,time:finishTime(ball,index,events)}))
      .sort((a,b)=>a.time-b.time || a.index-b.index).map(row=>row.index);
  }
  const api = {plan, distance, phase, finishTime, finishOrder};
  if (typeof module === 'object' && module.exports) module.exports=api;
  else root.MarbleItems=api;
})(globalThis);
