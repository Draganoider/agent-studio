"""Everything that belongs to the studio itself: walls, lounge, meeting room, and what agents hold."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

BRICK = mat("#a5573c", rough=0.92)
BRICKS = [mat(c, rough=0.92) for c in ("#b8674a", "#964c35", "#c0745a")]
IRON = mat("#4a4458", rough=0.6)
IRON_D = mat("#363244", rough=0.6)
STONE = mat("#7a6f7f", rough=0.8)
OAK = mat("#b97f4e", rough=0.7)
OAK_D = mat("#8d5b38", rough=0.75)
OAK_L = mat("#d9a56e", rough=0.7)
CREAM = mat("#f3e9d9", rough=0.8)
NAVY = mat("#46527c", rough=0.9)
NAVY_L = mat("#5a689a", rough=0.9)
STEEL = mat("#aeb2bf", rough=0.4, metal=0.4)
DARK = mat("#33313f", rough=0.6)
LEAF = mat("#5fae4e", rough=0.8)
LEAF_D = mat("#3f8a44", rough=0.8)
LEAF_L = mat("#83c75f", rough=0.8)
SOIL = mat("#4b3328", rough=0.95)
CLAY = mat("#cc7a4b", rough=0.8)
BULB = mat("#ffcf8a", glow=4.0)
BULB_SOFT = mat("#ffd9a4", rough=0.6, glow=1.9)
SHADE_LIT = mat("#ffe3bd", rough=0.8, glow=0.9)
MUSTARD = mat("#f2b84b", rough=0.9)
TEAL = mat("#3f9c93", rough=0.9)
CORAL = mat("#e8745a", rough=0.9)
PLUM = mat("#7d5a94", rough=0.9)
W, H = 4.6, 4.5


def bricks(seed, x0, x1, z0, z1, n, hole=None):
    rnd = random.Random(seed)
    for _ in range(n):
        row = rnd.randint(int(z0 / 0.26), int(z1 / 0.26) - 1)
        x = rnd.uniform(x0 + 0.3, x1 - 0.3)
        x = round(x / 0.3) * 0.3 + (0.15 if row % 2 else 0)
        z = row * 0.26 + 0.13
        if hole and hole(x, z):
            continue
        for k in range(rnd.randint(1, 3)):
            xx = x + k * 0.6
            if xx > x1 - 0.28 or (hole and hole(xx, z)):
                break
            box((0.54, 0.06, 0.21), (xx, -0.15, z), rnd.choice(BRICKS), bevel=0.012, seg=1)


@model
def wall():
    r = 1.12
    top = 2.75
    arch = [(r * math.cos(math.radians(a)), top + r * 0.8 * math.sin(math.radians(a))) for a in range(180, -1, -15)]
    box((W, 0.3, 1.15), (0, 0, 0), BRICK, base=True, bevel=0)
    prism([(-W / 2, 1.15), (-r, 1.15)] + arch + [(r, 1.15), (W / 2, 1.15), (W / 2, H), (-W / 2, H)], 0.3, (0, 0, 0), BRICK, bevel=0)
    hole = lambda x, z: abs(x) < r + 0.55 and 0.95 < z < top + r + 0.1
    bricks(3, -W / 2, W / 2, 0.2, H - 0.2, 26, hole)
    box((W, 0.46, 0.2), (0, 0, H), IRON, base=True, bevel=0.03)
    box((W, 0.42, 0.24), (0, 0, 0), IRON_D, base=True, bevel=0.03)
    # frame, sill and bars
    frame = [((r + 0.09) * math.cos(math.radians(a)), top + (r * 0.8 + 0.09) * math.sin(math.radians(a))) for a in range(180, -1, -15)]
    tube([(-r - 0.09, -0.12, 1.15)] + [(x, -0.12, z) for x, z in frame] + [(r + 0.09, -0.12, 1.15)], 0.1, IRON, sides=8)
    box((2 * r + 0.6, 0.5, 0.14), (0, -0.06, 1.1), STONE, bevel=0.03)
    for x in (-0.37, 0.37):
        box((0.06, 0.07, 2.35), (x, -0.02, 1.15), IRON_D, base=True, bevel=0.01)
    for z in (1.85, 2.6):
        box((2 * r, 0.07, 0.06), (0, -0.02, z), IRON_D, bevel=0.01)
    with node("window", (0, 0.03, 2)):
        prism([(-r, 1.15)] + arch + [(r, 1.15)], 0.02, (0, 0.03, 0), mat("#ffd9a0", name="window"), bevel=0)


@model
def wall_low():
    box((W, 0.3, 0.72), (0, 0, 0), BRICK, base=True, bevel=0)
    bricks(5, -W / 2, W / 2, 0.24, 0.74, 9)
    box((W, 0.46, 0.13), (0, 0, 0.72), IRON, base=True, bevel=0.03)
    box((W, 0.42, 0.24), (0, 0, 0), IRON_D, base=True, bevel=0.03)


@model
def column():
    box((0.62, 0.62, H + 0.15), (0, 0, 0), IRON, base=True, bevel=0.05)
    box((0.8, 0.8, 0.34), (0, 0, 0), IRON_D, base=True, bevel=0.05)
    box((0.82, 0.82, 0.24), (0, 0, H + 0.08), IRON_D, base=True, bevel=0.05)


@model
def column_low():
    box((0.62, 0.62, 0.95), (0, 0, 0), IRON, base=True, bevel=0.05)
    box((0.8, 0.8, 0.34), (0, 0, 0), IRON_D, base=True, bevel=0.05)
    box((0.8, 0.8, 0.16), (0, 0, 0.9), IRON_D, base=True, bevel=0.04)


@model
def wall_lamp():
    # hangs on the wall behind it (y = 0)
    cyl(0.13, 0.05, (0, 0, 3.15), IRON_D, rot=(90, 0, 0), sides=14)
    tube([(0, 0, 3.15), (0, -0.32, 3.42), (0, -0.55, 3.3)], 0.032, IRON_D, smooth_path=4, sides=8)
    lathe([(0.05, 3.32), (0.08, 3.3), (0.27, 3.06), (0.24, 3.06), (0.05, 3.24)], (0, -0.55, 0), IRON_D, sides=18, cap=False)
    ball(0.12, (0, -0.55, 3.07), BULB, detail=2)
    light((0, -0.9, 3), "#ffb45e", 0.85, 4.2)


@model
def door():
    for s in (-1, 1):
        box((0.75, 0.75, 4.3), (s * 2.15, 0, 0), IRON, base=True, bevel=0.06)
        box((0.92, 0.92, 0.4), (s * 2.15, 0, 0), IRON_D, base=True, bevel=0.05)
        box((0.92, 0.92, 0.2), (s * 2.15, 0, 4.2), IRON_D, base=True, bevel=0.05)
        # a lamp on both sides, inside and outside
        for d in (-1, 1):
            lathe([(0.03, 0.3), (0.12, 0.24), (0.12, -0.06), (0.06, -0.12)], (s * 2.15, d * 0.52, 2.5), IRON_D, sides=6, smooth=5)
            ball(0.115, (s * 2.15, d * 0.52, 2.57), BULB, scale=(0.95, 0.95, 1.1), detail=2)
    box((3.7, 0.5, 0.75), (0, 0, 3.5), IRON, base=True, bevel=0.05)
    box((3.2, 0.06, 0.42), (0, -0.27, 3.87), mat("#ffc67a", glow=1.7), bevel=0.02)
    box((3.2, 0.06, 0.42), (0, 0.27, 3.87), mat("#ffc67a", glow=1.7), bevel=0.02)
    for d in (-1, 1):
        for s in (-1, 1):
            text("AGENT STUDIO", 0.32, (0, -0.31, 3.86), IRON_D, depth=0.03) if (d == -1 and s == -1) else None
    glass = mat("#ffdba4", glow=0.9)
    for s in (-1, 1):
        with place((s * 0.88, 0.02, 0)):
            box((1.72, 0.12, 3.42), (0, 0, 0.05), OAK_D, base=True, bevel=0.03)
            for d in (-1, 1):
                for i in range(2):
                    for j in range(3):
                        box((0.62, 0.05, 0.82), (-0.38 + i * 0.76, d * 0.055, 0.72 + j * 1.0), glass, bevel=0.03)
                tube([(-s * 0.72, d * 0.09, 1.2), (-s * 0.72, d * 0.17, 1.3), (-s * 0.72, d * 0.17, 1.85), (-s * 0.72, d * 0.09, 1.95)], 0.035, mat("#e0b25a", rough=0.35, metal=0.7), sides=8)
    slab([(-2.6, -1.6), (2.6, -1.6), (2.6, 0.8), (-2.6, 0.8)], 0.06, (0, 0, 0), mat("#3d3a48", rough=0.95), bevel=0.03)
    slab([(-1.6, -1.35), (1.6, -1.35), (1.6, -0.45), (-1.6, -0.45)], 0.035, (0, 0, 0.06), mat("#8f4335", rough=0.98), bevel=0.015)
    light((0, -1.6, 2.5), "#ffb45e", 1.4, 5)


# --- plants and lamps ---------------------------------------------------------------------------

def leaves(at, n, length, wide, seed, tilts=(12, 34, 58)):
    rnd = random.Random(seed)
    for i in range(n):
        a = 360 / n * i + rnd.uniform(-15, 15)
        ln = length * rnd.uniform(0.85, 1.1) * (1.1 if i % 3 == 0 else 0.92)
        with place(at, (0, 0, a)):
            with place(rot=(tilts[i % 3] + rnd.uniform(-5, 5), 0, 0)):
                ball(0.5, (0, 0, ln * 0.55), (LEAF, LEAF_D, LEAF_L)[i % 3], scale=(wide, wide * 0.3, ln * 1.1), detail=2)


@model
def plant_big():
    box((0.86, 0.86, 0.72), (0, 0, 0), OAK, base=True, bevel=0.05)
    for z in (0.1, 0.56):
        box((0.92, 0.92, 0.09), (0, 0, z), OAK_D, base=True, bevel=0.02)
    box((0.7, 0.7, 0.06), (0, 0, 0.68), SOIL, base=True, bevel=0.01)
    leaves((0, 0, 0.7), 13, 1.5, 0.4, 4)


@model
def plant_tree():
    lathe([(0, 0), (0.36, 0), (0.46, 0.6), (0.52, 0.62), (0.52, 0.76), (0.42, 0.76), (0.41, 0.68), (0, 0.68)], m=CLAY, sides=10, smooth=10)
    cyl(0.41, 0.03, (0, 0, 0.67), SOIL, bevel=0, sides=10)
    tube([(0, 0, 0.65), (0.06, 0, 1.3), (-0.02, 0.03, 1.95)], 0.07, OAK_D, r2=0.05, smooth_path=4)
    for i, (x, y, z, s) in enumerate(((0, 0, 2.35, 0.62), (0.4, 0.1, 2.05, 0.4), (-0.38, -0.12, 2.1, 0.42), (0.02, 0.38, 2.1, 0.36))):
        rock((s * 2, s * 2, s * 1.7), (x, y, z), (LEAF, LEAF_L, LEAF_D, LEAF)[i], seed=i + 1, rough=0.13, detail=3, base=False)


@model
def lamp_post():
    cyl(0.26, 0.1, (0, 0, 0), IRON_D, bevel=0.03, sides=16)
    cyl(0.05, 2.5, (0, 0, 0.08), IRON_D, sides=10, r2=0.04, bevel=0)
    for z in (0.35, 2.2):
        ring(0.055, 0.025, (0, 0, z), IRON, sides=12, tube_sides=6)
    lathe([(0, 0), (0.13, 0.02), (0.17, 0.1), (0.15, 0.12), (0, 0.12)], (0, 0, 2.5), IRON_D, sides=16)
    # a glass globe and no shade: the studio is seen from above
    ball(0.29, (0, 0, 2.86), BULB_SOFT, detail=3)
    cyl(0.1, 0.05, (0, 0, 3.12), IRON_D, sides=12, bevel=0.015)
    ball(0.04, (0, 0, 3.19), IRON_D, detail=1)
    light((0, 0, 2.6), "#ffb45e", 1.0, 5.2)


@model
def bench():
    for i in range(3):
        box((1.9, 0.15, 0.06), (0, -0.17 + i * 0.17, 0.45), OAK, bevel=0.02)
    for i in range(2):
        box((1.9, 0.05, 0.14), (0, 0.27, 0.66 + i * 0.2), OAK, bevel=0.02, rot=(-8, 0, 0))
    for s in (-1, 1):
        box((0.07, 0.5, 0.08), (s * 0.78, 0, 0.38), IRON_D, bevel=0.015)
        for y in (-0.2, 0.2):
            box((0.07, 0.07, 0.4), (s * 0.78, y, 0), IRON_D, base=True, bevel=0.015)
        box((0.07, 0.06, 0.55), (s * 0.78, 0.3, 0.4), IRON_D, base=True, bevel=0.015, rot=(-8, 0, 0))


# --- free spots and the front door ---------------------------------------------------------------

def crate(size, at, rot=0, open_=False):
    w, d, h = size
    with place(at, (0, 0, rot)):
        box((w - 0.06, d - 0.06, h - 0.04), (0, 0, 0.02), OAK_D, base=True, bevel=0.01)
        for s in (-1, 1):
            for z in (0.0, h - 0.14):
                box((w, 0.05, 0.14), (0, s * (d / 2 - 0.02), z), OAK, base=True, bevel=0.015, seg=1)
                box((0.05, d, 0.14), (s * (w / 2 - 0.02), 0, z), OAK, base=True, bevel=0.015, seg=1)
            for t in (-1, 1):
                box((0.1, 0.1, h), (s * (w / 2 - 0.04), t * (d / 2 - 0.04), 0), OAK_L, base=True, bevel=0.015, seg=1)
        if open_:
            for i in range(9):
                a = i * 2.4
                ball(0.1, (0.24 * math.cos(a) * (i % 3) / 2 * w, 0.24 * math.sin(a) * (i % 3) / 2 * d, h - 0.02), CREAM, detail=1, flat=True)


def carpet_roll(length, r, at, rot, m, m2):
    with place(at, rot):
        cyl(r, length, (-length / 2, 0, r), m, rot=(0, 90, 0), sides=20, bevel=0.015)
        for s in (-1, 1):
            cyl(r * 0.62, 0.02, (s * length / 2 - 0.01, 0, r), m2, rot=(0, 90, 0), sides=16, bevel=0)
            cyl(r * 0.3, 0.03, (s * length / 2 - 0.015, 0, r), m, rot=(0, 90, 0), sides=12, bevel=0)
            ring(r + 0.008, 0.025, (s * length * 0.28, 0, r), MUSTARD, rot=(0, 90, 0), sides=20, tube_sides=6)


@model
def spot_carpets():
    """Waiting for the next room: rolled carpets and crates."""
    carpet_roll(3.0, 0.24, (-0.5, -0.45, 0), (0, 0, 9), CORAL, CREAM)
    carpet_roll(2.7, 0.24, (-0.38, 0.1, 0), (0, 0, 4), TEAL, CREAM)
    carpet_roll(2.8, 0.22, (-0.45, -0.17, 0.42), (0, 0, 7), MUSTARD, CREAM)
    crate((1.0, 0.9, 0.8), (1.75, 0.55, 0), -12)
    crate((0.75, 0.7, 0.6), (1.7, 0.55, 0.8), 14, True)
    crate((0.8, 0.75, 0.62), (2.35, -0.45, 0), 24, True)


@model
def spot_paint():
    """Waiting for the next room: a ladder, paint, and a stack of floor tiles."""
    with place((0.1, 0.55, 0), (0, 0, -16)):
        for s in (-1, 1):
            for lean in (-1, 1):
                box((0.08, 0.06, 1.95), (s * (0.4 if lean < 0 else 0.36), lean * 0.36, 0), OAK_L if lean < 0 else OAK, rot=(-lean * 10.5, 0, -s * 0), base=True, bevel=0.015)
        for i in range(5):
            z = 0.32 + i * 0.33
            box((0.84, 0.16, 0.05), (0, -0.36 + z * 0.185, z), OAK, bevel=0.015)
        box((0.92, 0.3, 0.07), (0, 0.0, 1.95), OAK_D, bevel=0.02)
        cyl(0.13, 0.2, (0.12, 0, 1.985), CREAM, sides=16, bevel=0.012)
        cyl(0.112, 0.01, (0.12, 0, 2.18), CORAL, sides=16, bevel=0)
    for (x, y, c) in ((-1.35, -0.2, TEAL), (-1.0, -0.62, MUSTARD), (-1.62, -0.72, CORAL)):
        with place((x, y, 0)):
            cyl(0.19, 0.3, (0, 0, 0), CREAM, sides=18, bevel=0.015)
            cyl(0.165, 0.012, (0, 0, 0.292), c, sides=18, bevel=0)
            ring(0.19, 0.012, (0, 0, 0.3), STEEL, sides=18, tube_sides=6)
            box((0.03, 0.02, 0.16), (0.12, -0.15, 0.13), c, bevel=0.01)
    with place((-0.62, -0.95, 0.03), (0, 0, 35)):
        box((0.05, 0.34, 0.04), (0, 0, 0), OAK_L, bevel=0.012)
        box((0.17, 0.12, 0.05), (0, -0.2, 0), DARK, bevel=0.012)
        box((0.17, 0.08, 0.052), (0, -0.28, 0), CORAL, bevel=0.012)
    hexa = [(0.52 * math.cos(math.radians(60 * i + 30)), 0.52 * math.sin(math.radians(60 * i + 30))) for i in range(6)]
    for i, c in enumerate((OAK, CREAM, OAK_L, PLUM, CREAM, TEAL)):
        slab(hexa, 0.085, (1.55 + 0.02 * (i % 2), -0.35 + 0.015 * (i % 3), i * 0.09), c, rot=(0, 0, (i * 7) % 11 - 5), bevel=0.018)


@model
def spot_plan():
    """Waiting for the next room: a plan on trestles, and a potted plant that came too early."""
    for s in (-1, 1):
        for y in (-0.3, 0.3):
            box((0.07, 0.07, 0.86), (s * 0.7, y, 0), OAK, rot=(y * 34, 0, 0), base=True, bevel=0.012)
        box((0.09, 0.62, 0.08), (s * 0.7, 0, 0.82), OAK_D, bevel=0.015)
    box((1.9, 1.1, 0.06), (0, 0, 0.89), OAK_L, bevel=0.02)
    blue = mat("#3f6fa8", rough=0.9)
    box((1.4, 0.82, 0.012), (-0.06, 0, 0.927), blue, rot=(0, 0, 4), bevel=0)
    line = mat("#e6f0fa", rough=0.9)
    for R in (0.32, 0.2):
        for i in range(6):
            a0, a1 = math.radians(60 * i + 30), math.radians(60 * i + 90)
            tube([(-0.06 + R * math.cos(a0), R * math.sin(a0), 0.938), (-0.06 + R * math.cos(a1), R * math.sin(a1), 0.938)], 0.008, line, sides=4)
    for x, y in ((0.4, 0.2), (0.4, 0.08), (0.4, -0.04)):
        box((0.26, 0.022, 0.006), (x, y, 0.936), line, rot=(0, 0, 4), bevel=0)
    cyl(0.05, 0.9, (-0.45, 0.44, 0.97), CREAM, rot=(0, 90, 0), sides=12, bevel=0.01)
    lathe([(0, 0), (0.06, 0), (0.065, 0.13), (0.05, 0.13), (0, 0.12)], (0.78, -0.35, 0.92), CORAL, sides=14)
    crate((0.8, 0.75, 0.6), (1.7, 0.3, 0), 18)
    with place((-1.6, 0.25, 0)):
        lathe([(0, 0), (0.24, 0), (0.32, 0.42), (0.35, 0.44), (0.35, 0.52), (0.29, 0.52), (0, 0.48)], m=CLAY, sides=20)
        for i in range(9):
            a = i * 40
            with place((0, 0, 0.48), (0, 0, a)), place(rot=(24 + (i % 3) * 16, 0, 0)):
                ball(0.5, (0, 0, 0.42), (LEAF, LEAF_D, LEAF_L)[i % 3], scale=(0.28, 0.08, 0.86), detail=2)


@model
def doormat():
    box((3.0, 1.5, 0.05), (0, 0, 0), DARK, base=True, bevel=0.02)
    box((2.76, 1.26, 0.03), (0, 0, 0.035), mat("#a5744a", rough=0.98), base=True, bevel=0.01)
    with place((0, 0, 0.068), (-90, 0, 0)):
        text("HELLO", 0.62, (0, 0, 0), DARK, depth=0.02)


@model
def reception():
    """A small desk by the front door, with a bell and a visitors' book."""
    pts = arc(1.35, 200, 340, 12)
    slab(pts + [(x * 0.62, y * 0.62) for x, y in reversed(pts)], 0.92, (0, 0.75, 0.05), OAK_D, bevel=0.03)
    slab([(x * 1.06, y * 1.06) for x, y in pts] + [(x * 0.56, y * 0.56) for x, y in reversed(pts)], 0.09, (0, 0.75, 0.96), OAK_L, bevel=0.03)
    for i in range(7):
        a = math.radians(213 + i * 19)
        with place((1.355 * math.cos(a), 0.75 + 1.355 * math.sin(a), 0.5), (0, 0, math.degrees(a) + 90)):
            box((0.32, 0.04, 0.7), (0, 0, 0), (CORAL, CREAM)[i % 2], bevel=0.018)
    with place((0.05, -0.33, 1.05), (0, 0, 6)):
        for s in (-1, 1):
            box((0.24, 0.32, 0.03), (s * 0.12, 0, 0), CREAM, rot=(0, s * 6, 0), base=True, bevel=0.008)
        box((0.52, 0.36, 0.02), (0, 0, -0.006), PLUM, base=True, bevel=0.008)
    with place((-0.62, -0.1, 1.05)):
        cyl(0.11, 0.03, (0, 0, 0), DARK, sides=16, bevel=0.008)
        ball(0.095, (0, 0, 0.03), MUSTARD, scale=(1, 1, 0.75), detail=2)
        ball(0.02, (0, 0, 0.115), DARK, detail=1)
    with place((0.82, 0.0, 1.05)):
        cyl(0.11, 0.03, (0, 0, 0), IRON_D, sides=16, bevel=0.008)
        cyl(0.018, 0.34, (0, 0, 0.02), IRON_D, sides=8, bevel=0)
        lathe([(0.07, 0.2), (0.2, 0), (0.18, 0), (0.05, 0.17)], (0, 0, 0.3), TEAL, sides=18, cap=False)
        ball(0.07, (0, 0, 0.36), BULB_SOFT, detail=2)
        light((0, -0.2, 0.6), "#ffb45e", 0.8, 3.2)


