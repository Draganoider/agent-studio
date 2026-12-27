import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const env = process.env;

/** Every folder the server reads from or writes to. Tests point these somewhere else. */
export interface Paths {
  /** The app's own folder: settings, private rooms. The only place the app writes to. */
  data: string;
  claude: string;
  codex: string;
  /** This repository. */
  repo: string;
}

export function defaultPaths(): Paths {
  return {
    data: env.AGENT_STUDIO_HOME ?? join(homedir(), '.agent-studio'),
    claude: env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'),
    codex: env.CODEX_HOME ?? join(homedir(), '.codex'),
    repo: resolve(import.meta.dirname, '..'),
  };
}
