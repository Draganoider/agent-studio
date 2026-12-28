# LLM wiki

In-depth reference for whoever touches this repository next, human or AI: how things work and
what was measured or learned. Rules go in [`AGENTS.md`](../../AGENTS.md), design decisions in
[`DESIGN.md`](../DESIGN.md) and changes in [`CHANGELOG.md`](../../CHANGELOG.md).

| Page | What is in it | Read it when |
|---|---|---|
| [`session-data.md`](session-data.md) | Where Claude Code and Codex keep session state, and which fields to trust | Before touching anything that reads sessions |
| [`page.md`](page.md) | How the page draws the studio, its address parameters, and what is easy to break | Before touching anything in `web/` |
| [`rooms.md`](rooms.md) | Where rooms come from, and what the kit's check cannot see | Before changing the kit or a room's format |
| [`releases.md`](releases.md) | What a release consists of, and where the pictures of the README come from | Before making a release, or changing a picture of the README |
| [`starting.md`](starting.md) | How the studio starts with Windows and runs without a window | Before touching how it starts, or starting another program from the server |
| [`measurements.md`](measurements.md) | Speed, memory and what a room costs | Before making something heavier, or setting a limit |
| [`prior-art.md`](prior-art.md) | Similar projects and what sets this one apart | Before designing a feature |

One topic per page, and a row here for every page. Date each measurement and say how it was taken.
Update a page together with the code it describes: a wrong page is worse than none.
