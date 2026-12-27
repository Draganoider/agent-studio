# How the page draws the studio

Written 2026-12-27 together with the first version. The code is in [`web/src/`](../../web/src/).

## The parts

| Folder or file | What it does |
|---|---|
| `core/` | Everything that can draw one room. The studio and the kit's preview both use it. |
| `core/assets.ts` | Loads a GLB and bakes it into plain geometry with colour, roughness, metal and glow per vertex |
| `core/materials.ts` | The one shader ("matte") for nearly everything, and the floor patterns |
| `core/builder.ts` | Puts many models into one mesh; keeps moving parts, screens, lamps and effects apart |
| `core/lightfield.ts` | Lamp light, see below |
| `core/room.ts`, `platform.ts`, `sheets.ts` | A platform with its furniture, special place, sheets and the packing animation |
| `core/agent.ts`, `poses.ts`, `stations.ts` | Agents, their movements, and where they stand for each piece of furniture |
| `core/screens.ts`, `effects.ts` | All monitors and boards, and all particles: one draw each |
| `core/stage.ts`, `post.ts`, `daylight.ts` | Renderer, sun, the picture's last steps, the time of day |
| `studio/studio.ts` | Applies each new state: loads, moves and packs rooms, hall, shelf, camera, mouse |
| `studio/director.ts` | Decides where every agent is and what it does |
| `studio/nav.ts`, `actor.ts` | Ways along the carpets, and walking |
| `studio/ui.ts`, `map.ts`, `signs.ts`, `news.ts` | Everything flat: strip, maps, panel, signs, the meeting |

## Decisions that are easy to undo by mistake

- **One material.** A room is one draw call because colours are stored per vertex. A model with its own
  picture costs an extra draw, glass costs one, and a moving part costs one.
- **Lamps are not lights.** three.js point lights cost time for every pixel. Here all lamps are drawn as
  soft spots into a small picture of the hall seen from above, and every material reads it. A lamp more
  costs nothing, but its light ignores walls and falls off only sideways.
- **Shadows are drawn on every second frame.** Agents move slowly enough that nobody sees it.
- **The shadow camera moves in whole texels** (`placeSun`), or the edges of shadows crawl.
- **No reads of the picture while drawing.** Screens, boards and signs are never drawn from the page's text.
- **`textureLod` in loops.** Reading a texture with automatic detail inside a loop makes Windows' shader
  compiler warn (X3595) and compile slowly.
- **The shaders' clock starts again every hour**, and hashes take small numbers. A graphics card has about
  seven digits: after 10 hours of `uTime` every line of code on the screens had the same length. Compare two
  moments with `mod(uTime - then, HOUR)`.
- **Buffers for many equal things grow.** Lamps and screens had a fixed number of places. Nothing complained
  when it was used up; with 36 finished rooms the outer ones simply stayed dark.
- **The picture gets less sharp only while that helps** (`Stage.adapt`). Its first version never went back, so
  one Blender render made the page blurry for the rest of the day, and a 30 Hz monitor always did.
- **Agents share the geometry of their outfit**, and it is freed when the room is gone and the last one took
  it off (`forgetAgents`). Freeing it earlier makes three.js upload it again and never free it.
- **The page stops drawing when it is hidden**, and draws about 60 pictures a second when the camera is
  still, even on a faster monitor.

## Movements

An agent is six solid pieces, so a movement is a function that says where each piece is at a moment
(`poses.ts`). To add one, add a function and its name there. `stations.ts` says where an agent stands and
which way it looks, so hands meet the keyboard, the lever and the drawer in every room. That is why the
furniture's sizes in [`kit/spec.json`](../../kit/spec.json) are fixed.

## Looking at it

`npm run dev` starts the page with instant updates at `http://127.0.0.1:4821` and the server on 4820.
Parameters for the address, for looking at one thing:

| Parameter | Effect |
|---|---|
| `demo` | Made-up projects and sessions, no server needed |
| `still` | With `demo`: nothing changes by itself, so that two pictures can be compared |
| `more=18` | With `demo`: that many extra sessions |
| `try=<room>` | With `demo`: puts that room in the place of the chess room (`tryName`, `tryColor`) |
| `hour=21.5` | A fixed time of day |
| `room=<id>`, `session=<id>`, `map` | Starts there; `lounge`, `meeting` and `visitors` are rooms too |
| `news=480` | Starts the meeting for the last 480 minutes |
| `x y z distance turn tilt` | A fixed camera |

`node scripts/shot.mjs out.png "<address>"` takes a picture with the installed Chrome or Edge on the real
graphics card. It pauses the page first: a page that draws as fast as it can leaves the browser no time,
and one picture took 12 to 28 seconds instead of 3.

`npm run test:page` drives the whole page against made-up sessions (about 50 seconds).
