"""Agent Studio kit: helpers for building room models with Blender scripts.

Coordinates in this file are Blender's: x = right, y = away from the viewer, z = up.
The front of every model faces -y. See kit/guide/MODELS.md.
"""

import json
import math
import os
import random
import sys
from contextlib import contextmanager

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(KIT, "spec.json"), encoding="utf-8") as _f:
    SPEC = json.load(_f)

pi = math.pi
_stack = [Matrix.Identity(4)]
_current = []  # objects of the model that is being built
_node = [None]  # active named node, or None for the static part
_nodes = {}
_mats = {}


# --- colours and materials ---------------------------------------------------------------------

def srgb(value):
    """'#rrggbb' or a tuple of 0..1 sRGB values -> linear RGB."""
    if isinstance(value, str):
        v = value.lstrip("#")
        value = tuple(int(v[i : i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in value[:3])


def shade(color, amount):
    """Lighter (amount > 0) or darker (amount < 0) version of a '#rrggbb' colour."""
    v = color.lstrip("#")
    rgb = [int(v[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    target = 1.0 if amount > 0 else 0.0
    k = abs(amount)
    rgb = [c + (target - c) * k for c in rgb]
    return "#" + "".join(f"{round(c * 255):02x}" for c in rgb)


def mat(color, rough=0.75, metal=0.0, glow=0.0, alpha=1.0, name=None):
    """A flat matte material. The same arguments give the same material back.

    glow  - 0 is normal; 1 to 4 shines and gets a soft halo.
    alpha - below 1 is glass. Use it rarely: glass costs an extra draw per room.
    """
    key = (color, round(rough, 3), round(metal, 3), round(glow, 3), round(alpha, 3), name)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name or f"m_{color.lstrip('#')}_{len(_mats)}")
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    rgb = srgb(color)
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow > 0:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = glow
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    m.use_backface_culling = alpha >= 1
    _mats[key] = m
    return m


def accent():
    """The scarf material. The studio paints it orange for Claude Code and teal for Codex."""
    return mat("#f07818", rough=0.85, name="accent")


# --- placing things ----------------------------------------------------------------------------

def _matrix(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    if isinstance(scale, (int, float)):
        scale = (scale, scale, scale)
    r = Matrix.Rotation(math.radians(rot[2]), 4, "Z") @ Matrix.Rotation(math.radians(rot[1]), 4, "Y") @ Matrix.Rotation(math.radians(rot[0]), 4, "X")
    s = Matrix.Diagonal((*scale, 1))
    return Matrix.Translation(at) @ r @ s


# Degrees that a monitor turns to the agent's right, because the viewer looks from there:
# see to_viewer().
VIEW = 24


@contextmanager
def place(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Everything built inside the block is moved, rotated (degrees) and scaled together.

    rot turns around x first, then y, then z. Nest two of them for another order.
    """
    _stack.append(_stack[-1] @ _matrix(at, rot, scale))
    try:
        yield
    finally:
        _stack.pop()


@contextmanager
def to_viewer(x=0, y=0.2, by=VIEW):
    """Turns what is built inside around the point (x, y), towards the viewer. For monitors."""
    with place((x, y, 0), (0, 0, by)), place((-x, -y, 0)):
        yield


@contextmanager
def node(name, at=(0, 0, 0)):
    """A separate moving part with its own origin, such as 'lever', 'drawer', 'head'.

    Inside the block the coordinates are still those of the whole model; `at` is only the pivot.
    """
    if _node[0] is not None:
        parent = _node[0]
    else:
        parent = None
    pivot = (_stack[-1] @ Vector(at))
    _nodes[name] = {"pivot": pivot, "objects": [], "parent": parent}
    _node[0] = name
    try:
        yield
    finally:
        _node[0] = parent


def _real(r):
    """A length after every surrounding place(): how big it really is in the room, in metres."""
    m = _stack[-1]
    return r * max(m.col[i].to_3d().length for i in range(3))


def _sides(sides, r):
    """Small round things get fewer sides, because nobody can see them: it keeps rooms fast."""
    real = _real(r)
    return min(sides, 8 if real < 0.03 else 12 if real < 0.075 else 16 if real < 0.15 else 22 if real < 0.3 else sides)


def _detail(detail, r):
    real = _real(r)
    return min(detail, 1 if real < 0.018 else 2 if real < 0.09 else detail)


def _seg(seg, width):
    return 1 if _real(width) < 0.007 else seg


def _add(bm, material, smooth=40, name="part", weighted=True):
    """Turn a bmesh into an object of the current model."""
    bmesh.ops.transform(bm, matrix=_stack[-1], verts=bm.verts)
    if _stack[-1].determinant() < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if getattr(bm, "_recalc", False) else None
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(smooth))
    else:
        me.shade_flat()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if isinstance(material, (list, tuple)):
        for m in material:
            me.materials.append(m)
    else:
        me.materials.append(material)
    if smooth and weighted:
        w = ob.modifiers.new("wn", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        w.weight = 60
    if _node[0]:
        _nodes[_node[0]]["objects"].append(ob)
    else:
        _current.append(ob)
    return ob


def _bevel(bm, width, segments=2, angle=30, edges=None):
    if width <= 0:
        return
    segments = _seg(segments, width)
    if edges is None:
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    bmesh.ops.bevel(bm, geom=edges, offset=width, offset_type="OFFSET", segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)


# --- shapes ------------------------------------------------------------------------------------

def box(size, at=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.03, seg=2, taper=1.0, base=False, taper_y=None):
    """A box with rounded edges. `at` is its centre, or the middle of its bottom when base=True.

    taper  - scale of the top face (0.8 = narrower at the top); taper_y sets the depth separately.
    """
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    ty = taper if taper_y is None else taper_y
    for v in bm.verts:
        if v.co.z > 0:
            v.co.x *= taper
            v.co.y *= ty
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
        if base:
            v.co.z += size[2] / 2
    _bevel(bm, min(bevel, min(size) * 0.49), seg)
    with place(at, rot):
        return _add(bm, m, name="box")


def cyl(r, h, at=(0, 0, 0), m=None, rot=(0, 0, 0), r2=None, bevel=0.02, sides=24, seg=2, base=True, smooth=40):
    """A cylinder or cone standing on `at` (or centred on it when base=False). r2 = top radius."""
    bm = bmesh.new()
    top = r if r2 is None else r2
    sides = _sides(sides, max(r, top))
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=sides, radius1=r, radius2=max(top, 0.0001), depth=h)
    if top < 0.001:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    if base:
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    if bevel > 0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)]
        _bevel(bm, min(bevel, h * 0.45, max(r, top) * 0.6), seg, edges=rim)
    with place(at, rot):
        return _add(bm, m, name="cyl", smooth=smooth if sides >= 10 else 25)


def ball(r, at=(0, 0, 0), m=None, scale=(1, 1, 1), rot=(0, 0, 0), detail=3, flat=False, squash=None):
    """A sphere. scale makes it an egg, detail 1..4 sets the roundness, flat=True shows the facets.

    Small ones get less detail by themselves: at most 2 below a radius of 9 cm, 1 below 1.8 cm.

    squash=(bottom, top) flattens it: 0.5 cuts the lower half to half its height.
    """
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=_detail(detail, r * max(scale)), radius=r)
    if squash:
        for v in bm.verts:
            v.co.z *= squash[0] if v.co.z < 0 else squash[1]
    with place(at, rot, scale):
        return _add(bm, m, smooth=0 if flat else 180, name="ball", weighted=False)


def blob(size, at=(0, 0, 0), m=None, rot=(0, 0, 0), power=3.0, detail=20, taper=1.0, taper_y=None, base=False, bulge=0.0):
    """A soft rounded block ("super-ellipsoid"): power 2 is an egg, 3 to 4 a pillow, 8 nearly a box.

    Good for heads and bodies. taper scales the top, bulge widens the lower half.
    """
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=detail, v_segments=max(8, int(detail * 0.65)), radius=1)
    ty = taper if taper_y is None else taper_y
    for v in bm.verts:
        d = v.co.normalized()
        n = (abs(d.x) ** power + abs(d.y) ** power + abs(d.z) ** power) ** (1 / power)
        p = d / n
        t = (p.z + 1) / 2
        k = 1 + (taper - 1) * t + bulge * (1 - t) * math.sin(min(1, t * 1.6) * pi)
        ky = 1 + (ty - 1) * t + bulge * (1 - t) * math.sin(min(1, t * 1.6) * pi)
        v.co = Vector((p.x * k * size[0] / 2, p.y * ky * size[1] / 2, p.z * size[2] / 2 + (size[2] / 2 if base else 0)))
    with place(at, rot):
        return _add(bm, m, smooth=60, name="blob", weighted=False)


def lathe(profile, at=(0, 0, 0), m=None, rot=(0, 0, 0), sides=28, smooth=35, scale=(1, 1, 1), cap=True, bend=None):
    """Turn a profile [(radius, height), ...] around the vertical axis: vases, pawns, lamps.

    bend(x, y, z) -> (x, y, z) moves every point afterwards: a leaning tip, a dent.
    """
    bm = bmesh.new()
    rings = []
    sides = _sides(sides, max(r for r, _ in profile))
    for r, z in profile:
        if r < 0.0005:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(2 * pi * i / sides), r * math.sin(2 * pi * i / sides), z)) for i in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        if len(rings[0]) > 1:
            bm.faces.new(list(reversed(rings[0])))
        if len(rings[-1]) > 1:
            bm.faces.new(rings[-1])
    if bend:
        for v in bm.verts:
            v.co = Vector(bend(*v.co))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with place(at, rot, scale):
        return _add(bm, m, smooth=smooth, name="lathe")


def prism(points, depth, at=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.02, seg=2, smooth=35):
    """Extrude a 2D outline. The outline is drawn in x (right) and z (up) as seen from the front,
    and the depth goes along y, centred on `at`."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in points]
    f = bm.faces.new(vs)
    ret = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in ret["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50)]
        _bevel(bm, bevel, seg, edges=rim)
    with place(at, rot):
        return _add(bm, m, smooth=smooth, name="prism")


def slab(points, h, at=(0, 0, 0), m=None, rot=(0, 0, 0), bevel=0.02, seg=2):
    """Like prism, but the outline lies on the floor (x, y) and the shape grows up by h."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in points]
    f = bm.faces.new(vs)
    ret = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in ret["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel > 0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50)]
        _bevel(bm, bevel, seg, edges=rim)
    with place(at, rot):
        return _add(bm, m, smooth=35, name="slab")


def tube(points, r, m=None, at=(0, 0, 0), rot=(0, 0, 0), sides=10, r2=None, smooth_path=0, closed=False, flat=1.0):
    """A round bar along 3D points: pipes, cables, handles, horns (r2 = end radius).

    smooth_path=3 rounds the corners. flat < 1 squeezes the section into a ribbon.
    """
    pts = [Vector(p) for p in points]
    if smooth_path:
        pts = _catmull(pts, smooth_path, closed)
    bm = bmesh.new()
    rings = []
    up = Vector((0, 0, 1))
    n = len(pts)
    prev_side = None
    for i, p in enumerate(pts):
        if closed:
            d = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        else:
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        if prev_side is None:
            side = d.cross(up)
            if side.length < 0.01:
                side = d.cross(Vector((0, 1, 0)))
            side.normalize()
        else:
            side = (prev_side - d * prev_side.dot(d)).normalized()
        prev_side = side
        other = side.cross(d).normalized()
        k = i / max(1, n - 1)
        rad = r if r2 is None else r + (r2 - r) * k
        rad = max(rad, 0.002)
        rings.append([bm.verts.new(p + side * rad * math.cos(2 * pi * j / sides) + other * rad * flat * math.sin(2 * pi * j / sides)) for j in range(sides)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for j in range(sides):
            k = (j + 1) % sides
            bm.faces.new((a[j], a[k], b[k], b[j]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with place(at, rot):
        return _add(bm, m, smooth=50, name="tube", weighted=False)


def ring(R, r, at=(0, 0, 0), m=None, rot=(0, 0, 0), sides=28, tube_sides=10, flat=1.0, scale=(1, 1, 1)):
    """A torus lying flat. flat < 1 makes a low band, for example a scarf or a rug border."""
    bm = bmesh.new()
    rows = []
    sides, tube_sides = _sides(sides, R), min(tube_sides, max(5, _sides(tube_sides, r * 2)))
    for i in range(sides):
        a = 2 * pi * i / sides
        rows.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * flat * math.sin(b))) for b in (2 * pi * j / tube_sides for j in range(tube_sides))])
    for i in range(sides):
        a, b = rows[i], rows[(i + 1) % sides]
        for j in range(tube_sides):
            k = (j + 1) % tube_sides
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with place(at, rot, scale):
        return _add(bm, m, smooth=60, name="ring", weighted=False)


def sheet(fn, nu, nv, m=None, at=(0, 0, 0), rot=(0, 0, 0), thick=0.02, smooth=60):
    """A thin surface from fn(u, v) -> (x, y, z) with u, v in 0..1: capes, cloth, leaves, flags.

    thick is added on one side: inside the curve, or behind a flat sheet with u to the right and v up.
    """
    bm = bmesh.new()
    grid = [[bm.verts.new(fn(u / nu, v / nv)) for v in range(nv + 1)] for u in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thick > 0:
        bm.normal_update()
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with place(at, rot):
        return _add(bm, m, smooth=smooth, name="sheet", weighted=False)


def loft(fn, nu, nv, m=None, at=(0, 0, 0), rot=(0, 0, 0), smooth=50):
    """A closed body from fn(u, v) -> (x, y, z): u goes along it, v runs around it, both from 0 to 1.

    Both ends are filled. For animals, bottles, boats and other bodies that no other shape gives.
    """
    bm = bmesh.new()
    rows = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv)] for i in range(nu + 1)]
    for a, b in zip(rows, rows[1:]):
        for j in range(nv):
            k = (j + 1) % nv
            bm.faces.new((a[j], a[k], b[k], b[j]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    with place(at, rot):
        return _add(bm, m, smooth=smooth, name="loft", weighted=False)


def rock(size, at=(0, 0, 0), m=None, seed=0, rough=0.18, rot=(0, 0, 0), detail=2, base=True):
    """A faceted stone. Every seed gives another one."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=0.5)
    off = Vector((seed * 7.13, seed * 3.7, seed * 1.9))
    for v in bm.verts:
        k = 1 + noise.noise(v.co * 2.2 + off) * rough * 2
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2] * k + (size[2] * 0.42 if base else 0)))
        if base and v.co.z < 0:
            v.co.z = 0
    with place(at, rot):
        return _add(bm, m, smooth=0, name="rock")


def quad(w, h, at=(0, 0, 0), m=None, rot=(0, 0, 0)):
    """A flat plate facing the front (-y). The studio draws on it: use it for 'screen' and 'board'."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    bm.faces.new(vs)
    with place(at, rot):
        return _add(bm, m, smooth=0, name="quad")


def text(s, size, at=(0, 0, 0), m=None, rot=(0, 0, 0), depth=0.02, align="CENTER"):
    """Raised letters facing the front. Use it only for short words on signs."""
    cu = bpy.data.curves.new("text", "FONT")
    cu.body = s
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.resolution_u = 2
    ob = bpy.data.objects.new("text", cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(pi / 2, 3, "X"))
    for f in bm.faces:
        f.material_index = 0
    with place(at, rot):
        return _add(bm, m, smooth=0, name="text")


def _catmull(pts, steps, closed=False):
    out = []
    n = len(pts)
    last = n if closed else n - 1
    for i in range(last):
        p1, p2 = pts[i], pts[(i + 1) % n]
        p0 = pts[i - 1] if (closed or i > 0) else p1
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else p2
        for s in range(steps):
            t = s / steps
            out.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(pts[-1])
    return out


def curve(points, steps=3, closed=False):
    """A smooth line through 2D or 3D points, for prism, slab and tube."""
    flat = len(points[0]) == 2
    out = _catmull([Vector((*p, 0)) if flat else Vector(p) for p in points], steps, closed)
    return [(p.x, p.y) if flat else tuple(p) for p in out]


def arc(R, a0, a1, n=8, at=(0, 0)):
    """2D points on a circle from angle a0 to a1 in degrees, for prism, slab and tube."""
    return [(at[0] + R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), at[1] + R * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# --- marks the studio reads ---------------------------------------------------------------------

def _empty(name, at, props=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = _stack[-1] @ Vector(at)
    ob.empty_display_size = 0.1
    for k, v in (props or {}).items():
        ob[k] = v
    if _node[0]:
        _nodes[_node[0]]["objects"].append(ob)
    else:
        _current.append(ob)
    return ob


def light(at, color="#ffb866", power=1.0, radius=3.0):
    """A lamp. It lights the floor and everything near it at night and costs nothing extra."""
    return _empty("light", at, {"light": color, "power": power, "radius": radius})


def effect(kind, at, color=None, rate=1.0):
    """Where an effect comes out: sparks, glow, smoke, bubbles, embers, stars, magic, hearts, code, dust, confetti, leaves, drops."""
    p = {"effect": kind, "rate": rate}
    if color:
        p["color"] = color
    return _empty("fx", at, p)


# --- models ------------------------------------------------------------------------------------

def reset():
    """Forget everything and start with an empty Blender file."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _clear()


def _clear():
    _current.clear()
    _nodes.clear()
    _node[0] = None
    del _stack[1:]


def _join(objects, name, pivot):
    """Join parts into one mesh object whose origin is the pivot."""
    meshes = [o for o in objects if o.type == "MESH"]
    others = [o for o in objects if o.type != "MESH"]
    dep = bpy.context.evaluated_depsgraph_get()
    if meshes:
        for o in meshes:
            if o.modifiers:
                me = bpy.data.meshes.new_from_object(o.evaluated_get(dep), preserve_all_data_layers=True, depsgraph=dep)
                o.modifiers.clear()
                old = o.data
                o.data = me
                bpy.data.meshes.remove(old)
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        if len(meshes) > 1:
            bpy.ops.object.join()
        root = bpy.context.view_layer.objects.active
        root.name = name
        root.data.name = name
        root.data.transform(Matrix.Translation(-pivot))
        root.matrix_world = Matrix.Translation(pivot)
    else:
        root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(root)
        root.location = pivot
    bpy.context.view_layer.update()
    for o in others:
        w = o.matrix_world.copy()
        o.parent = root
        o.matrix_parent_inverse = root.matrix_world.inverted()
        o.matrix_world = w
    return root


def finish(name, folder):
    """Join the parts, keep the named nodes apart, and write <folder>/<name>.glb."""
    bpy.context.view_layer.update()
    roots = {}
    if _current:
        roots[None] = _join(list(_current), name, Vector((0, 0, 0)))
    for n, data in _nodes.items():
        roots[n] = _join(data["objects"], n, data["pivot"])
    bpy.context.view_layer.update()
    for n, data in _nodes.items():
        if data["parent"]:
            child, parent = roots[n], roots[data["parent"]]
            w = child.matrix_world.copy()
            child.parent = parent
            child.matrix_parent_inverse = Matrix.Identity(4)
            child.matrix_local = parent.matrix_world.inverted() @ w
    if BLEND:
        _collect(name)
        return
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_extras=True, export_animations=False, export_cameras=False, export_lights=False, export_texcoords=False, export_attributes=False, export_vertex_color="NONE")
    tris = sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"[kit] {name}.glb  {tris} triangles")
    for o in list(bpy.context.scene.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)
    _clear()


BLEND = os.environ.get("AGENT_STUDIO_BLEND")


def _collect(name):
    """For "kit.ts blend": keep the finished model in a collection of its own instead of exporting it."""
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    for o in list(bpy.context.scene.collection.objects):
        bpy.context.scene.collection.objects.unlink(o)
        c.objects.link(o)
        # Blender adds .001 to names that are taken; the exporter takes it off again.
    spec = SPEC["models"].get(name)
    if spec:
        w, h, d = spec["size"]
        g = bpy.data.objects.new(f"_size_{name}", None)
        g.empty_display_type = "CUBE"
        g.empty_display_size = 0.5
        g.scale = (w, d, h)
        g.location = (0, 0, h / 2)
        c.objects.link(g)
    c.hide_viewport = name != "worker"
    _clear()


def export_collections(folder, only=()):
    """For a .blend made by hand: writes every collection to <folder>/<collection>.glb.

    Objects named like the parts in spec.json (screen, lever, head ...) keep their own origin.
    Everything else is joined into the model. Collections and objects starting with _ are left out.
    """
    for c in [c for c in bpy.context.scene.collection.children if not c.name.startswith("_") and (not only or c.name in only)]:
        c.hide_viewport = False
        layer = bpy.context.view_layer.layer_collection.children[c.name]
        layer.exclude = layer.hide_viewport = False
        bpy.ops.object.select_all(action="DESELECT")
        renamed = []
        bpy.context.view_layer.update()
        for o in [bpy.data.objects[n] for n in [o.name for o in c.all_objects if o]]:
            if o.name.startswith("_"):
                continue
            base = o.name.rsplit(".", 1)[0] if o.name[-3:].isdigit() and "." in o.name else o.name
            renamed.append((o, base))
            o.hide_viewport = False
            o.hide_set(False)
            o.select_set(True)
        taken = {}
        for o, base in renamed:
            other = bpy.data.objects.get(base)
            if other and other is not o:
                taken[other] = base
                other.name = "_moved"
            o.name = base
        os.makedirs(folder, exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(folder, c.name + ".glb"), export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_extras=True, export_animations=False, export_cameras=False, export_lights=False, export_texcoords=True, export_attributes=False, export_vertex_color="NONE")
        print(f"[kit] {c.name}.glb  from the .blend file")


_models = {}


def model(fn):
    """Decorator: the function builds one model, and the function's name is the file name."""
    _models[fn.__name__] = fn
    return fn


def build(folder):
    """Build every @model of the script, or only the names given after '--' on the command line."""
    names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    names = [n for n in names if n in _models] or list(_models)
    for n in names:
        random.seed(n)
        _clear()
        _models[n]()
        finish(n, folder)
    if BLEND:
        bpy.context.scene["about"] = "One collection per model. See kit/guide/MODELS.md, 'Modelling by hand'."
        # Blender's file browser remembers a folder of this computer, and that would be shared with the file.
        # The long name first, because Blender leaves the rest of the old one in the file.
        for area in (a for screen in bpy.data.screens for a in screen.areas):
            for space in area.spaces:
                if space.type == "FILE_BROWSER" and space.params:
                    for folder in (b"/" * 1000, b"//"):
                        space.params.directory = folder
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(BLEND), compress=True)
        print(f"[kit] saved {BLEND}")


# --- agents ------------------------------------------------------------------------------------

def rest(piece, helper=False):
    """Where a piece's origin is when the agent stands, in Blender coordinates."""
    x, y, z = SPEC["agents"]["rest"][piece]
    k = SPEC["agents"]["helperScale"] if helper else 1
    return (x * k, -z * k, y * k)


@contextmanager
def piece(name, helper=False):
    """One of the six pieces: head, body, hand_l, hand_r, foot_l, foot_r.

    Inside the block (0, 0, 0) is the piece's own origin: the neck for the head, the hip for the
    body, the middle of a hand, the sole of a foot. Helpers are built at worker size and scaled.
    """
    k = SPEC["agents"]["helperScale"] if helper else 1
    p = rest(name, helper)
    with node(name, p):
        with place(p, scale=k):
            yield


@contextmanager
def eyes_node(helper=False, z=0.3):
    """The eyes, a small part of the head that can blink. Use it inside piece('head')."""
    with node("eyes", (0, 0, z)):
        yield


def dot_eyes(m=None, z=0.30, gap=0.145, y=-0.345, r=0.042, tall=1.45, helper=False, square=False):
    """The studio's standard eyes. Move them with y until they sit just on the face."""
    m = m or mat("#1b1b22", rough=0.35)
    with node("eyes", (0, y, z)):
        for s in (-1, 1):
            if square:
                box((r * 2, 0.03, r * 2 * tall), (s * gap, y, z), m, bevel=0.006)
            else:
                ball(r, (s * gap, y, z), m, scale=(1, 0.55, tall), detail=2)


def smile(z=0.17, y=-0.35, w=0.05, m=None):
    """A small open mouth."""
    m = m or mat("#5a1f1c", rough=0.7)
    pts = [(-w, 0), (w, 0)] + [(w * math.cos(a), -w * 1.1 * math.sin(a)) for a in (pi * i / 6 for i in range(1, 6))]
    prism(pts, 0.03, (0, y, z), m, bevel=0.004, seg=1)


def scarf(R=0.24, z=0.6, r=0.075, tail=True, side=1, sy=0.92, tail_y=-0.27, tail_len=0.3):
    """The accent every agent wears. Use it inside piece('body')."""
    a = accent()
    ring(R, r, (0, 0, z), a, flat=0.95, scale=(1, sy, 1), sides=20, tube_sides=8)
    if tail:
        box((0.13, 0.05, tail_len), (side * 0.13, tail_y, z - tail_len / 2 - 0.02), a, rot=(-7, 0, side * 8), bevel=0.02)


def hands(m, r=0.115, helper=False, kind="ball"):
    """Both hands. kind: ball, cube, or pass your own function(side) that builds one hand."""
    for name, s in (("hand_l", 1), ("hand_r", -1)):
        with piece(name, helper):
            if callable(kind):
                kind(s)
            elif kind == "cube":
                box((r * 1.8, r * 1.8, r * 1.8), (0, 0, 0), m, bevel=0.02)
            else:
                ball(r, (0, 0, 0), m, scale=(0.95, 1.05, 1), detail=2)


def feet(m, helper=False, kind="shoe", sole=None):
    """Both feet. kind: shoe, cube, or your own function(side)."""
    for name, s in (("foot_l", 1), ("foot_r", -1)):
        with piece(name, helper):
            if callable(kind):
                kind(s)
            elif kind == "cube":
                box((0.22, 0.28, 0.17), (0, -0.03, 0.085), m, bevel=0.02)
            else:
                ball(0.15, (0, -0.03, 0.05), m, scale=(0.82, 1.15, 0.95), detail=3, squash=(0.33, 0.85))
                if sole:
                    slab([(0.12 * math.cos(a), -0.03 + 0.17 * math.sin(a)) for a in (2 * pi * i / 14 for i in range(14))], 0.04, (0, 0, 0), sole, bevel=0.01)


def cape(m, top=0.58, length=0.52, width=0.62, flare=1.35, back=0.24, wrap=0.55, folds=5):
    """A cape hanging from the shoulders at the back of the body. Use it inside piece('body')."""

    def fn(u, v):
        a = (u - 0.5) * 2
        w = width / 2 * (1 + (flare - 1) * v)
        x = a * w
        depth = back + v * 0.13 - (abs(a) ** 2.2) * wrap * 0.35 * (1 - 0.35 * v)
        y = depth + math.sin(u * folds * 2 * pi) * 0.016 * v
        return (x, y, top - length * v)

    return sheet(fn, folds * 4, 6, m, thick=0.03)
