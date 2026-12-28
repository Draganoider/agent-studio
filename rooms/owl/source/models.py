"""Owl Radio: a night-time radio station in a forest clearing. Owls present, fireflies help them."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: bark, cut wood, moss, brass, warm light, and dusk blue for the owls --------------
BARK = mat("#6e4e3b", rough=0.9)
BARK_D = mat("#47322b", rough=0.92)
BARK_L = mat("#8f6a4d", rough=0.88)
WOOD = mat("#d3a568", rough=0.7)
WOOD_D = mat("#a9763f", rough=0.75)
WALNUT = mat("#94552f", rough=0.55)
WALNUT_D = mat("#5f3524", rough=0.6)
MOSS = mat("#6f9440", rough=0.95)
MOSS_D = mat("#48702f", rough=0.95)
MOSS_L = mat("#9dba54", rough=0.95)
PINE = mat("#2f6a55", rough=0.9)
PINE_D = mat("#235043", rough=0.9)
PINE_L = mat("#4b8a66", rough=0.9)
CREAM = mat("#f3e6c8", rough=0.75)
CREAM_D = mat("#d9c49a", rough=0.8)
BRASS = mat("#e6ab45", rough=0.32, metal=0.5)
BRASS_D = mat("#b07a30", rough=0.4, metal=0.45)
TOAD = mat("#a8502f", rough=0.7)
HORN = mat("#c8743a", rough=0.6)
BERRY = mat("#97394f", rough=0.9)
NIGHT = mat("#54466f", rough=0.7)
DUSK = mat("#6a7db0", rough=0.85)
DUSK_D = mat("#46558a", rough=0.85)
DUSK_L = mat("#a4b4da", rough=0.85)
HONEY = mat("#d99a52", rough=0.85)
HONEY_D = mat("#a96a38", rough=0.85)
SNOW = mat("#e9e4e6", rough=0.85)
SNOW_D = mat("#8c8aa5", rough=0.85)
BEAK = mat("#eda03e", rough=0.6)
INK = mat("#231f30", rough=0.4)
VINYL = mat("#2b2636", rough=0.35)
GROOVE = mat("#574c62", rough=0.4)
PATH = mat("#b98d58", rough=0.85)
PATH_D = mat("#8f6539", rough=0.85)
CLOTH = mat("#4a3230", rough=0.95)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
LAMP = mat("#ffac1e", glow=0.55)
DIAL = mat("#d08a10", glow=0.75)
EMBER = mat("#ff4210", glow=0.55)
GLIM = mat("#c4d83e", glow=0.6)
STEEL = mat("#b7b2c0", rough=0.35, metal=0.45)
IRIS = mat("#ffbe3d", glow=0.25)


# --- things used more than once --------------------------------------------------------------------

def wavy(r, n=16, seed=1, amp=0.05, sy=1.0):
    """The outline of a cut tree: a circle that is not quite round."""
    rnd = random.Random(seed)
    k = [1 + rnd.uniform(-amp, amp) for _ in range(n)]
    return [(r * k[i] * math.cos(2 * pi * i / n), r * sy * k[i] * math.sin(2 * pi * i / n)) for i in range(n)]


def growth(r, at, seed=1, n=16, sy=1.0, step=0.01, lines=2, amp=0.05, a=WOOD, b=WOOD_D):
    """The cut face of a trunk: light wood with darker year rings, lying on `at`."""
    with place(at):
        slab(wavy(r, n, seed, amp, sy), step, (0, 0, 0), a, bevel=0)
        z = step
        for i in range(lines):
            k = 0.74 - i * 0.3
            slab(wavy(r * k, n, seed, amp, sy), step, (0, 0, z), b, bevel=0)
            slab(wavy(r * (k - 0.09), n, seed, amp, sy), step, (0, 0, z + step), a, bevel=0)
            z += 2 * step


def record(r, at, rot=(0, 0, 0), label=BRASS, sides=20, h=0.03):
    """A record that lies on `at`."""
    with place(at, rot):
        cyl(r, h, (0, 0, 0), VINYL, sides=sides, bevel=0)
        cyl(r * 0.78, 0.005, (0, 0, h), GROOVE, sides=sides, bevel=0)
        cyl(r * 0.72, 0.01, (0, 0, h), VINYL, sides=sides, bevel=0)
        cyl(r * 0.38, 0.018, (0, 0, h), label, sides=14, bevel=0)
        cyl(r * 0.07, 0.026, (0, 0, h), INK, sides=8, bevel=0)


def lantern(at, s=1.0, cord=0.0, m=LAMP, rot=0):
    """A lantern that hangs with its ring at `at`; it is 0.42 high at s = 1."""
    with place(at, (0, 0, rot), s):
        if cord:
            cyl(0.014, cord / s, (0, 0, 0), BARK_D, sides=5, bevel=0)
        ring(0.045, 0.014, (0, 0, -0.03), BRASS_D, rot=(90, 0, 0), sides=10, tube_sides=5)
        lathe([(0, -0.06), (0.05, -0.07), (0.15, -0.15), (0.15, -0.175), (0, -0.175)], m=BRASS_D, sides=10, smooth=20)
        lathe([(0, -0.175), (0.1, -0.175), (0.12, -0.27), (0.1, -0.37), (0, -0.37)], m=m, sides=10, smooth=50)
        for i in range(4):
            a = pi / 4 + i * pi / 2
            box((0.02, 0.02, 0.22), (0.118 * math.cos(a), 0.118 * math.sin(a), -0.27), BRASS_D, bevel=0)
        cyl(0.13, 0.04, (0, 0, -0.41), BRASS_D, sides=10, bevel=0.008, seg=1)


def mushroom(at, h, r, cap=TOAD, spots=5, seed=1, lean=(0, 0, 0), stem=CREAM, glow=None):
    """A toadstool h high with a cap r wide in radius."""
    rnd = random.Random(seed)
    with place(at, lean):
        lathe([(0, 0), (r * 0.42, 0), (r * 0.3, h * 0.3), (r * 0.26, h * 0.7), (0, h * 0.7)], m=stem, sides=10)
        lathe([(0, h * 0.62), (r * 0.7, h * 0.6), (r * 0.98, h * 0.6), (r, h * 0.66), (r * 0.8, h * 0.85), (r * 0.42, h * 0.97), (0, h)], m=glow or cap, sides=16, smooth=60)
        for i in range(spots):
            a = 2 * pi * i / spots + rnd.uniform(-0.3, 0.3)
            ball(r * rnd.uniform(0.13, 0.2), (r * 0.66 * math.cos(a), r * 0.66 * math.sin(a), h * 0.89), stem, scale=(1, 1, 0.4), detail=1)


def leaf(ln, w, at=(0, 0, 0), m=MOSS, rot=(0, 0, 0), cup=0.12, thick=0.02):
    """A leaf that lies along y, from `at` to the back, with a fold in the middle."""
    def fn(u, v):
        half = w / 2 * math.sin(pi * min(1, v * 0.94 + 0.05)) ** 0.8
        x = (u - 0.5) * 2
        return (x * half, v * ln, abs(x) * half * cup * 3 + math.sin(v * pi) * ln * 0.12)
    sheet(fn, 4, 6, m, at, rot, thick=thick)


def acorn(at, s=1.0, rot=(0, 0, 0), m=WOOD_D):
    with place(at, rot, s):
        ball(0.05, (0, 0, 0.03), m, scale=(1, 1, 1.25), detail=2)
        ball(0.06, (0, 0, 0.065), BARK_D, scale=(1, 1, 0.65), detail=2)
        cyl(0.012, 0.04, (0, 0, 0.09), BARK_D, sides=6, bevel=0)


def nest(at, s=1.0, what="eggs", seed=1, m=None):
    """A nest: what is 'eggs', 'chick' or nothing."""
    rnd = random.Random(seed)
    with place(at, scale=s):
        ring(0.17, 0.055, (0, 0, 0.045), BARK_L, sides=14, tube_sides=6)
        ring(0.18, 0.04, (0.01, 0, 0.09), WOOD_D, sides=14, tube_sides=5, rot=(4, 3, 0))
        cyl(0.16, 0.05, (0, 0, 0), BARK_D, sides=12, bevel=0)
        for i in range(5):
            a = rnd.uniform(0, 2 * pi)
            with place((0, 0, 0.08), (0, rnd.uniform(-8, 8), math.degrees(a))):
                box((0.03, 0.24, 0.03), (0.2, 0, 0), BARK, bevel=0)
        if what == "eggs":
            for x, y in ((-0.06, -0.03), (0.06, -0.04), (0, 0.06)):
                ball(0.062, (x, y, 0.1), CREAM, scale=(1, 1, 1.25), detail=2)
        elif what == "chick":
            chick((0, 0, 0.05), 1.0, m=m or DUSK_L)


def chick(at, s=1.0, rot=0, m=DUSK_L):
    """An owlet: a ball of down with big eyes, 0.3 high."""
    with place(at, (0, 0, rot), s):
        blob((0.25, 0.23, 0.27), (0, 0, 0), m, power=2.4, base=True, detail=14)
        for i in (-1, 1):
            ball(0.062, (i * 0.058, -0.095, 0.17), CREAM, scale=(1, 0.5, 1), detail=2)
            ball(0.032, (i * 0.055, -0.127, 0.17), INK, scale=(1, 0.5, 1), detail=2)
            cyl(0.035, 0.09, (i * 0.085, 0, 0.23), m, r2=0.004, rot=(0, i * 24, 0), sides=7, bevel=0)
        cyl(0.02, 0.045, (0, -0.125, 0.145), BEAK, r2=0.002, rot=(160, 0, 0), sides=6, bevel=0)


def bark_post(points, r, r2=None, knots=(), m=BARK, sides=9):
    """A thick branch along points, with cut stubs at (x, y, z, radius)."""
    tube(points, r, m, r2=r2, smooth_path=3, sides=sides)
    for x, y, z, k in knots:
        ball(k, (x, y, z), BARK_L, detail=2)


def log_end(r, at, rot, seed=2):
    """The cut end of a log, looking along the turned z axis."""
    with place(at, rot):
        growth(r, (0, 0, 0), seed, 14, step=0.008, lines=2)


# --- furniture -------------------------------------------------------------------------------------

@model
def desk():
    """A mixing desk: a thick slice of trunk on two stumps, with a little radio for a screen."""
    top = [(-0.93, -0.38), (-0.6, -0.46), (-0.15, -0.42), (0.35, -0.47), (0.8, -0.43), (0.95, -0.3), (0.92, 0.1), (0.95, 0.36), (0.6, 0.46), (0.1, 0.43), (-0.4, 0.47), (-0.85, 0.42), (-0.95, 0.15)]
    slab([(x * 1.03, y * 1.05) for x, y in top], 0.11, (0, 0, 0.59), BARK_D, bevel=0.03)
    slab(top, 0.05, (0, 0, 0.69), WOOD, bevel=0.014)
    for s in (-1, 1):
        lathe([(0, 0), (0.25, 0), (0.2, 0.08), (0.165, 0.25), (0.175, 0.5), (0.21, 0.6), (0, 0.6)], (s * 0.66, 0.02, 0), BARK, sides=11, smooth=25)
        for a in (20, 140, 260):
            with place((s * 0.66, 0.02, 0), (0, 0, a)):
                tube([(0.12, 0, 0.16), (0.24, 0, 0.05), (0.34, 0, 0.02)], 0.06, BARK, r2=0.02, sides=7, smooth_path=2)
    # the screen is a small arched radio with its own dial and aerial
    cyl(0.15, 0.03, (0, 0.27, 0.74), WALNUT_D, sides=16, bevel=0.01)
    cyl(0.05, 0.2, (0, 0.27, 0.74), BRASS_D, sides=10, bevel=0)
    with to_viewer(0, 0.2):
        shape = [(-0.55, 0), (0.55, 0), (0.55, 0.6)] + [(0.55 * math.cos(a), 0.6 + 0.3 * math.sin(a)) for a in (pi * i / 12 for i in range(1, 12))] + [(-0.55, 0.6)]
        prism(shape, 0.12, (0, 0.215, 0.91), WALNUT, bevel=0.03)
        prism([(x * 0.93, 0.035 + z * 0.925) for x, z in shape], 0.06, (0, 0.17, 0.91), WALNUT_D, bevel=0.012, seg=1)
        with node("screen", (0, 0.133, 1.23)):
            quad(0.92, 0.52, (0, 0.133, 1.23), SCREEN)
        prism([(0.17 * math.cos(a), 0.14 * math.sin(a)) for a in (pi * i / 10 for i in range(11))], 0.03, (0, 0.135, 1.545), DIAL, bevel=0)
        box((0.02, 0.02, 0.12), (0.02, 0.115, 1.55), INK, base=True, bevel=0, rot=(0, 24, 0))
        for s in (-1, 1):
            cyl(0.035, 0.03, (s * 0.28, 0.14, 1.575), BRASS, rot=(90, 0, 0), sides=10, bevel=0.006, seg=1)
        tube([(0.36, 0.22, 1.72), (0.47, 0.22, 2.0)], 0.018, BRASS, sides=6)
        ball(0.035, (0.47, 0.22, 2.0), EMBER, detail=1)
    # keys, sliders, a microphone and a warm mushroom lamp
    box((0.58, 0.24, 0.03), (0, -0.24, 0.755), VINYL, bevel=0.012)
    for r in range(3):
        for c in range(9):
            box((0.05, 0.05, 0.02), (-0.228 + c * 0.057, -0.305 + r * 0.065, 0.777), BRASS if (r, c) in ((0, 0), (2, 8)) else CREAM, bevel=0)
    with place((0.56, -0.26, 0.74), (0, 0, 6)):
        box((0.3, 0.26, 0.045), (0, 0, 0), WALNUT_D, base=True, bevel=0.012, seg=1)
        for i in range(3):
            box((0.016, 0.2, 0.012), (-0.09 + i * 0.09, 0, 0.046), INK, bevel=0)
            box((0.055, 0.04, 0.04), (-0.09 + i * 0.09, (-0.05, 0.05, 0.0)[i], 0.062), LAMP if i == 1 else CREAM, bevel=0.006, seg=1)
    microphone((0.72, 0.16, 0.74), 1.0, 28)
    cyl(0.055, 0.1, (-0.5, -0.14, 0.74), BERRY, sides=12, bevel=0.01)
    cyl(0.044, 0.012, (-0.5, -0.14, 0.832), INK, sides=10, bevel=0)


def microphone(at, s=1.0, rot=0):
    """An old round microphone on a foot, 0.5 high."""
    with place(at, (0, 0, rot), s):
        cyl(0.1, 0.03, (0, 0, 0), BRASS_D, sides=14, bevel=0.01)
        cyl(0.02, 0.24, (0, 0, 0.02), BRASS, sides=7, bevel=0)
        with place((0, 0, 0.37), (-14, 0, 0)):
            blob((0.21, 0.15, 0.29), (0, 0, 0), STEEL, power=3.4, detail=14)
            for i in range(4):
                blob((0.216, 0.157, 0.022), (0, 0, -0.075 + i * 0.05), INK, power=5, detail=12)
            box((0.035, 0.17, 0.25), (0, 0, 0), STEEL, bevel=0.012, seg=1)
            box((0.225, 0.05, 0.045), (0, 0, -0.115), BRASS, bevel=0.012, seg=1)


@model
def chair():
    """A stump with a cushion of moss and a big leaf to lean on."""
    lathe([(0, 0), (0.36, 0), (0.29, 0.06), (0.25, 0.18), (0.27, 0.32), (0.3, 0.36), (0, 0.36)], m=BARK, sides=12, smooth=25)
    for a in (35, 145, 215, 325):
        with place(rot=(0, 0, a)):
            tube([(0.2, 0, 0.14), (0.33, 0, 0.05), (0.43, 0, 0.025)], 0.06, BARK, r2=0.022, sides=7, smooth_path=2)
    cyl(0.3, 0.03, (0, 0, 0.345), WOOD, sides=16, bevel=0.008, seg=1)
    blob((0.6, 0.56, 0.12), (0, 0, 0.41), MOSS_L, power=4, detail=16)
    shape = curve([(-0.08, 0), (-0.26, 0.14), (-0.33, 0.34), (-0.2, 0.5), (0, 0.6), (0.2, 0.5), (0.33, 0.34), (0.26, 0.14), (0.08, 0)], 2)
    prism(shape, 0.08, (0, 0.32, 0.36), MOSS, rot=(-8, 0, 0), bevel=0.03)
    with place((0, 0.32, 0.36), (-8, 0, 0)):
        for y in (-0.045, 0.045):
            box((0.03, 0.02, 0.46), (0, y, 0.06), MOSS_L, base=True, bevel=0)
            for s in (-1, 1):
                for i in range(2):
                    box((0.024, 0.018, 0.2), (s * 0.07, y, 0.2 + i * 0.14), MOSS_L, rot=(0, s * 58, 0), bevel=0)


@model
def helper_desk():
    """Two toadstools: a big flat one is the table, a small one the stool."""
    with place((0, 0.2, 0), scale=(1, 0.72, 1)):
        lathe([(0, 0), (0.17, 0), (0.12, 0.08), (0.1, 0.22), (0.13, 0.32), (0, 0.32)], m=CREAM, sides=14)
        lathe([(0, 0.3), (0.2, 0.3), (0.38, 0.3), (0.44, 0.34), (0.43, 0.39), (0.37, 0.435), (0, 0.44)], m=TOAD, sides=24, smooth=60)
        for i in range(9):
            a = 2 * pi * i / 9 + 0.2
            ball(0.05 + 0.012 * (i % 3), (0.415 * math.cos(a), 0.415 * math.sin(a), 0.385), CREAM, scale=(1, 1, 0.8), detail=1)
    box((0.42, 0.22, 0.018), (0, 0.13, 0.448), VINYL, bevel=0.006, seg=1)
    for r in range(2):
        for c in range(6):
            box((0.045, 0.05, 0.012), (-0.15 + c * 0.06, 0.09 + r * 0.075, 0.461), CREAM, bevel=0)
    with place((0, 0.3, 0.45), (0, 0, VIEW)), place((0, 0, 0), (-14, 0, 0)):
        shape = [(-0.235, 0), (0.235, 0), (0.235, 0.28)] + [(0.235 * math.cos(a), 0.28 + 0.11 * math.sin(a)) for a in (pi * i / 8 for i in range(1, 8))] + [(-0.235, 0.28)]
        prism(shape, 0.035, (0, 0.012, 0), WALNUT, bevel=0.01, seg=1)
        with node("screen", (0, -0.009, 0.155)):
            quad(0.39, 0.24, (0, -0.0095, 0.155), SCREEN)
        cyl(0.028, 0.015, (0, -0.004, 0.325), LAMP, rot=(90, 0, 0), sides=8, bevel=0)
    lathe([(0, 0), (0.12, 0), (0.08, 0.06), (0.075, 0.16), (0, 0.16)], (0, -0.35, 0), CREAM, sides=12)
    lathe([(0, 0.13), (0.15, 0.13), (0.2, 0.16), (0.2, 0.2), (0.16, 0.25), (0, 0.27)], (0, -0.35, 0), TOAD, sides=18, smooth=60)
    for i in range(5):
        a = 2 * pi * i / 5 + 0.5
        ball(0.034, (0.18 * math.cos(a), -0.35 + 0.18 * math.sin(a), 0.21), CREAM, scale=(1, 1, 0.8), detail=1)


@model
def cabinet():
    """The record library in a hollow tree."""
    box((1.18, 0.52, 1.0), (0, 0.1, 0.08), BARK_D, base=True, bevel=0.03)
    box((1.16, 0.1, 1.1), (0, 0.3, 1.0), WALNUT_D, base=True, bevel=0.02)
    for s in (-1, 1):
        lathe([(0, 0), (0.18, 0), (0.16, 0.1), (0.13, 0.35), (0.12, 1.2), (0.14, 2.0), (0.12, 2.2), (0, 2.2)], (s * 0.56, 0.1, 0), BARK, sides=10, smooth=25, bend=lambda x, y, z: (x + 0.02 * math.sin(z * 4), y, z))
    # a lying log on top, with moss and a lamp
    cyl(0.2, 1.42, (-0.71, 0.12, 2.12), BARK, rot=(0, 90, 0), sides=12, bevel=0.03)
    for s in (-1, 1):
        log_end(0.155, (s * 0.705, 0.12, 2.12), (0, s * 90, 0))
    rock((0.95, 0.42, 0.2), (0.12, 0.14, 2.24), MOSS, seed=3, rough=0.14)
    rock((0.4, 0.32, 0.17), (-0.42, 0.1, 2.25), MOSS_D, seed=5, rough=0.14)
    box((1.06, 0.46, 0.05), (0, 0.08, 1.08), WOOD, base=True, bevel=0.014, seg=1)
    box((1.04, 0.36, 0.04), (0, 0.12, 1.56), WOOD, base=True, bevel=0.012, seg=1)
    # records: some look at you, the others stand in their sleeves
    record(0.2, (-0.27, 0.12, 1.335), (76, 0, 8), BRASS)
    record(0.2, (0.16, 0.12, 1.335), (76, 0, -4), BERRY)
    record(0.155, (0.265, 0.13, 1.75), (76, 0, 6), MOSS_L, sides=18)
    rnd = random.Random(4)
    x = -0.47
    while x < 0.08:
        w = rnd.uniform(0.045, 0.07)
        box((w * 0.92, 0.26, rnd.uniform(0.29, 0.34)), (x + w / 2, 0.1, 1.6), rnd.choice([BERRY, CREAM, DUSK, TOAD, MOSS, CREAM_D, DUSK_D]), base=True, bevel=0.006, seg=1, rot=(0, rnd.uniform(-3, 3), 0))
        x += w
    box((0.045, 0.26, 0.31), (0.43, 0.06, 1.13), CREAM_D, base=True, bevel=0.006, seg=1, rot=(0, 9, 0))
    box((0.9, 0.03, 0.03), (0, -0.045, 1.55), LAMP, bevel=0)

    def front(z, at_y=-0.17):
        box((0.98, 0.05, 0.27), (0, at_y, z), WALNUT, bevel=0.02)
        box((0.86, 0.02, 0.17), (0, at_y - 0.024, z), WOOD_D, bevel=0.008, seg=1)
        for s in (-1, 1):
            acorn((s * 0.27, at_y - 0.1, z), 0.85, (90, 0, 0), BRASS)
    front(0.29)
    front(0.6)
    with node("drawer", (0, -0.17, 0.91)):
        front(0.91)
        box((0.94, 0.42, 0.03), (0, 0.04, 0.79), BARK_D, bevel=0)
        for s in (-1, 1):
            box((0.03, 0.42, 0.18), (s * 0.46, 0.04, 0.86), WALNUT_D, bevel=0)
        for i in range(7):
            box((0.3, 0.018, 0.24), (-0.25 if i % 2 else 0.2, -0.08 + i * 0.05, 0.92), [CREAM, BERRY, DUSK_L, TOAD, CREAM_D, MOSS_L, DUSK][i], rot=(-10, 0, 0), bevel=0)
    light((0, -0.5, 1.6), "#ffb557", 0.45, 2.2)


def horn(sides=30):
    """A gramophone's horn like a bindweed flower, opening along z from (0, 0, 0)."""
    def petals(x, y, z):
        r = math.hypot(x, y)
        if r < 0.02 or z < 0.3:
            return (x, y, z)
        t = min(1, (z - 0.3) / 0.5)
        k = 1 + 0.1 * t * math.cos(6 * math.atan2(y, x))
        return (x * k, y * k, z + 0.05 * t * math.cos(6 * math.atan2(y, x)))
    lathe([(0.05, 0), (0.08, 0.22), (0.16, 0.45), (0.32, 0.65), (0.53, 0.76), (0.55, 0.79), (0.52, 0.8)], m=BRASS, sides=sides, smooth=60, cap=False, bend=petals)
    lathe([(0.53, 0.8), (0.31, 0.69), (0.15, 0.49), (0.07, 0.27), (0, 0.2)], m=HORN, sides=sides, smooth=60, cap=False, bend=petals)


