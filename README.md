# Agent Studio

A 3D place where every project has its own room, and the AI agents working on it sit at their desks
like real employees. You watch; you do not control anything.

![The whole hall at midday, with made-up projects](docs/images/hall-day.jpg)

- **Every session is a person.** Open Claude Code and Codex sessions sit in their project's room: they
  type, dig through the filing cabinet, pull the lever of the machine, pace at the whiteboard, or hold
  up a "?" when they wait for you. Subagents come in as small helpers and leave when they are done.
- **Every project is a world.** A room is a folder with models that an agent builds in Blender with the
  [room kit](kit/README.md). Projects without one use a plain room.
- **Rooms live.** A special place grows with the project's commits. Quiet rooms get sheets over the
  furniture, and old ones pack themselves into a tiny model on the lounge's shelf.
- **It only reads.** The app never writes to a project, to Claude Code or to Codex, and nothing leaves
  your computer.

| | |
|---|---|
| ![The chess room at night](docs/images/room-chess.jpg) | ![The model railway by day](docs/images/room-trains.jpg) |

![The lounge in the evening](docs/images/lounge.jpg)

## Start it

You need [Node.js](https://nodejs.org) 24 or newer, and a graphics card made in the last ten years or so.

```
npm install
npm start
```

The first start builds the page and opens `http://127.0.0.1:4820`. Only your own computer can open it.
To look around with made-up projects first, run `npm start -- --demo`.

Sessions of folders that you have not added yet sit in the visitors area. Open the map with the
button at the top to give a folder a room, or to ignore it. Ignored folders are left alone completely:
their session files are not opened.

Set `AGENT_STUDIO_PORT` to use another port. Your projects, settings and own rooms are kept in
`~/.agent-studio`, outside this repository.

## Look around

| | |
|---|---|
| Drag, scroll | Turn and tilt, zoom |
| W, A, S, D, or right button and drag | Move over the floor |
| Click a room or an agent | Fly there and see what is going on |
| Esc | See everything again |
| Map | Add, move, resize, pin, archive or remove rooms |
| Gear | Settings: how long agents rest in the lounge, when rooms are packed away, when there is a meeting |

After you have been away for a while, one agent from every busy project presents in the meeting room what
happened.

## Make a room

Ask Claude Code or Codex, in the project or here: *"Build a room for this project with the kit in
`<this repository>/kit`."* The [kit](kit/README.md) explains the style, builds and checks the models, and
takes pictures. It needs [Blender](https://www.blender.org) 4.2 or newer.

## For contributors

| Command | |
|---|---|
| `npm run dev` | The page with instant updates, on port 4821 |
| `npm test` | Tests of everything that reads sessions, and of the public rooms |
| `npm run test:page` | Drives the whole page in a real browser, against made-up sessions |
| `npm run typecheck` | |

The design and its reasons are in [`docs/DESIGN.md`](docs/DESIGN.md), how things work in the
[wiki](docs/llm-wiki/README.md), and the rules for AI agents in [`AGENTS.md`](AGENTS.md).
