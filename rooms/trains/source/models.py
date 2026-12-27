"""Tiny Trains: a model railway that people-sized toys live on. Moles drive it, lanterns help them."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: blue iron, signal red, cream enamel, brass, sleeper wood ------------------------
IRON = mat("#40506e", rough=0.6)
IRON_D = mat("#2a3247", rough=0.6)
IRON_L = mat("#8496b2", rough=0.55)
RED = mat("#c8402f", rough=0.55)
RED_D = mat("#93291f", rough=0.6)
CREAM = mat("#f3e8cf", rough=0.6)
CREAM_D = mat("#d8c7a2", rough=0.65)
BRASS = mat("#e8b044", rough=0.32, metal=0.5)
BRASS_D = mat("#b98330", rough=0.4, metal=0.45)
WOOD = mat("#a87549", rough=0.75)
WOOD_D = mat("#6b4630", rough=0.8)
WOOD_L = mat("#d4a870", rough=0.7)
PLUSH = mat("#dd9b34", rough=0.95)
PLUSH_D = mat("#b57726", rough=0.95)
STONE = mat("#a39d95", rough=0.9)
STONE_D = mat("#7b7674", rough=0.9)
STONE_L = mat("#c6c0b4", rough=0.9)
PINE = mat("#3f7a43", rough=0.9)
PINE_D = mat("#2f6239", rough=0.9)
PINE_L = mat("#6ca24c", rough=0.9)
MOSS = mat("#6a9a45", rough=0.95)
WATER = mat("#5aa7c4", rough=0.25)
STEAM = mat("#f1ebe2", rough=0.95)
STEAM_D = mat("#dad3cd", rough=0.95)
COAL = mat("#282436", rough=0.7)
INK = mat("#1d1c27", rough=0.45)
FUR = mat("#96745f", rough=0.9)
FUR_L = mat("#e0c4a8", rough=0.9)
COAT = mat("#4a68a0", rough=0.85)
PINK = mat("#ee9d94", rough=0.8)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
LAMP = mat("#ffc767", glow=1.1)
WINDOW = mat("#ffcf7d", glow=0.55)
FIRE = mat("#ff9d3c", glow=0.5)
GO = mat("#5fd98a", glow=1.0)
STOP = mat("#ff5c48", glow=1.0)


# --- things used more than once -------------------------------------------------------------------

def rails(length, gauge, sleepers, h=0.05, m=IRON_L, wide=None, bed=None):
    """A straight piece of track along x, lying on the floor. The rails end h above it."""
    wide = wide or gauge * 1.45
    if bed:
        box((length, wide * 1.12, h * 0.35), (0, 0, 0), bed, base=True, bevel=0.01)
    for i in range(sleepers):
        box((0.13, wide, h * 0.6), ((i + 0.5) * length / sleepers - length / 2, 0, 0), WOOD_D, base=True, bevel=0.008, seg=1)
    for s in (-1, 1):
        box((length, 0.045, h * 0.7), (0, s * gauge / 2, h * 0.3), m, base=True, bevel=0.006, seg=1)


def band(R, w, a0, a1, h, m, z=0, n=12, at=(0, 0)):
    """A flat piece of a ring: ballast and rails of a curve."""
    slab(arc(R + w / 2, a0, a1, n, at) + arc(R - w / 2, a1, a0, n, at), h, (0, 0, z), m, bevel=0)


def wheel(r, at, m=RED, w=0.07, spokes=5, side=-1):
    """A spoked wheel that is seen from the front (side=-1) or from the back (side=1)."""
    n, big = (26, True) if r > 0.3 else (14, False)
    with place(at, (90, 0, 0)):
        cyl(r * 0.86, w * 0.6, (0, 0, 0), IRON_D, base=False, sides=n, bevel=0)
        ring(r * 0.88, r * 0.13, (0, 0, 0), IRON_L, sides=n, tube_sides=6, flat=max(1.0, w / (r * 0.26)))
        with place((0, 0, -side * w * 0.42)):
            ring(r * 0.72, r * 0.07, (0, 0, 0), m, sides=n, tube_sides=5)
            for i in range(spokes):
                box((r * 0.15, r * 0.72, w * 0.5), (r * 0.36 * math.sin(2 * pi * i / spokes), r * 0.36 * math.cos(2 * pi * i / spokes), 0), m, rot=(0, 0, -360 * i / spokes), bevel=0.006 if big else 0, seg=1)
            cyl(r * 0.24, w * 0.9, (0, 0, 0), BRASS, base=False, sides=14 if big else 10, bevel=0.01, seg=1)


def buffer(at, side, r=0.075, ln=0.1):
    """A round buffer that points to the right (side=1) or to the left (side=-1)."""
    with place(at, (0, 90 * side, 0)):
        cyl(r * 0.5, ln, (0, 0, 0), IRON_D, sides=10, bevel=0)
        cyl(r, ln * 0.4, (0, 0, ln * 0.6), IRON_L, sides=14, bevel=0.012, seg=1)


def lantern(at, m, s=1.0, hood=IRON_D, cage=None):
    """A round railway lamp that shines to the front."""
    with place(at, scale=s):
        cyl(0.09, 0.09, (0, 0.05, 0), hood, rot=(90, 0, 0), sides=14, bevel=0.012, seg=1)
        cyl(0.068, 0.03, (0, -0.03, 0), m, rot=(90, 0, 0), sides=12, bevel=0.012, seg=1)
        box((0.2, 0.09, 0.025), (0, -0.045, 0.095), hood, bevel=0.01)


def semaphore(ln, m=RED):
    """A signal arm that points to the right from (0, 0, 0)."""
    w = ln * 0.27
    prism([(-0.04, -w / 2), (ln, -w / 2), (ln - w * 0.35, 0), (ln, w / 2), (-0.04, w / 2)], 0.05, (0, 0, 0), m, bevel=0.012, seg=1)
    box((w * 0.32, 0.066, w * 1.02), (ln * 0.72, 0, 0), CREAM, bevel=0.006, seg=1)


def tiny_engine(m=RED):
    """A little toy engine, 0.42 long, that drives to the right (+x) and stands on z = 0."""
    box((0.4, 0.17, 0.05), (0, 0, 0.05), IRON_D, base=True, bevel=0.012, seg=1)
    cyl(0.078, 0.25, (0.19, 0, 0.175), m, rot=(0, -90, 0), sides=14, bevel=0.015)
    cyl(0.082, 0.03, (0.2, 0, 0.175), IRON_D, rot=(0, -90, 0), sides=14, bevel=0.01)
    box((0.13, 0.17, 0.2), (-0.115, 0, 0.1), m, base=True, bevel=0.015, seg=1)
    box((0.18, 0.21, 0.03), (-0.115, 0, 0.3), IRON_D, base=True, bevel=0.012, seg=1)
    cyl(0.03, 0.12, (0.125, 0, 0.24), IRON_D, r2=0.047, sides=12, bevel=0.008)
    ball(0.042, (0.02, 0, 0.255), BRASS, detail=2)
    for s in (-1, 1):
        for x in (-0.12, 0.0, 0.12):
            cyl(0.05, 0.025, (x, s * 0.09, 0.05), BRASS_D, rot=(90, 0, 0), base=False, sides=9, bevel=0)


def tiny_wagon(m, load):
    """A wagon for the little engine, 0.3 long."""
    box((0.3, 0.17, 0.05), (0, 0, 0.05), IRON_D, base=True, bevel=0.012, seg=1)
    box((0.29, 0.18, 0.09), (0, 0, 0.1), m, base=True, bevel=0.012, seg=1)
    for s in (-1, 1):
        for x in (-0.09, 0.09):
            cyl(0.045, 0.025, (x, s * 0.09, 0.045), BRASS_D, rot=(90, 0, 0), base=False, sides=10, bevel=0)
    if load == "coal":
        rock((0.25, 0.15, 0.13), (0, 0, 0.17), COAL, seed=2, detail=1)
    elif load == "logs":
        for y, z in ((-0.045, 0.21), (0.045, 0.21), (0, 0.28)):
            cyl(0.045, 0.26, (-0.13, y, z), WOOD_L, rot=(0, 90, 0), sides=10, bevel=0.006)
    else:
        box((0.27, 0.16, 0.08), (0, 0, 0.19), WINDOW, base=True, bevel=0.006, seg=1)
        box((0.33, 0.21, 0.035), (0, 0, 0.27), CREAM, base=True, bevel=0.014, seg=1)


def fir(at, h, m=PINE, trunk=True, tiers=3, sides=9):
    """A tree from the model shop."""
    with place(at, scale=h):
        if trunk:
            cyl(0.07, 0.2, (0, 0, 0), WOOD_D, sides=8, bevel=0)
        for i in range(tiers):
            k = i / tiers
            cyl(0.36 * (1 - k * 0.62), 0.42 - k * 0.1, (0, 0, 0.14 + 0.62 * k), m, r2=0.05 * (1 - k), sides=sides, bevel=0.02, seg=1, smooth=20, rot=(0, 0, i * 20))


def suitcase(size, at, m, rot=0, strap=BRASS_D):
    w, d, h = size
    with place(at, (0, 0, rot)):
        box((w, d, h), (0, 0, 0), m, base=True, bevel=0.035)
        for s in (-1, 1):
            box((w * 0.1, d * 1.03, h * 1.03), (s * w * 0.27, 0, -0.002), strap, base=True, bevel=0.03)
        tube([(-w * 0.12, -d / 2, h * 0.55), (-w * 0.1, -d / 2 - 0.05, h * 0.6), (w * 0.1, -d / 2 - 0.05, h * 0.6), (w * 0.12, -d / 2, h * 0.55)], 0.018, IRON_D, sides=6)


def clock(r, at, hour=35, minute=-60):
    """A round station clock that looks to the front."""
    with place(at):
        cyl(r, 0.13, (0, 0.065, 0), IRON_D, rot=(90, 0, 0), sides=28, bevel=0.03)
        cyl(r * 0.84, 0.03, (0, -0.055, 0), CREAM, rot=(90, 0, 0), sides=26, bevel=0.008)
        ring(r * 0.88, r * 0.09, (0, -0.075, 0), BRASS, rot=(90, 0, 0), sides=26, tube_sides=6)
        for i in range(4):
            a = i * pi / 2
            box((0.035, 0.015, 0.05), (r * 0.66 * math.sin(a), -0.09, r * 0.66 * math.cos(a)), INK, rot=(0, math.degrees(a), 0), bevel=0)
        with place((0, -0.095, 0)):
            box((0.036, 0.014, r * 0.42), (0, 0, 0), INK, rot=(0, hour, 0), base=True, bevel=0)
            box((0.03, 0.014, r * 0.6), (0, -0.004, 0), RED, rot=(0, minute, 0), base=True, bevel=0)
            cyl(0.035, 0.03, (0, 0.01, 0), RED, rot=(90, 0, 0), sides=10, bevel=0)


# --- furniture ------------------------------------------------------------------------------------

@model
def desk():
    """A flat wagon on its own bit of track."""
    rails(1.9, 0.68, 5, 0.05)
    for sx in (-1, 1):
        for sy in (-1, 1):
            wheel(0.2, (sx * 0.6, sy * 0.36, 0.25), side=sy, spokes=4, w=0.08)
        box((0.09, 0.98, 0.2), (sx * 0.915, 0, 0.5), IRON_D, bevel=0.02)
        for sy in (-1, 1):
            buffer((sx * 0.95, sy * 0.3, 0.5), sx, 0.09, 0.095)
    box((1.76, 0.56, 0.12), (0, 0, 0.42), IRON_D, base=True, bevel=0.02)
    box((1.84, 0.96, 0.16), (0, 0, 0.53), RED, base=True, bevel=0.03)
    for sx in (-1, 0, 1):
        for sy in (-1, 1):
            box((0.08, 0.03, 0.17), (sx * 0.84, sy * 0.485, 0.525), BRASS, base=True, bevel=0.008, seg=1)
    for i in range(4):
        box((1.88, 0.24, 0.06), (0, -0.375 + i * 0.25, 0.71), [WOOD_L, WOOD, WOOD_L, WOOD][i], bevel=0.015, seg=1)
    # the monitor is a signal: two lamps and an arm above the screen
    cyl(0.17, 0.03, (0, 0.27, 0.74), IRON_D, sides=20, bevel=0.01)
    cyl(0.05, 0.3, (0, 0.27, 0.74), IRON_L, sides=12, bevel=0)
    with to_viewer(0, 0.2):
        box((1.06, 0.09, 0.66), (0, 0.2, 1.25), IRON_D, bevel=0.035)
        box((1.1, 0.06, 0.05), (0, 0.19, 0.93), BRASS, bevel=0.012)
        with node("screen", (0, 0.148, 1.255)):
            quad(0.92, 0.52, (0, 0.148, 1.255), SCREEN)
        lantern((-0.36, 0.2, 1.64), STOP, 0.95)
        lantern((-0.13, 0.2, 1.64), GO, 0.95)
        cyl(0.03, 0.34, (0.3, 0.2, 1.55), CREAM, sides=10, bevel=0.005)
        ball(0.045, (0.3, 0.2, 1.9), BRASS, detail=2)
        with place((0.3, 0.165, 1.78), (0, -24, 0)):
            semaphore(0.3)
    box((0.58, 0.21, 0.03), (0, -0.24, 0.755), IRON, bevel=0.012)
    for r in range(3):
        for c in range(9):
            if r == 0 and 1 < c < 7:
                continue
            box((0.046, 0.044, 0.02), (-0.224 + c * 0.056, -0.3 + r * 0.06, 0.778), BRASS if (r + c) % 7 == 3 else CREAM, bevel=0)
    box((0.27, 0.044, 0.02), (0, -0.3, 0.778), CREAM, bevel=0)
    ball(0.045, (0.4, -0.24, 0.755), CREAM, scale=(0.8, 1.2, 0.6), detail=2)
    # a mug of cocoa, tickets and the engine that is being repaired
    cyl(0.062, 0.12, (-0.52, -0.2, 0.74), CREAM, sides=16, bevel=0.012)
    cyl(0.05, 0.012, (-0.52, -0.2, 0.855), WOOD_D, sides=12, bevel=0)
    ring(0.04, 0.014, (-0.595, -0.2, 0.8), CREAM, rot=(90, 0, 0), sides=12, tube_sides=6)
    for i, m in enumerate((CREAM, PLUSH, CREAM)):
        box((0.26, 0.15, 0.016), (-0.68 + i * 0.012, 0.16, 0.75 + i * 0.016), m, rot=(0, 0, 14 - i * 16), bevel=0.004, seg=1)
    with place((0.72, 0.18, 0.74), (0, 0, 62), 0.95):
        tiny_engine(IRON)


@model
def chair():
    """A spring buffer to sit on, with a driving wheel as its back."""
    lathe([(0, 0), (0.31, 0), (0.33, 0.03), (0.31, 0.07), (0.17, 0.1), (0, 0.1)], m=IRON_D, sides=22)
    cyl(0.075, 0.26, (0, 0, 0.08), IRON_L, sides=12, bevel=0)
    for i in range(4):
        ring(0.155, 0.032, (0, 0, 0.125 + i * 0.062), BRASS, rot=(5, 0, 0), sides=18, tube_sides=6)
    cyl(0.32, 0.05, (0, 0, 0.33), IRON_D, sides=24, bevel=0.018)
    blob((0.62, 0.58, 0.13), (0, 0, 0.405), RED, power=4, detail=20)
    for s in (-1, 1):
        tube([(s * 0.18, 0.2, 0.35), (s * 0.2, 0.33, 0.42), (s * 0.2, 0.35, 0.66)], 0.032, IRON_D, sides=8, smooth_path=2)
    with place((0, 0.35, 0.86), (-6, 0, 0)):
        ring(0.29, 0.055, (0, 0, 0), IRON_D, rot=(90, 0, 0), sides=28, tube_sides=8)
        for i in range(5):
            with place(rot=(0, 72 * i, 0)):
                box((0.07, 0.05, 0.25), (0, 0, 0.03), RED, base=True, bevel=0.015, seg=1)
        cyl(0.095, 0.12, (0, 0.06, 0), BRASS, rot=(90, 0, 0), sides=16, bevel=0.025)


@model
def helper_desk():
    """An open suitcase on wheels, and a ticket drum to sit on."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.075, 0.05, (sx * 0.28, 0.2 + sy * 0.17, 0.075), IRON_D, rot=(90, 0, 0), base=False, sides=14, bevel=0.012)
            box((0.05, 0.05, 0.12), (sx * 0.28, 0.2 + sy * 0.12, 0.08), IRON_L, base=True, bevel=0.01, seg=1)
    box((0.76, 0.46, 0.22), (0, 0.2, 0.19), PLUSH, base=True, bevel=0.04)
    for s in (-1, 1):
        box((0.09, 0.475, 0.23), (s * 0.21, 0.2, 0.186), WOOD_D, base=True, bevel=0.035)
        ball(0.045, (s * 0.36, -0.01, 0.38), BRASS, detail=2)
        ball(0.045, (s * 0.36, 0.41, 0.38), BRASS, detail=2)
    box((0.7, 0.4, 0.035), (0, 0.19, 0.405), CREAM, base=True, bevel=0.012)
    box((0.42, 0.18, 0.018), (0, 0.1, 0.447), IRON, bevel=0.006)
    for r in range(2):
        for c in range(6):
            box((0.052, 0.055, 0.014), (-0.15 + c * 0.06, 0.07 + r * 0.065, 0.458), CREAM, bevel=0)
    # the lid holds the screen
    with to_viewer(0, 0.3):
        with place((0, 0.32, 0.43), (-13, 0, 0)):
            box((0.58, 0.09, 0.42), (0, 0.03, 0), PLUSH, base=True, bevel=0.035)
            box((0.5, 0.03, 0.34), (0, -0.015, 0.04), IRON_D, base=True, bevel=0.012)
            with node("screen", (0, -0.034, 0.21)):
                quad(0.43, 0.27, (0, -0.034, 0.21), SCREEN)
            for s in (-1, 1):
                box((0.07, 0.1, 0.05), (s * 0.18, 0.03, 0.4), BRASS, bevel=0.012, seg=1)
    cyl(0.17, 0.2, (0, -0.35, 0), RED, sides=20, bevel=0.02)
    for z in (0.045, 0.155):
        ring(0.17, 0.016, (0, -0.35, z), BRASS, sides=20, tube_sides=5)
    blob((0.35, 0.33, 0.08), (0, -0.35, 0.235), CREAM, power=4, detail=14)


