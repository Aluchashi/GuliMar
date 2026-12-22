/* Frame cadence and map preparation timings, independent of simulation time. */
(function (root) {
  'use strict';
  function createMeter() {
    let previous = null, elapsed = 0, frames = 0, reading = null, loadMs = null;
    function reset() { previous = null; elapsed = 0; frames = 0; reading = null; }
    function sample(now) {
      if (!Number.isFinite(now)) return null;
      if (previous === null) { previous = now; return null; }
      const delta = now - previous; previous = now;
      if (delta <= 0 || delta > 1000) { reset(); previous = now; return null; }
      elapsed += delta; frames++;
      if (elapsed < 500) return null;
      reading = {fps: frames * 1000 / elapsed, frameMs: elapsed / frames};
      elapsed = 0; frames = 0;
      return reading;
    }
    function recordLoad(start, end) {
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) loadMs = end - start;
      return loadMs;
    }
    return {sample, reset, recordLoad, get loadMs() { return loadMs; }};
  }
  root.GuliPerformance = {createMeter};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GuliPerformance;
})(globalThis);