@model
def coat_rack():
    cyl(0.3, 0.06, (0, 0, 0), OAK_D, sides=20, bevel=0.02)
    cyl(0.045, 1.95, (0, 0, 0.05), OAK, sides=10, bevel=0)
    ball(0.075, (0, 0, 2.02), MUSTARD, detail=2)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        c, sn = math.cos(a), math.sin(a)
        tube([(0, 0, 1.72), (0.2 * c, 0.2 * sn, 1.72), (0.27 * c, 0.27 * sn, 1.86)], 0.025, OAK, smooth_path=3, sides=6)
    for a, c, l in ((-45, TEAL, 0.95), (45, MUSTARD, 0.8), (-135, CORAL, 0.88)):
        with place((0.27 * math.cos(math.radians(a)), 0.27 * math.sin(math.radians(a)), 1.8 - l), (0, 0, a + 90)):
            blob((0.34, 0.17, l), (0, 0, 0), c, power=3.2, base=True, detail=16, taper=0.5)
    with place((0, 0, 2.05), (0, 14, 0)):
        lathe([(0, 0.0), (0.25, 0.0), (0.26, 0.03), (0.14, 0.05), (0.13, 0.16), (0, 0.18)], m=PLUM, sides=20)


# --- lounge -------------------------------------------------------------------------------------

