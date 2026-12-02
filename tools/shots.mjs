// TILL & BLOOM — smoke test + screenshots over CDP (Node 22 stdlib only).
// Launches headless Chromium, serves game/ on localhost, plays the real game
// with real keyboard input (title -> Start -> move -> switch tool/seed),
// checks for zero page errors, then stages the four screenshot scenes with
// window.__bloom.stage and captures 1280x720 JPEGs under screenshots/.
//
// Usage: node tools/shots.mjs [--game-dir game] [--out screenshots]
//   [--chrome /path/to/chrome] [--port 0]
'use strict';

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const GAME_DIR = resolve(root, opt('--game-dir', 'game'));
const OUT_DIR = resolve(root, opt('--out', 'screenshots'));
const CHROME = opt('--chrome', process.env.CHROME || resolve(process.env.HOME || '/home/hatch', '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (name, ok, detail) => {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? ' — ' + detail : ''));
  if (!ok) failures.push(name);
};

/* ---------------- static server for game/ ---------------- */
const server = createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (url.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const file = resolve(join(GAME_DIR, decodeURIComponent(url.pathname).replace(/^\/+/, '')));
  if (!file.startsWith(GAME_DIR + '/') && file !== GAME_DIR) { res.writeHead(403); res.end(); return; }
  try {
    const data = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log('serving ' + GAME_DIR + ' on http://127.0.0.1:' + port);

/* ---------------- launch headless Chromium ---------------- */
const profile = mkdtempSync(join(tmpdir(), 'bloom-chrome-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1280,720', '--remote-debugging-port=9222',
  '--user-data-dir=' + profile, 'about:blank',
], { stdio: 'ignore' });

const pageErrors = [];
const failedRequests = [];
let cdp = null;
try {
  // wait for the DevTools HTTP endpoint
  let targets = null;
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json/list');
      targets = await res.json();
      break;
    } catch { await sleep(200); }
  }
  if (!targets) throw new Error('chromium DevTools endpoint never came up');
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const done = pending.get(msg.id);
      pending.delete(msg.id);
      done(msg);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      pageErrors.push('exception: ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 500));
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      pageErrors.push('console.error: ' + JSON.stringify(msg.params.args).slice(0, 500));
    } else if (msg.method === 'Network.loadingFailed') {
      failedRequests.push(msg.params.errorText);
    } else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
      failedRequests.push(msg.params.response.url + ' -> ' + msg.params.response.status);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, (msg) => (msg.error ? reject(new Error(method + ': ' + JSON.stringify(msg.error))) : resolve(msg.result)));
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  cdp = { ws, send };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' });
  await sleep(1500);

  const evaluate = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
    return r.result.value;
  };
  const key = async (type, keyName, code, vk) => {
    await send('Input.dispatchKeyEvent', { type, key: keyName, code, windowsVirtualKeyCode: vk });
  };
  const tap = async (keyName, code, vk) => {
    await key('keyDown', keyName, code, vk);
    await sleep(60);
    await key('keyUp', keyName, code, vk);
  };

  /* ---------------- smoke test: real play ---------------- */
  check('bloom hook present', (await evaluate('!!window.__bloom')) === true);
  check('title screen', (await evaluate('window.__bloom.screen')) === 'title');
  await tap('Enter', 'Enter', 13);
  await sleep(400);
  check('Enter starts the game', (await evaluate('window.__bloom.screen')) === 'play');
  const x0 = await evaluate('window.__bloom.player.x');
  await key('keyDown', 'd', 'KeyD', 68);
  await sleep(700);
  await key('keyUp', 'd', 'KeyD', 68);
  const x1 = await evaluate('window.__bloom.player.x');
  check('gardener moves with real keys', x1 > x0 + 20, 'x ' + Math.round(x0) + ' -> ' + Math.round(x1));
  await tap('2', 'Digit2', 50);
  check('tool switches to water', (await evaluate('window.__bloom.state.tool')) === 'water');
  await tap('1', 'Digit1', 49);
  check('tool switches to plant', (await evaluate('window.__bloom.state.tool')) === 'plant');
  await tap('3', 'Digit3', 51);
  check('tool switches to harvest', (await evaluate('window.__bloom.state.tool')) === 'harvest');
  const seed0 = await evaluate('window.__bloom.state.selectedSeed');
  await tap('q', 'KeyQ', 81);
  const seed1 = await evaluate('window.__bloom.state.selectedSeed');
  check('seed cycles with Q', seed0 !== seed1, seed0 + ' -> ' + seed1);
  await sleep(300);
  check('zero page errors during play', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));
  check('zero failed requests', failedRequests.length === 0, failedRequests.join(' | ').slice(0, 300));

  /* ---------------- screenshots: staged real renders ---------------- */
  mkdirSync(OUT_DIR, { recursive: true });
  const scenes = [
    ['1-spring-planting.jpg', 'spring'],
    ['2-watering-dry-bed.jpg', 'water'],
    ['3-summer-harvest.jpg', 'summer'],
    ['4-autumn-festival.jpg', 'festival'],
  ];
  const jpegSize = (buf) => {
    // parse the SOF0/SOF2 marker for width x height
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
  };
  for (const [file, scene] of scenes) {
    const screen = await evaluate(`window.__bloom.stage('${scene}')`);
    await sleep(500);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const buf = Buffer.from(shot.data, 'base64');
    const path = join(OUT_DIR, file);
    writeFileSync(path, buf);
    const dims = jpegSize(buf);
    const okSize = buf.length <= 262144;
    const okDims = dims && dims.width === 1280 && dims.height === 720;
    check('shot ' + file, okSize && okDims, buf.length + ' B, ' + (dims ? dims.width + 'x' + dims.height : 'no dims') + ', screen=' + screen);
  }
  check('zero page errors after staging', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));
} finally {
  if (cdp) { try { cdp.ws.close(); } catch {} }
  chrome.kill('SIGKILL');
  server.close();
}

if (failures.length > 0) {
  console.log('\n' + failures.length + ' check(s) FAILED');
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
