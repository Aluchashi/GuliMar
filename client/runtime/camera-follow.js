/* Camera positioning is visual only and shared by both match modes. */
(function (root) {
  'use strict';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function follow({camera, player, world, viewW, viewH, zoom, zoomTarget, maxSpeed, reducedMotion}, dt) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.15);
    let z = zoom == null ? zoomTarget : zoom;
    z += (zoomTarget - z) * (1 - Math.exp(-12 * step));
    if (Math.abs(zoomTarget - z) < 0.0004) z = zoomTarget;
    const scale = clamp(z, 0.4, 2.6);
    const width = viewW / scale, height = viewH / scale;
    const speed = clamp((player.vx || 0) / maxSpeed, -1, 1);
    const lead = reducedMotion ? 0 : speed * Math.min(width * 0.12, 120);
    const x = clamp(player.x - width / 2 + lead, 0, Math.max(0, world.w - width));
    const y = clamp(player.y - height / 2 + 40, 0, Math.max(0, world.h - height));
    const k = 1 - Math.exp(-7 * step);
    camera.x += (x - camera.x) * k;
    camera.y += (y - camera.y) * k;
    camera.x = clamp(camera.x, 0, Math.max(0, world.w - width));
    camera.y = clamp(camera.y, 0, Math.max(0, world.h - height));
    return z;
  }
  root.GuliCamera = {follow};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GuliCamera;
})(globalThis);
