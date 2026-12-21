import test from 'node:test';
import assert from 'node:assert/strict';
import preferences from '../client/profile/preferences.js';

function options(storage) {
  return {defaultCharacter:'durjoy', characters:[{id:'durjoy'},{id:'nila'}],
    defaultMinutes:5, minutes:[3,5,10], difficulties:{easy:{}, normal:{}, hard:{}},
    cleanName:s=>s.trim(), randomName:()=> 'রবিন', reducedMotion:false, storage};
}
test('existing preferences load and save using the original keys', () => {
  const values = new Map([
    ['guli.name','নীলা'], ['guli.character','nila'],
    ['gulimar_profile',JSON.stringify({muted:true,sens:1.5,matchMinutes:10,difficulty:'hard',reducedMotion:true})]
  ]);
  const store = {getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v)};
  const {settings,save} = preferences.create(options(()=>store));
  assert.deepEqual(settings,{name:'নীলা',character:'nila',muted:true,sens:1.5,
    matchMinutes:10,difficulty:'hard',reducedMotion:true});
  settings.sens = 0.75;
  save();
  assert.equal(JSON.parse(values.get('gulimar_profile')).sens,0.75);
  assert.equal(values.get('guli.character'),'nila');
});
test('preferences remain usable when storage is unavailable', () => {
  const {settings,save} = preferences.create(options(()=>{throw Error('unavailable');}));
  assert.equal(settings.character,'durjoy');
  assert.equal(settings.name,'রবিন');
  assert.doesNotThrow(save);
});
