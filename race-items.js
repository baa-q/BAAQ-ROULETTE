(function (root) {
  'use strict';
  const rounds = [
    { kind: 'bubble', collect: .16, use: .225, hit: .31 },
    { kind: 'slime', collect: .36, use: .425, hit: .505 },
    { kind: 'bubble', collect: .57, use: .64, hit: .715 },
    { kind: 'slime', collect: .75, use: .78, hit: .80 },
  ];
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
    const scale = 8500 / Math.max(8500, duration);
    if (entrants.length < 2) return [];
    let lastTarget = -1;
    const events=[];
    for (const round of rounds) {
      const order = entrants.map((ball, i) => ({i, p:distance(ball,i,round.hit,events)}))
        .sort((a,b) => a.p-b.p || a.i-b.i);
      const pairs = order.slice(0, -1).map((entry, i) => round.kind === 'bubble'
        ? [entry.i, order[i+1].i] : [order[i+1].i, entry.i]);
      const alternatives = pairs.filter(pair => pair[1] !== lastTarget);
      const pool = alternatives.length ? alternatives : pairs;
      const [actor, target] = pool[Math.floor(random()*pool.length)];
      lastTarget=target;
      events.push({...round, collect:round.hit-(round.hit-round.collect)*scale, use:round.hit-(round.hit-round.use)*scale, scale, actor, target});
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
