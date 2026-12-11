(function (root) {
  'use strict';
  const rounds = [
    { kind: 'bubble', collect: .16, use: .225, hit: .31 },
    { kind: 'slime', collect: .36, use: .425, hit: .505 },
    { kind: 'bubble', collect: .57, use: .64, hit: .715 },
    { kind: 'slime', collect: .75, use: .78, hit: .80 },
  ];
  const clamp = n => Math.max(0, Math.min(1, n));
  const base = (ball, t) => Math.pow(clamp(t / (ball.finishAt ?? 1)), ball.power) * ball.finish;
  function slowAt(t, hit, scale = 1) {
    const age = (t - hit) / scale;
    if (age <= 0) return 0;
    if (age < .065) return scale * age * .34;
    return scale * .065 * .34 * Math.max(0, 1 - (age - .065) / .055);
  }
  function distance(ball, index, t, events) {
    return clamp(base(ball, t) - events.reduce((lag, e) =>
      lag + (e.target === index ? slowAt(t, e.hit, e.scale) : 0), 0));
  }
  function plan(entrants, random = Math.random, duration = 8500) {
    const scale = 8500 / Math.max(8500, duration);
    if (entrants.length < 2) return [];
    let lastTarget = -1;
    return rounds.map(round => {
      const order = entrants.map((ball, i) => ({i, p:base(ball, round.hit)}))
        .sort((a,b) => a.p-b.p || a.i-b.i);
      const pairs = order.slice(0, -1).map((entry, i) => round.kind === 'bubble'
        ? [entry.i, order[i+1].i] : [order[i+1].i, entry.i]);
      const alternatives = pairs.filter(pair => pair[1] !== lastTarget);
      const pool = alternatives.length ? alternatives : pairs;
      const [actor, target] = pool[Math.floor(random()*pool.length)];
      lastTarget=target;
      return {...round, collect:round.hit-(round.hit-round.collect)*scale, use:round.hit-(round.hit-round.use)*scale, scale, actor, target};
    });
  }
  function phase(t, e) {
    if (t >= e.hit && t < e.hit+.12*(e.scale ?? 1)) return 'hit';
    if (t >= e.use && t < e.hit) return 'use';
    if (t >= e.collect && t < e.use) return 'collect';
    return '';
  }
  const api = {plan, distance, phase};
  if (typeof module === 'object' && module.exports) module.exports=api;
  else root.MarbleItems=api;
})(globalThis);
