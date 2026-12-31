<div align="center">

# Agent Studio

**Your coding agents, at work in a place you can look at.**

A 3D hall on your own computer where every project has its own room, and your
Claude Code and Codex sessions sit in it as small characters, doing what they are really doing.

[![Agents at work in the hall](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/studio.webp)](#start-it)

<a href="https://github.com/Draganoider/agent-studio/releases/latest/download/agent-studio.zip"><img src="https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/download.png" width="320" alt="Download Agent Studio"></a>

Free and open source · unpack, double-click, look around

[Start it](#start-it) · [Rooms](#six-rooms-to-begin-with) · [Make your own](#make-a-room-for-your-project) · [Privacy](#it-only-watches)

</div>

## What you see

Every open session is a person, and what it does is what the session does. No session of yours is needed to have a
look: the demo has made-up ones.

| ![An agent types at its desk](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-type.jpg) | ![An agent digs through the cabinet](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-read.jpg) | ![An agent pulls the lever of the machine](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-run.jpg) |
|:---:|:---:|:---:|
| **Writes code** at its desk | **Looks things up** in the cabinet | **Runs a command** at the machine |
| ![An agent draws on the whiteboard](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-think.jpg) | ![An agent holds up a question mark](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-ask.jpg) | ![Small helpers at their own desks](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/do-help.jpg) |
| **Thinks** at the whiteboard | **Waits for you** with a "?" | **Subagents** come in as small helpers |

An orange scarf is Claude Code, a teal one is Codex. An agent with nothing to do rests on the sofa, then goes to the
lounge, and goes home after a while.

| ![The whole hall by day, with made-up projects](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/hall-day.jpg) | ![The same hall at night](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/hall-night.jpg) |
|:---:|:---:|
| **By day** | **By night**: the sun sets when it does where you live |
| ![Agents resting on sofas and beanbags](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/lounge.jpg) | ![The map with every room and who works in it](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/map.jpg) |
| **The lounge** in the middle | **The map**, to find, add and move rooms |

- **A room for every project.** It keeps its place, so you learn where everything is. It can be small, medium or large.
- **Rooms live.** Each has a special place that grows with the project's commits. Quiet rooms get sheets over the
  furniture, and old ones are packed onto a shelf in the lounge until you go on with them.
- **A meeting** tells you what happened while you were away.

![A birthday cake that grows in five stages](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/stages.jpg)

*The special place of the bakery, from the first commit to a thousand.*

## Six rooms to begin with

AI agents built them all with the [room kit](#make-a-room-for-your-project). Five of them got nothing but its guides and an idea.

| ![Royal chess hall](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-chess.jpg) | ![Model railway](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-trains.jpg) | ![Pixel Reef](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-reef.jpg) |
|:---:|:---:|:---:|
| [Royal chess hall](rooms/chess) | [Model railway](rooms/trains) | [Pixel Reef](rooms/reef) |
| ![Moon Garden](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-moon.jpg) | ![Bakery Bot](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-bakery.jpg) | ![Owl Radio](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/room-owl.jpg) |
| [Moon Garden](rooms/moon) | [Bakery Bot](rooms/bakery) | [Owl Radio](rooms/owl) |

## Start it

1. Get [Node.js](https://nodejs.org) 24 or newer, if you do not have it.
2. [Download the zip](https://github.com/Draganoider/agent-studio/releases/latest/download/agent-studio.zip) and unpack it.
3. Double-click **Start Agent Studio** in the unpacked folder. On macOS and Linux, run `npm start` there.

The studio opens in your browser and runs until you close the black window that came with it. Nothing else gets installed.
Windows may ask first whether you want to run the file, because it came from the internet.

Click **See the demo** on the first screen to look around with made-up projects. The hall has more than a million triangles,
so a computer without a graphics card of its own may be too slow for it. That was not tried yet.

<details>
<summary><b>With git instead</b></summary>

```
git clone https://github.com/Draganoider/agent-studio.git
cd agent-studio
npm start
```

The first start gets the build tools and builds the page, which takes up to a minute. `npm start -- --demo` opens the demo.

</details>

<details>
<summary><b>Get a newer version</b></summary>

Close the studio, or run `npm stop` in its folder if it runs without a window. Then download the new zip and put it in the
place of the old folder. Your projects, settings and own rooms are kept in `~/.agent-studio`, so nothing gets lost.

</details>

### Find your way

Sessions of folders that you have not added yet sit in the visitors area. Open the map with the button at the top to
give a folder a room, or to ignore it.

| Do this | To |
|---|---|
| Drag, scroll | Turn and tilt, zoom |
| W, A, S, D, or right button and drag | Move over the floor |
| Click a room or an agent | Fly there and see what is going on |
| Esc | See everything again |
| Map | Add, move, resize, rename, pin, archive or remove rooms |
| The list next to Map | Show only what was active lately, from the last hour to the last year |
| Gear | How long agents rest, when rooms are packed away, how many there may be at the same time, when there is a meeting, and whether the studio starts with Windows |

To have it always there, open the gear and choose what happens "When you sign in to Windows". The studio then runs without a
window, and `npm stop` ends it. This works only on Windows so far.

`AGENT_STUDIO_PORT` sets another port. Your projects, settings and own rooms are kept in `~/.agent-studio`, outside
this repository.

## Make a room for your project

![You ask, your agent builds the room in Blender with the kit, and your project moves in](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/kit.jpg)

You do not need this to use the studio. A new project gets the plain room, or one of the six above if you choose it on the
map. But a project can also have a room of its own, and that is what the **room kit** in the folder [`kit`](kit/README.md)
is for. It is a construction set that your AI agent works with:

- **Guides:** how a room works, how large things are, and how to keep the style of the studio.
- **Building blocks** for Blender, a free 3D program: shapes, materials and parts of characters.
- **A tool** that builds the room, checks it for mistakes, takes pictures so that the agent sees what it made, and gives the
  finished room to your project.

How to get a room:

1. Install [Blender](https://www.blender.org) 4.2 or newer. The pictures also need Chrome or Edge.
2. Open Claude Code or Codex in your project's folder and write this, with your own idea for the room if you have one:

   > Build a room for this project with the kit in `<folder of agent-studio>/kit`, and put it into the studio.

3. Wait. The reef, the moon garden, the bakery and the owl radio took about 45 minutes each. Then the room appears in the
   studio by itself, also when you had not added the project before. Its name, colour, size and spot can be changed on the
   map: click the room, then *Change*.

Every room has the same places, so every movement works in every room. How they look is free: a desk can be a chess
table, a shell or a tree stump. Your own rooms stay on your computer unless you decide to share one.

![The same desk in six worlds](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/desks.jpg)

![The people of six rooms](https://github.com/Draganoider/agent-studio/releases/download/readme-pictures/people.jpg)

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
