"""Bakery Bot: a sweet little bakery. Enamel robots with chef's hats bake, walking cupcakes help them."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: caramel wood, cream enamel, berry pink, mint, copper, and everything baked -------
WOOD = mat("#b87840", rough=0.7)
WOOD_D = mat("#7b4a2d", rough=0.75)
WOOD_L = mat("#dca868", rough=0.7)
CREAM = mat("#f6ead2", rough=0.55)
CREAM_D = mat("#e2cda6", rough=0.65)
BERRY = mat("#d8386f", rough=0.45)
BERRY_D = mat("#a02653", rough=0.6)
PINK = mat("#f08cab", rough=0.6)
PINK_L = mat("#f8bfcd", rough=0.65)
MINT = mat("#7fc9ab", rough=0.6)
MINT_D = mat("#4f9f84", rough=0.65)
COPPER = mat("#dc8a55", rough=0.32, metal=0.55)
COPPER_D = mat("#b0653a", rough=0.4, metal=0.5)
STEEL = mat("#c9cfda", rough=0.35, metal=0.4)
STEEL_D = mat("#9aa3b4", rough=0.45, metal=0.4)
CHOC = mat("#5b3328", rough=0.55)
CHOC_D = mat("#3a2126", rough=0.6)
CHOC_L = mat("#7d4a35", rough=0.55)
CRUST = mat("#cf8237", rough=0.7)
CRUST_L = mat("#ecbb72", rough=0.75)
CRUST_D = mat("#a55c28", rough=0.75)
BUTTER = mat("#f7cf68", rough=0.6)
STRAW = mat("#dd3448", rough=0.4)
LEAF = mat("#5da353", rough=0.85)
LEAF_D = mat("#3f8246", rough=0.85)
BRICK = mat("#bf6446", rough=0.9)
BRICK_L = mat("#d98662", rough=0.9)
BRICK_D = mat("#96452f", rough=0.9)
DOUGH = mat("#eccf9b", rough=0.9)
HOLE = mat("#5f9f86", rough=0.6)  # the floor that looks through the dough
FLOUR = mat("#f8f0df", rough=0.9)
INK = mat("#33212f", rough=0.4)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
FIRE = mat("#ff9a3c", glow=0.9)
FIRE_L = mat("#ffc05a", glow=0.8)
FLAME = mat("#ffd071", glow=1.6)
BULB = mat("#ffd38a", glow=1.6)
EYE = mat("#ffe3a0", glow=1.0)

SWEETS = (BERRY, MINT, BUTTER, CREAM)


# --- the pastry shop: things used more than once ----------------------------------------------------

def around(r, n, z=0.0, start=0.0):
    """n points on a circle, each with its angle in degrees."""
    for i in range(n):
        a = start + 360 / n * i
        yield (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z), a


def pleated(profile, m, n=22, deep=0.07, at=(0, 0, 0)):
    """A lathe with pleats, like the paper cup of a cupcake or the top of a chef's hat."""
    step = 2 * pi / n

    def fold(x, y, z):
        k = 1 - deep * (round(math.atan2(y, x) / step) % 2)
        return (x * k, y * k, z)
    lathe(profile, at, m, sides=n, smooth=25, bend=fold)


def swirl(R, h, r, m, at=(0, 0, 0), turns=2.6, r2=None, R2=0.03, steps=11, sides=8):
    """Cream from a piping bag: a coil that gets narrower towards the top."""
    n = int(turns * steps)
    pts = []
    for i in range(n + 1):
        k = i / n
        a = k * turns * 2 * pi
        q = R + (R2 - R) * k
        pts.append((q * math.cos(a), q * math.sin(a), h * k ** 0.9))
    tube(pts, r, m, at, r2=r2 or r * 0.55, sides=sides)


def kiss(at, r, m, sides=8):
    """One dollop of piped cream."""
    lathe([(0, 0), (0.85, 0), (1.0, 0.3), (0.72, 0.8), (0.3, 1.2), (0, 1.5)], at, m, sides=sides, scale=(r, r, r), smooth=70)


def cherry(at, r, stem=True):
    ball(r, at, STRAW, detail=3)
    if stem:
        x, y, z = at
        tube([(x, y, z + r * 0.8), (x + r * 0.35, y, z + r * 1.9), (x + r * 1.1, y + r * 0.2, z + r * 2.7)], max(r * 0.17, 0.012), LEAF_D, sides=6, smooth_path=2)


def strawberry(at, s, rot=(0, 0, 0), leaves=False):
    """A strawberry with its tip up. With leaves it lies the other way round, on its side or in a bush."""
    with place(at, rot, s):
        lathe([(0, 0), (0.5, 0), (0.68, 0.16), (0.66, 0.42), (0.42, 0.85), (0.16, 1.08), (0, 1.12)], m=STRAW, sides=12, smooth=70)
        for i, (r, z) in enumerate(((0.66, 0.3), (0.55, 0.6), (0.37, 0.86))):
            for (x, y, _), a in around(r, 5 - i, 0, i * 33):
                ball(0.06, (x, y, z), BUTTER, scale=(1, 1, 1.5), detail=1)
        if leaves:
            for _, a in around(1, 5):
                with place(rot=(0, 0, a)):
                    ball(0.3, (0.32, 0, -0.03), LEAF, scale=(1.2, 0.55, 0.3), rot=(0, 14, 0), detail=1)


def macaron(at, r, m, cream=CREAM, rot=(0, 0, 0), sides=20):
    """Two shells with cream between them, 0.86 r high."""
    with place(at, rot, r):
        lathe([(0, 0), (0.55, 0), (0.88, 0.1), (1, 0.27), (0.96, 0.36), (0, 0.36)], m=m, sides=sides, smooth=50)
        cyl(0.9, 0.18, (0, 0, 0.33), cream, sides=sides, bevel=0)
        lathe([(0, 0.48), (0.96, 0.48), (1, 0.57), (0.9, 0.74), (0.6, 0.84), (0, 0.87)], m=m, sides=sides, smooth=50)


def donut(at, r, glaze, rot=(0, 0, 0), sprinkles=8, sides=18, seed=1, base=CRUST_L):
    """A glazed ring, r from the middle to its edge and 0.62 r high."""
    rnd = random.Random(seed)
    with place(at, rot, r):
        ring(0.66, 0.33, (0, 0, 0.31), base, sides=sides, tube_sides=8, flat=0.92)
        # the glaze runs down in waves
        prof = [(0.66 + 0.355 * math.cos(math.radians(a)), 0.315 + 0.335 * math.sin(math.radians(a))) for a in (-8, 25, 60, 95, 130, 165, 192)]

        def wave(x, y, z):
            q = math.hypot(x, y)
            if q > 0.98:
                z += 0.07 * math.sin(5 * math.atan2(y, x))
            return (x, y, z)
        lathe(prof, m=glaze, sides=sides, cap=False, bend=wave, smooth=70)
        for i in range(sprinkles):
            a = 2 * pi * (i + rnd.uniform(-0.3, 0.3)) / sprinkles
            q = 0.66 + rnd.uniform(-0.17, 0.17)
            box((0.17, 0.065, 0.065), (q * math.cos(a), q * math.sin(a), 0.655), SWEETS[(i + seed) % 4 if SWEETS[(i + seed) % 4] is not glaze else (i + seed + 1) % 4], rot=(0, 0, rnd.uniform(0, 180)), bevel=0)


def croissant(at, s, rot=0, m=CRUST):
    """A croissant, about s wide, lying with its horns towards the front."""
    def fn(u, v):
        a = math.radians(205 + (335 - 205) * u + 180)
        seg = (u * 7) % 1
        fat = 1.3 * max(0.03, math.sin(pi * min(max(u, 0.02), 0.98)) ** 0.75) * (0.80 + 0.2 * seg)
        b = 2 * pi * v
        q = 0.42 + 0.19 * fat * math.cos(b)
        return (q * math.cos(a), q * math.sin(a) * 0.95 - 0.25, max(0.0, 0.15 * fat + 0.17 * fat * math.sin(b)))
    with place(at, (0, 0, rot), s):
        loft(fn, 21, 8, m, smooth=30)


def bun(at, r, m=CRUST, top=True, detail=2):
    x, y, z = at
    ball(r, (x, y, z + r * 0.32), m, scale=(1, 1, 0.8), detail=detail, squash=(0.42, 1))
    if top:
        for a in (45, -45):
            box((r * 1.1, r * 0.17, r * 0.12), (x, y, z + r * 1.08), FLOUR, rot=(0, 0, a), bevel=0)


def bread(at, size, rot=(0, 0, 0), m=CRUST, cuts=3, detail=14):
    """A loaf with slashes. size = length, width, height."""
    w, d, h = size
    with place(at, rot):
        blob((w, d, h), (0, 0, 0), m, power=2.6, base=True, detail=detail)
        for i in range(cuts):
            x = (i - (cuts - 1) / 2) * w * 0.62 / max(1, cuts - 1 or 1)
            k = 1 - (abs(x) / (w * 0.5)) ** 2.6 * 0.55
            blob((w * 0.09, d * 0.78 * k, h * 0.2), (x, 0, h * (0.90 * k ** 0.5 + 0.02)), CRUST_L, rot=(0, 0, 28), power=2.2, detail=8)


def baguette(ln, r, m=CRUST):
    """A long loaf along x, lying on z = 0."""
    def fn(u, v):
        k = max(0.12, (1 - abs(2 * u - 1) ** 4.0) ** 0.6)
        b = 2 * pi * v
        return ((u - 0.5) * ln, r * k * math.cos(b), r + r * k * math.sin(b))
    loft(fn, 8, 8, m, smooth=60)
    for i in range(4):
        box((r * 0.55, r * 1.35, r * 0.3), ((i - 1.5) * ln * 0.2, 0, r * 1.93), CRUST_L, rot=(0, 0, 32), bevel=0)


