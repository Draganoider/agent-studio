"""The plain theme: every project uses it until it has a room of its own."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "kit", "blender"))
from studio_kit import *

reset()

OAK = mat("#c98f5a", rough=0.7)
OAK_D = mat("#a86f43", rough=0.75)
OAK_L = mat("#ddae78", rough=0.7)
CREAM = mat("#f1e7d6", rough=0.8)
DARK = mat("#3b3b48", rough=0.6)
GREY = mat("#6d6f7e", rough=0.6)
STEEL = mat("#a9adb8", rough=0.45, metal=0.3)
LEAF = mat("#5fae4e", rough=0.8)
LEAF_D = mat("#3f8a44", rough=0.8)
SOIL = mat("#4b3328", rough=0.95)
CLAY = mat("#d67f4e", rough=0.8)
PROJECT = mat("#7aa7ff", rough=0.75, name="project")
PROJECT_D = mat("#5f86d0", rough=0.8, name="project_dark")
SCREEN = mat("#0c1622", rough=0.4, name="screen")
WHITE = mat("#fbf8f2", rough=0.6)
BULB = mat("#ffd9a0", glow=3.0)
SKIN = mat("#f4b183", rough=0.75)
HAIR = mat("#5a3a2b", rough=0.85)
HAIR_D = mat("#2f2838", rough=0.85)
HAIR_L = mat("#e0a94f", rough=0.85)
HAIR_R = mat("#b5532c", rough=0.85)
SKIN_D = mat("#8e5636", rough=0.75)
SKIN_L = mat("#f8c7a0", rough=0.75)
SKIN_M = mat("#dd9563", rough=0.75)
SHOE = mat("#e6d9c6", rough=0.8)
JEANS = mat("#4d5f96", rough=0.85)
JEANS_D = mat("#3f4f80", rough=0.85)


def leafy(at, size=1.0, pot=CLAY, n=9, seed=1, lean=0.55):
    rnd = random.Random(seed)
    with place(at, scale=size):
        lathe([(0, 0), (0.15, 0), (0.19, 0.24), (0.215, 0.25), (0.215, 0.31), (0.175, 0.31), (0.165, 0.27), (0, 0.27)], m=pot, sides=16)
        cyl(0.16, 0.02, (0, 0, 0.265), SOIL, bevel=0, sides=14)
        for i in range(n):
            a = 360 / n * i + rnd.uniform(-18, 18)
            tilt = (18 + 50 * (i % 3) / 2) * lean / 0.55
            ln = rnd.uniform(0.34, 0.5) * (1.15 if i % 3 == 0 else 0.9)
            with place((0, 0, 0.27), (0, 0, a)):
                with place((0, 0, 0), (tilt, 0, 0)):
                    ball(0.5, (0, 0, ln * 0.62), LEAF if i % 2 else LEAF_D, scale=(0.2, 0.07, ln * 1.15), detail=2)


@model
def desk():
    box((1.85, 0.92, 0.075), (0, 0, 0.7025), OAK, bevel=0.025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box((0.09, 0.09, 0.67), (sx * 0.82, sy * 0.36, 0), OAK_D, base=True, bevel=0.015)
    box((0.5, 0.62, 0.42), (0.52, 0.06, 0.45), OAK_L, bevel=0.02)
    for i in range(2):
        box((0.42, 0.03, 0.16), (0.52, -0.26, 0.56 - i * 0.2), OAK, bevel=0.012)
        ball(0.022, (0.52, -0.285, 0.56 - i * 0.2), DARK, detail=1)
    # monitor
    cyl(0.17, 0.025, (0, 0.2, 0.74), DARK, bevel=0.01)
    box((0.07, 0.05, 0.3), (0, 0.25, 0.74), DARK, base=True, bevel=0.015)
    with place((0, 0.2, 0), (0, 0, VIEW)):
        box((1.0, 0.075, 0.62), (0, 0, 1.24), DARK, bevel=0.03)
        with node("screen", (0, -0.042, 1.245)):
            quad(0.91, 0.52, (0, -0.042, 1.245), SCREEN)
    # keyboard, mouse, mug, notes
    box((0.56, 0.2, 0.03), (0, -0.24, 0.755), GREY, bevel=0.012)
    for r in range(3):
        box((0.5, 0.045, 0.02), (0, -0.3 + r * 0.06, 0.775), CREAM, bevel=0.006)
    ball(0.045, (0.4, -0.24, 0.755), CREAM, scale=(0.8, 1.2, 0.6), detail=2)
    cyl(0.055, 0.11, (-0.55, -0.18, 0.74), PROJECT, sides=16, bevel=0.012)
    ring(0.035, 0.012, (-0.62, -0.18, 0.795), PROJECT, rot=(90, 0, 0), sides=12, tube_sides=6)
    box((0.24, 0.3, 0.02), (-0.62, 0.17, 0.752), WHITE, rot=(0, 0, 12), bevel=0.004)
    box((0.22, 0.28, 0.02), (-0.61, 0.18, 0.77), CREAM, rot=(0, 0, -5), bevel=0.004)
    leafy((0.72, 0.22, 0.74), 0.5, pot=CREAM, n=7, seed=3)


@model
def chair():
    ring(0.27, 0.03, (0, 0, 0.04), DARK, flat=0.8, sides=20, tube_sides=6)
    cyl(0.04, 0.38, (0, 0, 0.03), STEEL, sides=10)
    for a in range(5):
        with place(rot=(0, 0, a * 72)):
            box((0.05, 0.28, 0.035), (0, 0.13, 0.05), DARK, bevel=0.01)
    blob((0.6, 0.56, 0.13), (0, 0, 0.395), PROJECT, power=5, detail=20)
    box((0.07, 0.06, 0.3), (0, 0.27, 0.42), DARK, base=True, bevel=0.015, rot=(-6, 0, 0))
    blob((0.56, 0.13, 0.5), (0, 0.31, 0.82), PROJECT, power=4.5, detail=20, rot=(-6, 0, 0))


@model
def helper_desk():
    box((0.78, 0.44, 0.045), (0, 0.2, 0.4175), OAK_L, bevel=0.015)
    for sx in (-1, 1):
        box((0.05, 0.36, 0.4), (sx * 0.32, 0.2, 0), OAK, base=True, bevel=0.012, taper=0.85)
    box((0.42, 0.26, 0.018), (0, 0.13, 0.448), GREY, bevel=0.006)
    with place((0, 0.27, 0.455), (0, 0, VIEW)), place((0, 0, 0), (-14, 0, 0)):
        box((0.44, 0.02, 0.29), (0, 0, 0.145), DARK, bevel=0.01)
        with node("screen", (0, -0.012, 0.145)):
            quad(0.39, 0.24, (0, -0.0125, 0.145), SCREEN)
    cyl(0.22, 0.07, (0, -0.36, 0.2), PROJECT, sides=20, bevel=0.03)
    cyl(0.17, 0.2, (0, -0.36, 0), PROJECT_D, sides=18, r2=0.13, bevel=0.015)


@model
def cabinet():
    box((1.3, 0.62, 1.62), (0, 0.06, 0.06), GREY, base=True, bevel=0.035)
    box((1.2, 0.52, 0.08), (0, 0.06, 0), DARK, base=True, bevel=0.01)
    for sx in (-1, 1):
        for i in range(3):
            if sx == 1 and i == 1:
                continue
            z = 0.36 + i * 0.5
            box((0.57, 0.05, 0.42), (sx * 0.31, -0.25, z), STEEL, bevel=0.02)
            box((0.2, 0.05, 0.035), (sx * 0.31, -0.295, z + 0.09), DARK, bevel=0.012)
            box((0.14, 0.012, 0.07), (sx * 0.31, -0.28, z - 0.05), CREAM, bevel=0.004)
    with node("drawer", (0.31, -0.25, 0.86)):
        box((0.57, 0.05, 0.42), (0.31, -0.25, 0.86), STEEL, bevel=0.02)
        box((0.2, 0.05, 0.035), (0.31, -0.295, 0.95), DARK, bevel=0.012)
        box((0.14, 0.012, 0.07), (0.31, -0.28, 0.81), CREAM, bevel=0.004)
        box((0.5, 0.48, 0.3), (0.31, 0.01, 0.83), DARK, bevel=0.01)
        for k in range(6):
            box((0.42, 0.02, 0.3), (0.31, -0.16 + k * 0.07, 0.9), [WHITE, PROJECT, CREAM][k % 3], bevel=0.004, rot=(-8, 0, 0))
    for i, c in enumerate((PROJECT, CREAM, OAK, PROJECT_D, WHITE)):
        box((0.09, 0.32, 0.36 + 0.03 * (i % 2)), (-0.45 + i * 0.105, 0.05, 1.68), c, base=True, bevel=0.012)
    leafy((0.36, 0.08, 1.68), 0.75, n=9, seed=5)


@model
def machine():
    # a chunky generator: body, gear, glowing tube and a lever
    box((1.45, 0.85, 0.16), (-0.05, 0.02, 0), DARK, base=True, bevel=0.03)
    box((1.25, 0.7, 0.72), (-0.1, 0.04, 0.16), GREY, base=True, bevel=0.05)
    # low and wide on purpose: with one tall lamp on top it looked like a person from far away
    box((1.0, 0.62, 0.12), (-0.2, 0.06, 0.88), PROJECT, base=True, bevel=0.03)
    for i in range(3):
        x = -0.54 + i * 0.31
        cyl(0.13, 0.06, (x, 0.02, 1.0), DARK, bevel=0.01, sides=14)
        cyl(0.095, 0.2, (x, 0.02, 1.05), mat("#ffc46b", glow=1.6), bevel=0.01, sides=14)
        ball(0.095, (x, 0.02, 1.25), mat("#ffc46b", glow=1.6), detail=2)
    tube([(-0.62, 0.3, 0.9), (-0.62, 0.32, 1.42), (0.28, 0.32, 1.42), (0.28, 0.3, 0.8)], 0.05, STEEL, smooth_path=3)
    with node("roll_gear", (-0.36, -0.34, 0.52)):
        with place((-0.36, -0.36, 0.52), (90, 0, 0)):
            cyl(0.2, 0.07, (0, 0, -0.03), OAK, bevel=0.012, sides=20)
            for a in range(8):
                with place(rot=(0, 0, a * 45)):
                    box((0.09, 0.09, 0.07), (0.215, 0, 0.005), OAK, bevel=0.012)
            cyl(0.07, 0.1, (0, 0, -0.03), DARK, bevel=0.01, sides=14)
    for i in range(3):
        ball(0.035, (0.12 + i * 0.14, -0.32, 0.72), mat(["#7be08a", "#ffd166", "#ff7a6b"][i], glow=1.4), detail=2)
    box((0.42, 0.03, 0.2), (0.26, -0.315, 0.42), DARK, bevel=0.015)
    for i in range(4):
        box((0.34, 0.02, 0.018), (0.26, -0.333, 0.36 + i * 0.04), STEEL, bevel=0)
    box((0.26, 0.4, 0.12), (0.55, -0.2, 0.78), DARK, base=False, bevel=0.03)
    box((0.3, 0.5, 0.7), (0.55, -0.13, 0.12), STEEL, base=True, bevel=0.03)
    with node("lever", (0.55, -0.35, 0.85)):
        cyl(0.065, 0.16, (0.55, -0.35, 0.85), DARK, rot=(0, 90, 0), base=False, sides=14)
        cyl(0.032, 0.46, (0.55, -0.35, 0.85), STEEL, sides=10, bevel=0)
        ball(0.085, (0.55, -0.35, 1.35), mat("#ff5b45", rough=0.45), detail=3)
    light((-0.3, -0.3, 1.3), "#ffb45e", 0.6, 2.2)


@model
def whiteboard():
    for sx in (-1, 1):
        box((0.07, 0.07, 1.95), (sx * 1.05, 0.05, 0.08), STEEL, base=True, bevel=0.015)
        box((0.09, 0.66, 0.07), (sx * 1.05, 0.02, 0.09), STEEL, bevel=0.02)
        for sy in (-1, 1):
            ball(0.05, (sx * 1.05, 0.02 + sy * 0.29, 0.05), DARK, detail=2)
    box((2.3, 0.07, 1.32), (0, 0, 1.42), GREY, bevel=0.03)
    with node("board", (0, -0.04, 1.42)):
        quad(2.14, 1.16, (0, -0.041, 1.42), mat("#fdfaf3", rough=0.45, name="board"))
    box((1.5, 0.13, 0.04), (0, -0.08, 0.76), STEEL, bevel=0.012)
    for i, c in enumerate(("#ff7a4d", "#2aa99b", "#3b3b48")):
        cyl(0.018, 0.14, (-0.5 + i * 0.2, -0.09, 0.8), mat(c), rot=(0, 90, 0), sides=10, bevel=0.005)
    box((0.2, 0.07, 0.06), (0.42, -0.09, 0.81), DARK, bevel=0.012)


@model
def sofa():
    blob((2.5, 1.05, 0.34), (0, 0.02, 0.1), PROJECT_D, power=7, base=True, detail=24)
    for sx in (-1, 1):
        blob((1.0, 0.82, 0.2), (sx * 0.5, -0.08, 0.4), PROJECT, power=5.5, detail=22)
        blob((0.34, 1.02, 0.62), (sx * 1.18, 0.0, 0.1), PROJECT, power=5, base=True, detail=20)
        for sy in (-1, 1):
            cyl(0.05, 0.12, (sx * 1.1, sy * 0.38, 0), OAK_D, r2=0.06, sides=10, bevel=0.01)
        blob((1.02, 0.3, 0.68), (sx * 0.5, 0.4, 0.7), PROJECT, power=4.5, detail=22, rot=(-8, 0, 0))
    blob((0.46, 0.18, 0.4), (0.78, 0.12, 0.62), mat("#ffc95c"), power=4, rot=(-20, 0, -18), detail=16)


@model
def prop():
    """Toy blocks with the project's initial, and a giant desk lamp shining on them."""
    def block(s, at, r, a, b):
        with place(at, (0, 0, r)):
            box((s, s, s), (0, 0, 0), a, base=True, bevel=0.07, seg=3)
            for k in range(4):
                with place((0, 0, s / 2), (0, 0, k * 90)):
                    box((s * 0.78, 0.03, s * 0.78), (0, -s / 2 - 0.005, 0), b, bevel=0.012)
                    if k == 0:
                        with node("initial", (0, -s / 2 - 0.022, 0)):
                            quad(s * 0.7, s * 0.7, (0, -s / 2 - 0.024, 0), mat("#ffffff", name="initial"))
                    else:
                        ball(s * 0.2, (0, -s / 2 - 0.02, 0), a, scale=(1, 0.12, 1), detail=2)
    block(1.35, (0.55, 0.1, 0), -14, OAK_L, CREAM)
    with place((-0.85, -0.25, 0), (0, 0, 20)):
        box((0.95, 0.95, 0.95), (0, 0, 0), PROJECT, base=True, bevel=0.06, seg=3)
        for k in range(4):
            with place((0, 0, 0.475), (0, 0, k * 90)):
                box((0.72, 0.03, 0.72), (0, -0.48, 0), CREAM, bevel=0.012)
                prism([(0.2 * math.cos(pi / 2 + i * pi / 5) * (1 if i % 2 == 0 else 0.45), 0.2 * math.sin(pi / 2 + i * pi / 5) * (1 if i % 2 == 0 else 0.45)) for i in range(10)], 0.03, (0, -0.5, 0), PROJECT, bevel=0.005)
    with place((0.42, 0.12, 1.35), (0, 0, 28)):
        box((0.82, 0.82, 0.82), (0, 0, 0), PROJECT_D, base=True, bevel=0.055, seg=3)
        for k in range(4):
            with place((0, 0, 0.41), (0, 0, k * 90)):
                box((0.62, 0.03, 0.62), (0, -0.415, 0), WHITE, bevel=0.01)
                prism([(0.2 * math.sin(t) ** 3, 0.0125 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + 0.02) for t in [i * 2 * pi / 20 for i in range(20)]], 0.03, (0, -0.435, 0), PROJECT_D, bevel=0.005)
    # the lamp
    with place((-1.15, 0.75, 0)):
        cyl(0.5, 0.12, (0, 0, 0), DARK, bevel=0.04, sides=28)
        tube([(0, 0, 0.1), (-0.25, 0.1, 1.55)], 0.055, STEEL)
        ball(0.12, (-0.25, 0.1, 1.55), DARK, detail=2)
        tube([(-0.25, 0.1, 1.55), (0.45, -0.3, 2.75)], 0.055, STEEL)
        ball(0.12, (0.45, -0.3, 2.75), DARK, detail=2)
        with place((0.62, -0.42, 2.72), (32, 26, 0)):
            lathe([(0.13, 0.22), (0.16, 0.2), (0.5, -0.32), (0.46, -0.32), (0.12, 0.14), (0, 0.14)], m=PROJECT, sides=28)
            ball(0.17, (0, 0, -0.14), BULB, detail=3)
            light((0, 0, -0.4), "#ffcf8f", 1.5, 4.5)


