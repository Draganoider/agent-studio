# Making models

Models are made by a Python script that Blender runs. Every model is a function with `@model` in front;
its name is the name of the file. This is a whole script:

```python
import sys
sys.path.insert(0, "<repository>/kit/blender")      # "new" writes this line
from studio_kit import *

reset()
WOOD = mat("#8d5b3a")
GOLD = mat("#f0b43c", rough=0.32, metal=0.55)

@model
def stool():
    cyl(0.3, 0.1, (0, 0, 0.4), WOOD)                 # radius, height, where it stands, material
    for i in range(3):
        with place(rot=(0, 0, i * 120)):             # three legs, turned around the middle
            box((0.08, 0.08, 0.4), (0.2, 0, 0), WOOD, base=True)
    ball(0.05, (0, 0, 0.52), GOLD)

build("<room>/models")
```

**Coordinates in the script are Blender's: x right, y away from the viewer, z up. The front faces −y.**
The numbers in `spec.json` and `room.json` are the studio's: x right, y up, z towards the viewer. So
`(x, y, z)` in `spec.json` is `(x, -z, y)` in your script. A model stands on z = 0 around (0, 0).

## The style

Think of a chunky wooden toy with soft edges and matte paint, seen from above through a window.

**Few big shapes.** From the hall a desk is 40 pixels wide. Nothing thinner than 3 cm, and the small parts
(knobs, buttons) about twice as big as they really are.

![Thin parts disappear](images/thin.jpg)

**Soft edges.** `box`, `cyl` and `prism` round their edges by themselves (`bevel`). Use about 0.02 for small
things, 0.05 to 0.09 for big ones. Edges catch the light: that is what makes a simple shape look finished.

![Soft edges catch the light](images/edges.jpg)

**A small palette.** Define all materials at the top of the script, with a dark, middle and light version of
the main one. No pure black, white, red, green or blue: take `#282436` for black and `#f5ecd9` for white.
Let one or two things glow, not ten, and look at them at night: 0.4 to 1.2 on a
strong colour is plenty, 2 to 4 is only for a tiny bulb. More turns every colour white. Amber and yellow get pale
first: 0.45 to 0.6 is enough on `#ffac1e`.

Daylight makes colours lighter than their number, floors most of all. Choose them a step darker than you want.

![A few related colours](images/colour.jpg)

**Made to be seen from above.** The camera looks down at about 40 degrees. A roof hides everything below it. Put
the content on open steps, tilt it to the viewer, and give the top of each thing something to look at.

![The camera looks from above](images/roof.jpg)

**Unique through shape, not through detail.** Ask what this thing would be in the room's world: a screen can
be a crystal ball in a stand, a chair a throne, a cabinet a tomb with drawers.

## The shapes

Sizes are in metres, angles in degrees. `at` is the middle; with `base=True` it is the middle of the bottom. **`cyl` and
`rock` are the other way round:** they stand on `at`, so a cylinder that lies on its side needs `base=False`. Every function
with its defaults, and what shapes cost, is in [FUNCTIONS.md](FUNCTIONS.md).

| Function | Makes |
|---|---|
| `box(size, at, m, rot, bevel, taper, base)` | A box. `taper=0.8` makes the top narrower. |
| `cyl(r, h, at, m, rot, r2, bevel)` | A cylinder standing on `at`, or a cone with `r2`. |
| `ball(r, at, m, scale, rot, detail, squash)` | A ball or an egg. `flat=True` shows facets. For a clean half ball, such as an eyelid or a dome, take `lathe`: one made with `squash` has a ragged edge. |
| `blob(size, at, m, power, taper, base, bulge)` | A soft block: `power` 2 is an egg, 3 to 4 a pillow, 8 nearly a box. For heads, bodies, cushions. A flat seat looks better as a `box` with `bevel=0.08, seg=3`. |
| `lathe([(r, z), ...], at, m)` | A profile turned around the upright axis: vases, bells, jars, pillars. `bend=fn(x, y, z)` moves its points afterwards, for a leaning tip or a dent. It closes the top and bottom with a disc; `cap=False` leaves them open, for a ring or a cup. For a bowl whose inside shows, let the profile go up outside and back down inside: a single line can only be seen from outside. |
| `prism([(x, z), ...], depth, at, m)` | A flat outline seen from the front, with depth: signs, gables, stars. |
| `slab([(x, y), ...], h, at, m)` | The same lying on the floor. The outline of both must not cross itself: a crescent made of two `arc`s does when their ends pass each other. |
| `tube([points], r, m, smooth_path, r2)` | A bar along points: pipes, cables, horns, branches. |
| `ring(R, r, at, m, rot, flat)` | A torus: tyres, handles, collars. |
| `sheet(fn, nu, nv, m)` | A thin surface from `fn(u, v)`: cloth, leaves, flags. Keep some `thick`: with 0 it can only be seen from one side. It gets thicker to one side only: a curved sheet towards the inside of its curve, a flat one with `u` to the right and `v` up towards the back. For a flat one that stands, swap `u` and `v` to get the other side; one that lies always gets thicker downwards. |
| `loft(fn, nu, nv, m)` | A closed body from `fn(u, v)`: `u` goes along it, `v` around it. Animals, bottles, boats. Its ends have to be flat: for a jagged one, such as a broken trunk, lead the last rows inside to a flat floor. |
| `rock(size, at, m, seed, rough)` | A faceted stone or a bush. |
| `quad(w, h, at, m)` | A flat plate: only for `screen` and `board`. |
| `text("AB", size, at, m)` | Raised letters. Signs are nicer with a picture. |
| `arc(R, a0, a1, n)` | Points on a circle, for prism, slab and tube. |
| `curve(points, steps, closed)` | A smooth line through your points, for the same three. |

