"""Moon Garden: rabbits in gardening suits grow glowing flowers in the craters of the moon."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: three violets, moonstone, brass, pink petals and one cool green ------------------
NIGHT = mat("#2c2453", rough=0.6)
VIOLET = mat("#5643a0", rough=0.65)
VIOLET_L = mat("#8f7ad6", rough=0.7)
LILAC = mat("#d6cceb", rough=0.65)
MOON = mat("#f0d28a", rough=0.7)
MOON_D = mat("#d9b266", rough=0.75)
BRASS = mat("#e6ad48", rough=0.35, metal=0.5)
PINK = mat("#ea6fae", rough=0.7)
PINK_D = mat("#bb4688", rough=0.75)
LEAF = mat("#3a9d84", rough=0.75)
LEAF_D = mat("#29726c", rough=0.8)
LEAF_L = mat("#6fc999", rough=0.75)
ROCK = mat("#a89fc4", rough=0.95)
ROCK_L = mat("#c6bedb", rough=0.95)
ROCK_D = mat("#83799f", rough=0.95)
SOIL = mat("#43305f", rough=0.95)
INK = mat("#282436", rough=0.5)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
G_PINK = mat("#ff86c8", rough=0.6, glow=0.45)
G_VIOLET = mat("#ab84ff", rough=0.6, glow=0.55)
G_CYAN = mat("#6bd6ff", rough=0.6, glow=0.6)
G_GOLD = mat("#ffc55e", rough=0.6, glow=1.2)


# --- outlines ------------------------------------------------------------------------------------

def oval(w, h, d, at, m, rot=(0, 0, 0), n=14, bevel=0.02):
    """An egg-shaped plate that stands and looks to the front."""
    prism([(w / 2 * math.cos(2 * pi * i / n), h / 2 * math.sin(2 * pi * i / n)) for i in range(n)], d, at, m, rot, bevel=bevel, seg=1, smooth=45)


def crescent(R, r, d, turn=0, n=12):
    """The outline of a crescent moon: a circle R with a bite of radius r, moved by d. It opens towards `turn`."""
    a = math.acos((R * R + d * d - r * r) / (2 * R * d)) + 0.02
    b = math.acos((R * R - d * d - r * r) / (2 * d * r)) + 0.02
    pts = [(R * math.cos(a + (2 * pi - 2 * a) * i / n), R * math.sin(a + (2 * pi - 2 * a) * i / n)) for i in range(n + 1)]
    pts += [(d + r * math.cos(2 * pi - b - (2 * pi - 2 * b) * i / n), r * math.sin(2 * pi - b - (2 * pi - 2 * b) * i / n)) for i in range(n + 1)]
    t = math.radians(turn)
    return [(x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t)) for x, y in pts]


# --- the plants: everything in this room grows from these --------------------------------------------

def leaf(L, W, m, up=30, turn=0, at=(0, 0, 0)):
    """A thick leaf that starts at `at`, points to `turn` and rises by `up` degrees."""
    with place(at, (0, 0, turn)), place((0, 0, 0), (0, -up, 0)):
        ball(0.5, (L / 2, 0, 0), m, scale=(L, W, 0.09 * L + 0.02), detail=2)


def leaves(n, L, W, up=25, at=(0, 0, 0), seed=1):
    rnd = random.Random(seed)
    for i in range(n):
        leaf(L * rnd.uniform(0.85, 1.15), W, (LEAF, LEAF_D, LEAF_L)[i % 3], up + rnd.uniform(-10, 14), 360 / n * i + rnd.uniform(-15, 15), at)


def star_flower(s, m, core=G_GOLD, n=6, at=(0, 0, 0), rot=(0, 0, 0), spin=0):
    """An open flower, 2 s wide, that looks up. spin turns it around its own middle, rot leans it."""
    with place(at, rot, s), place((0, 0, 0), (0, 0, spin)):
        for i in range(n):
            with place((0, 0, 0), (0, 0, 360 / n * i)), place((0, 0, 0), (0, -18, 0)):
                ball(0.5, (0.58, 0, 0.02), m, scale=(0.95, 0.62, 0.16), detail=2)
        ball(0.27, (0, 0, 0.08), core, scale=(1, 1, 0.7), detail=2)


def daisy(at, h, s, m, lean=(0, 0), seed=1, core=G_GOLD):
    """A star flower on a stem h high. lean moves the flower to the side."""
    top = (at[0] + lean[0], at[1] + lean[1], at[2] + h)
    tube([at, (at[0] + lean[0] * 0.3, at[1] + lean[1] * 0.3, at[2] + h * 0.55), top], 0.025 + s * 0.04, LEAF_D, sides=6, smooth_path=2)
    leaves(3, s * 1.5, s * 0.6, 32, at, seed)
    star_flower(s, m, core, 6, top, (30, lean[0] * 60, 0), seed * 23)


def bell(s, m, at, rot=(0, 0, 0)):
    """A flower that hangs down from `at`, s high."""
    with place(at, rot, s):
        lathe([(0, 0), (0.18, -0.03), (0.34, -0.25), (0.4, -0.55), (0.56, -0.92), (0.5, -0.94), (0.32, -0.6), (0, -0.4)], m=m, sides=12, smooth=60, cap=False)
        lathe([(0, 0.1), (0.14, 0.07), (0.31, -0.13), (0.24, -0.15), (0, -0.02)], m=LEAF_D, sides=12, cap=False)
        ball(0.17, (0, 0, -0.78), G_GOLD, detail=2)


def bellflower(at, h, reach, s, m, turn=0, n=3, r=0.035, foot=True):
    """A stem that arches over to `turn`, with n bells hanging from it."""
    with place(at, (0, 0, turn)):
        path = curve([(0, 0, 0), (0.02, 0, h * 0.55), (reach * 0.28, 0, h * 0.95), (reach * 0.7, 0, h), (reach, 0, h * 0.86)], 3)
        tube(path, r, LEAF_D, sides=7, r2=r * 0.55)
        for i in range(n):
            p = path[len(path) - 1 - i * 3]
            bell(s * (1 - 0.14 * i), m, (p[0], 0, p[2] - 0.01), (0, 6 - 6 * i, 0))
        if foot:
            leaves(4, s * 1.5, s * 0.55, 38, (0, 0, 0), 3)


def shroom(at, h, r, m, dots=None, rot=(0, 0, 0)):
    with place(at, rot):
        lathe([(0, 0), (r * 0.42, 0), (r * 0.3, h * 0.45), (r * 0.36, h * 0.8), (0, h * 0.8)], m=LILAC, sides=10)
        lathe([(0, h * 0.68), (r * 0.8, h * 0.66), (r, h * 0.74), (r * 0.9, h * 0.74 + r * 0.32), (r * 0.5, h * 0.74 + r * 0.62), (0, h * 0.74 + r * 0.7)], m=m, sides=14, smooth=60)
        if dots:
            for i in range(4):
                a = 1.2 + i * 1.6
                ball(r * 0.19, (r * 0.62 * math.cos(a), r * 0.62 * math.sin(a), h * 0.74 + r * 0.5), dots, scale=(1, 1, 0.5), detail=2)


def bud(at, s, m, tilt=(0, 0, 0)):
    """A closed flower like a drop."""
    with place(at, tilt, s):
        lathe([(0, 0), (0.3, 0.08), (0.42, 0.35), (0.34, 0.7), (0.1, 1.0), (0, 1.04)], m=m, sides=10, smooth=60)
        for i in range(3):
            leaf(0.6, 0.4, LEAF_D, 62, i * 120 + 30, (0, 0, -0.02))


def sprout(at, s, seed=1, m=G_CYAN):
    """Two leaves and a drop of light."""
    with place(at, (0, 0, seed * 47), s):
        tube([(0, 0, 0), (0.03, 0, 0.3), (0, 0, 0.55)], 0.05, LEAF, sides=6)
        leaf(0.5, 0.26, LEAF_L, 30, 0, (0, 0, 0.42))
        leaf(0.42, 0.24, LEAF, 34, 180, (0, 0, 0.42))
        ball(0.12, (0, 0, 0.66), m, scale=(1, 1, 1.25), detail=2)


def pot(r, h, m, band=None, at=(0, 0, 0)):
    """A flower pot with soil in it, r wide at the top."""
    with place(at):
        lathe([(0, 0), (r * 0.66, 0), (r * 0.72, h * 0.06), (r * 0.9, h * 0.72), (r, h * 0.74), (r * 1.02, h * 0.97), (r * 0.97, h), (r * 0.82, h), (r * 0.8, h * 0.88), (0, h * 0.88)], m=m, sides=20)
        cyl(r * 0.82, 0.02, (0, 0, h * 0.9), SOIL, sides=14, bevel=0)
        if band:
            ring(r * 0.86, r * 0.07, (0, 0, h * 0.5), band, sides=20, tube_sides=6)


def stones(spots, seed=0):
    for i, (x, y, s) in enumerate(spots):
        rock((s, s * 0.85, s * 0.62), (x, y, -0.02), (ROCK, ROCK_D, ROCK_L)[i % 3], seed=seed + i, detail=2 if s > 0.3 else 1, rot=(0, 0, i * 70))


def pit(r, on, az, el, m, m2):
    """A crater on a ball of radius `on`: az around, el up, in degrees."""
    with place((0, 0, 0), (0, 0, az)), place((0, 0, 0), (0, 90 - el, 0)):
        z = math.sqrt(on * on - r * r)
        ring(r, r * 0.22, (0, 0, z), m, sides=20, tube_sides=6, flat=0.8)
        cyl(r, on - z + 0.004, (0, 0, z), m2, sides=20, bevel=0)


# --- furniture -----------------------------------------------------------------------------------

def flower_screen(w, h, z, petal, frame=NIGHT, d=0.08):
    """A monitor that is a flower: petals all around the frame."""
    for a in (90, 48, 132, 8, 172, -34, 214):
        t = math.radians(a)
        oval(w * 0.42, h * 0.78, d * 0.7, (w * 0.47 * math.cos(t), d * 0.55, z + h * 0.5 * math.sin(t)), petal, (0, 90 - a, 0), bevel=0.018)
    box((w, d, h), (0, 0, z), frame, bevel=0.035, seg=3)


@model
def desk():
    # a potting bench on two upturned flower pots
    box((1.9, 0.98, 0.075), (0, 0, 0.7025), VIOLET, bevel=0.032, seg=3)
    box((1.8, 0.88, 0.05), (0, 0, 0.65), BRASS, bevel=0.015)
    for s in (-1, 1):
        lathe([(0, 0), (0.33, 0), (0.35, 0.03), (0.35, 0.15), (0.32, 0.17), (0.24, 0.63), (0, 0.63)], (s * 0.62, 0.02, 0), VIOLET_L, sides=20)
        ring(0.3, 0.025, (s * 0.62, 0.02, 0.29), LILAC, sides=20, tube_sides=6)
    # the monitor grows out of the table
    tube([(0, 0.3, 0.73), (0.02, 0.31, 0.88), (0, 0.27, 1.02)], 0.045, LEAF_D, sides=8, smooth_path=2)
    for t in (15, 165, 80):
        leaf(0.34, 0.17, LEAF if t != 80 else LEAF_L, 22, t, (0, 0.3, 0.76))
    with to_viewer(0, 0.2):
        with place((0, 0.2, 0)):
            flower_screen(1.0, 0.62, 1.25, LILAC)
            with node("screen", (0, -0.045, 1.25)):
                quad(0.9, 0.52, (0, -0.045, 1.25), SCREEN)
    # keyboard and mouse
    box((0.56, 0.2, 0.03), (0, -0.24, 0.755), NIGHT, bevel=0.012)
    for r in range(3):
        for c in range(9):
            box((0.05, 0.045, 0.02), (-0.224 + c * 0.056, -0.3 + r * 0.06, 0.775), PINK if (r * 9 + c) in (0, 8, 22) else LILAC, bevel=0)
    ball(0.045, (0.4, -0.24, 0.755), LILAC, scale=(0.8, 1.2, 0.6), detail=2)
    # a flower on the side of the viewer, a watering can and seeds on the other
    pot(0.12, 0.17, PINK, at=(0.72, 0.2, 0.74))
    bellflower((0.72, 0.2, 0.89), 0.42, 0.2, 0.17, G_CYAN, turn=-60, n=1, r=0.018)
    with place((-0.7, 0.14, 0.74), (0, 0, 25)):
        can(0.55)
    box((0.13, 0.17, 0.02), (0.64, -0.22, 0.75), MOON, rot=(0, 0, 18), bevel=0.004, seg=1)
    ball(0.03, (0.64, -0.22, 0.765), PINK, scale=(1, 1, 0.3), detail=1)


def can(s, m=None, water=None):
    """A small watering can, 0.4 s high. The spout points to +x."""
    with place(scale=s):
        lathe([(0, 0), (0.17, 0), (0.18, 0.03), (0.15, 0.26), (0.16, 0.29), (0.13, 0.29), (0.12, 0.24), (0, 0.24)], m=m or BRASS, sides=16)
        cyl(0.12, 0.012, (0, 0, 0.245), water or G_CYAN, sides=12, bevel=0)
        tube([(0.13, 0, 0.09), (0.26, 0, 0.17), (0.36, 0, 0.32)], 0.035, m or BRASS, r2=0.025, sides=8)
        cyl(0.03, 0.05, (0.35, 0, 0.3), m or BRASS, rot=(0, 35, 0), r2=0.07, sides=12, bevel=0.005)
        tube([(-0.14, 0, 0.26), (-0.28, 0, 0.24), (-0.27, 0, 0.1), (-0.16, 0, 0.06)], 0.022, m or BRASS, sides=7, smooth_path=3)


@model
def chair():
    # a tulip to sit in
    lathe([(0, 0), (0.29, 0), (0.32, 0.03), (0.28, 0.08), (0.1, 0.13), (0.08, 0.24), (0.17, 0.31), (0.32, 0.36), (0.33, 0.41), (0, 0.41)], m=LEAF_D, sides=18)
    blob((0.64, 0.6, 0.13), (0, 0, 0.4), PINK, power=4.5, detail=18)
    for s in (-1, 1):
        oval(0.36, 0.56, 0.09, (s * 0.2, 0.28, 0.66), PINK_D, (-10, s * 16, s * 14), bevel=0.03)
    oval(0.38, 0.6, 0.1, (0, 0.33, 0.66), PINK, (-8, 0, 0), bevel=0.035)


@model
def helper_desk():
    # two mushrooms: one to write on, one to sit on
    with place((0, 0.2, 0)):
        lathe([(0, 0), (0.17, 0), (0.12, 0.1), (0.11, 0.22), (0.2, 0.33), (0, 0.33)], m=LILAC, sides=16)
        lathe([(0, 0.3), (0.3, 0.27), (0.41, 0.31), (0.43, 0.36), (0.4, 0.42), (0.34, 0.44), (0, 0.44)], m=VIOLET_L, sides=26, scale=(1, 0.72, 1), smooth=50)
        for i in range(7):
            a = -2.75 + i * 0.4
            ball(0.045, (0.415 * math.cos(a), 0.3 * math.sin(a), 0.375), LILAC, scale=(1, 1, 0.7), detail=2)
    box((0.38, 0.17, 0.02), (0, 0.06, 0.45), NIGHT, bevel=0.006)
    for r in range(2):
        for c in range(6):
            box((0.045, 0.05, 0.012), (-0.14 + c * 0.056, 0.03 + r * 0.062, 0.465), LILAC, bevel=0)
    tube([(0, 0.36, 0.42), (0, 0.36, 0.56)], 0.03, LEAF_D, sides=6)
    with place((0, 0.33, 0), (0, 0, VIEW)):
        with place((0, 0, 0.455), (-10, 0, 0)):
            flower_screen(0.46, 0.3, 0.17, PINK, d=0.05)
            with node("screen", (0, -0.03, 0.17)):
                quad(0.39, 0.24, (0, -0.03, 0.17), SCREEN)
    with place((0, -0.35, 0)):
        lathe([(0, 0), (0.12, 0), (0.08, 0.1), (0.12, 0.17), (0, 0.17)], m=LILAC, sides=12)
        lathe([(0, 0.14), (0.15, 0.13), (0.2, 0.17), (0.18, 0.24), (0.1, 0.27), (0, 0.27)], m=PINK, sides=18, smooth=60)


def jar(at, r, h, m):
    with place(at):
        lathe([(0, 0), (r, 0), (r, h * 0.66), (r * 0.7, h * 0.78), (0, h * 0.78)], m=m, sides=12, smooth=50)
        cyl(r * 0.8, h * 0.2, (0, 0, h * 0.78), BRASS, sides=12, bevel=0.01, seg=1)


@model
def cabinet():
    # the seed library: small drawers below, jars of light above, all under a round arch
    box((1.4, 0.66, 0.12), (0, 0.05, 0), NIGHT, base=True, bevel=0.03)
    box((1.3, 0.56, 1.02), (0, 0.06, 0.1), VIOLET, base=True, bevel=0.03)
    arch = [(0.65 * math.cos(math.radians(a)), 1.5 + 0.65 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
    hole = [(0.53 * math.cos(math.radians(a)), 1.5 + 0.53 * math.sin(math.radians(a))) for a in range(180, -1, -15)]
    prism([(0.65, 1.05)] + arch + [(-0.65, 1.05), (-0.53, 1.05)] + hole + [(0.53, 1.05)], 0.5, (0, 0.09, 0), VIOLET, bevel=0.025)
    prism([(0.6, 1.05)] + [(x * 0.92, 1.5 + (z - 1.5) * 0.92) for x, z in arch] + [(-0.6, 1.05)], 0.06, (0, 0.27, 0), NIGHT, bevel=0)
    box((1.4, 0.64, 0.06), (0, 0.05, 1.1), BRASS, bevel=0.02)
    box((1.08, 0.36, 0.045), (0, 0.1, 1.62), VIOLET_L, bevel=0.012)
    seeds = [PINK, G_CYAN, MOON, LEAF_L, G_VIOLET, PINK, MOON, G_VIOLET, G_CYAN]
    for i in range(4):
        jar((-0.39 + i * 0.26, 0.06, 1.13), 0.105, 0.36 if i % 2 else 0.42, [G_PINK, G_CYAN, G_VIOLET, G_GOLD][i])
    for i in range(3):
        jar((-0.25 + i * 0.25, 0.08, 1.64), 0.095, 0.34 if i == 1 else 0.27, [G_CYAN, G_GOLD, G_PINK][i])

    def front(x, z, k):
        box((0.385, 0.05, 0.27), (x, -0.23, z), LILAC, bevel=0.02, seg=1)
        for a in range(5):
            t = a * 2 * pi / 5 + 0.3
            ball(0.034, (x + 0.045 * math.cos(t), -0.257, z + 0.03 + 0.045 * math.sin(t)), seeds[k], scale=(1, 0.4, 1), detail=1)
        ball(0.03, (x, -0.275, z - 0.075), BRASS, detail=1)

    for i in range(3):
        for j in range(3):
            if (i, j) != (1, 2):
                front(-0.41 + i * 0.41, 0.3 + j * 0.3, i * 3 + j)
    with node("drawer", (0, -0.23, 0.9)):
        front(0, 0.9, 5)
        box((0.34, 0.42, 0.18), (0, 0.0, 0.87), NIGHT, bevel=0)
        for k in range(4):
            box((0.28, 0.02, 0.2), (0, -0.14 + k * 0.09, 0.91), (MOON, PINK, LILAC, LEAF_L)[k], bevel=0, rot=(-8, 0, 0))
    prism(crescent(0.2, 0.17, 0.1, 35), 0.08, (0, 0.05, 2.34), BRASS, bevel=0.015)
    light((0, -0.5, 1.5), "#ffc987", 0.5, 2.2)


@model
def machine():
    # a small moon in a brass stand: pull the lever and moonlight runs into the can
    box((1.56, 1.06, 0.16), (-0.05, 0.05, 0), NIGHT, base=True, bevel=0.05, seg=3)
    box((1.44, 0.94, 0.05), (-0.05, 0.05, 0.16), BRASS, base=True, bevel=0.015)
    lathe([(0, 0.2), (0.46, 0.2), (0.44, 0.3), (0.3, 0.42), (0.28, 0.56), (0.42, 0.7), (0.5, 0.86), (0.44, 0.88), (0, 0.72)], (-0.2, 0.1, 0), VIOLET, sides=24)
    ring(0.47, 0.035, (-0.2, 0.1, 0.86), BRASS, sides=24, tube_sides=7)
    c = (-0.2, 0.1, 1.36)
    glow = mat("#f6d58c", rough=0.8, glow=0.35)
    with node("spin_slow_moon", c):
        with place(c, (0, 0, 0)):
            ball(0.52, (0, 0, 0), glow, detail=4)
            for r, az, el in ((0.17, -20, 35), (0.11, -62, 12), (0.09, 15, -5), (0.13, -115, 40), (0.1, 55, 45), (0.16, 100, 15), (0.12, 165, 30), (0.08, -45, 62), (0.1, -150, 0)):
                pit(r, 0.52, az, el, MOON, MOON_D)
    # the ring that holds it, leaning like the one of a globe
    with place(c, (90, 0, 35)):
        ring(0.62, 0.045, (0, 0, 0), BRASS, sides=30, tube_sides=8)
    with place(c, (0, 0, 35)):
        for s in (-1, 1):
            ball(0.08, (0, 0, s * 0.6), BRASS, detail=2)
    # the tap and the can that it fills, on the side that the viewer sees
    tube([(0.12, 0.2, 0.5), (0.48, 0.24, 0.52), (0.55, 0.24, 0.62), (0.68, 0.24, 0.72), (0.72, 0.24, 0.6)], 0.055, BRASS, sides=9, smooth_path=3)
    cyl(0.028, 0.2, (0.72, 0.24, 0.42), mat("#ffe2a0", glow=1.6), sides=8, bevel=0)
    with place((0.7, 0.24, 0.2), (0, 0, -70)):
        can(0.85, PINK, G_GOLD)
    # the gauge
    with place((-0.2, 0.1, 0.56), (0, 0, 0)):
        cyl(0.15, 0.06, (0, -0.3, 0), BRASS, rot=(90, 0, 0), sides=18, bevel=0.012)
        cyl(0.12, 0.02, (0, -0.355, 0), LILAC, rot=(90, 0, 0), sides=18, bevel=0.004)
        box((0.02, 0.012, 0.1), (0.02, -0.38, 0.03), PINK, rot=(0, 35, 0), bevel=0)
    # the lever on its own post
    box((0.24, 0.24, 0.66), (0.55, -0.35, 0.18), VIOLET_L, base=True, bevel=0.03, taper=0.85)
    with node("lever", (0.55, -0.35, 0.85)):
        cyl(0.075, 0.2, (0.55, -0.35, 0.85), BRASS, rot=(0, 90, 0), base=False, sides=14)
        cyl(0.034, 0.44, (0.55, -0.35, 0.85), LILAC, sides=9, bevel=0)
        ball(0.095, (0.55, -0.35, 1.35), PINK, detail=3)
    light((-0.1, -0.4, 1.5), "#ffd894", 0.7, 2.8)


@model
def whiteboard():
    # the planting plan on a trellis
    for s in (-1, 1):
        rock((0.42, 0.5, 0.26), (s * 1.12, 0.03, 0), ROCK_D if s < 0 else ROCK, seed=4 + s, detail=2)
        box((0.11, 0.11, 2.0), (s * 1.12, 0.04, 0.1), VIOLET, base=True, bevel=0.025)
        ball(0.1, (s * 1.12, 0.04, 2.16), G_GOLD, detail=2)
    box((2.34, 0.08, 0.1), (0, 0.05, 2.1), VIOLET_L, bevel=0.025)
    box((2.2, 0.09, 1.3), (0, 0, 1.42), VIOLET, bevel=0.035)
    box((2.1, 0.1, 1.2), (0, -0.004, 1.42), BRASS, bevel=0.015)
    with node("board", (0, -0.06, 1.42)):
        quad(2.0, 1.1, (0, -0.06, 1.42), mat("#ece4f7", rough=0.5, name="board"))
    # a ledge with chalks
    box((1.5, 0.15, 0.05), (0, -0.09, 0.77), VIOLET_L, bevel=0.015)
    for i, m in enumerate((PINK, MOON, LEAF)):
        cyl(0.022, 0.15, (-0.4 + i * 0.22, -0.1, 0.815), m, rot=(0, 90, 0), sides=8, bevel=0, base=False)
    # a vine climbs over the corner
    path = curve([(1.14, -0.1, 0.1), (1.22, -0.09, 0.7), (1.05, -0.1, 1.25), (1.2, -0.09, 1.8), (0.95, -0.09, 2.18), (0.45, -0.06, 2.2), (0.1, -0.05, 2.14)], 3)
    tube(path, 0.03, LEAF_D, sides=6, r2=0.015)
    for i in range(1, len(path), 2):
        x, y, z = path[i]
        leaf(0.24, 0.14, (LEAF, LEAF_L)[i // 2 % 2], 20, -90 + (70 if i // 2 % 2 else -70), (x, y, z))
    for i, m in ((4, G_PINK), (10, G_VIOLET), (14, G_PINK)):
        x, y, z = path[i]
        star_flower(0.14, m, at=(x, y - 0.07, z), rot=(68, 0, 0), spin=i * 20)


@model
def sofa():
    # a bench in the arms of the moon
    prism([(x * 1.1, z + 1.29) for x, z in crescent(1.2, 1.06, 0.52, 90, 18)], 0.26, (0, 0.43, 0), MOON, bevel=0.055, seg=3)
    box((2.36, 0.94, 0.24), (0, 0.0, 0.08), VIOLET, base=True, bevel=0.07, seg=3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            ball(0.1, (sx * 0.98, sy * 0.34, 0.1), BRASS, detail=2)
        box((1.06, 0.84, 0.17), (sx * 0.535, -0.06, 0.335), VIOLET_L, bevel=0.07, seg=3)
        # the arms are rolled cushions
        cyl(0.16, 0.85, (sx * 1.14, 0.42, 0.48), PINK, rot=(90, 0, 0), sides=18, bevel=0.05)
        ball(0.05, (sx * 1.14, -0.43, 0.48), BRASS, scale=(1, 0.5, 1), detail=2)
    light((0, -0.6, 1.5), "#ffc68c", 0.55, 2.6)
    # craters in the moon and a star cushion
    for x, z, r in ((-0.35, 0.6, 0.09), (0.2, 0.62, 0.07), (-0.86, 0.84, 0.11), (1.0, 1.0, 0.1), (-1.14, 1.22, 0.07), (1.14, 1.36, 0.06)):
        cyl(r, 0.03, (x, 0.31, z), MOON_D, rot=(90, 0, 0), sides=14, bevel=0.008, base=False)
    star = [((0.27 if i % 2 == 0 else 0.15) * math.sin(i * pi / 5), (0.27 if i % 2 == 0 else 0.15) * math.cos(i * pi / 5)) for i in range(10)]
    prism(star, 0.15, (0.88, 0.22, 0.7), MOON, rot=(-16, 12, -20), bevel=0.05, seg=2)


# --- the big things ------------------------------------------------------------------------------

def petal(L, W, m, cup=0.3, rise=0.3, nu=6, nv=8, thick=0.035):
    """A broad petal along +y, hollow like a spoon."""
    def fn(u, v):
        s = 2 * u - 1
        w = W / 2 * math.sin(pi * (0.1 + 0.86 * v) ** 0.85) ** 0.62
        return (s * w, L * v, cup * s * s * w + rise * L * math.sin(v * pi * 0.7) * 0.6)
    sheet(fn, nu, nv, m, thick=thick, smooth=70)


HULL = [(0.4, 0.5), (0.6, 0.72), (0.8, 1.15), (0.88, 1.65), (0.86, 2.1), (0.76, 2.55), (0.62, 2.95)]


def hull(z):
    for (r1, z1), (r2, z2) in zip(HULL, HULL[1:]):
        if z <= z2:
            return r1 + (r2 - r1) * (z - z1) / (z2 - z1)
    return HULL[-1][0]


@model
def prop():
    """A rocket that landed long ago and became the pot of a giant flower."""
    def rough(x, y, z):
        a = math.atan2(y, x)
        k = 1 + 0.05 * math.sin(3 * a + 1) + 0.035 * math.sin(7 * a)
        return (x * k, y * k * 0.92, z)
    lathe([(0, 0), (1.66, 0), (1.62, 0.07), (1.35, 0.15), (0.9, 0.19), (0, 0.2)], (0, 0.1, 0), ROCK, sides=26, bend=rough)
    with place((-0.2, 0.12, 0.12), (0, -3, 0)):
        lathe([(0, 0.3), (0.34, 0.3), (0.48, 0.06), (0.42, 0.06), (0.36, 0.52), (0, 0.55)], m=NIGHT, sides=22, cap=False)
        lathe([(0, 0.5)] + [tuple(p[:2]) for p in curve(HULL, 2)] + [(0.66, 2.97), (0.67, 3.08), (0.57, 3.09), (0.52, 3.0), (0, 2.98)], m=LILAC, sides=32, smooth=60)
        for a, b, m in ((0.62, 0.98, VIOLET), (2.38, 2.66, VIOLET)):
            lathe([(hull(a), a), (hull(a) + 0.018, a + 0.02), (hull((a + b) / 2) + 0.022, (a + b) / 2), (hull(b) + 0.018, b - 0.02), (hull(b), b)], m=m, sides=32, cap=False, smooth=60)
        ring(0.64, 0.06, (0, 0, 3.02), BRASS, sides=28, tube_sides=8)
        cyl(0.54, 0.04, (0, 0, 2.99), SOIL, sides=20, bevel=0)
        # three fins to stand on
        for a in (-28, 208, 90):
            with place((0, 0, 0), (0, 0, a)):
                prism([(0.7, 1.62), (0.98, 1.36), (1.32, 0.8), (1.46, 0.12), (1.44, 0.0), (1.14, 0.0), (1.02, 0.36), (0.5, 0.62)], 0.19, (0, 0, 0), PINK, bevel=0.055, seg=3)
                cyl(0.2, 0.09, (1.3, 0, -0.04), VIOLET, sides=16, bevel=0.03)
        # a big window with leaves behind it, and small ones beside it
        window = mat("#ffcf86", glow=0.8)
        with place((0, -0.84, 1.72), (90, 0, 0)):
            cyl(0.4, 0.1, (0, 0, -0.06), NIGHT, sides=28, bevel=0.01)
            cyl(0.345, 0.04, (0, 0, 0.025), window, sides=26, bevel=0)
            ring(0.385, 0.065, (0, 0, 0.05), BRASS, sides=28, tube_sides=8)
        for x, L, t in ((-0.13, 0.36, -22), (0.14, 0.3, 26), (0.0, 0.46, 0)):
            oval(0.13, L, 0.03, (x, -0.92, 1.43 + L / 2), LEAF_D if t else LEAF, (0, t, 0), bevel=0)
        for k in (-1, 1):
            with place((0, 0, 0), (0, 0, k * 60)), place((0, -0.855, 1.95), (88, 0, 0)):
                cyl(0.15, 0.05, (0, 0, -0.01), window, sides=16, bevel=0)
                ring(0.16, 0.04, (0, 0, 0.03), BRASS, sides=18, tube_sides=6)
        # a vine goes around it, with small flowers
        path = []
        for i in range(23):
            t = i / 22
            z = 0.45 + 2.55 * t
            a = math.radians(-150 + 420 * t)
            r = hull(z) + 0.05
            path.append((r * math.cos(a), r * math.sin(a), z))
        tube(path, 0.045, LEAF_D, sides=7, r2=0.03)
        for i in range(1, 22):
            x, y, z = path[i]
            a = math.degrees(math.atan2(y, x))
            if y < 0.35 or i % 2:
                leaf(0.32, 0.19, (LEAF, LEAF_L, LEAF_D)[i % 3], 25, a + (55 if i % 2 else -55), (x, y, z))
        for i, m in ((3, G_CYAN), (5, G_PINK), (18, G_VIOLET), (20, G_CYAN)):
            x, y, z = path[i]
            a = math.degrees(math.atan2(y, x))
            with place((x * 1.06, y * 1.06, z), (0, 0, a)):
                star_flower(0.18, m, rot=(0, 70, 0))
        # the nose cone is open like a lid, on a brass hinge
        with place((0, 0, 0), (0, 0, 33)), place((0.68, 0, 3.08), (0, 94, 0)):
            cyl(0.07, 0.34, (0, 0.17, 0), BRASS, rot=(90, 0, 0), sides=12, bevel=0.01)
            with place((-0.62, 0, 0.04)):
                lathe([(0.52, 0.02), (0.6, 0.0), (0.64, 0.05), (0.62, 0.16), (0.52, 0.46), (0.36, 0.78), (0.2, 1.0), (0, 1.04)], m=PINK, sides=28, smooth=60, cap=False)
                lathe([(0.52, 0.02), (0.48, 0.2), (0.3, 0.6), (0, 0.8)], m=NIGHT, sides=22, smooth=60, cap=False)
                ring(0.61, 0.045, (0, 0, 0.06), BRASS, sides=28, tube_sides=7)
                ball(0.13, (0, 0, 1.08), G_GOLD, detail=2)
        # leaves over the rim, and the giant flower itself
        for i, t in enumerate((-172, -135, -98, -62, -25, 60, 110, 155)):
            leaf(0.9 if i % 2 else 0.72, 0.42, (LEAF, LEAF_D, LEAF_L)[i % 3], 4 if i % 2 else 30, t, (0.3 * math.cos(math.radians(t)), 0.3 * math.sin(math.radians(t)), 3.08))
        tube([(0, 0, 2.95), (-0.05, 0.08, 3.3), (-0.2, 0.08, 3.6), (-0.27, -0.1, 3.84)], 0.15, LEAF, sides=12, r2=0.12, smooth_path=4)
        with place((-0.29, -0.17, 3.9), (48, -6, 0)):
            lathe([(0, -0.2), (0.13, -0.19), (0.3, -0.06), (0.36, 0.05), (0.2, 0.03), (0, 0.02)], m=LEAF, sides=16, cap=False)
            for i in range(9):
                with place((0, 0, -0.03 + 0.015 * (i % 2)), (0, 0, 40 * i)), place((0, 0.12, 0), (10, 0, 0)):
                    petal(0.98, 0.7, G_VIOLET, rise=0.22)
            for i in range(7):
                with place((0, 0, 0.07), (0, 0, 360 / 7 * i + 12)), place((0, 0.1, 0), (30, 0, 0)):
                    petal(0.7, 0.5, G_PINK, rise=0.25)
            ball(0.3, (0, 0, 0.17), G_GOLD, scale=(1, 1, 0.75), detail=3)
            for i in range(9):
                a = 2 * pi * i / 9
                ball(0.055, (0.3 * math.cos(a), 0.3 * math.sin(a), 0.27), MOON, detail=1)
            light((0, 0, 0.9), "#e6a0ff", 1.3, 5.0)
            effect("glow", (0, 0, 0.4), "#ffd98a", 0.5)
    # a spare tank is a flower pot now
    with place((1.4, -0.78, 0.02), (8, 10, 0), 0.92):
        lathe([(0, 0), (0.16, 0.05), (0.32, 0.28), (0.43, 0.6), (0.46, 0.8), (0.5, 0.82), (0.5, 0.92), (0.4, 0.92), (0.38, 0.84), (0, 0.84)], m=VIOLET, sides=24)
        ring(0.45, 0.035, (0, 0, 0.68), BRASS, sides=24, tube_sides=6)
        cyl(0.4, 0.02, (0, 0, 0.84), SOIL, sides=16, bevel=0)
        leaves(6, 0.42, 0.2, 38, (0, 0, 0.86), 4)
        daisy((0.02, 0.08, 0.86), 0.42, 0.24, G_PINK, (0.05, -0.05), 2)
        daisy((-0.18, -0.08, 0.86), 0.26, 0.2, G_CYAN, (-0.06, -0.08), 5)
        daisy((0.2, -0.12, 0.86), 0.2, 0.19, G_VIOLET, (0.08, -0.08), 7)
    for x, y, r in ((-0.35, -1.12, 0.17), (0.42, -0.98, 0.11), (0.05, -0.92, 0.07)):
        ring(r, r * 0.24, (x, y, 0.165), ROCK_L, sides=16, tube_sides=6, flat=0.8)
        cyl(r, 0.012, (x, y, 0.16), ROCK_D, sides=16, bevel=0)
    for i, (x, y, h, m) in enumerate(((0.75, -1.12, 0.2, G_CYAN), (0.9, -0.92, 0.3, G_PINK), (-0.72, -1.2, 0.2, G_PINK), (-1.3, -0.2, 0.34, G_VIOLET))):
        daisy((x, y, 0.1), h, 0.17, m, (0, -0.04), i + 2)
    stones(((-1.5, -0.62, 0.42), (-1.15, -1.02, 0.26), (0.56, -1.22, 0.26), (1.6, 0.35, 0.4), (-1.62, 0.5, 0.36)), 11)
    shroom((-1.28, -0.72, 0.1), 0.42, 0.22, G_CYAN, LILAC, (0, -6, 0))
    shroom((-0.98, -0.96, 0.08), 0.26, 0.15, G_CYAN, LILAC, (0, 8, 0))
    light((0.2, -1.5, 1.6), "#ffc98a", 0.7, 3.4)


def moth(m, s=1.0):
    """A moon moth that flies towards +y."""
    with place(scale=s):
        ball(0.05, (0, 0, 0), LILAC, scale=(0.8, 2.0, 0.8), detail=2)
        for k in (-1, 1):
            ball(0.5, (k * 0.13, 0.04, 0.05), m, scale=(0.27, 0.2, 0.03), rot=(0, k * -28, k * 25), detail=2)
            ball(0.5, (k * 0.1, -0.08, 0.035), m, scale=(0.18, 0.17, 0.03), rot=(0, k * -24, k * -30), detail=2)


def crater_garden(stage):
    """A crater that fills with light, flower by flower."""
    def broken(x, y, z):
        a = math.atan2(y, x)
        r = math.hypot(x, y)
        n = noise.noise(Vector((x * 2.3, y * 2.3, 3.0)))
        k = 1 + (0.03 * math.sin(3 * a + 2) + 0.07 * n) * min(1, r)
        return (x * k, y * k, max(0, z * (1 + 0.75 * n + 0.16 * math.sin(2 * a - 1.1))) if z > 0.005 else z)
    lathe([(0, 0), (1.36, 0), (1.33, 0.05), (1.22, 0.15), (1.13, 0.29), (1.03, 0.34), (0.97, 0.24), (0.92, 0.12), (0, 0.12)], m=ROCK, sides=26, bend=broken, smooth=12)
    lathe([(0, 0.12), (0.99, 0.12), (0.97, 0.19), (0.6, 0.25), (0, 0.29)], m=SOIL, sides=22)
    # boulders thrown out of the hole
    rnd = random.Random(9)
    for i in range(13):
        a = math.radians(i * 360 / 13 + rnd.uniform(-9, 9))
        size = rnd.uniform(0.26, 0.42) * (0.8 if math.sin(a) < -0.3 else 1.1)
        r = rnd.uniform(1.1, 1.2)
        rock((size, size * 0.85, size * 0.7), (r * math.cos(a), r * math.sin(a), rnd.uniform(0.1, 0.2)), (ROCK_L, ROCK, ROCK_D)[i % 3], seed=30 + i, rot=(0, 0, i * 50), detail=1)
    z = 0.26
    if stage == 1:
        sprout((0, -0.05, z), 0.75, 1)
        # the label says what will grow here
        box((0.06, 0.05, 0.46), (0.5, 0.16, z - 0.04), VIOLET, base=True, bevel=0.01)
        box((0.44, 0.06, 0.32), (0.5, 0.13, z + 0.46), LILAC, rot=(-12, 0, 0), bevel=0.025)
        star_flower(0.12, PINK, MOON, 5, (0.5, 0.09, z + 0.46), (78, 0, 0))
        return
    # stage 2: seedlings in the ring, the first bud in the middle
    for i in range(6 if stage < 4 else 0):
        a = i * pi / 3 + 0.5
        sprout((0.62 * math.cos(a), 0.6 * math.sin(a), z - 0.03), 0.5, i, (G_CYAN, G_PINK)[i % 2])
    if stage == 2:
        tube([(0, 0.05, z), (0.02, 0.05, z + 0.3)], 0.045, LEAF, sides=7)
        leaves(4, 0.36, 0.17, 30, (0, 0.05, z), 2)
        bud((0.02, 0.05, z + 0.28), 0.36, G_PINK)
        return
    # stage 3: the first flowers are open
    light((0, -0.3, 1.1), "#e8a8ff", 0.28 + 0.14 * (stage - 2), 1.8 + 0.4 * stage)
    if stage == 3:
        daisy((0, 0.12, z), 0.6, 0.38, G_PINK, (0, -0.06), 2)
        bellflower((-0.42, 0.3, z), 0.72, 0.36, 0.26, G_CYAN, turn=190, n=2)
        shroom((0.46, 0.34, z - 0.04), 0.4, 0.22, G_VIOLET, LILAC)
        daisy((-0.3, -0.2, z - 0.02), 0.3, 0.21, G_VIOLET, (-0.05, -0.05), 3)
        daisy((0.32, -0.16, z - 0.02), 0.34, 0.22, MOON, (0.05, -0.05), 5)
        return
    # stage 4: a full bed, tall at the back and low in front
    daisy((0.0, 0.3, z), 0.86 if stage == 4 else 1.02, 0.44 if stage == 4 else 0.56, G_PINK, (0, -0.1), 2)
    bellflower((-0.42, 0.4, z), 1.0, 0.5, 0.32, G_CYAN, turn=200, n=3, r=0.04)
    bellflower((0.42, 0.4, z), 0.88, 0.48, 0.3, G_VIOLET, turn=-15, n=3 if stage == 5 else 2, r=0.04)
    daisy((-0.42, -0.12, z), 0.42, 0.26, G_VIOLET, (-0.08, -0.08), 3)
    daisy((0.36, -0.02, z), 0.46, 0.27, MOON, (0.08, -0.08), 4)
    shroom((-0.7, 0.12, z - 0.05), 0.34, 0.2, PINK, LILAC, (0, -8, 0))
    shroom((0.72, 0.08, z - 0.05), 0.3, 0.17, G_CYAN, LILAC, (0, 8, 0))
    for i, a in enumerate((-150, -118, -62, -30)):
        t = math.radians(a)
        sprout((0.7 * math.cos(t), 0.68 * math.sin(t), z - 0.04), 0.52, i, (G_CYAN, G_PINK)[i % 2])
    if stage < 5:
        daisy((0.0, -0.42, z - 0.02), 0.22, 0.2, G_CYAN, (0, -0.05), 6)
        return
    # stage 5: flowers down to the rim, and moon moths around the biggest one
    for i, (a, r, h, s, m) in enumerate(((-90, 0.42, 0.26, 0.24, G_CYAN), (-128, 0.5, 0.2, 0.2, G_PINK), (-52, 0.5, 0.22, 0.21, G_VIOLET), (-104, 0.74, 0.12, 0.17, MOON), (-72, 0.74, 0.12, 0.17, G_PINK))):
        t = math.radians(a)
        daisy((r * math.cos(t), r * math.sin(t), z - 0.02), h, s, m, (0, -0.05), i + 5)
    for i, (a, h) in enumerate(((-160, 0.2), (-20, 0.18), (28, 0.24), (150, 0.26))):
        t = math.radians(a)
        star_flower(0.17, (G_VIOLET, G_PINK, G_CYAN, G_PINK)[i], at=(1.0 * math.cos(t), 1.0 * math.sin(t), 0.36), rot=(24, 0, 0), spin=i * 30)
    with node("spin_moths", (0, 0.15, 1.6)):
        wing = mat("#ffd076", rough=0.6, glow=0.5)
        for i, (a, r, h, m) in enumerate(((20, 0.72, 1.62, wing), (150, 0.6, 1.86, G_CYAN), (265, 0.76, 1.5, wing))):
            with place((0, 0.15, h), (0, 0, a)), place((r, 0, 0), (0, -14, 0)):
                moth(m, 1.25)
    effect("glow", (0, 0, 0.9), "#ffd98a", 0.5)


for _i in range(1, 6):
    def _make(i=_i):
        crater_garden(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- the gardeners -------------------------------------------------------------------------------

BLUSH = mat("#f3a3bd", rough=0.8)
FUR = mat("#f3e9e4", rough=0.85)
FUR_L = mat("#a99cc9", rough=0.85)
FUR_C = mat("#d3a083", rough=0.85)


def ear(fur, side, tilt, back=8, L=0.74, at=(0.17, 0.06, 0.56), fold=False):
    with place((side * at[0], at[1], at[2]), (-back, side * tilt, 0)):
        if not fold:
            ball(0.5, (0, 0, L / 2 - 0.04), fur, scale=(0.23, 0.14, L), detail=3)
            ball(0.5, (0, -0.045, L / 2 - 0.02), BLUSH, scale=(0.13, 0.08, L * 0.72), detail=2)
        else:
            ball(0.5, (0, 0, 0.2), fur, scale=(0.23, 0.15, 0.52), detail=3)
            with place((side * 0.02, -0.01, 0.4), (0, side * 122, 0)):
                ball(0.5, (0, 0, 0.17), fur, scale=(0.15, 0.24, 0.46), detail=3)


def rabbit(fur, flower, ears):
    with piece("head"):
        blob((0.76, 0.7, 0.62), (0, 0, 0), fur, power=2.6, base=True, detail=24, taper=0.94, bulge=0.06)
        dot_eyes(y=-0.335, z=0.32, gap=0.155)
        # a soft muzzle, a pink nose and warm cheeks
        blob((0.27, 0.12, 0.17), (0, -0.33, 0.175), FUR, power=2.3, detail=12)
        ball(0.042, (0, -0.395, 0.225), PINK, scale=(1.25, 0.7, 0.85), detail=2)
        smile(y=-0.39, z=0.15, w=0.04)
        for s in (-1, 1):
            ball(0.06, (s * 0.255, -0.283, 0.2), BLUSH, scale=(1.15, 0.4, 0.8), rot=(0, 0, s * 25), detail=2)
        ears()
        star_flower(0.18, flower, at=(-0.27, -0.1, 0.55), rot=(38, -38, 0))
    with piece("body"):
        blob((0.62, 0.5, 0.6), (0, 0, 0), VIOLET, power=3.0, base=True, detail=22, taper=0.72, taper_y=0.8)
        blob((0.44, 0.38, 0.2), (0, 0, 0.42), LILAC, power=3, base=True, detail=16)
        # the bib with a seed bag in the pocket
        box((0.27, 0.05, 0.24), (0, -0.215, 0.37), VIOLET, rot=(-12, 0, 0), bevel=0.02)
        box((0.24, 0.05, 0.14), (0, -0.25, 0.2), VIOLET_L, rot=(-5, 0, 0), bevel=0.02)
        for s in (-1, 1):
            ball(0.03, (s * 0.09, -0.225, 0.46), BRASS, detail=1)
        # the air pack and a cotton tail
        box((0.32, 0.12, 0.3), (0, 0.235, 0.36), LILAC, bevel=0.04)
        for s in (-1, 1):
            cyl(0.06, 0.26, (s * 0.085, 0.28, 0.23), PINK, sides=12, bevel=0.02)
        ball(0.105, (0, 0.24, 0.1), FUR, detail=3)
        scarf(R=0.235, z=0.61, r=0.08, tail_y=-0.29, tail_len=0.27)

    hands(PINK)
    feet(PINK, sole=NIGHT)


@model
def worker():
    def ears():
        ear(FUR, -1, 9)
        ear(FUR, 1, 14)
    rabbit(FUR, G_PINK, ears)


@model
def worker_2():
    """Lilac fur and one ear that never stands."""
    def ears():
        ear(FUR_L, -1, 6, L=0.8)
        ear(FUR_L, 1, 16, fold=True)
    rabbit(FUR_L, G_CYAN, ears)


@model
def worker_3():
    """A lop-eared rabbit the colour of caramel."""
    def ears():
        for s in (-1, 1):
            with place((s * 0.3, 0.1, 0.55), (0, s * 160, 0)):
                ball(0.5, (0, 0, 0.22), FUR_C, scale=(0.16, 0.26, 0.62), detail=3)
        for x, t in ((-0.07, -24), (0.07, 22), (0, 0)):
            ball(0.5, (x, -0.06, 0.65), FUR_C, scale=(0.13, 0.12, 0.24), rot=(18, t, 0), detail=2)
    rabbit(FUR_C, G_VIOLET, ears)


@model
def helper():
    """A bulb that walks around in its own flower pot."""
    bulb = mat("#dbe9a8", rough=0.75)
    with piece("head", True):
        blob((0.76, 0.72, 0.62), (0, 0, 0), bulb, power=2.2, base=True, detail=24, bulge=0.05)
        lathe([(0, 0), (0.2, 0), (0.1, 0.09), (0.06, 0.14), (0, 0.14)], (0, 0, 0.56), bulb, sides=16, smooth=70)
        dot_eyes(y=-0.342, z=0.29, gap=0.14, r=0.046)
        smile(y=-0.35, z=0.17, w=0.05)
        for s in (-1, 1):
            with place((0, 0, 0.62), (24, 0, 0)):
                leaf(0.52, 0.36, LEAF_L if s > 0 else LEAF, 24, 90 - s * 90)
        tube([(0, 0, 0.6), (0.02, 0.02, 0.82)], 0.045, LEAF, sides=7)
        bud((0.02, 0.02, 0.8), 0.27, G_PINK)
    with piece("body", True):
        lathe([(0, 0), (0.23, 0), (0.25, 0.03), (0.31, 0.32), (0.36, 0.34), (0.37, 0.48), (0.35, 0.5), (0.27, 0.5), (0.26, 0.45), (0, 0.45)], m=LILAC, sides=24)
        ring(0.285, 0.03, (0, 0, 0.18), VIOLET_L, sides=22, tube_sides=6)
        cyl(0.27, 0.02, (0, 0, 0.45), SOIL, sides=16, bevel=0)
        cyl(0.13, 0.2, (0, 0, 0.44), bulb, sides=12, bevel=0)
        scarf(R=0.24, z=0.57, r=0.09, tail_y=-0.375, tail_len=0.27)
    hands(bulb, helper=True)
    feet(VIOLET, helper=True)


# --- around the garden ---------------------------------------------------------------------------

@model
def bell_lamp():
    """A bellflower as tall as a street lamp, and used as one."""
    stones(((0.2, -0.16, 0.34), (-0.22, -0.1, 0.28), (0.02, 0.2, 0.3)), 31)
    leaves(6, 0.62, 0.24, 48, (0, 0, 0.05), 6)
    path = curve([(0, 0, 0), (-0.06, 0, 0.9), (-0.02, 0, 1.6), (0.22, 0, 2.02), (0.55, -0.05, 1.98), (0.68, -0.08, 1.78)], 4)
    tube(path, 0.075, LEAF, sides=9, r2=0.045)
    leaf(0.42, 0.2, LEAF_L, 30, 200, (-0.05, 0, 1.0))
    leaf(0.36, 0.18, LEAF_D, 34, 20, (-0.04, 0, 1.3))
    with node("sway_bell", (0.68, -0.08, 1.8)):
        bell(0.62, G_VIOLET, (0.68, -0.08, 1.82), (0, 4, 0))
    light((0.6, -0.4, 1.1), "#ffc07e", 0.9, 3.8)


@model
def rover():
    """A moon rover that brings the seedlings."""
    box((1.3, 0.72, 0.16), (0, 0, 0.36), VIOLET, bevel=0.05, seg=3)
    box((1.12, 0.62, 0.24), (0.08, 0, 0.42), LILAC, base=True, bevel=0.04)
    box((1.0, 0.5, 0.03), (0.08, 0, 0.655), SOIL, bevel=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            with place((sx * 0.45, sy * 0.4, 0.22), (90, 0, 0)):
                cyl(0.22, 0.16, (0, 0, 0), NIGHT, base=False, sides=16, bevel=0.045)
                cyl(0.11, 0.19, (0, 0, 0), BRASS, base=False, sides=12, bevel=0.012)
    # the mast with a friendly camera eye
    tube([(-0.55, 0, 0.4), (-0.6, 0, 0.95)], 0.035, BRASS, sides=8)
    box((0.22, 0.3, 0.2), (-0.62, 0, 1.04), LILAC, bevel=0.05)
    for s in (-1, 1):
        cyl(0.055, 0.03, (-0.73, s * 0.07, 1.05), NIGHT, rot=(0, -90, 0), sides=12, bevel=0.008)
        ball(0.028, (-0.765, s * 0.07 - 0.01, 1.065), G_CYAN, detail=1)
    daisy((0.38, 0.06, 0.66), 0.42, 0.24, G_PINK, (0.05, -0.05), 1)
    daisy((-0.08, 0.1, 0.66), 0.3, 0.2, G_VIOLET, (-0.04, -0.06), 2)
    sprout((0.14, -0.12, 0.66), 0.5, 3)
    sprout((-0.3, -0.1, 0.66), 0.45, 4, G_PINK)
    shroom((0.48, -0.13, 0.65), 0.2, 0.12, G_CYAN)
    # it often stands where two spots meet, which is dark at night
    light((0.4, -0.7, 1.3), "#ffc68c", 1.0, 4.2)


@model
def dome():
    """A glass house for the plants that are too young for the crater."""
    lathe([(0, 0), (1.06, 0), (1.1, 0.05), (1.06, 0.2), (0.98, 0.24), (0.9, 0.2), (0, 0.2)], m=VIOLET, sides=28)
    ring(1.0, 0.045, (0, 0, 0.24), BRASS, sides=28, tube_sides=7)
    cyl(0.92, 0.03, (0, 0, 0.19), SOIL, sides=22, bevel=0)
    R = 0.96
    for i in range(4):
        with place((0, 0, 0.24), (0, 0, 45 * i + 22)):
            tube([(R * math.cos(math.radians(a)), 0, R * math.sin(math.radians(a))) for a in range(0, 181, 15)], 0.028, LILAC, sides=6)
    ring(R * math.cos(math.radians(42)), 0.024, (0, 0, 0.24 + R * math.sin(math.radians(42))), LILAC, sides=26, tube_sides=6)
    cyl(0.16, 0.06, (0, 0, 0.24 + R - 0.03), BRASS, sides=14, bevel=0.02)
    ball(0.07, (0, 0, 0.24 + R + 0.08), PINK, detail=2)
    lathe([(0.94 * math.cos(math.radians(a)), 0.24 + 0.94 * math.sin(math.radians(a))) for a in (0, 18, 36, 54, 72, 90)], m=mat("#bfe4ff", rough=0.1, alpha=0.16), sides=24, cap=False, smooth=80)
    daisy((0, 0.1, 0.22), 0.55, 0.34, G_PINK, (0, -0.06), 2)
    bellflower((-0.42, 0.15, 0.22), 0.5, 0.26, 0.2, G_CYAN, turn=195, n=2, r=0.028)
    daisy((0.45, 0.05, 0.22), 0.34, 0.24, G_VIOLET, (0.05, -0.05), 4)
    for i in range(5):
        a = math.radians(-150 + i * 30)
        sprout((0.62 * math.cos(a), 0.62 * math.sin(a), 0.21), 0.42, i, (G_PINK, G_CYAN)[i % 2])
    light((0, -0.5, 1.0), "#ffcf9a", 0.8, 3.2)


@model
def flag():
    """The first thing on every moon."""
    stones(((0, 0, 0.5), (0.3, -0.1, 0.24), (-0.24, -0.16, 0.2)), 41)
    cyl(0.035, 1.7, (0, 0, 0.1), LILAC, sides=9, bevel=0)
    ball(0.065, (0, 0, 1.84), BRASS, detail=2)
    with node("sway_flag", (0, 0, 1.4)):
        def cloth(u, v):
            return (0.03 + 0.86 * u, 0.05 * math.sin(u * 5.5) * (0.4 + u), 1.24 + 0.52 * v - 0.03 * u)
        sheet(cloth, 10, 2, mat("#9d7bf0", rough=0.85, name="project"), thick=0.03)
        star_flower(0.17, PINK, MOON, 5, (0.45, -0.05, 1.5), (90, 0, 0))
        star_flower(0.17, PINK, MOON, 5, (0.45, 0.075, 1.5), (-90, 0, 0))


@model
def glade():
    """Stones with mushrooms that light the way."""
    stones(((-0.2, 0.12, 0.52), (0.3, 0.16, 0.36), (0.12, -0.22, 0.22)), 51)
    shroom((0.02, -0.06, 0), 0.5, 0.27, G_CYAN, LILAC, (0, 5, 0))
    shroom((-0.3, -0.18, 0), 0.32, 0.18, G_PINK, LILAC, (0, -8, 0))
    shroom((0.36, -0.14, 0), 0.26, 0.15, G_VIOLET, LILAC, (0, 9, 0))
    leaves(4, 0.26, 0.12, 30, (0.16, 0.05, 0.02), 4)
    light((0, -0.3, 0.8), "#9fdcff", 0.7, 2.9)


def flat_crater(r, seed, at=(0, 0)):
    """A crater that is nearly flat, so that agents and desks can stand in it."""
    def lumpy(x, y, z):
        a = math.atan2(y, x)
        k = 1 + 0.018 * math.sin(3 * a + seed) + 0.012 * math.sin(5 * a + 2 * seed)
        return (x * k, y * k, z)
    h = 0.03 + 0.02 * r
    with place((at[0], at[1], 0)):
        # the wall rises slowly outside, in the colour of the ground, and only its edge is bright
        lathe([(1.3 * r, 0), (1.17 * r, h * 0.6), (1.06 * r, h)], m=ROCK, sides=28, cap=False, bend=lumpy, smooth=70)
        lathe([(1.06 * r, h), (1.0 * r, h), (0.96 * r, 0.008)], m=ROCK_L, sides=28, cap=False, bend=lumpy, smooth=70)
        lathe([(0, 0), (1.0 * r, 0), (0.98 * r, 0.008), (0, 0.006)], m=ROCK_D, sides=28, cap=False, bend=lumpy)
        # the lit floor lies towards the viewer, so the dark part looks like the shadow of the wall
        lathe([(0, 0.004), (0.78 * r, 0.004), (0.77 * r, 0.014), (0, 0.014)], (0.07 * r, -0.13 * r, 0), ROCK, sides=24, cap=False, bend=lumpy)


@model
def crater_big():
    flat_crater(0.72, 1)
    flat_crater(0.3, 2, (1.05, 0.42))
    flat_crater(0.2, 3, (-0.95, -0.62))


@model
def crater_small():
    flat_crater(0.42, 4)
    flat_crater(0.17, 5, (0.62, -0.18))


@model
def tracks():
    """Where a rabbit hopped by: two long feet in front, two small ones behind."""
    def print_(x, y, w, h):
        slab([(x + w * math.cos(i * pi / 5), y + h * math.sin(i * pi / 5)) for i in range(10)], 0.008, (0, 0, 0), ROCK_D, bevel=0)
    for i in range(6):
        t = i / 5
        with place((-1.5 + 3.0 * t, 0.35 * math.sin(t * 4), 0), (0, 0, -90 + 42 * math.cos(t * 4))):
            for s in (-1, 1):
                print_(s * 0.085, 0.09, 0.042, 0.1)
            print_(-0.035, -0.11, 0.035, 0.045)
            print_(0.045, -0.2, 0.035, 0.045)


@model
def pebble():
    rock((0.2, 0.17, 0.1), (0, 0, -0.01), ROCK_L, seed=3, detail=1)


@model
def spark_sprout():
    """The first green on the moon, small enough for every free spot."""
    with place(scale=0.24):
        leaf(0.5, 0.26, LEAF_L, 28, 20)
        leaf(0.44, 0.24, LEAF, 32, 145)
        leaf(0.4, 0.22, LEAF_D, 30, 265)
        ball(0.12, (0, 0, 0.22), G_PINK, detail=1)


build(os.path.join(HERE, "..", "models"))