def tree(stage):
    """A little tree that grows from a seed to full bloom."""
    cyl(1.05, 0.34, (0, 0, 0), OAK, r2=1.12, bevel=0.05, sides=12, smooth=20)
    ring(1.08, 0.055, (0, 0, 0.34), OAK_D, flat=0.8, sides=12, tube_sides=6)
    ring(1.075, 0.03, (0, 0, 0.13), DARK, flat=1.2, sides=12, tube_sides=6)
    ball(1.0, (0, 0, 0.27), SOIL, scale=(1, 1, 0.12), detail=3)
    rnd = random.Random(4)
    for i in range(5):
        a = rnd.uniform(0, 2 * pi)
        rock((0.2, 0.16, 0.13), (0.72 * math.cos(a), 0.72 * math.sin(a), 0.32), STEEL, seed=i, detail=1)
    green = [mat("#7cc95a", rough=0.85), mat("#5fb04e", rough=0.85), mat("#8fd668", rough=0.85)]
    trunk = mat("#8a5c3c", rough=0.9)
    if stage == 1:
        tube([(0, 0, 0.32), (0.02, 0, 0.5), (0, 0, 0.62)], 0.03, green[1], smooth_path=3)
        for s in (-1, 1):
            ball(0.12, (s * 0.12, 0, 0.68), green[0], scale=(1.1, 0.6, 0.3), rot=(0, s * -28, 0), detail=2)
        return
    # Broad rather than tall: the agent at the machine stands right behind it.
    h = {2: 0.55, 3: 0.8, 4: 0.95, 5: 1.1}[stage]
    r = {2: 0.05, 3: 0.09, 4: 0.13, 5: 0.17}[stage]
    top = (0.12 * h, 0, 0.3 + h)
    tube([(0, 0, 0.25), (-0.08 * h, 0.03, 0.3 + h * 0.45), top], r, trunk, r2=r * 0.55, smooth_path=4)
    crowns = {2: [(0, 0, 0, 0.3)], 3: [(0, 0, 0, 0.5), (-0.4, 0.1, -0.25, 0.33)], 4: [(0, 0, 0.05, 0.62), (-0.58, 0.05, -0.3, 0.42), (0.5, -0.15, -0.28, 0.4)], 5: [(0, 0, 0.12, 0.78), (-0.72, 0.05, -0.3, 0.52), (0.66, -0.18, -0.26, 0.5), (0.1, -0.5, -0.4, 0.4), (0, 0.5, -0.3, 0.5)]}[stage]
    crowns = [(x * 0.95, y * 0.95, z * 0.8, s * 0.82) for x, y, z, s in crowns]
    for i, (x, y, z, s) in enumerate(crowns):
        c = (top[0] + x, top[1] + y, top[2] + z)
        if i:
            tube([(0.0, 0, 0.3 + h * 0.6), c], r * 0.5, trunk, r2=r * 0.3)
        rock((s * 2, s * 2, s * 1.65), c, green[i % 3], seed=i + 2, rough=0.12, detail=3, base=False)
    if stage == 5:
        pink = mat("#ff9fb8", rough=0.8)
        for i in range(26):
            x, y, z, s = crowns[i % 5]
            d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 0.6), rnd.uniform(-0.2, 1))).normalized() * s * 1.0
            ball(0.065, (top[0] + x + d.x, top[1] + y + d.y, top[2] + z + d.z * 0.85), pink, detail=1)
        for i in range(12):
            a = rnd.uniform(0, 2 * pi)
            ball(0.045, (0.8 * math.cos(a) * rnd.uniform(0.3, 1), 0.8 * math.sin(a) * rnd.uniform(0.3, 1), 0.39), pink, scale=(1, 1, 0.4), detail=1)