def cupcake(at, s, frost=PINK, cup=CHOC_L, top="cherry", n=12):
    """A cupcake, s wide and about 1.15 s high."""
    with place(at, scale=s):
        pleated([(0, 0), (0.32, 0), (0.45, 0.4), (0, 0.4)], cup, n=n, deep=0.1)
        lathe([(0, 0.36), (0.44, 0.36), (0.51, 0.46), (0.44, 0.58), (0.36, 0.6), (0.37, 0.7), (0.29, 0.8), (0.21, 0.82), (0.21, 0.9), (0.1, 1.02), (0, 1.05)], m=frost, sides=14, smooth=60)
        if top == "cherry":
            ball(0.13, (0, 0, 1.1), STRAW, detail=2)
        elif top == "candle":
            cyl(0.045, 0.34, (0, 0, 0.98), MINT, sides=8, bevel=0)
            ball(0.06, (0, 0, 1.42), FLAME, scale=(0.8, 0.8, 1.6), detail=1)
        else:
            for (x, y, z), a in around(0.27, 5, 0.8):
                box((0.13, 0.05, 0.05), (x, y, z), BUTTER if int(a) % 2 else MINT, rot=(0, 30, a + 40), bevel=0)


def heart(s, n=20):
    """The outline of a heart about 2 s wide, for prism."""
    return [(s * math.sin(t) ** 3, s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in (2 * pi * i / n for i in range(n))]


def soft_oval(rx, ry, n=36, p=2.6):
    """An outline between an oval and a rounded box, for slab."""
    pts = []
    for i in range(n):
        c, s_ = math.cos(2 * pi * i / n), math.sin(2 * pi * i / n)
        k = (abs(c) ** p + abs(s_) ** p) ** (-1 / p)
        pts.append((rx * k * c, ry * k * s_))
    return pts


def rolling_pin(at, ln, r, rot=(0, 0, 0), body=WOOD_L, ends=BERRY, sides=14):
    """A rolling pin that stands upright on `at`, ln long with its handles."""
    k = ln * 0.17
    with place(at, rot):
        lathe([(0, 0), (r * 0.45, 0), (r * 0.6, k * 0.25), (r * 0.52, k * 0.7), (r * 0.36, k), (0, k)], m=ends, sides=sides)
        cyl(r, ln - 2 * k, (0, 0, k), body, sides=sides, bevel=r * 0.22)
        lathe([(0, 0), (r * 0.36, 0), (r * 0.52, k * 0.3), (r * 0.6, k * 0.75), (r * 0.45, k), (0, k)], (0, 0, ln - k), ends, sides=sides)


def whisk_wires(R, h, r, m, loops=4, n=8, sides=6):
    """The balloon of a whisk. It starts at (0, 0, 0) and hangs down, h long and 2 R wide."""
    half = [(0.16, 0.0), (0.42, -0.25), (0.82, -0.52), (1.0, -0.74), (0.72, -0.94), (0.0, -1.0)]
    for i in range(loops):
        a = pi * i / loops
        pts = [(q * R * math.cos(a), q * R * math.sin(a), z * h) for q, z in half] + [(-q * R * math.cos(a), -q * R * math.sin(a), z * h) for q, z in half[-2::-1]]
        tube(pts, r, m, sides=sides, smooth_path=2)


def dripping(r, z, m, n=14, seed=1, long=(0.07, 0.24), w=0.052, lip=0.03):
    """Icing on a round cake: a lid with a soft edge that runs down in drops."""
    lathe([(r - 0.01, z - 0.08), (r + lip, z - 0.05), (r + lip, z + 0.01), (r - 0.03, z + 0.045), (0, z + 0.05)], m=m, sides=30, cap=False, smooth=70)
    rnd = random.Random(seed)
    for (x, y, _), a in around(r + 0.004, n, 0, seed * 7):
        ln = rnd.uniform(*long)
        lathe([(0, -ln - w), (w * 0.62, -ln - w * 0.78), (w * 1.04, -ln - w * 0.1), (w * 0.95, -ln + w), (w * 0.9, -0.02), (0, 0)], (x, y, z), m, sides=8, smooth=80)


def toast(w, at, rot=(0, 0, 0), depth=0.08):
    """A slice of toast, w wide, standing on `at`."""
    out = [(-0.42, 0), (0.42, 0), (0.42, 0.55), (0.5, 0.66), (0.48, 0.84), (0.34, 0.94), (-0.34, 0.94), (-0.48, 0.84), (-0.5, 0.66), (-0.42, 0.55)]
    with place(at, rot):
        prism([(x * w, z * w) for x, z in out], depth, (0, 0, 0), CRUST_D, bevel=0.012, seg=1)
        prism([(x * w * 0.84, z * w * 0.86 + w * 0.05) for x, z in out], depth + 0.014, (0, 0, 0), CRUST_L, bevel=0)


# --- furniture --------------------------------------------------------------------------------------

@model
def desk():
    """A baker's table on four rolling pins. The monitor is a toaster, the keyboard a bar of chocolate."""
    for i in range(5):
        box((1.9, 0.196, 0.085), (0, -0.39 + i * 0.195, 0.6975), WOOD_L if i % 2 else WOOD, bevel=0.018, seg=1)
    for sx in (-1, 1):
        box((0.07, 0.98, 0.11), (sx * 0.955, 0, 0.695), WOOD_D, bevel=0.022)
        for sy in (-1, 1):
            rolling_pin((sx * 0.8, sy * 0.35, 0), 0.67, 0.085, body=CREAM, sides=12)
    box((1.6, 0.06, 0.13), (0, 0.35, 0.59), WOOD_D, bevel=0.015, seg=1)
    box((1.6, 0.06, 0.13), (0, -0.35, 0.59), WOOD_D, bevel=0.015, seg=1)
    # a checked cloth hangs over the end that the viewer sees
    with place((0.995, -0.05, 0.44)):
        box((0.022, 0.42, 0.6), (0, 0, 0), CREAM, bevel=0.008, seg=1)
        for y in (-0.13, 0, 0.13):
            box((0.03, 0.055, 0.604), (0, y, 0), PINK, bevel=0)
        for z in (-0.21, -0.07, 0.07, 0.21):
            box((0.034, 0.424, 0.05), (0, 0, z), BERRY, bevel=0)
    # the toaster
    with to_viewer(0, 0.2):
        for s in (-1, 1):
            cyl(0.07, 0.13, (s * 0.34, 0.24, 0.74), CHOC, sides=12, bevel=0.01)
        box((1.12, 0.3, 0.7), (0, 0.27, 1.2), PINK, bevel=0.1, seg=3)
        box((1.14, 0.31, 0.06), (0, 0.27, 0.885), CHOC, bevel=0.02, seg=1)
        box((1.0, 0.05, 0.585), (0, 0.11, 1.225), INK, bevel=0.018, seg=1)
        with node("screen", (0, 0.08, 1.225)):
            quad(0.92, 0.52, (0, 0.081, 1.225), SCREEN)
        box((0.98, 0.1, 0.02), (0, 0.29, 1.55), CHOC_D, bevel=0)
        toast(0.4, (-0.23, 0.29, 1.4), (0, -5, 0))
        toast(0.4, (0.23, 0.29, 1.36), (0, 6, 0))
        box((0.05, 0.05, 0.22), (0.565, 0.27, 1.28), CHOC_D, bevel=0)
        box((0.11, 0.1, 0.06), (0.595, 0.27, 1.34), COPPER, bevel=0.015, seg=1)
    # the chocolate bar is still half in its wrapper
    box((0.6, 0.22, 0.03), (0.02, -0.24, 0.755), CHOC, bevel=0.01, seg=1)
    for r in range(3):
        for c in range(8):
            box((0.058, 0.058, 0.02), (-0.2 + c * 0.067, -0.307 + r * 0.067, 0.768), CHOC_L, base=True, bevel=0, taper=0.8)
    box((0.13, 0.236, 0.05), (-0.31, -0.24, 0.765), BERRY, bevel=0.012, seg=1)
    box((0.05, 0.242, 0.054), (-0.29, -0.24, 0.765), BUTTER, bevel=0.012, seg=1)
    macaron((0.44, -0.24, 0.742), 0.058, MINT, sides=12)
    # breakfast: coffee, a donut on a plate, a jar of tools
    cyl(0.062, 0.12, (-0.62, -0.18, 0.74), CREAM, sides=14, bevel=0.012, seg=1)
    cyl(0.05, 0.01, (-0.62, -0.18, 0.855), CHOC, sides=10, bevel=0)
    ring(0.04, 0.015, (-0.69, -0.18, 0.8), CREAM, rot=(90, 0, 0), sides=12, tube_sides=5)
    lathe([(0, 0), (0.1, 0), (0.17, 0.022), (0.17, 0.032), (0, 0.02)], (0.72, -0.13, 0.74), CREAM, sides=16)
    donut((0.72, -0.13, 0.76), 0.125, BERRY, sprinkles=6, sides=14, seed=2)
    with place((0.74, 0.27, 0.74)):
        lathe([(0, 0), (0.075, 0), (0.1, 0.05), (0.1, 0.15), (0.08, 0.19), (0.09, 0.21), (0, 0.18)], m=MINT, sides=14)
        for x, y, a, b, m in ((0.02, 0.02, 10, 12, WOOD_L), (-0.03, 0.0, -14, -6, WOOD)):
            with place((x, y, 0.1), (a, b, 0)):
                cyl(0.016, 0.24, (0, 0, 0), m, sides=6, bevel=0)
                ball(0.045, (0, 0, 0.28), m, scale=(1, 0.5, 1.4), detail=2)


@model
def chair():
    """A macaron on a wooden foot. The back is a cookie that somebody has bitten."""
    lathe([(0, 0), (0.29, 0), (0.32, 0.03), (0.3, 0.07), (0.12, 0.11), (0.08, 0.19), (0.12, 0.25), (0.2, 0.28), (0, 0.28)], m=WOOD_D, sides=20)
    lathe([(0, 0.25), (0.22, 0.25), (0.32, 0.285), (0.345, 0.325), (0.33, 0.345), (0, 0.345)], m=BERRY, sides=24, smooth=50)
    cyl(0.315, 0.055, (0, 0, 0.338), CREAM, sides=24, bevel=0)
    lathe([(0, 0.385), (0.33, 0.385), (0.345, 0.405), (0.32, 0.44), (0.24, 0.46), (0, 0.465)], m=BERRY, sides=24, smooth=50)
    for s in (-1, 1):
        tube([(s * 0.13, 0.22, 0.31), (s * 0.13, 0.35, 0.36), (s * 0.13, 0.365, 0.6)], 0.032, COPPER, sides=7, smooth_path=2)
    with place((0, 0.365, 0.69), (-7, 0, 0)):
        pts = arc(0.27, 78, 372, 17) + [(0.18, 0.09), (0.15, 0.13), (0.09, 0.15), (0.095, 0.2)]
        prism(pts, 0.1, (0, 0, 0), CRUST, bevel=0.03, smooth=50)
        for i, (x, z) in enumerate(((-0.13, 0.1), (-0.03, -0.02), (0.14, -0.05), (-0.15, -0.1), (0.03, -0.17), (-0.02, 0.18))):
            for s in (-1, 1):
                ball(0.036, (x, s * 0.05, z), CHOC, scale=(1, 0.6, 1), detail=1)


@model
def helper_desk():
    """A cake stand to work on and a glazed donut to sit on."""
    with place((0, 0.2, 0)):
        lathe([(0, 0), (0.2, 0), (0.22, 0.03), (0.16, 0.07), (0.055, 0.12), (0.05, 0.24), (0.1, 0.32), (0.3, 0.37), (0, 0.38)], m=COPPER, sides=18)
        n = 26
        slab([((0.44 + 0.022 * (i % 2)) * math.cos(2 * pi * i / n), (0.285 + 0.018 * (i % 2)) * math.sin(2 * pi * i / n)) for i in range(n)], 0.05, (0, 0, 0.375), PINK, bevel=0.012, seg=1)
        slab([(0.41 * math.cos(2 * pi * i / 24), 0.255 * math.sin(2 * pi * i / 24)) for i in range(24)], 0.03, (0, 0, 0.41), CREAM, bevel=0.008, seg=1)
    # the keyboard is a small bar of chocolate, the screen stands in a biscuit
    box((0.4, 0.17, 0.018), (0, 0.08, 0.448), CHOC, bevel=0.005, seg=1)
    for r in range(2):
        for c in range(6):
            box((0.052, 0.058, 0.014), (-0.15 + c * 0.06, 0.045 + r * 0.07, 0.456), CHOC_L, base=True, bevel=0, taper=0.8)
    with to_viewer(0, 0.3):
        with place((0, 0.3, 0.43), (-13, 0, 0)):
            w, h, k = 0.27, 0.2, 0.018
            edge = [(-w + i * w / 5, -h + (k if i % 2 else 0)) for i in range(10)] + [(w - (k if i % 2 else 0), -h + i * h / 4) for i in range(8)] + [(w - i * w / 5, h - (k if i % 2 else 0)) for i in range(10)] + [(-w + (k if i % 2 else 0), h - i * h / 4) for i in range(8)]
            prism(edge, 0.06, (0, 0.02, h), CRUST_L, bevel=0.012, seg=1)
            box((0.45, 0.02, 0.3), (0, -0.015, h), INK, bevel=0.006, seg=1)
            with node("screen", (0, -0.027, h)):
                quad(0.4, 0.25, (0, -0.027, h), SCREEN)
    lathe([(0, 0), (0.15, 0), (0.17, 0.03), (0.09, 0.07), (0.09, 0.12), (0, 0.12)], (0, -0.35, 0), COPPER, sides=16)
    donut((0, -0.35, 0.115), 0.215, BERRY, sprinkles=9, sides=18, seed=3)
    cyl(0.12, 0.09, (0, -0.35, 0.12), CREAM, sides=12, bevel=0.01, seg=1)


def canister(at, r, h, m, lid=BERRY):
    x, y, z = at
    cyl(r, h, at, m, sides=16, bevel=0.018, seg=1)
    cyl(r * 1.08, 0.05, (x, y, z + h), lid, sides=16, bevel=0.014, seg=1)
    ball(r * 0.26, (x, y, z + h + 0.07), lid, detail=2)


@model
def cabinet():
    """The larder: eggs in the drawer, jars and fresh loaves on the shelves, baguettes on top."""
    box((1.42, 0.62, 0.1), (0, 0.06, 0), WOOD_D, base=True, bevel=0.02)
    box((1.36, 0.56, 1.0), (0, 0.08, 0.1), WOOD, base=True, bevel=0.035)
    box((1.48, 0.7, 0.07), (0, 0.05, 1.09), CREAM, base=True, bevel=0.025)

    def front(x, z, w, h=0.27):
        box((w, 0.05, h), (x, -0.215, z), CREAM, bevel=0.02)
        for s in ((-1, 1) if w > 0.8 else (0,)):
            ball(0.045, (x + s * w * 0.28, -0.265, z), BERRY, detail=2)

    for s in (-1, 1):
        for i in range(2):
            front(s * 0.325, 0.27 + i * 0.3, 0.6)
    with node("drawer", (0, -0.215, 0.89)):
        front(0, 0.89, 1.25)
        box((1.16, 0.44, 0.03), (0, 0.02, 0.79), WOOD_D, bevel=0)
        for s in (-1, 1):
            box((0.03, 0.44, 0.17), (s * 0.57, 0.02, 0.86), WOOD_L, bevel=0.004, seg=1)
        for i in range(7):
            for j in range(3):
                ball(0.062, (-0.45 + i * 0.15, -0.12 + j * 0.125, 0.865), CREAM if (i * 2 + j) % 3 else CRUST_L, scale=(1, 1, 1.3), detail=2)
    # the shelves
    box((1.36, 0.07, 1.0), (0, 0.33, 1.15), PINK, base=True, bevel=0.012)
    for s in (-1, 1):
        prism([(-0.27, 0), (0.24, 0), (0.24, 1.0), (-0.12, 1.0), (-0.2, 0.55)], 0.07, (s * 0.665, 0.11, 1.15), WOOD, rot=(0, 0, 90), bevel=0.02)
    box((1.28, 0.36, 0.045), (0, 0.15, 1.65), WOOD_L, bevel=0.012, seg=1)
    box((1.5, 0.36, 0.07), (0, 0.2, 2.13), WOOD, base=True, bevel=0.025)
    for i, (m, l) in enumerate(((CREAM, BERRY), (MINT, CREAM), (CREAM, BERRY))):
        canister((-0.5 + i * 0.27, 0.05, 1.155), 0.115, 0.25 - 0.045 * i, m, l)
    cupcake((0.28, 0.0, 1.155), 0.2, PINK, CHOC_L)
    cupcake((0.5, 0.04, 1.155), 0.2, CREAM, BERRY)
    bread((-0.34, 0.08, 1.675), (0.5, 0.28, 0.24), (0, 0, 6))
    bun((0.08, 0.06, 1.675), 0.13)
    bun((0.36, 0.04, 1.675), 0.15, CRUST_D)
    # a basket of baguettes: they lean to the viewer, because everybody looks from above
    box((1.0, 0.32, 0.2), (0, 0.2, 2.19), CREAM_D, base=True, bevel=0.03, taper=1.08)
    box((1.1, 0.38, 0.05), (0, 0.2, 2.38), WOOD_L, base=True, bevel=0.02, seg=1)
    for i, (y, z, a, m) in enumerate(((0.08, 2.37, 4, CRUST), (0.2, 2.38, -3, CRUST_D), (0.32, 2.37, 5, CRUST))):
        with place((0, y, z), (0, 0, a)):
            baguette(1.16, 0.075, m)


@model
def machine():
    """A brick oven. The viewer sees its right side, so that is where the fire burns."""
    box((1.66, 1.16, 0.56), (0, 0.02, 0), BRICK, base=True, bevel=0.03)
    rnd = random.Random(6)
    for row in range(3):
        for c in range(5):
            x = -0.66 + c * 0.32 + (row % 2) * 0.12
            if abs(x) < 0.74 and rnd.random() < 0.62:
                box((0.27, 0.03, 0.13), (x, -0.565, 0.1 + row * 0.17), BRICK_L if rnd.random() < 0.5 else BRICK_D, bevel=0.012, seg=1)
        for y in (-0.42, 0.46):
            if (row + (y > 0)) % 2 == 0:
                box((0.03, 0.2, 0.13), (0.83, y, 0.1 + row * 0.17), BRICK_L if row else BRICK_D, bevel=0.012, seg=1)
    box((1.78, 1.24, 0.1), (0, 0.02, 0.56), CREAM, base=True, bevel=0.03)
    # the dome and its chimney
    dome = [(0.0, 0.84)] + [(0.64 * math.sin(math.radians(a)), 0.84 * math.cos(math.radians(a))) for a in (18, 36, 54, 70, 82, 90)] + [(0.0, 0)]
    lathe(dome, (-0.14, 0.12, 0.66), CREAM_D, sides=26, scale=(1, 0.83, 1), smooth=70)
    ring(0.64, 0.05, (-0.14, 0.12, 0.7), BRICK, sides=26, tube_sides=6, scale=(1, 0.83, 1), flat=1.2)
    box((0.34, 0.34, 0.95), (-0.4, 0.28, 1.2), BRICK, base=True, bevel=0.025)
    for z, a in ((1.55, 0), (1.75, 1), (1.95, 0)):
        box((0.2, 0.02, 0.1), (-0.4 + (0.05 if a else -0.05), 0.105, z), BRICK_L, bevel=0.008, seg=1)
        box((0.02, 0.2, 0.1), (-0.225, 0.28 + (0.05 if a else -0.05), z + 0.02), BRICK_D if a else BRICK_L, bevel=0.008, seg=1)
    box((0.46, 0.46, 0.09), (-0.4, 0.28, 2.13), CREAM, base=True, bevel=0.025)
    lathe([(0, 0), (0.13, 0), (0.15, 0.04), (0.12, 0.16), (0.16, 0.24), (0.12, 0.24), (0.09, 0.14), (0, 0.14)], (-0.4, 0.28, 2.21), COPPER, sides=16)
    effect("smoke", (-0.4, 0.28, 2.5), "#c9b3a6", 0.5)
    # the mouth: an arch of bricks, and the fire with a loaf in it
    with place((-0.14, 0.16, 0.66), (0, 0, 90)):
        prism([(-0.3, 0)] + [(0.3 * math.cos(math.radians(a)), 0.16 + 0.3 * math.sin(math.radians(a))) for a in range(180, -1, -20)] + [(0.3, 0)], 0.3, (0, -0.6, 0), CHOC_D, bevel=0)
        for i in range(9):
            a = 180 / 8 * i
            with place((0.355 * math.cos(math.radians(a)), -0.72, 0.16 + 0.355 * math.sin(math.radians(a))), (0, 90 - a, 0)):
                box((0.125, 0.26, 0.15), (0, 0, 0), BRICK_L if i % 2 else BRICK, bevel=0.02, seg=1)
        for s in (-1, 1):
            box((0.15, 0.26, 0.17), (s * 0.355, -0.72, 0.0), BRICK, base=True, bevel=0.02, seg=1)
        prism([(-0.27, 0.01)] + [(0.27 * math.cos(math.radians(a)), 0.15 + 0.27 * math.sin(math.radians(a))) for a in range(180, -1, -30)] + [(0.27, 0.01)], 0.02, (0, -0.752, 0), FIRE, bevel=0)
        for x, h in ((-0.16, 0.24), (-0.03, 0.34), (0.12, 0.27), (0.2, 0.17)):
            lathe([(0, 0), (0.055, 0.02), (0.07, 0.09), (0.035, 0.7 * h), (0, h)], (x, -0.775, 0.02), FIRE_L, sides=8)
        bread((0.0, -0.83, 0.02), (0.36, 0.17, 0.15), (0, 0, 0), cuts=2, detail=10)
    light((1.15, -0.1, 0.9), "#ff9f4a", 0.8, 3.0)
    # logs under it
    with place((0.8, 0.02, 0.06), (0, 0, 90)):
        box((0.62, 0.06, 0.42), (0, -0.02, 0), CHOC_D, base=True, bevel=0.02, seg=1)
        for x, z in ((-0.19, 0.08), (0.0, 0.08), (0.19, 0.08), (-0.1, 0.235), (0.1, 0.235)):
            cyl(0.088, 0.06, (x, -0.03, z + 0.01), WOOD_D, rot=(90, 0, 0), sides=10, bevel=0.01, seg=1)
            cyl(0.066, 0.02, (x, -0.085, z + 0.01), WOOD_L, rot=(90, 0, 0), sides=10, bevel=0)
    # a thermometer for the baker, and the lever that opens the damper
    with place((-0.36, -0.42, 0.66), (-16, 0, 0)):
        cyl(0.035, 0.22, (0, 0, 0), COPPER_D, sides=8, bevel=0)
        cyl(0.17, 0.08, (0, 0.03, 0.34), COPPER, rot=(90, 0, 0), sides=20, bevel=0.02, seg=1)
        cyl(0.135, 0.02, (0, -0.05, 0.34), CREAM, rot=(90, 0, 0), sides=18, bevel=0)
        box((0.025, 0.012, 0.11), (0, -0.075, 0.34), BERRY, base=True, rot=(0, 40, 0), bevel=0)
    box((0.24, 0.24, 0.15), (0.55, -0.45, 0.66), COPPER_D, base=True, bevel=0.03)
    with node("lever", (0.55, -0.45, 0.85)):
        cyl(0.07, 0.2, (0.55, -0.45, 0.85), COPPER, rot=(0, 90, 0), base=False, sides=14, bevel=0.015, seg=1)
        cyl(0.034, 0.36, (0.55, -0.45, 0.85), COPPER, sides=10, bevel=0)
        lathe([(0, 0), (0.05, 0), (0.075, 0.06), (0.07, 0.17), (0.04, 0.22), (0, 0.23)], (0.55, -0.45, 1.18), BERRY, sides=14, smooth=60)


@model
def whiteboard():
    """The menu board, held up by a giant wooden spoon and a giant whisk, under a rolling pin."""
    for s in (-1, 1):
        lathe([(0, 0), (0.25, 0), (0.27, 0.04), (0.22, 0.1), (0.1, 0.14), (0.08, 0.2), (0, 0.2)], (s * 1.12, 0.05, 0), WOOD_D if s < 0 else COPPER_D, sides=18)
    # the spoon
    tube([(-1.12, 0.05, 0.1), (-1.12, 0.05, 2.0)], 0.06, WOOD_L, sides=10)
    ball(0.2, (-1.12, 0.05, 2.24), WOOD_L, scale=(0.95, 0.4, 1.4), detail=3)
    ball(0.15, (-1.12, -0.005, 2.24), WOOD, scale=(0.95, 0.3, 1.4), detail=3)
    # the whisk stands on its handle
    lathe([(0, 0), (0.06, 0), (0.075, 0.3), (0.06, 0.9), (0.085, 1.35), (0.06, 1.42), (0, 1.42)], (1.12, 0.05, 0.12), BERRY, sides=12)
    cyl(0.07, 0.1, (1.12, 0.05, 1.52), COPPER, sides=12, bevel=0.012, seg=1)
    with place((1.12, 0.05, 1.58), (180, 0, 0)):
        whisk_wires(0.22, 0.9, 0.02, COPPER, loops=3, sides=6)
    box((2.12, 0.1, 1.3), (0, 0, 1.38), WOOD, bevel=0.035)
    box((2.02, 0.1, 1.2), (0, -0.012, 1.38), CREAM_D, bevel=0.02, seg=1)
    with node("board", (0, -0.066, 1.38)):
        quad(1.92, 1.1, (0, -0.066, 1.38), mat("#fbf3e4", rough=0.5, name="board"))
    rolling_pin((-0.95, -0.01, 2.12), 1.9, 0.105, (0, 90, 0))
    box((1.7, 0.2, 0.05), (0, -0.11, 0.7), WOOD_L, bevel=0.015, seg=1)
    for i, m in enumerate((BERRY, MINT, BUTTER)):
        macaron((-0.55 + i * 0.2, -0.12, 0.725), 0.085, m, sides=14)
    cupcake((0.3, -0.12, 0.725), 0.17, PINK, CHOC_L)
    for i, m in enumerate((BERRY, CHOC)):
        cyl(0.026, 0.18, (0.48 + i * 0.03, -0.13 + i * 0.06, 0.75), m, rot=(0, 90, 0), sides=8, bevel=0.005, seg=1)


@model
def sofa():
    """A slice of layer cake to sit on, slices of Swiss roll for arms and a back of sponge fingers."""
    for z, h, m, w in ((0.03, 0.13, CRUST_L, 0), (0.15, 0.06, CREAM, 0.03), (0.2, 0.12, CRUST_L, 0)):
        box((2.1 + w, 0.86 + w, h), (0, -0.06, z), m, base=True, bevel=0.03, seg=1)
    box((2.14, 0.92, 0.125), (0, -0.05, 0.3), BERRY, base=True, bevel=0.055, seg=3)
    for i in range(7):
        ln = (0.1, 0.17, 0.07, 0.14, 0.2, 0.09, 0.15)[i]
        blob((0.13, 0.07, ln * 2), (-0.87 + i * 0.29, -0.495, 0.335), BERRY, power=2.6, detail=10)
    for i in range(8):
        blob((0.29, 0.2, 0.8 + 0.035 * (i % 2)), (-0.945 + i * 0.27, 0.42, 0.28), CRUST_L if i % 2 else CRUST, base=True, power=3, detail=12, rot=(-6, 0, 0))
    box((2.18, 0.25, 0.12), (0, 0.42, 0.63), PINK, bevel=0.03, rot=(-6, 0, 0))
    # the arms
    turns = 2.35
    n = 30
    spiral = []
    for i in range(n + 1):
        k = i / n
        a = k * turns * 2 * pi
        spiral.append(((0.045 + 0.29 * k) * math.cos(a), (0.045 + 0.29 * k) * math.sin(a)))
    for s in (-1, 1):
        with place((s * 1.21, -0.03, 0.4)):
            cyl(0.4, 0.32, (0, 0, 0), BERRY_D, rot=(0, 90, 0), base=False, sides=28, bevel=0.05)
            cyl(0.355, 0.335, (0, 0, 0), CRUST_L, rot=(0, 90, 0), base=False, sides=28, bevel=0.01, seg=1)
            for t in (-1, 1):
                tube([(t * 0.168, y, z) for y, z in spiral], 0.037, CREAM, sides=6, r2=0.022)
    prism(heart(0.25, 24), 0.17, (0.72, 0.13, 0.67), MINT, rot=(-22, 0, -14), bevel=0.065, seg=3, smooth=70)


# --- the big things ---------------------------------------------------------------------------------

@model
def prop():
    """A giant stand mixer, seen from its side, with its whisk in a bowl full of cream."""
    with place((0.0, 0.05, 0), (0, 0, 14)):
        # the wooden board under it
        slab(soft_oval(1.84, 1.2, 40, 6), 0.13, (0, 0, 0), WOOD, bevel=0.04)
        slab(soft_oval(1.74, 1.1, 40, 6), 0.03, (0, 0, 0.12), WOOD_L, bevel=0.01, seg=1)
        # the foot
        slab(soft_oval(1.66, 0.82), 0.08, (0.02, 0, 0.14), CREAM, bevel=0.02, seg=1)
        slab(soft_oval(1.62, 0.78), 0.27, (0.02, 0, 0.15), BERRY, bevel=0.11, seg=3)

        def column(u, v):
            z = 0.32 + 2.35 * u
            pinch = 1.06 - 0.24 * math.sin(pi * min(1, u * 1.02)) ** 1.4
            a = 2 * pi * v
            c, s_ = math.cos(a), math.sin(a)
            k = (abs(c) ** 3 + abs(s_) ** 3) ** (-1 / 3)
            return (1.05 - 0.1 * u + 0.52 * pinch * k * c, 0.54 * pinch * k * s_, z)
        loft(column, 10, 20, BERRY, smooth=70)

        # the head: round at both ends, fat in the middle, a little higher at the nose
        def head(u, v):
            q = math.cos(pi * u)
            k = max(0.03, (1 - abs(q) ** 2.7) ** (1 / 2.3))
            a = 2 * pi * v
            c, s_ = math.cos(a), math.sin(a)
            m = (abs(c) ** 2.4 + abs(s_) ** 2.4) ** (-1 / 2.4)
            fat = 1.0 - 0.1 * q
            return (0.06 - 1.72 * q, 0.6 * k * fat * m * c, 2.98 + 0.07 * q + 0.58 * k * fat * m * s_)
        loft(head, 22, 24, BERRY, smooth=80)
        # a cream stripe around it, a copper nose, a dial with a heart and a mint knob
        for x, w in ((-0.98, 0.16),):
            def band(u, v):
                xx = x + (u - 0.5) * w
                q = (0.06 - xx) / 1.72
                k = (1 - abs(q) ** 2.7) ** (1 / 2.3)
                a = 2 * pi * v
                c, s_ = math.cos(a), math.sin(a)
                m = (abs(c) ** 2.4 + abs(s_) ** 2.4) ** (-1 / 2.4)
                fat = 1.0 - 0.1 * q
                return (xx, (0.6 * k * fat + 0.022) * m * c, 2.98 + 0.07 * q + (0.58 * k * fat + 0.022) * m * s_)
            loft(band, 2, 24, CREAM, smooth=60)
        cyl(0.25, 0.16, (-1.56, 0, 3.04), COPPER, rot=(0, -90, 0), sides=24, bevel=0.045)
        ball(0.12, (-1.73, 0, 3.04), CREAM, scale=(0.6, 1, 1), detail=3)
        for s in (-1, 1):
            cyl(0.33, 0.12, (0.86, s * 0.5, 2.94), COPPER, rot=(90 * -s, 0, 0), sides=28, bevel=0.03)
            cyl(0.265, 0.05, (0.86, s * 0.61, 2.94), CREAM, rot=(90 * -s, 0, 0), sides=26, bevel=0.012, seg=1)
            prism(heart(0.155, 24), 0.07, (0.86, s * 0.67, 2.955), BERRY, bevel=0.018, seg=1)
        with place((0.12, -0.55, 3.0), (72, 0, 0)):
            cyl(0.1, 0.06, (0, 0, 0), COPPER, sides=16, bevel=0.015, seg=1)
            cyl(0.045, 0.18, (0, 0, 0.04), COPPER, sides=10, bevel=0)
            ball(0.105, (0, 0, 0.27), MINT, detail=3)

        # the bowl
        bx = -0.6
        with place((bx, 0, 0.4)):
            lathe([(0, 0), (0.4, 0), (0.43, 0.05), (0.38, 0.11), (0.58, 0.2), (0.74, 0.42), (0.82, 0.76), (0.85, 1.1), (0.92, 1.13), (0.92, 1.19), (0.82, 1.19), (0.79, 1.0)], m=STEEL, sides=36, cap=False, smooth=60)
            ring(0.80, 0.03, (0, 0, 0.6), STEEL_D, sides=36, tube_sides=6)
            # cream with a ripple of berry sauce in it
            lathe([(0.82, 1.0), (0.78, 1.1), (0.66, 1.17), (0.5, 1.15), (0.4, 1.19), (0.26, 1.29), (0.12, 1.34), (0, 1.34)], m=CREAM, sides=30, cap=False, smooth=80)
            ripple = []
            for i in range(31):
                k = i / 30
                a = -0.4 - k * 1.8 * 2 * pi
                q = 0.7 - 0.46 * k
                ripple.append((q * math.cos(a), q * math.sin(a), 1.135 + 0.13 * k ** 2 + 0.02))
            tube(ripple, 0.07, PINK, sides=8, r2=0.03, flat=0.6)
            # it runs over the rim in one piece, with tongues of different length
            wall = [(1.19, 0.93), (1.1, 0.88), (0.76, 0.855), (0.42, 0.775), (0.2, 0.62)]

            def outside(z):
                for (za, ra), (zb, rb) in zip(wall, wall[1:]):
                    if za >= z >= zb:
                        return ra + (rb - ra) * (za - z) / (za - zb)
                return wall[0][1]

            def spill(u, v):
                a = math.radians(-176 + 140 * u)
                edge = min(1, 1.8 * math.sin(pi * u)) ** 0.9
                wave = max(0, math.sin(u * 4.5 * 2 * pi - 0.9)) ** 0.8 * (0.72 + 0.28 * math.sin(u * 9 + 0.6))
                way = v * edge * (0.62 + 0.4 * wave)  # how far this point has run: 0.3 to the rim, then down
                if way < 0.3:
                    r, z = 0.68 + 0.85 * way, 1.13 + 0.1 * math.sin(way / 0.3 * pi / 2)
                else:
                    z = 1.23 - (way - 0.3) * 0.95
                    r = outside(min(z, 1.19)) + 0.04 * min(1, (way - 0.3) / 0.08)
                return (r * math.cos(a), r * math.sin(a), z)
            sheet(spill, 64, 13, CREAM, thick=0.045, smooth=80)
        # the whisk turns
        cyl(0.22, 0.2, (bx, 0, 2.34), COPPER, sides=22, bevel=0.03)
        with node("spin_whisk", (bx, 0, 2.3)):
            cyl(0.085, 0.24, (bx, 0, 2.16), COPPER, sides=12, bevel=0)
            with place((bx, 0, 2.24)):
                whisk_wires(0.4, 0.92, 0.036, STEEL, loops=4, sides=7)
        effect("dust", (bx, -0.3, 1.9), "#ead9bd", 0.4)
        light((bx, -1.4, 2.0), "#ffc48a", 0.8, 4.2)
        # eggs wait on the board
        for x, y, r_, m in ((0.62, -0.93, 0, CREAM), (0.98, -0.9, 60, CRUST_L)):
            ball(0.17, (x, y, 0.31), m, scale=(1.22, 1, 1), rot=(0, 0, r_), detail=3)


def tier(z, r, h, sponge=True, icing=None, drip=None, seed=1):
    """One floor of the cake. Without icing its layers can be seen."""
    if icing is None:
        k = h / 5
        for i, m in enumerate((CRUST_L, CREAM, CRUST_L, PINK, CRUST_L)):
            hh = k * (1.35 if m is CRUST_L else 0.48)
            zz = z + (i // 2) * (k * 1.83) + (k * 1.35 if i % 2 else 0)
            cyl(r + (0.015 if i % 2 else 0), hh, (0, 0, zz), m, sides=30, bevel=0.015, seg=1)
    else:
        cyl(r, h, (0, 0, z), icing, sides=32, bevel=0.03)
    if drip:
        dripping(r, z + h, drip, n=max(8, int(r * 16)), seed=seed, long=(h * 0.2, h * 0.62))


def cake(stage):
    """The celebration cake: it gets one more floor for every step of the project."""
    # the stand
    lathe([(0, 0), (0.66, 0), (0.7, 0.04), (0.55, 0.09), (0.26, 0.13), (0.26, 0.17), (0.7, 0.2), (0, 0.2)], m=COPPER, sides=28)
    n = 44
    slab([((1.24 + 0.05 * (i % 2)) * math.cos(2 * pi * i / n), (1.24 + 0.05 * (i % 2)) * math.sin(2 * pi * i / n)) for i in range(n)], 0.07, (0, 0, 0.19), PINK, bevel=0.02, seg=1)
    cyl(1.17, 0.06, (0, 0, 0.22), CREAM, sides=36, bevel=0.015, seg=1)
    z0 = 0.28
    if stage == 1:
        cupcake((0.0, -0.05, z0), 0.5, PINK, CHOC_L, top="candle", n=16)
        for x, y, r, m in ((-0.62, -0.42, 0.12, CREAM), (-0.42, -0.62, 0.12, CRUST_L)):
            ball(r, (x, y, z0 + 0.11), m, scale=(1.25, 1, 1), rot=(0, 0, x * 90), detail=3)
        box((0.4, 0.24, 0.16), (0.6, -0.35, z0), BUTTER, base=True, rot=(0, 0, 24), bevel=0.02)
        light((0, -0.1, 1.2), "#ffcf8a", 0.3, 1.8)
        return
    r1, r2, r3 = 0.94, 0.67, 0.42
    h1, h2, h3 = 0.44, 0.4, 0.34
    z1, z2, z3 = z0 + h1, z0 + h1 + h2, z0 + h1 + h2 + h3
    if stage == 2:
        tier(z0, r1, h1)
        dripping(r1, z1, CREAM, n=15, seed=2, long=(0.06, 0.16))
        for (x, y, _), a in around(0.72, 9):
            strawberry((x, y, z1 + 0.04), 0.15)
        kiss((0, 0, z1 + 0.04), 0.2, PINK, 12)
        light((0, -0.6, 1.6), "#ffcf8a", 0.35, 2.4)
        return
    # from here on the first floor is iced, with cream around its foot
    tier(z0, r1, h1, icing=PINK_L, drip=BERRY, seed=3)
    for (x, y, _), a in around(r1 + 0.05, 24):
        kiss((x, y, z0), 0.085, CREAM, 10)
    if stage == 3:
        tier(z1 + 0.04, r2, h2 - 0.04)
        dripping(r2, z2, CREAM, n=11, seed=5, long=(0.06, 0.18))
        for (x, y, _), a in around(0.45, 7):
            strawberry((x, y, z2 + 0.04), 0.135)
        kiss((0, 0, z2 + 0.04), 0.17, PINK, 12)
        for (x, y, _), a in around(0.82, 10, 0, 18):
            macaron((x, y, z1 + 0.04), 0.095, MINT if int(a // 36) % 2 else BUTTER, sides=12)
        light((0, -0.8, 1.9), "#ffcf8a", 0.5, 2.8)
        return
    tier(z1 + 0.04, r2, h2 - 0.04, icing=CREAM, drip=PINK, seed=5)
    for (x, y, _), a in around(0.82, 12, 0, 15):
        if int(a // 30) % 2:
            strawberry((x, y, z1 + 0.04), 0.14)
        else:
            macaron((x, y, z1 + 0.04), 0.1, MINT if int(a // 60) % 2 else BUTTER, sides=12)
    tier(z2 + 0.04, r3, h3 - 0.04, icing=MINT, drip=CREAM, seed=8)
    for (x, y, _), a in around(r2 - 0.12, 14):
        kiss((x, y, z2 + 0.04), 0.075, PINK, 10)
    if stage == 4:
        for (x, y, _), a in around(0.27, 5):
            strawberry((x, y, z3 + 0.04), 0.13)
        kiss((0, 0, z3 + 0.04), 0.15, PINK, 12)
        light((0, -0.9, 2.0), "#ffcf8a", 0.6, 3.0)
        return
    # stage 5: candles, a heart that turns, and sweets all around
    for (x, y, _), a in around(0.3, 7):
        cyl(0.035, 0.2, (x, y, z3 + 0.03), CREAM if int(a // 51) % 2 else BERRY, sides=8, bevel=0)
        ball(0.042, (x, y, z3 + 0.3), FLAME, scale=(0.8, 0.8, 1.7), detail=2)
    kiss((0, 0, z3 + 0.04), 0.17, PINK, 12)
    with node("spin_heart", (0, 0, z3 + 0.6)):
        prism(heart(0.27, 24), 0.12, (0, 0, z3 + 0.62), BERRY, bevel=0.035)
        cyl(0.028, 0.2, (0, 0, z3 + 0.2), COPPER, sides=8, bevel=0)
    for (x, y, _), a in around(1.1, 16, 0, 11):
        strawberry((x, y, z0), 0.105)
    effect("confetti", (0, 0, z3 + 0.7), None, 0.5)
    light((0, -0.7, 2.2), "#ffcf8a", 0.8, 3.6)


for _i in range(1, 6):
    def _make(i=_i):
        cake(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- the people --------------------------------------------------------------------------------------

def folds(n, deep, start=0.0, soft=0.12):
    """Soft waves around a lathe, less at the middle: for the cloth of a hat.
    They grow over `soft` metres above `start`, so that the lower edge stays round."""
    def bend(x, y, z):
        up = max(0, min(1, (z - start) / soft))
        k = 1 + deep * up * math.cos(n * math.atan2(y, x)) * min(1, math.hypot(x, y) / 0.2)
        return (x * k, y * k, z)
    return bend


def toque(m, band, puff=0.4, high=0.42, at=(0, 0.1, 0.5), lean=(-11, 0, 0)):
    """A chef's hat with a pleated top. It leans back, so that the face stays free."""
    with place(at, lean):
        lathe([(0, 0), (0.29, 0), (0.3, 0.03), (0.285, 0.2), (0, 0.2)], m=m, sides=26)
        lathe([(0, 0.0), (0.305, 0.0), (0.312, 0.03), (0.306, 0.085), (0, 0.085)], m=band, sides=26)

        lathe([(0.2, 0.2), (0.305, 0.203), (puff * 0.93, 0.2 + high * 0.13), (puff, 0.18 + high * 0.38), (puff * 0.95, 0.18 + high * 0.66), (puff * 0.7, 0.18 + high * 0.9), (puff * 0.3, 0.18 + high * 1.0), (0, 0.18 + high * 0.97)], m=m, sides=36, smooth=80, bend=folds(9, 0.075, 0.205))


def mitt(m, cuff):
    """An oven glove. The thumb points to the middle and a little up."""
    def make(side):
        ball(0.108, (0, -0.02, 0), m, scale=(0.95, 1.2, 0.95), detail=2)
        ball(0.05, (-side * 0.085, -0.03, 0.045), m, scale=(1.3, 1, 1), rot=(0, side * 30, 0), detail=2)
        ring(0.075, 0.032, (0, 0.085, 0), cuff, rot=(90, 0, 0), sides=14, tube_sides=6)
    return make


BODY = [(0, 0), (0.27, 0), (0.31, 0.03), (0.325, 0.14), (0.315, 0.26), (0.275, 0.42), (0.21, 0.55), (0, 0.57)]


def girth(z):
    for (ra, za), (rb, zb) in zip(BODY[1:], BODY[2:]):
        if za <= z <= zb:
            return ra + (rb - ra) * (z - za) / (zb - za)
    return 0.25


def baker(shell, trim, apron, mitts, hat):
    """A round kitchen robot of enamel, with an oven window for a face."""
    with piece("head"):
        blob((0.78, 0.7, 0.58), (0, 0, 0), shell, power=3.0, base=True, detail=26, taper=0.95)
        blob((0.8, 0.72, 0.09), (0, 0, 0.445), trim, power=3.0, base=True, detail=24, taper=0.97)
        for s in (-1, 1):
            ring(0.085, 0.035, (s * 0.405, 0.01, 0.27), trim, rot=(90, 0, 0), sides=16, tube_sides=7)
        # the oven window
        prism(soft_oval(0.31, 0.21, 32, 4), 0.17, (0, -0.295, 0.245), COPPER, bevel=0.04, seg=3, smooth=60)
        prism(soft_oval(0.255, 0.155, 32, 4), 0.03, (0, -0.377, 0.245), INK, bevel=0.006, seg=1)
        dot_eyes(EYE, y=-0.39, z=0.285, gap=0.13, r=0.045)
        tube([(-0.065, -0.392, 0.185), (-0.035, -0.396, 0.16), (0.035, -0.396, 0.16), (0.065, -0.392, 0.185)], 0.016, EYE, sides=6, smooth_path=2)
        for s in (-1, 1):
            ball(0.042, (s * 0.2, -0.387, 0.185), PINK, scale=(1.2, 0.4, 0.8), detail=2)
        hat()
    with piece("body"):
        lathe(BODY, m=shell, sides=28, smooth=60)
        ring(0.312, 0.03, (0, 0, 0.05), trim, sides=26, tube_sides=6)

        def cloth(u, v):
            a = math.radians(-90 + (u - 0.5) * 2 * (74 - 26 * v))
            z = 0.1 + 0.36 * v
            q = girth(z) + 0.022
            return (q * math.cos(a), q * math.sin(a), z)
        sheet(cloth, 12, 5, apron, thick=0.02)
        prism(heart(0.062, 14), 0.03, (0.075, -0.346, 0.225), CREAM if apron is not CREAM else BERRY, rot=(-6, 0, 12), bevel=0.006, seg=1)
        # the bow of the apron at the back
        ring(0.302, 0.022, (0, 0, 0.3), apron, sides=26, tube_sides=6)
        for s in (-1, 1):
            ball(0.075, (s * 0.08, 0.325, 0.31), apron, scale=(1.25, 0.45, 0.85), rot=(0, s * 18, 0), detail=2)
            box((0.05, 0.02, 0.17), (s * 0.05, 0.34, 0.21), apron, rot=(8, s * -14, 0), bevel=0.006, seg=1)
        ball(0.035, (0, 0.345, 0.31), apron, detail=2)
        scarf(R=0.24, z=0.6, r=0.088, side=-1, tail_y=-0.31, tail_len=0.28)
    hands(mitts, kind=mitt(mitts, CREAM if mitts is not CREAM else BERRY))
    feet(CHOC, sole=CHOC_D)


@model
def worker():
    """The head baker: cream enamel with a berry rim and a tall hat."""
    baker(CREAM, BERRY, BERRY, BERRY, lambda: toque(FLOUR, BERRY, 0.355, 0.46))


@model
def worker_2():
    """The pastry cook: mint enamel and a wide hat that falls to one side."""
    baker(MINT, CREAM, CREAM, BERRY, lambda: toque(FLOUR, MINT_D, 0.4, 0.3, (0, 0.13, 0.5), (-13, 9, 0)))


@model
def worker_3():
    """The apprentice: pink enamel and a small round cap."""
    def cap():
        with place((0, 0.08, 0.5), (-9, 0, 0)):
            lathe([(0, 0), (0.31, 0), (0.32, 0.04), (0.31, 0.12), (0, 0.12)], m=CHOC_L, sides=26)
            lathe([(0.29, 0.1), (0.36, 0.12), (0.385, 0.19), (0.35, 0.28), (0.24, 0.34), (0.1, 0.37), (0, 0.375)], m=FLOUR, sides=36, smooth=80, bend=folds(12, 0.035, 0.0, 0.05))
            ball(0.07, (0, 0, 0.39), CHOC_L, detail=2)
    baker(PINK, CHOC_L, CHOC_L, MINT, cap)


@model
def helper():
    """A cupcake that has learned to walk: the body is the paper cup, the head is the cream."""
    with piece("head", True):
        blob((0.86, 0.82, 0.46), (0, 0, -0.02), PINK_L, power=2.5, base=True, detail=22)
        swirl(0.255, 0.34, 0.125, PINK_L, (0, 0, 0.42), turns=2.2, r2=0.07, R2=0.02, steps=11, sides=8)
        cherry((0, 0, 0.87), 0.105)
        for i, k in enumerate((0.02, 0.1, 0.17, 0.25, 0.33, 0.4, 0.48, 0.56, 0.65, 0.75)):
            a = math.degrees(k * 2.2 * 2 * pi)
            q, r = 0.255 - 0.235 * k, 0.125 - 0.055 * k
            with place((0, 0, 0), (0, 0, a)), place((q, 0, 0.42 + 0.34 * k ** 0.9), (0, 48 - 14 * (i % 2), 0)):
                box((0.035, 0.105, 0.035), (0, 0, r), (BERRY, MINT, BUTTER, CREAM)[i % 4], rot=(0, 0, (35, -50, 80)[i % 3]), bevel=0)
        dot_eyes(INK, y=-0.392, z=0.23, gap=0.135, r=0.048)
        smile(y=-0.402, z=0.125, w=0.055)
        for s in (-1, 1):
            ball(0.045, (s * 0.235, -0.355, 0.15), PINK, scale=(1.2, 0.4, 0.8), rot=(0, 0, s * 22), detail=2)
    with piece("body", True):
        pleated([(0, 0), (0.25, 0), (0.265, 0.02), (0.375, 0.46), (0.355, 0.5), (0, 0.5)], BERRY, n=22, deep=0.09)
        for _, a in around(1, 11):
            with place(rot=(0, 0, a)):
                box((0.02, 0.055, 0.45), (0.322, 0, 0.245), CREAM, rot=(0, 14, 0), bevel=0)
        scarf(R=0.26, z=0.565, r=0.1, side=-1, tail_y=-0.35, tail_len=0.27)
    hands(PINK_L, helper=True)
    feet(CHOC, helper=True)


# --- small things around ------------------------------------------------------------------------------

@model
def rack():
    """A baker's trolley. The lower trays stick out further, so that every one is seen from above."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube([(sx * 0.5, sy * 0.24, 0.1), (sx * 0.5, sy * 0.24 + (0.1 if sy > 0 else 0.12), 1.84)], 0.034, COPPER, sides=8)
            cyl(0.075, 0.05, (sx * 0.5, sy * 0.24, 0.075), CHOC_D, rot=(0, 90, 0), base=False, sides=12, bevel=0.012, seg=1)
        tube([(sx * 0.5, -0.12, 1.84), (sx * 0.5, 0.34, 1.84)], 0.034, COPPER, sides=8)
    tube([(-0.5, 0.34, 1.84), (0.5, 0.34, 1.84)], 0.034, COPPER, sides=8)
    zs = (0.22, 0.66, 1.1, 1.54)
    for i, z in enumerate(zs):
        y = -0.17 + i * 0.085
        with place((0, y, z), (6, 0, 0)):
            box((0.98, 0.62, 0.035), (0, 0, 0), WOOD_L, bevel=0.012, seg=1)
            box((0.98, 0.03, 0.075), (0, -0.31, 0.012), WOOD, bevel=0.01, seg=1)
            if i == 0:
                for x, a in ((-0.26, 4), (0.24, -5)):
                    bread((x, 0, 0.02), (0.44, 0.3, 0.2), (0, 0, 90 + a), cuts=3, detail=12)
                bread((0, 0.03, 0.02), (0.42, 0.24, 0.2), (0, 0, 90), CRUST_D, cuts=3, detail=12)
            elif i == 1:
                for c in range(3):
                    for r in range(2):
                        donut((-0.31 + c * 0.31, -0.14 + r * 0.29, 0.02), 0.135, (BERRY, CHOC, PINK_L)[(c + r) % 3], sprinkles=4, sides=12, seed=c + r)
            elif i == 2:
                for c in range(3):
                    croissant((-0.31 + c * 0.31, -0.12, 0.02), 0.31, 8 - c * 8, CRUST if c % 2 else CRUST_D)
                    croissant((-0.31 + c * 0.31, 0.16, 0.02), 0.31, -6 + c * 7, CRUST_D if c % 2 else CRUST)
            else:
                for c in range(4):
                    for r in range(2):
                        bun((-0.345 + c * 0.23, -0.13 + r * 0.25, 0.02), 0.105, CRUST if (c + r) % 2 else CRUST_L, top=(c + r) % 2 == 1)


def sack(at, w, h, rot=0, open_=False, mark=BERRY):
    """A flour sack. Open ones show the flour."""
    with place(at, (0, 0, rot)):
        blob((w, w * 0.78, h), (0, 0, 0), CREAM_D, power=3.6, base=True, detail=18, bulge=0.16, taper=0.82)
        if open_:
            lathe([(0.3, 0), (0.36, 0.03), (0.37, 0.1), (0.31, 0.12), (0.29, 0.06)], (0, 0, h - 0.09), CREAM, scale=(w * 1.1, w * 0.9, 1), sides=18, cap=False)
            ball(w * 0.33, (0, 0, h - 0.01), FLOUR, scale=(1.05, 0.85, 0.42), detail=3)
        else:
            lathe([(0, 0), (0.2, 0), (0.1, 0.07), (0.2, 0.17), (0.22, 0.2), (0, 0.15)], (0, 0, h - 0.05), CREAM_D, scale=(w * 1.3, w, 1), sides=14)
            ring(w * 0.14, 0.022, (0, 0, h + 0.02), mark, sides=14, tube_sides=6)
        prism(heart(w * 0.17, 16), 0.04, (0, -w * 0.405, h * 0.46), mark, bevel=0.008, seg=1)


@model
def sacks():
    sack((-0.27, 0.14, 0), 0.6, 0.72, 8)
    sack((0.33, 0.12, 0), 0.56, 0.5, -12, True, MINT_D)
    # a scoop in the flour, and a rolling pin in front
    with place((0.36, 0.08, 0.52), (0, -38, 20)):
        cyl(0.022, 0.22, (0, 0, 0.1), WOOD, sides=8, bevel=0)
        cyl(0.07, 0.14, (0, 0, -0.03), COPPER, sides=12, bevel=0.01, seg=1)
    rolling_pin((-0.52, -0.42, 0.085), 0.95, 0.085, (0, 90, 7))


@model
def whisk_lamp():
    """A floor lamp: a giant whisk with a bulb in it."""
    lathe([(0, 0), (0.27, 0), (0.29, 0.04), (0.25, 0.08), (0.1, 0.11), (0.07, 0.16), (0, 0.16)], m=COPPER_D, sides=20)
    lathe([(0, 0.1), (0.05, 0.1), (0.075, 0.5), (0.055, 0.85), (0.08, 1.12), (0.055, 1.18), (0, 1.18)], m=BERRY, sides=14)
    cyl(0.07, 0.1, (0, 0, 1.16), COPPER, sides=14, bevel=0.012, seg=1)
    with place((0, 0, 1.22), (180, 0, 0)):
        whisk_wires(0.27, 0.82, 0.021, COPPER, loops=4, sides=6)
    ball(0.13, (0, 0, 1.66), BULB, detail=3)
    cyl(0.05, 0.3, (0, 0, 1.24), CREAM, sides=10, bevel=0)
    light((0, -0.4, 1.7), "#ffbe78", 1.0, 3.8)


@model
def counter():
    """The shop's counter: three open steps full of cakes, under nothing, so that all of it is seen."""
    n = 9
    w = 2.2 / n
    box((2.3, 0.98, 0.1), (0, 0.04, 0), WOOD_D, base=True, bevel=0.025)
    box((2.16, 0.86, 0.5), (0, 0.06, 0.1), CREAM, base=True, bevel=0.03)
    for i in range(n):
        x = -1.1 + (i + 0.5) * w
        if i % 2 == 0:
            box((w * 0.98, 0.03, 0.46), (x, -0.375, 0.11), BERRY, base=True, bevel=0.01, seg=1)
        # a scalloped edge under the top
        prism([(-w * 0.49, 0.05)] + [(w * 0.49 * math.cos(a), w * 0.42 * math.sin(a)) for a in (pi + pi * k / 5 for k in range(6))] + [(w * 0.49, 0.05)], 0.045, (x, -0.43, 0.56), PINK if i % 2 == 0 else CREAM, bevel=0.008, seg=1)
    steps = ((-0.24, 0.62, 0.44), (0.1, 0.86, 0.36), (0.38, 1.1, 0.3))
    for i, (y, z, d) in enumerate(steps):
        box((2.26, d, 0.06), (0, y, z), WOOD_L, base=True, bevel=0.02, seg=1)
        if i:
            box((2.14, 0.32, 0.26), (0, y + 0.02, z - 0.25), CREAM_D, base=True, bevel=0.01, seg=1)
            box((2.0, 0.02, 0.03), (0, y - d / 2 + 0.01, z - 0.03), BULB, bevel=0)
    for i in range(6):
        cupcake((-0.92 + i * 0.2, -0.27, 0.68), 0.17, (PINK, CREAM, MINT)[i % 3], (CHOC_L, BERRY)[i % 2], top="cherry" if i % 2 else "sprinkles")
    for i in range(3):
        donut((0.38 + i * 0.3, -0.26, 0.68), 0.13, (BERRY, CHOC, PINK_L)[i], sprinkles=5, sides=14, seed=i)
    for i in range(3):
        croissant((-0.85 + i * 0.36, 0.05, 0.92), 0.34, i * 9 - 8, CRUST if i % 2 else CRUST_D)
    # a strawberry tart
    with place((0.55, 0.08, 0.92)):
        pleated([(0, 0), (0.2, 0), (0.27, 0.09), (0.24, 0.09), (0, 0.06)], CRUST, n=20, deep=0.06)
        for (x, y, _), a in list(around(0.155, 7)) + [((0, 0, 0), 0)]:
            strawberry((x, y, 0.06), 0.09)
    with place((-0.6, 0.38, 1.16)):
        cyl(0.24, 0.17, (0, 0, 0), PINK, sides=20, bevel=0.02, seg=1)
        with place(scale=0.5):
            dripping(0.48, 0.36, CREAM, n=9, seed=4, long=(0.08, 0.22))
        for (x, y, _), a in around(0.16, 6):
            ball(0.045, (x, y, 0.235), STRAW, detail=1)
    bread((0.05, 0.38, 1.16), (0.46, 0.24, 0.22), (0, 0, -6), cuts=3, detail=12)
    # a small copper till
    with place((0.72, 0.36, 1.16)):
        box((0.42, 0.26, 0.16), (0, 0, 0), COPPER, base=True, bevel=0.03)
        box((0.34, 0.12, 0.2), (0, 0.06, 0.15), COPPER, base=True, bevel=0.03)
        box((0.26, 0.02, 0.09), (0, -0.005, 0.27), CREAM, bevel=0.008, seg=1)
        for i in range(8):
            ball(0.022, (-0.12 + (i % 4) * 0.08, -0.09 + (i // 4) * 0.05, 0.165), (CREAM, BERRY)[i // 4], detail=1)
    light((0, -0.8, 1.5), "#ffc98a", 0.9, 3.2)


@model
def berries():
    """A strawberry bush in an enamel pot."""
    pleated([(0, 0), (0.26, 0), (0.3, 0.03), (0.37, 0.42), (0.42, 0.45), (0.42, 0.53), (0.35, 0.53), (0.33, 0.46), (0, 0.46)], PINK, n=24, deep=0.035)
    rnd = random.Random(7)
    for x, y, z, s in ((0, 0.05, 0.74, 0.62), (-0.24, -0.08, 0.62, 0.4), (0.25, -0.06, 0.63, 0.42), (0.02, -0.2, 0.6, 0.38)):
        rock((s, s, s * 0.82), (x, y, z), LEAF if s > 0.41 else LEAF_D, seed=int(s * 50), rough=0.12, detail=2, base=False)
    for x, y, z, a in ((-0.2, -0.32, 0.7, 20), (0.16, -0.34, 0.76, -15), (0.38, -0.2, 0.64, -40), (-0.02, -0.25, 0.98, 0), (-0.36, -0.08, 0.78, 50), (0.26, -0.02, 0.98, -30)):
        strawberry((x, y, z), 0.13, (165, a * 0.5, a), True)
    for x, y, z in ((-0.12, -0.2, 0.93), (0.3, -0.18, 0.84), (-0.3, -0.24, 0.6), (0.08, 0.05, 1.05)):
        for (p, q, _), a in around(0.04, 5):
            ball(0.03, (x + p, y - 0.02, z + q), FLOUR, scale=(1, 0.5, 1), detail=1)
        ball(0.025, (x, y - 0.035, z), BUTTER, detail=1)


@model
def basket():
    """A low basket of warm rolls."""
    lathe([(0, 0), (0.3, 0), (0.36, 0.05), (0.42, 0.2), (0.39, 0.2), (0.34, 0.08), (0, 0.08)], m=WOOD, sides=20, scale=(1.15, 0.9, 1))
    ring(0.41, 0.04, (0, 0, 0.21), WOOD_L, sides=22, tube_sides=6, scale=(1.15, 0.9, 1))
    ring(0.385, 0.022, (0, 0, 0.11), WOOD_L, sides=22, tube_sides=5, scale=(1.15, 0.9, 1))
    # a pink cloth looks out
    slab([((0.36 + 0.05 * (i % 2)) * 1.15 * math.cos(2 * pi * i / 16), (0.36 + 0.05 * (i % 2)) * 0.9 * math.sin(2 * pi * i / 16)) for i in range(16)], 0.03, (0, 0, 0.2), PINK_L, bevel=0)
    bun((-0.2, -0.12, 0.2), 0.14)
    bun((0.1, -0.17, 0.2), 0.13, CRUST_L, False)
    croissant((0.25, 0.1, 0.21), 0.42, 24, CRUST_L)
    bun((-0.06, 0.13, 0.2), 0.15, CRUST_D)
    bun((-0.27, 0.12, 0.19), 0.11, CRUST_L, False)


@model
def cafe():
    """A little table for guests: two macarons to sit on, coffee and a slice of cake."""
    lathe([(0, 0), (0.3, 0), (0.32, 0.04), (0.24, 0.08), (0.07, 0.13), (0.06, 0.4), (0.09, 0.6), (0.26, 0.66), (0, 0.67)], m=COPPER, sides=20)
    n = 32
    slab([((0.56 + 0.028 * (i % 2)) * math.cos(2 * pi * i / n), (0.56 + 0.028 * (i % 2)) * math.sin(2 * pi * i / n)) for i in range(n)], 0.06, (0, 0, 0.66), PINK, bevel=0.015, seg=1)
    cyl(0.5, 0.03, (0, 0, 0.7), CREAM, sides=30, bevel=0.01, seg=1)
    for x, y, m in ((-0.82, -0.1, MINT), (0.8, 0.12, BUTTER)):
        lathe([(0, 0), (0.2, 0), (0.22, 0.03), (0.08, 0.07), (0.07, 0.2), (0.15, 0.24), (0, 0.24)], (x, y, 0), WOOD_D, sides=16)
        macaron((x, y, 0.22), 0.29, m, sides=22)
    # the slice: a wedge with its layers, a strawberry on top
    lathe([(0, 0), (0.12, 0), (0.21, 0.025), (0.21, 0.035), (0, 0.022)], (0.17, -0.14, 0.73), MINT, sides=18)
    wedge = [(-0.17, -0.07)] + [(-0.17 + 0.33 * math.cos(math.radians(a)), -0.07 + 0.33 * math.sin(math.radians(a))) for a in (-4, 10, 24, 38)]
    for z, h, m in ((0, 0.06, CRUST_L), (0.06, 0.03, CREAM), (0.09, 0.06, CRUST_L), (0.15, 0.04, BERRY)):
        slab(wedge, h, (0.19, -0.13, 0.755 + z), m, bevel=0.006, seg=1)
    strawberry((0.27, -0.13, 0.94), 0.075)
    for x, y, m in ((-0.24, -0.16, BERRY), (0.1, 0.28, CREAM_D)):
        lathe([(0, 0), (0.05, 0), (0.12, 0.018), (0.12, 0.028), (0, 0.02)], (x, y, 0.73), CREAM, sides=16)
        lathe([(0, 0), (0.045, 0), (0.075, 0.05), (0.08, 0.1), (0.066, 0.1), (0.06, 0.085), (0, 0.085)], (x, y, 0.75), m, sides=14)
        cyl(0.062, 0.008, (x, y, 0.83), CHOC, sides=12, bevel=0)
        ring(0.032, 0.012, (x - 0.09, y, 0.8), m, rot=(90, 0, 0), sides=10, tube_sides=5)


@model
def jar():
    """A cookie jar as big as a robot. The lid leans on it, because the jar is too full."""
    lathe([(0, 0), (0.36, 0), (0.4, 0.04), (0.47, 0.3), (0.46, 0.62), (0.36, 0.8), (0.36, 0.84), (0.42, 0.88), (0.42, 0.95), (0.35, 0.95), (0.34, 0.8), (0, 0.8)], m=MINT, sides=30, smooth=50)
    ring(0.468, 0.03, (0, 0, 0.17), CREAM, sides=30, tube_sides=6)
    prism(heart(0.2, 24), 0.07, (0, -0.47, 0.47), CREAM, rot=(3, 0, 0), bevel=0.02, seg=1)
    prism(heart(0.135, 24), 0.09, (0, -0.475, 0.47), BERRY, rot=(3, 0, 0), bevel=0.015, seg=1)
    rnd = random.Random(9)
    for i, (x, y, z, a, b) in enumerate(((-0.14, -0.1, 0.94, 24, -20), (0.15, -0.12, 0.96, 30, 22), (0.02, 0.14, 0.98, -20, 6), (-0.02, -0.06, 1.05, 14, -8), (0.13, 0.08, 1.07, -12, 26))):
        with place((x, y, z), (a, b, 0)):
            cyl(0.2, 0.07, (0, 0, 0), (CRUST, CRUST_L, CRUST_D)[i % 3], base=False, sides=16, bevel=0.022, seg=1)
            for k in range(5):
                t = k * 1.26 + rnd.uniform(-0.3, 0.3)
                q = rnd.uniform(0.07, 0.14)
                ball(0.03, (q * math.cos(t), q * math.sin(t), 0.035), CHOC, detail=1)
    with place((0.58, -0.24, 0.38), (0, -72, 24)):
        lathe([(0, 0), (0.4, 0), (0.42, 0.04), (0.34, 0.1), (0.12, 0.15), (0, 0.16)], m=MINT, sides=26, smooth=50)
        ball(0.085, (0, 0, 0.2), BERRY, detail=3)


@model
def dough():
    """Dough that was rolled out on the floor. Hearts were cut out of it, and lie beside it as cookies."""
    n = 40
    rnd = random.Random(11)
    wave = [rnd.uniform(-1, 1) for _ in range(8)]

    def edge(k, i):
        a = 2 * pi * i / n
        q = 1 + 0.05 * math.sin(3 * a + wave[0]) + 0.035 * math.sin(5 * a + wave[1]) + 0.02 * math.sin(9 * a + wave[2])
        return (1.12 * k * q * math.cos(a), 0.76 * k * q * math.sin(a))
    slab([edge(1, i) for i in range(n)], 0.02, (0, 0, 0), DOUGH, bevel=0.008, seg=1)
    for x, y, a_, s_ in ((-0.62, 0.12, 14, 0.2), (-0.12, 0.3, -12, 0.2), (0.4, 0.28, 20, 0.2), (-0.3, -0.28, -24, 0.2)):
        slab([(p, q) for p, q in heart(s_, 26)], 0.008, (x, y, 0.018), HOLE, rot=(0, 0, a_), bevel=0)
    for x, y, a_, m in ((0.24, -0.2, 10, BERRY), (0.7, -0.14, -16, CREAM)):
        slab([(p, q) for p, q in heart(0.2, 26)], 0.03, (x, y, 0.018), CRUST, rot=(0, 0, a_), bevel=0.008, seg=1)
        slab([(p, q) for p, q in heart(0.155, 26)], 0.012, (x, y, 0.046), m, rot=(0, 0, a_), bevel=0)


@model
def sprinkles():
    """A few sugar sprinkles that fell down."""
    for x, y, a, m in ((-0.1, 0.03, 20, BERRY), (0.08, 0.08, 100, BUTTER), (0.05, -0.1, 150, PINK)):
        with place((x, y, 0.022), (0, 90, a)):
            cyl(0.022, 0.1, (0, 0, 0), m, base=False, sides=6, bevel=0)


build(os.path.join(HERE, "..", "models"))
