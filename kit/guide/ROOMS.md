# Making a room

![The chess room](images/room.jpg)

## 1. From a project to a theme

Read the project's README and look at its pictures. Then answer these before you model anything:

1. **What is it about, in one picture?** This becomes the **prop**, the biggest thing in the room. It has
   to be recognisable from the other end of the hall, so choose one object, not a collection.
2. **Who works there?** This becomes the **worker**. Think of a character, not of a person at a computer:
   a king, a ghost hunter, a robot. Its outline alone should be different from every other worker, so give
   it one big thing on its head or back.
3. **Who helps?** The **helper** belongs to the worker and is smaller, simpler and lighter in colour: a
   pawn for a king, a drone for an inventor.
4. **What grows when work is done?** This becomes the **special place**, in five stages from nearly empty
   to rich. Choose something that gets fuller, taller or more alive.
5. **What would a desk, a chair, a cabinet, a machine, a board and a sofa be in that world?** Do not put
   the same office into every room. The machine is where commands are run: a giant chess clock, a cauldron.

Pick **five to seven colours**: a dark, a middle and a light one of the main material, one strong colour,
one metal, one light neutral. Check that the floor is clearly lighter or darker than the furniture.

Look at the rooms that exist and be different from them in the main colour, the floor and the outline of the prop:
`node kit/kit.ts list` names them, and `node kit/kit.ts shot <other room> room --out=<folder>` takes a picture of one.
Give `--out` for every room that is not yours, or the pictures land in that room's own folder. The names of private
rooms tell what somebody works on, so they do not belong into a public room: `list --public` leaves them out.

Use original designs only. Nothing may be copied from an existing game, film or brand.

## 2. Make the folder

`node kit/kit.ts new <id> --name="..."` copies the plain room, which works from the first minute:

```
<id>/
  room.json           the settings
  models/*.glb        the models, written by the script
  source/models.py    the Blender script: change this
  shots/              the pictures from "shot"
```

Replace one model after another, and build only what you changed: `node kit/kit.ts build <id> desk chair`.

The plain room also has models that a room does not need: `worker_2` to `worker_4`, `planter` and `boxes`. Make them
your own, or take them out in all three places: the function in `source/models.py`, the file in `models/`, and the
name under `workers` or `decor` in `room.json`. The check lists every model that is still the plain room's.

## 3. The models

Every room has the same 15 models. Their exact sizes, parts and limits are in [`spec.json`](../spec.json).
The check warns above 150,000 triangles in one spot and 10 MB for the whole room.
How to build them is in [MODELS.md](MODELS.md).

| Model | What it is for |
|---|---|
| `desk`, `chair` | A session's place. The studio draws the screen on the part `screen`. |
| `helper_desk` | A helper's tiny desk and stool in one. It grows out of the floor when a helper comes. |
| `cabinet` | Where agents look things up. Has a `drawer` that slides out. |
| `machine` | Where agents run commands. Has a `lever` that they pull. |
| `whiteboard` | Where agents think. The studio draws on the part `board`. |
| `sofa` | Where agents rest: two sit or one lies. |
| `prop` | The biggest and most important thing. |
| `special_1` to `special_5` | The special place, one model per stage. |
| `worker`, `helper` | The agents. |

Everything else is **decor**: as many extra models as you like, named in `room.json`.

## 4. The settings: `room.json`

```json
{
  "name": "Royal chess hall",
  "about": "Kings in capes write the code, pawns help them. For anything about chess.",
  "floor": { "pattern": "checker", "colors": ["#e8d3ac", "#94613f", "#5b3826"], "scale": 0.95, "gloss": 0.5, "border": "#4a2c20" },
  "side": "#4a2c20",
  "screen": "#ffd36e",
  "light": "#ffc27a",
  "effect": { "kind": "stars", "color": "#ffd873" },
  "stages": [1, 10, 50, 200, 1000],
  "decor": {
    "compact": [{ "model": "topiary", "at": [2.25, -4.35], "rot": 0, "scale": 0.9 }],
    "any": []
  },
  "scatter": [{ "model": "pebble", "count": 8, "scale": [0.6, 1.2], "edge": 0.4 }]
}
```

