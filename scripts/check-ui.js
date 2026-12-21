'use strict';
// Local headless smoke check. Set EDGE_PATH to override the Edge executable.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { pathToFileURL } = require('node:url');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function main() {
  console.log('Starting UI smoke check');
  const port = await new Promise(resolve => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => { const p = server.address().port; server.close(() => resolve(p)); });
  });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'guli-ui-'));
  const edge = spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + profile, '--remote-debugging-port=' + port, '--window-size=1280,720',
      pathToFileURL(path.resolve('index.html')).href], { windowsHide: true, stdio: 'ignore' });
  let ws;
  try {
    let page;
    for (let i = 0; i < 60 && !page; i++) {
      try { page = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(p => p.type === 'page'); } catch (_) {}
      if (!page) await sleep(250);
    }
    if (!page) throw new Error('Edge debugging endpoint unavailable');
    console.log('Connected to Edge page');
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
    await sleep(2500);
    const result = await call('Runtime.evaluate', { expression: `JSON.stringify({
      home: !!document.querySelector('#home-screen'),
      logo: !!document.querySelector('.home-logo .brand-mark'),
      start: !!document.querySelector('#start-btn'), tourBtn: !!document.querySelector('#tour-btn'),
      avatar: !!document.querySelector('#avatar-open'), save: !!document.querySelector('#avatar-open'),
      settings: !!document.querySelector('#settings-btn'), tools: document.querySelectorAll('.home-tools .ibtn').length,
      editor: !!window.GuliControlLayout, splashHidden: document.querySelector('#brand-splash').classList.contains('hidden')
    })`, returnByValue: true });
    console.log('UI:', result.result.value, 'Exceptions:', errors);
    if (errors.length) process.exitCode = 1;
    if (process.env.GULI_SCREENSHOT) {
      await sleep(400);
      const shot = await call('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(process.env.GULI_SCREENSHOT, Buffer.from(shot.data, 'base64'));
    }
    const nav = await call('Runtime.evaluate', { expression: `(() => {
      const out = {};
      document.querySelector('#start-btn').click();
      out.modeScreen = !!document.querySelector('#mode-screen');
      out.modeCards = [...document.querySelectorAll('#mode-screen .mode-card')].map(c => c.dataset.mode + ':' + c.disabled).join(',');
      document.querySelector('#mode-screen .mode-card[data-mode="bots"]').click();
      out.setupScreen = !!document.querySelector('#setup-screen');
      out.mapCards = document.querySelectorAll('#setup-screen .map-card').length;
      out.diffChips = document.querySelectorAll('#diff-pick .chip').length;
      out.go = !!document.querySelector('#go-btn');
      document.querySelector('#setup-back').click();
      out.backToModes = !!document.querySelector('#mode-screen');
      document.querySelector('#mode-back').click();
      out.backToHome = !!document.querySelector('#home-screen');
      return JSON.stringify(out);
    })()`, returnByValue: true });
    console.log('Navigation:', nav.result.value);
    if (!nav.result.value || !nav.result.value.includes('"backToHome":true') || !nav.result.value.includes('"mapCards":4')) process.exitCode = 1;
    const avatar = await call('Runtime.evaluate', { expression: `(async () => {
      document.querySelector('#avatar-open').click();
      const full = !!document.querySelector('#cgrid .ccell');
      const inp = document.querySelector('#sel-name');
      inp.value = 'রতন';
      document.querySelector('#sel-start').click();
      await new Promise(r => setTimeout(r, 250));
      return JSON.stringify({ full, savedName: localStorage.getItem('guli.name'), returned: !!document.querySelector('#avatar-open') });
    })()`, awaitPromise: true, returnByValue: true });
    console.log('Avatar:', avatar.result.value);
    if (!avatar.result.value || !avatar.result.value.includes('"returned":true') || !avatar.result.value.includes('"savedName":"রতন"')) process.exitCode = 1;
    const tour = await call('Runtime.evaluate', { expression: `(() => {
      document.querySelector('#tour-btn').click();
      const out = { open: !document.querySelector('#tour').classList.contains('hidden'), first: document.querySelector('#tour-title').textContent };
      document.querySelector('#tour-next').click();
      document.querySelector('#tour-next').click();
      out.step = document.querySelector('#tour-count').textContent;
      out.hot = document.querySelectorAll('#tour-hot i').length;
      out.img = document.querySelector('#tour-img').getAttribute('src');
      document.querySelector('#tour-close').click();
      out.closed = document.querySelector('#tour').classList.contains('hidden');
      const snd = document.querySelector('#sound-btn');
      const before = snd.getAttribute('aria-pressed');
      snd.click();
      out.soundToggled = before !== snd.getAttribute('aria-pressed');
      snd.click();
      return JSON.stringify(out);
    })()`, returnByValue: true });
    console.log('Tour:', tour.result.value);
    if (!tour.result.value || !tour.result.value.includes('"closed":true') || !tour.result.value.includes('"soundToggled":true')) process.exitCode = 1;
    const interaction = await call('Runtime.evaluate', { expression: `(() => {
      document.querySelector('#settings-btn').click();
      document.querySelector('#set-controls').click();
      const opened = document.body.classList.contains('editing-controls');
      document.querySelector('.editor-done').click();
      const closed = !document.body.classList.contains('editing-controls');
      document.querySelector('#modal-close').click();
      return JSON.stringify({ editorOpened: opened, editorClosed: closed });
    })()`, returnByValue: true });
    console.log('Controls:', interaction.result.value);
    if (!interaction.result.value || !interaction.result.value.includes('"editorClosed":true')) process.exitCode = 1;
    const simulation = await call('Runtime.evaluate', { expression: `(() => {
      const d = window.guliDebug;
      d.newMatch(d.MAPS[0]);
      d.hideFirstHint(false);
      const s = d.state();
      s.countdown = 0;
      const item = s.pickups[0];
      s.player.x = item.x; s.player.y = item.y; s.player.vx = 0; s.player.vy = 0;
      s.zoomTarget = 4;
      d.sim(1 / 60, 1);
      const stayed = item.active;
      document.querySelector('#pickup-prompt').click();
      d.sim(1 / 60, 1);
      const picked = !item.active;
      s.elapsed = 61;
      d.sim(1 / 60, 1);
      const pad = s.map.pads[0], canvas = document.querySelector('#game');
      s.player.x = pad.x; s.player.y = pad.y - 20;
      s.camera.x = pad.x - 600; s.camera.y = pad.y - 300; s.zoom = 1;
      const r = canvas.getBoundingClientRect();
      // Left end button: launch left.
      canvas.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, clientX: r.left + (600 - pad.r - 15) * r.width / canvas.width,
        clientY: r.top + 280 * r.height / canvas.height
      }));
      const padLeft = pad.direction === -1;
      // Right end button: launch right.
      canvas.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, clientX: r.left + (600 + pad.r + 15) * r.width / canvas.width,
        clientY: r.top + 280 * r.height / canvas.height
      }));
      const padRight = pad.direction === 1;
      const rr = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, pointerType: 'touch', clientX: rr.left + (canvas.width - 48) * rr.width / canvas.width,
        clientY: rr.top + 42 * rr.height / canvas.height
      }));
      const modal = document.querySelector('#modal');
      if (modal) modal.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const settingsStayed = !!modal && !modal.classList.contains('hidden');
      if (settingsStayed) document.querySelector('#modal-close').click();
      return JSON.stringify({ noAutoPickup: stayed, explicitPickup: picked, zoom: s.zoomTarget, bots: s.fighters.length - 1, padLeft, padRight, settingsStayed });
    })()`, returnByValue: true });
    console.log('Simulation:', simulation.result.value);
    if (!simulation.result.value || !simulation.result.value.includes('"explicitPickup":true') ||
        !simulation.result.value.includes('"noAutoPickup":true') || !simulation.result.value.includes('"zoom":4') ||
        !simulation.result.value.includes('"bots":2') || !simulation.result.value.includes('"padLeft":true') ||
        !simulation.result.value.includes('"padRight":true') ||
        !simulation.result.value.includes('"settingsStayed":true')) process.exitCode = 1;
    if (process.env.GULI_GAME_SCREENSHOT) {
      await call('Runtime.evaluate', { expression: `(() => {
        const d = window.guliDebug;
        d.newMatch(d.MAPS[0]); d.hideFirstHint(false);
        document.querySelector('#overlay').classList.add('hidden');
        const s = d.state(); s.countdown = 0; s.goT = 0;
        d.step(1 / 60, 1);
      })()` });
      await sleep(400);
      const shot = await call('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(process.env.GULI_GAME_SCREENSHOT, Buffer.from(shot.data, 'base64'));
    }
  } finally {
    if (ws) ws.close();
    edge.kill();
    await sleep(700);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
