import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { preview } from 'vite';
import { observe, journey } from './journey.mjs';
import { profileFrame } from './performance.mjs';

// Run against dist with an empty profile. No development exports or save fixtures.
const browser = process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const profile = await mkdtemp(join(tmpdir(), 'journey-acceptance-'));
const edge = spawn(browser, [
  '--headless=new', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-extensions', '--disable-sync', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
const errors = [];
const warnings = [];
const pending = new Map();
let socket;
let sequence = 0;
let pageLoaded;

async function connect() {
  await once(edge, 'spawn');
  for (let attempt = 0; attempt < 150; attempt++) {
    await wait(100);
    const port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    if (!port) continue;
    const response = await fetch(`http://127.0.0.1:${parseInt(port, 10)}/json/list`);
    const target = (await response.json()).find(item => item.type === 'page');
    if (!target) continue;
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await once(socket, 'open');
    socket.onmessage = ({ data }) => {
      const { id, result, error, method, params } = JSON.parse(data);
      if (id) {
        pending.get(id)?.(result, error);
        pending.delete(id);
      } else if (method === 'Page.loadEventFired') {
        pageLoaded?.();
      } else if (method === 'Runtime.exceptionThrown') {
        errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
        errors.push(`${params.entry.text} ${params.entry.url ?? ''}`);
      } else if (method === 'Log.entryAdded' && params.entry.level === 'warning') {
        console.log('Browser warning:', params.entry.text);
        if (/GL_INVALID|WebGL:|CONTEXT_LOST/.test(params.entry.text)) errors.push(params.entry.text);
      } else if (method === 'Runtime.consoleAPICalled') {
        const text = params.args.map(arg => arg.description ?? arg.value).join(' ');
        if (params.type === 'error') errors.push(text);
        if (params.type === 'warning') warnings.push(text);
        if (params.type === 'info') console.log(text);
      }
    };
    return;
  }
  throw Error('Timed out waiting for Edge');
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => reject(Error(`CDP timeout: ${method}`)), 30 * 60_000);
    pending.set(id, (result, error) => {
      clearTimeout(timer);
      if (error) reject(Error(error.message));
      else if (result.exceptionDetails) reject(Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text));
      else resolve(result.result?.value);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

const evaluate = expression => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });

async function loadTitle(reload = false) {
  const loaded = new Promise(resolve => { pageLoaded = resolve; });
  if (reload) await send('Page.reload');
  else await send('Page.navigate', { url: server.resolvedUrls.local[0] });
  const timeout = setTimeout(() => pageLoaded(), 30000);
  await loaded;
  clearTimeout(timeout);
  for (let i = 0; i < 200; i++) {
    if (await evaluate(`window.probe?.scene?.name === 'journey-notes-title'`)) return;
    if (errors.length) break;
    await wait(100);
  }
  throw Error('Title failed to render');
}

async function enter() {
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code: 'Enter', key: 'Enter' });
}

try {
  await connect();
  await Promise.all(['Runtime.enable', 'Page.enable', 'Log.enable'].map(domain => send(domain)));
  await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 640, deviceScaleFactor: 1, mobile: false });
  const profiling = process.argv.includes('--profile');
  const captureDir = process.argv.find(arg => arg.startsWith('--capture-dir='))?.slice('--capture-dir='.length);
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${observe})(${profiling ? profileFrame : 'null'}, ${Boolean(profiling && captureDir)})`,
  });
  await loadTitle();
  assert(await evaluate(`!document.querySelector('.title-action-primary').disabled && document.querySelector('.title-action-secondary').disabled`), 'Start / continue availability');
  // A trusted key unlocks WebAudio; the remaining input is synchronized to frames.
  await enter();
  const portOnly = process.argv.includes('--port-only');
  const summary = await evaluate(`(${journey})(${process.argv.includes('--repeat-transitions')},${portOnly})`);
  console.log('Rendered WebGL frames:', summary);
  if (profiling) {
    const { scenes, entries, particles } = await evaluate('probe.stats');
    console.table(scenes);
    console.log('Particle capacities:', particles);
    console.log('Entry renderer memory (geometries/textures):', entries);
    assert.equal(Object.keys(scenes).length, portOnly ? 4 : 9);
    if (captureDir) {
      await mkdir(captureDir, { recursive: true });
      const captures = await evaluate('probe.captures');
      for (const [name, png] of Object.entries(captures)) {
        assert.match(png, /^data:image\/png;base64,/);
        await writeFile(join(captureDir, `${name}.png`), Buffer.from(png.split(',')[1], 'base64'));
      }
      console.log(`Saved ${Object.keys(captures).length} WebGL captures to ${captureDir}`);
    }
  }
  const snapshot = await evaluate(`JSON.parse(localStorage.getItem('mj.progress'))`);
  assert.equal(snapshot.lastStation, 'buena_village');
  await loadTitle(true);
  assert(await evaluate(`!document.querySelector('.title-action-secondary').disabled`), 'Continue after reload');
  await enter();
  const resumed = await evaluate(`(async () => {
    for (let n = 0; n < 300 && document.querySelector('.title-screen, .scene-fade'); n++) await probe.tick();
    await probe.tick();
    return { village: !!probe.scene.getObjectByName('buena-village-terrain'), frames: probe.frames,
      saved: JSON.parse(localStorage.getItem('mj.progress')) };
  })()`);
  assert(resumed.village, 'Continue did not restore village');
  assert.deepEqual(resumed.saved, snapshot);
  console.log('PASS reload / continue / v1 snapshot', resumed.frames);
  await wait(250);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  console.log('PASS console errors/warnings, exceptions, browser errors, WebGL errors: 0');
} finally {
  if (errors.length || warnings.length) console.error({ errors, warnings });
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ method: 'Browser.close', id: ++sequence }));
    socket.close();
  }
  await server.close();
  if (edge.pid && edge.exitCode === null) {
    const timer = setTimeout(() => edge.kill(), 5000);
    await once(edge, 'exit');
    clearTimeout(timer);
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 12, retryDelay: 200 });
}