for _i in range(1, 6):
    def _make(i=_i):
        tree(i)
    _make.__name__ = f"special_{_i}"
    model(_make)


def person(skin, hair):
    """A worker in a hoodie of the project's colour, so that agents can be told apart in the lounge."""
    with piece("head"):
        blob((0.74, 0.7, 0.64), (0, 0, 0), skin, power=2.9, base=True, detail=26, taper=0.97)
        for s in (-1, 1):
            ball(0.085, (s * 0.37, 0.0, 0.27), skin, scale=(0.6, 0.9, 1.1), detail=2)
        dot_eyes(y=-0.342, z=0.3)
        smile(y=-0.345, z=0.175)
        hair()
    with piece("body"):
        blob((0.6, 0.5, 0.62), (0, 0, 0), PROJECT_D, power=3.2, base=True, detail=24, taper=0.72, taper_y=0.78)
        ring(0.265, 0.045, (0, 0, 0.045), JEANS, flat=1.3, scale=(1, 0.84, 1), sides=22, tube_sides=8)
        box((0.32, 0.05, 0.17), (0, -0.235, 0.2), PROJECT, bevel=0.025, rot=(-7, 0, 0))
        for s in (-1, 1):
            tube([(s * 0.07, -0.225, 0.52), (s * 0.075, -0.25, 0.38)], 0.016, CREAM, sides=8)
        ring(0.21, 0.09, (0, 0.05, 0.55), PROJECT, flat=0.8, scale=(1, 0.95, 1), rot=(8, 0, 0), sides=18, tube_sides=8)
        scarf(R=0.225, z=0.615, r=0.07, tail_y=-0.262)
    hands(skin)
    feet(SHOE)


