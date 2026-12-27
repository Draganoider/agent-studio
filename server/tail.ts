/** Follows a growing file of JSON lines without ever reading all of it. */
import { open, stat } from 'node:fs/promises';

/** How much of a file is read when it is opened for the first time, or after a long pause. */
const WINDOW = 512 * 1024;
const NEWLINE = 10;

export class Tail {
  private offset = -1;
  private rest: Buffer = Buffer.alloc(0);

  readonly path: string;
  private window: number;

  constructor(path: string, window = WINDOW) {
    this.path = path;
    this.window = window;
  }

  /** New whole records since the last call. Null when the file cannot be read. */
  async read(): Promise<{ records: Record<string, unknown>[]; restarted: boolean } | null> {
    const info = await stat(this.path).catch(() => null);
    if (!info?.isFile()) return null;
    let restarted = false;
    if (info.size < this.offset) {
      // The file was replaced by a shorter one.
      this.offset = -1;
      restarted = true;
    }
    if (info.size === this.offset) return { records: [], restarted };
    let from = this.offset;
    let cut = false;
    if (from < 0 || info.size - from > this.window) {
      from = Math.max(0, info.size - this.window);
      cut = from > 0;
      this.rest = Buffer.alloc(0);
    }
    const file = await open(this.path, 'r').catch(() => null);
    if (!file) return null;
    let data: Buffer;
    try {
      const b = Buffer.alloc(info.size - from);
      const { bytesRead } = await file.read(b, 0, b.length, from);
      data = b.subarray(0, bytesRead);
      this.offset = from + bytesRead;
    } catch {
      return null;
    } finally {
      await file.close();
    }
    if (cut) {
      // The first line is only the end of one.
      const first = data.indexOf(NEWLINE);
      data = first < 0 ? Buffer.alloc(0) : data.subarray(first + 1);
    }
    if (this.rest.length) data = Buffer.concat([this.rest, data]);
    const end = data.lastIndexOf(NEWLINE);
    // Keep an unfinished line for the next time, unless it is absurdly long.
    const left = data.subarray(end + 1);
    this.rest = left.length > this.window * 8 ? Buffer.alloc(0) : Buffer.from(left);
    if (end < 0) return { records: [], restarted };
    return { records: parseLines(data.toString('utf8', 0, end)), restarted };
  }
}

export function parseLines(text: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const line of text.split('\n')) {
    if (line.charCodeAt(0) !== 123) continue;
    try {
      const r: unknown = JSON.parse(line);
      if (r && typeof r === 'object') out.push(r as Record<string, unknown>);
    } catch {
      // A broken line says nothing about the next one.
    }
  }
  return out;
}

const STAMP = /"timestamp":"(\d{4}-\d\d-\d\dT[\d:.]+Z)"/;

/**
 * The times of all records since a moment, oldest first, read from the end so that a file of a
 * gigabyte costs no more than the part that is new.
 */
export async function timesSince(path: string, since: number, limit = 64 * 1024 * 1024): Promise<number[]> {
  const file = await open(path, 'r').catch(() => null);
  if (!file) return [];
  const times: number[] = [];
  try {
    let end = (await file.stat()).size;
    const stop = Math.max(0, end - limit);
    const step = 1024 * 1024;
    let carry: Buffer = Buffer.alloc(0);
    while (end > stop) {
      const from = Math.max(0, end - step);
      const b = Buffer.alloc(end - from);
      const { bytesRead } = await file.read(b, 0, b.length, from);
      const data = Buffer.concat([b.subarray(0, bytesRead), carry]);
      const first = from === 0 ? -1 : data.indexOf(NEWLINE);
      const text = data.toString('latin1', first + 1);
      carry = first < 0 ? (from === 0 ? Buffer.alloc(0) : data) : Buffer.from(data.subarray(0, first + 1));
      // A line without any newline for many megabytes is not worth keeping.
      if (carry.length > 32 * 1024 * 1024) carry = Buffer.alloc(0);
      let oldest = Infinity;
      if (first >= 0 || from === 0) {
        for (const line of text.split('\n')) {
          const m = STAMP.exec(line);
          if (!m) continue;
          const t = Date.parse(m[1]!);
          if (t < oldest) oldest = t;
          if (t >= since) times.push(t);
        }
      }
      if (oldest < since) break;
      end = from;
    }
  } catch {
    // The file went away while it was read: use what there is.
  } finally {
    await file.close();
  }
  return times.sort((a, b) => a - b);
}

/** Minutes of work in a list of times: pauses of more than five minutes do not count. */
export function minutesOf(times: number[], pause = 5 * 60_000): number {
  let sum = 0;
  for (let i = 1; i < times.length; i++) {
    const d = times[i]! - times[i - 1]!;
    if (d < pause) sum += d;
  }
  return sum / 60_000;
}