def ticket_front(x, y, z, w=0.6, h=0.25):
    box((w, 0.05, h), (x, y, z), WOOD_L, bevel=0.018)
    box((w * 0.42, 0.02, h * 0.36), (x, y - 0.028, z + h * 0.17), CREAM, bevel=0.005, seg=1)
    tube([(x - 0.08, y - 0.02, z - h * 0.2), (x - 0.07, y - 0.075, z - h * 0.2), (x + 0.07, y - 0.075, z - h * 0.2), (x + 0.08, y - 0.02, z - h * 0.2)], 0.022, BRASS, sides=7)


@model
def cabinet():
    """The ticket office's wall of drawers, rolled timetables and lost luggage, under a clock."""
    box((1.42, 0.66, 0.1), (0, 0.06, 0), IRON_D, base=True, bevel=0.02)
    box((1.34, 0.58, 1.02), (0, 0.08, 0.1), IRON, base=True, bevel=0.035)
    box((1.46, 0.72, 0.07), (0, 0.05, 1.12), WOOD_L, base=True, bevel=0.022)
    for s in (-1, 1):
        for i in range(2):
            ticket_front(s * 0.32, -0.22, 0.28 + i * 0.28)
    with node("drawer", (0, -0.22, 0.95)):
        ticket_front(0, -0.22, 0.95, 1.24, 0.27)
        box((1.12, 0.46, 0.03), (0, 0.02, 0.84), WOOD_D, bevel=0)
        for s in (-1, 1):
            box((0.03, 0.46, 0.18), (s * 0.56, 0.02, 0.9), WOOD, bevel=0.004, seg=1)
        for i in range(4):
            for j in range(3):
                box((0.23, 0.025, 0.2), (-0.41 + i * 0.273, -0.1 + j * 0.11, 0.86 + 0.012 * ((i + j) % 3)), [CREAM, PLUSH, RED, MOSS][(i + 2 * j) % 4], base=True, rot=(-8, 0, 0), bevel=0.004, seg=1)
    # pigeonholes with rolled timetables: the shelf leans back, so that the rolls are seen from above
    box((1.34, 0.08, 0.78), (0, 0.33, 1.19), IRON_D, base=True, bevel=0.012)
    for i in range(5):
        box((0.05, 0.4, 0.78), (-0.645 + i * 0.3225, 0.13, 1.19), IRON, base=True, bevel=0.012, seg=1)
    for z in (1.21, 1.57, 1.95):
        box((1.36, 0.42, 0.045), (0, 0.13, z), IRON, bevel=0.012, seg=1)
    rnd = random.Random(4)
    cols = [CREAM, RED, PLUSH, MOSS, IRON_L, CREAM_D]
    for i in range(4):
        for j, z in enumerate((1.235, 1.595)):
            x = -0.484 + i * 0.3225
            for dx, dz in ((-0.065, 0.062), (0.065, 0.062), (0, 0.175)):
                r = rnd.uniform(0.052, 0.064)
                y = -0.12 - rnd.uniform(0, 0.09)
                m = cols[rnd.randrange(6)]
                cyl(r, 0.36, (x + dx, y, z + dz), m, rot=(-90, 0, 0), sides=12, bevel=0.01, seg=1)
                cyl(r * 0.5, 0.02, (x + dx, y - 0.006, z + dz), WOOD_D, rot=(-90, 0, 0), sides=8, bevel=0)
    box((1.46, 0.54, 0.08), (0, 0.11, 1.97), RED, base=True, bevel=0.03)
    clock(0.25, (0, 0.03, 2.3))
    suitcase((0.4, 0.26, 0.3), (-0.48, 0.1, 2.05), PLUSH, 6, WOOD_D)
    suitcase((0.36, 0.28, 0.2), (0.48, 0.1, 2.05), WOOD, -8, WOOD_D)