def tuft(x, y, z, s, rot, m):
    rock((s, s * 0.8, s * 0.62), (x, y, z), m, seed=x * 9 + 3, rough=0.08, rot=rot, detail=2, base=False)


def cap_of_hair(m, back=0.14):
    blob((0.8, 0.72, 0.4), (0, 0.045, 0.36), m, power=2.8, base=True, detail=22, taper=0.9)
    blob((0.76, 0.3, 0.58 - back), (0, 0.24, back), m, power=3, base=True, detail=18)


@model
def worker():
    def curls():
        cap_of_hair(HAIR)
        for x, y, z, r, s in ((-0.24, -0.27, 0.56, (12, 22, 25), 0.3), (0.02, -0.32, 0.6, (18, -8, -8), 0.34), (0.25, -0.24, 0.57, (10, -30, -30), 0.28), (-0.1, 0.0, 0.74, (-10, 25, 10), 0.32), (0.18, 0.06, 0.73, (0, -28, 0), 0.3), (0, 0.27, 0.62, (-25, 5, 0), 0.34)):
            tuft(x, y, z, s, r, HAIR)
    person(SKIN, curls)


@model
def worker_2():
    def bun():
        cap_of_hair(HAIR_D, 0.2)
        # a parted fringe, a high bun with a ribbon in the project's colour
        for s in (-1, 1):
            blob((0.42, 0.2, 0.2), (s * 0.19, -0.27, 0.5), HAIR_D, rot=(14, s * 24, s * -10), power=2.6, detail=14)
        ball(0.2, (0, 0.1, 0.92), HAIR_D, scale=(1.05, 1, 0.92), detail=3)
        ring(0.13, 0.05, (0, 0.09, 0.78), PROJECT, sides=18, tube_sides=8)
    person(SKIN_D, bun)