@model
def machine():
    """A gramophone on a stump: pull the lever and it plays the next record."""
    with place(scale=(1, 0.58, 1)):
        lathe([(0, 0), (0.86, 0), (0.76, 0.08), (0.68, 0.25), (0.66, 0.55), (0.7, 0.72), (0.69, 0.78), (0, 0.78)], m=BARK, sides=16, smooth=25)
        growth(0.64, (0, 0, 0.775), 3, 18, step=0.012, lines=1, amp=0.03)
    box((0.94, 0.7, 0.16), (-0.14, 0.02, 0.79), WALNUT, base=True, bevel=0.035)
    box((0.98, 0.74, 0.035), (-0.14, 0.02, 0.8), BRASS, base=True, bevel=0.012, seg=1)
    with node("spin_record", (-0.1, -0.02, 0.95)):
        record(0.31, (-0.1, -0.02, 0.955), label=BRASS, sides=24)
        box((0.09, 0.03, 0.012), (-0.1, 0.05, 1.0), BERRY, bevel=0)
    tube([(-0.5, 0.25, 0.94), (-0.5, 0.25, 1.12), (-0.38, 0.12, 1.12), (-0.24, 0.0, 1.02)], 0.026, BRASS_D, smooth_path=3, sides=7)
    # the horn: it bends over the record and opens towards the listener
    tube([(-0.52, 0.27, 0.9), (-0.6, 0.32, 1.25), (-0.56, 0.32, 1.55), (-0.38, 0.22, 1.72)], 0.055, BRASS_D, smooth_path=4, sides=9)
    with place((-0.42, 0.245, 1.69), (0, 0, -36)), place(rot=(0, 58, 0)):
        horn()
    ball(0.05, (-0.14, -0.35, 0.9), LAMP, detail=2)
    for s in (-1, 1):
        cyl(0.045, 0.04, (-0.14 + s * 0.24, -0.33, 0.885), BRASS, rot=(90, 0, 0), sides=12, bevel=0.01, seg=1)
    # the lever stands on its own root in front
    lathe([(0, 0), (0.17, 0), (0.12, 0.1), (0.1, 0.5), (0.13, 0.78), (0, 0.8)], (0.55, -0.43, 0), BARK_L, sides=10, smooth=25)
    with node("lever", (0.55, -0.43, 0.85)):
        cyl(0.075, 0.2, (0.55, -0.43, 0.85), BRASS_D, rot=(0, 90, 0), base=False, sides=14)
        cyl(0.034, 0.46, (0.55, -0.43, 0.85), BRASS, sides=9, bevel=0)
        ball(0.09, (0.55, -0.43, 1.35), EMBER, detail=3)
    mushroom((-0.68, -0.4, 0), 0.3, 0.16, seed=7, lean=(8, -8, 0))
    mushroom((-0.5, -0.52, 0), 0.18, 0.1, seed=8, spots=3)
    light((0.0, -0.4, 1.4), "#ffb557", 0.6, 2.4)