@model
def machine():
    """A signal box's lever frame: pull one, and a train goes another way."""
    box((1.72, 1.1, 0.1), (0, 0.05, 0), WOOD_D, base=True, bevel=0.025)
    for i in range(5):
        box((0.33, 1.02, 0.03), (-0.68 + i * 0.34, 0.05, 0.095), WOOD if i % 2 else WOOD_L, base=True, bevel=0.01, seg=1)
    # the frame that the levers come out of
    prism([(-0.76, 0), (0.76, 0), (0.76, 0.56), (0.7, 0.64), (-0.7, 0.64), (-0.76, 0.56)], 0.5, (0, -0.16, 0.12), IRON, bevel=0.045, seg=2)
    box((1.42, 0.4, 0.05), (0, -0.2, 0.755), IRON_D, base=True, bevel=0.015)
    levers = [(-0.6, RED, 24), (-0.3, CREAM, 24), (0.0, PLUSH, -8), (0.28, IRON_L, 24)]
    for i, (x, m, a) in enumerate(levers + [(0.55, None, 0)]):
        box((0.13, 0.03, 0.2), (x, -0.42, 0.5), CREAM if i != 4 else BRASS, bevel=0.012, seg=1)
        cyl(0.03, 0.02, (x, -0.43, 0.51), [RED, INK, PLUSH, IRON, RED][i], rot=(90, 0, 0), sides=10, bevel=0)
        if m is None:
            continue
        with place((x, -0.25, 0.8), (-a, 0, 0)):
            box((0.075, 0.075, 0.36), (0, 0, -0.02), m, base=True, bevel=0.018, seg=1)
            cyl(0.03, 0.2, (0, 0, 0.32), IRON_L, sides=10, bevel=0)
            ball(0.048, (0, 0, 0.53), IRON_L, detail=2)
    box((0.2, 0.2, 0.1), (0.55, -0.33, 0.79), BRASS_D, bevel=0.025)
    with node("lever", (0.55, -0.35, 0.85)):
        cyl(0.07, 0.18, (0.55, -0.35, 0.85), BRASS, rot=(0, 90, 0), base=False, sides=16, bevel=0.015)
        box((0.085, 0.085, 0.3), (0.55, -0.35, 0.85), RED, base=True, bevel=0.02, seg=1)
        cyl(0.034, 0.24, (0.55, -0.35, 1.12), IRON_L, sides=10, bevel=0)
        ball(0.075, (0.55, -0.35, 1.37), BRASS, detail=3)
    # the diagram of the tracks, tilted to the viewer
    for s in (-1, 1):
        box((0.1, 0.1, 1.25), (s * 0.72, 0.36, 0.1), IRON_D, base=True, bevel=0.02)
    with place((0, 0.3, 1.62), (-14, 0, 0)):
        box((1.66, 0.12, 0.86), (0, 0, 0), IRON_D, bevel=0.04)
        box((1.72, 0.08, 0.94), (0, 0.03, 0), WOOD_L, bevel=0.04)
        y = -0.075
        for pts in ([(-0.7, -0.22), (0.7, -0.22)], [(-0.45, -0.22), (-0.22, 0.02), (0.7, 0.02)], [(-0.05, 0.02), (0.16, 0.25), (0.7, 0.25)], [(-0.7, 0.18), (-0.35, 0.18)]):
            tube([(x, y, z) for x, z in pts], 0.022, CREAM, sides=6)
        for x, z, m in ((-0.62, -0.22, GO), (0.2, -0.22, STOP), (0.6, 0.02, GO), (0.05, 0.02, LAMP), (0.6, 0.25, STOP), (-0.36, 0.18, LAMP)):
            ball(0.052, (x, y - 0.01, z), m, scale=(1, 0.6, 1), detail=2)
    # bell and signal on top
    cyl(0.03, 0.12, (-0.45, 0.4, 2.02), IRON_D, sides=8, bevel=0)
    lathe([(0, 0.2), (0.06, 0.19), (0.1, 0.1), (0.15, 0.02), (0.17, 0), (0, 0)], (-0.45, 0.4, 2.12), BRASS, sides=18)
    ball(0.035, (-0.45, 0.4, 2.33), IRON_D, detail=1)
    cyl(0.045, 0.66, (0.42, 0.4, 2.02), CREAM, sides=12, bevel=0.01)
    ball(0.06, (0.42, 0.4, 2.7), BRASS, detail=2)
    with node("sway_arm", (0.42, 0.33, 2.52)):
        with place((0.42, 0.34, 2.52), (0, 158, 0)):
            semaphore(0.5)
    light((0, -0.4, 1.6), "#ffc470", 0.6, 2.4)