@model
def worker_3():
    def bob():
        # hair down to the chin, with a straight fringe
        blob((0.86, 0.74, 0.42), (0, 0.045, 0.37), HAIR_L, power=2.7, base=True, detail=22, taper=0.9)
        blob((0.84, 0.36, 0.7), (0, 0.24, 0.0), HAIR_L, power=3.4, base=True, detail=20, taper=0.94)
        for s in (-1, 1):
            blob((0.17, 0.42, 0.56), (s * 0.375, 0.02, 0.06), HAIR_L, power=3, base=True, detail=14, rot=(0, s * -4, 0))
        blob((0.66, 0.16, 0.2), (0, -0.31, 0.46), HAIR_L, power=3.6, base=True, detail=16, rot=(8, 0, 0))
    person(SKIN_L, bob)


@model
def worker_4():
    def swept():
        cap_of_hair(HAIR_R)
        # one big wave to the side
        for x, y, z, s, r in ((-0.22, -0.26, 0.6, 0.34, (10, 28, 10)), (0.03, -0.27, 0.7, 0.42, (6, 16, -4)), (0.27, -0.18, 0.72, 0.34, (0, -8, -20)), (0.08, 0.05, 0.78, 0.4, (-12, 8, 0)), (0.0, 0.28, 0.62, 0.36, (-25, 0, 0))):
            tuft(x, y, z, s, r, HAIR_R)
    person(SKIN_M, swept)


