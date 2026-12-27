# Agent Studio: design

The main design document: what we are building and what has been decided. When a decision changes,
change it here and say why. How things work under the hood goes in the
[llm-wiki](llm-wiki/README.md).

## The idea

One shared 3D place where every project has its own room and the AI agents working on it sit at
their desks like real employees. You open the page, see all your agents at once, and can tell what
each one is doing.

- **Only watch.** Nothing in the app can influence an agent.
- **Everything at once.** You look at the place from above and at an angle. There is no walking
  around inside, because then you would only see one room at a time.
- **One place, not separate boxes.** All rooms are part of the same space, split so that it is
  always clear where one project ends and the next begins.

## How the whole place looks

One big studio hall with a lounge in the middle. Every project stands on its own six-sided
platform, slightly raised, with walkways between them.

![Concept picture: project platforms around a lounge in one big hall](images/platform-hall.jpg)

The picture sets the mood and is not an exact plan.

**Why this one:** platforms do not touch, so each can have its own size and change without
affecting its neighbours. Agents can walk to any room without crossing another project. No walls
stand between the platforms, and the hall's outer wall disappears on the side nearest the camera, so
the view stays clear when it rotates. A house with shared walls looked cosier but would have forced
similar room sizes. A terraced hall needed stairs everywhere and was hard to extend.

**The grid:** platforms sit on a honeycomb grid around the lounge. The first ring has 6 spots, the
second 12, the third 18. When the outer ring fills up, the hall's wall moves out by one ring.

**Rooms never move by themselves,** so you learn where each project lives.

### Room sizes

A room covers one, two or three neighbouring spots, joined into one platform:

| Size | Spots | Desks, as a first guess |
|---|---|---|
| Small | 1 | up to 3 |
| Medium | 2 | up to 7 |
| Large | 3 | up to 12 |

- You choose the size when you add a project and can change it later.
- A room grows into a free spot next to it. If there is none, you can move it to a bigger place.
- Big projects are best placed in the outer rings, where there is more room to grow.
- When more sessions are open than there are desks, the extra agents get folding desks at the
  platform's edge. Nobody is ever left out of the picture.

## The place

| Part | What it is for |
|---|---|
| Project rooms | One per project you added |
| Lounge | Idle agents from every project rest here, still recognisable by their project's outfit |
| Front door | Agents arrive when their session starts and leave when it ends, or after about an hour of doing nothing |
| Visitors area | Plain desks behind the door for sessions whose project has not been added |
| Shelf in the lounge | Tiny models of archived projects |

**Desks:** one per session.

**Subagents** are helpers who sit at small desks next to their session's desk and leave when they
finish. Usually there are about 2 at a time and rarely more than 8, so a desk has room for 8 and
the rest are shown as a number.

## A project's life

1. **It appears.** Its agents sit in the visitors area under a sign with the folder name, so you
   see them working at once.
2. **You decide.** Add the project, ignore it, or do nothing. Rooms are never created
   automatically, because most folders are one-offs.
3. **You add it.** You choose its name, theme, size and spot, and later its special place. It
   starts with a plain theme, so it is usable before its own is designed.
4. **It goes quiet.** After a week without work the lights go off and sheets cover the furniture.
   The room stays where it is.
5. **You archive it.** The room becomes a tiny model on the shelf. The app may suggest this after
   a month but never does it by itself.
6. **Work starts again.** The room unpacks by itself, in its old spot if that is still free.

**Which project a session belongs to:** each project has one main folder, and its subfolders and
git worktrees count as part of it. If two projects match, the deeper folder wins. A session started
in a parent folder that holds many projects stays in the visitors area.

**Settings** (projects, themes, spots) belong to the app and are kept outside the repository,
because they list private and work projects.

## Themes

A theme is a set of models for one project:

| Part | Example: the chess project |
|---|---|
| Floor and edge colour | A chessboard |
| Furniture style | Dark wood |
| One signature prop | Giant chess pieces |
| Agent outfits | Players in waistcoats, with helpers dressed as pawns |

Yellow is never a project's edge colour, because it means that an agent needs you.

Every room has the same five spots, whatever its theme: **desk, cabinet, machine, whiteboard and
sofa**. That way one set of animations works in every room, and a theme only changes how things
look. Bigger rooms have more desks and may repeat the other spots.