@model
def lounge_sofa():
    blob((2.5, 1.08, 0.34), (0, 0.02, 0.1), NAVY, power=7, base=True, detail=24)
    for s in (-1, 1):
        blob((1.0, 0.84, 0.2), (s * 0.5, -0.08, 0.4), NAVY_L, power=5.5, detail=22)
        blob((0.34, 1.05, 0.62), (s * 1.18, 0, 0.1), NAVY, power=5, base=True, detail=20)
        blob((1.02, 0.3, 0.68), (s * 0.5, 0.42, 0.7), NAVY_L, power=4.5, detail=22, rot=(-8, 0, 0))
        for y in (-0.38, 0.4):
            cyl(0.05, 0.12, (s * 1.1, y, 0), OAK_D, r2=0.06, sides=10, bevel=0.01)
    blob((0.46, 0.18, 0.42), (0.8, 0.14, 0.64), MUSTARD, power=4, rot=(-20, 0, -16), detail=16)
    blob((0.44, 0.18, 0.4), (-0.78, 0.16, 0.62), CORAL, power=4, rot=(-20, 0, 18), detail=16)


def beanbag_shape(m):
    """One soft drop that leans back, with a dent where somebody sits."""
    def lean(x, y, z):
        front = min(1.0, max(0.0, 0.2 - y * 2.2))
        dent = front * min(1.0, max(0.0, (z - 0.28) * 2.6))
        return x * (1 + 0.06 * front), y + 0.3 * z * z + dent * 0.16 - 0.04, z - dent * 0.2

    profile = [(0, 0), (0.44, 0), (0.55, 0.04), (0.61, 0.12), (0.63, 0.22), (0.61, 0.33), (0.565, 0.43), (0.5, 0.53), (0.43, 0.62), (0.355, 0.71), (0.28, 0.79), (0.21, 0.86), (0.145, 0.92), (0.09, 0.965), (0.04, 0.99), (0, 1.0)]
    lathe(profile, m=m, sides=28, smooth=80, bend=lean)
    ball(0.045, (0, 0.27, 1.0), DARK, detail=1)


