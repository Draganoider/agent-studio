/** Tells whether the process that wrote a session file is still the one with that number. */
import { execFile } from 'node:child_process';

export interface Processes {
  alive(pid: number): boolean;
  /**
   * When each process started, in milliseconds since 1970, or 0 when it is Claude Code but does not tell.
   * Other programs that do not tell are left out. Null when nothing could be found out.
   */
  startTimes(pids: number[]): Promise<Map<number, number> | null>;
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
      // Services and programs with more rights do not tell when they started.
      const script = `Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { $t = 0; if ($_.StartTime) { $t = ([DateTimeOffset]$_.StartTime).ToUnixTimeMilliseconds() }; "$($_.Id) $t $($_.ProcessName)" }; "done"`;
      const lines = (await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script])).split(/\r?\n/).map((l) => l.trim());
      if (!lines.includes('done')) return null;
      for (const line of lines) {
        const m = /^(\d+) (\d+) (.+)$/.exec(line);
        if (m && (m[2] !== '0' || /claude|node|bun/i.test(m[3]!))) out.set(Number(m[1]), Number(m[2]));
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
