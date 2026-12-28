<div align="center">

# Agent Studio

**Your coding agents, at work in a place you can look at.**

A 3D hall on your own computer where every project has its own room, and your
Claude Code and Codex sessions sit in it as small characters, doing what they are really doing.

![Agents at work in the hall](docs/images/studio.webp)

[Start it](#start-it) · [Rooms](#six-rooms-to-begin-with) · [Make your own](#make-a-room-for-your-project) · [Privacy](#it-only-watches)

</div>

## What you see

Every open session is a person, and what it does is what the session does. No session of yours is needed to have a
look: the demo has made-up ones.

| | | |
|:---:|:---:|:---:|
| ![An agent types at its desk](docs/images/do-type.jpg) | ![An agent digs through the cabinet](docs/images/do-read.jpg) | ![An agent pulls the lever of the machine](docs/images/do-run.jpg) |
| **Writes code** at its desk | **Looks things up** in the cabinet | **Runs a command** at the machine |
| ![An agent draws on the whiteboard](docs/images/do-think.jpg) | ![An agent holds up a question mark](docs/images/do-ask.jpg) | ![Small helpers at their own desks](docs/images/do-help.jpg) |
| **Thinks** at the whiteboard | **Waits for you** with a "?" | **Subagents** come in as small helpers |

An orange scarf is Claude Code, a teal one is Codex. An agent with nothing to do rests on the sofa, then goes to the
lounge, and goes home after a while.

| | |
|:---:|:---:|
| ![The whole hall by day, with made-up projects](docs/images/hall-day.jpg) | ![The same hall at night](docs/images/hall-night.jpg) |
| **By day** | **By night**: the sun sets when it does where you live |
| ![Agents resting on sofas and beanbags](docs/images/lounge.jpg) | ![The map with every room and who works in it](docs/images/map.jpg) |
| **The lounge** in the middle | **The map**, to find, add and move rooms |

- **A room for every project.** It keeps its place, so you learn where everything is. It can be small, medium or large.
- **Rooms live.** Each has a special place that grows with the project's commits. Quiet rooms get sheets over the
  furniture, and old ones are packed onto a shelf in the lounge until you go on with them.
- **A meeting** tells you what happened while you were away.

![A birthday cake that grows in five stages](docs/images/stages.jpg)

*The special place of the bakery, from the first commit to a thousand.*

## Six rooms to begin with

AI agents built them all with the [room kit](#make-a-room-for-your-project). Five of them got nothing but its guides and an idea.

| | | |
|:---:|:---:|:---:|
| ![Royal chess hall](docs/images/room-chess.jpg) | ![Model railway](docs/images/room-trains.jpg) | ![Pixel Reef](docs/images/room-reef.jpg) |
| [Royal chess hall](rooms/chess) | [Model railway](rooms/trains) | [Pixel Reef](rooms/reef) |
| ![Moon Garden](docs/images/room-moon.jpg) | ![Bakery Bot](docs/images/room-bakery.jpg) | ![Owl Radio](docs/images/room-owl.jpg) |
| [Moon Garden](rooms/moon) | [Bakery Bot](rooms/bakery) | [Owl Radio](rooms/owl) |

## Start it

You need [Node.js](https://nodejs.org) 24 or newer and a current browser. The hall has more than a million triangles, so a
computer without a graphics card of its own may be too slow for it. That was not tried yet.

```
git clone https://github.com/Draganoider/agent-studio.git
cd agent-studio
npm install
npm start
```

Without git, download the source code of the
[latest release](https://github.com/Draganoider/agent-studio/releases/latest), unpack it, and run the last two commands in
its folder.

The first start builds the page and opens `http://127.0.0.1:4820`. To look around with made-up projects first, run
`npm start -- --demo`.

Sessions of folders that you have not added yet sit in the visitors area. Open the map with the button at the top to
give a folder a room, or to ignore it.

| | |
|---|---|
| Drag, scroll | Turn and tilt, zoom |
| W, A, S, D, or right button and drag | Move over the floor |
| Click a room or an agent | Fly there and see what is going on |
| Esc | See everything again |
| Map | Add, move, resize, rename, pin, archive or remove rooms |
| Gear | How long agents rest, when rooms are packed away, when there is a meeting, and whether the studio starts with Windows |

To have it always there, open the gear and choose what happens "When you sign in to Windows". The studio then runs without a
window, and `npm stop` ends it. This works only on Windows so far.

`AGENT_STUDIO_PORT` sets another port. Your projects, settings and own rooms are kept in `~/.agent-studio`, outside
this repository.

## Make a room for your project

![The same desk in six worlds](docs/images/desks.jpg)

You do not need this to use the studio. A new project gets the plain room, or one of the six above if you choose it on the
map. But a project can also have a room of its own, and that is what the **room kit** in the folder [`kit`](kit/README.md)
is for. It is a construction set that your AI agent works with:

- **Guides:** how a room works, how large things are, and how to keep the style of the studio.
- **Building blocks** for Blender, a free 3D program: shapes, materials and parts of characters.
- **A tool** that builds the room, checks it for mistakes, takes pictures so that the agent sees what it made, and gives the
  finished room to your project.

How to get a room:

1. Install [Blender](https://www.blender.org) 4.2 or newer. The pictures also need Chrome or Edge.
2. Start the studio, and add your project on the map.
3. Open Claude Code or Codex in your project's folder and write this, with your own idea for the room if you have one:

   > Build a room for this project with the kit in `<folder of agent-studio>/kit`, and give it to the project in the studio.

4. Wait. The reef, the moon garden, the bakery and the owl radio took about 45 minutes each. Then the room is in the
   studio. You can also choose it yourself: open the map, click the room, then *Change*, and pick it under *Theme*.

Every room has the same places, so every movement works in every room. How they look is free: a desk can be a chess
table, a shell or a tree stump. Your own rooms stay on your computer unless you decide to share one.

![The people of six rooms](docs/images/people.jpg)

## It only watches

- **It cannot influence an agent.** The app reads the files that Claude Code and Codex already write. It adds no hooks,
  sends nothing to a session, and never writes to a project.
- **Nothing leaves your computer.** Only your own computer can open the page. Even the page gets no message text and no
  tool output, just what it draws: the project, the session's name, what kind of step it is on, the name of the file,
  and the few words that name a subagent's task.
- **Ignored folders are left alone.** Their session files are not even opened.

## Good to know

- It was built and tested on Windows 11. macOS and Linux should work, but nobody has tried yet.
- The files it reads are internal to Claude Code and Codex, so an update of theirs can break something here.
- This is a personal project. It has nothing to do with Anthropic or OpenAI.

## For contributors

| Command | |
|---|---|
| `npm run dev` | The page with instant updates, on port 4821 |
| `npm test` | Tests of everything that reads sessions, of walking, and of the public rooms |
| `npm run test:page` | Drives the whole page in a real browser, against made-up sessions |
| `npm run typecheck` | Checks the types |

The design and its reasons are in [`docs/DESIGN.md`](docs/DESIGN.md), how things work in the
[wiki](docs/llm-wiki/README.md), and the rules for AI agents in [`AGENTS.md`](AGENTS.md).

## License

[MIT](LICENSE), the models and pictures included.
