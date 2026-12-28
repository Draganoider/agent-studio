# Agent Studio: instructions for AI coding agents

A 3D place where every project has its own room and the AI agents working on it sit at their desks.
It is for watching only. Read [`docs/DESIGN.md`](docs/DESIGN.md) before designing or building
anything: it holds every decision made so far. To make a room, [`kit/README.md`](kit/README.md) is enough.

This file is the single source of rules for every agent (Claude Code, Codex, Cursor and others).
`CLAUDE.md` only imports it, so put rules here.

## Hard rules

1. **Only watch, never influence.** The app reads the files that Claude Code and Codex already
   write, and counts commits in the git history of projects the user added. It never writes to
   `~/.claude`, `~/.codex` or a watched project, never adds hooks, and never sends anything to a
   session. The owner wants a window into the work, not a control panel.
2. **Session data stays on this machine.** Transcripts hold private chats, code and sometimes
   keys. The server listens on `127.0.0.1`, and the browser gets only what the scene draws
   (project, state, tool name, short labels), never message text or tool output.
3. **Ignored folders stay untouched.** The app and every agent working on it leave the folders on
   the user's ignore list alone: they do not open their files or sessions.
4. **Never commit secrets, real transcripts or the user's own rooms and project list.** Test
   fixtures are written by hand or have every text field replaced.

## Where knowledge lives

| What | Where | Write to it when |
|---|---|---|
| What we are building and what was decided | [`docs/DESIGN.md`](docs/DESIGN.md) | A design decision is made or changed |
| What changed | [`CHANGELOG.md`](CHANGELOG.md) | With the change, under `[Unreleased]` |
| How things work, what was measured or learned | [`docs/llm-wiki/`](docs/llm-wiki/README.md) | The day you learn it, failed attempts included |

None of these is loaded into every session; read the one you need. `README.md` is for people on
GitHub, so design details do not go there.

## Conventions

- The repository is on GitHub, for everyone to read, and there are no pull requests. Push only when the user asks for it,
  and check first that nothing private goes along.
- Commits: an imperative subject of at most 72 characters with no type prefix, and a body that
  says why when the diff does not. No attribution trailers.
- Scratch work goes in `.scratch/<topic>/`, which git ignores.

## Lessons

Mistakes that cost real time, each with the habit that prevents it.

- **Hidden is not the same as untouched.** Sessions of an ignored worktree were not shown, but their files had
  been opened first. Ask the ignore list before opening a file, and test what is opened, not what is shown.
- **Checks and tests do not see.** Chairs stood backwards in every room, and three rounds of pictures passed
  before somebody looked closely. After a visual change, look at it from close up, by day and by night.
