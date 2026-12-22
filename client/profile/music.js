/* Optional quiet, synthesized menu/game music. Starts only after an audio gesture. */
(function (root) {
  'use strict';
  function createMusic() {
    let context = null, output = null, timer = null, nextTime = 0, note = 0;
    const melody = [0, 7, 12, 14, 12, 7, 5, 7, 0, 7, 10, 12, 10, 7, 5, 2];
    function stop() {
      if (timer !== null) { clearInterval(timer); timer = null; }
      if (output && context) output.gain.setTargetAtTime(0, context.currentTime, .05);
    }
    function schedule() {
      if (!context || !output) return;
      if (nextTime < context.currentTime) nextTime = context.currentTime + .04;
      while (nextTime < context.currentTime + .18) {
        const t = nextTime, pitch = 220 * Math.pow(2, melody[note % melody.length] / 12);
        const osc = context.createOscillator(), env = context.createGain();
        osc.type = 'sine'; osc.frequency.value = pitch;
        env.gain.setValueAtTime(.0001, t);
        env.gain.exponentialRampToValueAtTime(.11, t + .06);
        env.gain.exponentialRampToValueAtTime(.0001, t + .8);
        osc.connect(env); env.connect(output);
        osc.onended = () => { osc.disconnect(); env.disconnect(); };
        osc.start(t); osc.stop(t + .82);
        note++; nextTime += .43;
      }
    }
    function sync(ac, volume, muted, hidden) {
      if (!ac || muted || hidden || volume <= 0) { stop(); return; }
      if (context !== ac) {
        stop(); if (output) output.disconnect();
        context = ac; output = context.createGain(); output.gain.value = 0; output.connect(context.destination);
      }
      output.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * .45, context.currentTime, .06);
      if (timer === null) {
        nextTime = context.currentTime + .04; schedule(); timer = setInterval(schedule, 100);
      }
    }
    return {sync, stop};
  }
  root.GuliMusic = {createMusic};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GuliMusic;
})(globalThis);
