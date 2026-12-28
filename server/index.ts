import { createStudioServer } from './http.ts';

const port = Number(process.env.AGENT_STUDIO_PORT ?? 4820);
createStudioServer({ port, stop: () => process.exit() }).on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Set AGENT_STUDIO_PORT to another one.` : e.message);
  process.exit(1);
});
