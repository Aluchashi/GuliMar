import {readFileSync} from 'node:fs';
import {checkMap} from '../shared/maps.js';
import {MAP_CATALOG} from '../shared/constants.js';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const originals=require('./extract-maps.js').originalMaps();
for(const {id} of MAP_CATALOG) {
  const map=JSON.parse(readFileSync(new URL('../maps/'+id+'.json',import.meta.url)));
  const errors=checkMap(map,{allowLegacyOverlaps:true});
  const original=originals.find(m=>m.id===id);
  if(!original || JSON.stringify(map.solids)!==JSON.stringify(original.blocks.map(({x,y,w,h})=>({x,y,w,h}))))
    errors.push('Collision differs from original map');
  if(errors.length) {console.error(id,errors);process.exitCode=1;}
  else console.log(id+' OK ('+(map.legacyOverlaps?.length||0)+' legacy overlapping pairs)');
}
