import { createStudioServer } from './http.ts';

const port = Number(process.env.AGENT_STUDIO_PORT ?? 4820);
createStudioServer({ port });