for _n, _m in (("teal", TEAL), ("coral", CORAL), ("mustard", MUSTARD), ("plum", PLUM)):
    def _make(m=_m):
        beanbag_shape(m)
    _make.__name__ = f"beanbag_{_n}"
    model(_make)


@model
def coffee_table():
    cyl(0.62, 0.08, (0, 0, 0.34), OAK, bevel=0.03, sides=28)
    cyl(0.12, 0.34, (0, 0, 0), OAK_D, sides=12, r2=0.09, bevel=0)
    cyl(0.34, 0.05, (0, 0, 0), OAK_D, sides=20, bevel=0.02)
    for x, y, c in ((-0.2, -0.15, CREAM), (0.24, 0.1, CORAL)):
        cyl(0.065, 0.12, (x, y, 0.42), c, sides=14, bevel=0.015)
        ring(0.04, 0.014, (x + 0.08, y, 0.48), c, rot=(90, 0, 0), sides=10, tube_sides=6)
    box((0.34, 0.26, 0.035), (0.05, 0.28, 0.44), TEAL, rot=(0, 0, 20), bevel=0.008)
    box((0.3, 0.24, 0.03), (0.06, 0.27, 0.475), MUSTARD, rot=(0, 0, 8), bevel=0.008)


@model
def bar():
    box((3.9, 0.85, 0.95), (0, 0, 0.06), OAK_D, base=True, bevel=0.04)
    box((3.8, 0.75, 0.08), (0, 0, 0), DARK, base=True, bevel=0.01)
    box((4.1, 1.02, 0.1), (0, 0, 1.01), OAK_L, base=True, bevel=0.035)
    for i in range(6):
        box((0.56, 0.04, 0.72), (-1.58 + i * 0.632, -0.43, 0.54), OAK, bevel=0.02)
    # coffee machine
    with place((-1.2, 0.08, 1.11)):
        box((0.95, 0.6, 0.2), (0, 0, 0), DARK, base=True, bevel=0.03)
        box((0.95, 0.32, 0.72), (0, 0.13, 0.18), CORAL, base=True, bevel=0.05)
        box((1.0, 0.62, 0.26), (0, 0, 0.66), CORAL, base=True, bevel=0.05)
        box((0.8, 0.02, 0.1), (0, -0.312, 0.8), CREAM, bevel=0.01)
        for s in (-1, 1):
            cyl(0.06, 0.12, (s * 0.22, -0.12, 0.55), STEEL, sides=12, bevel=0.01)
            tube([(s * 0.22, -0.16, 0.58), (s * 0.22, -0.42, 0.56)], 0.026, DARK, sides=8)
            cyl(0.06, 0.1, (s * 0.22, -0.12, 0.2), CREAM, sides=12, bevel=0.012)
        for i in range(4):
            cyl(0.06, 0.09, (-0.3 + i * 0.2, 0.05, 0.92), (CREAM, MUSTARD, CREAM, TEAL)[i], sides=12, bevel=0.012)
        effect("smoke", (0, -0.1, 0.4), "#e8e2ea", 0.12)
    # cake under a glass bell, jar and bottles
    with place((0.25, 0, 1.11)):
        cyl(0.32, 0.05, (0, 0, 0.06), CREAM, sides=24, bevel=0.015)
        cyl(0.07, 0.07, (0, 0, 0), CREAM, sides=12, bevel=0.01)
        cyl(0.22, 0.17, (0, 0, 0.11), mat("#b9734f", rough=0.9), sides=20, bevel=0.03)
        cyl(0.225, 0.05, (0, 0, 0.24), mat("#ffd3dd", rough=0.7), sides=20, bevel=0.02)
        for i in range(6):
            ball(0.035, (0.15 * math.cos(i * 1.047), 0.15 * math.sin(i * 1.047), 0.3), mat("#e0445a", rough=0.5), detail=1)
    for i, c in enumerate((TEAL, MUSTARD, CORAL)):
        with place((1.05 + i * 0.27, 0.12, 1.11)):
            lathe([(0, 0), (0.08, 0), (0.085, 0.24), (0.03, 0.34), (0.03, 0.44), (0, 0.44)], m=c, sides=14)
    # two lamps on bent arms; nothing stands behind the counter, because the bar is seen from its end
    for s in (-1, 1):
        x = s * 1.72
        tube([(x, 0.36, 1.1), (x, 0.42, 1.95), (x * 0.92, 0.2, 2.2), (x * 0.86, 0.02, 2.05)], 0.026, IRON_D, smooth_path=4, sides=8)
        lathe([(0.03, 0.18), (0.2, 0), (0.18, 0), (0.02, 0.14)], (x * 0.86, 0, 1.88), MUSTARD, sides=18, cap=False)
        ball(0.085, (x * 0.86, 0, 1.88), BULB, detail=2)
        light((x * 0.8, -0.3, 1.8), "#ffb45e", 0.6, 3.0)


