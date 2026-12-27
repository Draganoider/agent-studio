/** Turns a stream of steps into one calm answer to "what is it doing?". */
import type { Activity, Step } from '../shared/types.ts';

/** Without news for this long, an agent is thinking rather than still busy with its last step. */
const THINK_AFTER = 10_000;
/** The same kind of step after a shorter pause than this counts as one long activity. */
const SAME = 20_000;
/** A failed step stays visible this long, unless something else happens. */
const ERROR_FOR = 8_000;
const KEEP = 14;

const TOOLS: [RegExp, Activity, string][] = [
  [/^(Edit|MultiEdit|NotebookEdit)$/, 'edit', 'Edited'],
  [/^Write$/, 'edit', 'Wrote'],
  [/^apply_patch$/, 'edit', 'Edited'],
  [/^(Read|NotebookRead|view_image)$/, 'read', 'Read'],
  [/^(Grep|Glob|LS|ToolSearch)$/, 'read', 'Searched the project'],
  [/^(WebSearch|web_search|web_search_call)$/, 'web', 'Searched the web'],
  [/^WebFetch$/, 'web', 'Opened a web page'],
  [/(browser|chrome|navigate|playwright)/i, 'web', 'Used the browser'],
  [/^(Agent|Task|Workflow|spawn_agent)$/, 'delegate', 'Started a helper'],
  [/^(SendMessage|send_input|wait_agent)$/, 'delegate', 'Talked to a helper'],
  [/^(AskUserQuestion|ExitPlanMode|request_user_input)$/, 'ask', 'Asked a question'],
  [/^(TodoWrite|TaskCreate|TaskUpdate|TaskList|TaskGet|EnterPlanMode|update_plan)$|update_plan|wrap_up/, 'think', 'Made a plan'],
  [/^Skill$/, 'read', 'Read a guide'],
  [/^(Bash|PowerShell|BashOutput|KillShell|TaskOutput|TaskStop|Monitor|shell|local_shell|local_shell_call|exec|exec_command|write_stdin|wait)$/, 'run', 'Ran a command'],
  [/^mcp__.*(search|read|get|list|query|find|fetch)/i, 'read', 'Looked something up'],
];

/** What a tool call looks like from outside: its kind and a short label without any content. */
export function describeTool(name: string, file?: string): { activity: Activity; label: string } {
  for (const [test, activity, label] of TOOLS) {
    if (!test.test(name)) continue;
    const needsFile = label === 'Edited' || label === 'Wrote' || label === 'Read';
    const base = file?.split(/[\\/]/).pop();
    return { activity, label: needsFile ? `${label} ${base ? base.slice(0, 60) : 'a file'}` : label };
  }
  return { activity: 'run', label: 'Used a tool' };
}

export class Track {
  /** Newest first. */
  steps: Step[] = [];
  /** Time of the newest record. */
  last = 0;
  private open = new Map<string, Activity>();
  private current: { activity: Activity; since: number; seen: number } | null = null;
  private failedAt = 0;
  private restSince = 0;

  begin(id: string, activity: Activity, label: string, at: number) {
    this.open.set(id, activity);
    const c = this.current;
    if (c && c.activity === activity && at - c.seen < SAME) c.seen = at;
    else this.current = { activity, since: at, seen: at };
    this.failedAt = 0;
    this.restSince = 0;
    this.add({ at, activity, label });
    this.touch(at);
  }

  end(id: string, at: number, failed = false) {
    this.open.delete(id);
    if (this.current) this.current.seen = Math.max(this.current.seen, at);
    if (failed) {
      this.failedAt = at;
      this.add({ at, activity: 'error', label: 'A step failed' });
    }
    this.touch(at);
  }

  /** Something that is not a tool call, such as thinking or writing an answer. */
  touch(at: number) {
    if (at > this.last) this.last = at;
  }

  /** Its memory was just made smaller. */
  compacted(at: number) {
    this.open.clear();
    this.current = { activity: 'compact', since: at, seen: at };
    this.add({ at, activity: 'compact', label: 'Made room in its memory' });
    this.touch(at);
  }

  /** A new turn: how long the last rest was does not matter any more. */
  wake(at: number) {
    this.restSince = 0;
    this.touch(at);
  }

  /** The turn is over: whatever was still open will never be answered. */
  rest(at: number) {
    if (!this.restSince) this.restSince = at;
    this.open.clear();
    this.current = null;
    this.failedAt = 0;
    this.touch(at);
  }

  get pending(): boolean {
    return this.open.size > 0;
  }

  private add(s: Step) {
    if (this.steps[0]?.label === s.label && this.steps[0].activity === s.activity && s.at - this.steps[0].at < 1500) return;
    this.steps.unshift(s);
    if (this.steps.length > KEEP) this.steps.length = KEEP;
  }

  /** What to show now for an agent that is in the middle of a turn. */
  now(time: number): { activity: Activity; since: number } {
    const c = this.current;
    if (this.failedAt && time - this.failedAt < ERROR_FOR && !this.open.size) return { activity: 'error', since: this.failedAt };
    if (!c) return { activity: 'think', since: this.last || time };
    if (this.open.size) {
      // A question goes before everything else that may be running.
      if ([...this.open.values()].includes('ask')) return { activity: 'ask', since: c.since };
      return { activity: c.activity, since: c.since };
    }
    const quiet = time - Math.max(c.seen, this.last === c.seen ? c.seen : c.seen);
    return quiet < THINK_AFTER ? { activity: c.activity, since: c.since } : { activity: 'think', since: c.seen };
  }

  get restingSince(): number {
    return this.restSince || this.last;
  }
}
