/** Tells whether the process that wrote a session file is still the one with that number. */
import { execFile } from 'node:child_process';

export interface Processes {
  alive(pid: number): boolean;
  /** When each process started, in milliseconds since 1970. Unknown ones are left out. */
  startTimes(pids: number[]): Promise<Map<number, number>>;
}

const run = (cmd: string, args: string[]) =>
  new Promise<string>((done) => {
    execFile(cmd, args, { windowsHide: true, timeout: 15_000, maxBuffer: 1024 * 1024 }, (_e, out) => done(String(out ?? '')));
  });

export const realProcesses: Processes = {
  alive(pid) {
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      // Not allowed to signal it means that it exists.
      return (e as NodeJS.ErrnoException).code === 'EPERM';
    }
  },

  async startTimes(pids) {
    const out = new Map<number, number>();
    const ids = pids.filter((p) => Number.isInteger(p) && p > 0);
    if (!ids.length) return out;
    if (process.platform === 'win32') {
      const script = `Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $(([DateTimeOffset]$_.StartTime).ToUnixTimeMilliseconds())" }`;
      for (const line of (await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script])).split(/\r?\n/)) {
        const m = /^(\d+) (\d+)$/.exec(line.trim());
        if (m) out.set(Number(m[1]), Number(m[2]));
      }
    } else {
      for (const line of (await run('ps', ['-o', 'pid=,lstart=', '-p', ids.join(',')])).split('\n')) {
        const m = /^\s*(\d+)\s+(.+)$/.exec(line);
        const t = m ? Date.parse(m[2]!) : NaN;
        if (m && Number.isFinite(t)) out.set(Number(m[1]), t);
      }
    }
    return out;
  },
};