@model
def stool():
    cyl(0.23, 0.08, (0, 0, 0.66), CORAL, sides=20, bevel=0.03)
    cyl(0.035, 0.62, (0, 0, 0.05), STEEL, sides=8, bevel=0)
    cyl(0.21, 0.04, (0, 0, 0), DARK, sides=18, bevel=0.012)
    ring(0.15, 0.015, (0, 0, 0.26), STEEL, sides=16, tube_sides=6)


@model
def pingpong():
    top = mat("#2f8f86", rough=0.6)
    box((2.7, 1.5, 0.07), (0, 0, 0.74), top, bevel=0.015)
    box((2.62, 0.03, 0.006), (0, 0, 0.779), CREAM, bevel=0)
    for s in (-1, 1):
        box((0.035, 1.46, 0.006), (s * 1.31, 0, 0.779), CREAM, bevel=0)
        box((2.65, 0.035, 0.006), (0, s * 0.725, 0.779), CREAM, bevel=0)
        for y in (-0.55, 0.55):
            box((0.09, 0.09, 0.71), (s * 1.05, y, 0), DARK, base=True, bevel=0.015)
    box((0.02, 1.62, 0.17), (0, 0, 0.87), mat("#e8eef2", rough=0.9), bevel=0)
    for y in (-0.82, 0.82):
        box((0.05, 0.05, 0.22), (0, y, 0.76), DARK, base=True, bevel=0.01)


@model
def shelf():
    """Where archived projects stand as tiny models. Boards at 0.62 and 1.5; eight places each."""
    box((5.6, 0.85, 0.52), (0, 0, 0.08), OAK_D, base=True, bevel=0.035)
    box((5.4, 0.7, 0.1), (0, 0, 0), DARK, base=True, bevel=0.01)
    box((5.75, 0.95, 0.07), (0, 0, 0.6), OAK, base=True, bevel=0.025)
    for i in range(6):
        box((0.84, 0.04, 0.38), (-2.27 + i * 0.908, -0.42, 0.35), OAK, bevel=0.02)
        ball(0.035, (-2.27 + i * 0.908, -0.455, 0.42), mat("#e0b25a", rough=0.35, metal=0.7), detail=1)
    box((5.6, 0.07, 1.95), (0, 0.42, 0.6), OAK_D, base=True, bevel=0.02)
    box((5.75, 0.6, 0.07), (0, 0.18, 1.5), OAK, base=True, bevel=0.025)
    box((5.75, 0.6, 0.09), (0, 0.18, 2.5), OAK, base=True, bevel=0.03)
    for x in (-2.8, 2.8):
        box((0.09, 0.6, 1.95), (x, 0.18, 0.6), OAK, base=True, bevel=0.02)
    for i in range(4):
        light((-2.1 + i * 1.4, -0.4, 1.4), "#ffcf8f", 0.35, 1.8)
    box((5.4, 0.04, 0.03), (0, -0.09, 2.49), BULB, bevel=0)
    box((5.4, 0.04, 0.03), (0, -0.09, 1.49), BULB, bevel=0)


SHELF_BOOKS = [mat(c, rough=0.9) for c in ("#c8573f", "#3f8f88", "#e2a83e", "#54608f", "#efe2c8", "#7b4a6b")]


