export function log(event,fields={}) {
  console.log(JSON.stringify({event,...fields}));
}
