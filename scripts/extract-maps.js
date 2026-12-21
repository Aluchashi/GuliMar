'use strict';
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const root=path.resolve(__dirname,'..');
function originalMaps() {
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'client/maps/catalog.js'),'utf8'),context);
  return JSON.parse(JSON.stringify(context.window.GULI_MAPS));
}
function extract(m) {
  const solids=m.blocks.map(({x,y,w,h})=>({x,y,w,h}));
  const inside=({x,y})=>solids.some(b=>x>b.x && x<b.x+b.w && y>b.y && y<b.y+b.h);
  const points=m.spawns.filter(p=>!inside(p)).map(p=>({...p}));
  const candidates=[];
  for (const b of solids) for(let j=1;j<=12;j++) {
    const p={x:b.x+b.w*j/13,y:b.y-12,generated:true};
    if(p.x>0 && p.x<m.w && p.y>0 && !inside(p)) candidates.push(p);
  }
  while(points.length<16 && candidates.length) {
    candidates.sort((a,b)=>distance(b)-distance(a));
    const p=candidates.shift();
    if(distance(p)>1) points.push(p);
  }
  function distance(p) {return points.length?Math.min(...points.map(q=>Math.hypot(p.x-q.x,p.y-q.y))):0;}
  const flagSpawn=candidates.concat(points).filter(p=>!inside(p)).sort((a,b)=>
    (Math.abs(a.x-m.w/2)+a.y*.2)-(Math.abs(b.x-m.w/2)+b.y*.2))[0];
  const generated=p=>({...p,generated:true});
  function teamPoints(left) {
    const pool=points.concat(candidates).filter(p=>(p.x<m.w/2)===left);
    const result=[];
    while(pool.length && result.length<8) {
      pool.sort((a,b)=>spread(b)-spread(a));
      const p=pool.shift();
      if(spread(p)>1) result.push(p);
    }
    function spread(p) {return result.length?Math.min(...result.map(q=>Math.hypot(p.x-q.x,p.y-q.y))):Infinity;}
    return result.map(generated);
  }
  const legacyOverlaps=[];
  solids.forEach((a,i)=>solids.slice(i+1).forEach((b,j)=>{
    if(a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y) legacyOverlaps.push([i,i+1+j]);
  }));
  // Pickups: weapons, health kits and fuel canisters from the existing maps.
  // Respawn times match the original offline values (PICKUP_RESPAWN, KIT_RESPAWN, fuel 16 s).
  const pickups=[
    ...m.pickups.filter(p=>!inside(p)).map(p=>({type:'weapon',x:p.x,y:p.y,respawnSec:13.5})),
    ...m.kits.filter(p=>!inside(p)).map(p=>({type:'health',x:p.x,y:p.y,respawnSec:20})),
    ...m.fuels.filter(p=>!inside(p)).map(p=>({type:'fuel',x:p.x,y:p.y,respawnSec:16}))
  ];
  return {id:m.id,name:m.name,width:m.w,height:m.h,maxPlayers:16,solids,
    spawns:{ffa:points,blue:teamPoints(true),red:teamPoints(false)},
    pickups,
    flagSpawn:generated(flagSpawn),killZones:m.hazards,legacyOverlaps};
}
if(require.main===module) {
  fs.mkdirSync(path.join(root,'maps'),{recursive:true});
  for(const m of originalMaps()) fs.writeFileSync(path.join(root,'maps',m.id+'.json'),JSON.stringify(extract(m),null,2)+'\n');
}
module.exports={originalMaps,extract};
