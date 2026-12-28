"""Writes kit/guide/FUNCTIONS.md from studio_kit.py, so that the list is always true.

Run it with: node kit/kit.ts functions
"""

import inspect
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio_kit as k
from studio_kit import *

M = "M"
circle = [(0.3 * math.cos(2 * pi * i / 12), 0.3 * math.sin(2 * pi * i / 12)) for i in range(12)]
leaf = lambda u, v: (u - 0.5, 0, v * 0.5)
body = lambda u, v: (0.2 * math.cos(2 * pi * v), 0.2 * math.sin(2 * pi * v), u)

GROUPS = [
    ("Shapes", "All sizes in metres, angles in degrees. `m` is the material.", [box, cyl, ball, blob, lathe, prism, slab, tube, ring, sheet, loft, rock, quad, text]),
    ("Points for prism, slab and tube", "", [arc, curve]),
    ("Around other things", "Used with `with`.", [place, to_viewer, node, piece, eyes_node]),
    ("Marks the studio reads", "", [light, effect]),
    ("For agents", "Used inside `piece(...)`, except `hands` and `feet`, which make their own pieces.", [dot_eyes, smile, scarf, cape, hands, feet]),
    ("Materials", "", [mat, shade, accent]),
]

# What a typical one costs. The sizes matter: small round things get less detail by themselves.
COSTS = [
    ("box((0.5, 0.5, 0.5))", lambda m: box((0.5, 0.5, 0.5), m=m)),
    ("box((0.5, 0.5, 0.5), seg=1)", lambda m: box((0.5, 0.5, 0.5), m=m, seg=1)),
    ("box((0.5, 0.5, 0.5), bevel=0)", lambda m: box((0.5, 0.5, 0.5), m=m, bevel=0)),
    ("cyl(0.4, 0.5)", lambda m: cyl(0.4, 0.5, m=m)),
    ("cyl(0.05, 0.5)", lambda m: cyl(0.05, 0.5, m=m)),
    ("cyl(0.05, 0.5, sides=8, bevel=0)", lambda m: cyl(0.05, 0.5, m=m, sides=8, bevel=0)),
    ("ball(0.3)", lambda m: ball(0.3, m=m)),
    ("ball(0.3, detail=2)", lambda m: ball(0.3, m=m, detail=2)),
    ("ball(0.05)", lambda m: ball(0.05, m=m)),
    ("blob((0.6, 0.5, 0.6))", lambda m: blob((0.6, 0.5, 0.6), m=m)),
    ("blob((0.6, 0.5, 0.6), detail=12)", lambda m: blob((0.6, 0.5, 0.6), m=m, detail=12)),
    ("lathe with 6 points, radius 0.3", lambda m: lathe([(0.2, 0), (0.3, 0.1), (0.3, 0.3), (0.2, 0.5), (0.25, 0.6), (0, 0.7)], m=m)),
    ("slab with 12 points", lambda m: slab(circle, 0.05, m=m)),
    ("tube with 6 points", lambda m: tube([(0, 0, i * 0.1) for i in range(6)], 0.05, m)),
    ("tube with 6 points, smooth_path=4", lambda m: tube([(0, 0, i * 0.1) for i in range(6)], 0.05, m, smooth_path=4)),
    ("ring(0.3, 0.05)", lambda m: ring(0.3, 0.05, m=m)),
    ("sheet(fn, 8, 6)", lambda m: sheet(leaf, 8, 6, m)),
    ("loft(fn, 10, 12)", lambda m: loft(body, 10, 12, m)),
    ("rock((0.4, 0.4, 0.3))", lambda m: rock((0.4, 0.4, 0.3), m=m)),
    ('text("AB", 0.3)', lambda m: text("AB", 0.3, m=m)),
]


def signature(fn):
    return fn.__name__ + re.sub(r"=\(0, 0, 0\)", "=0", str(inspect.signature(fn)).replace("'", '"'))


def about(fn):
    """The first paragraph, and the notes about single parameters."""
    parts = [" ".join(p.split()) for p in inspect.cleandoc(fn.__doc__ or "").split("\n\n")]
    return " ".join(p for p in parts if p)


def where(fn):
    p = inspect.signature(fn).parameters
    if "base" not in p:
        return ""
    return " **`at` is the middle of its bottom**, or its middle with `base=False`." if p["base"].default else " **`at` is its middle**, or the middle of its bottom with `base=True`."


def triangles(make):
    reset()
    ob = make(mat("#888888"))
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


out = ["# Every function of the kit", "", "Written by `node kit/kit.ts functions` from [`studio_kit.py`](../blender/studio_kit.py). Do not edit it by hand.", "`=0` in place of a point means (0, 0, 0). How to use them is in [MODELS.md](MODELS.md)."]
for title, note, fns in GROUPS:
    out += ["", f"## {title}", ""] + ([note, ""] if note else [])
    for fn in fns:
        out += [f"- **`{signature(fn)}`**<br>", f"  {about(fn)}{where(fn)}"]
out += ["", "## What shapes cost", "", "One spot of a room with everything in it should stay below 150,000 triangles. When the check counts too many,", "look for many small parts: `seg=1`, `bevel=0` or fewer `sides` make them three to ten times cheaper.", "", "Small round things get fewer sides by themselves: at most 22 below a radius of 30 cm, 16 below 15 cm, 12 below", "7.5 cm and 8 below 3 cm. Pleats and petals made with `lathe` need more than that, so build those bigger.", "", "| Call | Triangles |", "|---|---|"]
out += [f"| `{name}` | {triangles(make):,} |" for name, make in COSTS]
path = os.path.join(k.KIT, "guide", "FUNCTIONS.md")
with open(path, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(out) + "\n")
print(f"[kit] wrote {path}")
