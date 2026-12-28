"""Pixel Reef: a shy giant octopus in a shell, sea creatures at clam laptops, and a coral garden that grows."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: lilac shells, coral, sand and deep sea green, with one gold ----------------------
CORAL = mat("#ee6553", rough=0.7)
CORAL_D = mat("#c4464a", rough=0.75)
CORAL_L = mat("#ff9a80", rough=0.7)
PINK = mat("#f59bb0", rough=0.75)
VIOLET = mat("#7a5bb8", rough=0.7)
LILAC = mat("#b597e0", rough=0.6)
CREAM = mat("#f6e8cf", rough=0.65)
PEARL = mat("#fbf1e6", rough=0.3, metal=0.1)
SHELL_IN = mat("#ffc9c4", rough=0.5, glow=0.08)
SAND = mat("#e3c48f", rough=0.95)
SAND_D = mat("#cba56c", rough=0.95)
SHALLOW = mat("#a3bf9d", rough=0.95)
RIPPLE = mat("#d3b27d", rough=0.95)
DEEP = mat("#164c5c", rough=0.65)
TEAL = mat("#1f828c", rough=0.65)
AQUA = mat("#86d9ce", rough=0.7)
SPONGE = mat("#f0b435", rough=0.9)
SPONGE_D = mat("#b8742a", rough=0.95)
GOLD = mat("#f2b63e", rough=0.32, metal=0.5)
KELP = mat("#3f8d4e", rough=0.85)
KELP_L = mat("#7dbb4f", rough=0.85)
WOOD = mat("#94613f", rough=0.8)
WOOD_D = mat("#6a4230", rough=0.85)
WOOD_L = mat("#c08d5c", rough=0.8)
ROCK = mat("#7a93a6", rough=0.95)
ROCK_D = mat("#5d7690", rough=0.95)
INK = mat("#1f2536", rough=0.4)
WHITE = mat("#fdf8f0", rough=0.4)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
GLOW_AQUA = mat("#4fdcd0", glow=0.7)
GLOW_PEARL = mat("#ffe2a8", glow=1.5)
GLOW_PINK = mat("#ff7f92", glow=0.45)

HEART = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."]
FISH = ["...XXX...X", ".XXXXXX.XX", "XX.XXXXXXX", "XXXXXXXXXX", ".XXXXXX.XX", "...XXX...X"]


# --- small things of the sea -----------------------------------------------------------------------

def pixels(rows, s, at, m, depth=0.02):
    """A picture of small cubes, seen from the front."""
    w, h = len(rows[0]), len(rows)
    with place(at):
        for r, row in enumerate(rows):
            for c, ch in enumerate(row):
                if ch != ".":
                    box((s * 1.0, depth, s * 1.0), ((c - (w - 1) / 2) * s, 0, ((h - 1) / 2 - r) * s), m, bevel=0)


def star_points(r, inner=0.46, turn=90, n=5):
    pts = []
    for i in range(n * 2):
        a = math.radians(turn + i * 180 / n)
        q = r if i % 2 == 0 else r * inner
        pts.append((q * math.cos(a), q * math.sin(a)))
    return pts


def starfish(at, r, m, rot=(0, 0, 0), h=None):
    """A soft starfish lying on something."""
    h = h or r * 0.34
    with place(at, rot):
        slab(curve(star_points(r), 3, True), h, (0, 0, 0), m, bevel=h * 0.45, seg=2)
        ball(r * 0.4, (0, 0, h * 0.7), m, squash=(0.4, 0.5), detail=2)


def shell_edge(phi, R, sx, wave, n, spread):
    k = 1 + wave * math.cos(phi / spread * n * pi)
    return (R * sx * math.sin(phi) * k, R + R * math.cos(phi) * k)


def scallop(R, D, out, inn, side=1, sx=1.15, n=9, spread=150, wave=0.035, amp=0.05, rim=0.045, rim_m=None, per=4, nu=8, thick=0.05):
    """One half of a shell. It stands on its hinge at (0, 0, 0) and bulges to the back (side=1) or the front (-1)."""
    sp = math.radians(spread)

    def fn_at(shift, shrink):
        def fn(u, v):
            u = 0.01 + 0.99 * u
            phi = (v * 2 - 1) * sp * side
            ex, ez = shell_edge(phi, R, sx, wave, n, sp)
            x, z = ex * u, ez * u
            rho2 = min(1.0, (x / sx / R) ** 2 + ((z - R) / R) ** 2)
            x, z = x * shrink, z * shrink + R * (1 - shrink)
            d = D * (1 - rho2) ** 0.7
            return (x, side * (d + amp * u * math.cos(phi / sp * n * pi) - shift), z)
        return fn
    nv = n * per
    sheet(fn_at(0, 1.0), nu, nv, out, thick=thick * 0.4)
    sheet(fn_at(thick, 1 - rim / R * 0.8), nu, nv, inn, thick=thick * 0.3)
    edge = [(0, 0, 0.04)]
    fine = nv + nv // 2
    for i in range(fine + 1):
        phi = (i / fine * 2 - 1) * sp
        x, z = shell_edge(phi, R, sx, wave, n, sp)
        edge.append((x, side * (amp * math.cos(phi / sp * n * pi) - thick / 2), z))
    tube(edge + edge[:1], rim, rim_m or inn, sides=6)


def branch_coral(at, h, m, tip=None, seed=1, n=5, r=0.055, spread=34, rot=0):
    """A coral with thick round branches."""
    rnd = random.Random(seed)
    tip = tip or m
    with place(at, (0, 0, rot), h):
        r = r / h if h < 0.5 else r
        r = min(r, 0.13)
        tube([(0, 0, -0.03), (0.01, 0, 0.2), (0, 0.01, 0.42)], r * 1.5, m, r2=r * 1.25, sides=8)
        for i in range(n):
            a = 2 * pi * i / n + rnd.uniform(-0.3, 0.3)
            s = math.radians(spread * rnd.uniform(0.75, 1.25))
            z0 = 0.16 + 0.24 * (i % 3) / 2
            ln = rnd.uniform(0.45, 0.6)
            d = Vector((math.cos(a) * math.sin(s), math.sin(a) * math.sin(s), math.cos(s)))
            p0 = Vector((0, 0, z0))
            p1 = p0 + d * ln * 0.5 + Vector((0, 0, -0.02))
            p2 = p0 + d * ln * 0.95 + Vector((0, 0, 0.1))
            tube([p0, p1, p2], r * 1.05, m, r2=r * 0.8, sides=7)
            ball(r * 1.0, p2, tip, detail=1)
            q = p1 + Vector((-d.y, d.x, 0)) * 0.17 * (1 if i % 2 else -1) + Vector((0, 0, 0.17))
            tube([p1, q], r * 0.85, m, r2=r * 0.7, sides=6)
            ball(r * 0.88, q, tip, detail=1)
        ball(r * 1.3, (0, 0.01, 0.46), tip, detail=1)


def brain_coral(at, r, m, m2, rot=0):
    """A round coral with winding ridges."""
    with place(at, (0, 0, rot), r):
        ball(1, (0, 0, 0.1), m, squash=(0.2, 0.78), detail=3)
        for k in range(4):
            a0 = k * 45
            pts = []
            for i in range(11):
                t = math.radians(12 + i * 15.6)
                w = 0.17 * math.sin(i * 1.9 + k)
                x, y, z = math.cos(t), w, math.sin(t) * 0.8 + 0.1
                pts.append((x * 1.0, y, z))
            with place(rot=(0, 0, a0)):
                tube(pts, 0.075, m2, sides=5)


def table_coral(at, r, h, m, m2, sx=1.0, sy=1.0):
    """A flat coral like a mushroom: thin foot, wide plate."""
    with place(at, scale=(sx, sy, 1)):
        lathe([(0, 0), (r * 0.42, 0), (r * 0.2, h * 0.3), (r * 0.2, h * 0.55), (r * 0.75, h * 0.86), (r, h * 0.93), (r * 0.97, h), (0, h)], m=m, sides=30,
              bend=lambda x, y, z: (x * (1 + 0.06 * math.sin(5 * math.atan2(y, x))), y * (1 + 0.06 * math.sin(5 * math.atan2(y, x))), z))


def knobs(at, r, m, n=9, seed=2, k=0.12):
    rnd = random.Random(seed)
    for i in range(n):
        a = i * 2.4
        q = r * 0.85 * math.sqrt((i + 0.5) / n)
        ball(r * k * rnd.uniform(0.8, 1.2), (at[0] + q * math.cos(a), at[1] + q * math.sin(a), at[2]), m, scale=(1, 1, 1.3), detail=1)


def fan_coral(at, s, m, m2, rot=0):
    """A sea fan: a flat round leaf with branching ribs."""
    out = [(-0.05, 0), (0.05, 0), (0.09, 0.2), (0.3, 0.27), (0.5, 0.45), (0.55, 0.7), (0.44, 0.9), (0.24, 0.98), (0.08, 1.06), (-0.12, 1.0), (-0.36, 0.96), (-0.5, 0.75), (-0.5, 0.5), (-0.32, 0.3), (-0.09, 0.2)]
    with place(at, (0, 0, rot), s):
        prism(curve(out, 2, True), 0.045, (0, 0, 0), m, bevel=0.015, seg=1)
        for x, z in ((0.38, 0.62), (0.2, 0.86), (-0.06, 0.92), (-0.3, 0.82), (-0.38, 0.55)):
            tube([(0, 0, 0.05), (x * 0.35, 0, z * 0.5), (x, 0, z)], 0.05, m2, r2=0.036, sides=6)


def anemone(at, r, h, m, m2, n=11, ln=0.3, seed=1):
    """A soft foot with a crown of finger tentacles."""
    rnd = random.Random(seed)
    with place(at):
        lathe([(0, 0), (r * 0.95, 0), (r * 0.7, h * 0.45), (r, h * 0.92), (r * 0.8, h), (0, h * 0.95)], m=m, sides=16)
        for ringn, (q, count, tilt) in enumerate(((r * 0.85, n, 34), (r * 0.42, max(4, n // 2), 14))):
            for i in range(count):
                a = 360 / count * i + ringn * 17 + rnd.uniform(-6, 6)
                k = ln * rnd.uniform(0.85, 1.15)
                with place((0, 0, h * 0.9), (0, 0, a)), place((q, 0, 0), (0, tilt, 0)):
                    tube([(0, 0, 0), (0.02, 0, k * 0.55), (-0.01, 0, k)], ln * 0.15, m2, r2=ln * 0.12, sides=6)
                    ball(ln * 0.17, (-0.01, 0, k), m2, detail=1)


def tube_sponge(at, r, h, m, hole, rot=(0, 0, 0), sides=14):
    """A chimney with a round lip and a dark hole."""
    with place(at, rot):
        lathe([(0, 0), (r * 0.82, 0), (r * 0.9, h * 0.4), (r, h * 0.9), (r * 0.98, h), (r * 0.8, h + r * 0.12), (r * 0.6, h), (r * 0.56, h - r * 0.45), (0, h - r * 0.45)], m=m, sides=sides, cap=False)
        cyl(r * 0.58, 0.02, (0, 0, h - r * 0.4), hole, bevel=0, sides=sides)


def blade(h, w, m, sway=0.12, phase=0.0, twist=0.5):
    """One leaf of kelp, standing at (0, 0, 0)."""
    def fn(u, v):
        ww = w * (0.45 + 0.75 * math.sin(pi * min(1, v * 0.92 + 0.08))) * (1 + 0.2 * math.sin(v * 24 + phase)) * (1 - v ** 5 * 0.7)
        x = (u - 0.5) * ww
        c, s = math.cos(v * twist * 2 + phase), math.sin(v * twist * 2 + phase)
        off = sway * math.sin(v * 5 + phase) * (0.3 + v)
        return (x * c + off, x * s + sway * 0.6 * math.cos(v * 4 + phase) * v, v * h)
    sheet(fn, 2, 13, m, thick=0.03)


def fish(at, s, m, m2, rot=(0, 0, 0)):
    """A round little fish that looks to +x, about s long."""
    with place(at, rot, s):
        ball(0.4, (0.06, 0, 0), m, scale=(1.05, 0.5, 0.82), detail=3)
        ball(0.4, (0.04, 0, 0), m2, scale=(0.26, 0.54, 0.86), detail=2)
        prism([(-0.28, 0.05), (-0.54, 0.27), (-0.63, 0.2), (-0.54, 0), (-0.63, -0.2), (-0.54, -0.27), (-0.28, -0.05)], 0.1, (0, 0, 0), m2, bevel=0.02, seg=1)
        prism([(-0.16, 0.26), (0.14, 0.3), (-0.04, 0.46), (-0.2, 0.42)], 0.08, (0, 0, 0), m2, bevel=0.02, seg=1)
        for k in (-1, 1):
            ball(0.09, (0.3, k * 0.135, 0.07), WHITE, scale=(0.9, 0.6, 1), detail=1)
            ball(0.055, (0.325, k * 0.17, 0.07), INK, scale=(0.9, 0.6, 1), detail=1)


def patch(R, seed, m, h=0.012, sy=0.8, n=11, rough=0.13):
    rnd = random.Random(seed)
    pts = []
    for i in range(n):
        a = 2 * pi * i / n
        q = R * (1 + rnd.uniform(-rough, rough))
        pts.append((q * math.cos(a), q * math.sin(a) * sy))
    slab(curve(pts, 7, True), h, (0, 0, 0), m, bevel=0)


# --- furniture -----------------------------------------------------------------------------------

def coral_leg(x, y, h, m, lean, seed):
    """A branching coral that carries a table."""
    lathe([(0, 0), (0.13, 0), (0.12, 0.05), (0.075, 0.12), (0, 0.12)], (x, y, 0), m, sides=12)
    tube([(x, y, 0.04), (x - lean * 0.02, y, h * 0.4), (x + lean * 0.03, y, h)], 0.07, m, r2=0.06, sides=9, smooth_path=2)
    for dx, dy, z0 in ((lean * 0.16, 0.05, 0.3), (-lean * 0.17, 0.0, 0.42), (0.02, 0.15, 0.36), (0, -0.15, 0.44)):
        tube([(x, y, h * z0), (x + dx * 0.8, y + dy * 0.8, h * (z0 + 0.25)), (x + dx, y + dy, h)], 0.045, m, sides=7, smooth_path=2)


@model
def desk():
    # a sand-coloured stone slab on two corals
    out = curve([(-0.93, -0.3), (-0.86, -0.46), (-0.4, -0.48), (0, -0.46), (0.42, -0.49), (0.86, -0.46), (0.94, -0.28), (0.92, 0.1), (0.95, 0.32), (0.82, 0.47), (0.3, 0.46), (-0.2, 0.48), (-0.8, 0.47), (-0.95, 0.3), (-0.92, 0.0)], 2, True)
    slab(out, 0.075, (0, 0, 0.665), CREAM, bevel=0.028)
    slab([(x * 0.94, y * 0.92) for x, y in out], 0.05, (0, 0, 0.625), SAND_D, bevel=0.015)
    for s in (-1, 1):
        coral_leg(s * 0.66, 0.0, 0.64, CORAL, s, 1)
    # the lower shell is the keyboard
    with place((0, -0.2, 0.735)):
        slab(curve([(-0.32, 0.17), (-0.42, 0.0), (-0.36, -0.13), (-0.2, -0.19), (0, -0.21), (0.2, -0.19), (0.36, -0.13), (0.42, 0.0), (0.32, 0.17)], 3, True), 0.035, (0, 0, 0), LILAC, bevel=0.014)
    for r in range(3):
        for c in range(9 - (r == 0) * 2):
            n = 9 - (r == 0) * 2
            box((0.055, 0.045, 0.02), ((c - (n - 1) / 2) * 0.064, -0.31 + r * 0.062, 0.776), CREAM if (r + c) % 4 else CORAL_L, bevel=0)
    # the upper shell is the monitor
    with to_viewer(0, 0.2):
        cyl(0.055, 0.5, (0, 0.2, 0.78), GOLD, rot=(0, 90, 0), base=False, sides=12, bevel=0.015)
        with place((0, 0.2, 0.76)):
            scallop(0.47, 0.15, VIOLET, LILAC, sx=1.2, n=9, wave=0.045, amp=0.018, rim=0.03, rim_m=LILAC, per=4, nu=5, thick=0.03)
        box((0.84, 0.05, 0.52), (0, 0.215, 1.215), DEEP, bevel=0.03)
        with node("screen", (0, 0.187, 1.215)):
            quad(0.77, 0.45, (0, 0.187, 1.215), SCREEN)
    # a pearl for a mouse, a cup, a starfish and a small coral in a pot
    ball(0.055, (0.52, -0.24, 0.765), PEARL, detail=2)
    starfish((-0.66, -0.2, 0.74), 0.12, CORAL, (0, 0, 20))
    with place((-0.7, 0.2, 0.74)):
        lathe([(0, 0), (0.06, 0), (0.075, 0.05), (0.07, 0.13), (0.055, 0.13), (0.055, 0.1), (0, 0.1)], m=TEAL, sides=14, cap=False)
        ring(0.04, 0.014, (-0.085, 0, 0.07), TEAL, rot=(90, 0, 0), sides=12, tube_sides=6)
    with place((0.74, 0.14, 0.74)):
        lathe([(0, 0), (0.07, 0), (0.115, 0.07), (0.1, 0.13), (0, 0.13)], m=TEAL, sides=14)
        branch_coral((0, 0, 0.12), 0.32, SPONGE, seed=4, n=4, r=0.03)


@model
def chair():
    # an anemone: the long fingers behind are the backrest
    lathe([(0, 0), (0.33, 0), (0.35, 0.03), (0.27, 0.09), (0.2, 0.2), (0.24, 0.3), (0.36, 0.38), (0.3, 0.42), (0, 0.42)], m=VIOLET, sides=22)
    blob((0.64, 0.6, 0.13), (0, 0, 0.395), LILAC, power=4, detail=20)
    for i in range(16):
        a = -90 + i * 22.5
        back = max(0.0, math.sin(math.radians(a)))
        ln = 0.1 + 0.36 * back ** 0.6
        with place((0, 0, 0.38), (0, 0, a)), place((0.34, 0, 0), (0, 14 - 6 * back, 0)):
            tube([(0, 0, -0.03), (0.02, 0, ln * 0.6), (0.0, 0, ln)], 0.05, VIOLET, r2=0.042, sides=7)
            ball(0.056, (0.0, 0, ln), SPONGE if i % 2 else PINK, detail=2)


@model
def helper_desk():
    # a table coral with a small clam, and a sponge to sit on
    table_coral((0, 0.2, 0), 0.4, 0.44, CORAL_L, CORAL, 1.05, 0.72)
    slab(curve([(-0.2, 0.1), (-0.24, 0.0), (-0.14, -0.1), (0.14, -0.1), (0.24, 0.0), (0.2, 0.1)], 3, True), 0.022, (0, 0.09, 0.438), LILAC, bevel=0.008)
    for r in range(2):
        for c in range(6):
            box((0.045, 0.04, 0.012), ((c - 2.5) * 0.055, 0.055 + r * 0.055, 0.465), CREAM, bevel=0)
    with place((0, 0.28, 0.455), (0, 0, VIEW)), place((0, 0, 0), (-12, 0, 0)):
        scallop(0.21, 0.06, VIOLET, LILAC, sx=1.32, n=7, wave=0.05, amp=0.01, rim=0.02, rim_m=LILAC, per=4, nu=4, thick=0.015)
        box((0.4, 0.03, 0.26), (0, -0.0, 0.195), DEEP, bevel=0.012)
        with node("screen", (0, -0.018, 0.195)):
            quad(0.36, 0.22, (0, -0.018, 0.195), SCREEN)
    lathe([(0, 0), (0.17, 0), (0.2, 0.06), (0.185, 0.15), (0.2, 0.22), (0.16, 0.27), (0, 0.27)], (0, -0.35, 0), SPONGE, sides=16)
    for a, z, r in ((20, 0.12, 0.035), (80, 0.2, 0.028), (140, 0.1, 0.035), (200, 0.17, 0.03), (260, 0.11, 0.035), (320, 0.19, 0.03)):
        t = math.radians(a)
        ball(r, (0.188 * math.cos(t), -0.35 + 0.188 * math.sin(t), z), SPONGE_D, detail=1)


def bottle(at, m, rot=(0, 0, 0), s=1.0):
    """A letter in a bottle."""
    with place(at, rot, s):
        lathe([(0, 0), (0.075, 0), (0.085, 0.03), (0.085, 0.22), (0.035, 0.31), (0.035, 0.38), (0.045, 0.39), (0.045, 0.42), (0, 0.42)], m=m, sides=12)
        cyl(0.03, 0.06, (0, 0, 0.41), WOOD_L, sides=8, bevel=0.008)
        cyl(0.089, 0.1, (0, 0, 0.07), CREAM, sides=12, bevel=0.004)


@model
def cabinet():
    # a treasure chest whose drawers are full of maps
    w = 1.36
    box((w, 0.56, 1.02), (0, -0.05, 0.08), WOOD, base=True, bevel=0.03)
    box((w + 0.08, 0.64, 0.12), (0, -0.05, 0), WOOD_D, base=True, bevel=0.025)
    box((w + 0.08, 0.64, 0.09), (0, -0.05, 1.06), GOLD, base=True, bevel=0.022)
    for s in (-1, 1):
        for y in (-0.3, 0.2):
            box((0.12, 0.12, 1.0), (s * (w / 2 - 0.02), y, 0.1), GOLD, base=True, bevel=0.02)
        for k in range(3):
            box((0.03, 0.4, 0.27), (s * w / 2, -0.05, 0.28 + k * 0.31), WOOD_L if k != 1 else WOOD_D, bevel=0.012)

    def front(x, z, ww, hh):
        box((ww, 0.05, hh), (x, -0.335, z), WOOD_L, bevel=0.018)
        box((ww - 0.09, 0.03, hh - 0.09), (x, -0.355, z), WOOD, bevel=0.01)
    for i in range(2):
        for s in (-1, 1):
            front(s * 0.28, 0.27 + i * 0.27, 0.53, 0.24)
            ball(0.036, (s * 0.28, -0.385, 0.27 + i * 0.27), PEARL, detail=2)
    with node("drawer", (0, -0.33, 0.9)):
        front(0, 0.885, 1.1, 0.33)
        prism([(-0.09, 0.1), (0.09, 0.1), (0.09, 0), (0, -0.12), (-0.09, 0)], 0.05, (0, -0.375, 0.89), GOLD, bevel=0.012)
        cyl(0.024, 0.02, (0, -0.4, 0.91), INK, rot=(90, 0, 0), sides=10, bevel=0)
        for s in (-1, 1):
            ball(0.04, (s * 0.36, -0.385, 0.885), PEARL, detail=2)
        box((1.02, 0.42, 0.03), (0, -0.12, 0.75), WOOD_D, bevel=0)
        for s in (-1, 1):
            box((0.03, 0.42, 0.22), (s * 0.5, -0.12, 0.85), WOOD_L, bevel=0)
        for k in range(5):
            cyl(0.045, 0.36, (-0.36 + k * 0.18, 0.06, 0.86 + 0.03 * (k % 2)), [CREAM, AQUA, CREAM, CORAL_L, CREAM][k], rot=(90, 0, 0), sides=10, bevel=0.006)
    # the open lid, a half barrel that leans back
    with place((0, 0.21, 1.15), (-72, 0, 0)):
        def lid(r):
            def fn(u, v):
                a = pi * v
                return ((u - 0.5) * (w + 0.04), -0.26 + r * math.cos(a), r * 1.0 * math.sin(a))
            return fn
        sheet(lid(0.28), 1, 12, WOOD, thick=0.04)
        sheet(lid(0.225), 1, 12, VIOLET, thick=0.015)
        half = [(-0.28, 0)] + [(0.28 * math.cos(math.radians(180 - i * 15)), 0.28 * math.sin(math.radians(180 - i * 15))) for i in range(13)]
        for s in (-1, 1):
            with place((s * (w / 2), -0.26, 0), (0, 0, 90)):
                prism(half[1:], 0.07, (0, 0, 0), WOOD_L, bevel=0.012, seg=1)
        for x in (-0.68, 0, 0.68):
            pts = [(x, -0.26 + 0.29 * math.cos(math.radians(i * 15)), 0.29 * math.sin(math.radians(i * 15))) for i in range(13)]
            tube(pts, 0.045, GOLD, sides=6)
    # the treasure: gold, letters in bottles, a heart and a shell
    ball(0.5, (0, -0.06, 1.1), GOLD, scale=(1.22, 0.48, 0.34), detail=3)
    rnd = random.Random(6)
    for i in range(13):
        x, y = rnd.uniform(-0.55, 0.55), rnd.uniform(-0.25, 0.05)
        cyl(0.07, 0.025, (x, y, 1.13 + 0.15 * (1 - (x / 0.62) ** 2) * (1 - (y + 0.06) ** 2 * 9)), GOLD, rot=(rnd.uniform(-40, 40), rnd.uniform(-40, 40), 0), sides=10, bevel=0)
    bottle((-0.42, 0.02, 1.17), TEAL, (-8, -14, 0), 1.0)
    bottle((-0.22, 0.05, 1.2), KELP, (-6, 8, 0), 0.92)
    with place((0.42, -0.02, 1.4), (-14, 0, -12)):
        pixels(HEART, 0.055, (0, 0, 0), CORAL, 0.1)
    ball(0.075, (0.1, -0.16, 1.3), PEARL, detail=2)
    ball(0.06, (0.22, -0.2, 1.25), PEARL, detail=2)
    # life has moved in
    starfish((0.69, -0.08, 0.66), 0.14, CORAL, (0, 90, 0))
    for z, r in ((0.2, 0.05), (0.27, 0.035), (0.14, 0.035)):
        cyl(r, 0.05, (0.68, 0.1 - z * 0.3, z), CREAM, rot=(0, 90, 0), r2=r * 0.6, sides=8, bevel=0.006)


def porthole(x, y, z, r, rot=(90, 0, 0)):
    with place((x, y, z), rot):
        cyl(r * 1.0, 0.03, (0, 0, 0), GLOW_AQUA, sides=16, bevel=0.005)
        ring(r, r * 0.24, (0, 0, 0.02), GOLD, sides=18, tube_sides=7)


@model
def machine():
    # a toy submarine on a stone cradle; pull the lever and it blows bubbles
    slab(curve([(-0.75, -0.3), (-0.5, -0.45), (0.3, -0.52), (0.78, -0.4), (0.82, 0.1), (0.6, 0.46), (-0.4, 0.5), (-0.8, 0.2)], 2, True), 0.1, (0, 0, 0), SAND, bevel=0.03)
    for x in (-0.36, 0.3):
        prism([(-0.36, 0), (0.36, 0), (0.42, 0.42), (0.26, 0.3), (0, 0.24), (-0.26, 0.3), (-0.42, 0.42)], 0.14, (x, 0.14, 0.07), DEEP, rot=(0, 0, 90), bevel=0.025)

    def hull(u, v):
        t = u * 2 - 1
        r = (1 - abs(t) ** 2.4) ** 0.5 if t > 0 else (1 - abs(t) ** 2.0) ** 0.75
        r = max(r, 0.02)
        a = 2 * pi * v
        return (0.84 * t - 0.02, 0.14 + 0.4 * r * math.cos(a), 0.78 + 0.44 * r * math.sin(a) + (0.1 * t * t if t < 0 else 0))
    loft(hull, 18, 22, CORAL)
    ring(0.4, 0.035, (0.36, 0.14, 0.78), CREAM, rot=(0, 90, 0), sides=24, tube_sides=7, scale=(1.05, 0.96, 1))
    ring(0.385, 0.035, (-0.28, 0.14, 0.79), CREAM, rot=(0, 90, 0), sides=24, tube_sides=7, scale=(1.05, 0.96, 1))
    # the big round window in the nose looks at the viewer
    ball(0.27, (0.62, 0.14, 0.8), GLOW_AQUA, scale=(0.9, 1, 1), detail=3)
    ring(0.27, 0.05, (0.645, 0.14, 0.8), GOLD, rot=(0, 90, 0), sides=22, tube_sides=7)
    ball(0.06, (0.83, 0.02, 0.92), WHITE, scale=(0.5, 1, 1), detail=2)
    ball(0.03, (0.855, 0.12, 0.88), WHITE, scale=(0.5, 1, 1), detail=1)
    porthole(0.03, -0.25, 0.86, 0.12)
    porthole(-0.45, -0.17, 0.88, 0.09)
    # tower with a periscope that looks around
    cyl(0.25, 0.26, (-0.04, 0.14, 1.16), CREAM, r2=0.22, sides=20, bevel=0.04)
    cyl(0.27, 0.05, (-0.04, 0.14, 1.38), GOLD, sides=20, bevel=0.015)
    with node("spin_periscope", (-0.04, 0.14, 1.4)):
        tube([(-0.04, 0.14, 1.38), (-0.04, 0.14, 1.72), (-0.04, 0.02, 1.82), (-0.04, -0.1, 1.82)], 0.055, DEEP, sides=10, smooth_path=3)
        cyl(0.09, 0.1, (-0.04, -0.06, 1.82), DEEP, rot=(90, 0, 0), sides=14, bevel=0.015)
        cyl(0.065, 0.02, (-0.04, -0.155, 1.82), GLOW_AQUA, rot=(90, 0, 0), sides=12, bevel=0)
    # tail
    for a in (0, 90, 180, 270):
        with place((-0.72, 0.14, 0.86), (a, 0, 0)):
            prism([(0.12, 0.05), (-0.1, 0.05), (-0.16, 0.36), (0.0, 0.34)], 0.05, (0, 0, 0), SPONGE, bevel=0.015)
    # the lever stands on its own box
    box((0.3, 0.26, 0.74), (0.55, -0.42, 0.06), DEEP, base=True, bevel=0.035, taper=0.88)
    for i, c in enumerate((GLOW_PINK, GLOW_PEARL)):
        ball(0.034, (0.49 + i * 0.12, -0.55, 0.6), c, detail=2)
    with node("lever", (0.55, -0.42, 0.85)):
        cyl(0.075, 0.2, (0.55, -0.42, 0.85), GOLD, rot=(0, 90, 0), base=False, sides=16)
        cyl(0.034, 0.44, (0.55, -0.42, 0.85), CREAM, sides=10, bevel=0)
        ball(0.09, (0.55, -0.42, 1.34), SPONGE, detail=3)
    starfish((-0.5, 0.02, 1.13), 0.11, SPONGE, (18, -22, 10))
    effect("bubbles", (-0.04, 0.14, 1.5), "#d8fbf6", 0.7)
    light((0.9, -0.3, 1.0), "#7ff0e4", 0.6, 2.6)


@model
def whiteboard():
    # four logs tied with rope, and an anglerfish that lights the board
    for s in (-1, 1):
        rock((0.5, 0.62, 0.26), (s * 1.12, 0.03, 0), ROCK, seed=4 + s, rough=0.1)
        cyl(0.075, 2.05, (s * 1.12, 0.04, 0.08), WOOD_L, sides=12, bevel=0.03)
        for z in (0.78, 2.04):
            for k in (-1, 0, 1):
                ring(0.088, 0.026, (s * 1.12, 0.04, z + k * 0.045), CREAM, sides=12, tube_sides=5)
    for z in (0.78, 2.04):
        cyl(0.07, 2.62, (0, -0.02, z), WOOD, rot=(0, 90, 0), base=False, sides=12, bevel=0.03)
    box((2.12, 0.06, 1.2), (0, -0.0, 1.41), DEEP, bevel=0.02)
    with node("board", (0, -0.035, 1.41)):
        quad(2.0, 1.1, (0, -0.036, 1.41), mat("#f7f3e6", rough=0.5, name="board"))
    starfish((-1.02, -0.08, 2.0), 0.15, CORAL, (90, 0, 14))
    starfish((0.93, -0.08, 0.83), 0.13, SPONGE, (90, 0, -20))
    # the anglerfish
    with place((0.5, 0.02, 2.27), (0, 0, 0), 0.52):
        ball(0.4, (0, 0, 0), VIOLET, scale=(1.05, 0.72, 0.85), detail=3)
        prism(curve([(0.32, 0), (0.62, 0.24), (0.68, 0.18), (0.58, 0), (0.68, -0.18), (0.62, -0.24)], 2, True), 0.1, (0, 0, 0), LILAC, bevel=0.02, seg=1)
        for k in (-1, 1):
            ball(0.1, (-0.2, k * 0.24, 0.1), WHITE, detail=2)
            ball(0.06, (-0.24, k * 0.31, 0.1), INK, detail=2)
        box((0.26, 0.4, 0.05), (-0.33, 0, -0.1), INK, bevel=0.02)
        for k in range(4):
            prism([(-0.03, 0), (0.03, 0), (0, 0.07)], 0.04, (-0.43 + abs(k - 1.5) * 0.03, -0.13 + k * 0.087, -0.11), WHITE, bevel=0, rot=(0, 0, 90))
        tube([(-0.05, 0, 0.3), (-0.2, 0, 0.6), (-0.5, 0, 0.62), (-0.66, -0.1, 0.42)], 0.03, LILAC, sides=7, smooth_path=3)
        ball(0.13, (-0.68, -0.12, 0.32), GLOW_PEARL, detail=2)
    light((0.0, -0.45, 2.2), "#ffdf9e", 0.7, 3.0)


@model
def sofa():
    # yellow tube sponges around two soft cushions
    blob((2.5, 1.04, 0.32), (0, 0.02, 0.06), SPONGE_D, power=6, base=True, detail=22)
    for sx in (-1, 1):
        blob((1.04, 0.86, 0.22), (sx * 0.51, -0.08, 0.37), AQUA, power=5, detail=22)
    hs = [0.86, 1.06, 0.92, 1.14, 0.98, 1.1, 0.88]
    for i, h in enumerate(hs):
        x = -1.08 + i * 0.36
        tube_sponge((x, 0.47 + 0.02 * (i % 2), 0.08), 0.2, h, SPONGE, SPONGE_D, (-5, (i - 3) * 1.6, 0))
    for sx in (-1, 1):
        for y, h, r in ((-0.36, 0.5, 0.165), (-0.03, 0.62, 0.18), (0.27, 0.72, 0.17)):
            tube_sponge((sx * 1.2, y, 0.06), r, h, SPONGE, SPONGE_D, (0, sx * 4, 0), sides=12)
    with place((0.74, 0.1, 0.68), (-24, 0, -14)):
        blob((0.5, 0.18, 0.46), (0, 0, 0), CREAM, power=4, detail=14)
        starfish((0, -0.075, 0), 0.17, CORAL, (90, 0, 0), h=0.045)


# --- the big thing: a shy octopus in a giant shell ------------------------------------------------

def tentacle(points, r, r2=0.05, m=None, steps=4, sides=10):
    m = m or CORAL
    tube(points, r, m, r2=r2, sides=sides, smooth_path=steps)
    ball(r2 * 1.02, points[-1], m, detail=2)


def gamepad(at, rot, s):
    with place(at, rot, s):
        prism(curve([(-0.5, 0.2), (-0.2, 0.26), (0.2, 0.26), (0.5, 0.2), (0.64, -0.12), (0.56, -0.34), (0.36, -0.26), (0.2, -0.1), (-0.2, -0.1), (-0.36, -0.26), (-0.56, -0.34), (-0.64, -0.12)], 3, True), 0.2, (0, 0, 0), WHITE, bevel=0.05, seg=2)
        box((0.28, 0.08, 0.1), (-0.34, -0.1, 0.06), DEEP, bevel=0.02)
        box((0.1, 0.08, 0.28), (-0.34, -0.1, 0.06), DEEP, bevel=0.02)
        for x, z, c in ((0.34, 0.17, SPONGE), (0.34, -0.05, CORAL), (0.23, 0.06, TEAL), (0.45, 0.06, VIOLET)):
            cyl(0.062, 0.05, (x, -0.09, z), c, rot=(90, 0, 0), sides=10, bevel=0.012)
        box((0.12, 0.05, 0.05), (0, -0.1, 0.1), LILAC, bevel=0.01)


@model
def prop():
    """A giant shell stands open. The octopus inside would like to say hello, but it is shy."""
    # sand that has gathered around the shell
    lathe([(0, 0), (1.7, 0), (1.55, 0.07), (1.2, 0.2), (0, 0.24)], (0, 0.02, 0), SAND, sides=30, scale=(1.08, 0.98, 1),
          bend=lambda x, y, z: (x * (1 + 0.03 * math.sin(4 * math.atan2(y, x))), y * (1 + 0.02 * math.sin(5 * math.atan2(y, x))), z))
    # the lower shell is a deep bowl, the upper one stands behind like a fan
    with place((0, 0.98, 0.93), (94, 0, 0)):
        scallop(1.33, 0.82, LILAC, SHELL_IN, side=-1, sx=1.3, n=9, wave=0.045, amp=0.075, rim=0.075, rim_m=CREAM, per=8, nu=9, thick=0.07)
    with place((0, 0.98, 0.97), (-9, 0, 0)):
        scallop(1.42, 0.4, LILAC, SHELL_IN, side=1, sx=1.24, n=9, wave=0.045, amp=0.06, rim=0.075, rim_m=CREAM, per=8, nu=9, thick=0.07)
    cyl(0.17, 1.0, (0, 1.05, 0.95), GOLD, rot=(0, 90, 0), base=False, sides=16, bevel=0.05)

    with node("bob_octopus", (0, -0.35, 1.2)):
        with place((0, -0.42, 1.0), (0, 0, 0)):
            # the head is one soft egg that leans to the side, with cheeks below
            def head(u, v):
                t = pi * u
                r = math.sin(t) ** 0.8 * (0.97 - 0.13 * u)
                a = 2 * pi * v
                z = -0.35 + 2.15 * (1 - math.cos(t)) / 2
                r *= 0.86 + 0.2 * math.sin(min(1, u * 1.1) * pi * 0.9)
                return (r * 1.02 * math.cos(a) + 0.16 * u * u, r * 0.92 * math.sin(a) + 0.12 * u * u, z)
            loft(head, 18, 26, CORAL)
            for x, y, z, r in ((0.3, -0.25, 1.66, 0.2), (-0.22, -0.36, 1.5, 0.13), (0.62, 0.12, 1.42, 0.15), (0.05, 0.1, 1.8, 0.14), (-0.48, 0.0, 1.45, 0.17), (0.02, -0.62, 1.32, 0.1)):
                ball(r, (x, y, z), CORAL_L, scale=(1, 1, 0.5), detail=2)
            # big eyes that look away, worried brows, red cheeks and a small smile
            for s in (-1, 1):
                with place((s * 0.41, -0.73, 0.78), (-14, 0, s * 24)):
                    ball(0.34, (0, 0, 0), WHITE, scale=(0.9, 0.62, 1.08), detail=3)
                    ball(0.24, (-0.05 - s * 0.02, -0.115, -0.03), INK, scale=(0.86, 0.6, 1.08), detail=3)
                    ball(0.08, (0.02 - s * 0.02, -0.25, 0.06), WHITE, scale=(1, 0.6, 1), detail=3)
                    ball(0.04, (-0.11 - s * 0.02, -0.24, -0.14), WHITE, scale=(1, 0.6, 1), detail=2)
                    lathe([(0, 0), (1, 0), (1, 0.12), (0.94, 0.36), (0.8, 0.61), (0.58, 0.82), (0.3, 0.95), (0, 1)], (0, 0.035, 0.155), CORAL, rot=(-3, s * 14, 0), sides=26, smooth=60, scale=(0.335, 0.3, 0.275))
                tube([(s * 0.17, -0.62, 1.47), (s * 0.34, -0.66, 1.4), (s * 0.56, -0.6, 1.2)], 0.055, CORAL_D, sides=8, smooth_path=3, r2=0.035)
                ball(0.17, (s * 0.66, -0.68, 0.42), PINK, scale=(1.0, 0.4, 0.62), rot=(0, 0, s * 40), detail=2)
            tube([(-0.13, -0.945, 0.56), (-0.055, -0.955, 0.5), (0.055, -0.955, 0.5), (0.13, -0.945, 0.56)], 0.034, CORAL_D, sides=7, smooth_path=3)
    # two arms hold on to the edge, as if it might hide again
    for s in (-1, 1):
        for dx, r in ((0.0, 0.15), (0.42, 0.135)):
            x = s * (0.42 + dx)
            yy = -1.63 + dx * 0.42
            tentacle([(x * 0.5, -0.55, 0.86), (x * 0.85, -1.0, 0.95), (x * 0.98, yy + 0.22, 1.13), (x * 1.04, yy - 0.06, 1.13), (x * 1.08, yy - 0.13, 0.86), (x * 1.12 + s * 0.05, yy - 0.06, 0.6)], r, 0.07)
    # one arm on the sand, one that shows what it has found
    tentacle([(-0.4, -0.35, 0.9), (-0.85, -0.45, 0.95), (-1.35, -0.55, 1.22), (-1.72, -0.75, 1.0), (-1.74, -0.98, 0.4), (-1.52, -1.3, 0.14), (-1.2, -1.42, 0.13), (-1.02, -1.3, 0.2), (-1.12, -1.18, 0.26)], 0.17, 0.06, steps=5)
    tentacle([(0.4, -0.35, 0.9), (0.85, -0.35, 0.95), (1.4, -0.5, 1.2), (1.72, -0.6, 1.6), (1.72, -0.66, 2.05), (1.52, -0.7, 2.3), (1.34, -0.72, 2.2)], 0.17, 0.06, steps=5)
    gamepad((1.4, -0.9, 2.46), (-24, 10, -6), 0.78)
    # corals at its feet
    branch_coral((-1.45, -0.55, 0.05), 0.7, PINK, seed=3, r=0.06)
    branch_coral((1.5, -0.85, 0.05), 0.75, SPONGE, seed=5, r=0.06)
    brain_coral((1.2, -1.35, 0.06), 0.24, KELP_L, KELP)
    starfish((0.0, -1.62, 0.5), 0.17, SPONGE, (68, 0, 10))
    ball(0.13, (0.55, -1.55, 0.15), PEARL, detail=3)
    effect("bubbles", (0.5, -0.6, 2.7), "#e0fffa", 0.8)
    light((0, -1.5, 3.3), "#ffd3a0", 0.75, 5.2)


# --- the coral garden, from a sand bed to a reef ---------------------------------------------------

def garden(stage):
    rnd = random.Random(12)
    slab(curve([(1.2, 0), (1.05, 0.62), (0.5, 1.1), (-0.2, 1.2), (-0.86, 0.9), (-1.2, 0.3), (-1.15, -0.4), (-0.7, -1.0), (0, -1.15), (0.72, -0.98), (1.12, -0.5)], 3, True), 0.2, (0, 0, 0), SAND_D, bevel=0.04)
    ball(1.12, (0, 0, 0.17), SAND, scale=(1, 0.98, 0.14), detail=3)
    for i in range(17):
        a = 2 * pi * i / 17
        s = rnd.uniform(0.3, 0.42)
        rock((s, s * 0.85, s * 0.72), (1.18 * math.cos(a), 1.14 * math.sin(a), 0), ROCK if i % 3 else ROCK_D, seed=i, rough=0.1, rot=(0, 0, math.degrees(a)), detail=2)
    # the reef rock at the back gets higher
    top = {1: 0.0, 2: 0.3, 3: 0.42, 4: 0.55, 5: 0.62}[stage]
    if stage >= 2:
        rock((1.1, 0.8, top + 0.2), (0.05, 0.45, 0.1), ROCK_D, seed=21, rough=0.12)
    if stage >= 3:
        rock((0.7, 0.6, top * 0.75 + 0.15), (-0.55, 0.3, 0.1), ROCK, seed=22, rough=0.12)
    if stage >= 4:
        rock((0.7, 0.6, top * 0.75 + 0.15), (0.6, 0.25, 0.1), ROCK, seed=23, rough=0.12)
    if stage == 1:
        branch_coral((0.05, -0.1, 0.28), 0.42, CORAL, CORAL_L, seed=2, n=4, r=0.05)
        starfish((-0.6, -0.5, 0.27), 0.15, SPONGE, (0, 0, 15))
        return
    size = {2: 0.55, 3: 0.7, 4: 0.82, 5: 0.95}[stage]
    branch_coral((0.05, 0.42, top + 0.16), size, CORAL, CORAL_L if stage < 5 else GLOW_PINK, seed=2, n=5 + (stage > 3), r=0.07)
    brain_coral((-0.5, -0.5, 0.24), 0.17 + 0.03 * stage, KELP_L, KELP, 20)
    starfish((0.55, -0.72, 0.25), 0.15, SPONGE, (0, 0, 15))
    if stage >= 3:
        fan_coral((-0.55, 0.3, top * 0.75 + 0.15), 0.62 + 0.06 * (stage - 3), VIOLET, LILAC, 12)
        table_coral((0.6, -0.24, 0.24), 0.32 + 0.03 * (stage - 3), 0.34, AQUA, TEAL)
        knobs((0.6, -0.24, 0.58), 0.3 + 0.03 * (stage - 3), CREAM, n=10, k=0.15)
        anemone((0.02, -0.55, 0.24), 0.17, 0.12, VIOLET, PINK, n=9, ln=0.24, seed=3)
    if stage >= 4:
        for x, y, r, h in ((0.62, 0.38, 0.12, 0.72), (0.84, 0.24, 0.1, 0.5), (0.45, 0.22, 0.09, 0.42)):
            tube_sponge((x, y, 0.32), r, h, AQUA, DEEP, (-3, (x - 0.6) * 18, 0), sides=12)
        branch_coral((-0.92, -0.12, 0.24), 0.5, PINK, seed=8, n=5, r=0.05)
        branch_coral((0.95, -0.55, 0.22), 0.42, CORAL_L, seed=9, n=4, r=0.05)
        with node("bob_fish", (-0.2, -0.2, 1.0)):
            fish((-0.45, -0.35, 0.95), 0.34, SPONGE, VIOLET, (0, 0, -20))
    if stage == 5:
        anemone((-0.28, -0.86, 0.24), 0.13, 0.1, CORAL_D, SPONGE, n=8, ln=0.2, seed=5)
        branch_coral((0.35, -0.95, 0.2), 0.36, VIOLET, LILAC, seed=11, n=4, r=0.05)
        brain_coral((0.75, 0.75, 0.24), 0.26, PINK, CORAL_L)
        anemone((-0.3, 0.72, 0.6), 0.18, 0.16, VIOLET, GLOW_AQUA, n=9, ln=0.28, seed=7)
        for x, y, z in ((-0.12, -0.2, 0.36), (0.3, -0.5, 0.33)):
            ball(0.075, (x, y, z), GLOW_PEARL, detail=2)
        with node("spin_slow_school", (0, 0.1, 1.4)):
            for i in range(7):
                a = 360 / 7 * i
                t = math.radians(a)
                q = 0.86 + 0.08 * (i % 2)
                fish((q * math.cos(t), 0.1 + q * math.sin(t), 1.36 + 0.16 * math.sin(i * 2.2)), 0.3, [CORAL, SPONGE, AQUA][i % 3], [SPONGE, VIOLET, DEEP][i % 3], (0, 0, a + 90))
        effect("bubbles", (0.1, 0.3, 1.2), "#e0fffa", 0.9)
    if stage >= 2:
        light((0, -0.5, 1.2), "#ff9f9a" if stage < 5 else "#ffb0a0", 0.25 + 0.17 * stage, 1.8 + 0.4 * stage)


for _i in range(1, 6):
    def _make(i=_i):
        garden(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- the people of the reef ------------------------------------------------------------------------

TURTLE = mat("#79bd62", rough=0.75)
TURTLE_D = mat("#4f9650", rough=0.8)
SHELL = mat("#a5613a", rough=0.7)
SHELL_L = mat("#cf8d4e", rough=0.7)
CRAB = mat("#d9414f", rough=0.65)
CRAB_D = mat("#a92f44", rough=0.7)
PUFF = mat("#f7c545", rough=0.75)
PUFF_D = mat("#dc8f2b", rough=0.8)
WHALE = mat("#4a7fc4", rough=0.7)
WHALE_L = mat("#86b4e2", rough=0.7)
JELLY = mat("#f3bfd6", rough=0.55, glow=0.12)
JELLY_D = mat("#d98ab8", rough=0.6)


def torso(m, belly=None):
    blob((0.6, 0.5, 0.62), (0, 0, 0), m, power=3.0, base=True, detail=22, taper=0.72, taper_y=0.8)
    blob((0.42, 0.22, 0.56), (0, -0.185, 0.03), belly or CREAM, power=2.5, base=True, detail=20, taper=0.75, rot=(-6, 0, 0))


def cheeks(m, x=0.24, y=-0.29, z=0.19, r=0.055):
    for s in (-1, 1):
        ball(r, (s * x, y, z), m, scale=(1.2, 0.4, 0.8), rot=(0, 0, s * 25), detail=2)


@model
def worker():
    """The turtle: a round shell on its back and a starfish on its head."""
    with piece("head"):
        blob((0.72, 0.7, 0.62), (0, 0, 0), TURTLE, power=2.6, base=True, detail=26, taper=0.95)
        dot_eyes(y=-0.335, z=0.31, gap=0.155)
        smile(y=-0.345, z=0.17, w=0.06)
        cheeks(PINK, y=-0.285)
        for x, y, z, r in ((-0.12, 0.12, 0.6, 0.12), (0.06, 0.26, 0.5, 0.1), (-0.25, 0.2, 0.46, 0.085), (0.27, 0.12, 0.5, 0.07), (-0.02, -0.08, 0.625, 0.07)):
            ball(r, (x, y, z), TURTLE_D, scale=(1, 1, 0.4), rot=(-y * 70, x * 90, 0), detail=2)
        starfish((0.2, -0.14, 0.565), 0.13, CORAL, (18, 28, 10), h=0.05)
    with piece("body"):
        torso(TURTLE)
        # the shell: a rim and a dome with plates
        with place((0, 0.17, 0.345), (6, 0, 0), (0.9, 1, 0.76)):
            ball(0.43, (0, 0.0, 0), CREAM, scale=(1.0, 0.2, 1.0), detail=3)
            ball(0.4, (0, 0.03, 0), SHELL, scale=(0.98, 0.42, 0.98), detail=3)
            for a, r, q in ((0, 0.0, 0.13), (30, 0.225, 0.095), (90, 0.225, 0.095), (150, 0.225, 0.095), (210, 0.225, 0.095), (270, 0.225, 0.095), (330, 0.225, 0.095)):
                t = math.radians(a)
                x, z = r * math.cos(t), r * math.sin(t)
                y = 0.03 + 0.168 * math.sqrt(1 - (r / 0.395) ** 2)
                with place((x, y, z), (-z * 60, 0, -x * 60)):
                    cyl(q, 0.03, (0, -0.012, 0), SHELL_L, rot=(-90, 0, 0), sides=6, bevel=0.008, seg=1)
        scarf(R=0.245, z=0.625, r=0.088, tail_y=-0.29, tail_len=0.27)
    hands(TURTLE, kind=lambda side: blob((0.2, 0.27, 0.15), (0, 0, 0), TURTLE, power=2.4, detail=12))
    feet(TURTLE_D, sole=CREAM)


@model
def worker_2():
    """The crab: eyes on stalks and two real claws."""
    with piece("head"):
        blob((0.86, 0.68, 0.5), (0, 0, 0), CRAB, power=2.5, base=True, detail=26, taper=0.92)
        blob((0.5, 0.2, 0.2), (0, -0.25, 0.04), CREAM, power=2.6, base=True, detail=14)
        smile(y=-0.352, z=0.15, w=0.06)
        cheeks(PINK, x=0.3, y=-0.26, z=0.22)
        for s in (-1, 1):
            tube([(s * 0.15, -0.1, 0.42), (s * 0.18, -0.13, 0.6), (s * 0.18, -0.14, 0.7)], 0.05, CRAB, sides=8, smooth_path=2)
            ball(0.135, (s * 0.18, -0.13, 0.78), WHITE, detail=3)
        with eyes_node(z=0.78):
            for s in (-1, 1):
                ball(0.078, (s * 0.175, -0.24, 0.785), INK, scale=(0.85, 0.55, 1.15), detail=3)
        for x, y, r in ((0.0, 0.08, 0.075), (0.25, 0.1, 0.055), (-0.25, 0.1, 0.055), (0.13, 0.24, 0.05), (-0.13, 0.24, 0.05)):
            ball(r, (x, y, 0.5 - 0.5 * (x * x + y * y)), CORAL_L, scale=(1, 1, 0.4), rot=(-y * 60, x * 60, 0), detail=2)
    with piece("body"):
        torso(CRAB)
        for s in (-1, 1):
            for k in range(2):
                y = 0.0 + k * 0.17
                tube([(s * 0.24, y, 0.24), (s * 0.4, y, 0.27), (s * 0.46, y, 0.08)], 0.045, CRAB_D, r2=0.02, sides=7, smooth_path=2)
        scarf(R=0.235, z=0.615, r=0.085, tail_y=-0.29, tail_len=0.27)

    def claw(side):
        ball(0.095, (0, 0.05, 0), CRAB, scale=(1, 1, 0.85), detail=2)
        tube([(0.05, 0.02, 0), (0.105, -0.05, 0), (0.02, -0.135, 0)], 0.052, CRAB, r2=0.02, sides=7, smooth_path=2)
        tube([(-0.05, 0.02, 0), (-0.105, -0.05, 0), (-0.03, -0.12, 0)], 0.042, CRAB_D, r2=0.018, sides=7, smooth_path=2)
    hands(CRAB, kind=claw)
    feet(CRAB_D, sole=CREAM)


@model
def worker_3():
    """The pufferfish: a round head full of spikes, with fins for ears."""
    with piece("head"):
        ball(0.4, (0, 0, 0.36), PUFF, scale=(1.03, 0.95, 0.92), detail=4)
        ball(0.36, (0, -0.045, 0.27), CREAM, scale=(1.0, 0.98, 0.72), detail=3)
        dot_eyes(y=-0.37, z=0.42, gap=0.165, r=0.046)
        ring(0.045, 0.024, (0, -0.4, 0.25), CORAL_L, rot=(90, 0, 0), sides=14, tube_sides=6)
        cheeks(PINK, x=0.24, y=-0.305, z=0.28)
        rnd = random.Random(3)
        for tilt, count, off in ((22, 5, 0), (50, 9, 14), (80, 10, 0)):
            for i in range(count):
                a = off + 360 / count * i
                if tilt > 40 and 225 < a % 360 < 315:
                    continue
                with place((0, 0, 0.36), (0, 0, a)), place(rot=(0, tilt, 0)):
                    cyl(0.042, 0.13, (0, 0, 0.36), PUFF_D, r2=0.006, sides=6, bevel=0)
        for s in (-1, 1):
            with place((s * 0.37, 0.05, 0.24), (0, s * 14, s * 34)):
                prism([(0, -0.07), (s * 0.1, -0.12), (s * 0.21, -0.12), (s * 0.18, -0.04), (s * 0.24, 0.02), (s * 0.18, 0.07), (s * 0.19, 0.15), (s * 0.09, 0.12), (0, 0.07)], 0.05, (0, 0, 0), PUFF_D, bevel=0.016)
        prism([(-0.11, 0), (0.13, 0), (0.15, 0.13), (0.06, 0.1), (0.0, 0.17), (-0.05, 0.1)], 0.05, (0, 0.17, 0.66), PUFF_D, rot=(-22, 0, 90), bevel=0.016)
    with piece("body"):
        torso(PUFF)
        scarf(R=0.235, z=0.6, r=0.085, tail_y=-0.29, tail_len=0.27)
    hands(PUFF_D, kind=lambda side: blob((0.2, 0.25, 0.16), (0, 0, 0), PUFF, power=2.3, detail=12))
    feet(PUFF_D, sole=CREAM)


@model
def worker_4():
    """The narwhal: a long twisted horn."""
    with piece("head"):
        blob((0.76, 0.74, 0.62), (0, 0, 0), WHALE, power=2.5, base=True, detail=26, taper=0.94)
        blob((0.62, 0.42, 0.26), (0, -0.175, 0.0), CREAM, power=2.6, base=True, detail=18)
        dot_eyes(y=-0.35, z=0.345, gap=0.18)
        smile(y=-0.385, z=0.14, w=0.06)
        cheeks(PINK, x=0.27, y=-0.3, z=0.25)
        for x, y, r in ((0.16, 0.12, 0.085), (-0.14, 0.2, 0.1), (0.05, 0.3, 0.07), (-0.27, 0.02, 0.06)):
            ball(r, (x, y, 0.62 - 0.75 * (x * x + y * y)), WHALE_L, scale=(1, 1, 0.4), rot=(-y * 80, x * 80, 0), detail=2)
        with place((0, -0.06, 0.58), (-5, 0, 0)):
            def horn(u, v):
                a = 2 * pi * v
                r = 0.085 * (1 - u * 0.86) * (1 + 0.13 * math.cos(2 * a - u * 26))
                return (r * math.cos(a), r * math.sin(a), u * 0.72)
            loft(horn, 20, 10, CREAM)
            ring(0.085, 0.03, (0, 0, 0.05), WHALE, sides=14, tube_sides=6)
    with piece("body"):
        torso(WHALE)
        scarf(R=0.235, z=0.615, r=0.085, tail_y=-0.29, tail_len=0.27)
    hands(WHALE, kind=lambda side: blob((0.19, 0.27, 0.14), (0, 0, 0), WHALE, power=2.4, detail=12))
    feet(WHALE, sole=CREAM)


@model
def helper():
    """A little jellyfish."""
    with piece("head", True):
        lathe([(0, 0.1), (0.3, 0.06), (0.42, 0.1), (0.45, 0.2), (0.43, 0.36), (0.34, 0.54), (0.19, 0.65), (0, 0.69)], m=JELLY, sides=24, smooth=70)
        for i in range(10):
            a = 2 * pi * (i + 0.5) / 10
            ball(0.085, (0.4 * math.cos(a), 0.4 * math.sin(a), 0.1), JELLY_D, scale=(1, 1, 0.8), detail=2)
        for i in range(4):
            a = pi / 4 + i * pi / 2
            ball(0.1, (0.17 * math.cos(a), 0.17 * math.sin(a), 0.62), JELLY_D, scale=(1.15, 0.8, 0.35), rot=(0, 0, math.degrees(a)), detail=2)
        dot_eyes(y=-0.435, z=0.31, gap=0.15, r=0.05)
        smile(y=-0.45, z=0.2, w=0.055)
    with piece("body", True):
        lathe([(0, 0.05), (0.2, 0.06), (0.27, 0.14), (0.22, 0.34), (0.17, 0.56), (0, 0.6)], m=JELLY, sides=18)
        for i in range(8):
            a = 2 * pi * (i + 0.5) / 8
            x, y = 0.25 * math.cos(a), 0.25 * math.sin(a)
            tube([(x * 0.7, y * 0.7, 0.24), (x * 1.12, y * 1.12, 0.13), (x * 1.0, y * 1.0, 0.02)], 0.05, JELLY_D if i % 2 else CREAM, r2=0.03, sides=6)
        scarf(R=0.215, z=0.55, r=0.09, tail_y=-0.275, tail_len=0.27)
    hands(JELLY, helper=True)
    feet(JELLY_D, helper=True)


# --- things around ---------------------------------------------------------------------------------

@model
def kelp():
    """Tall kelp that moves with the water."""
    rock((0.62, 0.5, 0.24), (0, 0, 0), ROCK_D, seed=3, rough=0.12)
    with node("sway_kelp", (0, 0, 0.1)):
        for i, (x, y, h, m) in enumerate(((0.0, 0.1, 2.45, KELP), (-0.22, 0.04, 1.95, KELP_L), (0.21, 0.06, 2.15, KELP_L), (-0.1, -0.08, 1.5, KELP), (0.12, -0.12, 1.2, KELP_L), (0.27, -0.05, 0.95, KELP), (-0.27, -0.08, 0.85, KELP_L))):
            with place((x, y, 0.08), (0, 0, (-20, 25, -35, 10, 40, -10, 30)[i])):
                blade(h, 0.23, m, 0.13, i * 1.7, 0.3)


@model
def coral_rock():
    """A rock where everything grows."""
    rock((1.2, 0.95, 0.5), (0, 0.05, 0), ROCK, seed=8, rough=0.13)
    rock((0.6, 0.55, 0.34), (0.5, -0.22, 0), ROCK_D, seed=9, rough=0.13)
    branch_coral((-0.18, 0.12, 0.4), 0.85, CORAL, CORAL_L, seed=14, n=6, r=0.065)
    tube_sponge((0.36, 0.16, 0.3), 0.12, 0.62, SPONGE, SPONGE_D, (-4, 8, 0), 12)
    tube_sponge((0.54, 0.02, 0.24), 0.095, 0.42, SPONGE, SPONGE_D, (0, 14, 0), 12)
    anemone((-0.48, -0.3, 0.1), 0.17, 0.16, VIOLET, PINK, n=9, ln=0.24, seed=2)
    brain_coral((0.18, -0.42, 0.04), 0.2, KELP_L, KELP)
    starfish((0.05, -0.36, 0.36), 0.12, SPONGE, (48, 0, 0))


@model
def pearl_lamp():
    """An open shell on a coral, with a pearl that shines at night."""
    rock((0.5, 0.45, 0.2), (0, 0, 0), ROCK_D, seed=5, rough=0.1)
    tube([(0, 0, 0.1), (0.05, 0, 0.45), (-0.02, 0.02, 0.8), (0, 0.02, 1.12)], 0.075, CORAL, r2=0.06, sides=9, smooth_path=3)
    for p, q in (((0.04, 0, 0.45), (0.3, 0.02, 0.78)), ((0.0, 0, 0.62), (-0.26, 0.0, 0.98)), ((0.0, 0.0, 0.8), (0.17, 0.02, 1.08))):
        mid = ((p[0] + q[0]) / 2 + 0.03 * (1 if q[0] > 0 else -1), 0, (p[2] + q[2]) / 2 - 0.05)
        tube([p, mid, q], 0.05, CORAL, sides=7, smooth_path=2)
        ball(0.055, q, CORAL_L, detail=2)
    with place((0, 0.24, 1.24), (96, 0, 0)):
        scallop(0.26, 0.12, LILAC, SHELL_IN, side=-1, sx=1.2, n=7, wave=0.05, amp=0.015, rim=0.025, rim_m=CREAM, per=4, nu=4, thick=0.02)
    with place((0, 0.24, 1.25), (-14, 0, 0)):
        scallop(0.28, 0.1, LILAC, SHELL_IN, side=1, sx=1.2, n=7, wave=0.05, amp=0.015, rim=0.025, rim_m=CREAM, per=4, nu=4, thick=0.02)
    ball(0.15, (0, -0.02, 1.32), GLOW_PEARL, detail=3)
    light((0, -0.35, 1.6), "#ffdca0", 0.95, 3.8)


@model
def school():
    """Fish that swim in a circle over the reef."""
    with node("spin_slow_fish", (0, 0, 0.36)):
        for i in range(9):
            a = 40 * i
            t = math.radians(a)
            q = 0.7 + 0.3 * (i % 3) / 2
            s = 0.34 + 0.07 * ((i * 2) % 3)
            fish((q * math.cos(t), q * math.sin(t), 0.36 + 0.22 * math.sin(i * 2.4)), s, [CORAL, SPONGE, VIOLET][i % 3], [SPONGE, TEAL, PINK][i % 3], (0, 0, a + 90))


@model
def wreck():
    """The bow of an old ship, half in the sand."""
    ball(1.2, (0, 0.0, 0), SAND, scale=(1.12, 0.74, 0.31), squash=(0.02, 1), detail=3)
    with place((0.2, 0.05, 0.24), (6, -11, 0), 0.88):
        def side(s, k, n=6):
            def fn(u, v):
                zz = (k + v * 0.94) / n
                a = zz * pi / 2 * 1.02
                x = 0.95 - 2.1 * u - 0.32 * zz * u
                w = 0.66 * (1 - u ** 2.3) ** 0.8 * math.sin(a) ** 0.75
                return (x, s * w, 0.02 + 1.12 * zz + 0.32 * u * u * zz)
            return fn
        for s in (-1, 1):
            for k in range(6):
                sheet(side(s, k), 10, 1, [WOOD, WOOD_D, WOOD][k % 3] if k < 5 else TEAL, thick=0.05)
        # the deck, the rail and the open ribs behind
        def deck(u, v):
            x = 0.9 - 1.9 * u
            w = 0.6 * (1 - u ** 2.3) ** 0.8
            return (x, (v * 2 - 1) * w, 0.92 + 0.25 * u * u)
        sheet(deck, 10, 2, WOOD_L, thick=0.05)
        for x in (0.95, 1.2):
            h = 1.0 if x < 1 else 0.7
            for s in (-1, 1):
                tube([(x, 0, 0.0), (x, s * 0.42, 0.18), (x, s * 0.62, 0.6), (x, s * 0.64, h)], 0.05, WOOD_D, sides=6, smooth_path=2)
        tube([(-1.2, 0, 1.36), (-1.75, 0, 1.75)], 0.06, WOOD_L, r2=0.04, sides=8)
        # a broken mast with a scrap of sail
        cyl(0.085, 1.75, (0.15, 0, 0.9), WOOD_L, sides=10, bevel=0.01, r2=0.07)
        def sail(u, v):
            x = (u - 0.5) * 1.3
            low = 0.95 + 0.14 * math.sin(u * 13) + 0.12 * math.sin(u * 5)
            return (x, -0.12 - 0.2 * math.sin(pi * v), -v * low)
        with place((0.15, -0.03, 2.2), (0, 9, -16)):
            cyl(0.05, 1.55, (0, -0.1, 0), WOOD, rot=(0, 90, 0), base=False, sides=8, bevel=0.01)
            sheet(sail, 14, 6, CREAM, thick=0.03)
        with place((-0.35, -0.5, 0.62), (0, 0, -9)):
            porthole(0, 0, 0, 0.13)
    branch_coral((0.85, -0.5, 0.16), 0.62, PINK, seed=16, n=5, r=0.055)
    anemone((-0.62, -0.55, 0.14), 0.16, 0.14, VIOLET, SPONGE, n=9, ln=0.22, seed=4)
    starfish((0.2, -0.62, 0.235), 0.15, CORAL, (28, 0, 0))
    light((-0.3, -1.0, 0.9), "#8ff0e6", 0.6, 2.8)


@model
def arcade():
    """An old game machine that the reef has made its own."""
    ball(0.62, (0, 0, 0), SAND, scale=(1.0, 0.9, 0.18), squash=(0.02, 1), detail=3)
    prof = [(-0.28, 0), (0.36, 0), (0.36, 1.74), (-0.24, 1.74), (-0.3, 1.47), (-0.04, 1.4), (-0.18, 0.93), (-0.42, 0.82), (-0.42, 0.72), (-0.28, 0.62)]
    # the outline is seen from the right, so the front (-x of the outline) turns to -y
    for s in (-1, 1):
        prism([(x, z) for x, z in prof], 0.07, (s * 0.37, 0, 0), CORAL, rot=(0, 0, 90), bevel=0.02)
    prism([(x * 0.94 + 0.01, z * 0.985 + 0.01) for x, z in prof], 0.68, (0, 0, 0), DEEP, rot=(0, 0, 90), bevel=0.01, seg=1)
    with place((0, -0.125, 1.165), (-16.5, 0, 0)):
        box((0.6, 0.03, 0.44), (0, 0, 0), mat("#123a52", glow=0.5), bevel=0.01)
        pixels(FISH, 0.046, (0, -0.02, 0.0), mat("#ffb14f", glow=0.8), 0.015)
    box((0.64, 0.04, 0.2), (0, -0.265, 1.605), mat("#7fe9dd", glow=0.6), rot=(12.5, 0, 0), bevel=0.015)
    with place((0, -0.292, 1.605), (12.5, 0, 0)):
        for k in (-1, 0, 1):
            pixels(HEART, 0.018, (k * 0.19, 0, 0), CORAL_D, 0.02)
    with place((0, -0.29, 0.88), (24.6, 0, 0)):
        cyl(0.02, 0.1, (-0.16, 0, 0), CREAM, sides=8, bevel=0)
        ball(0.045, (-0.16, 0, 0.12), SPONGE, detail=2)
        for i in range(3):
            cyl(0.034, 0.03, (0.04 + i * 0.1, 0.02 * (i % 2), 0), [AQUA, PINK, SPONGE][i], sides=10, bevel=0.006)
    branch_coral((0.12, 0.12, 1.7), 0.42, PINK, seed=17, n=5, r=0.045)
    branch_coral((0.46, -0.1, 0.04), 0.5, SPONGE, seed=18, n=4, r=0.05)
    anemone((-0.18, 0.1, 1.7), 0.12, 0.08, VIOLET, KELP_L, n=8, ln=0.18, seed=6)
    light((0, -0.6, 1.2), "#7ff0e4", 0.5, 2.4)


@model
def castle():
    """A small sand castle with a flag."""
    ball(0.55, (0, 0, 0), SAND, scale=(1, 0.85, 0.16), squash=(0.02, 1), detail=3)
    for x, y, r, h in ((-0.22, 0.02, 0.13, 0.34), (0.22, 0.02, 0.13, 0.3), (0, 0.1, 0.16, 0.46)):
        cyl(r, h, (x, y, 0.04), SAND, r2=r * 0.85, sides=14, bevel=0.012)
        for i in range(5):
            t = 2 * pi * i / 5
            box((0.055, 0.055, 0.06), (x + r * 0.7 * math.cos(t), y + r * 0.7 * math.sin(t), h + 0.03), SAND_D, base=True, rot=(0, 0, i * 72), bevel=0)
    box((0.34, 0.12, 0.2), (0, -0.05, 0.04), SAND, base=True, bevel=0.015)
    cyl(0.055, 0.03, (0, -0.105, 0.1), INK, rot=(90, 0, 0), sides=12, bevel=0)
    cyl(0.014, 0.34, (0, 0.1, 0.5), CREAM, sides=6, bevel=0)
    pixels(HEART, 0.026, (0.11, 0.1, 0.76), CORAL, 0.025)
    ball(0.05, (0.42, -0.2, 0.06), PEARL, detail=2)
    starfish((-0.36, -0.26, 0.04), 0.1, CORAL, (0, 0, 10))


@model
def dune():
    """A flat patch of sand with a wet edge and ripples."""
    patch(2.78, 4, SHALLOW, h=0.006)
    patch(2.55, 4, SAND, h=0.012)
    rnd = random.Random(5)
    for i in range(11):
        a, q = i * 2.4, 2.0 * math.sqrt((i + 0.4) / 11)
        x, y, w = q * math.cos(a), q * math.sin(a) * 0.78, rnd.uniform(0.3, 0.55)
        pts = [(x + (k / 6 - 0.5) * w * 2, y + 0.05 * math.sin(k * 1.6 + i)) for k in range(7)]
        line = curve(pts, 2)
        n = len(line) - 1
        up = [(px, py + 0.075 * math.sin(pi * k / n) + 0.004) for k, (px, py) in enumerate(line)]
        slab(line + up[::-1], 0.004, (0, 0, 0.0115), RIPPLE, bevel=0)


@model
def shell():
    with place((0, 0.12, 0.02), (82, 0, 0)):
        scallop(0.11, 0.05, LILAC, PINK, side=-1, sx=1.15, n=5, wave=0.07, amp=0.012, rim=0.014, rim_m=CREAM, per=4, nu=3, thick=0.018)


@model
def star():
    starfish((0, 0, 0), 0.13, CORAL, h=0.045)


@model
def grass():
    rnd = random.Random(7)
    for i in range(7):
        a = i * 51
        with place((0, 0, 0), (0, 0, a)), place((0.03, 0, 0), (0, rnd.uniform(15, 50), 0)):
            cyl(0.02, 0.1, (0, 0, 0), KELP if i % 2 else KELP_L, r2=0.004, sides=4, bevel=0)


build(os.path.join(HERE, "..", "models"))
