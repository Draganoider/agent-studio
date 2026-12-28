# Every function of the kit

Written by `node kit/kit.ts functions` from [`studio_kit.py`](../blender/studio_kit.py). Do not edit it by hand.
`=0` in place of a point means (0, 0, 0). How to use them is in [MODELS.md](MODELS.md).

## Shapes

All sizes in metres, angles in degrees. `m` is the material.

- **`box(size, at=0, m=None, rot=0, bevel=0.03, seg=2, taper=1.0, base=False, taper_y=None)`**<br>
  A box with rounded edges. `at` is its centre, or the middle of its bottom when base=True. taper - scale of the top face (0.8 = narrower at the top); taper_y sets the depth separately. **`at` is its middle**, or the middle of its bottom with `base=True`.
- **`cyl(r, h, at=0, m=None, rot=0, r2=None, bevel=0.02, sides=24, seg=2, base=True, smooth=40)`**<br>
  A cylinder or cone standing on `at` (or centred on it when base=False). r2 = top radius. **`at` is the middle of its bottom**, or its middle with `base=False`.
- **`ball(r, at=0, m=None, scale=(1, 1, 1), rot=0, detail=3, flat=False, squash=None)`**<br>
  A sphere. scale makes it an egg, detail 1..4 sets the roundness, flat=True shows the facets. Small ones get less detail by themselves: at most 2 below a radius of 9 cm, 1 below 1.8 cm. squash=(bottom, top) flattens it: 0.5 cuts the lower half to half its height.
- **`blob(size, at=0, m=None, rot=0, power=3.0, detail=20, taper=1.0, taper_y=None, base=False, bulge=0.0)`**<br>
  A soft rounded block ("super-ellipsoid"): power 2 is an egg, 3 to 4 a pillow, 8 nearly a box. Good for heads and bodies. taper scales the top, bulge widens the lower half. **`at` is its middle**, or the middle of its bottom with `base=True`.
- **`lathe(profile, at=0, m=None, rot=0, sides=28, smooth=35, scale=(1, 1, 1), cap=True, bend=None)`**<br>
  Turn a profile [(radius, height), ...] around the vertical axis: vases, pawns, lamps. bend(x, y, z) -> (x, y, z) moves every point afterwards: a leaning tip, a dent.
- **`prism(points, depth, at=0, m=None, rot=0, bevel=0.02, seg=2, smooth=35)`**<br>
  Extrude a 2D outline. The outline is drawn in x (right) and z (up) as seen from the front, and the depth goes along y, centred on `at`.
- **`slab(points, h, at=0, m=None, rot=0, bevel=0.02, seg=2)`**<br>
  Like prism, but the outline lies on the floor (x, y) and the shape grows up by h.
- **`tube(points, r, m=None, at=0, rot=0, sides=10, r2=None, smooth_path=0, closed=False, flat=1.0)`**<br>
  A round bar along 3D points: pipes, cables, handles, horns (r2 = end radius). smooth_path=3 rounds the corners. flat < 1 squeezes the section into a ribbon.
- **`ring(R, r, at=0, m=None, rot=0, sides=28, tube_sides=10, flat=1.0, scale=(1, 1, 1))`**<br>
  A torus lying flat. flat < 1 makes a low band, for example a scarf or a rug border.
- **`sheet(fn, nu, nv, m=None, at=0, rot=0, thick=0.02, smooth=60)`**<br>
  A thin surface from fn(u, v) -> (x, y, z) with u, v in 0..1: capes, cloth, leaves, flags. thick is added on one side: inside the curve, or behind a flat sheet with u to the right and v up.
- **`loft(fn, nu, nv, m=None, at=0, rot=0, smooth=50)`**<br>
  A closed body from fn(u, v) -> (x, y, z): u goes along it, v runs around it, both from 0 to 1. Both ends are filled. For animals, bottles, boats and other bodies that no other shape gives.
- **`rock(size, at=0, m=None, seed=0, rough=0.18, rot=0, detail=2, base=True)`**<br>
  A faceted stone. Every seed gives another one. **`at` is the middle of its bottom**, or its middle with `base=False`.
- **`quad(w, h, at=0, m=None, rot=0)`**<br>
  A flat plate facing the front (-y). The studio draws on it: use it for 'screen' and 'board'.
- **`text(s, size, at=0, m=None, rot=0, depth=0.02, align="CENTER")`**<br>
  Raised letters facing the front. Use it only for short words on signs.

## Points for prism, slab and tube

- **`arc(R, a0, a1, n=8, at=(0, 0))`**<br>
  2D points on a circle from angle a0 to a1 in degrees, for prism, slab and tube.
- **`curve(points, steps=3, closed=False)`**<br>
  A smooth line through 2D or 3D points, for prism, slab and tube.

## Around other things

