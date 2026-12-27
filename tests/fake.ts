/** Made-up session files for the tests. Nothing here comes from a real session. */
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { encoded } from '../server/folders.ts';
import type { Paths } from '../server/paths.ts';
import type { Processes } from '../server/processes.ts';

export const NOW = Date.parse('2030-05-01T12:00:00Z');
export const stamp = (ago: number) => new Date(NOW - ago * 1000).toISOString();
export const line = (v: unknown) => JSON.stringify(v) + '\n';

export function use(id: string, name: string, ago: number, input: Record<string, unknown> = {}) {
  return line({ type: 'assistant', timestamp: stamp(ago), somethingNew: { a: 1 }, message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } });
}
export function result(id: string, ago: number, failed = false) {
  return line({ type: 'user', timestamp: stamp(ago), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: failed, content: 'SECRET OUTPUT' }] } });
}
export function says(ago: number) {
  return line({ type: 'assistant', timestamp: stamp(ago), message: { role: 'assistant', content: [{ type: 'text', text: 'SECRET MESSAGE' }] } });
}

export class FakeHome {
  readonly root = mkdtempSync(join(tmpdir(), 'agent-studio-test-'));
  readonly paths: Paths = { data: join(this.root, 'data'), claude: join(this.root, 'claude'), codex: join(this.root, 'codex'), repo: join(this.root, 'repo') };
  /** Running programs and when they started. */
  readonly running = new Map<number, number>();
  readonly processes: Processes = {
    alive: (pid) => this.running.has(pid),
    startTimes: async (pids) => new Map(pids.filter((p) => this.running.has(p)).map((p) => [p, this.running.get(p)!])),
  };

  write(path: string, text: string) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    return path;
  }
  append(path: string, text: string) {
    appendFileSync(path, text);
  }
  folder(...parts: string[]) {
    const p = join(this.root, ...parts);
    mkdirSync(p, { recursive: true });
    return p;
  }
  transcript(cwd: string, id: string) {
    return join(this.paths.claude, 'projects', encoded(cwd), `${id}.jsonl`);
  }
  /** An open Claude Code session. */
  session(pid: number, cwd: string, id: string, status: string, text: string, more: Record<string, unknown> = {}) {
    const startedAt = NOW - 3_600_000;
    if (!this.running.has(pid)) this.running.set(pid, startedAt - 2000);
    this.write(join(this.paths.claude, 'sessions', `${pid}.json`), JSON.stringify({ pid, sessionId: id, cwd, status, startedAt, name: `Session ${id}`, unknownField: [1, 2], ...more }));
    return this.write(this.transcript(cwd, id), text);
  }
  rollout(name: string, cwd: string, text: string, head: Record<string, unknown> = {}) {
    const first = { timestamp: stamp(900), type: 'session_meta', payload: { session_id: name, id: name, timestamp: stamp(900), cwd, originator: 'x', source: 'vscode', thread_source: 'user', ...head } };
    return this.write(join(this.paths.codex, 'sessions', '2030', '05', '01', `rollout-2030-05-01T11-00-00-${name}.jsonl`), line(first) + text);
  }
  remove() {
    rmSync(this.root, { recursive: true, force: true });
  }
}
