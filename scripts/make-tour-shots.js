'use strict';
// Capture the real game screen for the guided tour (assets/tour-hud.png, assets/tour-map.png).
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { pathToFileURL } = require('node:url');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const port = await new Promise(resolve => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const p = server.address().port; server.close(() => resolve(p)); });
  });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'guli-tour-'));
  const url = pathToFileURL(path.resolve('index.html')).href + '?touch';
  const edge = spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + profile, '--remote-debugging-port=' + port, '--window-size=1280,720', url],
    { windowsHide: true, stdio: 'ignore' });
  let ws;
  try {
    let page;
    for (let i = 0; i < 60 && !page; i++) {
      try { page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(p => p.type === 'page'); } catch (_) {}
      if (!page) await sleep(250);
    }
    if (!page) throw new Error('Edge debugging endpoint unavailable');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebSocket connection timed out')), 5000);
      ws.onopen = () => { clearTimeout(timer); resolve(); };
      ws.onerror = e => { clearTimeout(timer); reject(e); };
    });
    let seq = 0; const pending = new Map(); const errors = [];
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
      if (m.id && pending.has(m.id)) { const [res, rej] = pending.get(m.id); pending.delete(m.id); m.error ? rej(m.error) : res(m.result); }
    };
    const call = (method, params = {}) => new Promise((res, rej) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); rej(new Error(method + ' timed out')); }, 30000);
      pending.set(id, [v => { clearTimeout(timer); res(v); }, e => { clearTimeout(timer); rej(e); }]);
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const r = await call('Runtime.evaluate', { expression, returnByValue: true });
      if (r.exceptionDetails) throw new Error('Evaluate failed: ' + JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };
    await call('Runtime.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(2800);

    // 1. Gameplay screen with touch HUD.
    const info = await evaluate(`(() => {
      const d = window.guliDebug;
      d.newMatch(d.MAPS[0]);
      d.hideFirstHint(false);
      const s = d.state();
      document.getElementById('brand-splash').classList.add('hidden');
      document.getElementById('overlay').classList.add('hidden');
      document.getElementById('match-pause').style.display = 'none';
      s.countdown = 0;
      d.sim(1 / 60, 100);
      return JSON.stringify({ paused: false, fighters: s.fighters.length, hint: document.getElementById('first-hint').className });
    })()`);
    console.log('HUD state:', info);
    await sleep(350);
    let shot = await call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.resolve('assets/tour-hud.png'), Buffer.from(shot.data, 'base64'));
    console.log('Saved assets/tour-hud.png');

    // 2. Map items: hover near a rooftop with pickup, kit, fuel, zipline and pad in view.
    const info2 = await evaluate(`(() => {
      const d = window.guliDebug;
      const s = d.state(), U = 1280 / 90;
      s.player.x = 172 * U; s.player.y = 86 * U; s.player.vx = 0; s.player.vy = 0;
      s.player.fuel = 100;
      s.zoomTarget = 4; s.zoom = 1;
      if (s.zoomPrefs) for (const k in s.zoomPrefs) s.zoomPrefs[k] = 4;
      s.camera.x = s.player.x - 640; s.camera.y = s.player.y - 320;
      s.countdown = 0; s.time = 253;
      d.step(1 / 60, 2);
      const cam = s.camera, z = s.zoom || 1, VW = 1280, VH = 720;
      const pct = (wx, wy) => [ +(((wx - cam.x) * z / VW) * 100).toFixed(2), +(((wy - cam.y) * z / VH) * 100).toFixed(2) ];
      const pk = s.pickups.map(p => ({ x: p.x, y: p.y, active: p.active, s: pct(p.x, p.y) }));
      const kit = s.kits.map(p => ({ x: p.x, y: p.y, s: pct(p.x, p.y) }));
      const fuel = s.fuels.map(p => ({ x: p.x, y: p.y, s: pct(p.x, p.y) }));
      const pads = s.map.pads.map(p => ({ s: pct(p.x, p.y) }));
      return JSON.stringify({
        player: pct(s.player.x, s.player.y), zoom: z, cam: { x: cam.x, y: cam.y },
        pickups: pk.filter(p => p.s[0] > 0 && p.s[0] < 100 && p.s[1] > 0 && p.s[1] < 100),
        kits: kit.filter(p => p.s[0] > 0 && p.s[0] < 100 && p.s[1] > 0 && p.s[1] < 100),
        fuels: fuel.filter(p => p.s[0] > 0 && p.s[0] < 100 && p.s[1] > 0 && p.s[1] < 100),
        pads: pads.filter(p => p.s[0] > 0 && p.s[0] < 100 && p.s[1] > 0 && p.s[1] < 100)
      });
    })()`);
    console.log('Map items:', info2);
    await sleep(250);
    shot = await call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.resolve('assets/tour-map.png'), Buffer.from(shot.data, 'base64'));
    console.log('Saved assets/tour-map.png', 'exceptions:', errors);
    if (errors.length) process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    edge.kill();
    await sleep(700);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