def book_row(plan):
    """plan: (width, height, colour, lean in degrees) from left to right, 0.6 wide in all."""
    x = -0.29
    for w, h, c, lean in plan:
        with place((x + w / 2, 0, 0), (0, lean, 0)):
            box((w - 0.008, 0.3, h), (0, 0, 0), SHELF_BOOKS[c], base=True, bevel=0.008, seg=1)
            box((w - 0.004, 0.302, 0.03), (0, 0, h * 0.78), SHELF_BOOKS[(c + 4) % 6], bevel=0)
        x += w + (0.03 if lean else 0)


@model
def shelf_books():
    book_row([(0.09, 0.52, 0, 0), (0.07, 0.46, 4, 0), (0.1, 0.56, 1, 0), (0.08, 0.5, 2, 0), (0.07, 0.44, 5, 0), (0.09, 0.5, 3, 12)])


@model
def shelf_books_2():
    for i, (w, h, c, turn) in enumerate([(0.44, 0.08, 3, 4), (0.4, 0.07, 2, -6), (0.36, 0.08, 0, 9)]):
        with place((0, 0, [0, 0.08, 0.15][i]), (0, 0, turn)):
            box((w, 0.3, h - 0.006), (0, 0, 0), SHELF_BOOKS[c], base=True, bevel=0.01, seg=1)
            box((w - 0.03, 0.29, h - 0.03), (0, -0.008, 0.012), SHELF_BOOKS[4], base=True, bevel=0)
    lathe([(0, 0), (0.07, 0), (0.075, 0.13), (0.065, 0.13), (0.06, 0.03), (0, 0.03)], (0.02, 0, 0.23), SHELF_BOOKS[1], sides=14)


@model
def shelf_globe():
    cyl(0.13, 0.03, (0, 0, 0), OAK_D, sides=18, bevel=0.01)
    cyl(0.025, 0.12, (0, 0, 0.02), OAK_D, sides=8, bevel=0)
    ball(0.19, (0, 0, 0.35), mat("#4f9fc0", rough=0.6), detail=3)
    for at, size in (((0.06, -0.14, 0.42), 0.1), ((-0.1, -0.12, 0.33), 0.08), ((0.1, -0.12, 0.27), 0.075), ((-0.02, -0.05, 0.51), 0.08)):
        ball(size, at, mat("#86b65a", rough=0.9), detail=2)
    with place((0, 0, 0.35), (0, 23, 0)):
        ring(0.225, 0.014, (0, 0, 0), mat("#e0b25a", rough=0.35, metal=0.7), rot=(90, 0, 0), sides=28, tube_sides=6)


@model
def shelf_cactus():
    lathe([(0, 0), (0.11, 0), (0.14, 0.17), (0.12, 0.17), (0.11, 0.14), (0, 0.14)], m=mat("#c8693f", rough=0.95), sides=16)
    blob((0.17, 0.17, 0.34), (0, 0, 0.3), mat("#5f9a55", rough=0.95), power=2.6)
    blob((0.1, 0.1, 0.16), (0.12, 0, 0.34), mat("#6fae62", rough=0.95), power=2.4)
    ball(0.045, (0, -0.02, 0.48), mat("#ef7fa0", rough=0.9), detail=1)


@model
def shelf_boat():
    box((0.34, 0.12, 0.03), (0, 0, 0), OAK_D, base=True, bevel=0.01)
    for x in (-0.09, 0.09):
        box((0.03, 0.05, 0.07), (x, 0, 0.02), OAK_D, base=True, bevel=0)
    prism([(-0.24, 0.2), (-0.17, 0.08), (0.15, 0.08), (0.27, 0.21)], 0.13, (0, 0, 0), mat("#c8573f", rough=0.8), bevel=0.02)
    cyl(0.012, 0.42, (0, 0, 0.18), OAK, sides=6, bevel=0)
    prism([(0.02, 0.26), (0.24, 0.28), (0.02, 0.58)], 0.015, (0, 0, 0), CREAM, bevel=0)
    prism([(-0.02, 0.26), (-0.19, 0.28), (-0.02, 0.5)], 0.015, (0, 0, 0), CREAM, bevel=0)


@model
def shelf_box():
    box((0.46, 0.34, 0.26), (0, 0, 0), mat("#54608f", rough=0.95), base=True, bevel=0.02)
    box((0.48, 0.36, 0.09), (0, 0, 0.23), mat("#6b78ab", rough=0.95), base=True, bevel=0.02)
    box((0.16, 0.01, 0.08), (0, -0.175, 0.12), CREAM, bevel=0)


@model
def rug_round():
    cyl(2.6, 0.03, (0, 0, 0), mat("#d8b48a", rough=0.98), sides=48, bevel=0.012)
    ring(2.4, 0.09, (0, 0, 0.022), mat("#c8573f", rough=0.98), flat=0.16, sides=48, tube_sides=6)
    ring(1.95, 0.05, (0, 0, 0.026), mat("#3f8f88", rough=0.98), flat=0.2, sides=48, tube_sides=6)
    cyl(0.75, 0.012, (0, 0, 0.028), mat("#c8573f", rough=0.98), sides=36, bevel=0.004)
    for i in range(12):
        a = i * 30
        with place((1.35 * math.cos(math.radians(a)), 1.35 * math.sin(math.radians(a)), 0.028), (0, 0, a)):
            slab([(0.3, 0), (0, 0.13), (-0.3, 0), (0, -0.13)], 0.01, (0, 0, 0), (mat("#3f8f88", rough=0.98), mat("#f0c15e", rough=0.98))[i % 2], bevel=0)


@model
def floor_lamp():
    cyl(0.24, 0.06, (0, 0, 0), IRON_D, sides=20, bevel=0.02)
    tube([(0, 0, 0.05), (0, 0, 1.7), (0.1, 0, 1.95), (0.35, 0, 2.02)], 0.028, IRON_D, smooth_path=4, sides=8)
    lathe([(0.12, 0.3), (0.3, 0), (0.28, 0), (0.1, 0.27)], (0.42, 0, 1.68), SHADE_LIT, sides=22, cap=False)
    ball(0.12, (0.42, 0, 1.76), BULB, detail=2)
    light((0.42, 0, 1.6), "#ffc07a", 1.0, 3.6)


# --- meeting room and visitors ------------------------------------------------------------------

@model
def big_screen():
    """The studio draws the presentation on the node 'screen'."""
    for s in (-1, 1):
        box((0.16, 0.9, 0.12), (s * 2.3, 0, 0), IRON_D, base=True, bevel=0.03)
        box((0.16, 0.16, 1.2), (s * 2.3, 0.08, 0.05), IRON, base=True, bevel=0.03)
    box((6.0, 0.22, 3.3), (0, 0, 0.95), IRON_D, base=True, bevel=0.07)
    box((5.86, 0.05, 3.16), (0, -0.1, 1.02), DARK, base=True, bevel=0.03)
    with node("screen", (0, -0.13, 2.6)):
        quad(5.6, 2.9, (0, -0.135, 2.6), mat("#0c1622", name="screen"))
    for s in (-1, 1):
        box((0.42, 0.42, 1.5), (s * 3.35, 0, 0), DARK, base=True, bevel=0.05)
        for z, r in ((0.5, 0.15), (1.05, 0.11)):
            cyl(r, 0.04, (s * 3.35, -0.2, z), IRON, rot=(90, 0, 0), sides=18, bevel=0.01)
            ball(r * 0.55, (s * 3.35, -0.215, z), STEEL, scale=(1, 0.4, 1), detail=2)