@model
def whiteboard():
    """The programme for tonight, hung between two young trees."""
    for s in (-1, 1):
        bark_post([(s * 1.17, 0.06, 0), (s * 1.14, 0.05, 0.6), (s * 1.18, 0.05, 1.3), (s * 1.15, 0.05, 2.2)], 0.1, 0.075)
        for a in (-90 - s * 25, 90 + s * 25):
            with place((s * 1.17, 0.06, 0), (0, 0, a)):
                tube([(0.02, 0, 0.2), (0.14, 0, 0.07), (0.3, 0, 0.02)], 0.065, BARK, r2=0.02, sides=7, smooth_path=2)
    cyl(0.095, 2.66, (-1.33, 0.05, 2.17), BARK, rot=(0, 90, 0), sides=11, bevel=0.02)
    for s in (-1, 1):
        log_end(0.075, (s * 1.325, 0.05, 2.17), (0, s * 90, 0))
    rock((0.8, 0.26, 0.13), (-0.55, 0.05, 2.23), MOSS, seed=2, rough=0.15)
    rock((0.45, 0.24, 0.11), (0.5, 0.05, 2.235), MOSS_L, seed=6, rough=0.15)
    box((2.24, 0.07, 1.24), (0, 0, 1.42), WALNUT, bevel=0.025)
    with node("board", (0, -0.045, 1.42)):
        quad(2.1, 1.1, (0, -0.045, 1.42), mat("#fbf0d6", rough=0.6, name="board"))
    for sx in (-1, 1):
        for sz in (-1, 1):
            box((0.16, 0.03, 0.16), (sx * 1.04, -0.045, 1.42 + sz * 0.54), BRASS, bevel=0.012, seg=1)
        tube([(sx * 0.8, 0.0, 2.03), (sx * 0.8, 0.0, 2.17)], 0.025, WOOD, sides=6)
    box((1.5, 0.15, 0.045), (0, -0.09, 0.76), WOOD, bevel=0.012, seg=1)
    for i, m in enumerate((TOAD, DUSK, BERRY)):
        cyl(0.02, 0.15, (-0.55 + i * 0.2, -0.1, 0.8), m, rot=(0, 90, 0), sides=7, bevel=0)
    chick((0.48, -0.1, 0.78), 0.62, -14, HONEY)