@model
def whiteboard():
    """The departures board: iron platform posts, a scalloped canopy edge and a lamp at each end."""
    for s in (-1, 1):
        with place((s * 1.2, 0.05, 0)):
            box((0.26, 0.62, 0.08), (0, 0, 0), STONE_D, base=True, bevel=0.025)
            lathe([(0, 0), (0.1, 0), (0.11, 0.05), (0.075, 0.12), (0.06, 0.2), (0.055, 1.86), (0.095, 1.92), (0.095, 1.98), (0, 1.98)], (0, 0, 0.07), IRON, sides=14)
            ring(0.065, 0.022, (0, 0, 0.7), BRASS, sides=14, tube_sides=6)
            ball(0.06, (0, 0, 2.1), BRASS, detail=2)
    box((2.3, 0.1, 1.3), (0, 0, 1.4), RED, bevel=0.035)
    box((2.2, 0.1, 1.2), (0, -0.012, 1.4), CREAM, bevel=0.02)
    with node("board", (0, -0.066, 1.4)):
        quad(2.08, 1.08, (0, -0.066, 1.4), mat("#fbf5e6", rough=0.5, name="board"))
    # the canopy's edge
    box((2.46, 0.2, 0.06), (0, 0.0, 2.24), IRON_D, bevel=0.018)
    n = 9
    w = 2.4 / n
    for i in range(n):
        x = -1.2 + (i + 0.5) * w
        prism([(-w * 0.49, 0.07)] + [(w * 0.49 * math.cos(a), 0.0 + w * 0.42 * math.sin(a)) for a in (pi + pi * k / 6 for k in range(7))] + [(w * 0.49, 0.07)], 0.05, (x, -0.09, 2.15), RED if i % 2 == 0 else CREAM, bevel=0.01, seg=1)
    clock(0.2, (0, -0.01, 2.38), 100, 0)
    box((1.6, 0.17, 0.05), (0, -0.11, 0.675), WOOD_L, bevel=0.015)
    with place((-0.4, -0.12, 0.7), scale=0.56):
        tiny_engine(RED)
    with place((-0.63, -0.12, 0.7), scale=0.56):
        tiny_wagon(PLUSH, "coal")
    for i, m in enumerate((RED, IRON, PLUSH)):
        cyl(0.025, 0.17, (0.15 + i * 0.22, -0.11, 0.725), m, rot=(0, 90, 0), sides=10, bevel=0.006)


@model
def sofa():
    """An open carriage with a plush bench."""
    rails(2.8, 0.76, 6, 0.05)
    for sx in (-1, 1):
        wheel(0.15, (sx * 0.84, -0.42, 0.2), spokes=5, w=0.08)
        box((0.09, 0.98, 0.13), (sx * 1.3, 0.05, 0.27), IRON_D, bevel=0.02)
        for y in (-0.24, 0.34):
            buffer((sx * 1.33, y, 0.27), sx, 0.08, 0.1)
        # the ends of the carriage are the arms
        prism([(-0.5, 0), (0.5, 0), (0.5, 0.95), (0.36, 0.95), (0.1, 0.52), (-0.4, 0.46), (-0.5, 0.38)], 0.17, (sx * 1.19, 0.08, 0.26), RED, rot=(0, 0, 90), bevel=0.045, seg=2)
    box((2.5, 1.0, 0.11), (0, 0.06, 0.2), IRON_D, base=True, bevel=0.02)
    box((2.3, 0.08, 0.13), (0, -0.4, 0.25), BRASS, base=True, bevel=0.02)
    for sx in (-1, 1):
        blob((1.05, 0.88, 0.2), (sx * 0.54, -0.02, 0.33), PLUSH, power=5.5, detail=16)
        blob((1.05, 0.2, 0.42), (sx * 0.54, 0.4, 0.62), PLUSH, power=5, detail=16, rot=(-8, 0, 0))
        for i in range(3):
            ball(0.032, (sx * 0.54 + (i - 1) * 0.3, 0.305, 0.65), BRASS, detail=1)
    # the wall with its windows and the edge of the roof
    box((2.52, 0.12, 0.62), (0, 0.55, 0.26), RED, base=True, bevel=0.03)
    box((2.52, 0.12, 0.62), (0, 0.55, 0.87), CREAM, base=True, bevel=0.03)
    box((2.56, 0.15, 0.055), (0, 0.55, 0.88), BRASS, bevel=0.015)
    for i in range(4):
        box((0.46, 0.14, 0.36), (-0.9 + i * 0.6, 0.55, 1.19), WOOD, bevel=0.03)
        box((0.36, 0.17, 0.26), (-0.9 + i * 0.6, 0.55, 1.19), WINDOW, bevel=0.02)
    blob((2.7, 0.3, 0.17), (0, 0.52, 1.53), IRON, power=5, detail=20)
    with place((0.8, 0.1, 0.62), (-24, 0, -14)):
        blob((0.46, 0.17, 0.4), (0, 0, 0), CREAM, power=4, detail=16)
        ring(0.1, 0.022, (0, -0.08, 0), RED, rot=(90, 0, 0), sides=16, tube_sides=6)
    light((0, -0.3, 1.2), "#ffc470", 0.35, 2.2)


# --- the big things -------------------------------------------------------------------------------