Used with `with`.

- **`place(at=0, rot=0, scale=(1, 1, 1))`**<br>
  Everything built inside the block is moved, rotated (degrees) and scaled together. rot turns around x first, then y, then z. Nest two of them for another order.
- **`to_viewer(x=0, y=0.2, by=24)`**<br>
  Turns what is built inside around the point (x, y), towards the viewer. For monitors.
- **`node(name, at=0)`**<br>
  A separate moving part with its own origin, such as 'lever', 'drawer', 'head'. Inside the block the coordinates are still those of the whole model; `at` is only the pivot.
- **`piece(name, helper=False)`**<br>
  One of the six pieces: head, body, hand_l, hand_r, foot_l, foot_r. Inside the block (0, 0, 0) is the piece's own origin: the neck for the head, the hip for the body, the middle of a hand, the sole of a foot. Helpers are built at worker size and scaled.
- **`eyes_node(helper=False, z=0.3)`**<br>
  The eyes, a small part of the head that can blink. Use it inside piece('head').

## Marks the studio reads

- **`light(at, color="#ffb866", power=1.0, radius=3.0)`**<br>
  A lamp. It lights the floor and everything near it at night and costs nothing extra.
- **`effect(kind, at, color=None, rate=1.0)`**<br>
  Where an effect comes out: sparks, glow, smoke, bubbles, embers, stars, magic, hearts, code, dust, confetti, leaves, drops.

## For agents

Used inside `piece(...)`, except `hands` and `feet`, which make their own pieces.

- **`dot_eyes(m=None, z=0.3, gap=0.145, y=-0.345, r=0.042, tall=1.45, helper=False, square=False)`**<br>
  The studio's standard eyes. Move them with y until they sit just on the face.
- **`smile(z=0.17, y=-0.35, w=0.05, m=None)`**<br>
  A small open mouth.
- **`scarf(R=0.24, z=0.6, r=0.075, tail=True, side=1, sy=0.92, tail_y=-0.27, tail_len=0.3)`**<br>
  The accent every agent wears. Use it inside piece('body').
- **`cape(m, top=0.58, length=0.52, width=0.62, flare=1.35, back=0.24, wrap=0.55, folds=5)`**<br>
  A cape hanging from the shoulders at the back of the body. Use it inside piece('body').
- **`hands(m, r=0.115, helper=False, kind="ball")`**<br>
  Both hands. kind: ball, cube, or pass your own function(side) that builds one hand.
- **`feet(m, helper=False, kind="shoe", sole=None)`**<br>
  Both feet. kind: shoe, cube, or your own function(side).

## Materials

- **`mat(color, rough=0.75, metal=0.0, glow=0.0, alpha=1.0, name=None)`**<br>
  A flat matte material. The same arguments give the same material back. glow - 0 is normal; 1 to 4 shines and gets a soft halo. alpha - below 1 is glass. Use it rarely: glass costs an extra draw per room.
- **`shade(color, amount)`**<br>
  Lighter (amount > 0) or darker (amount < 0) version of a '#rrggbb' colour.
- **`accent()`**<br>
  The scarf material. The studio paints it orange for Claude Code and teal for Codex.

## What shapes cost

One spot of a room with everything in it should stay below 150,000 triangles. When the check counts too many,
look for many small parts: `seg=1`, `bevel=0` or fewer `sides` make them three to ten times cheaper.

Small round things get fewer sides by themselves: at most 22 below a radius of 30 cm, 16 below 15 cm, 12 below
7.5 cm and 8 below 3 cm. Pleats and petals made with `lathe` need more than that, so build those bigger.

| Call | Triangles |
|---|---|
| `box((0.5, 0.5, 0.5))` | 108 |
| `box((0.5, 0.5, 0.5), seg=1)` | 44 |
| `box((0.5, 0.5, 0.5), bevel=0)` | 12 |
| `cyl(0.4, 0.5)` | 284 |
| `cyl(0.05, 0.5)` | 140 |
| `cyl(0.05, 0.5, sides=8, bevel=0)` | 28 |
| `ball(0.3)` | 320 |
| `ball(0.3, detail=2)` | 80 |
| `ball(0.05)` | 80 |
| `blob((0.6, 0.5, 0.6))` | 480 |
| `blob((0.6, 0.5, 0.6), detail=12)` | 168 |
| `lathe with 6 points, radius 0.3` | 278 |
| `slab with 12 points` | 140 |
| `tube with 6 points` | 116 |
| `tube with 6 points, smooth_path=4` | 416 |
| `ring(0.3, 0.05)` | 560 |
| `sheet(fn, 8, 6)` | 248 |
| `loft(fn, 10, 12)` | 260 |
| `rock((0.4, 0.4, 0.3))` | 80 |
| `text("AB", 0.3)` | 152 |
