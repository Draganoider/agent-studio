import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { defaultPaths, type Paths } from './paths.ts';

export interface ServerOptions {
  port: number;
  paths?: Paths;
  /** Extra folder that is served as a room, for the kit's preview: id -> folder. */
  extraRooms?: Record<string, string>;
  quiet?: boolean;
}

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

export function createStudioServer(options: ServerOptions): Server {
  const paths = options.paths ?? defaultPaths();
  const dist = join(paths.repo, 'dist');

  const server = createServer(async (req, res) => {
    try {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (host !== '127.0.0.1' && host !== 'localhost') {
        res.writeHead(403).end();
        return;
      }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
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
  server.listen(options.port, '127.0.0.1');
  return server;
}
