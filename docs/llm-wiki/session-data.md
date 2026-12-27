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
- **A process number can be used again.** The registry file stays when a session is killed. Compare the
  start of the process with `startedAt` (`procStart` holds the same as Windows ticks).
- **File dates only go one way.** Copied transcripts carry the date of the copy, so a date can be far
  newer than the last record, but never older. An old date is proof, a new one is not.
- **The turn's end is not in the transcript.** The registry's `status` is the only good sign, so an
  agent rests when that says `idle`, whatever the last record was.
- **The newest name** is in the registry (`name`), and in `custom-title` records that are repeated all
  through the transcript, so the last 256 KB are enough to find it.
- **Transcripts reach a gigabyte.** On 2026-12-27 one of an open session had 1.2 GB. Read the last
  512 KB at the start and only what is added after that.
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

### Which files belong to living sessions

- `sessions/<pid>.json` stays behind after a crash or a power cut, and any program can get that number later.
  So the studio compares the start of the process with `startedAt`. Services and programs with more rights do
  not tell their start (187 of 549 processes here): such a one counts only when its name is Claude's.
- The same session can be open in two terminals, which gives two files with one `sessionId`.
- The folder in `cwd` can be a git worktree far away from its repository. Its `.git` file names the main
  folder. The ignore list has to be asked with both **before** a transcript is opened.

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
- **The date of an open file is late on Windows.** Three rollouts were dated 55 to 75 seconds before
  their last record. Their size is always right, so watch that.
- Older rollouts are compressed to `.jsonl.zst` (271 of 344 files). None of them can be open.
- The first record is long (23 KB), but `cwd`, `id`, `source` and `thread_source` are within its first
  2.5 KB.
- Sessions of `codex exec` (`source` is `exec`) end with their task. Others can go on for days.
- Names are in `session_index.jsonl` (`id`, `thread_name`), one line for each rename.
- Most work is wrapped in one tool called `exec` whose input is code, so the name of the tool says
  little. The input names what it calls (`image_gen`, `apply_patch` with `*** Update File:`).
- `thread_source` separates a user's session (`user`) from an automatic one (`guardian_review`,
  8 of 58 files).