@model
def sofa():
    """A fallen log, open on top and lined with moss."""
    def shell(R, r, a0, a1, n=14):
        return [(0.02 + R * math.cos(math.radians(a)), 0.56 + R * math.sin(math.radians(a))) for a in [a0 + (a1 - a0) * i / n for i in range(n + 1)]] + \
               [(0.02 + r * math.cos(math.radians(a)), 0.56 + r * math.sin(math.radians(a))) for a in [a1 + (a0 - a1) * i / n for i in range(n + 1)]]
    with place(rot=(0, 0, 90)):
        prism(shell(0.555, 0.42, 58, -163), 2.5, (0, 0, 0), BARK, bevel=0.025, smooth=30)
        prism(shell(0.51, 0.45, 54, -159), 2.56, (0, 0, 0), WOOD, bevel=0)
        prism(shell(0.49, 0.475, 53, -158), 2.6, (0, 0, 0), WOOD_D, bevel=0)
    # ridges in the bark
    rnd = random.Random(6)
    for i, a in enumerate((40, 18, -4, -26, -140)):
        y, z = 0.02 + 0.55 * math.cos(math.radians(a)), 0.56 + 0.55 * math.sin(math.radians(a))
        x = -1.1 + rnd.uniform(0, 0.3)
        while x < 0.9:
            ln = rnd.uniform(0.35, 0.7)
            box((min(ln, 1.2 - x), 0.05, 0.07), (x + min(ln, 1.2 - x) / 2, y, z), BARK_D if i % 2 else BARK_L, rot=(a, 0, 0), bevel=0.015, seg=1)
            x += ln + rnd.uniform(0.1, 0.35)
    for s in (-1, 1):
        box((1.2, 0.74, 0.14), (s * 0.61, -0.02, 0.365), MOSS_L if s > 0 else MOSS, bevel=0.06, seg=3)
        blob((1.14, 0.2, 0.52), (s * 0.59, 0.36, 0.74), MOSS if s > 0 else MOSS_L, power=4, detail=16, rot=(-14, 0, 0))
        for y in (-0.32, 0.3):
            rock((0.3, 0.26, 0.16), (s * 1.0, y, 0), BARK_D, seed=int(8 + s + y * 10), detail=1)
    blob((0.44, 0.17, 0.4), (0.84, 0.14, 0.62), TOAD, power=4, detail=14, rot=(-20, 0, -18))
    rock((0.7, 0.24, 0.12), (-0.5, 0.31, 1.0), MOSS_D, seed=4, rough=0.15)
    mushroom((-1.0, 0.33, 1.0), 0.2, 0.12, seed=2, spots=4)
    mushroom((-0.82, 0.31, 1.02), 0.13, 0.075, seed=3, spots=3)


# --- the big things --------------------------------------------------------------------------------

def arch(w, h, a, n=16, grow=0.0):
    """An arched window: w is half its width, h the height of its straight sides, a that of the arch."""
    return [(-w - grow, -grow), (w + grow, -grow)] + [((w + grow) * math.cos(pi * i / n), h + (a + grow) * math.sin(pi * i / n)) for i in range(n + 1)]


