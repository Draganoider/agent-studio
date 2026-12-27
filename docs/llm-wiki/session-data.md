# Where session data comes from

Observed on 2026-12-27 on one Windows 11 machine, with Claude Code 2.1.358 run from the Claude
desktop app. These are internal files whose format can change in any release, so keep all parsing
behind one small module per tool, and ignore unknown fields and record types.

## Claude Code (`~/.claude`)

| Need | Source |
|---|---|
| Which sessions are open, and their state | `sessions/<pid>.json`: `pid`, `sessionId`, `cwd`, `name`, `status`, `statusUpdatedAt`, `startedAt` |
| What a session is doing | `projects/<encoded cwd>/<sessionId>.jsonl`: the last `assistant` record's `tool_use` block has the tool name |
| Its subagents | `projects/<encoded cwd>/<sessionId>/subagents/agent-<id>.jsonl`, the same format as a session |
| What a subagent is | `agent-<id>.meta.json` beside it: `agentType`, `description`, `model`, `spawnDepth`, `finished` |

What to know before relying on it:

- **An open session is not a working one.** Of 22 live session processes, 19 were `idle`, some
  for hours. Showing them all as workers would fill the building with people doing nothing.
- **Only `busy` and `idle` were seen.** How a session that waits for the user looks is not known
  yet; check it before drawing a "needs you" state.
- **`busy` looks trustworthy, but its timestamp is not a heartbeat.** All 3 `busy` sessions had a
  transcript written within the last 44 seconds, while `statusUpdatedAt` was up to 70 minutes old.
- **`finished: true` marks a finished subagent.** 270 of 321 had it and 51 lacked the field. Why
  they lack it was not checked, so also treat a long-silent file as finished.
- **Transcripts get large.** One was 37 MB. Remember the byte offset and read only what was
  appended.
- **The encoded folder name is ambiguous** (separators and spaces both become `-`). Take the
  project from `cwd` instead.
- **Not every session belongs to a project.** Chats without a folder run in scratch workspaces
  under `AppData`, and worktrees sit in `.claude/worktrees/` inside their project.
- The `.key` files in `sessions/` were not opened. The app has no use for them and must not read
  them.

### Subagents per session

Counted over the 76 stored sessions that used any. "At the same time" is an estimate: a subagent
counts from its first record to the last write to its file.

| | Median | 90th percentile | Max |
|---|---|---|---|
| In total | 2 | 11 | 21 |
| At the same time | 2 | 8 | 18 |

So a desk needs room for about 8 helpers, and a way to group the rest.

### How many projects there are

Counted from the `cwd` in Claude Code's stored transcripts on 2026-12-27, with worktrees merged into
their project and temporary folders left out: 46 folders, of which 17 were used in the past week and
9 in the past day. Some are parent folders or subfolders of another project.

The files' modification dates are unreliable beyond a week: many folders share the same few dates,
as if they had been copied. Use the timestamps inside the transcripts to tell how old a project is.

## Codex (`~/.codex`)

| Need | Source |
|---|---|
| Sessions | `sessions/YYYY/MM/DD/rollout-<time>-<id>.jsonl`; the first record, `session_meta`, has `cwd`, `source`, `thread_source` and `originator` |
| Working or not | `event_msg` records of type `task_started` and `task_complete` (seen in the one file inspected) |

- No per-process status file like Claude Code's turned up in a listing of the top folder, so
  "open" probably has to be worked out from recent writes.
- `thread_source` separates a user's session (`user`) from an automatic one (`guardian_review`,
  8 of 58 files).
