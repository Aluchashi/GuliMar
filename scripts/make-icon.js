'use strict';
// Render the app icon masters (assets/icon-full.png, icon-round.png, icon-foreground.png)
// from scripts/icon.html. The launcher PNGs are then resized by generate-launcher.ps1.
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'guli-icon-'));
  const base = pathToFileURL(path.resolve('scripts/icon.html')).href;
  const edge = spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--hide-scrollbars', '--user-data-dir=' + profile, '--remote-debugging-port=' + port, '--window-size=1080,1080', base + '#fg'],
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
    await call('Runtime.enable');
    await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1080, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const jobs = [['fg', 'assets/icon-foreground.png'], ['full', 'assets/icon-full.png'], ['round', 'assets/icon-round.png']];
    for (const [mode, out] of jobs) {
      await call('Page.navigate', { url: base + '?m=' + mode });
      await sleep(900);
      await call('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => 1)', awaitPromise: true });
      await sleep(300);
      const shot = await call('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.resolve(out), Buffer.from(shot.data, 'base64'));
      console.log('Saved', out);
    }
    console.log('Exceptions:', errors);
    if (errors.length) process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    edge.kill();
    await sleep(700);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
