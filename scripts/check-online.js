'use strict';
// Online server checker.
// Usage: node scripts/check-online.js <wss-or-ws-url> --origin <allowed-origin> [--origin <another>] [--wait 120]
// Optional: --production  (a connection without Origin MUST be rejected)
const path = require('node:path');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function loadWs() {
  for (const base of [path.join(root, 'server', 'package.json'), path.join(root, 'package.json')]) {
    try { return createRequire(base)('ws'); } catch (_) {}
  }
  throw new Error('The "ws" package is missing. Run: npm --prefix server ci');
}

function parseArgs(argv) {
  const opts = { url: null, origins: [], waitSec: 90, requireProduction: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--origin') {
      const value = argv[++i];
      if (!value) throw new Error('--origin needs a value');
      opts.origins.push(value);
    } else if (a === '--wait') {
      opts.waitSec = Number(argv[++i]);
      if (!Number.isFinite(opts.waitSec) || opts.waitSec < 0) throw new Error('--wait needs a number of seconds');
    } else if (a === '--production' || a === '--require-production') {
      opts.requireProduction = true;
    } else if (a.startsWith('--')) {
      throw new Error('Unknown option: ' + a);
    } else if (!opts.url) {
      opts.url = a;
    } else {
      throw new Error('Unexpected argument: ' + a);
    }
  }
  if (!opts.url) throw new Error('Usage: node scripts/check-online.js <wss-or-ws-url> --origin <allowed-origin> [--origin <another>] [--wait 120]');
  if (!opts.origins.length) throw new Error('At least one --origin is required');
  const u = new URL(opts.url);
  if (u.protocol !== 'ws:' && u.protocol !== 'wss:') throw new Error('URL must start with ws:// or wss://');
  return opts;
}

function healthUrl(wsUrl) {
  const u = new URL(wsUrl);
  const protocol = u.protocol === 'wss:' ? 'https:' : 'http:';
  return protocol + '//' + u.host + '/health';
}

async function pollHealth(url, waitSec) {
  const started = Date.now();
  const deadline = started + waitSec * 1000;
  let lastError = 'no answer yet';
  let attempts = 0;
  while (true) {
    attempts++;
    const attemptStart = Date.now();
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(Math.min(10000, Math.max(2000, deadline - Date.now() + 2000))) });
      if (res.ok) {
        const body = await res.json();
        if (body && body.ok === true) return { elapsedMs: Date.now() - started, attempts, body };
        lastError = 'health answered without ok:true';
      } else {
        lastError = 'HTTP ' + res.status;
      }
    } catch (e) {
      lastError = e && e.message ? e.message : String(e);
    }
    if (Date.now() >= deadline) {
      throw new Error('Server did not answer ' + url + ' within ' + waitSec + ' s (' + attempts + ' tries, last: ' + lastError + ')');
    }
    const wait = Math.min(5000 - (Date.now() - attemptStart), deadline - Date.now());
    if (wait > 0) await sleep(wait);
  }
}

function wsConnect(WebSocket, url, origin, timeoutMs = 12000) {
  return new Promise(resolve => {
    const options = {};
    if (origin !== undefined) options.headers = { Origin: origin };
    let ws;
    try { ws = new WebSocket(url, options); } catch (e) { resolve({ ok: false, reason: e.message || String(e) }); return; }
    let done = false;
    const finish = result => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!result.ok) { try { ws.terminate(); } catch (_) {} }
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: false, reason: 'timeout after ' + timeoutMs + ' ms' }), timeoutMs);
    ws.on('open', () => finish({ ok: true, ws }));
    ws.on('unexpected-response', (req, res) => {
      res.resume();
      finish({ ok: false, status: res.statusCode, reason: 'HTTP ' + res.statusCode + ' ' + (res.statusMessage || '') });
    });
    ws.on('error', err => finish({ ok: false, reason: err && err.message ? err.message : String(err) }));
  });
}

function waitFor(ws, wantTypes, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const onMsg = data => {
      let m;
      try { m = JSON.parse(data.toString('utf8')); } catch (_) { return; }
      if (m.t === 'error') { cleanup(); reject(new Error('server error: ' + m.code + (m.fatal ? ' (fatal)' : ''))); return; }
      if (wantTypes.includes(m.t)) { cleanup(); resolve(m); }
    };
    const onClose = () => { cleanup(); reject(new Error('connection closed')); };
    const onErr = e => { cleanup(); reject(new Error(e && e.message ? e.message : 'socket error')); };
    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMsg); ws.off('close', onClose); ws.off('error', onErr);
    };
    const timer = setTimeout(() => { cleanup(); reject(new Error('timeout waiting for ' + wantTypes.join('/'))); }, timeoutMs);
    ws.on('message', onMsg); ws.on('close', onClose); ws.on('error', onErr);
  });
}

