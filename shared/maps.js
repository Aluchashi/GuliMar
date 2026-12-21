export const overlaps=(a,b)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
export const inside=(p,b)=>p.x>b.x && p.x<b.x+b.w && p.y>b.y && p.y<b.y+b.h;
export function checkMap(m,{allowLegacyOverlaps=false}={}) {
  const errors=[];
  if(!m || typeof m.id!=='string' || typeof m.name!=='string' ||
    !Number.isFinite(m.width) || m.width<=0 || !Number.isFinite(m.height) || m.height<=0 ||
    !Number.isInteger(m.maxPlayers) || m.maxPlayers<2 || m.maxPlayers>16 ||
    !Array.isArray(m.solids) || !Array.isArray(m.pickups) || !Array.isArray(m.killZones) ||
    !m.spawns || !['ffa','blue','red'].every(k=>Array.isArray(m.spawns[k]))) return ['Invalid map schema'];
  const rect=(b)=>b && ['x','y','w','h'].every(k=>Number.isFinite(b[k])) && b.w>0 && b.h>0 &&
    b.x>=0 && b.y>=0 && b.x+b.w<=m.width+1e-6 && b.y+b.h<=m.height+1e-6;
  m.solids.forEach((a,i)=>{
    if(!rect(a)) errors.push('Invalid solid '+i);
    m.solids.slice(i+1).forEach((b,j)=>{
      if(overlaps(a,b) && !(allowLegacyOverlaps && m.legacyOverlaps?.some(([x,y])=>x===i && y===i+j+1)))
        errors.push('Overlapping solids '+i+','+(i+j+1));
    });
  });
  const point=(p,label)=>{
    if(!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x<0 || p.y<0 || p.x>=m.width || p.y>=m.height)
      errors.push('Invalid '+label);
    else if(m.solids.some(b=>inside(p,b))) errors.push(label+' inside solid');
  };
  for(const k of ['ffa','blue','red']) {
    if(m.spawns[k].length<(k==='ffa'?m.maxPlayers:Math.ceil(m.maxPlayers/2))) errors.push('Too few '+k+' spawns');
    m.spawns[k].forEach(p=>point(p,k));
  }
  m.pickups.forEach(p=>{point(p,'pickup'); if(!['health','fuel','weapon'].includes(p.type) || !(p.respawnSec>0)) errors.push('Invalid pickup');});
  point(m.flagSpawn,'flagSpawn');
  m.killZones.forEach((p,i)=>{if(!rect(p)) errors.push('Invalid kill zone '+i);});
  return errors;
}
export async function loadMap(id,fetcher=fetch) {
  if(!/^[a-z_]+$/.test(id)) throw new Error('Invalid map id');
  const res=await fetcher('./maps/'+id+'.json');
  if(!res.ok) throw new Error('Map unavailable');
  const map=await res.json();
  if(map.id!==id || checkMap(map,{allowLegacyOverlaps:true}).length) throw new Error('Invalid map');
  return map;
}
