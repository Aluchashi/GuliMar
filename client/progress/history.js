/* Local match history. Keep storage failures harmless in private browsing. */
(function (root) {
  'use strict';
  const KEY = 'gulimar_history_v1';
  function load(storage) {
    try {
      const rows = JSON.parse(storage.getItem(KEY) || '[]');
      return Array.isArray(rows) ? rows.filter(r => r && typeof r.mapId === 'string' && Number.isFinite(r.kills) && Number.isFinite(r.deaths)).slice(0, 50) : [];
    } catch (_) { return []; }
  }
  function record(storage, match) {
    const rows = [match, ...load(storage)].slice(0, 50);
    try {
      const previous = loadBadges(storage);
      const unlocked = achievements(rows).filter(a => a.unlocked).map(a => a.id);
      storage.setItem(KEY + '_badges', JSON.stringify([...new Set([...previous, ...unlocked])]));
      storage.setItem(KEY, JSON.stringify(rows));
    } catch (_) { /* storage unavailable */ }
    return rows;
  }
  function summarize(rows, mapId) {
    const matches = rows.filter(r => !mapId || r.mapId === mapId);
    return {
      played: matches.length,
      wins: matches.filter(r => r.won).length,
      best: matches.reduce((best, r) => Math.max(best, r.kills), 0),
      kills: matches.reduce((sum, r) => sum + r.kills, 0),
      deaths: matches.reduce((sum, r) => sum + r.deaths, 0),
    };
  }
  function loadBadges(storage) {
    try {
      const ids = JSON.parse(storage.getItem(KEY + '_badges') || '[]');
      return Array.isArray(ids) ? ids : [];
    } catch (_) { return []; }
  }
  function achievements(rows, saved = []) {
    return [
      { id: 'first', label: 'প্রথম ম্যাচ', unlocked: rows.length > 0 },
      { id: 'win', label: 'প্রথম জয়', unlocked: rows.some(r => r.won) },
      { id: 'explore', label: 'তিন ম্যাপ', unlocked: new Set(rows.map(r => r.mapId)).size >= 3 },
      { id: 'regular', label: 'দশ ম্যাচ', unlocked: rows.length >= 10 },
    ].map(a => ({ ...a, unlocked: a.unlocked || saved.includes(a.id) }));
  }
  const api = { load, record, summarize, achievements, loadBadges };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GuliProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