@model
def prop():
    """A giant toy engine under steam."""
    with place((0, 0.05, 0), (0, 0, 20)):
        # ballast, sleepers and rails
        slab(curve([(-1.72, -0.78), (0, -0.9), (1.72, -0.78), (1.72, 0.78), (0, 0.9), (-1.72, 0.78)], 3, True), 0.15, (0, 0, 0), STONE, bevel=0.06)
        rnd = random.Random(7)
        for i in range(14):
            s = -1 if i % 2 else 1
            rock((rnd.uniform(0.2, 0.32), rnd.uniform(0.16, 0.24), rnd.uniform(0.14, 0.24)), (-1.55 + i * 0.235, s * rnd.uniform(0.86, 0.95), 0), [STONE_L, STONE_D, STONE][i % 3], seed=i, detail=1)
        for i in range(7):
            box((0.24, 1.6, 0.09), (-1.5 + i * 0.5, 0, 0.14), WOOD_D, base=True, bevel=0.02, seg=1)
        for s in (-1, 1):
            box((3.5, 0.11, 0.1), (0, s * 0.56, 0.21), IRON_L, base=True, bevel=0.02)
        z = 0.31  # the top of the rails
        # the wheels, big and red, with their rod
        for s in (-1, 1):
            for x in (0.22, 1.12):
                wheel(0.43, (x, s * 0.6, z + 0.42), RED, w=0.17, spokes=7, side=s)
            for x in (-1.12, -0.6):
                wheel(0.24, (x, s * 0.6, z + 0.235), RED, w=0.15, spokes=5, side=s)
            box((1.1, 0.06, 0.11), (0.67, s * 0.76, z + 0.28), BRASS, bevel=0.025)
            for x in (0.22, 1.12):
                cyl(0.075, 0.1, (x, s * 0.76, z + 0.28), IRON_L, rot=(90, 0, 0), base=False, sides=14, bevel=0.015)
            # the cylinder that drives them
            cyl(0.19, 0.56, (-1.14, s * 0.64, z + 0.62), IRON_D, rot=(0, 90, 0), sides=20, bevel=0.03)
            cyl(0.2, 0.05, (-0.86, s * 0.64, z + 0.62), BRASS, rot=(0, 90, 0), base=False, sides=20, bevel=0.015)
            tube([(-0.6, s * 0.72, z + 0.62), (0.22, s * 0.78, z + 0.3)], 0.045, IRON_L, sides=8)
        box((3.1, 0.8, 0.26), (0, 0, z + 0.45), IRON_D, base=True, bevel=0.03)
        # the front beam
        box((0.16, 1.5, 0.34), (-1.6, 0, z + 0.36), RED, base=True, bevel=0.035)
        box((0.17, 1.2, 0.07), (-1.61, 0, z + 0.5), CREAM, base=True, bevel=0.015, seg=1)
        for s in (-1, 1):
            buffer((-1.66, s * 0.52, z + 0.54), -1, 0.17, 0.18)
            box((2.1, 0.3, 0.07), (-0.35, s * 0.58, z + 0.9), CREAM, base=True, bevel=0.02)
        # the boiler
        b = z + 1.2
        cyl(0.56, 1.75, (-1.0, 0, b), RED, rot=(0, 90, 0), sides=36, bevel=0.03)
        for x in (-0.62, -0.02, 0.5):
            cyl(0.585, 0.09, (x, 0, b), BRASS, rot=(0, 90, 0), base=False, sides=36, bevel=0.015)
        cyl(0.6, 0.55, (-1.5, 0, b), IRON_D, rot=(0, 90, 0), sides=36, bevel=0.05, seg=3)
        cyl(0.47, 0.1, (-1.5, 0, b), IRON, rot=(0, -90, 0), sides=30, bevel=0.04)
        cyl(0.13, 0.08, (-1.59, 0, b), BRASS, rot=(0, -90, 0), sides=16, bevel=0.02)
        box((0.05, 0.62, 0.09), (-1.61, 0, b), IRON_L, rot=(32, 0, 0), bevel=0.015, seg=1)
        # the lamp on the front
        with place((-1.36, 0, b + 0.57), (0, 0, -90), 0.92):
            box((0.32, 0.26, 0.3), (0, 0, 0), IRON_D, base=True, bevel=0.03)
            cyl(0.155, 0.1, (0, -0.12, 0.16), BRASS, rot=(90, 0, 0), sides=20, bevel=0.02)
            cyl(0.115, 0.04, (0, -0.21, 0.16), LAMP, rot=(90, 0, 0), sides=18, bevel=0.015)
        light((-2.1, -0.1, b + 0.5), "#ffcf85", 1.3, 4.2)
        # chimney, dome, bell
        with place((-0.9, 0, b + 0.48)):
            lathe([(0, 0), (0.34, 0), (0.33, 0.08), (0.23, 0.16), (0.21, 0.5), (0.36, 0.72), (0.38, 0.84), (0.31, 0.86), (0.22, 0.74), (0, 0.72)], m=IRON_D, sides=28)
            ring(0.375, 0.045, (0, 0, 0.79), BRASS, sides=28, tube_sides=8)
        lathe([(0, 0), (0.36, 0), (0.34, 0.07), (0.27, 0.12), (0.27, 0.27), (0.2, 0.4), (0.1, 0.46), (0, 0.47)], (-0.3, 0, b + 0.5), BRASS, sides=28)
        cyl(0.05, 0.3, (0.28, 0.14, b + 0.52), BRASS, sides=12, bevel=0.012)
        cyl(0.085, 0.09, (0.28, 0.14, b + 0.78), BRASS, sides=14, bevel=0.02)
        # the cab: walls with windows, a glowing fire and a round roof
        c = 1.13
        for s in (-1, 1):
            box((0.96, 0.08, 0.72), (c, s * 0.62, z + 0.86), RED, base=True, bevel=0.025)
            box((0.84, 0.1, 0.07), (c, s * 0.62, z + 1.56), BRASS, base=True, bevel=0.015)
            for x in (-0.42, 0.4):
                box((0.13, 0.08, 0.62), (c + x, s * 0.62, z + 1.58), RED, base=True, bevel=0.02)
            cyl(0.21, 0.03, (c, s * 0.665, z + 1.21), BRASS, rot=(90, 0, 0), base=False, sides=24, bevel=0.01)
            cyl(0.17, 0.05, (c, s * 0.67, z + 1.21), CREAM, rot=(90, 0, 0), base=False, sides=24, bevel=0.01)
        text("7", 0.3, (c, -0.7, z + 1.21), RED_D, depth=0.025)
        box((0.08, 1.24, 1.32), (c - 0.44, 0, z + 0.86), RED, base=True, bevel=0.02)
        box((0.62, 1.12, 0.6), (c - 0.02, 0, z + 1.4), FIRE, base=True, bevel=0.02)
        prism([(0.8 * math.cos(a), 0.34 * math.sin(a)) for a in (pi * i / 14 for i in range(15))], 1.24, (c + 0.02, 0, z + 2.14), IRON_D, rot=(0, 0, 90), bevel=0.05)
        prism([(0.72 * math.cos(a), 0.34 * math.sin(a)) for a in (pi * i / 14 for i in range(15))], 1.3, (c + 0.02, 0, z + 2.11), CREAM_D, rot=(0, 0, 90), bevel=0.02)
        # the coal
        box((0.16, 1.24, 0.72), (c + 0.5, 0, z + 0.72), RED_D, base=True, bevel=0.025)
        # steam: a few big puffs that float above the chimney
        with node("bob_steam", (-0.9, 0, 3.2)):
            for x, y, h, r, m in ((-0.88, 0, 3.1, 0.27, STEAM_D), (-0.68, 0.05, 3.42, 0.42, STEAM), (-0.95, 0.12, 3.6, 0.25, STEAM_D), (-0.28, 0.1, 3.72, 0.38, STEAM), (0.1, 0.14, 4.0, 0.27, STEAM), (0.36, 0.16, 4.2, 0.15, STEAM_D)):
                ball(r, (x, y, h), m, scale=(1.08, 1, 0.9), detail=3)
        effect("smoke", (-0.9, 0, 2.9), "#efe8de", 0.6)
        light((0.6, -1.4, 1.5), "#ffb866", 0.8, 3.6)


def house(at, w, d, h, wall, roof, rot=0, lit=True, door=True):
    with place(at, (0, 0, rot)):
        box((w, d, h), (0, 0, 0), wall, base=True, bevel=0.015, seg=1)
        prism([(-w * 0.62, 0), (w * 0.62, 0), (w * 0.62, 0.03), (0, h * 0.62), (-w * 0.62, 0.03)], d * 1.16, (0, 0, h * 0.94), roof, bevel=0.015, seg=1)
        if door:
            box((w * 0.24, 0.02, h * 0.55), (-w * 0.18, -d / 2 - 0.004, 0), WOOD_D, base=True, bevel=0)
            box((w * 0.26, 0.02, h * 0.34), (w * 0.22, -d / 2 - 0.004, h * 0.5), WINDOW if lit else IRON, bevel=0)
        for s in (-1, 1):
            box((0.02, d * 0.36, h * 0.36), (s * (w / 2 + 0.003), 0, h * 0.52), WINDOW if lit else IRON, bevel=0)


def peak(at, r, h, seed, m=STONE, snow=False):
    """A faceted mountain, with snow on it from two thirds of its height."""
    def rough(x, y, z):
        n = noise.noise(Vector((x * 5 + seed * 5.3, y * 5, z * 2)))
        k = 1 + 0.8 * n
        return (x * k, y * k, z)

    slope = [(r, 0), (r * 0.84, h * 0.14), (r * 0.66, h * 0.33), (r * 0.44, h * 0.55), (r * 0.26, h * 0.76), (r * 0.09, h * 0.94), (0, h)]

    def wide(z):
        """How wide the mountain is at the height z."""
        for (r1, z1), (r2, z2) in zip(slope, slope[1:]):
            if z <= z2:
                return r1 + (r2 - r1) * (z - z1) / (z2 - z1)
        return 0

    lathe(slope, at, m, sides=9, smooth=5, bend=rough)
    if snow:
        def ragged(x, y, z):
            if z < h * 0.7:
                low = z + h * 0.07 * math.sin(math.atan2(y, x) * 4 + seed)
                k = wide(low) / wide(z)
                x, y, z = x * k, y * k, low
            return rough(x, y, z)

        lathe([(wide(h * k) * 1.08 + 0.008, h * k) for k in (0.66, 0.76, 0.86, 0.94)] + [(0, h * 1.02)], at, STEAM, sides=9, smooth=5, bend=ragged)


T = 0.5      # how high the layout's board is
RT = 1.13    # the radius of the little train's track


def riding(a):
    """On the round track at the angle a, looking the way the train goes."""
    return place((RT * math.cos(math.radians(a)), RT * math.sin(math.radians(a)), T + 0.085), (0, 0, a + 90))


