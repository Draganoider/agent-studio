# Agent Studio

A 3D studio building where every project is an office, and the AI agents working on that project
sit at desks and work on their PCs like real employees. You watch; you do not control anything.

> **Status:** idea and project skeleton. There is no code yet.

## Proposed design

Not agreed yet. Move a line out of this section once it is decided.

- **Platform:** a local website. A small Node process watches the session files and pushes state
  changes to a page built with TypeScript, Vite and three.js.
- **Room:** one per project, found from the session's working directory. Git worktrees count as
  their main project.
- **Desk:** one per session. The person at it acts out the session's state: typing, reading,
  running a command, waiting, or away.
- **Subagents:** helpers who sit down next to their session's desk and leave when they finish.

Where the data comes from: [`docs/llm-wiki/session-data.md`](docs/llm-wiki/session-data.md).
