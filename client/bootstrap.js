/* Keep the authored blocks as a fallback when JSON cannot be loaded. */
(async()=>{
  const load=src=>new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.body.append(s);
  });
  if(window.GULI_USE_JSON_COLLISION!==false) {
    try {
      const maps=await Promise.all(window.GULI_MAPS.map(async m=>{
        const response=await fetch('./maps/'+m.id+'.json');
        if(!response.ok) throw new Error('Map unavailable');
        const data=await response.json();
        if(data.id!==m.id || data.solids.length!==m.blocks.length ||
          data.solids.some((b,i)=>['x','y','w','h'].some(k=>b[k]!==m.blocks[i][k]))) throw new Error('Map mismatch');
        return data;
      }));
      maps.forEach((m,i)=>m.solids.forEach((b,j)=>Object.assign(window.GULI_MAPS[i].blocks[j],b)));
    } catch { /* Original blocks remain in use. */ }
  }
  await load('client/online/scene.js?v=5');
  await load('client/runtime/game.js?v=36');
  await load('client/controls/layout.js?v=2');
})();