`with place(at, rot, scale):` moves, turns and scales everything inside it, and can be nested. `rot` turns around x first,
then y, then z, here and in every shape. To turn something around its own axis first and lean it afterwards, nest two:
`with place(rot=(30, 0, 0)), place(rot=(0, 0, 45)):`. Inside `with node(name, at):`
you still use the coordinates of the whole model; `at` is only the point that the part turns around.
Write small functions for things you use twice (`cup(...)`, `bone(...)`) and build them with a random
size and angle: ten different books look alive, ten equal ones look like a mistake. Use
`rnd = random.Random(3)` so that every build is the same. `math`, `random`, `noise`, `Vector` and `pi` come with the import.

`mat(color, rough=0.75, metal=0, glow=0, alpha=1)`: metal 0.3 to 0.6 is enough. `alpha` below 1 is glass. It
costs an extra draw per room, so use it for one thing that needs it. Light glass turns grey by day, and things
behind glass look dull: give them a little glow (0.2 to 0.4).

## Parts with a meaning

| | |
|---|---|
| `with node("screen", at): quad(w, h, at, SCREEN)` | The studio draws code on it. Give the material the name: `SCREEN = mat("#0c1622", name="screen")`. |
| `with node("board", at): quad(...)` | The same for the whiteboard, `name="board"`. |
| `with node("lever", pivot):` | The machine's lever. Agents pull it at (0.55, −0.35, 1.35), and it turns around the pivot. |
| `with node("drawer", at):` | The cabinet's drawer: slides 0.35 to the front. |
| `with node("spin_x", pivot):` | Turns around the upright axis by itself, once in 7 s, against the clock seen from above: a train on it drives that way. Also `roll_` (like a wheel seen from the front, against the clock, 4.5 s), `bob_` (floats 6 cm up and down), `sway_` (like a plant, 3 degrees), `pulse_` (grows and shrinks by 3%). Two or three per room. `spin_slow_` and `roll_slow_` take five times as long, for big and heavy things. Nothing turns with the clock, so the hand of a clock would run backwards: let its pendulum `sway_` instead. A `roll_` part turns around the front axis of the whole model, so a fan that is tilted would wobble. Nothing turns around the side-to-side axis, so the propeller of a boat that points sideways has to stand still. Agents have no such parts. |
| `light(at, color, power, radius)` | A lamp: lights the floor and everything near it when it is dark. Free. Power 0.5 to 1.5, radius 2 to 5. Put one at everything that glows, but 1.5 m away from pale or small things: they lose their colour in it. |
| `effect(kind, at, color, rate)` | Particles that come out here. One or two per room. `confetti` has its own colours. |
| `mat(..., name="project")` | Takes the project's colour, also `project_dark`, `project_light`. |

## Furniture: what has to fit

Exact numbers are in `spec.json`. Of a desk and the machine the viewer sees the +x side, of the chair, the sofa and the
agents the −x side: put the nice things there. (The chair faces −y like an agent, and the studio turns both to the desk.) In script coordinates:

- **desk**: top at z = 0.74. The agent sits at the front (y = −0.8), its hands type at (±0.17, −0.24, 0.80),
  so the keyboard belongs there. The screen stands at the back (y about 0.2), its middle at z about 1.24. Nothing
  tall in front of the screen. **Turn the monitor to the viewer**, who looks from the agent's right: build frame and
  screen inside `with to_viewer(0, 0.2):`. The same goes for the screen of `helper_desk`.
- **chair**: seat at z = 0.46, back at y about +0.3 and not higher than z = 0.95, or it hides the agent's face. Its
  feet stay inside 0.95.
- **helper_desk**: top at z = 0.44 around y = 0.2, stool at y = −0.35, 0.27 high. The hands type at y = 0.13, z = 0.45.
- **cabinet**: at least one node `drawer`, its handle near (0, −0.4, 1.0).
- **machine**: lever pivot near (0.55, −0.35, 0.85), its handle 0.5 above. The agent stands in front of it.
- **whiteboard**: the board's middle near z = 1.4, with a frame.
- **sofa**: seat at z = 0.42, free from x = −0.95 to 0.95 and y = −0.45 to 0.25. The back is at y = +0.4. An agent also
  sleeps on it, with its head at x = −0.35 and its feet at x = 0.75 to 0.95.
