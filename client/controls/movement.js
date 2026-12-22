/* Shared touch mapping and cosmetic movement transitions. */
(function (root) {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function radius(rect) {
    return Math.max(8, Math.min(rect.width, rect.height) * (40 / 152));
  }
  function vector(dx, dy, r) {
    const length = Math.hypot(dx, dy);
    if (!Number.isFinite(length) || !Number.isFinite(r) || r <= 0 || length < 0.001)
      return {x:0, y:0, magnitude:0};
    const magnitude = Math.min(1, length / r);
    return {x:dx / length * magnitude, y:dy / length * magnitude, magnitude};
  }
  function moveSample(x, y, wasJet) {
    const amount = Math.max(0, (Math.abs(x) - 0.24) / 0.76);
    const moveX = Math.sign(x) * Math.min(1, amount);
    const moveJet = wasJet ? y < -0.46 : y < -0.58;
    return {moveX, moveY:y, moveJet};
  }
  function advancePose(rig, anim, dt, reducedMotion = false) {
    const pose = rig.pose || (rig.pose = {run:0, fly:0, jump:0});
    const k = reducedMotion ? 1 : 1 - Math.exp(-18 * Math.max(0, dt));
    for (const key of ['run','fly','jump']) {
      const target = anim === key ? 1 : 0;
      pose[key] += (target - pose[key]) * k;
      if (Math.abs(target - pose[key]) < 0.001) pose[key] = target;
    }
    return pose;
  }
  root.GuliMovement = {radius, vector, moveSample, advancePose, clamp};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GuliMovement;
})(globalThis);