def layout(stage):
    """The model railway: from a bare board to a mountain with a village and two trains."""
    # the round table
    cyl(1.4, 0.1, (0, 0, T - 0.1), WOOD_L, sides=40, bevel=0.025)
    # a drum under it, with a band, so that it stands on the floor and does not float
    body, trim = (WOOD, WOOD_D) if stage == 1 else (IRON, IRON_D) if stage == 2 else (IRON, RED) if stage == 3 else (IRON, BRASS)
    cyl(1.2, T - 0.12, (0, 0, 0.04), body, sides=40, r2=1.3, bevel=0.02)
    cyl(1.27, 0.09, (0, 0, 0), IRON_D if stage > 1 else WOOD_D, sides=40, bevel=0.025)
    for i in range(12):
        a = 15 + i * 30
        with place(rot=(0, 0, a)):
            box((0.05, 0.12, T - 0.17), (1.245, 0, 0.06), trim, rot=(0, 13, 0), base=True, bevel=0.015, seg=1)
    if stage > 2:
        ring(1.4, 0.035, (0, 0, T - 0.05), trim, sides=40, tube_sides=6)
    # the ground
    if stage == 2:
        slab(curve([(-0.9, -0.5), (-0.2, -0.78), (0.6, -0.55), (0.75, 0.2), (0.1, 0.45), (-0.75, 0.25)], 4, True), 0.035, (0, 0, T), MOSS, bevel=0.012, seg=1)
    if stage > 2:
        cyl(1.35, 0.035, (0, 0, T), MOSS, sides=40, bevel=0.015)
    # the track grows into a circle
    a0, a1 = (195, 300) if stage == 1 else (0, 360)
    n = 12 if stage == 1 else 36
    g = 0.16
    if stage > 1:
        band(RT, 0.35, a0, a1, 0.05, STONE if stage > 2 else CREAM_D, T, n)
    step = 15
    for a in range(a0 + 7, a1, step):
        with place(rot=(0, 0, a)):
            box((0.29, 0.085, 0.03), (RT, 0, T + 0.035), WOOD_D, base=True, bevel=0)
    for s in (-1, 1):
        band(RT + s * g / 2, 0.034, a0, a1, 0.032, IRON_L, T + 0.058, n)
    if stage == 1:
        # a buffer stop, a roll of plans and one brave tree
        with place((RT * math.cos(math.radians(300)), RT * math.sin(math.radians(300)), T), (0, 0, 30)):
            for s in (-1, 1):
                box((0.06, 0.06, 0.2), (s * 0.1, 0, 0), IRON_D, base=True, bevel=0.01, seg=1)
            box((0.34, 0.07, 0.1), (0, 0, 0.17), RED, base=True, bevel=0.02, seg=1)
        box((0.8, 0.56, 0.012), (-0.02, 0.1, T), CREAM, rot=(0, 0, 14), base=True, bevel=0)
        ring(0.17, 0.014, (-0.02, 0.1, T + 0.012), IRON_L, sides=20, tube_sides=5)
        cyl(0.035, 0.62, (-0.35, 0.5, T + 0.04), CREAM_D, rot=(0, 90, 12), sides=10, bevel=0)
        fir((0.5, -0.35, T), 0.34)
        return
    if stage == 2:
        with riding(250):
            tiny_engine(RED)
        with riding(229):
            tiny_wagon(PLUSH, "coal")
        fir((0.45, 0.0, T + 0.03), 0.42)
        fir((0.2, 0.18, T + 0.03), 0.34, PINE_L)
        house((-0.35, -0.12, T + 0.03), 0.42, 0.32, 0.26, CREAM, RED, 14)
        light((0, -0.6, 1.3), "#ffcf7a", 0.25, 2)
        return

    # the mountain: a tunnel over the track, and peaks behind the village
    H = {3: 0.72, 4: 0.98, 5: 1.2}[stage]

    def tunnel(u, v):
        a = math.radians(41 + 98 * u)
        c, d = math.cos(2 * pi * v), math.sin(2 * pi * v)
        k = 1 + 0.1 * math.sin(u * 9 + 1) + 0.05 * math.sin(u * 23)
        r = RT + 0.265 * abs(c) ** 0.8 * (1 if c > 0 else -1)
        return (r * math.cos(a), r * math.sin(a), max(0, d) ** 0.8 * 0.45 * k)

    loft(tunnel, 12, 14, MOSS, (0, 0, T + 0.02), smooth=20)
    peak((0, 0.6, T), 0.58, H, 2, snow=stage > 3)
    peak((-0.62, 0.6, T), 0.42, H * 0.62, 5, snow=stage > 4)
    peak((0.6, 0.62, T), 0.4, H * 0.5, 9, STONE_D)
    for a in (36, 144):
        with place((RT * math.cos(math.radians(a)), RT * math.sin(math.radians(a)), T + 0.03), (0, 0, a)):
            # a stone arch around the track; its opening looks along the track
            o = arc(0.27, 0, 180, 10, (0, 0.2)) + [(-0.27, 0), (-0.17, 0)] + arc(0.17, 180, 0, 10, (0, 0.2)) + [(0.17, 0), (0.27, 0)]
            prism(o, 0.14, (0, 0, 0), STONE_L, bevel=0.015, seg=1)
            prism(arc(0.18, 0, 180, 10, (0, 0.2)) + [(-0.18, 0), (0.18, 0)], 0.05, (0, 0.05 if a < 90 else -0.05, 0), COAL, bevel=0)
    # the train drives round and round
    wagons = {3: [(PLUSH, "coal")], 4: [(PLUSH, "coal"), (IRON, "logs")], 5: [(IRON, "cabin"), (IRON, "cabin"), (PLUSH, "coal")]}[stage]
    with node("spin_train", (0, 0, T)):
        with riding(278):
            tiny_engine(RED)
        for i, (m, load) in enumerate(wagons):
            with riding(258 - i * 17):
                tiny_wagon(m, load)
    # the village
    g0 = T + 0.03
    house((-0.5, -0.25, g0), 0.38, 0.32, 0.26, CREAM, RED, 20)
    fir((0.66, -0.12, g0), 0.42)
    fir((0.76, 0.14, g0), 0.5, PINE_D)
    fir((-0.8, 0.06, g0), 0.46)
    if stage >= 4:
        house((-0.04, -0.3, g0), 0.28, 0.28, 0.38, WOOD_L, IRON, -4)
        house((0.36, -0.36, g0), 0.32, 0.27, 0.21, CREAM, PLUSH, -20)
        slab(curve([(-0.28, -0.76), (0.06, -0.86), (0.36, -0.74), (0.2, -0.6), (-0.12, -0.58)], 4, True), 0.02, (0, 0, g0), WATER, bevel=0.006, seg=1)
        fir((-0.66, -0.52, g0), 0.34, PINE_L)
        fir((0.64, -0.55, g0), 0.32, PINE_L)
        fir((-0.88, 0.98, T + 0.38), 0.3, PINE_D)
        fir((0.88, 0.92, T + 0.38), 0.34)
    if stage == 5:
        # a second railway climbs around the peak on a viaduct
        cx, cy, R2, z2 = 0, 0.6, 0.58, T + 0.42
        for i in range(7):
            a = 188 + i * 27.3
            with place((cx + R2 * math.cos(math.radians(a)), cy + R2 * math.sin(math.radians(a)), T), (0, 0, a)):
                box((0.17, 0.1, z2 - T), (0, 0, 0), STONE_L, base=True, bevel=0.012, seg=1, taper=0.8)
        band(R2, 0.25, 0, 360, 0.05, STONE_L, z2, 32, (cx, cy))
        for s in (-1, 1):
            band(R2 + s * 0.055, 0.03, 0, 360, 0.022, IRON_L, z2 + 0.05, 32, (cx, cy))
        with node("spin_express", (cx, cy, z2)):
            for a, build_it in ((300, lambda: tiny_engine(IRON)), (271, lambda: tiny_wagon(RED, "cabin"))):
                with place((cx + R2 * math.cos(math.radians(a)), cy + R2 * math.sin(math.radians(a)), z2 + 0.07), (0, 0, a + 90), 0.72):
                    build_it()
        # lanterns around the rim
        for i in range(12):
            a = 187 + i * 15.8
            with place((1.34 * math.cos(math.radians(a)), 1.34 * math.sin(math.radians(a)), T)):
                cyl(0.02, 0.16, (0, 0, 0), IRON_D, sides=6, bevel=0)
                ball(0.048, (0, 0, 0.18), LAMP, detail=1)
        # and a balloon over the valley
        with node("bob_balloon", (1.02, 0.02, 1.4)):
            with place((1.02, 0.02, 1.44)):
                def skin(u, v, i):
                    t = pi * (0.04 + 0.86 * v)
                    r = 0.27 * math.sin(t) * (1 if v < 0.55 else 1 - 0.18 * (v - 0.55) / 0.45)
                    a = math.radians((i + u) * 45)
                    return (r * math.cos(a), r * math.sin(a), 0.3 * math.cos(t))
                for i in range(8):
                    sheet(lambda u, v, i=i: skin(u, v, i), 2, 9, RED if i % 2 else CREAM, thick=0.012)
                ring(0.075, 0.014, (0, 0, -0.29), BRASS, sides=12, tube_sides=5)
                box((0.12, 0.12, 0.09), (0, 0, -0.43), WOOD, base=True, bevel=0.012, seg=1)
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        cyl(0.008, 0.12, (sx * 0.045, sy * 0.045, -0.36), WOOD_D, sides=5, bevel=0)
    light((0, -0.6, 1.4), "#ffcf7a", 0.2 + 0.12 * (stage - 2), 1.8 + 0.4 * (stage - 2))