### Agents

Each project has its own agents: one model for the workers and one for their helpers.

- **One shared skeleton.** Bodies, clothes and hats can differ as much as we like, but every agent
  uses the same skeleton. An animation is then made once and works for all of them.
- **Claude Code or Codex** shows as one accent that every outfit has, such as a scarf or a collar:
  orange for Claude Code, teal for Codex.
- **Visitors** wear the plain default outfit. A new project uses it too until its own is made.

## What agents do

| What the session is doing | What you see |
|---|---|
| Editing files | Types, code scrolling on the screen |
| Reading or searching | Digs through the filing cabinet |
| Running a command | Pulls the lever on the machine; if it takes long, waits with a coffee |
| Browsing the web | On the phone |
| Thinking | Paces at the whiteboard |
| Starting subagents | Helpers come in, take a folder and sit down |
| Running out of context | Packs papers into a box |
| A step failed | Smoke from the PC |
| Waiting for you | Holds up a yellow "?" sign, inside its own room |
| Idle | Rests on the room's sofa, then goes to the lounge for a nap, then goes home |

**Calm movement:** tools often change within seconds, so an agent walks to another spot only when
the activity lasts. Short ones are shown at the desk.

## Using it

- **At a glance:** a room's glowing edge has its project's colour. It is bright when someone works,
  dim when it is quiet, and yellow when an agent needs you.
- **Top strip:** how many agents are working, need you or are resting. Clicking a number takes you
  there.
- **Project names:** it is always clear which room is which project, from any distance.
- **Small map** in a corner: the whole place with every room.
- **Big map:** opens from the small one. Clicking a room there jumps to it.
- **Side list:** every project. Clicking one flies to its room.
- **Hover:** the session's title, what it is doing and for how long.
- **Click:** the camera moves in and a panel shows the helpers and recent steps, as short labels.
- **Camera:** drag to rotate, scroll to zoom, Esc to see everything again. Rotation and tilt have
  limits, so you cannot get lost or look from under the floor.

## Look

Stylised low-poly 3D: chunky simple shapes, matte colours, warm light, and rounded characters with
big heads. We model everything ourselves; image generation is for concept pictures and
textures. It has to run all day next to real work, so it must be light on the graphics card.

The hall should feel warm: wooden or carpeted walkways and soft lamps rather than a dark, cold
floor.

## How it is built

A local website that is always running on the user's own computer, so they can open it whenever they
want. A small Node process reads the session files and pushes state changes to a page
built with TypeScript, Vite and three.js. Where the data comes from and which fields to trust is in
[`session-data.md`](llm-wiki/session-data.md).

## Later: special places

A spot in a room that changes with the work done there, chosen when the project is added. A voxel
house gets built block by block, a plant grows in the lab, a sculpture is slowly carved out.

- **One model in stages.** Each special place is about five versions of a model, from empty to
  finished. The signature prop is a good first candidate, because it is already the biggest thing
  in the room.
- **What it counts** is chosen per project: commits, finished sessions or hours worked.
- **How it counts** is either in total, so it only ever grows, or per week, so it shows how busy the
  project is now.
- **The data:** commits would come from the project's own git history, which the app does not read
  yet. It would only read, and only the count would reach the page. Rule 1 in
  [`AGENTS.md`](../AGENTS.md) has to say so before this is built.

Rooms keep one place free for this from the start, so adding it later does not mean redoing them.

## Before it goes public

- A demo mode with made-up projects, for screenshots, testing and an online demo.
- Hiding or renaming a project, so the screen can be shared.
- An MIT license, and only art we made or may redistribute.
- One command to start it, and a final name. `agent-studio` was free on npm on 2026-12-27, but
  several GitHub projects already use it.

## Still to find out

- How rooms that have been inactive for a long time are dropped: by the app itself after some time,
  or only when the user confirms it. There has to be a way; step 5 of a project's life describes
  the second one for now.
- How many desks really fit in each room size, and how small rooms get on one screen once there are
  three rings.
- How a session that waits for the user shows up in the session files. The "?" sign depends on it.
- How to tell that a Codex session is still open.
- Whether smooth walking between spots is worth its cost for the first version.