function printTable(rows) {
  const headers = ['Step', 'Result', 'Reason'];
  const widths = [0, 0, 0];
  const all = [headers, ...rows.map(r => [r.step, r.result, r.reason || ''])];
  for (const line of all) for (let i = 0; i < 3; i++) widths[i] = Math.max(widths[i], String(line[i]).length);
  const fmt = line => '| ' + line.map((c, i) => String(c).padEnd(widths[i])).join(' | ') + ' |';
  const sep = '|-' + widths.map(w => '-'.repeat(w)).join('-|-') + '-|';
  console.log(fmt(headers));
  console.log(sep);
  for (const line of rows) console.log(fmt([line.step, line.result, line.reason || '']));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const WebSocket = loadWs().WebSocket;
  const { PROTOCOL_VERSION } = await import('../shared/protocol.js');
  const { MAP_CATALOG, DEFAULT_SETTINGS } = await import('../shared/constants.js');
  const { CHARACTER_IDS } = await import('../shared/characters.js');

  const rows = [];
  const add = (step, pass, reason, skip = false) => {
    rows.push({ step, result: skip ? 'SKIP' : (pass ? 'PASS' : 'FAIL'), reason: reason || '' });
  };

  const healthy = healthUrl(opts.url);
  console.log('Target : ' + opts.url);
  console.log('Health : ' + healthy);
  console.log('Protocol: ' + PROTOCOL_VERSION + ' | origins: ' + opts.origins.join(', ') + ' | wait: ' + opts.waitSec + ' s');
  console.log('');

  let health;
  try {
    health = await pollHealth(healthy, opts.waitSec);
  } catch (e) {
    add('GET /health', false, e.message);
    printTable(rows);
    console.log('\nRESULT: FAIL');
    process.exitCode = 1;
    return;
  }
  add('GET /health', true, 'ok, protocol=' + health.body.protocol + ', cold start ' + (health.elapsedMs / 1000).toFixed(2) + ' s (' + health.attempts + ' poll' + (health.attempts === 1 ? '' : 's') + ')');
  if (health.body.protocol !== undefined && health.body.protocol !== PROTOCOL_VERSION) {
    add('Protocol version', false, 'server=' + health.body.protocol + ', checker=' + PROTOCOL_VERSION);
  }

  const settings = {
    mode: DEFAULT_SETTINGS.mode,
    mapId: MAP_CATALOG[0].id,
    maxPlayers: 8,
    timeLimitSec: DEFAULT_SETTINGS.timeLimitSec,
    scoreLimit: DEFAULT_SETTINGS.scoreLimit,
    isPublic: true
  };

  for (const origin of opts.origins) {
    const tag = '[' + origin + '] ';
    const conn = await wsConnect(WebSocket, opts.url, origin);
    if (!conn.ok) {
      add(tag + 'connect', false, conn.reason || 'connection failed');
      add(tag + 'hello -> welcome', false, 'not run (no connection)', true);
      add(tag + 'room_create -> joined', false, 'not run (no connection)', true);
      add(tag + 'room_leave', false, 'not run (no connection)', true);
      continue;
    }
    add(tag + 'connect', true, 'open');
    const ws = conn.ws;
    ws.on('error', () => {});
    let stage = 'hello';
    try {
      const welcomeP = waitFor(ws, ['welcome']);
      ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, name: 'CheckBot', characterId: CHARACTER_IDS[0] }));
      const welcome = await welcomeP;
      add(tag + 'hello -> welcome', true, 'playerId ' + welcome.playerId + ', maps ' + (Array.isArray(welcome.maps) ? welcome.maps.length : '?'));

      stage = 'room_create';
      const joinedP = waitFor(ws, ['joined']);
      ws.send(JSON.stringify({ t: 'room_create', settings }));
      const joined = await joinedP;
      add(tag + 'room_create -> joined', true, 'room ' + joined.code);

      stage = 'room_leave';
      ws.send(JSON.stringify({ t: 'room_leave' }));
      await sleep(400);
      add(tag + 'room_leave', ws.readyState === WebSocket.OPEN, ws.readyState === WebSocket.OPEN ? 'sent, connection still open' : 'connection closed early');

      ws.close();
      await sleep(150);
      add(tag + 'close', true, 'closed');
    } catch (e) {
      const label = { hello: 'hello -> welcome', room_create: 'room_create -> joined', room_leave: 'room_leave' }[stage];
      add(tag + label, false, e.message);
      try { ws.close(); } catch (_) {}
    }
  }

  // Negative case 1: a disallowed origin must be rejected.
  {
    const evil = 'https://evil.example';
    const conn = await wsConnect(WebSocket, opts.url, evil);
    if (conn.ok) {
      add('reject origin ' + evil, false, 'connection accepted');
      try { conn.ws.close(); } catch (_) {}
    } else {
      add('reject origin ' + evil, true, conn.reason || 'rejected');
    }
  }

  // Negative case 2: no Origin header. Must be rejected in production.
  {
    const conn = await wsConnect(WebSocket, opts.url, undefined);
    if (conn.ok) {
      if (opts.requireProduction) {
        add('reject missing Origin (production)', false, 'connection accepted without Origin');
      } else {
        add('reject missing Origin (production)', false, 'accepted; server is not in production mode (use --production to enforce)', true);
      }
      try { conn.ws.close(); } catch (_) {}
    } else {
      add('reject missing Origin (production)', true, conn.reason || 'rejected');
    }
  }

  console.log('');
  printTable(rows);
  const failed = rows.filter(r => r.result === 'FAIL').length;
  console.log('\nRESULT: ' + (failed ? 'FAIL (' + failed + ' failed)' : 'PASS'));
  process.exitCode = failed ? 1 : 0;
}

main().catch(e => {
  console.error('check-online: ' + (e && e.message ? e.message : e));
  process.exitCode = 1;
});
