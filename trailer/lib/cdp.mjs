// Minimal zero-dependency Chrome DevTools Protocol driver (Node 22+ has WebSocket built in).
// Runs a private headless Chrome with its own throw-away profile.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].filter(Boolean);
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ width = 1920, height = 1080 } = {}) {
  const bin = CANDIDATES.find(existsSync);
  if (!bin) throw new Error('Chrome not found, set CHROME_PATH');
  const dir = mkdtempSync(join(process.env.TRAILER_TMP || tmpdir(), 'gopnik-trailer-'));
  const proc = spawn(bin, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio',
    '--disable-background-networking', '--disable-component-update', '--hide-scrollbars',
    '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows', `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });
  const portFile = join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 300 && !existsSync(portFile); i++) await wait(50);
  await wait(50);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
    if (!page) await wait(50);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (!d.id) return listeners.forEach(f => f(d));
    const p = pending.get(d.id); pending.delete(d.id);
    d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result);
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const goto = async url => {
    const loaded = new Promise(r => listeners.push(d => d.method === 'Page.loadEventFired' && r()));
    await send('Page.navigate', { url }); await loaded;
  };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), wait(1500)]); } catch {}
    proc.kill();
    await wait(200);
    try { rmSync(dir, { recursive: true, force: true }); } catch {}   // our own temp profile only
  };
  return { send, evaluate, goto, close, dir, kill: () => proc.kill('SIGKILL'), on: f => listeners.push(f) };
}
