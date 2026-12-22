/* The catalog already contains the complete map geometry needed at startup. */
(async () => {
  const load = src => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject; document.body.append(s);
  });
  // Optional external geometry import for development. Normal play uses the catalog.
  if (window.GULI_USE_JSON_COLLISION === true) {
    try {
      const maps = await Promise.all(window.GULI_MAPS.map(async m => {
        const response = await fetch('./maps/' + m.id + '.json');
        if (!response.ok) throw new Error('Map unavailable');
        const data = await response.json();
        if (data.id !== m.id || data.solids.length !== m.blocks.length ||
          data.solids.some((b, i) => ['x','y','w','h'].some(k => b[k] !== m.blocks[i][k]))) throw new Error('Map mismatch');
        return data;
      }));
      maps.forEach((m, i) => m.solids.forEach((b, j) => Object.assign(window.GULI_MAPS[i].blocks[j], b)));
    } catch { /* Keep the catalog data. */ }
  }
  await load('client/online/scene.js?v=7');
  await load('client/runtime/game.js?v=41');
  await load('client/controls/layout.js?v=3');
})();
