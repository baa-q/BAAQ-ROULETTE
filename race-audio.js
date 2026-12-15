/* Original four-bar tune and synthesized game cues, no external assets. */
(() => {
  'use strict';
  const key = 'baaq-marble-race-audio';
  let enabled = true;
  try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, music, effects, tick = 0, next = 0, step = 0, running = false, generation = 0, duckUntil = 0;
  const beat = .255;
  const lead = [72,76,79,81,79,76,74,null, 71,74,77,79,77,74,72,null,
    69,72,76,79,76,72,71,null, 67,71,74,77,76,74,71,null];
  const bass = [48,55,50,55,45,52,43,50];
  const cues = {
    start:   [[60,0,.12],[64,.095,.14],[67,.19,.15],[72,.285,.27]],
    collect: [[79,0,.12],[84,.055,.13]],
    banana:  [[64,0,.12,51],[57,.07,.21,43]],
    bubble:  [[63,0,.11,76],[69,.07,.16,84],[84,.145,.15,90]],
    blocked: [[47,0,.14,38],[55,.035,.105,43]],
    shield:  [[59,0,.12],[66,.075,.16],[71,.15,.24]],
    skate:   [[46,0,.13,57],[57,.045,.16,74],[65,.115,.22,88]],
    finish:  [[67,0,.19],[72,.13,.21],[76,.26,.22],[79,.39,.22],[84,.52,.36]],
  };
  function setup() {
    if (!Audio) return false;
    try {
      if (!context) {
        context = new Audio();
        music = context.createGain();
        effects = context.createGain();
        music.gain.value = 0;
        effects.gain.value = enabled ? .62 : 0;
        music.connect(context.destination);
        effects.connect(context.destination);
      }
      return true;
    } catch { return false; }
  }
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  function note(bus, midi, at, len, loud, kind = 'triangle', glide) {
    const node = context.createOscillator(), env = context.createGain();
    node.type = kind;
    node.frequency.setValueAtTime(hz(midi), at);
    if (glide != null) node.frequency.exponentialRampToValueAtTime(hz(glide), at + len * .78);
    const attack = Math.min(.022, len * .19);
    env.gain.setValueAtTime(.00005, at);
    env.gain.exponentialRampToValueAtTime(loud, at + attack);
    env.gain.exponentialRampToValueAtTime(.00005, at + len);
    node.connect(env); env.connect(bus);
    node.start(at); node.stop(at + len + .005);
    node.onended = () => { node.disconnect(); env.disconnect(); };
  }
  function gain(bus, value, time = .035) {
    const at = context.currentTime;
    bus.gain.cancelScheduledValues(at);
    bus.gain.setTargetAtTime(value, at, time);
  }
  function endLoop() {
    if (tick) clearInterval(tick);
    tick = 0; duckUntil = 0;
    if (music) gain(music, 0, .055);
  }
  function schedule() {
    if (context.state !== 'running' || document.hidden || !running || !enabled) return;
    const now = context.currentTime;
    if (next < now) next = now + .035;
    while (next < now + .12) {
      const tone = lead[step % lead.length];
      if (tone != null) note(music, tone, next, .205, .084, 'triangle');
      if (step % 4 === 0) {
        note(music, bass[(step / 4) % bass.length], next, .41, .12, 'sine');
        note(music, bass[(step / 4) % bass.length] + 19, next + .021, .19, .023, 'triangle');
      } else if (step % 4 === 2) {
        note(music, bass[(step / 4 | 0) % bass.length] + 12, next, .19, .055, 'sine');
      }
      step = (step + 1) % lead.length;
      next += beat;
    }
  }
  function playCue(name, big = false) {
    if (!enabled || !context || context.state !== 'running' || document.hidden || !Object.hasOwn(cues, name)) return;
    const at = context.currentTime + .008;
    const phrase = cues[name], round = ['blocked','banana','skate'].includes(name);
    if (tick) {
      duckUntil = Math.max(duckUntil, at + phrase.at(-1)[1] + .17);
      gain(music, .17, .018);
      music.gain.setTargetAtTime(.34, duckUntil, .095);
    }
    for (const [midi, delay, len, glide] of phrase)
      note(effects, midi, at + delay, len, big ? .18 : .127, round ? 'sine' : 'triangle', glide);
  }
  function wake(startCue) {
    if (!enabled || !running || document.hidden || !setup()) return;
    const ticket = generation;
    // Invoke resume synchronously within the input event on browsers that require a gesture.
    function ready() {
      if (ticket !== generation || !enabled || !running || document.hidden || context.state !== 'running') return;
      if (!tick) {
        next = context.currentTime + (startCue ? .36 : .05);
        gain(music, .34, .075);
        schedule();
        tick = setInterval(schedule, 48);
      }
      if (startCue) playCue('start', true);
    }
    try {
      if (context.state === 'running') ready();
      else Promise.resolve(context.resume()).then(ready, () => {});
    } catch {}
  }
  function start() {
    if (running) { wake(false); return; }
    running = true; step = 0; ++generation;
    wake(true);
  }
  function stop() {
    running = false; ++generation;
    endLoop();
  }
  function setEnabled(value) {
    enabled = Boolean(value);
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    if (effects) gain(effects, enabled && !document.hidden ? .62 : 0, .026);
    if (!enabled) { ++generation; endLoop(); }
    else wake(false);
    return enabled;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { ++generation; endLoop(); if (effects) gain(effects,0,.03); }
    else { if (effects && enabled) gain(effects,.62); wake(false); }
  });
  window.addEventListener('pagehide', stop);
  window.MarbleRaceAudio = Object.freeze({enabled: () => enabled, setEnabled, start, stop, cue: playCue});
})();