`name` is the name of the theme, for the list where the user chooses one. The label in the hall shows the project's name.

| Field | Meaning |
|---|---|
| `floor.pattern` | `planks`, `checker`, `tiles`, `stone`, `grass`, `carpet`, `metal`, `blocks`, `concrete`, `sand`, `grid`, `dirt` |
| `floor.colors` | Main colour, second colour, lines |
| `floor.scale`, `gloss`, `border` | Size of the pattern, 0 to 1 how much it shines, the band along the edge. The grains of `sand`, in the third colour, are 7 cm wide at every scale, so keep that colour close to the first. Keep the band and `side` darker than the floor: a light one next to the glowing edge looks like one broad strip. |
| `side` | The side of the platform. The glowing outline always has the project's own colour. |
| `screen` | Colour of the code on the screens |
| `light` | Colour of the room's lamps at night |
| `effect` | Small particles around agents at work: `sparks`, `glow`, `smoke`, `bubbles`, `embers`, `stars`, `magic`, `hearts`, `code`, `dust`, `confetti`, `leaves`, `drops` |
| `stages` | Commits at which the special place reaches stages 1 to 5. Projects have from 6 to a few thousand commits, so the steps grow. |
| `decor` | Extra models for each floor plan, `any` for all of them. `y` lifts a model that hangs or stands on something. |
| `workers` | More looks for the workers beside `worker`, for example `["worker_2", "worker_3"]`. Every session keeps the one it gets. Optional: one strong character is enough. |
| `scatter` | Small things spread by chance over free floor: pebbles, grass, coins. Keep them under 0.1 high. `count` is for one cell, `scale` from the smallest to the biggest, and `edge` how many metres they keep from the edge of the platform. They may lie where agents walk or stand. |

`project`, `project_dark` and `project_light` may be used in place of a colour: they become the colour that
the user gave the project.

## 5. The floor plans

A platform is a six-sided cell, 11.4 m from side to side. Coordinates are `[x, z]` in metres from the middle:
x goes right, z comes towards the viewer. `rot` is where the front points: 0 to the viewer, 90 to the right.

| Room | Cells | Plans |
|---|---|---|
| Small | 1 | `compact`: everything, 3 desks |
| Medium | 2 | `show` (prop, special place, 2 desks) and `work` (5 desks, cabinet, machine) |
| Large | 3 | `show`, `work` and `work2` (5 desks, cabinet, sofa) |

A room has to look good in all three sizes, because the user can change the size at any time. The
furniture stands in the same places in every room (see [`floor-plans.json`](../floor-plans.json)), so that
agents find their way. **Your decor goes into the gaps.** Good places in every plan, and the width that nearly always
fits:

| Plan | Free places `[x, z]` |
|---|---|
| `compact` | `[-2.4, -4.5]` behind (0.8 m), `[2.2, -4.5]` behind (0.8 m, less beside a wide prop), `[-4.7, 2.8]` left (1.4 m), `[4.7, 0.3]` right (1.4 m), `[1.3, 5.0]` in front, low (1.0 m) |
| `show` | `[4.0, -2.3]` (2.9 m), `[-3.0, -3.9]` (1.2 m), `[-3.3, 2.4]` and `[2.1, 3.0]` low (1.0 m) |
| `work` | `[-1.6, -4.1]` (2.1 m), `[1.7, -4.3]` (1.6 m), `[-4.7, 2.8]` (1.4 m), `[3.6, 0.5]` low, or it hides the agent at the machine (1.4 m), `[0.8, 5.2]` low (1.2 m) |
| `work2` | `[2.1, -3.6]` (2.3 m), `[-1.7, -4.2]` (1.8 m), `[4.5, -2.7]` (1.7 m), `[-4.6, 2.7]` (1.7 m), `[4.8, 2.0]` (1.3 m) |

Agents find their way around everything that stands, so decor in one of these places never blocks them. Do not put the same
things into every plan: side by side in a large room they look like copies.

