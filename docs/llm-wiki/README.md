# LLM wiki

In-depth reference for whoever touches this repository next, human or AI: how things work and
what was measured or learned. Rules go in [`AGENTS.md`](../../AGENTS.md), design decisions in
[`DESIGN.md`](../DESIGN.md) and changes in [`CHANGELOG.md`](../../CHANGELOG.md).

| Page | What is in it | Read it when |
|---|---|---|
| [`session-data.md`](session-data.md) | Where Claude Code and Codex keep session state, and which fields to trust | Before touching anything that reads sessions |
| [`prior-art.md`](prior-art.md) | Similar projects and what sets this one apart | Before designing a feature |

One topic per page, and a row here for every page. Date each measurement and say how it was taken.
Update a page together with the code it describes: a wrong page is worse than none.
