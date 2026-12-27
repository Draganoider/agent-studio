/** Where the page gets its state from: the background process, or made-up sessions in demo mode. */
import type { ActionResult, Report, StudioAction, StudioState } from '../../../shared/types.ts';

export interface Source {
  start(onState: (s: StudioState) => void, onConnection: (ok: boolean) => void): void;
  act(action: StudioAction): Promise<ActionResult>;
  report(since: number): Promise<Report | null>;
}

export class LiveSource implements Source {
  start(onState: (s: StudioState) => void, onConnection: (ok: boolean) => void) {
    const open = () => {
      const events = new EventSource('/api/events');
      events.onopen = () => onConnection(true);
      events.onmessage = (e) => onState(JSON.parse(e.data as string) as StudioState);
      events.onerror = () => {
        onConnection(false);
        // The browser tries again by itself, unless it has given up.
        if (events.readyState === EventSource.CLOSED) setTimeout(open, 3000);
      };
    };
    open();
  }

  async act(action: StudioAction): Promise<ActionResult> {
    try {
      const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) });
      return (await r.json()) as ActionResult;
    } catch {
      return { ok: false, error: 'The background process does not answer.' };
    }
  }

  async report(since: number): Promise<Report | null> {
    try {
      const r = await fetch(`/api/report?since=${Math.round(since)}`);
      return r.ok ? ((await r.json()) as Report) : null;
    } catch {
      return null;
    }
  }
}
