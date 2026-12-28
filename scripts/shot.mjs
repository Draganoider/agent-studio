/**
 * Takes screenshots of a page with the Chrome or Edge that is already installed, on the real
 * graphics card. No dependencies: it talks to the browser over its debugging port.
 *
 *   node scripts/shot.mjs <out.png> <url> [<out2.png> <url2> ...] [--size=1600x900] [--wait=1500] [--eval=js]
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const BROWSERS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openBrowser({ width = 1600, height = 900, flags = [] } = {}) {
  const exe = BROWSERS.find((b) => b && existsSync(b));
  if (!exe) throw new Error('No Chrome or Edge found. Set the CHROME variable to its path.');
  const profile = mkdtempSync(join(tmpdir(), 'agent-studio-shot-'));
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', ...flags, `--window-size=${width},${height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((ok, fail) => {
    let text = '';
    child.stderr.on('data', (d) => {
      text += d;
      const m = /ws:\/\/[^\s]+/.exec(text);
      if (m) ok(m[0]);
    });
    child.on('exit', () => fail(new Error('The browser did not start:\n' + text)));
    setTimeout(() => fail(new Error('The browser took too long to start')), 20000).unref();
  });
  const ws = new WebSocket(endpoint);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w.fail(new Error(m.error.message));
      else w.ok(m.result);
    } else for (const l of listeners) l(m);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      waiting.set(++id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  return {
    async page(url, size = { width, height }) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (method, params) => send(method, params, sessionId);
      const logs = [];
      listeners.push((m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`.slice(0, 1500));
        if (m.method === 'Runtime.exceptionThrown') logs.push('exception: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 1500));
        if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url ?? '')) logs.push(`log: ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
      });
      await s('Runtime.enable');
      await s('Log.enable');
      await s('Page.enable');
      await s('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: false });
      await s('Page.navigate', { url });
      const evaluate = async (expression) => {
        const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      };
      return {
        logs,
        send: s,
        evaluate,
        async ready(ms = 15000) {
          const end = Date.now() + ms;
          while (Date.now() < end) {
            if (await evaluate('!!window.ready').catch(() => false)) return true;
            if (logs.some((l) => l.startsWith('exception'))) break;
            await sleep(100);
          }
          logs.push('the page never said it was ready');
          return false;
        },
        async shot(file) {
          // A page that draws as fast as it can leaves the browser no time for the picture.
          await evaluate('window.pauseForShot?.(true)');
          const { data } = await s('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') ? { quality: 88 } : {}) });
          mkdirSync(dirname(resolve(file)), { recursive: true });
          writeFileSync(file, Buffer.from(data, 'base64'));
          await evaluate('window.pauseForShot?.(false)');
        },
        close: () => send('Target.closeTarget', { targetId }),
      };
    },
    async close() {
      await send('Browser.close').catch(() => {});
      ws.close();
      await sleep(400);
      if (child.exitCode === null) child.kill();
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // A leftover temporary folder does no harm.
      }
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const args = process.argv.slice(2);
  const option = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const [width, height] = option('size', '1600x900').split('x').map(Number);
  const wait = Number(option('wait', 700));
  const js = option('eval', '');
  const pairs = args.filter((a) => !a.startsWith('--'));
  const browser = await openBrowser({ width, height });
  let next = 0;
  const failed = [];
  const work = async () => {
    for (let i = next; i < pairs.length; i = next) {
      next += 2;
      let page = await browser.page(pairs[i + 1], { width, height });
      if (!(await page.ready(30_000))) {
        // A busy computer can take that long, so it gets a second chance.
        await page.close();
        page = await browser.page(pairs[i + 1], { width, height });
        if (!(await page.ready(30_000))) {
          failed.push(pairs[i]);
          console.log(pairs[i], 'FAILED, no picture taken\n  ' + page.logs.join('\n  '));
          await page.close();
          continue;
        }
      }
      await sleep(wait);
      if (js) {
        const r = await page.evaluate(js);
        if (r !== undefined && r !== null) console.log(pairs[i], JSON.stringify(r));
        await sleep(300);
      }
      await page.shot(pairs[i]);
      console.log(pairs[i], page.logs.length ? '\n  ' + page.logs.join('\n  ') : 'ok');
      await page.close();
    }
  };
  // A dozen halls that load at the same time take each other's graphics card.
  await Promise.all([work(), work(), work()]);
  await browser.close();
  // Chrome's helper processes keep the pipe open for a while; nothing is left to wait for.
  process.exit(failed.length ? 1 : 0);
}
