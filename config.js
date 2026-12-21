export const APP_VERSION='1.0.0';
export const CONFIG_URL='./config.json';
export const ONLINE_SERVER_URL=typeof location!=='undefined' &&
  (location.hostname==='localhost' || location.hostname==='127.0.0.1') ? 'ws://localhost:8080' : 'wss://guli-mar-server.onrender.com';
export {compareVersions} from './client/online/version.mjs';
const version=v=>typeof v==='string' && /^\d+\.\d+\.\d+$/.test(v);
const socketUrl=v=>{
  try {return typeof v==='string' && ['ws:','wss:'].includes(new URL(v).protocol);} catch {return false;}
};
export async function loadRemoteConfig() {
  const defaults={onlineServerUrl:ONLINE_SERVER_URL,minAppVersion:'0.0.0',message:''};
  try {
    const response=await fetch(CONFIG_URL,{cache:'no-store',signal:AbortSignal.timeout(3000)});
    if(!response.ok) return defaults;
    const data=await response.json();
    return socketUrl(data.onlineServerUrl) && version(data.minAppVersion) && typeof data.message==='string'
      ? data : defaults;
  } catch {return defaults;}
}
export function developmentOverride() {
  const h=location.hostname;
  if(!(h==='localhost' || h==='127.0.0.1' || /^192\.168\.\d+\.\d+$/.test(h) || /^10\.\d+\.\d+\.\d+$/.test(h))) return null;
  const value=new URLSearchParams(location.search).get('server');
  return socketUrl(value)?value:null;
}