for _i in range(1, 6):
    def _make(i=_i):
        layout(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- who works here -------------------------------------------------------------------------------

def paw(s):
    """A digging hand: a pink palm and three fingers."""
    blob((0.2, 0.2, 0.17), (0, 0, 0), PINK, power=2.6, detail=11)
    for i in (-1, 0, 1):
        ball(0.045, (i * 0.065, -0.105, -0.01 + 0.01 * (i == 0)), PINK, scale=(0.9, 1.3, 0.9), detail=1)


@model
def worker():
    """A mole who drives engines: goggles, a pink nose and a chimney for a hat."""
    with piece("head"):
        blob((0.74, 0.7, 0.62), (0, 0, 0), FUR, power=2.7, base=True, detail=24, taper=0.94)
        # a light snout with a big nose
        blob((0.44, 0.32, 0.27), (0, -0.29, 0.05), FUR_L, power=2.4, base=True, detail=16)
        ball(0.095, (0, -0.465, 0.265), PINK, scale=(1.15, 0.9, 0.9), detail=2)
        smile(z=0.15, y=-0.44, w=0.05)
        # goggles: wide glasses in brass rings, and a strap
        for s in (-1, 1):
            with place((s * 0.155, -0.302, 0.385), (-4, 0, s * 19)):
                cyl(0.125, 0.07, (0, 0.05, 0), IRON_D, rot=(90, 0, 0), sides=18, bevel=0)
                cyl(0.112, 0.03, (0, -0.02, 0), CREAM, rot=(90, 0, 0), sides=18, bevel=0)
                ring(0.12, 0.026, (0, -0.035, 0), BRASS, rot=(90, 0, 0), sides=18, tube_sides=6)
        with eyes_node(z=0.38):
            for s in (-1, 1):
                ball(0.05, (s * 0.142, -0.353, 0.385), INK, scale=(1, 0.45, 1.25), detail=2)
        # the chimney
        with place((0, 0.05, 0.53), (-7, 0, 0)):
            lathe([(0, 0), (0.3, 0), (0.315, 0.03), (0.3, 0.07), (0.22, 0.11), (0.19, 0.18), (0.18, 0.36), (0.25, 0.48), (0.262, 0.56), (0.21, 0.57), (0.16, 0.48), (0, 0.48)], m=IRON_D, sides=24)
            ring(0.255, 0.034, (0, 0, 0.535), BRASS, sides=24, tube_sides=7)
            lathe([(0.205, 0.16), (0.205, 0.27), (0.19, 0.27), (0.19, 0.16)], m=RED, sides=22, cap=False)
            # a tuft of cotton steam, blown to the back
            for x, y, z, r, m in ((0, 0.02, 0.65, 0.17, STEAM), (0.04, 0.2, 0.77, 0.13, STEAM), (-0.01, 0.33, 0.87, 0.085, STEAM_D)):
                ball(r, (x, y, z), m, scale=(1.05, 1, 0.9), detail=3 if r > 0.1 else 2)
    with piece("body"):
        blob((0.62, 0.52, 0.62), (0, 0, 0), COAT, power=3.1, base=True, detail=24, taper=0.72, taper_y=0.78)
        blob((0.625, 0.53, 0.16), (0, 0, 0.12), IRON_D, power=3.1, base=True, detail=20, taper=0.94)
        blob((0.25, 0.2, 0.4), (0, -0.175, 0.23), CREAM, power=4, base=True, detail=12)
        box((0.14, 0.05, 0.12), (0, -0.268, 0.2), BRASS, bevel=0.02)
        box((0.16, 0.05, 0.08), (0, 0.258, 0.2), BRASS, bevel=0.02)
        for s in (-1, 1):
            for i in range(2):
                ball(0.032, (s * 0.165, -0.252 + i * 0.012, 0.3 + i * 0.12), BRASS, detail=1)
        scarf(R=0.24, z=0.615, r=0.085, tail_y=-0.3, tail_len=0.27)
    hands(PINK, kind=paw)
    feet(WOOD_D, sole=COAL)


@model
def helper():
    """A hand lantern that learned to walk."""
    glass = mat("#ffdc94", glow=0.6)
    with piece("head", True):
        cyl(0.36, 0.09, (0, 0, 0.0), RED, sides=26, bevel=0.03)
        cyl(0.3, 0.5, (0, 0, 0.07), glass, sides=28, r2=0.28, bevel=0.03)
        for a in (0, 90, 180):
            with place(rot=(0, 0, a)):
                box((0.05, 0.05, 0.5), (0.315, 0, 0.07), RED, base=True, bevel=0.012, seg=1)
        lathe([(0, 0.55), (0.36, 0.55), (0.38, 0.59), (0.36, 0.63), (0.22, 0.74), (0.13, 0.78), (0.13, 0.86), (0.17, 0.89), (0, 0.92)], m=RED, sides=26)
        tube([(-0.36, 0, 0.56), (-0.39, 0, 0.8), (-0.26, 0, 1.08), (0, 0, 1.18), (0.26, 0, 1.08), (0.39, 0, 0.8), (0.36, 0, 0.56)], 0.038, BRASS, smooth_path=3, sides=8)
        dot_eyes(y=-0.3, z=0.35, gap=0.12, r=0.05)
        smile(y=-0.302, z=0.2, w=0.055)
    with piece("body", True):
        lathe([(0, 0), (0.3, 0), (0.34, 0.04), (0.34, 0.12), (0.28, 0.17), (0.24, 0.45), (0.19, 0.64), (0, 0.65)], m=CREAM, sides=26)
        ring(0.335, 0.03, (0, 0, 0.08), BRASS, sides=24, tube_sides=6)
        scarf(R=0.225, z=0.585, r=0.09, tail_y=-0.28, tail_len=0.28)
    hands(CREAM, helper=True)
    feet(IRON_D, helper=True)


# --- small things around --------------------------------------------------------------------------

@model
def signal():
    """A tall semaphore signal."""
    box((0.5, 0.5, 0.14), (0, 0, 0), STONE, base=True, bevel=0.03)
    cyl(0.085, 2.35, (0, 0, 0.12), CREAM, r2=0.06, sides=14, bevel=0)
    cyl(0.1, 0.5, (0, 0, 0.12), IRON_D, r2=0.095, sides=14, bevel=0.015)
    lathe([(0, 0), (0.1, 0), (0.11, 0.04), (0.05, 0.1), (0.07, 0.16), (0, 0.3)], (0, 0, 2.45), BRASS, sides=14)
    for z, a, m in ((2.18, -32, RED), (1.62, 0, PLUSH)):
        with place((0.02, -0.12, z), (0, a, 0)):
            semaphore(0.72, m)
        cyl(0.09, 0.08, (0.02, -0.06, z), IRON_D, rot=(90, 0, 0), base=False, sides=14, bevel=0.015)
        with place((-0.17, -0.02, z)):
            box((0.16, 0.16, 0.24), (0, 0, 0), IRON_D, bevel=0.025)
            cyl(0.06, 0.03, (0, -0.075, 0.01), GO if m is RED else STOP, rot=(90, 0, 0), sides=14, bevel=0.01)
    for i in range(6):
        box((0.26, 0.035, 0.035), (0, 0.1, 0.42 + i * 0.2), IRON, bevel=0.008, seg=1)
    light((0.1, -0.5, 1.6), "#ffcf85", 0.8, 3.4)


@model
def lamp():
    """A platform lamp with two hanging globes."""
    lathe([(0, 0), (0.25, 0), (0.26, 0.05), (0.18, 0.1), (0.1, 0.16), (0.075, 0.42), (0.1, 0.48), (0.055, 0.56), (0.05, 1.75), (0.09, 1.82), (0, 1.84)], m=IRON_D, sides=16)
    ring(0.085, 0.025, (0, 0, 0.5), BRASS, sides=14, tube_sides=6)
    tube([(-0.4, 0, 1.72), (-0.36, 0, 1.58), (-0.2, 0, 1.52), (0, 0, 1.62), (0.2, 0, 1.52), (0.36, 0, 1.58), (0.4, 0, 1.72)], 0.038, IRON_D, smooth_path=3, sides=8)
    lathe([(0, 0), (0.07, 0), (0.09, 0.05), (0, 0.16)], (0, 0, 1.83), BRASS, sides=14)
    for s in (-1, 1):
        cyl(0.075, 0.06, (s * 0.4, 0, 1.7), BRASS, r2=0.11, sides=16, bevel=0.012)
        ball(0.15, (s * 0.4, 0, 1.87), LAMP, detail=3)
        lathe([(0.115, 0), (0.12, 0.02), (0.05, 0.08), (0.03, 0.13), (0, 0.14)], (s * 0.4, 0, 1.97), RED, sides=16)
    light((0, -0.5, 1.5), "#ffbf66", 1.0, 4.2)


@model
def firs():
    """Three trees from the model shop, on their round feet."""
    for x, y, h, m, a in ((-0.12, 0.12, 1.55, PINE, 0), (0.38, -0.12, 1.1, PINE_L, 30), (-0.42, -0.32, 0.8, PINE_D, 60)):
        cyl(0.17 * h + 0.06, 0.07, (x, y, 0), WOOD_L, sides=18, bevel=0.02)
        with place((x, y, 0.05), (0, 0, a)):
            fir((0, 0, 0), h, m, tiers=4 if h > 1 else 3, sides=11)


@model
def luggage():
    """A porter's cart with somebody's whole life on it."""
    box((1.0, 0.62, 0.07), (0, 0, 0.2), WOOD, base=True, bevel=0.018)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(0.13, 0.07, (sx * 0.32, sy * 0.27, 0.13), IRON_D, rot=(90, 0, 0), base=False, sides=18, bevel=0.02)
            cyl(0.05, 0.09, (sx * 0.32, sy * 0.27, 0.13), BRASS, rot=(90, 0, 0), base=False, sides=12, bevel=0.012)
    tube([(0.46, -0.24, 0.25), (0.6, -0.24, 0.85), (0.6, 0.24, 0.85), (0.46, 0.24, 0.25)], 0.032, IRON_D, smooth_path=2, sides=8)
    suitcase((0.72, 0.5, 0.26), (-0.06, 0, 0.27), RED_D, 4, WOOD_D)
    suitcase((0.56, 0.42, 0.22), (-0.1, 0.02, 0.53), PLUSH, -12, WOOD_D)
    # a hat box
    cyl(0.17, 0.18, (-0.12, 0.0, 0.75), CREAM, sides=20, bevel=0.015)
    cyl(0.185, 0.06, (-0.12, 0.0, 0.89), IRON, sides=20, bevel=0.015)


@model
def tower():
    """A water tower with a leather spout."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube([(sx * 0.46, sy * 0.46, 0), (sx * 0.36, sy * 0.36, 1.35)], 0.06, WOOD_D, sides=8)
        box((0.86, 0.06, 0.08), (0, sx * 0.42, 0.62), WOOD, bevel=0.015, seg=1)
        box((0.06, 0.86, 0.08), (sx * 0.42, 0, 0.62), WOOD, bevel=0.015, seg=1)
    cyl(0.68, 0.08, (0, 0, 1.33), WOOD_D, sides=24, bevel=0.02)
    cyl(0.6, 0.78, (0, 0, 1.4), WOOD_L, sides=16, r2=0.57, bevel=0.015, smooth=10)
    for z in (1.52, 2.0):
        ring(0.6, 0.028, (0, 0, z), IRON_D, sides=24, tube_sides=6)
    cyl(0.72, 0.42, (0, 0, 2.17), RED, sides=16, r2=0.08, bevel=0.02, smooth=10)
    ball(0.09, (0, 0, 2.6), BRASS, detail=2)
    tube([(0.1, -0.55, 1.5), (0.1, -0.86, 1.52), (0.1, -0.98, 1.36), (0.1, -1.0, 0.95)], 0.075, IRON_D, smooth_path=3, sides=10, r2=0.1)


def _curve_track(R, a0, a1, at):
    """A curve of floor track, moved so that its middle is at the model's origin."""
    with place((-at[0], -at[1], 0)):
        n = max(3, int((a1 - a0) / 5))
        band(R, 0.86, a0, a1, 0.012, STONE, 0, n)
        k = int((a1 - a0) * R * pi / 180 / 0.36)
        for i in range(k):
            with place(rot=(0, 0, a0 + (i + 0.5) * (a1 - a0) / k)):
                box((0.72, 0.15, 0.022), (R, 0, 0.008), WOOD_D, base=True, bevel=0)
        for s in (-1, 1):
            band(R + s * 0.24, 0.05, a0, a1, 0.03, IRON_L, 0.022, n)


@model
def track():
    """A curve of the big track that runs through the room: 30 degrees of a circle of 4.75 m."""
    _curve_track(4.75, -105, -75, (0, -4.75))


@model
def stop():
    """A buffer stop, where the big track ends."""
    for s in (-1, 1):
        with place((s * 0.24, 0, 0)):
            box((0.1, 0.12, 0.62), (0, 0, 0), IRON_D, base=True, bevel=0.02)
            tube([(0, 0.05, 0.5), (0, 0.42, 0.04)], 0.05, IRON_D, sides=8)
        with place((s * 0.24, -0.13, 0.5), (90, 0, 0)):
            cyl(0.1, 0.08, (0, 0, 0), IRON_L, sides=16, bevel=0.015)
    box((0.94, 0.14, 0.2), (0, -0.03, 0.4), RED, base=True, bevel=0.03)
    for s in (-1, 0, 1):
        box((0.12, 0.15, 0.205), (s * 0.36, -0.03, 0.3975), CREAM, base=True, bevel=0.03)
    with place((0, 0, 0.6)):
        box((0.18, 0.16, 0.16), (0, -0.02, 0), IRON_D, base=True, bevel=0.02)
        cyl(0.055, 0.03, (0, -0.1, 0.08), LAMP, rot=(90, 0, 0), sides=14, bevel=0.01)
    light((0, -0.7, 0.9), "#ffb557", 0.6, 3.2)


@model
def flowers():
    """An old coal wagon that somebody planted. It stands on the big track, along x."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            wheel(0.13, (sx * 0.24, sy * 0.24, 0.165), spokes=4, w=0.07, side=sy)
    box((0.84, 0.4, 0.08), (0, 0, 0.18), IRON_D, base=True, bevel=0.015)
    box((0.76, 0.5, 0.24), (0, 0, 0.25), PLUSH, base=True, bevel=0.03, taper=1.1)
    for sx in (-1, 1):
        box((0.06, 0.55, 0.25), (sx * 0.24, 0, 0.25), IRON_D, base=True, bevel=0.012, seg=1, taper=1.1)
    rock((0.82, 0.54, 0.2), (0, 0, 0.42), PINE_L, seed=3, detail=2, rough=0.12)
    rnd = random.Random(12)
    for i in range(16):
        x, y = rnd.uniform(-0.32, 0.32), rnd.uniform(-0.18, 0.18)
        h = 0.52 + 0.1 * (1 - (x / 0.4) ** 2 - (y / 0.27) ** 2)
        ball(rnd.uniform(0.04, 0.06), (x, y, h), [RED, CREAM, PINK, BRASS][i % 4], scale=(1, 1, 0.75), detail=1)


@model
def pebble():
    rock((0.14, 0.12, 0.09), (0, 0, 0), STONE_L, seed=2, detail=1)


@model
def daisies():
    for i, (x, y) in enumerate(((0, 0), (0.13, 0.06), (0.05, -0.12), (-0.11, 0.07))):
        cyl(0.042, 0.02, (x, y, 0.035 + 0.01 * (i % 2)), CREAM if i != 1 else PINK, sides=7, bevel=0)
        cyl(0.017, 0.014, (x, y, 0.053 + 0.01 * (i % 2)), PLUSH, sides=5, bevel=0)


@model
def tuft():
    for i in range(5):
        with place(rot=(0, 0, i * 72 + 10)), place((0, 0.02, 0), (-24, 0, 0)):
            cyl(0.018, 0.09, (0, 0, 0), MOSS if i % 2 else PINE_L, r2=0.003, sides=5, bevel=0)


build(os.path.join(HERE, "..", "models"))