- **special_1 to 5**: write one function `place_(stage)`, add things with `if stage >= 3:`, and make the five models in a
  loop, as `rooms/chess` does. The base stays
  the same, the outline changes with every stage, and stage 5 has something that moves or shines. Stay below about
  1.8 m: the agent at the machine stands right behind it. Only a narrow tip of stage 5, less than 1 m wide, may go
  higher. The check does not warn about this, because its limit is 3.6 m.

![Five stages](images/stages.jpg)

## Agents

![Workers and helpers](images/agents.jpg)

At a desk the viewer sees an agent from its **right side** (−x in the script), and it turns its head that way. Keep
that side of the face free of hoods, hair and beards, and let the scarf's end hang there.

An agent is six pieces that the studio moves: `head`, `body`, `hand_l`, `hand_r`, `foot_l`, `foot_r`. There are no
arms or legs, so every worker can use every animation. Build each piece around (0, 0, 0): the neck for the
head, the hip for the body, the middle of the hand, the sole of the foot.

```python
@model
def worker():
    with piece("head"):
        blob((0.74, 0.7, 0.64), (0, 0, 0), SKIN, power=2.9, base=True)
        dot_eyes(y=-0.342, z=0.3)          # makes the part "eyes", which blinks
        smile(y=-0.345, z=0.175)
    with piece("body"):
        blob((0.6, 0.5, 0.62), (0, 0, 0), CLOTH, power=3.2, base=True, taper=0.72)
        scarf(R=0.24, z=0.62, r=0.08, tail_y=-0.27)
    hands(SKIN)
    feet(SHOE)

@model
def helper():
    with piece("head", True):              # True: built at the same size, then made smaller
        ...
    hands(SKIN, helper=True)
    feet(SHOE, helper=True)
```

![A big head carries the character](images/agent.jpg)

- **The head is as big as the body.** 0.74 wide and 0.64 high without hat. It carries the character: a hood, a
  helmet, horns, a crown, a screen for a face. It is seen from above, so the top of the head matters most. Hair and
  brims that stick out to the front hide the face when the agent looks down at its desk. The "?" sign is held in front
  of the head: a hat that reaches more than 0.25 from the middle there sticks through it. With several kinds of workers
  look at all of them: `node kit/kit.ts shot <id> "show=agents&play=ask,ask,ask,ask"`.
- **The body** is about 0.6 wide at the hip, 0.62 high, narrower at the shoulders. It must end above z = 0
  (its own zero), or the feet disappear in it.
- **Eyes** are two dark ovals just outside the face: move them with `y` until they touch it. Other eyes: build
  your own inside `with eyes_node(z=0.3):`.
- **A belt** made with `ring` sinks into a `blob` body. A flat `blob` a little wider than the body works better.
- **The scarf** is worn by every agent, because it shows the tool: orange for Claude Code, teal for Codex. It
  has to be seen from all sides. If there is a cape, hair or a hood, make the scarf thicker or put it on top.
- **Hands** are balls of 0.115, or your own shape: `hands(METAL, kind=lambda side: box(...))`. The same for feet.
- **Lying down and sitting:** wide skirts and long capes cut into the sofa and the chair. Keep the back of the
  body within y = 0.35.
- **Helpers** are a different being, not a smaller worker, with half the detail.

Look at them with `node kit/kit.ts shot <id> agents`: the pictures show them standing, walking, typing, asking,
cheering, resting, and from behind.

## Mistakes that happen to everybody

| You see | It is |
|---|---|
| The model faces backwards | The front is −y in Blender. |
| Flickering surfaces | Two faces in the same place. Move one by at least 0.01. |
| Hands float beside the keyboard | The keyboard is not at y = −0.24, or the desk is not 0.74 high. |
| A thing looks flat and grey | No light edge: add a `bevel`, or a lighter top. |
| A prop nobody recognises | Too many small parts. Make its most typical shape 30% bigger and drop the rest. |
| A white spot at night | Glow above 4, or a large white surface next to a lamp. |
| A bright strip beside a screen | A metal part mirrors the screen. Give it `metal=0`. |
| Pleats or petals turn into corners | Small round things get fewer sides by themselves ([how many](FUNCTIONS.md#what-shapes-cost)). Build them bigger, or from separate pieces. |
| Half of a buried thing is an error | Nothing may go below height 0. Give it its own small mound to stick in. |
| Dark, dull room at night | No `light(...)`. Give the prop, the special place and one decor model one each. |
| The check counts too many triangles | Many small copies of a round thing. Give it fewer `sides`, `seg=1` or `bevel=0` ([costs](FUNCTIONS.md#what-shapes-cost)). The number is for one spot (one cell) with its furniture and decor. |

## Modelling by hand

Open [`../blender/base.blend`](../blender/base.blend), or your own room with `node kit/kit.ts blend <id>`. There is one
collection per model; the wire box shows how big it may be. Keep the names of the parts, keep their origins, and
build with `node kit/kit.ts build <id> --blend=<file>`. Collections and objects that start with `_` are left out.