@model
def prop():
    """The transmitter: a giant old radio that has grown into a tree stump. Its loudspeakers are owl eyes."""
    # the stump has closed around the radio on three sides; the edge of its bark is broken
    def soft(v, k):
        return math.copysign(abs(v) ** k, v)

    def trunk(u, v):
        a = 2 * pi * v
        front = math.sin(a) < 0
        top = 1.75 + 0.42 * abs(math.cos(a)) + 0.2 * math.sin(a * 8 + 1) + 0.16 * math.sin(a * 13)
        if math.sin(a) < -0.62:
            top = 0.34
        # six rings up the outside, then over the edge and down to a floor inside
        z = top * min(1, u * 8 / 6)
        inside = 1.0
        if u > 0.8:
            inside, z = (0.93, top - 0.03) if u < 0.95 else (0.86, min(top - 0.05, 1.3))
        flare = 1 + 0.2 * (1 - min(1, z / 0.8)) ** 2 * (0.8 + 0.55 * math.cos(a * 6 + 0.6))
        k = (1 + 0.025 * math.sin(a * 14)) * flare * inside
        return (1.43 * k * soft(math.cos(a), 0.36 if front else 0.7), 0.3 + (0.98 if front else 1.12) * k * soft(math.sin(a), 0.36 if front else 0.7), z)
    loft(trunk, 8, 52, BARK, smooth=30)
    for i, (x0, y0, x1, y1, x2, y2, r) in enumerate(((-1.34, -0.45, -1.58, -0.95, -1.7, -1.4, 0.2), (1.34, -0.45, 1.58, -0.9, 1.62, -1.42, 0.21), (-0.95, -0.62, -1.0, -1.05, -0.74, -1.5, 0.14), (0.8, -0.62, 0.9, -1.08, 1.12, -1.48, 0.13))):
        tube([(x0, y0, 0.5), (x1, y1, 0.19), (x2, y2, 0.03)], r, BARK if i % 2 else BARK_L, r2=0.05, smooth_path=4, sides=9)
    with place((0, -0.12, 0.12), (-7, 0, 0)):
        # the cabinet
        prism(arch(1.3, 1.85, 1.2), 1.15, (0, 0, 0), WALNUT, bevel=0.07, seg=3)
        prism(arch(1.17, 1.85, 1.07), 0.06, (0, -0.585, 0.07), BRASS, bevel=0.015, seg=1)
        prism(arch(1.11, 1.85, 1.01), 0.07, (0, -0.6, 0.1), WALNUT_D, bevel=0.012, seg=1)
        for i in range(5):
            box((1.3 - i * 0.12, 0.04, 0.07), (0, 0.585, 2.05 + i * 0.16), WALNUT_D, bevel=0)
        y = -0.64
        # two loudspeakers, a beak between them
        for s in (-1, 1):
            with place((s * 0.5, y, 2.08), (90, 0, 0)):
                cyl(0.45, 0.07, (0, 0, 0), BRASS, sides=26, bevel=0.02)
                cyl(0.385, 0.02, (0, 0, 0.065), CLOTH, sides=24, bevel=0)
                cyl(0.3, 0.014, (0, 0, 0.082), mat("#e08a2c", glow=0.4), sides=22, bevel=0)
                cyl(0.255, 0.014, (0, 0, 0.09), CLOTH, sides=20, bevel=0)
                ball(0.15, (0, 0, 0.09), INK, scale=(1, 1, 0.5), detail=3)
                ball(0.04, (-0.05, 0.06, 0.155), CREAM, detail=1)
        prism([(-0.13, 0.16), (0.13, 0.16), (0.05, -0.12), (0, -0.2), (-0.05, -0.12)], 0.14, (0, y - 0.02, 1.8), BEAK, bevel=0.03)
        # the dial: half a sun with a needle
        R = 0.8
        prism([(R * 1.09 * math.cos(pi * i / 20), R * 1.09 * math.sin(pi * i / 20)) for i in range(21)], 0.07, (0, y, 0.72), BRASS, bevel=0.015, seg=1)
        prism([(R * math.cos(pi * i / 20), R * math.sin(pi * i / 20)) for i in range(21)], 0.06, (0, y - 0.02, 0.735), DIAL, bevel=0)
        for i in range(1, 12):
            a = pi * i / 12
            big = i % 3 == 0
            box((0.05 if big else 0.03, 0.02, 0.17 if big else 0.1), (0.68 * math.cos(a), y - 0.055, 0.735 + 0.68 * math.sin(a)), CLOTH, rot=(0, 90 - math.degrees(a), 0), bevel=0)
        with node("sway_needle", (0, y - 0.07, 0.74)):
            box((0.045, 0.02, 0.62), (0, y - 0.07, 0.74), BERRY, rot=(0, 26, 0), base=True, bevel=0)
        cyl(0.13, 0.06, (0, y - 0.03, 0.735), BRASS, rot=(90, 0, 0), sides=18, bevel=0.015)
        box((1.9, 0.09, 0.07), (0, y - 0.01, 0.7), BRASS, bevel=0.02)
        # three knobs
        for i, x in enumerate((-0.72, 0, 0.72)):
            with place((x, y + 0.02, 0.4), (90, 0, 0)):
                cyl(0.2, 0.06, (0, 0, 0), BRASS_D, sides=20, bevel=0.012, seg=1)
                cyl(0.155, 0.17, (0, 0, 0.03), CREAM_D, sides=18, bevel=0.03)
                with place(rot=(0, 0, (48, -20, -75)[i])):
                    box((0.04, 0.11, 0.02), (0, 0.075, 0.2), WALNUT_D, bevel=0)
        # moss has settled on the roof
        for x, r, h, m, sd in ((-0.55, 0.95, 0.24, MOSS, 1), (0.25, 1.05, 0.22, MOSS, 2), (-0.1, 0.7, 0.3, MOSS_L, 3), (-0.98, 0.6, 0.22, MOSS_D, 4), (0.85, 0.7, 0.2, MOSS_D, 5)):
            t = math.asin(max(-1, min(1, x / 1.32)))
            with place((x, 0.06, 1.83 + 1.2 * math.cos(t)), (0, math.degrees(t) * 0.8, 0)):
                rock((r, 0.98, h), (0, 0, -0.05), m, seed=sd, rough=0.12, detail=3)
    # two horns of bark behind the roof: the radio has the ears of an owl
    for s in (-1, 1):
        lathe([(0, 0), (0.42, 0), (0.36, 0.5), (0.2, 0.95), (0.02, 1.35), (0, 1.36)], (s * 0.92, 0.42, 2.2), BARK, sides=9, smooth=20, scale=(1, 0.7, 1), bend=lambda x, y, z, s=s: (x + s * 0.28 * (z / 1.3) ** 2, y, z))
    # the sign
    with place((0, -0.2, 3.27), (-7, 0, 0)):
        for s in (-1, 1):
            cyl(0.03, 0.3, (s * 0.4, 0, -0.12), BRASS_D, sides=7, bevel=0)
        box((1.3, 0.16, 0.46), (0, 0, 0.38), INK, bevel=0.05, seg=3)
        text("ON AIR", 0.36, (0, -0.09, 0.375), LAMP, depth=0.04)
    # the aerial and its waves
    tube([(1.12, 0.45, 2.3), (1.38, 0.5, 4.25)], 0.055, BRASS, r2=0.03, sides=8)
    for k in (0.35, 0.65):
        ball(0.07, (1.12 + 0.26 * k, 0.45 + 0.05 * k, 2.3 + 1.95 * k), BRASS_D, detail=2)
    ball(0.12, (1.38, 0.5, 4.3), EMBER, detail=3)
    with node("pulse_waves", (1.38, 0.5, 4.3)):
        for R, r in ((0.29, 0.035), (0.48, 0.04)):
            for a in (0, 180):
                tube([(1.38 + x, 0.5, 4.3 + z) for x, z in arc(R, a - 42, a + 42, 8)], r, LAMP, sides=6)
    # a living branch with a lantern
    tube([(-1.2, 0.35, 1.7), (-1.5, 0.2, 2.4), (-1.6, -0.1, 2.75), (-1.62, -0.45, 2.78)], 0.13, BARK, r2=0.05, smooth_path=4, sides=8)
    for x, y, z, r, m, sd in ((-1.45, 0.2, 2.75, 0.62, PINE, 1), (-1.58, -0.18, 2.86, 0.46, PINE_L, 2)):
        rock((r, r, r * 0.5), (x, y, z), m, seed=sd, rough=0.14, detail=2)
    lantern((-1.62, -0.45, 2.74), 1.25)
    light((-1.62, -0.8, 2.2), "#ffb557", 0.6, 3.2)
    light((0, -2.3, 2.4), "#ffc05c", 0.7, 5.5)
    # toadstools and moss at the foot
    mushroom((-1.32, -1.12, 0), 0.52, 0.27, seed=1, lean=(6, -6, 0))
    mushroom((-1.05, -1.32, 0), 0.32, 0.18, seed=2, lean=(8, 6, 0))
    mushroom((1.32, -1.2, 0), 0.38, 0.2, seed=5, lean=(6, 8, 0))
    for x, y, r, m, sd in ((-1.6, -0.55, 0.5, MOSS_D, 6), (1.58, -0.5, 0.5, MOSS, 7), (0.1, -1.0, 0.55, MOSS_D, 8)):
        rock((r, r * 0.8, 0.24), (x, y, 0), m, seed=sd, rough=0.14, detail=2)
    effect("glow", (0, -1.3, 0.6), "#ffd65c", 0.6)


def tiny_radio(at, s=1.0):
    """The big radio once more, 0.36 high."""
    with place(at, scale=s):
        prism(arch(0.15, 0.16, 0.13, 10), 0.15, (0, 0, 0), WALNUT, bevel=0.02, seg=1)
        prism(arch(0.12, 0.15, 0.11, 10), 0.02, (0, -0.075, 0.02), WALNUT_D, bevel=0)
        prism([(0.095 * math.cos(pi * i / 8), 0.095 * math.sin(pi * i / 8)) for i in range(9)], 0.02, (0, -0.085, 0.13), DIAL, bevel=0)
        for x in (-0.06, 0.06):
            cyl(0.025, 0.03, (x, -0.08, 0.075), BRASS, rot=(90, 0, 0), sides=8, bevel=0)
        tube([(0.09, 0.02, 0.26), (0.16, 0.02, 0.46)], 0.012, BRASS, sides=5)
        ball(0.026, (0.16, 0.02, 0.46), EMBER, detail=1)


def pad(at, r, m, seed):
    """A flat cloud of leaves: from above it is a tray for whatever lives on it."""
    rock((r * 2, r * 2, r * 0.8), (at[0], at[1], at[2] - r * 0.2), m, seed=seed, rough=0.12, detail=3)
    for i, a in enumerate((-90, -35, -145, 80)):  # a lantern hangs from each of the first three
        a = math.radians(a)
        rock((r * 0.95, r * 0.95, r * 0.55), (at[0] + r * 0.72 * math.cos(a), at[1] + r * 0.72 * math.sin(a), at[2] - r * 0.12), m, seed=seed * 5 + i, rough=0.14, detail=2)