@model
def podium():
    box((0.8, 0.5, 0.95), (0, 0, 0), OAK, base=True, bevel=0.04, taper=0.86)
    box((0.92, 0.62, 0.07), (0, -0.02, 0.98), OAK_L, bevel=0.025, rot=(12, 0, 0))
    ball(0.16, (0, -0.24, 0.55), mat("#ffb45e", glow=1.2), scale=(1, 0.2, 1), detail=2)
    tube([(0.2, -0.05, 1.0), (0.2, 0.02, 1.2), (0.12, 0.1, 1.28)], 0.014, DARK, sides=6)
    ball(0.045, (0.11, 0.11, 1.29), DARK, detail=1)


@model
def meeting_bench():
    blob((2.3, 0.62, 0.2), (0, 0, 0.36), CORAL, power=6, detail=24)
    box((2.1, 0.46, 0.08), (0, 0, 0.24), OAK_D, bevel=0.02)
    for s in (-1, 1):
        box((0.1, 0.44, 0.25), (s * 0.85, 0, 0), OAK_D, base=True, bevel=0.02)


@model
def visitor_desk():
    grey = mat("#8d8a9c", rough=0.75)
    light_grey = mat("#b9b6c4", rough=0.75)
    box((1.7, 0.85, 0.07), (0, 0, 0.705), light_grey, bevel=0.025)
    for s in (-1, 1):
        box((0.08, 0.7, 0.67), (s * 0.76, 0, 0), grey, base=True, bevel=0.02)
    box((1.45, 0.05, 0.4), (0, 0.32, 0.45), grey, bevel=0.02)
    box((0.07, 0.05, 0.25), (0, 0.22, 0.74), DARK, base=True, bevel=0.015)
    cyl(0.15, 0.025, (0, 0.18, 0.74), DARK, bevel=0.01, sides=20)
    with place((0, 0.17, 0), (0, 0, VIEW)):
        box((0.92, 0.07, 0.56), (0, 0, 1.2), DARK, bevel=0.03)
        with node("screen", (0, -0.039, 1.2)):
            quad(0.83, 0.47, (0, -0.039, 1.2), mat("#0c1622", name="screen"))
    box((0.54, 0.19, 0.03), (0, -0.24, 0.755), DARK, bevel=0.012)
    box((0.48, 0.13, 0.02), (0, -0.24, 0.772), light_grey, bevel=0.006)
    cyl(0.05, 0.11, (-0.52, -0.15, 0.74), CREAM, sides=14, bevel=0.012)
    # a desk lamp
    cyl(0.1, 0.03, (0.62, 0.2, 0.74), IRON_D, sides=16, bevel=0.01)
    tube([(0.62, 0.2, 0.76), (0.7, 0.25, 1.1), (0.52, 0.1, 1.28)], 0.018, IRON_D, sides=8)
    lathe([(0.03, 0.12), (0.13, 0), (0.11, 0), (0.02, 0.09)], (0.5, 0.08, 1.16), MUSTARD, sides=14, cap=False)
    ball(0.055, (0.5, 0.08, 1.17), BULB, detail=2)
    light((0.45, -0.1, 1), "#ffc07a", 0.35, 2)


@model
def visitor_chair():
    grey = mat("#5b5870", rough=0.85)
    ring(0.25, 0.028, (0, 0, 0.04), DARK, flat=0.8, sides=18, tube_sides=6)
    cyl(0.04, 0.38, (0, 0, 0.03), STEEL, sides=8, bevel=0)
    box((0.5, 0.06, 0.04), (0, 0, 0.05), DARK, bevel=0.01)
    box((0.06, 0.5, 0.04), (0, 0, 0.05), DARK, bevel=0.01)
    blob((0.56, 0.54, 0.12), (0, 0, 0.4), grey, power=5, detail=18)
    box((0.07, 0.05, 0.3), (0, 0.26, 0.42), DARK, base=True, bevel=0.015)
    blob((0.52, 0.12, 0.42), (0, 0.29, 0.82), grey, power=4.5, detail=18)


@model
def folding_desk():
    """For sessions that find no free desk."""
    box((1.25, 0.72, 0.05), (0, 0, 0.715), OAK_L, bevel=0.018)
    for s in (-1, 1):
        tube([(s * 0.52, -0.3, 0.02), (s * 0.52, 0.28, 0.69)], 0.022, STEEL, sides=8)
        tube([(s * 0.52, 0.3, 0.02), (s * 0.52, -0.28, 0.69)], 0.022, STEEL, sides=8)
    box((0.46, 0.3, 0.02), (0, -0.16, 0.75), DARK, bevel=0.006)
    with place((0, 0.02, 0.76), (0, 0, VIEW)), place((0, 0, 0), (-14, 0, 0)):
        box((0.48, 0.022, 0.32), (0, 0, 0.16), DARK, bevel=0.01)
        with node("screen", (0, -0.013, 0.16)):
            quad(0.43, 0.27, (0, -0.0135, 0.16), mat("#0c1622", name="screen"))


@model
def folding_chair():
    box((0.46, 0.44, 0.05), (0, 0, 0.435), CORAL, bevel=0.02)
    box((0.46, 0.05, 0.26), (0, 0.27, 0.82), CORAL, bevel=0.02, rot=(-8, 0, 0))
    for s in (-1, 1):
        tube([(s * 0.21, -0.24, 0.01), (s * 0.21, 0.29, 0.95)], 0.02, STEEL, sides=8)
        tube([(s * 0.17, 0.26, 0.01), (s * 0.17, -0.16, 0.42)], 0.02, STEEL, sides=8)


@model
def stand():
    """The base and glass bell of one tiny archived room. The room's prop stands on it."""
    slab([(0.3 * math.cos(math.radians(30 + 60 * i)), 0.3 * math.sin(math.radians(30 + 60 * i))) for i in range(6)], 0.06, (0, 0, 0), IRON_D, bevel=0.012)
    slab([(0.26 * math.cos(math.radians(30 + 60 * i)), 0.26 * math.sin(math.radians(30 + 60 * i))) for i in range(6)], 0.02, (0, 0, 0.055), mat("#7aa7ff", name="project"), bevel=0.005)


# --- outside ------------------------------------------------------------------------------------

@model
def tree_out():
    tube([(0, 0, 0), (0.08, 0, 1.0), (0, 0, 1.9)], 0.18, OAK_D, r2=0.11, smooth_path=3)
    for i, (x, y, z, s) in enumerate(((0, 0, 3.0, 1.25), (0.75, 0.2, 2.4, 0.8), (-0.75, -0.2, 2.45, 0.85), (0.1, -0.7, 2.3, 0.7))):
        rock((s * 2, s * 2, s * 1.75), (x, y, z), (LEAF, LEAF_L, LEAF_D, LEAF)[i], seed=i + 11, rough=0.13, detail=3, base=False)


