# Similar projects

Found with a short GitHub search on 2026-12-27. The READMEs of the first two were read; none of
these was run.

| Project | What it is | License |
|---|---|---|
| [hieuv0711/cozy-agent-office-claude](https://github.com/hieuv0711/cozy-agent-office-claude) | The closest one: Claude Code sessions as people in one 3D room (three.js, React), watch-only | MIT |
| [pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) | The popular one (about 10,800 stars): a 2D pixel office where you also launch and run agents | MIT |
| [ringhyacinth/Star-Office-UI](https://github.com/ringhyacinth/Star-Office-UI) | A pixel office for OpenClaw (about 7,600 stars) | MIT code; its art is for non-commercial learning only |

## What sets this one apart

- **A building of projects.** Cozy Agent Office is one room of sessions. Pixel Agents can assign
  areas of one office to folders.
- **Codex next to Claude Code.** Cozy Agent Office covers Claude Code only, and Pixel Agents lists
  Codex as planned.
- **Watching only.** Pixel Agents is also a place to control agents from.

## Worth learning from

From Cozy Agent Office's README, so its authors' claims and not checked here:

- It reads the same `sessions/<pid>.json` and transcript files, and pushes changes to the page over
  server-sent events. Its server has no dependencies.
- A `?demo` mode fills the room with made-up sessions, so screenshots show nothing real.
- For speed it merges everything that never moves into one draw call per material, redraws shadows
  every other frame, and caps the number of pixels drawn.
- It was built and tested on macOS; Windows "should work".

Keep the MIT notice if any code is copied.