def lantern_tree(stage):
    """The listeners' tree: every nest is a listener, every lantern a night on air."""
    slab(curve(wavy(1.33, 14, 5, 0.05), 2, True), 0.1, (0, 0, 0), BARK_D, bevel=0.035)
    slab(curve(wavy(1.26, 14, 5, 0.05), 2, True), 0.1, (0, 0, 0.06), MOSS_D, bevel=0.05)
    rock((1.7, 1.6, 0.16), (0, 0.1, 0.13), MOSS_D if stage < 3 else MOSS, seed=12, rough=0.1, detail=3)
    rnd = random.Random(9)
    for i in range(9):
        a = -0.5 + i * 2 * pi / 9 + rnd.uniform(-0.1, 0.1)
        rock((rnd.uniform(0.2, 0.32), 0.22, rnd.uniform(0.12, 0.2)), (1.18 * math.cos(a), 1.18 * math.sin(a), 0.1), mat("#8d8a86", rough=0.9) if i % 2 else mat("#a8a39a", rough=0.9), seed=i, detail=1)
    if stage == 1:
        tube([(0, 0, 0.15), (0.03, 0, 0.36), (0, 0, 0.55)], 0.03, MOSS_L, smooth_path=3, sides=7)
        for s in (-1, 1):
            with place((0, 0, 0.52), (0, 0, 90 * s + 10)):
                leaf(0.3, 0.17, m=MOSS_L, rot=(18, 0, 0))
        tube([(0.42, 0.1, 0.1), (0.44, 0.1, 0.6), (0.36, 0.02, 0.86), (0.2, -0.06, 0.88)], 0.035, BARK, smooth_path=3, sides=7)
        lantern((0.2, -0.06, 0.88), 0.72)
        light((0.2, -0.5, 0.7), "#ffb557", 0.35, 1.8)
        return
    # the first listeners found an old set to gather round
    with place((0.62, -0.72, 0.15), (0, 0, 16)):
        lathe([(0, 0), (0.24, 0), (0.2, 0.06), (0.2, 0.15), (0, 0.15)], m=BARK, sides=11, smooth=25)
        growth(0.17, (0, 0, 0.145), 3, 11, step=0.006, lines=1)
        tiny_radio((0, 0, 0.165), 1.0)
    if stage >= 3:
        mushroom((-0.75, -0.78, 0.13), 0.3, 0.16, seed=3, spots=5)
        mushroom((-0.52, -0.92, 0.13), 0.18, 0.1, seed=4, spots=3)
    k = {2: 0.62, 3: 0.82, 4: 0.94, 5: 1.0}[stage]
    r = {2: 0.1, 3: 0.16, 4: 0.2, 5: 0.23}[stage]
    mid = Vector((0.06, 0.12, 0.95 * k + 0.1))
    tube([(-0.02, 0.1, 0.1), (-0.12, 0.08, 0.1 + 0.4 * k), tuple(mid)], r, BARK, r2=r * 0.62, smooth_path=4, sides=11)
    for i in range(6):
        with place((-0.02, 0.1, 0), (0, 0, i * 60 + 12)):
            tube([(r * 0.4, 0, 0.18 + r), (r * 1.7, 0, 0.2), (r * 3, 0, 0.16)], r * 0.42, BARK, r2=0.03, smooth_path=2, sides=7)
    # angle (-90 is the front), reach, height, size, stage, what lives on it
    arms = [(-158, 0.8, 1.02, 0.42, 2, "eggs"), (75, 0.36, 1.48, 0.5, 2, None), (8, 0.82, 1.18, 0.42, 3, "chick"), (150, 0.8, 1.36, 0.4, 4, "chick"), (-48, 0.86, 0.8, 0.34, 4, "eggs"), (-104, 0.82, 0.62, 0.3, 5, "chick")]
    for i, (a, reach, z, size, first, life) in enumerate(arms):
        if stage < first:
            continue
        a = math.radians(a)
        reach, z = reach * (0.45 + 0.55 * k), z * k + 0.1
        size *= 0.6 + 0.4 * k
        end = (mid.x + reach * math.cos(a), mid.y + reach * math.sin(a), z)
        low = mid.z - 0.3 * k if z < mid.z else mid.z - 0.06
        tube([(mid.x * 0.6, mid.y, low), (mid.x + reach * 0.5 * math.cos(a), mid.y + reach * 0.5 * math.sin(a), (low + z) / 2 + 0.05), end], r * 0.5, BARK, r2=r * 0.25, smooth_path=3, sides=8)
        pad(end, size, [PINE_L, PINE, MOSS, PINE, MOSS, PINE_L][i], i + 1)
        top = z + size * 0.42
        if life and stage >= first + (0 if stage > 2 else 1):
            nest((end[0], end[1], top), 0.95 if life == "eggs" else 1.05, "chick" if stage == 5 else life, i, [HONEY, None, DUSK_L, SNOW, DUSK_L, HONEY][i])
        # the lanterns hang from the rim, in front of the leaves
        for j, turn in enumerate((-90, -35, -145)):
            if j and stage < 3 + j or (life is None and stage < 4):
                continue
            if i == 4 and j == 0:  # it would hang right in front of the little radio
                continue
            t = math.radians(turn)
            x, y = end[0] + size * 0.88 * math.cos(t), end[1] + size * 0.88 * math.sin(t)
            if math.hypot(x, y) < 1.4 and z > 0.62:
                lantern((x, y, z - size * 0.12 - 0.07), 0.62 + 0.06 * (j == 0), cord=0.12)
    light((0, -0.9, 0.9), "#ffb557", 0.25 + 0.11 * stage, 1.6 + 0.4 * stage)
    if stage >= 4:
        # somebody has moved into the trunk
        with place((-0.1, 0.1, 0.17), (0, 0, -8)):
            prism(arch(0.1, 0.17, 0.1, 8), 0.06, (0, -r - 0.02, 0), WOOD_D, bevel=0.01, seg=1)
            prism(arch(0.07, 0.17, 0.07, 8), 0.05, (0, -r - 0.045, 0.02), LAMP, bevel=0)
    if stage == 5:
        # a crescent moon sways above the crown like a weather vane
        with node("sway_moon", (0.15, 0.45, 1.6)):
            tube([(0.15, 0.45, 1.55), (0.15, 0.45, 2.2)], 0.028, BRASS, sides=6)
            moon = arc(0.36, 50, 310, 16) + arc(0.29, 288, 72, 14, (0.14, 0))
            with place((0.15, 0.45, 2.5), (-12, 14, 10)):
                prism(moon, 0.12, (0, 0, 0), mat("#ffc24a", glow=0.6), bevel=0.02, seg=1)
                lantern((0.11, 0, 0.25), 0.7, cord=0.05)
        effect("glow", (0, -0.2, 1.5), "#ffd65c", 1.0)