@model
def pine_out():
    cyl(0.16, 0.8, (0, 0, 0), OAK_D, sides=8, bevel=0)
    for i in range(4):
        cyl(1.25 - i * 0.27, 1.25, (0, 0, 0.6 + i * 0.75), (LEAF_D, mat("#377a40", rough=0.85))[i % 2], r2=0.06, sides=9, bevel=0, smooth=0)


@model
def bush():
    for i, (x, y, s) in enumerate(((0, 0, 0.8), (0.6, 0.1, 0.55), (-0.55, -0.05, 0.6))):
        rock((s * 1.9, s * 1.7, s * 1.5), (x, y, 0), (LEAF_D, LEAF, LEAF_L)[i], seed=i + 21, rough=0.14, detail=2)


@model
def flowers():
    for i, (x, y, h, c) in enumerate(((0, 0, 0.42, CORAL), (0.34, 0.12, 0.34, CREAM), (-0.3, 0.16, 0.38, MUSTARD), (0.12, -0.3, 0.3, CREAM), (-0.22, -0.24, 0.36, CORAL))):
        cyl(0.025, h, (x, y, 0), LEAF_D, sides=4, bevel=0)
        cyl(0.13, 0.05, (x, y, h), c, sides=6, bevel=0)
        cyl(0.05, 0.08, (x, y, h), MUSTARD if c is not MUSTARD else CLAY, sides=6, bevel=0)
    for i in range(4):
        rock((0.36, 0.3, 0.2), (math.cos(i * 1.6) * 0.26, math.sin(i * 1.6) * 0.24, 0), (LEAF, LEAF_D)[i % 2], seed=i + 41, detail=1)


@model
def stones():
    for i, (x, y, s) in enumerate(((0, 0, 0.55), (0.52, 0.16, 0.34), (-0.36, 0.3, 0.26))):
        rock((s * 1.3, s * 1.1, s * 0.9), (x, y, 0), (STONE, mat("#948a99", rough=0.85), STONE)[i], seed=i + 61, rough=0.12, detail=2)


@model
def lantern_out():
    cyl(0.17, 0.08, (0, 0, 0), STONE, sides=10, bevel=0.02)
    cyl(0.045, 1.0, (0, 0, 0.05), IRON_D, sides=8, bevel=0)
    box((0.26, 0.26, 0.04), (0, 0, 1.05), IRON_D, bevel=0.01)
    ball(0.12, (0, 0, 1.2), BULB, detail=2)
    for x in (-1, 1):
        for y in (-1, 1):
            box((0.025, 0.025, 0.28), (x * 0.105, y * 0.105, 1.06), IRON, base=True, bevel=0)
    cyl(0.23, 0.16, (0, 0, 1.34), IRON_D, sides=4, r2=0.03, bevel=0, rot=(0, 0, 45))
    light((0, 0, 1.0), "#ffb45e", 0.75, 3.6)


# --- what agents hold ---------------------------------------------------------------------------
# The origin is the middle of the hand for small things, and the middle between both hands for big ones.

@model
def held_mug():
    # bright, because many outfits are pale
    cyl(0.1, 0.2, (0, -0.11, -0.06), CORAL, sides=16, bevel=0.02)
    ring(0.098, 0.012, (0, -0.11, 0.09), CREAM, sides=16, tube_sides=6)
    cyl(0.082, 0.01, (0, -0.11, 0.135), mat("#5a3a26", rough=0.5), sides=14, bevel=0)
    ring(0.055, 0.02, (0, -0.02, 0.04), CORAL, rot=(0, 90, 0), sides=12, tube_sides=6)


@model
def held_phone():
    box((0.12, 0.025, 0.23), (0, -0.1, 0.06), DARK, bevel=0.012, rot=(-20, 0, 0))
    box((0.1, 0.006, 0.18), (0, -0.115, 0.063), mat("#7fd8ff", glow=1.5), bevel=0, rot=(-20, 0, 0))


@model
def held_folder():
    box((0.42, 0.06, 0.32), (0, -0.02, 0.07), MUSTARD, bevel=0.015)
    box((0.38, 0.045, 0.32), (0, -0.02, 0.1), CREAM, bevel=0.008)
    box((0.14, 0.062, 0.06), (-0.12, -0.02, 0.235), MUSTARD, bevel=0.012)


@model
def held_sign():
    box((0.95, 0.07, 0.72), (0, -0.02, 0.28), mat("#ffd23f", rough=0.7, glow=0.25), bevel=0.04)
    q = mat("#2e2a38", rough=0.7)
    tube([(-0.13, -0.075, 0.42), (-0.08, -0.075, 0.52), (0.06, -0.075, 0.53), (0.13, -0.075, 0.42), (0.08, -0.075, 0.32), (0.0, -0.075, 0.26), (0, -0.075, 0.18)], 0.045, q, smooth_path=4, sides=8)
    ball(0.055, (0, -0.075, 0.07), q, detail=2)


@model
def held_marker():
    cyl(0.038, 0.28, (0, -0.06, -0.02), CORAL, rot=(70, 0, 0), sides=10, bevel=0.008)
    cyl(0.024, 0.06, (0, -0.32, 0.075), DARK, rot=(70, 0, 0), sides=8, bevel=0)


@model
def held_book():
    for s in (-1, 1):
        with place((0, 0, 0), (0, s * -14, 0)):
            box((0.24, 0.36, 0.03), (s * 0.12, 0, 0), TEAL, bevel=0.01)
            box((0.215, 0.33, 0.035), (s * 0.112, 0, 0.022), CREAM, bevel=0.008)


@model
def held_box():
    card = mat("#c79a68", rough=0.95)
    box((0.62, 0.42, 0.02), (0, 0, 0.01), card, bevel=0)
    for s in (-1, 1):
        box((0.025, 0.42, 0.28), (s * 0.3, 0, 0.14), card, bevel=0.006)
        box((0.62, 0.025, 0.28), (0, s * 0.2, 0.14), card, bevel=0.006)
        box((0.025, 0.4, 0.16), (s * 0.37, 0, 0.32), card, bevel=0.006, rot=(0, s * 55, 0))
    for i in range(4):
        box((0.4, 0.03, 0.26), (0.02 * i, -0.1 + i * 0.07, 0.22), (CREAM, MUSTARD, CREAM, TEAL)[i], bevel=0.005, rot=(-8, 0, 4 * i))


@model
def held_paddle():
    cyl(0.14, 0.03, (0, -0.02, 0.14), CORAL, rot=(90, 0, 0), sides=18, bevel=0.01, base=False)
    box((0.045, 0.035, 0.16), (0, -0.02, -0.02), OAK_L, bevel=0.01)


build(os.path.join(HERE, "..", "models"))
