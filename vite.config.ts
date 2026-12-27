import { cpSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const repo = import.meta.dirname;
const id = Date.now().toString(36);

/** Puts the public rooms next to the page, so that the demo works without the server. */
function publicRooms(): Plugin {
  return {
    name: 'public-rooms',
    apply: 'build',
    closeBundle() {
      // The background process compares this with the page's own, to reload one that is out of date.
      writeFileSync(join(repo, 'dist', 'build.txt'), id);
      const rooms = join(repo, 'rooms');
      for (const id of readdirSync(rooms)) {
        const from = join(rooms, id);
        if (!existsSync(join(from, 'room.json'))) continue;
        cpSync(join(from, 'room.json'), join(repo, 'dist', 'rooms', id, 'room.json'));
        cpSync(join(from, 'models'), join(repo, 'dist', 'rooms', id, 'models'), { recursive: true });
      }
    },
  };
}

const server = `http://127.0.0.1:${process.env.AGENT_STUDIO_PORT ?? 4820}`;

export default defineConfig({
  root: resolve(repo, 'web'),
  base: './',
  define: { __BUILD__: JSON.stringify(id) },
  build: {
    outDir: resolve(repo, 'dist'),
    emptyOutDir: true,
    target: 'es2023',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      input: { index: resolve(repo, 'web/index.html'), preview: resolve(repo, 'web/preview.html') },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4821,
    strictPort: true,
    proxy: { '/api': server, '/rooms': server },
  },
  plugins: [publicRooms()],
});
