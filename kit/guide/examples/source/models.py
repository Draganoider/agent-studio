"""Pairs of models for the guide's pictures: how it goes wrong, and how it is right."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.environ.get("AGENT_STUDIO_KIT") or os.path.join(HERE, "..", "..", "..", "blender"))
from studio_kit import *

reset()

WOOD = mat("#a86f43")
WOOD_L = mat("#cf9a62")
DARK = mat("#34323f")
STEEL = mat("#9aa2b5", rough=0.45, metal=0.3)
CREAM = mat("#f1e7d6")
RED = mat("#c8503f")
RED_D = mat("#93352f")
TEAL = mat("#3f8f86")
GOLD = mat("#f0b43c", rough=0.35, metal=0.5)
GLOW = mat("#ffd08a", glow=3)
SKIN = mat("#f4b183")
HAIR = mat("#5a3a2b")
BLUE = mat("#4d5f96")


# --- 1. thin or chunky: a telescope ---------------------------------------------------------------

@model
def thin_wrong():
    for a in range(3):
        with place((0, 0, 1.0), (0, 0, a * 120)):
            tube([(0, 0, 0), (0, -0.5, -1.0)], 0.012, STEEL)
    tube([(-0.55, 0, 0.85), (0.55, 0, 1.45)], 0.045, RED)
    tube([(0.55, 0, 1.45), (0.62, 0, 1.49)], 0.055, STEEL)
    tube([(-0.62, 0, 0.81), (-0.55, 0, 0.85)], 0.022, STEEL)
    for i in range(5):
        ball(0.012, (-0.3 + i * 0.12, -0.05, 0.98 + i * 0.065), GOLD)


@model
def thin_right():
    for a in range(3):
        with place((0, 0, 0.95), (0, 0, a * 120)):
            tube([(0, 0, 0), (0, -0.48, -0.93)], 0.055, WOOD, r2=0.075)
    ball(0.17, (0, 0, 0.97), DARK)
    with place((0, 0, 1.15), (0, -28, 0)):
        cyl(0.2, 0.75, (-0.45, 0, 0), RED, rot=(0, 90, 0), r2=0.23, bevel=0.03)
        cyl(0.27, 0.42, (0.3, 0, 0), RED_D, rot=(0, 90, 0), r2=0.31, bevel=0.03)
        cyl(0.32, 0.1, (0.7, 0, 0), GOLD, rot=(0, 90, 0), bevel=0.03)
        cyl(0.13, 0.25, (-0.7, 0, 0), GOLD, rot=(0, 90, 0), bevel=0.03)


# --- 2. sharp or soft edges: a radio --------------------------------------------------------------

def radio(bevel):
    b = lambda x: x if bevel else 0
    box((1.3, 0.5, 0.8), (0, 0, 0.1), TEAL, base=True, bevel=b(0.09), seg=3)
    box((1.14, 0.06, 0.62), (0, -0.24, 0.5), CREAM, bevel=b(0.04))
    cyl(0.22, 0.05, (-0.3, -0.25, 0.5), DARK, rot=(90, 0, 0), bevel=b(0.02))
    for i in range(2):
        cyl(0.08, 0.07, (0.15 + i * 0.26, -0.25, 0.36), GOLD, rot=(90, 0, 0), bevel=b(0.02))
    box((0.46, 0.05, 0.14), (0.28, -0.27, 0.62), GLOW, bevel=b(0.02))
    for s in (-1, 1):
        box((0.12, 0.4, 0.1), (s * 0.45, 0, 0), WOOD, base=True, bevel=b(0.02))
    if bevel:
        tube([(-0.45, 0, 0.88), (-0.35, 0, 1.08), (0.35, 0, 1.08), (0.45, 0, 0.88)], 0.045, WOOD, smooth_path=3)
    else:
        box((0.9, 0.05, 0.05), (0, 0, 1.08), WOOD, bevel=0)
        for s in (-1, 1):
            box((0.05, 0.05, 0.2), (s * 0.45, 0, 0.9), WOOD, base=True, bevel=0)


@model
def edges_wrong():
    radio(False)


@model
def edges_right():
    radio(True)


# --- 3. colours: a treasure chest -----------------------------------------------------------------

def chest(wood, dark, metal, inside, coin):
    box((1.3, 0.8, 0.6), (0, 0, 0), wood, base=True, bevel=0.04)
    with place((0, 0.4, 0.6), (-52, 0, 0)):
        prism([(-0.65, 0), (0.65, 0), (0.65, 0.1), (-0.65, 0.1)], 0.8, (0, -0.4, 0), dark, bevel=0.03)
        for x in (-0.45, 0.45):
            box((0.14, 0.84, 0.14), (x, -0.4, 0.05), metal, bevel=0.02)
    box((1.16, 0.66, 0.1), (0, 0, 0.56), inside, bevel=0.02)
    for x in (-0.45, 0.45):
        box((0.14, 0.84, 0.62), (x, 0, 0), metal, base=True, bevel=0.02)
    box((0.26, 0.08, 0.28), (0, -0.4, 0.42), metal, bevel=0.03)
    rnd = random.Random(3)
    for i in range(16):
        cyl(0.11, 0.045, (rnd.uniform(-0.42, 0.42), rnd.uniform(-0.22, 0.22), 0.6 + rnd.uniform(0, 0.1)), coin, rot=(rnd.uniform(-35, 35), rnd.uniform(-35, 35), 0), bevel=0.012)


@model
def colour_wrong():
    chest(mat("#ff0000"), mat("#00ff00"), mat("#0000ff"), mat("#000000"), mat("#ffff00", glow=5))


@model
def colour_right():
    chest(mat("#8d5b3a"), mat("#6b422c"), mat("#c98a2a", rough=0.4, metal=0.5), mat("#3a2338"), GOLD)


# --- 4. seen from above: a shop shelf -------------------------------------------------------------

def jars(y, z, seed):
    for i in range(4):
        c = [RED, TEAL, GOLD, CREAM][(i + seed) % 4]
        lathe([(0, 0), (0.12, 0), (0.15, 0.06), (0.15, 0.22), (0.1, 0.28), (0.1, 0.34), (0, 0.34)], (-0.54 + i * 0.36, y, z), c)


@model
def roof_wrong():
    for s in (-1, 1):
        box((0.1, 0.7, 1.9), (s * 0.8, 0, 0), WOOD, base=True)
    box((1.7, 0.08, 1.9), (0, 0.33, 0), WOOD, base=True)
    box((1.9, 0.9, 0.14), (0, 0, 1.9), WOOD, base=True)
    for i in range(3):
        box((1.6, 0.64, 0.07), (0, 0, 0.2 + i * 0.55), WOOD_L)
        jars(0, 0.24 + i * 0.55, i)


@model
def roof_right():
    for i in range(3):
        h = 0.35 + i * 0.42
        box((1.7, 0.46, h), (0, -0.42 + i * 0.44, 0), WOOD, base=True)
        box((1.76, 0.5, 0.07), (0, -0.43 + i * 0.44, h), WOOD_L, base=True)
        jars(-0.42 + i * 0.44, h + 0.07, i)
    box((1.76, 0.1, 1.5), (0, 0.74, 0), WOOD, base=True)


# --- 5. an agent's proportions --------------------------------------------------------------------

@model
def agent_wrong():
    blob((0.34, 0.32, 0.4), (0, 0, 1.22), SKIN, power=2.4, base=True)
    blob((0.38, 0.36, 0.2), (0, 0.02, 1.5), HAIR, power=2.4, base=True)
    for s in (-1, 1):
        ball(0.018, (s * 0.07, -0.16, 1.42), mat("#1b1b22"))
        tube([(s * 0.12, 0, 0.62), (s * 0.12, 0, 0.05)], 0.06, BLUE)
        tube([(s * 0.2, 0, 1.12), (s * 0.3, -0.02, 0.72)], 0.045, BLUE)
        ball(0.055, (s * 0.31, -0.03, 0.66), SKIN)
        ball(0.09, (s * 0.12, -0.05, 0.05), DARK, scale=(0.8, 1.4, 0.6))
    blob((0.4, 0.28, 0.62), (0, 0, 0.58), BLUE, power=4, base=True)
    ring(0.1, 0.02, (0, 0, 1.2), mat("#f07818"))


@model
def agent_right():
    with place((0, 0, 0.92)):
        blob((0.74, 0.7, 0.64), (0, 0, 0), SKIN, power=2.9, base=True, detail=26, taper=0.97)
        for s in (-1, 1):
            ball(0.042, (s * 0.145, -0.342, 0.3), mat("#1b1b22"), scale=(1, 0.55, 1.45))
        smile(y=-0.345, z=0.175)
        blob((0.8, 0.72, 0.4), (0, 0.045, 0.36), HAIR, power=2.8, base=True, detail=22, taper=0.9)
        for x, y, z, r, s in ((-0.24, -0.27, 0.56, (12, 22, 25), 0.3), (0.02, -0.32, 0.6, (18, -8, -8), 0.34), (0.25, -0.24, 0.57, (10, -30, -30), 0.28)):
            rock((s, s * 0.8, s * 0.62), (x, y, z), HAIR, seed=x * 9 + 3, rough=0.08, rot=r, base=False)
    with place((0, 0, 0.26)):
        blob((0.6, 0.5, 0.62), (0, 0, 0), BLUE, power=3.2, base=True, detail=24, taper=0.72, taper_y=0.78)
        scarf(R=0.225, z=0.615, r=0.075, tail_y=-0.262)
    for s in (-1, 1):
        ball(0.115, (s * 0.47, -0.04, 0.55), SKIN)
        ball(0.15, (s * 0.17, -0.05, 0.05), CREAM, scale=(0.82, 1.15, 0.95), squash=(0.33, 0.85))


build(os.path.join(HERE, "..", "models"))