for _i in range(1, 6):
    def _make(i=_i):
        lantern_tree(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- the people ------------------------------------------------------------------------------------

def headphones(cup, w=0.42):
    """A brass band over the head and two big cups."""
    tube([(w * math.cos(a), 0.05, 0.3 + 0.41 * math.sin(a) ** 0.85) for a in (pi * i / 16 for i in range(17))], 0.055, INK, sides=8, flat=0.75)
    for s in (-1, 1):
        with place((s * (w - 0.075), 0.03, 0.3), (0, s * 90, 0)):
            cyl(0.19, 0.08, (0, 0, 0), INK, sides=20, bevel=0.03)
            cyl(0.165, 0.09, (0, 0, 0.06), cup, sides=20, bevel=0.025)
            cyl(0.085, 0.02, (0, 0, 0.145), BRASS, sides=14, bevel=0.006, seg=1)


def beak(z=0.29, y=-0.36):
    cyl(0.062, 0.16, (0, y, z), BEAK, r2=0.006, rot=(162, 0, 0), sides=10, bevel=0)


def eyes(iris=IRIS, x=0.155, z=0.34, y=-0.375, r=0.105):
    """Round owl eyes that blink."""
    with eyes_node(z=z):
        for s in (-1, 1):
            with place((s * x, y, z), (0, 0, s * 14)):
                ball(r, (0, 0, 0), iris, scale=(1, 0.42, 1), detail=3)
                ball(r * 0.66, (0, -0.028, 0), INK, scale=(1, 0.35, 1), detail=2)
                ball(r * 0.2, (-0.028, -0.05, 0.035), CREAM, detail=1)


def owl_body(m, dark, belly, marks):
    """Pear-shaped, with a pale belly, a mantle of feathers and a short tail."""
    blob((0.64, 0.52, 0.64), (0, 0, 0), m, power=2.7, base=True, detail=22, taper=0.72)
    blob((0.46, 0.3, 0.52), (0, -0.14, 0.03), belly, power=2.5, base=True, detail=16, taper=0.8)
    for z, xs in ((0.36, (-0.08, 0.08)), (0.25, (-0.14, 0, 0.14)), (0.14, (-0.08, 0.08))):
        for x in xs:
            ball(0.028, (x, -0.283 + abs(x) * 0.22, z), marks, scale=(1.3, 0.4, 0.8), detail=1)
    blob((0.6, 0.3, 0.5), (0, 0.12, 0.1), dark, power=2.6, base=True, detail=16, taper=0.75)
    for i in (-1, 0, 1):
        blob((0.17, 0.09, 0.3), (i * 0.13, 0.27, -0.03), dark if i else m, power=2.6, base=True, detail=10, rot=(-20, i * 14, 0))
    for z, xs in ((0.44, (-0.1, 0.1)), (0.33, (-0.18, 0, 0.18))):
        for x in xs:
            ball(0.085, (x, 0.262 - abs(x) * 0.25, z), m, scale=(1, 0.35, 1.1), detail=2)
    scarf(R=0.235, z=0.625, r=0.085, tail_y=-0.3, tail_len=0.28)


def wings(m, tip):
    """Hands like the ends of wings: three feathers to type with."""
    def one(side):
        ball(0.115, (0, 0.03, 0), m, scale=(0.95, 0.95, 0.9), detail=2)
        for i in (-1, 0, 1):
            ball(0.055, (i * 0.062, -0.07 - 0.015 * (i == 0), -0.01), tip, scale=(0.85, 1.35, 0.85), detail=2)
    hands(m, kind=one)


def talons(m=BEAK):
    def one(side):
        ball(0.09, (0, 0.03, 0.07), m, scale=(1, 1, 0.9), detail=3)
        for i in (-1, 0, 1):
            ball(0.052, (i * 0.08, -0.09 - 0.02 * (i == 0), 0.042), m, scale=(0.85, 1.7, 0.8), detail=2)
        ball(0.045, (0, 0.13, 0.037), m, scale=(0.8, 1.2, 0.8), detail=1)
    feet(m, kind=one)


@model
def worker():
    """The horned owl, who reads the news."""
    with piece("head"):
        blob((0.78, 0.7, 0.66), (0, 0, 0), DUSK, power=2.5, base=True, detail=26, taper=0.95)
        for s in (-1, 1):
            ball(0.205, (s * 0.155, -0.29, 0.33), CREAM, scale=(1, 0.42, 1.1), rot=(0, 0, s * 16), detail=3)
            # brows that run on into two tufts of feathers
            tube([(s * 0.035, -0.345, 0.485), (s * 0.15, -0.315, 0.59), (s * 0.25, -0.2, 0.65), (s * 0.31, -0.08, 0.7)], 0.045, DUSK_D, r2=0.07, smooth_path=3, sides=8)
            for x, y, z, ln, out, back in ((0.27, -0.1, 0.62, 0.42, 34, 8), (0.27, -0.02, 0.6, 0.33, 47, 18), (0.21, -0.12, 0.64, 0.3, 18, 4)):
                with place((s * x, y, z), (-back, s * out, 0)):
                    lathe([(0, -0.05), (0.075, 0), (0.08, ln * 0.35), (0.05, ln * 0.75), (0, ln)], m=DUSK_D if back == 8 else DUSK, sides=9, smooth=60, scale=(1, 0.7, 1))
        ball(0.24, (0, 0.02, 0.56), DUSK_D, scale=(1, 1.15, 0.5), detail=3)
        eyes()
        beak()
        headphones(HORN)
    with piece("body"):
        owl_body(DUSK, DUSK_D, CREAM, DUSK)
    wings(DUSK, DUSK_L)
    talons()


@model
def worker_2():
    """The barn owl with the heart-shaped face, who plays the music."""
    with piece("head"):
        blob((0.78, 0.7, 0.68), (0, 0, 0), HONEY, power=2.4, base=True, detail=26, taper=0.93)
        for s in (-1, 1):
            ball(0.235, (s * 0.135, -0.265, 0.35), HONEY_D, scale=(1, 0.4, 1.12), rot=(0, s * -16, s * 14), detail=3)
            ball(0.21, (s * 0.135, -0.29, 0.35), CREAM, scale=(1, 0.42, 1.12), rot=(0, s * -16, s * 14), detail=3)
        ball(0.15, (0, -0.3, 0.2), CREAM, scale=(1, 0.5, 1), detail=3)
        with eyes_node(z=0.35):
            for s in (-1, 1):
                ball(0.075, (s * 0.145, -0.385, 0.35), INK, scale=(1, 0.5, 1.15), rot=(0, 0, s * 14), detail=2)
                ball(0.018, (s * 0.145 - 0.022, -0.42, 0.385), CREAM, detail=1)
        beak(0.3, -0.375)
        # a curl of feathers behind the band
        for x, turn, ln in ((0, 0, 0.3), (0.06, -34, 0.24), (-0.06, 34, 0.24)):
            with place((x, 0.1, 0.62), (-38, 0, turn)):
                lathe([(0, 0), (0.07, 0.02), (0.075, ln * 0.4), (0.045, ln * 0.8), (0, ln)], m=HONEY_D, sides=9, smooth=60, scale=(1, 0.6, 1))
        headphones(BERRY)
    with piece("body"):
        owl_body(HONEY, HONEY_D, CREAM, HONEY_D)
    wings(HONEY, CREAM_D)
    talons()


@model
def worker_3():
    """The snowy owl with grey flecks, who does the weather."""
    with piece("head"):
        blob((0.8, 0.72, 0.68), (0, 0, 0), SNOW, power=2.4, base=True, detail=26, taper=0.93)
        for s in (-1, 1):
            ball(0.2, (s * 0.155, -0.3, 0.33), CREAM, scale=(1, 0.4, 1.08), rot=(0, 0, s * 16), detail=3)
        for x, y, z in ((-0.18, -0.16, 0.61), (0.18, -0.16, 0.61), (0, -0.2, 0.62), (-0.1, 0.26, 0.56), (0.12, 0.25, 0.56), (0, 0.33, 0.4), (-0.22, 0.3, 0.36), (0.22, 0.3, 0.36), (0.1, 0.36, 0.22), (-0.1, 0.36, 0.22)):
            ball(0.045, (x, y, z), SNOW_D, scale=(1.2, 1, 0.6), detail=1)
        eyes()
        beak()
        headphones(DUSK)
    with piece("body"):
        owl_body(SNOW, SNOW_D, CREAM, SNOW_D)
    wings(SNOW, SNOW_D)
    talons()


@model
def helper():
    """A firefly: a small lamp with a face."""
    with piece("head", True):
        ball(0.36, (0, 0, 0.32), CREAM, scale=(1.05, 1, 0.94), detail=3)
        # the dark cap of a beetle, open at the face
        with place((0, 0.02, 0.35), (-30, 0, 0)):
            lathe([(0.36, -0.02), (0.41, 0), (0.405, 0.06), (0.37, 0.19), (0.27, 0.31), (0.13, 0.38), (0, 0.395)], m=NIGHT, sides=24, smooth=60)
        dot_eyes(y=-0.335, z=0.29, gap=0.135, r=0.05)
        smile(y=-0.35, z=0.165, w=0.05)
        for s in (-1, 1):
            tube([(s * 0.13, -0.05, 0.68), (s * 0.2, -0.1, 0.9), (s * 0.34, -0.16, 1.0)], 0.032, INK, smooth_path=3, sides=7)
            ball(0.08, (s * 0.34, -0.16, 1.0), GLIM, detail=2)
    with piece("body", True):
        lathe([(0, -0.02), (0.13, 0.0), (0.24, 0.07), (0.265, 0.12), (0.31, 0.16), (0.325, 0.23), (0.3, 0.28), (0.3, 0.33), (0.24, 0.42), (0, 0.42)], m=GLIM, sides=20, smooth=25)
        lathe([(0, 0.4), (0.24, 0.4), (0.23, 0.52), (0.17, 0.62), (0, 0.62)], m=INK, sides=16, smooth=60)
        for s in (-1, 1):
            with place((s * 0.08, 0.17, 0.56), (24, s * -42, 0)):
                ball(0.3, (0, 0, -0.27), NIGHT, scale=(0.52, 0.2, 1.05), detail=3)
        scarf(R=0.22, z=0.57, r=0.09, tail_y=-0.31, tail_len=0.27)
    hands(INK, helper=True)
    feet(INK, helper=True)


# --- the clearing around ---------------------------------------------------------------------------

@model
def spruce():
    """Two dark spruces: the edge of the wood."""
    for x, y, h, m, m2, sd in ((-0.2, 0.1, 3.6, PINE, PINE_D, 1), (0.5, -0.2, 2.3, PINE_L, PINE, 2)):
        with place((x, y, 0)):
            cyl(0.13, 0.6, (0, 0, 0), BARK_D, sides=8, bevel=0)
            for i in range(5):
                t = i / 5
                w = (0.68 if h > 3 else 0.52) * (1 - t * 0.72)
                z = 0.35 + (h - 0.9) * t * 0.95
                hh = h * 0.27
                lathe([(0, 0.05), (w * 0.5, 0.0), (w, -0.08), (w * 0.62, hh * 0.45), (w * 0.2, hh), (0, hh * 1.04)], (0, 0, z), m if i % 2 else m2, rot=(0, 0, i * 23), sides=9, smooth=15,
                      bend=lambda a, b, c, w=w: (a, b, c + (0.05 * math.cos(9 * 0.5 * math.atan2(b, a)) if math.hypot(a, b) > w * 0.8 else 0)))


@model
def lamp_post():
    """A crooked branch that holds a lantern over the path."""
    for a in (10, 130, 250):
        with place(rot=(0, 0, a)):
            tube([(0.02, 0, 0.22), (0.14, 0, 0.07), (0.34, 0, 0.02)], 0.07, BARK, r2=0.02, sides=7, smooth_path=2)
    tube([(0, 0, 0), (0.05, 0, 0.6), (-0.05, 0, 1.25), (0.02, 0, 1.85), (0.3, 0, 2.12), (0.58, 0, 2.06)], 0.1, BARK_L, r2=0.045, smooth_path=4, sides=9)
    tube([(0.0, 0, 1.3), (-0.14, -0.04, 1.5), (-0.17, -0.06, 1.72)], 0.05, BARK_L, r2=0.025, smooth_path=2, sides=7)
    ball(0.07, (0.57, 0, 2.06), BARK, detail=2)
    lantern((0.55, 0, 2.0), 1.45, rot=20)
    mushroom((0.26, -0.24, 0), 0.24, 0.14, seed=3, spots=4)
    mushroom((-0.2, -0.26, 0), 0.16, 0.09, seed=6, spots=3)
    light((0.75, -0.7, 1.5), "#ffb557", 0.6, 3.8)


@model
def mast():
    """A second transmitter, tied together from branches."""
    H = 3.3
    for i in range(4):
        a = pi / 4 + i * pi / 2
        x, y = math.cos(a), math.sin(a)
        tube([(x * 0.72, y * 0.72, 0), (x * 0.13, y * 0.13, H)], 0.065, BARK if i % 2 else BARK_L, r2=0.04, sides=7)
    for j, z in enumerate((0.55, 1.25, 1.9, 2.5)):
        w = (0.72 - 0.59 * z / H) * math.sqrt(2)
        z2 = [1.25, 1.9, 2.5, 3.05][j]
        w2 = (0.72 - 0.59 * z2 / H) * math.sqrt(2)
        for i in range(4):
            with place(rot=(0, 0, i * 90)):
                tube([(-w / 2 - 0.05, -w / 2, z), (w / 2 + 0.05, -w / 2, z)], 0.035, WOOD_D, sides=6)
                if j < 3:
                    s = 1 if (i + j) % 2 else -1
                    tube([(-s * w / 2, -w / 2, z), (s * w2 / 2, -w2 / 2, z2)], 0.028, BARK_L, sides=5)
    cyl(0.2, 0.07, (0, 0, H - 0.05), WOOD, sides=12, bevel=0.015, seg=1)
    tube([(0, 0, H), (0, 0, H + 0.55)], 0.035, BRASS, sides=7)
    ball(0.1, (0, 0, H + 0.6), EMBER, detail=3)
    with node("pulse_ring", (0, 0, H + 0.6)):
        for R in (0.25, 0.42):
            for a in (0, 180):
                tube([(x, 0, H + 0.6 + z) for x, z in arc(R, a - 40, a + 40, 7)], 0.032, LAMP, sides=6)
    lantern((0.42, -0.5, 1.22), 0.95)
    rock((0.7, 0.6, 0.22), (-0.45, 0.2, 0), MOSS_D, seed=3, rough=0.15)
    light((0.4, -0.9, 1.2), "#ffb557", 0.7, 3.6)


@model
def pond():
    """A pool with the moon in it."""
    slab(wavy(1.2, 20, 7, 0.07, 0.72), 0.05, (0, 0, 0), MOSS_D, bevel=0.02, seg=1)
    slab(wavy(1.06, 20, 7, 0.07, 0.72), 0.02, (0, 0, 0.045), mat("#33507a", rough=0.18), bevel=0)
    slab(wavy(0.84, 20, 7, 0.07, 0.72), 0.012, (0.03, 0.02, 0.06), mat("#28406a", rough=0.15), bevel=0)
    moon = arc(0.27, 45, 315, 16) + arc(0.2, 287, 73, 12, (0.13, 0))
    slab([(x + 0.18, y * 0.9 + 0.1) for x, y in moon], 0.012, (0, 0, 0.068), mat("#ffe9b0", glow=0.55), bevel=0)
    for x, y, r in ((-0.55, 0.12, 0.17), (-0.36, -0.2, 0.13), (0.68, -0.18, 0.15)):
        slab([(0, 0)] + arc(r, 20, 340, 10), 0.02, (x, y, 0.07), MOSS_L, bevel=0, rot=(0, 0, x * 200))
    ball(0.055, (-0.55, 0.12, 0.12), CREAM, scale=(1, 1, 0.8), detail=1)
    for i, (x, y, s) in enumerate(((-1.02, 0.3, 0.2), (-0.85, -0.5, 0.24), (0.25, -0.76, 0.2), (0.95, 0.42, 0.26), (1.08, -0.12, 0.18), (0.1, 0.76, 0.22))):
        rock((s * 1.3, s, s * 0.7), (x, y, 0), mat("#8d8a86", rough=0.9) if i % 2 else mat("#a8a39a", rough=0.9), seed=i, detail=1)
    for x, y in ((-1.12, 0.02), (0.62, 0.72)):
        for i in range(3):
            tube([(x + i * 0.05, y, 0), (x + i * 0.05 + 0.02, y, 0.3 + i * 0.09)], 0.014, MOSS, sides=5)
            cyl(0.03, 0.12, (x + i * 0.05 + 0.02, y, 0.3 + i * 0.09), BARK, sides=6, bevel=0)
    light((0.1, 0, 0.7), "#a9c4ff", 0.5, 3)


@model
def stump():
    """A place to put things down: a record, a mug, a lantern."""
    lathe([(0, 0), (0.44, 0), (0.36, 0.08), (0.32, 0.25), (0.35, 0.44), (0, 0.44)], m=BARK, sides=13, smooth=25)
    for a in (30, 150, 265):
        with place(rot=(0, 0, a)):
            tube([(0.24, 0, 0.18), (0.4, 0, 0.06), (0.54, 0, 0.02)], 0.075, BARK, r2=0.02, sides=7, smooth_path=2)
    growth(0.31, (0, 0, 0.435), 4, 14, step=0.01, lines=1)
    record(0.2, (-0.1, -0.02, 0.475), label=BERRY, sides=18, h=0.02)
    lantern((0.16, 0.06, 0.88), 0.95)
    light((0.1, -0.4, 0.8), "#ffb557", 0.55, 2.6)


@model
def toadstools():
    """A family of toadstools on a piece of moss."""
    rock((1.0, 0.8, 0.2), (0, 0, 0), MOSS_D, seed=3, rough=0.12, detail=3)
    mushroom((-0.12, 0.1, 0.08), 0.68, 0.34, seed=1, spots=7, lean=(3, -5, 0))
    mushroom((0.28, -0.08, 0.08), 0.42, 0.22, seed=2, lean=(6, 10, 0))
    mushroom((-0.38, -0.18, 0.06), 0.3, 0.16, seed=3, spots=4, lean=(8, -10, 0))
    mushroom((0.06, -0.28, 0.06), 0.2, 0.11, seed=4, spots=3)
    for i, (x, y) in enumerate(((0.42, -0.3), (0.34, 0.24), (-0.42, 0.16), (-0.16, -0.36))):
        cyl(0.02, 0.1, (x, y, 0.06), CREAM, sides=5, bevel=0)
        lathe([(0.055, 0.1), (0.04, 0.14), (0, 0.16)], (x, y, 0.05), GLIM, sides=8, smooth=60)
    light((0.1, -0.5, 0.8), "#e2e67a", 0.55, 3)


@model
def slices():
    """A path of three slices of trunk."""
    for x, y, r, sd in ((-0.62, 0.08, 0.32, 1), (0.04, -0.1, 0.37, 2), (0.7, 0.1, 0.3, 3)):
        slab(wavy(r, 14, sd, 0.06), 0.03, (x, y, 0), BARK, bevel=0.01, seg=1)
        with place((x, y, 0)):
            growth(r * 0.86, (0, 0, 0.028), sd, 14, step=0.006, lines=2, amp=0.06, a=PATH, b=PATH_D)


@model
def fern():
    rnd = random.Random(5)
    for i in range(6):
        with place(rot=(0, 0, i * 60 + rnd.uniform(-12, 12))):
            leaf(rnd.uniform(0.15, 0.21), 0.07, (0, 0.01, 0), MOSS_D if i % 2 else MOSS, (14, 0, 0), thick=0)


@model
def glimmer():
    """Three tiny caps that shine a little."""
    for x, y, h, r in ((0, 0, 0.1, 0.055), (0.09, -0.03, 0.07, 0.04), (-0.05, -0.08, 0.055, 0.032)):
        cyl(r * 0.3, h * 0.8, (x, y, 0), CREAM, sides=5, bevel=0)
        lathe([(r, h * 0.55), (r * 0.7, h * 0.85), (0, h)], (x, y, 0), GLIM, sides=8, smooth=60)


@model
def pebble():
    rock((0.16, 0.12, 0.07), (0, 0, 0), mat("#8d8a86", rough=0.9), seed=2, detail=1)


build(os.path.join(HERE, "..", "models"))