@model
def helper():
    with piece("head", True):
        blob((0.74, 0.7, 0.62), (0, 0, 0), SKIN, power=2.9, base=True, detail=22, taper=0.97)
        dot_eyes(y=-0.342, z=0.29)
        smile(y=-0.345, z=0.165)
        # a round beanie with a bobble
        blob((0.82, 0.78, 0.36), (0, 0.01, 0.36), PROJECT, power=2.6, base=True, detail=20, taper=0.8)
        ring(0.375, 0.065, (0, 0.01, 0.39), PROJECT_D, flat=1.0, scale=(1, 0.95, 1), sides=22, tube_sides=8)
        ball(0.12, (0, 0.01, 0.77), CREAM, detail=2, flat=True)
    with piece("body", True):
        blob((0.58, 0.48, 0.62), (0, 0, 0), CREAM, power=3, base=True, detail=20, taper=0.7)
        box((0.24, 0.04, 0.16), (0, -0.235, 0.2), PROJECT, bevel=0.02, rot=(-7, 0, 0))
        scarf(R=0.22, z=0.6, r=0.075, tail_y=-0.26)
    hands(SKIN, helper=True)
    feet(SHOE, helper=True)


@model
def planter():
    lathe([(0, 0), (0.28, 0), (0.36, 0.5), (0.41, 0.52), (0.41, 0.62), (0.33, 0.62), (0.32, 0.56), (0, 0.56)], m=CREAM, sides=8, smooth=10)
    cyl(0.32, 0.03, (0, 0, 0.55), SOIL, bevel=0, sides=8)
    rnd = random.Random(2)
    for i in range(11):
        a = 360 / 11 * i + rnd.uniform(-14, 14)
        tilt = [12, 34, 58][i % 3]
        ln = [1.15, 1.0, 0.8][i % 3]
        with place((0, 0, 0.56), (0, 0, a)):
            with place(rot=(tilt, 0, 0)):
                ball(0.5, (0, 0, ln * 0.55), [LEAF, LEAF_D][i % 2], scale=(0.3, 0.09, ln * 1.1), detail=2)


@model
def boxes():
    card = mat("#c79a68", rough=0.95)
    tape = mat("#e6cfa4", rough=0.7)
    for (x, y, z, s, r) in ((0, 0, 0, 0.7, 8), (0.72, 0.12, 0, 0.55, -14), (0.05, 0.02, 0.62, 0.5, -20)):
        with place((x, y, z), (0, 0, r)):
            box((s, s * 0.9, s * 0.86), (0, 0, 0), card, base=True, bevel=0.02)
            box((0.09, s * 0.92, s * 0.88), (0, 0, -0.004), tape, base=True, bevel=0.012)


build(os.path.join(HERE, "..", "models"))
