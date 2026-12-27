"""The chess room: a royal hall where kings write code and pawns help them. The kit's example."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

# --- the palette: two woods, two sets of pieces, one velvet, one metal ---------------------------
WALNUT = mat("#6b422c", rough=0.6)
WALNUT_D = mat("#4a2c20", rough=0.65)
WALNUT_L = mat("#8d5b3a", rough=0.6)
MAPLE = mat("#e6cfa3", rough=0.6)
IVORY = mat("#f5ecd9", rough=0.5)
IVORY_D = mat("#dccdb0", rough=0.55)
EBONY = mat("#39344a", rough=0.45)
EBONY_D = mat("#282436", rough=0.5)
GOLD = mat("#f0b43c", rough=0.32, metal=0.55)
GOLD_D = mat("#c98a2a", rough=0.4, metal=0.5)
SILVER = mat("#c9ccd8", rough=0.32, metal=0.55)
BRONZE = mat("#c47a45", rough=0.38, metal=0.5)
VELVET = mat("#a8324a", rough=0.95)
VELVET_D = mat("#7d2238", rough=0.95)
FELT = mat("#3c7d5d", rough=0.95)
ROYAL = mat("#3b5a9c", rough=0.95)
INK = mat("#201d2b", rough=0.5)
SCREEN = mat("#0c1622", rough=0.4, name="screen")
FLAME = mat("#ffc46b", glow=4.0)
LEAF = mat("#4f9a4a", rough=0.9)
LEAF_D = mat("#3a7d40", rough=0.9)
SOIL = mat("#4b3328", rough=0.95)


# --- the six pieces, about 1 wide, standing on the floor -----------------------------------------
FOOT = [(0, 0), (0.46, 0), (0.5, 0.05), (0.5, 0.13), (0.43, 0.18), (0.43, 0.23), (0.36, 0.28)]


def collar(r, z, m, h=0.07):
    lathe([(0, z - h), (r * 0.8, z - h), (r, z - h * 0.4), (r, z), (r * 0.75, z + h * 0.6), (0, z + h * 0.6)], m=m, sides=24)


def pawn(m, m2):
    lathe(FOOT + [(0.24, 0.42), (0.18, 0.66), (0.17, 0.8), (0, 0.8)], m=m, sides=24)
    collar(0.29, 0.84, m2)
    ball(0.28, (0, 0, 1.12), m, detail=3)


def rook(m, m2):
    lathe(FOOT + [(0.3, 0.45), (0.27, 0.95), (0.31, 1.05), (0, 1.05)], m=m, sides=24)
    collar(0.4, 1.1, m2)
    lathe([(0, 1.12), (0.37, 1.12), (0.4, 1.34), (0.27, 1.34), (0.27, 1.22), (0, 1.22)], m=m, sides=24, cap=False)
    for i in range(6):
        with place((0, 0, 1.33), (0, 0, i * 60)):
            box((0.2, 0.13, 0.15), (0, -0.335, 0), m, base=True, bevel=0.02)


HORSE = [(-0.3, 0.0), (0.34, 0.0), (0.37, 0.22), (0.35, 0.5), (0.27, 0.78), (0.12, 0.98), (-0.02, 1.06), (-0.03, 1.2), (-0.13, 1.08),
         (-0.24, 0.98), (-0.44, 0.78), (-0.56, 0.62), (-0.55, 0.5), (-0.46, 0.43), (-0.36, 0.47), (-0.2, 0.54), (-0.1, 0.5), (-0.16, 0.34), (-0.27, 0.18)]


def knight(m, m2):
    lathe(FOOT + [(0.36, 0.33), (0, 0.33)], m=m, sides=24)
    collar(0.4, 0.36, m2)
    prism(HORSE, 0.36, (0, 0, 0.38), m, bevel=0.075, seg=3, smooth=60)
    # the mane, the ears and a kind eye
    for i, (x, z, s) in enumerate(((0.36, 0.62, 0.2), (0.31, 0.86, 0.2), (0.19, 1.07, 0.2), (0.05, 1.25, 0.18))):
        box((s, 0.2, s), (x, 0, z + 0.1), m2, rot=(0, 25 - i * 22, 0), bevel=0.04)
    for s in (-1, 1):
        prism([(-0.07, 0), (0.07, 0), (0.02, 0.2)], 0.09, (-0.06, s * 0.1, 1.42), m, rot=(s * 12, 0, 0), bevel=0.015)
        ball(0.05, (-0.17, s * 0.172, 1.19), INK, scale=(1, 0.5, 1.2), detail=2)
        ball(0.03, (-0.47, s * 0.15, 0.98), INK, scale=(1, 0.5, 1), detail=1)


def bishop(m, m2):
    lathe(FOOT + [(0.23, 0.5), (0.17, 0.95), (0, 0.95)], m=m, sides=24)
    collar(0.3, 1.0, m2)
    lathe([(0, 1.03), (0.17, 1.03), (0.27, 1.2), (0.24, 1.4), (0.1, 1.6), (0, 1.63)], m=m, sides=24)
    box((0.07, 0.6, 0.3), (0.1, 0, 1.46), m2, rot=(0, 32, 0), bevel=0.01)
    ball(0.075, (0, 0, 1.69), m2, detail=2)


def queen(m, m2):
    lathe(FOOT + [(0.25, 0.55), (0.18, 1.2), (0, 1.2)], m=m, sides=24)
    collar(0.32, 1.26, m2)
    lathe([(0, 1.3), (0.19, 1.3), (0.33, 1.68), (0.26, 1.68), (0.2, 1.6), (0, 1.6)], m=m, sides=24, cap=False)
    for i in range(8):
        a = i * pi / 4
        ball(0.065, (0.3 * math.cos(a), 0.3 * math.sin(a), 1.72), m2, detail=2)
    ball(0.16, (0, 0, 1.68), m, detail=3)
    ball(0.07, (0, 0, 1.86), m2, detail=2)


def king(m, m2):
    lathe(FOOT + [(0.27, 0.6), (0.2, 1.3), (0, 1.3)], m=m, sides=28)
    collar(0.35, 1.36, m2)
    lathe([(0, 1.4), (0.21, 1.4), (0.35, 1.84), (0.31, 1.9), (0.12, 1.98), (0, 1.98)], m=m, sides=28)
    ring(0.335, 0.035, (0, 0, 1.83), m2, sides=24, tube_sides=6)
    box((0.09, 0.09, 0.36), (0, 0, 1.96), m2, base=True, bevel=0.02)
    box((0.27, 0.09, 0.09), (0, 0, 2.17), m2, bevel=0.02)


def small(piece_fn, at, s, dark=False, rot=0):
    with place(at, (0, 0, rot), s):
        piece_fn(EBONY if dark else IVORY, GOLD if not dark else SILVER)


def turned_leg(h, r, at, m):
    lathe([(0, 0), (r * 0.8, 0), (r, 0.03), (r, 0.08), (r * 0.55, 0.13), (r * 0.7, h * 0.35), (r * 1.05, h * 0.55), (r * 0.6, h * 0.75), (r, h * 0.85), (r, h), (0, h)], at, m, sides=14)


def checks(n, s, z, a, b, at=(0, 0), h=0.02):
    """A board of n x n squares, each s wide."""
    o = (n - 1) * s / 2
    for i in range(n):
        for j in range(n):
            box((s * 0.985, s * 0.985, h), (at[0] + i * s - o, at[1] + j * s - o, z), a if (i + j) % 2 else b, base=True, bevel=0)


# --- furniture -----------------------------------------------------------------------------------

@model
def desk():
    box((1.9, 0.96, 0.05), (0, 0, 0.715), WALNUT, bevel=0.022)
    box((1.96, 1.0, 0.035), (0, 0, 0.675), GOLD_D, bevel=0.012)
    box((1.7, 0.8, 0.13), (0, 0, 0.59), WALNUT_D, bevel=0.02)
    box((1.0, 0.4, 0.012), (0, -0.23, 0.742), FELT, bevel=0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            turned_leg(0.6, 0.085, (sx * 0.8, sy * 0.36, 0), WALNUT_L)
    ball(0.03, (0, -0.42, 0.59), GOLD, detail=2)
    # the monitor stands on a rook and has a golden frame with a little crown
    with place((0, 0.27, 0.74), scale=0.32):
        lathe(FOOT + [(0.3, 0.45), (0.27, 1.0), (0, 1.0)], m=EBONY, sides=16)
    with place((0, 0.2, 0), (0, 0, VIEW)):
        box((1.06, 0.08, 0.66), (0, 0, 1.25), GOLD_D, bevel=0.03)
        box((1.0, 0.1, 0.6), (0, 0, 1.25), EBONY_D, bevel=0.02)
        with node("screen", (0, -0.052, 1.25)):
            quad(0.92, 0.52, (0, -0.052, 1.25), SCREEN)
        crown((0, 0, 1.57), 0.12)
    box((0.56, 0.2, 0.03), (0, -0.24, 0.765), EBONY, bevel=0.012)
    for r in range(3):
        for c in range(10):
            box((0.045, 0.045, 0.02), (-0.225 + c * 0.05, -0.3 + r * 0.06, 0.785), IVORY if (r + c) % 2 else MAPLE, bevel=0)
    ball(0.045, (0.4, -0.24, 0.755), IVORY, scale=(0.8, 1.2, 0.6), detail=2)
    # a chess clock and a few captured pieces
    with place((-0.68, 0.12, 0.74), (0, 0, 16)):
        clock_small()
    small(pawn, (0.66, 0.24, 0.74), 0.17, True)
    small(knight, (0.8, 0.1, 0.74), 0.17, False, 200)
    small(pawn, (0.6, 0.06, 0.74), 0.15, False)


def crown(at, s, m=None, jewel=None, points=6):
    """A crown s wide in radius."""
    m = m or GOLD
    jewel = jewel or VELVET
    with place(at, scale=s):
        lathe([(0.86, 0), (0.98, 0), (0.98, 0.3), (0.86, 0.3)], m=m, sides=24, cap=False)
        ring(0.93, 0.09, (0, 0, 0.06), m, sides=24, tube_sides=6)
        for i in range(points):
            with place(rot=(0, 0, 360 / points * i)):
                prism([(-0.42, 0.25), (0.42, 0.25), (0.05, 0.86), (-0.05, 0.86)], 0.13, (0, -0.9, 0), m, bevel=0.02, seg=1)
                ball(0.13, (0, -0.9, 0.93), m, detail=2)
                ball(0.09, (0, -0.99, 0.2), jewel, detail=1)


def clock_small():
    box((0.34, 0.13, 0.17), (0, 0, 0), WALNUT_L, base=True, bevel=0.02)
    for s in (-1, 1):
        cyl(0.062, 0.02, (s * 0.08, -0.065, 0.085), IVORY, rot=(90, 0, 0), sides=16, bevel=0.004)
        ring(0.062, 0.01, (s * 0.08, -0.08, 0.085), GOLD, rot=(90, 0, 0), sides=16, tube_sides=5)
        box((0.008, 0.006, 0.045), (s * 0.08, -0.09, 0.1), INK, rot=(0, s * 30, 0), bevel=0)
        cyl(0.02, 0.03 if s < 0 else 0.018, (s * 0.08, 0, 0.17), GOLD, sides=10, bevel=0.004)


@model
def chair():
    # a small throne
    lathe([(0, 0), (0.3, 0), (0.33, 0.04), (0.3, 0.09), (0.12, 0.13), (0.09, 0.22), (0.14, 0.32), (0.26, 0.35), (0, 0.35)], m=WALNUT, sides=20)
    box((0.66, 0.62, 0.07), (0, 0, 0.35), WALNUT_L, bevel=0.03)
    blob((0.6, 0.56, 0.12), (0, 0, 0.41), VELVET, power=5, detail=18)
    prism([(-0.31, 0), (0.31, 0), (0.34, 0.55), (0.22, 0.74), (0, 0.82), (-0.22, 0.74), (-0.34, 0.55)], 0.09, (0, 0.3, 0.4), WALNUT_L, rot=(-7, 0, 0), bevel=0.03)
    prism([(-0.23, 0.06), (0.23, 0.06), (0.25, 0.5), (0.16, 0.64), (0, 0.7), (-0.16, 0.64), (-0.25, 0.5)], 0.13, (0, 0.295, 0.4), VELVET, rot=(-7, 0, 0), bevel=0.04)
    for s in (-1, 1):
        ball(0.055, (s * 0.33, 0.37, 0.98), GOLD, detail=2)
    ball(0.07, (0, 0.4, 1.25), GOLD, detail=2)


@model
def helper_desk():
    # a chess board on one turned leg, and a stool like the foot of a pawn
    with place((0, 0.2, 0)):
        lathe([(0, 0), (0.24, 0), (0.26, 0.04), (0.2, 0.08), (0.07, 0.14), (0.06, 0.26), (0.12, 0.36), (0, 0.36)], m=EBONY, sides=18)
        box((0.82, 0.5, 0.06), (0, 0, 0.385), WALNUT, bevel=0.018)
    for i in range(8):
        for j in range(2):
            box((0.09, 0.06, 0.01), (-0.315 + i * 0.09, 0.0 + j * 0.06, 0.437), IVORY if (i + j) % 2 else EBONY, bevel=0)
    box((0.42, 0.24, 0.018), (0, 0.2, 0.448), EBONY, bevel=0.006)
    with place((0, 0.3, 0.455), (0, 0, VIEW)), place((0, 0, 0), (-14, 0, 0)):
        box((0.46, 0.02, 0.3), (0, 0, 0.145), GOLD_D, bevel=0.01)
        with node("screen", (0, -0.012, 0.145)):
            quad(0.39, 0.24, (0, -0.0125, 0.145), SCREEN)
    small(pawn, (0.32, 0.34, 0.44), 0.11, True)
    lathe([(0, 0), (0.17, 0), (0.18, 0.03), (0.15, 0.06), (0.09, 0.1), (0.09, 0.15), (0.17, 0.19), (0.18, 0.21), (0, 0.21)], (0, -0.35, 0), IVORY, sides=18)
    blob((0.34, 0.32, 0.08), (0, -0.35, 0.235), VELVET, power=5, detail=14)


@model
def cabinet():
    # opening books above, drawers full of pieces below
    box((1.42, 0.6, 0.12), (0, 0.06, 0), WALNUT_D, base=True, bevel=0.02)
    box((1.34, 0.54, 0.98), (0, 0.07, 0.12), WALNUT, base=True, bevel=0.025)
    box((1.44, 0.62, 0.07), (0, 0.06, 1.1), GOLD_D, base=True, bevel=0.018)
    box((1.34, 0.08, 1.0), (0, 0.28, 1.17), WALNUT_D, base=True, bevel=0.01)
    for s in (-1, 1):
        box((0.09, 0.44, 1.0), (s * 0.63, 0.1, 1.17), WALNUT, base=True, bevel=0.02)
        with place((s * 0.63, -0.17, 1.17)):
            turned_leg(1.0, 0.06, (0, 0, 0), GOLD)
    box((1.2, 0.4, 0.05), (0, 0.1, 1.66), WALNUT_L, bevel=0.01)
    box((1.46, 0.56, 0.1), (0, 0.08, 2.17), WALNUT_D, base=True, bevel=0.03)
    crown((0, 0.05, 2.27), 0.2)
    rnd = random.Random(5)
    covers = [VELVET, FELT, EBONY, MAPLE, WALNUT_L, IVORY, VELVET_D]
    for row, z in enumerate((1.17, 1.69)):
        x = -0.54
        while x < 0.5:
            w = rnd.uniform(0.07, 0.12)
            h = rnd.uniform(0.32, 0.43)
            if row == 0 and x > 0.12:
                break
            box((w * 0.95, 0.27, h), (x + w / 2, 0.08, z), covers[rnd.randrange(7)], base=True, bevel=0.01, seg=1)
            x += w
    small(rook, (0.3, 0.0, 1.17), 0.24)
    small(bishop, (0.49, 0.03, 1.17), 0.24, True)

    def front(x, z):
        box((0.6, 0.05, 0.27), (x, -0.215, z), WALNUT_L, bevel=0.018)
        box((0.5, 0.02, 0.18), (x, -0.24, z), WALNUT, bevel=0.01)
        ball(0.035, (x, -0.265, z), GOLD, detail=2)

    for s in (-1, 1):
        for i in range(3):
            if not (s == 1 and i == 2):
                front(s * 0.32, 0.29 + i * 0.305)
    with node("drawer", (0.32, -0.21, 0.9)):
        front(0.32, 0.9)
        box((0.54, 0.44, 0.03), (0.32, 0.01, 0.79), FELT, bevel=0)
        for sx in (-1, 1):
            box((0.03, 0.44, 0.17), (0.32 + sx * 0.27, 0.01, 0.86), WALNUT_L, bevel=0.004)
        for i in range(4):
            for j in range(2):
                small([pawn, rook, bishop, pawn][i], (0.13 + i * 0.125, -0.08 + j * 0.16, 0.8), 0.13, j == 1)


@model
def machine():
    # a giant chess clock: hit the lever and the other side has to move
    box((1.6, 0.92, 0.14), (0, 0, 0), WALNUT_D, base=True, bevel=0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            ball(0.09, (sx * 0.7, sy * 0.36, 0.09), GOLD, detail=2)
    prism([(-0.74, 0), (0.74, 0), (0.68, 1.02), (0.5, 1.16), (-0.5, 1.16), (-0.68, 1.02)], 0.72, (0, 0.04, 0.14), WALNUT, bevel=0.05, seg=3)
    box((1.3, 0.76, 0.05), (0, 0.04, 0.24), GOLD_D, bevel=0.015)
    for s, kind in ((-1, "roll_left"), (1, "roll_right")):
        x = s * 0.36
        cyl(0.31, 0.05, (x, -0.31, 0.78), GOLD, rot=(90, 0, 0), sides=30, bevel=0.015)
        cyl(0.265, 0.03, (x, -0.35, 0.78), IVORY, rot=(90, 0, 0), sides=30, bevel=0.006)
        for i in range(12):
            a = i * pi / 6
            box((0.022, 0.015, 0.05 if i % 3 else 0.08), (x + 0.215 * math.sin(a), -0.385, 0.78 + 0.215 * math.cos(a)), INK, rot=(0, math.degrees(a), 0), bevel=0)
        box((0.03, 0.012, 0.13), (x, -0.39, 0.78), INK, base=True, rot=(0, s * 50, 0), bevel=0.004)
        with node(kind, (x, -0.4, 0.78)):
            box((0.02, 0.012, 0.2), (x, -0.4, 0.78), VELVET, base=True, bevel=0.003)
            cyl(0.03, 0.03, (x, -0.39, 0.78), GOLD, rot=(90, 0, 0), sides=12, bevel=0.006)
        cyl(0.11, 0.09, (x, 0.04, 1.3), GOLD, sides=20, bevel=0.02)
        cyl(0.085, 0.12 if s < 0 else 0.05, (x, 0.04, 1.36), VELVET, sides=20, bevel=0.02)
    crown((0, 0.04, 1.3), 0.15)
    ball(0.045, (-0.12, -0.33, 1.14), mat("#7be08a", glow=1.6), detail=2)
    ball(0.045, (0.12, -0.33, 1.14), mat("#ff7a6b", glow=1.6), detail=2)
    # the lever sits on its own small stand in front
    box((0.26, 0.24, 0.82), (0.55, -0.47, 0), WALNUT_L, base=True, bevel=0.03, taper=0.85)
    with node("lever", (0.55, -0.47, 0.85)):
        cyl(0.07, 0.2, (0.55, -0.47, 0.85), GOLD_D, rot=(0, 90, 0), base=False, sides=16)
        cyl(0.032, 0.42, (0.55, -0.47, 0.85), GOLD, sides=10, bevel=0)
        with place((0.55, -0.47, 1.2), scale=0.21):
            pawn(EBONY, SILVER)
    light((0, -0.4, 1.3), "#ffc470", 0.55, 2.4)


@model
def whiteboard():
    # a teaching board in a golden frame
    for sx in (-1, 1):
        with place((sx * 1.1, 0.05, 0)):
            box((0.12, 0.68, 0.09), (0, -0.03, 0.02), WALNUT_D, base=True, bevel=0.025)
            turned_leg(0.72, 0.075, (0, 0, 0.1), WALNUT_L)
            box((0.09, 0.09, 1.3), (0, 0, 0.8), WALNUT, base=True, bevel=0.015)
            with place((0, 0, 2.1), scale=0.16):
                pawn(GOLD, GOLD_D)
    box((2.36, 0.09, 1.34), (0, 0, 1.44), WALNUT, bevel=0.03)
    box((2.24, 0.1, 1.23), (0, -0.005, 1.44), GOLD_D, bevel=0.015)
    with node("board", (0, -0.06, 1.44)):
        quad(2.12, 1.12, (0, -0.061, 1.44), mat("#fbf4e4", rough=0.5, name="board"))
    box((1.7, 0.16, 0.05), (0, -0.1, 0.77), WALNUT_L, bevel=0.012)
    for i, (f, d) in enumerate(((pawn, False), (knight, True), (rook, False), (pawn, True), (queen, False))):
        small(f, (-0.6 + i * 0.3, -0.11, 0.795), 0.13, d)
    crown((0, 0, 2.12), 0.17)


@model
def sofa():
    blob((2.5, 1.02, 0.3), (0, 0.02, 0.12), VELVET_D, power=7, base=True, detail=24)
    box((2.5, 1.04, 0.06), (0, 0.02, 0.12), WALNUT, bevel=0.02)
    for sx in (-1, 1):
        blob((1.02, 0.82, 0.2), (sx * 0.5, -0.08, 0.4), VELVET, power=5.5, detail=22)
        # rolled arms with golden buttons, like an old club sofa
        cyl(0.19, 0.98, (sx * 1.18, 0.46, 0.62), VELVET, rot=(90, 0, 0), sides=20, bevel=0.05)
        box((0.26, 0.94, 0.5), (sx * 1.18, 0.0, 0.14), VELVET, base=True, bevel=0.05)
        cyl(0.1, 0.03, (sx * 1.18, -0.51, 0.62), GOLD, rot=(90, 0, 0), sides=16, bevel=0.01)
        for sy in (-1, 1):
            ball(0.075, (sx * 1.08, sy * 0.38, 0.06), GOLD, detail=2)
    cyl(0.17, 2.3, (-1.15, 0.45, 0.98), VELVET, rot=(0, 90, 0), sides=20, bevel=0.05)
    blob((2.35, 0.3, 0.72), (0, 0.44, 0.66), VELVET, power=6, detail=26, rot=(-6, 0, 0))
    for i in range(6):
        for j in range(2):
            if j and i == 5:
                continue
            ball(0.03, (-0.95 + i * 0.38 + j * 0.19, 0.275 + j * 0.02, 0.62 + j * 0.2), GOLD, detail=1)
    # a cushion with a chessboard on it
    with place((0.78, 0.05, 0.7), (-22, 0, -16)):
        blob((0.5, 0.18, 0.46), (0, 0, 0), IVORY, power=4, detail=16)
        for i in range(4):
            for j in range(4):
                if (i + j) % 2:
                    box((0.085, 0.02, 0.085), (-0.128 + i * 0.085, -0.088, -0.128 + j * 0.085), EBONY, bevel=0)


# --- the big things ------------------------------------------------------------------------------

@model
def prop():
    """A giant game: the ivory king has just checked the ebony one."""
    s = 0.62
    lathe([(0, 0), (1.05, 0), (1.12, 0.06), (1.05, 0.16), (0.62, 0.22), (0.5, 0.34), (0.8, 0.46), (0, 0.46)], m=WALNUT_D, sides=32)
    box((3.36, 3.0, 0.14), (0, 0, 0.42), WALNUT, base=True, bevel=0.05)
    box((3.44, 3.08, 0.05), (0, 0, 0.47), GOLD, base=True, bevel=0.018)
    for sx in (-1, 1):
        for sy in (-1, 1):
            turned_leg(0.46, 0.15, (sx * 1.42, sy * 1.24, 0), WALNUT_L)
    for i in range(5):
        for j in range(4):
            box((s * 0.99, s * 0.99, 0.05), ((i - 2) * s, (j - 1.5) * s, 0.55), MAPLE if (i + j) % 2 else EBONY, base=True, bevel=0.008, seg=1)
    z = 0.6

    def on(f, i, j, k, dark, rot=0):
        small(f, ((i - 2) * s, (j - 1.5) * s, z), k, dark, rot)

    on(king, 2, 2, 1.06, False)
    on(queen, 4, 2.9, 0.98, True)
    on(knight, 0, 1.7, 0.98, False, 28)
    on(rook, 0, 3, 0.86, False)
    on(king, 4, 1.35, 0.98, True)
    on(pawn, 1, 0, 0.72, False)
    on(pawn, 3, 0, 0.72, True)
    on(bishop, 1.05, 3, 0.8, True)


def cup(m, s, at, kind=0):
    with place(at, scale=s):
        box((0.34, 0.3, 0.14), (0, 0, 0), EBONY_D, base=True, bevel=0.02)
        if kind == 0:  # a cup with two handles
            lathe([(0, 0.14), (0.13, 0.14), (0.14, 0.17), (0.04, 0.24), (0.035, 0.34), (0.12, 0.4), (0.2, 0.56), (0.215, 0.74), (0.18, 0.74), (0.15, 0.6), (0, 0.5)], m=m, sides=20, cap=False)
            for a in (-1, 1):
                tube([(a * 0.19, 0, 0.68), (a * 0.31, 0, 0.66), (a * 0.3, 0, 0.52), (a * 0.15, 0, 0.45)], 0.022, m, smooth_path=3, sides=7)
        elif kind == 1:  # a piece
            with place((0, 0, 0.14), scale=0.36):
                [pawn, rook, bishop][int(s * 100) % 3](m, m)
        else:  # a medal on a stand
            cyl(0.03, 0.2, (0, 0, 0.14), m, sides=8)
            cyl(0.2, 0.06, (0, -0.03, 0.5), m, rot=(90, 0, 0), base=False, sides=22, bevel=0.015)
            prism([(0.12 * math.cos(pi / 2 + i * pi / 5) * (1 if i % 2 == 0 else 0.45), 0.5 + 0.12 * math.sin(pi / 2 + i * pi / 5) * (1 if i % 2 == 0 else 0.45)) for i in range(10)], 0.09, (0, -0.03, 0), IVORY, bevel=0.005)


def trophies(stage):
    """The trophy stand: three open steps, so that the prizes can be seen from above."""
    steps = [(-0.62, 0.34), (-0.08, 0.64), (0.46, 0.94)]  # middle of the step (y), height
    box((2.42, 1.86, 0.14), (0, 0, 0), WALNUT_D, base=True, bevel=0.03)
    for i, (y, h) in enumerate(steps):
        box((2.16, 0.54, h - 0.14), (0, y, 0.1), WALNUT, base=True, bevel=0.012)
        box((2.24, 0.6, 0.05), (0, y - 0.01, h - 0.03), GOLD_D if stage < 4 else GOLD, base=True, bevel=0.014)
        box((2.1, 0.47, 0.02), (0, y, h + 0.017), VELVET if stage > 1 else WALNUT_L, base=True, bevel=0.004)
        for s in (-1, 0, 1):
            box((0.6, 0.03, 0.2 if i else 0.14), (s * 0.7, y - 0.275, h - 0.17 if i else 0.22), WALNUT_L, bevel=0.018)
            if stage >= 2 + (2 - i):
                ball(0.03, (s * 0.7, y - 0.3, h - 0.17 if i else 0.22), GOLD, detail=2)
    # the back wall with the club's shield
    prism([(-1.12, 0), (1.12, 0), (1.12, 1.02), (0.8, 1.12), (0.42, 1.17), (0, 1.36), (-0.42, 1.17), (-0.8, 1.12), (-1.12, 1.02)], 0.12, (0, 0.82, 0.1), WALNUT_D, bevel=0.03)
    prism([(-0.98, 0.9), (0.98, 0.9), (0.98, 0.97), (0.72, 1.05), (0.38, 1.1), (0, 1.27), (-0.38, 1.1), (-0.72, 1.05), (-0.98, 0.97)], 0.14, (0, 0.82, 0.1), VELVET if stage > 1 else WALNUT, bevel=0.02)
    for s in (-1, 1):
        with place((s * 1.12, 0.78, 0.1)):
            turned_leg(1.12, 0.09, (0, 0, 0), WALNUT_L if stage < 3 else GOLD_D)
            with place((0, 0, 1.1), scale=0.2):
                (pawn if stage < 5 else knight)(GOLD, GOLD_D)
    # lamp strips come on step by step
    for i, (y, h) in enumerate(steps[::-1]):
        if stage >= i + 2:
            box((2.0, 0.03, 0.035), (0, y - 0.29, h - 0.055), mat("#ffdf9e", glow=1.1), bevel=0)
    if stage >= 2:
        light((0, -0.5, 1.6), "#ffcf7a", 0.12 + 0.07 * stage, 1.6 + 0.4 * stage)
    (y1, z1), (y2, z2), (y3, z3) = [(y, h + 0.035) for y, h in steps]
    if stage == 1:
        small(pawn, (0.0, y3, z3), 0.36)
        return
    cup(BRONZE, 0.8, (0, y3, z3), 0)
    if stage >= 3:
        cup(SILVER, 0.86, (-0.68, y3, z3), 0)
        cup(BRONZE, 0.72, (0.68, y3, z3), 1)
        cup(SILVER, 0.8, (0.0, y2, z2), 2)
    if stage >= 4:
        cup(GOLD, 0.9, (-0.7, y2, z2), 0)
        cup(GOLD, 0.85, (0.7, y2, z2), 0)
        cup(BRONZE, 0.7, (-0.36, y2, z2), 1)
        cup(SILVER, 0.72, (0.36, y2, z2), 1)
        cup(SILVER, 0.75, (0.0, y1, z1), 0)
        # a crown on its cushion, on top of the back wall
        blob((0.44, 0.34, 0.14), (0, 0.8, 1.43), VELVET, power=3, base=True, detail=10)
        crown((0, 0.8, 1.54), 0.19)
    if stage == 5:
        cup(GOLD, 0.92, (0.36, y3, z3), 0)
        cup(GOLD, 0.92, (-0.36, y3, z3), 0)
        cup(GOLD, 0.85, (-0.72, y1, z1), 2)
        cup(GOLD, 0.8, (-0.37, y1, z1), 0)
        cup(GOLD, 0.8, (0.37, y1, z1), 0)
        cup(GOLD, 0.85, (0.72, y1, z1), 2)
        # the crown of the champion turns above it all
        with node("spin_crown", (0, 0.72, 2.3)):
            crown((0, 0.72, 2.32), 0.34, points=7)
        effect("stars", (0, 0.4, 2.4), "#ffd873", 0.5)
        light((0, 0.2, 2.4), "#ffd873", 0.25, 3)


for _i in range(1, 6):
    def _make(i=_i):
        trophies(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


# --- the people ----------------------------------------------------------------------------------

@model
def worker():
    with piece("head"):
        blob((0.72, 0.68, 0.62), (0, 0, 0), IVORY, power=2.6, base=True, detail=26, taper=0.96)
        dot_eyes(y=-0.328, z=0.33)
        # a proud moustache, bushy brows and a round nose
        for s in (-1, 1):
            tube([(s * 0.02, -0.355, 0.2), (s * 0.12, -0.365, 0.165), (s * 0.23, -0.315, 0.2), (s * 0.28, -0.265, 0.27)], 0.052, WALNUT, r2=0.012, smooth_path=4, sides=8)
            box((0.13, 0.04, 0.04), (s * 0.145, -0.335, 0.435), WALNUT, rot=(0, s * -10, 0), bevel=0.012)
        ball(0.05, (0, -0.36, 0.255), IVORY_D, detail=2)
        ring(0.33, 0.055, (0, 0, 0.51), IVORY, sides=22, tube_sides=8)
        crown((0, 0.0, 0.52), 0.335)
        ball(0.27, (0, 0, 0.58), VELVET, scale=(1, 1, 0.75), detail=3)
        box((0.05, 0.05, 0.17), (0, 0, 0.76), GOLD, base=True, bevel=0.012)
        box((0.14, 0.05, 0.05), (0, 0, 0.86), GOLD, bevel=0.012)
    with piece("body"):
        # the body is the foot of a chess king
        lathe([(0, 0), (0.33, 0), (0.355, 0.03), (0.355, 0.1), (0.31, 0.14), (0.31, 0.175), (0.265, 0.22), (0.21, 0.42), (0.195, 0.58), (0, 0.6)], m=IVORY, sides=28)
        ring(0.315, 0.028, (0, 0, 0.155), GOLD, sides=26, tube_sides=6)
        cape(VELVET, top=0.6, length=0.56, width=0.62, flare=1.5, back=0.285, wrap=0.6)
        # ermine collar with dark tips
        ring(0.27, 0.075, (0, 0.035, 0.53), IVORY, flat=0.75, scale=(1, 0.95, 1), rot=(6, 0, 0), sides=22, tube_sides=8)
        for i in range(9):
            a = math.radians(-50 + i * 35)
            ball(0.022, (0.325 * math.cos(a), 0.035 + 0.31 * math.sin(a), 0.54), INK, scale=(0.8, 0.8, 1.5), detail=1)
        scarf(R=0.24, z=0.63, r=0.085, tail_y=-0.29, tail_len=0.27)
    hands(IVORY)
    feet(EBONY, sole=GOLD_D)


def royal_body(cloak):
    """The foot of a chess piece with a cloak and an ermine collar, as the king has it."""
    lathe([(0, 0), (0.33, 0), (0.355, 0.03), (0.355, 0.1), (0.31, 0.14), (0.31, 0.175), (0.265, 0.22), (0.21, 0.42), (0.195, 0.58), (0, 0.6)], m=IVORY, sides=28)
    ring(0.315, 0.028, (0, 0, 0.155), GOLD, sides=26, tube_sides=6)
    cape(cloak, top=0.6, length=0.56, width=0.62, flare=1.5, back=0.285, wrap=0.6)
    ring(0.27, 0.075, (0, 0.035, 0.53), IVORY, flat=0.75, scale=(1, 0.95, 1), rot=(6, 0, 0), sides=22, tube_sides=8)
    scarf(R=0.24, z=0.63, r=0.085, tail_y=-0.29, tail_len=0.27)


@model
def worker_2():
    """The queen: a tall coronet, lashes and a blue cloak."""
    with piece("head"):
        blob((0.7, 0.66, 0.62), (0, 0, 0), IVORY, power=2.5, base=True, detail=26, taper=0.95)
        dot_eyes(y=-0.318, z=0.33)
        for s_ in (-1, 1):
            for k in range(2):
                tube([(s_ * (0.185 + k * 0.02), -0.315, 0.385 - k * 0.04), (s_ * (0.25 + k * 0.02), -0.3, 0.425 - k * 0.055)], 0.014, INK, sides=5, r2=0.005)
            ball(0.05, (s_ * 0.225, -0.275, 0.2), mat("#eeb3a4", rough=0.7), scale=(1.2, 0.35, 0.8), detail=2)
        smile(y=-0.325, z=0.17, w=0.055)
        ring(0.315, 0.05, (0, 0, 0.52), IVORY, sides=22, tube_sides=8)
        crown((0, 0, 0.53), 0.33, jewel=ROYAL, points=9)
        lathe([(0, 0), (0.29, 0), (0.24, 0.16), (0.1, 0.24), (0, 0.25)], (0, 0, 0.56), ROYAL, sides=22)
        ball(0.075, (0, 0, 0.86), GOLD, detail=3)
    with piece("body"):
        royal_body(ROYAL)
    hands(IVORY)
    feet(EBONY, sole=GOLD_D)


@model
def worker_3():
    """The bishop: a mitre with its cut, round glasses and a green cloak."""
    with piece("head"):
        blob((0.7, 0.66, 0.6), (0, 0, 0), IVORY, power=2.6, base=True, detail=26, taper=0.96)
        dot_eyes(y=-0.322, z=0.32)
        for s_ in (-1, 1):
            ring(0.095, 0.014, (s_ * 0.145, -0.345, 0.32), GOLD, rot=(90, 0, s_ * 10), sides=18, tube_sides=5)
        box((0.09, 0.02, 0.018), (0, -0.36, 0.335), GOLD, bevel=0)
        smile(y=-0.33, z=0.15, w=0.05)
        ring(0.315, 0.055, (0, 0, 0.49), GOLD, sides=22, tube_sides=8)
        # the mitre with the slanted cut that every bishop has
        lathe([(0, 0), (0.29, 0), (0.315, 0.1), (0.3, 0.22), (0.23, 0.37), (0.12, 0.47), (0, 0.5)], (0, 0, 0.5), IVORY, sides=26, smooth=70)
        with place((0.13, -0.08, 0.83), (0, 38, -30)):
            box((0.05, 0.5, 0.26), (0, 0, 0), VELVET, bevel=0.012)
        ball(0.065, (0, 0, 1.03), GOLD, detail=3)
    with piece("body"):
        royal_body(FELT)
    hands(IVORY)
    feet(EBONY, sole=GOLD_D)


@model
def helper():
    with piece("head", True):
        ball(0.37, (0, 0, 0.33), IVORY, detail=4)
        dot_eyes(y=-0.345, z=0.37, gap=0.13, r=0.046)
        smile(y=-0.362, z=0.24, w=0.055)
    with piece("body", True):
        lathe([(0, 0), (0.38, 0), (0.41, 0.035), (0.41, 0.11), (0.35, 0.16), (0.35, 0.2), (0.28, 0.25), (0.19, 0.42), (0.165, 0.6), (0, 0.62)], m=IVORY, sides=26)
        lathe([(0, 0.6), (0.24, 0.6), (0.27, 0.635), (0.24, 0.68), (0, 0.68)], m=IVORY_D, sides=24)
        scarf(R=0.215, z=0.55, r=0.09, tail_y=-0.275, tail_len=0.27)
    hands(IVORY, helper=True)
    feet(IVORY_D, helper=True)


# --- small things around -------------------------------------------------------------------------

@model
def topiary():
    """A hedge cut like a pawn in a golden pot."""
    lathe([(0, 0), (0.24, 0), (0.26, 0.05), (0.22, 0.1), (0.36, 0.42), (0.4, 0.44), (0.4, 0.52), (0.33, 0.52), (0.31, 0.46), (0, 0.46)], m=EBONY, sides=8, smooth=10)
    ring(0.385, 0.03, (0, 0, 0.48), GOLD, sides=8, tube_sides=6)
    cyl(0.31, 0.03, (0, 0, 0.45), SOIL, bevel=0, sides=8)
    cyl(0.05, 0.2, (0, 0, 0.46), WALNUT, sides=8, bevel=0)
    rock((0.86, 0.86, 0.46), (0, 0, 0.6), LEAF_D, seed=1, rough=0.1, detail=3)
    rock((0.52, 0.52, 0.6), (0, 0, 0.88), LEAF, seed=2, rough=0.08, detail=3)
    rock((0.72, 0.72, 0.2), (0, 0, 1.33), LEAF_D, seed=3, rough=0.08, detail=3)
    rock((0.62, 0.62, 0.62), (0, 0, 1.42), LEAF, seed=4, rough=0.08, detail=3)


@model
def candles():
    """A tall golden candle stand."""
    lathe([(0, 0), (0.26, 0), (0.28, 0.04), (0.2, 0.09), (0.06, 0.16), (0.045, 0.5), (0.08, 0.6), (0.045, 0.7), (0.045, 1.35), (0.09, 1.42), (0, 1.42)], m=GOLD, sides=16)
    tube([(-0.36, 0, 1.52), (-0.28, 0, 1.3), (0, 0, 1.25), (0.28, 0, 1.3), (0.36, 0, 1.52)], 0.032, GOLD, smooth_path=4, sides=8)
    for x, z in ((-0.36, 1.52), (0, 1.42), (0.36, 1.52)):
        cyl(0.09, 0.04, (x, 0, z), GOLD_D, sides=14, r2=0.11)
        cyl(0.05, 0.24, (x, 0, z + 0.04), IVORY, sides=12, bevel=0.012)
        ball(0.045, (x, 0, z + 0.36), FLAME, scale=(0.8, 0.8, 1.7), detail=2)
    light((0, -0.5, 1.8), "#ffb557", 0.75, 3.6)


@model
def books():
    rnd = random.Random(8)
    z = 0
    for i, m in enumerate((VELVET, MAPLE, FELT, EBONY)):
        h = [0.12, 0.09, 0.11, 0.08][i]
        with place((rnd.uniform(-0.03, 0.03), 0, z), (0, 0, rnd.uniform(-20, 20))):
            box((0.62 - i * 0.05, 0.46 - i * 0.03, h), (0, 0, 0), m, base=True, bevel=0.015)
            box((0.58 - i * 0.05, 0.44 - i * 0.03, h * 0.66), (0.03, -0.015, h * 0.17), IVORY, base=True, bevel=0.004)
        z += h
    small(knight, (0, 0, z), 0.34, False, 30)


build(os.path.join(HERE, "..", "models"))