`node kit/kit.ts free <id>` lists the gaps that your own furniture leaves, with how wide each one is, also those in the
middle of the room. Keep the middle for flat things: agents cross it all the time, and decor there makes them go around. It keeps the seats
and little desks of the helpers free (`helpers` in `floor-plans.json`), because a helper may come to any of them: only
flat things may lie there.

Flat things such as a rug, a painted circle or a puddle may lie under furniture and agents: give them `"y": 0.004`.
They may be up to 7 m long and 5 cm high. They cover the dark line that runs along the edge, 0.6 m in from it, so keep them
inside it. One big shape looks like a rug, a few small ones look like ground. `scatter` keeps off them, and off everything that stands. A room's cells can be joined in
any direction, so the strip between two cells stays free of decor; `scatter` (tufts, crumbs, bones) does reach it.
Put something with a `light` near the strip in `show` and `work`, or it is a dark gap at night.

The viewer looks down from the front at about 40 degrees. Tall things belong at the back (small z), and
the front of the room (z above 3) stays low, or it hides the agents.

## 6. Check, look, improve

1. `node kit/kit.ts check <id>` until there are no errors. It tells you what to do about each one.
2. `node kit/kit.ts shot <id>` and **look at every picture**. The check cannot see. The room is shown with stage 3 of its
   special place; add `stage=5` to see the last. Views of your own:
   `node kit/kit.ts shot <id> "show=desk&distance=5"`, `"size=3&hour=21"`, `"x=-3&z=1&distance=9"`.
   `x` and `z` say where to look, `turn` from which side (0 the front, 1.57 the right, 3.14 the back), and `tilt` from
   how high (0 level with the floor, 1.57 straight above). A model alone fits into the picture by itself: leave
   `distance` out for a tall one, which 5 would cut off, and for several in a row. `"show=prop&turn=3.14&tilt=0.2"` shows a prop from behind.
3. Write down what is worst, fix it, and look again. **Do this at least twice.** Ask yourself:
   - From the hall (`hall-day.png`): do I see at once what this room is about? Does it differ from its neighbours?
     They are the repository's own rooms here. Next to the user's rooms you see it in the studio, after step 7.
   - In the room (`room-day.png`): what draws the eye first? It should be the prop, then the agents.
   - Does anything hide an agent, a screen or the content of the special place?
   - Close up: do shapes cut into each other? Do hands reach the keyboard? Is anything floating?
   - Agents (`agents.png`): is the scarf visible from the front **and from behind**? Is the face clear?
   - At night (`room-night.png`): is there warm light in the room? Is anything a white spot?
   - Stages (`stages.png`): is every stage clearly more than the one before?
   - Sizes 2 and 3 (`shot <id> sizes`): are there large empty floors? Add decor to those plans.
   - `quiet.png`, a room without work for a week: does anything stick through the sheets over the furniture?

Plain `shot` takes the pictures that show the whole room. While you model, `shot <id> models` is better: it shows every
model alone. `shot <id> all` takes everything, and a name such as `size-2` or `models-prop` takes just that one. Your own
views can follow in the same command. `all` takes two minutes or more on a busy computer, so give it time. When a picture
fails, the command says so at the end: take that one again. If the studio's own page is out of date, `shot` builds it first.

More for your own views: `play=type,ask` and `face=3.14` with `show=agents`, `quiet=1`, `stage=1` to `5`, and `clean=1`, which
leaves out the text in the corner, for a picture to show around. The whole large room fits with `size=3&distance=54&z=7`.

## 7. Put it into the studio

`node kit/kit.ts use <id> "<the project's folder>"` gives the room to the project in that folder. **Do this as soon as the
room is finished**, or nobody sees it. A project that the studio does not know yet is added, with the name of its folder, a
free colour and the nearest free spot; `--name="..."` and `--color=#5f9dea` choose the first two. The page that is open
shows the room at once. If the studio is not running, the room is there with the next start.

The user can also choose the theme by hand: big map, click the room, *Change*. The studio notices new versions of the
models by itself.

If you make the room from inside another project, change nothing in that project: the room lives in the
studio's own folder.
