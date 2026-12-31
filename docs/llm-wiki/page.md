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
| `core/sun.ts`, `zones.ts` | Sunrise and sunset from the date and the city of the time zone, without asking for the location |
| `studio/studio.ts` | Applies each new state: loads, moves and packs rooms, hall, shelf, camera, mouse |
| `studio/recent.ts` | The filter: what of a state was active lately. `Studio.apply` draws only that |
| `studio/director.ts` | Decides where every agent is and what it does |
| `studio/nav.ts`, `actor.ts` | Ways along the carpets and within rooms, and walking |
| `core/obstacles.ts` | The floor that furniture covers |
| `studio/ui.ts`, `map.ts`, `settings.ts`, `signs.ts`, `news.ts` | Everything flat: strip, maps, panel, settings, signs, the meeting |
| [`shared/options.ts`](../../shared/options.ts) | The times on the settings page and the limit for rooms: standard, limits and choices. The server checks with it, the page draws from it |

## Decisions that are easy to undo by mistake

- **One material.** A room is one draw call because colours are stored per vertex. A model with its own
  picture costs an extra draw, glass costs one, and a moving part costs one.
- **Lamps are not lights.** three.js point lights cost time for every pixel. Here all lamps are drawn as
  soft spots into a small picture of the hall seen from above, and every material reads it. A lamp more
  costs nothing, but its light ignores walls and falls off only sideways.
- **The hall's lamps are switched off by day** with `Builder.setLit`, which dims everything that glows in that
  builder. Whatever has to glow by day as well, a screen for example, does not belong in the same one.
- **Sun patches on the hall's floor are painted by its shader**, not cast by the windows: the walls towards the
  viewer fold down, so real light through them would come and go when the hall is turned.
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
- **The opening view depends on the rooms and on the window** (`fitWindow`). Both it and the limit for zooming
  out have to be worked out again when either changes, or outer rooms are cut off in a narrow window.
- **Redraws keep the elements that are there** (`fill` in `words.ts`). Panel and map are described anew about once a
  second, and at first replaced every button. A click whose button went away between press and release did
  nothing (6 of 40 on the big map), and the keyboard lost its place. Things in a list that changes need a `key`.
- **The settings page is built once and only its values change.** `fill` would lose what is chosen in a list.
- **The filter hides rooms from the hall, not from the map.** `Ui` gets the whole state and the filtered one. Free spots
  have to come from the whole one, or somebody builds on the spot of a hidden room.
- **A filter needs the clock.** The server is silent while nothing changes, so the page applies the last state again
  every 30 seconds, with a new `now`. With the old one the agents' clock would jump back.
- **Keys are read by their place** (`code`, not `key`), or W, A, S and D would do nothing on a Russian keyboard.
- **`moved` is not `dragged`** (`camera.ts`). `dragged` only stops the end of a drag from being a click. `moved` stays
  until the camera flies somewhere, and keeps the page from going back to the opening view by itself.
- **Signs of other rooms are hidden when they would cover the open one.** That is on purpose, not a lost sign.
- **The page stops drawing when it is hidden**, and draws about 60 pictures a second when the camera is
  still, even on a faster monitor.

## Movements

An agent is six solid pieces, so a movement is a function that says where each piece is at a moment
(`poses.ts`). To add one, add a function and its name there. `stations.ts` says where an agent stands and
which way it looks, so hands meet the keyboard, the lever and the drawer in every room. That is why the
furniture's sizes in [`kit/spec.json`](../../kit/spec.json) are fixed.

A movement can turn the whole agent with `spin`, for example away from the whiteboard. `face` in its context says
how far that is until it looks at the viewer, so it follows when the hall is turned; `view` is the same for the
head alone, and stops where a neck would. An agent changes places only after the 9 seconds from
[`DESIGN.md`](../DESIGN.md), so watch a new movement with a fresh agent, not with one that still stands elsewhere.

## Looking at it

`npm run dev` starts the page with instant updates at `http://127.0.0.1:4821` and the server on 4820.
Parameters for the address, for looking at one thing:

| Parameter | Effect |
|---|---|
| `demo` | Made-up projects and sessions, no server needed |
| `still` | With `demo`: nothing changes by itself, so that two pictures can be compared |
| `more=18` | With `demo`: that many extra sessions |
| `try=<room>` | With `demo`: puts that room in the place of the chess room (`tryName`, `tryColor`) |
| `hour=21.5` | A fixed time of day, always with sunrise at 7 and sunset at 18, whatever the season is |
| `room=<id>`, `session=<id>`, `map` | Starts there; `lounge`, `meeting` and `visitors` are rooms too |
| `recent=week` | Starts with that filter: `hour`, `3hours`, `today`, `3days`, `week`, `month`, `year` or `all` |
| `news=480` | Starts the meeting for the last 480 minutes |
| `x y z distance turn tilt` | A fixed camera |

`node scripts/shot.mjs out.png "<address>"` takes a picture with the installed Chrome or Edge on the real
graphics card. It pauses the page first: a page that draws as fast as it can leaves the browser no time,
and one picture took 12 to 28 seconds instead of 3.

`node scripts/film.mjs out.webp "<address>" --from="x=17&z=-2&distance=36&tilt=0.68"` records a moving picture, such as the
one at the top of the README (needs ffmpeg). It draws and saves one picture after the other, so it runs smoothly on any
computer. Keep the camera still: with a moving one the file was three times as big and looked blocky.

`npm run test:page` drives the whole page against made-up sessions (about a minute).
