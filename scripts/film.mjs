/**
 * Records the page as a short moving picture for the README, one picture at a time, so that it runs smoothly
 * however slow the computer is. Needs ffmpeg and a running studio ("npm start").
 *
 *   node scripts/film.mjs <out.webp> "<address>" [--from="x=0&z=0&distance=30&tilt=0.8&turn=0"] [--to="..."]
 *                         [--seconds=8] [--fps=15] [--size=1280x720] [--width=960] [--quality=60] [--skip=4] [--eval=js]
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBrowser } from './shot.mjs';

const args = process.argv.slice(2);
const option = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [out, url] = args.filter((a) => !a.startsWith('--'));
const [width, height] = option('size', '1280x720').split('x').map(Number);
const seconds = Number(option('seconds', 8));
const fps = Number(option('fps', 15));
const view = (text) => Object.fromEntries([...new URLSearchParams(text)].map(([k, v]) => [k, Number(v)]));
const from = view(option('from', ''));
const to = { ...from, ...view(option('to', '')) };

const folder = mkdtempSync(join(tmpdir(), 'agent-studio-film-'));
const browser = await openBrowser({ width, height });
const page = await browser.page(url, { width, height });
await page.ready();
await page.evaluate(`window.pauseForShot(true); ${option('eval', '')}`);
// Let everybody get going before the first picture.
await page.evaluate(`for (let i = 0; i < ${Number(option('skip', 4)) * 20}; i++) studio.stage.frame(0.05)`);
const count = Math.round(seconds * fps);
for (let i = 0; i < count; i++) {
  const t = i / Math.max(1, count - 1);
  const k = t * t * (3 - 2 * t);
  const at = Object.fromEntries(Object.keys(from).map((n) => [n, from[n] + (to[n] - from[n]) * k]));
  // Straight from the canvas, without buttons and maps: twenty times faster than a screenshot of the page.
  const data = await page.evaluate(`Object.assign(studio.rig.view, ${JSON.stringify(at)}); Object.assign(studio.rig.goal, ${JSON.stringify(at)}); studio.stage.frame(${1 / fps}); studio.stage.canvas.toDataURL('image/jpeg', 0.95).split(',')[1]`);
  writeFileSync(join(folder, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64'));
}
await browser.close();
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(folder, '%04d.jpg'), '-vf', `scale=${option('width', 960)}:-2:flags=lanczos`, '-c:v', 'libwebp_anim', '-quality', option('quality', '60'), '-compression_level', '4', '-loop', '0', out], { stdio: 'inherit' });
rmSync(folder, { recursive: true, force: true });
console.log(r.status === 0 ? `${out}: ${count} pictures` : 'ffmpeg failed');
process.exit(r.status ?? 1);
