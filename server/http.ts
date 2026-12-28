import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import type { StudioAction } from '../shared/types.ts';
import { defaultPaths, type Paths } from './paths.ts';
import type { Processes } from './processes.ts';
import { StudioServer } from './studio.ts';

export interface ServerOptions {
  port: number;
  paths?: Paths;
  /** Extra folder that is served as a room, for the kit's preview: id -> folder. */
  extraRooms?: Record<string, string>;
  quiet?: boolean;
  /** Only files, no sessions: for looking at rooms. */
  filesOnly?: boolean;
  processes?: Processes;
  /** Ends the program, for `npm stop`. */
  stop?: () => void;
}

const MAX_BODY = 32 * 1024;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
};

/** Joins a URL path to a folder, or gives null when it would leave the folder. */
export function safeJoin(root: string, urlPath: string): string | null {
  const p = normalize(join(root, urlPath));
  return p === root || p.startsWith(root + sep) ? p : null;
}

async function sendFile(req: IncomingMessage, res: ServerResponse, file: string | null, cache = 'no-cache'): Promise<boolean> {
  if (!file) return false;
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return false;
  const tag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  const headers = { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': cache, ETag: tag };
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, headers).end();
    return true;
  }
  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  return true;
}

function sendJson(res: ServerResponse, value: unknown, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(value));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const p of req as AsyncIterable<Buffer>) {
    size += p.length;
    if (size > MAX_BODY) throw new Error('too large');
    parts.push(p);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}

/** Another page that is open in the browser must not be able to talk to the studio. */
function sameOrigin(req: IncomingMessage): boolean {
  const from = req.headers.origin;
  if (from && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(from)) return false;
  const site = req.headers['sec-fetch-site'];
  return !site || site === 'same-origin' || site === 'none' || (site === 'same-site' && !!from);
}

export function createStudioServer(options: ServerOptions): Server {
  const paths = options.paths ?? defaultPaths();
  const dist = join(paths.repo, 'dist');
  const studio = new StudioServer(paths, options);

  async function api(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    if (!sameOrigin(req)) return void res.writeHead(403).end();
    if (url.pathname === '/api/health') return sendJson(res, { app: 'agent-studio' });
    if (url.pathname === '/api/state') {
      await studio.refresh();
      return sendJson(res, studio.state());
    }
    if (url.pathname === '/api/report') return sendJson(res, await studio.report(Number(url.searchParams.get('since')) || 0));
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write('retry: 2000\n\n');
      let stop: (() => void) | null = null;
      let gone = false;
      // Something now and then, so that both sides notice when the other one is gone.
      const beat = setInterval(() => res.write(': \n\n'), 25_000);
      req.on('close', () => {
        gone = true;
        clearInterval(beat);
        stop?.();
      });
      stop = await studio.listen((json) => res.write(`data: ${json}\n\n`));
      if (gone) stop();
      return;
    }
    if (url.pathname === '/api/action' && req.method === 'POST') {
      if (!/^application\/json/.test(req.headers['content-type'] ?? '')) return void res.writeHead(415).end();
      let action: StudioAction;
      try {
        action = (await readBody(req)) as StudioAction;
        if (!action || typeof action !== 'object') throw new Error('not an action');
      } catch {
        return sendJson(res, { ok: false, error: 'This cannot be read.' }, 400);
      }
      const result = await studio.act(action);
      // A refusal is an answer, not a broken request: the page shows its words.
      return sendJson(res, result);
    }
    if (url.pathname === '/api/stop' && req.method === 'POST' && options.stop) {
      res.on('finish', options.stop);
      return sendJson(res, { ok: true });
    }
    res.writeHead(404).end();
  }

  const server = createServer(async (req, res) => {
    try {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (host !== '127.0.0.1' && host !== 'localhost') {
        res.writeHead(403).end();
        return;
      }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname.startsWith('/api/') && !options.filesOnly) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
      const path = decodeURIComponent(url.pathname);
      const room = /^\/rooms\/([\w-]+)\/(room\.json|models\/[\w.-]+\.glb|textures\/[\w.-]+)$/.exec(path);
      if (room) {
        const [, id, rest] = room as unknown as [string, string, string];
        const extra = options.extraRooms?.[id];
        for (const root of [extra, join(paths.data, 'rooms', id), join(paths.repo, 'rooms', id)]) {
          if (root && (await sendFile(req, res, safeJoin(root, rest)))) return;
        }
      } else if (await sendFile(req, res, safeJoin(dist, path === '/' ? 'index.html' : path), path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')) return;
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    } catch (e) {
      if (!res.headersSent) res.writeHead(500);
      res.end();
      if (!options.quiet) console.error(e);
    }
  });
  server.on('close', () => studio.stop());
  server.listen(options.port, '127.0.0.1', () => {
    if (!options.filesOnly) studio.start();
  });
  return server;
}
