"""The clinic that you can walk through: walk.py sky samples [store]
store: only the storage room behind the door and the door itself, from a small scene of their own.
The browser draws it live (public/js/walk.js), so it needs simple shapes, and light that is calculated here once.
Big flat faces get their light from one picture (the light map). Everything else keeps a colour in each of its points.
The shapes and the light go to out/, and walk_finish.py makes the files for the page from them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
sky, samples = start.ARGS[0], int(start.ARGS[1])
STORE = "store" in start.ARGS
WHAT = "store" if STORE else "walk"
scene = start.begin(f"{WHAT}_{sky}")
import json
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from walk_scene import STAND, base, build, build_store, templates
import campus
import cast
import inside
import stage
from clinic import BACK, CEILING, RIGHT
from lib import link, rgb

MIDDLE = np.array((4.5, 1.0, 1.0))
NOTES = ("blush", "trim", "along", "seam", "across")  # values that people.py gives to points, for the colours of their materials
SKIP = {"Path", "Road", "Crest", "Lawn", "Beach", "Ground", "Foam", "Grass", "Pane left", "Pane back", "Beam", "Eyeball old"}
WIDE = 2048  # of the light map


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# Reading shapes ---------------------------------------------------------------------

def everything(dg):
    """All visible things in one tree, to find out quickly what a ray hits. Leaves are too many, and do not matter here."""
    points, faces, count = [], [], 0
    for obj in bpy.context.scene.objects:
        if obj.type not in ("MESH", "CURVE", "FONT") or obj.hide_render or len(getattr(obj.data, "vertices", ())) > 20000:
            continue
        done = obj.evaluated_get(dg)
        data = done.to_mesh()
        data.calc_loop_triangles()
        p, t = np.empty(len(data.vertices) * 3, np.float32), np.empty(len(data.loop_triangles) * 3, np.int32)
        data.vertices.foreach_get("co", p)
        data.loop_triangles.foreach_get("vertices", t)
        m = np.array(obj.matrix_world)
        points.append(p.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
        faces.append(t.reshape(-1, 3) + count)
        count += len(points[-1])
        done.to_mesh_clear()
    return BVHTree.FromPolygons(np.concatenate(points).tolist(), np.concatenate(faces).tolist(), all_triangles=True)


def free(origin, way):
    """How far you can see from a point."""
    far = around.ray_cast(Vector(origin), Vector(way))[3]
    return 1e3 if far is None else far


def openness(points, normals):
    """0 when something lies right on these points, 1 when they look far into the open."""
    found = []
    for p, n in zip(points, normals):
        side = unit(np.cross(n, (1., 0, 0) if abs(n[2]) > .8 else (0, 0, 1.)))
        up = np.cross(n, side)
        for way in (n, n + side, n - side, n + up, n - up):
            far = free(p + n * .002, unit(way))
            found.append(.5 * (far > .03) + .5 * (far > 6))
    return np.mean(found)


class Shape:
    """The finished shape of an object: points, and polygons whose corners are numbers of points."""

    def __init__(self, obj, dg, matrix=None):
        done = obj.evaluated_get(dg)
        data = done.to_mesh()

        def get(items, name, wide=1, kind=np.float32):
            out = np.empty(len(items) * wide, kind)
            items.foreach_get(name, out)
            return out.reshape(-1, wide) if wide > 1 else out

        m = np.array(matrix or obj.matrix_world, float)
        self.points = get(data.vertices, "co", 3) @ m[:3, :3].T + m[:3, 3]
        self.corners = get(data.loops, "vertex_index", 1, np.int32)
        self.starts = get(data.polygons, "loop_start", 1, np.int32)
        self.sizes = get(data.polygons, "loop_total", 1, np.int32)
        self.kinds = get(data.polygons, "material_index", 1, np.int32)
        self.normals = unit(get(data.corner_normals, "vector", 3) @ np.linalg.inv(m[:3, :3]))
        data.calc_loop_triangles()
        self.triangles = get(data.loop_triangles, "loops", 3, np.int32)
        self.owners = get(data.loop_triangles, "polygon_index", 1, np.int32)
        self.materials = [slot.material for slot in done.material_slots] or [None]
        self.notes = {}
        for name in NOTES:
            note = data.attributes.get(name)
            if note is not None and note.domain == "POINT":
                self.notes[name] = get(note.data, "value")
        self.outwards(get(data.loops, "edge_index", 1, np.int32), len(data.edges))
        done.to_mesh_clear()

    def outwards(self, edges, count):
        """Some parts are made inside out. In a render nobody sees that, but here their light would be measured on the inside."""
        a, b, c = (self.points[self.corners[self.triangles[:, i]]] for i in range(3))
        polygon = np.repeat(np.arange(len(self.sizes)), self.sizes)
        group = np.arange(len(self.points))
        while True:  # pieces that hang together
            low = np.full(len(self.sizes), len(self.points))
            np.minimum.at(low, polygon, group[self.corners])
            new = group.copy()
            np.minimum.at(new, self.corners, low[polygon])
            new = new[new]
            if (new == group).all():
                break
            group = new
        piece = group[self.corners[self.triangles[:, 0]]]
        pieces = np.unique(piece)
        if len(pieces) > 40:
            return  # leaves
        loose = np.unique(group[self.corners[np.bincount(edges, minlength=count)[edges] != 2]])
        for one in pieces:
            on = piece == one
            if one in loose:  # an open face: the side with more room around it is the right one
                size = np.linalg.norm(np.cross(b[on] - a[on], c[on] - a[on]), axis=1)
                few = np.flatnonzero(on)[np.argsort(-size)[:4]]
                middles, normals = (a[few] + b[few] + c[few]) / 3, unit(self.normals[self.triangles[few]].mean(1))
                wrong = openness(middles, -normals) - openness(middles, normals) > .35
            else:
                centre = a[on].mean(0)
                wrong = np.einsum("ij,ij->", a[on] - centre, np.cross(b[on] - centre, c[on] - centre)) < 0
            if wrong:
                self.normals[group[self.corners] == one] *= -1
                self.triangles[on] = self.triangles[on][:, ::-1]
                Shape.turned += 1

    turned = 0  # how many pieces were inside out


class Pile:
    """Triangles with their points, ready to be drawn. Points at one place with one normal become one."""

    def __init__(self):
        self.rows, self.materials, self.count = [], [], 0

    def add(self, points, normals, material, notes=None, extra=None):
        """Three rows for each triangle. extra: whole numbers that belong to the points, like the bone that moves them."""
        rows = np.zeros((len(points), 6 + len(NOTES) + 4))
        rows[:, :3], rows[:, 3:6] = points, normals
        for i, name in enumerate(NOTES):
            if notes and name in notes:
                rows[:, 6 + i] = notes[name]
        rows[:, 11] = material
        if extra is not None:
            rows[:, 12:15] = extra
        self.rows.append(rows)

    def finish(self):
        rows = np.concatenate(self.rows)
        key = np.round(rows / np.array([2e-5] * 3 + [.02] * 3 + [.01] * 5 + [1] * 4)).astype(np.int64)
        _, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
        order = np.argsort(first)  # keep the order in which they came: neighbours stay together
        place = np.empty(len(order), np.int64)
        place[order] = np.arange(len(order))
        rows, triangles = rows[first[order]], place[index.reshape(-1)].reshape(-1, 3)
        a, b, c = (triangles[:, i] for i in range(3))
        triangles = triangles[(a != b) & (b != c) & (a != c)]
        middles, count = np.zeros((len(rows), 3)), np.zeros(len(rows))
        centre = rows[triangles, :3].mean(1)
        for i in range(3):
            np.add.at(middles, triangles[:, i], centre)
            np.add.at(count, triangles[:, i], 1)
        self.points, self.normals, self.notes = rows[:, :3], unit(rows[:, 3:6]), rows[:, 6:11]
        self.material, self.extra = rows[:, 11].astype(int), rows[:, 12:15]
        self.triangles, self.middles = triangles, middles / np.maximum(count, 1)[:, None]
        return self


def shader_of(material):
    return next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def shines(material):
    """Things that give light by themselves. The windows of the school do that only in the evening, but all skies share one shape."""
    shader = shader_of(material)
    if material.name in ("School window", "School lit", "Corridor lamp", "Gate lamp"):
        return True
    if shader is None:
        return any(n.type == "EMISSION" for n in material.node_tree.nodes)
    return shader.inputs["Emission Strength"].default_value > 0 or shader.inputs["Emission Strength"].is_linked


def gloss(material):
    """How much a material mirrors when you look straight at it, and how blurred that is."""
    shader = shader_of(material) if material else None
    if shader is None:
        return 0, 1
    value = lambda name: 0 if shader.inputs[name].is_linked else shader.inputs[name].default_value
    rough, coat = value("Roughness") or .5, value("Coat Weight")
    if value("Metallic") > .5:
        return .55, rough
    if material.name in ("School window", "School lit"):
        return .03, .75  # what the page mirrors is seen from the clinic. So far away it would be much too big, like a huge orange backpack.
    return .08 * value("Specular IOR Level") + .04 * coat, rough * (1 - coat * .8) if coat else rough


def colour(material):
    """The plain colour of a material, without its pattern."""
    shader = shader_of(material)
    if shader is None:
        return (.8, .8, .8)
    socket = shader.inputs["Base Color"]
    if not socket.is_linked:
        return tuple(np.array(socket.default_value)[:3] * (.45 if shader.inputs["Metallic"].default_value > .5 else 1))
    node = socket.links[0].from_node
    found = [s for s in node.inputs if s.type == "RGBA" and not s.is_linked]
    return tuple(np.mean([tuple(s.default_value)[:3] for s in found], 0)) if found else (.5, .5, .5)


# What a thing is made of. The page draws that close up (SKIN in public/js/shine.js, and the bark of a palm in walk.js). 32 more: the slanted edge of it, where the paint wears off.
SURFACE = {name: kind for kind, names in {
    1: ("Campus concrete", "Campus old concrete", "Campus grey", "Stand wall", "Street slab", "Street kerb", "Street pole", "Low wall", "Gate joint"),
    2: ("Campus white", "Campus cream", "School white", "School wall", "Educ sand", "Hospitality wall", "Clay", "Clay light", "Admin brown", "Admin roof below", "Educ roof below", "Street teal", "Street cream"),
    3: ("Gym brick", "Street brick"),
    4: ("Campus steel", "School metal", "Stand steel", "Gate metal", "Gate copper", "Gate copper dark", "Gym louver", "Street steel", "Street tank2", "Street green", "Street rust", "Campus frame", "School frame", "Fence post", "Post dark"),
    5: ("Admin roof", "Educ roof", "Second roof", "Roof white"),
    6: ("Gate wood", "Street wood", "Bench wood", "Campus door", "School door"),
    7: ("School window",), 8: ("School lit",), 9: ("Rock",), 10: ("Trunk",)}.items() for name in names}


def surface(material):
    name = material.name.removesuffix(" edge")
    return SURFACE.get(name, 0) + (32 if name != material.name and name in SURFACE else 0)


materials, facts_of = [], []  # every material that is used, and what the page needs to know about it
PATTERN = {"Floor": 1, "Path": 2, "Lawn": 3, "Ground": 4}  # the page draws a pattern on these


def number(material):
    if material not in materials:
        materials.append(material)
        facts_of.append(dict(name=material.name, gloss=gloss(material), colour=[float(c) for c in colour(material)], surface=surface(material)))
    return materials.index(material)


# Flat faces: every one gets a place on the light map --------------------------------------------------

class Charts:
    def __init__(self):
        self.items = []

    def add(self, corner, u, v, wide, high, each, polygon, near, tint, kind, shine, grid=None):
        """A rectangle in the world: corner + u * wide + v * high. polygon: the points of the face in (u, v)."""
        across, up = (min(2000, max(1, math.ceil(size / each - .01))) for size in (wide, high))
        self.items.append(dict(corner=corner, u=u, v=v, wide=wide, high=high, size=(across, up), polygon=polygon, near=near, tint=tint, kind=kind, shine=shine, grid=grid))

    def pack(self):
        """Rows of rectangles, the high ones first, with one pixel around each."""
        x = y = row = 0
        for item in sorted(self.items, key=lambda i: (-min(i["size"]), -max(i["size"]))):
            item["turned"] = item["size"][1] > item["size"][0]  # everything lies on its long side
            w, h = (item["size"][::-1] if item["turned"] else item["size"])
            if x + w + 2 > WIDE:
                x, y, row = 0, y + row, 0
            item["at"] = (x + 1, y + 1)
            x, row = x + w + 2, max(row, h + 2)
        self.high = math.ceil((y + row) / 4) * 4

    def place(self, item, u, v):
        """Pixels on the light map for points of the rectangle."""
        (w, h), (x, y) = item["size"], item["at"]
        a, b = u / item["wide"] * w, v / item["high"] * h
        return (x + b, y + a) if item["turned"] else (x + a, y + b)


charts = Charts()


def distance(points):
    return float(np.linalg.norm(np.maximum(np.abs(points - (4.5, 1, 1)) - (5, 2, 2), 0), axis=1).min())


def simple_faces(shape, name, near, pile_for, region=""):
    """Sorts the faces of one object: big flat ones to the light map, and the rest to the piles. Long ones are cut."""
    p, n = shape.points, shape.normals
    after = np.arange(len(shape.corners)) + 1
    after[shape.starts + shape.sizes - 1] = shape.starts
    edges = np.linalg.norm(p[shape.corners[after]] - p[shape.corners], axis=1)
    longest = np.maximum.reduceat(edges, shape.starts)
    centres = np.add.reduceat(p[shape.corners], shape.starts) / shape.sizes[:, None]
    facing = np.add.reduceat(n, shape.starts) / shape.sizes[:, None]
    far = distance(p)
    limit, narrow, each = (.24, .05, .02) if far < 5 else (.6, .12, .04) if far < 14 or region == "campus gate" else (1.6, .3, .085) if not region or region == "campus admin" else (2.6, .5, .16)
    x, y, z = centres.T
    drop = (facing[:, 2] < -.9) & (z < .03)  # what lies on the ground
    if STORE:
        drop |= (name in ("End wall", "End band", "Skirting")) & (x < inside.END + .01)  # this side of the wall is in the clinic already
    else:
        drop |= (x > inside.END + .05) & (x < RIGHT - .1) & (y > .07) & (y < BACK - .02) & (z > -.02) & (z < CEILING + .015)  # the closed room
    drop |= (facing[:, 2] > .9) & (z > CEILING - .02) & (z < 2.9) & (y > -.4) & (y < 3.4)  # the top of the roof
    drop |= (name == "Wall") & (facing[:, 1] < -.9)  # behind the slats
    drop |= (y < campus.TOP - .3) & (facing[:, 1] < -.5)  # behind the school
    drop |= (longest < 1e-4)
    big = (longest > limit) & ~drop
    loose = ~big & ~drop

    for i in np.flatnonzero(big):
        first, size = shape.starts[i], shape.sizes[i]
        ring = p[shape.corners[first:first + size]]
        normals = n[first:first + size]
        material = shape.materials[min(shape.kinds[i], len(shape.materials) - 1)]
        flat = np.abs((ring - centres[i]) @ facing[i]).max() < .002 and (normals @ facing[i]).min() > .995
        if flat and not shines(material) and name not in inside.LEAF:
            along = int(np.argmax(edges[first:first + size]))
            u = unit(ring[(along + 1) % size] - ring[along])
            v = np.cross(unit(facing[i]), u)
            a, b = (ring - ring[0]) @ u, (ring - ring[0]) @ v
            wide, high = np.ptp(a), np.ptp(b)
            if min(wide, high) >= narrow:
                corner = ring[0] + u * a.min() + v * b.min()
                charts.add(corner, u, v, wide, high, max(each, wide / 1000, high / 1000), np.stack([a - a.min(), b - b.min()], 1), near, (1, 1, 1) if material.name in PATTERN else colour(material), PATTERN.get(material.name) or (10 + surface(material) if surface(material) else 0), gloss(material))
                continue
        if size == 4 and not (flat and shines(material)):
            e = edges[first:first + 4]
            cuts = [max(1, math.ceil((e[k] + e[k + 2]) / 2 / limit)) for k in (0, 1)]
            s, t = np.meshgrid(np.linspace(0, 1, cuts[0] + 1), np.linspace(0, 1, cuts[1] + 1), indexing="ij")
            mix = np.stack([(1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t], -1).reshape(-1, 4)
            index = np.arange(len(mix)).reshape(s.shape)
            q = np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)
            order = q[:, [0, 1, 2, 0, 2, 3]].reshape(-1)
            notes = {k: (mix @ value[shape.corners[first:first + 4]])[order] for k, value in shape.notes.items()}
            pile_for(centres[i]).add((mix @ ring)[order], unit(mix @ normals)[order], number(material), notes)
        else:
            loose[i] = True
    keep = loose[shape.owners]
    if keep.any():
        corners, owners = shape.triangles[keep], shape.owners[keep]
        place = np.floor(centres[owners, 1] / 40).astype(int) if region == "campus street" else np.zeros(len(owners), int)  # things along the streets are sorted by where they are
        for kind, where in np.unique(np.stack([shape.kinds[owners], place], 1), axis=0):
            part = corners[(shape.kinds[owners] == kind) & (place == where)].reshape(-1)
            points = shape.corners[part]
            material = shape.materials[min(kind, len(shape.materials) - 1)]
            pile_for(p.mean(0) if region != "campus street" else p[points].mean(0)).add(p[points], n[part], number(material), {k: value[points] for k, value in shape.notes.items()})


# Building and sorting -----------------------------------------------------------------------

new, places = None, []
if STORE:
    folk, (near, new, places) = {}, build_store(scene, sky)
else:
    folk, near = build(scene, sky)
bpy.context.view_layer.update()
start.say("built", len(bpy.data.objects), "objects")
dg = bpy.context.evaluated_depsgraph_get()
around = everything(dg)
start.say("shapes ready")
near_names = {obj.name for obj in near.objects}
of_people = {part.name: who for who, root in folk.items() for part in root.children_recursive}
copies = {name for _, _, names in templates.values() for name in names}
patterns = {thing.name for things, _, _ in templates.values() for thing, _ in things}

piles = {}  # the standing shapes, by region and by whether the soft light in front of the clinic reaches them


def pile_for(is_near, own=None):
    def choose(centre):
        x, y, _ = centre
        region = f"street {int(centre[1] // 40)}" if own == "campus street" else own or "clinic" if own and own != "campus street" or -.4 < x < 12.6 and -.5 < y < 3.3 else "garden" if x < 0 and y > -.3 else f"front {int(x // 14)}"
        return piles.setdefault((region, is_near), Pile())
    return choose


for obj in list(scene.objects):
    name = base(obj)
    if obj.type not in ("MESH", "CURVE", "FONT") or obj.hide_render or name in SKIP or name.startswith("Parked") or obj.name in of_people or obj.name in copies or obj.name in patterns or (STORE and obj.name not in new):
        continue
    shape = Shape(obj, dg)
    if len(shape.starts):
        simple_faces(shape, name, obj.name in near_names, pile_for(obj.name in near_names, ("door" if name in inside.LEAF else "store") if STORE else obj.get("region")), obj.get("region", ""))
for pile in piles.values():
    pile.finish()
start.say("standing shapes", {" ".join(map(str, k)): (len(p.points), len(p.triangles)) for k, p in piles.items()}, "charts", len(charts.items))

# People: their points stay close to their own middle, and every point knows the bone that moves it
BONES = {"head": 1, "eye 0": 2, "eye 1": 3, "arm": 4, "thigh 0": 5, "shin 0": 6, "foot 0": 7, "thigh 1": 8, "shin 1": 9, "foot 1": 10}


def soft(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


crowd = {}
for who, root in folk.items():
    pile, home = Pile(), Matrix.LocRotScale(root.matrix_world.to_translation(), root.matrix_world.to_quaternion(), None).inverted()
    grown, pivots = root.matrix_world.to_scale().z, {}
    for obj in root.children_recursive:
        head = next((up for up in (obj, obj.parent, obj.parent and obj.parent.parent) if up and up.type == "EMPTY" and up.name.startswith("Head ")), None)
        if obj.type == "EMPTY" or (head is None and obj.hide_render):
            continue
        name, shut = base(obj), bool(head) and head.name.startswith("Head shut")
        if shut and name not in ("Face", "Lashes"):
            continue
        if head:
            pivots["head"] = tuple(home @ head.matrix_world.to_translation())
        shape = Shape(obj, dg, home @ obj.matrix_world)
        p = shape.points
        bone, weight = np.zeros(len(p)), np.ones(len(p))
        if name == "Eyeball":
            side = int((home @ obj.matrix_world.to_translation() - home @ head.matrix_world.to_translation()).x > 0)
            bone[:] = BONES[f"eye {side}"]
            pivots[f"eye {side}"] = tuple(home @ obj.matrix_world.to_translation())
        elif head:
            bone[:] = BONES["head"]
        elif name == "Wave 04":
            elbow, hand = np.array((.292, -.050, 1.120)) * grown, np.array((.344, -.095, 1.345)) * grown
            pivots["arm"] = tuple(elbow)
            bone[:], weight = BONES["arm"], soft(-.03, .07, (p - elbow) @ unit(hand - elbow))
        elif who == "doctor" and name in ("Trousers", "Shoe", "Sole", "Lace"):
            side = (p[:, 0] > 0).astype(int) if name == "Trousers" else np.full(len(p), int(p[:, 0].mean() > 0))
            z = p[:, 2] / grown
            if name == "Trousers":
                thigh, shin = soft(.93, .76, z), soft(.55, .40, z)
                bone, weight = np.where(z < .56, BONES["shin 0"], BONES["thigh 0"]) + 3 * side, np.where(z < .56, shin, thigh)
            else:
                bone = BONES["foot 0"] + 3 * side
        extra = np.stack([bone, np.round(weight * 255), np.full(len(p), 2 if shut else 1 if name in ("Face", "Lashes") else 0)], 1)
        for kind in np.unique(shape.kinds):
            part = shape.triangles[shape.kinds[shape.owners] == kind].reshape(-1)
            points = shape.corners[part]
            pile.add(p[points], shape.normals[part], number(shape.materials[min(kind, len(shape.materials) - 1)]), {k: v[points] for k, v in shape.notes.items()}, extra[points])
    crowd[who] = dict(pile=pile.finish(), home=home, pivots=pivots, scale=grown)
start.say("people", {who: (len(c["pile"].points), len(c["pile"].triangles)) for who, c in crowd.items()})

# Plants that stand in many places: one shape, and the light of every place
LEAVES = {"Crown": 4, "Hedge leaves": 4, "Hedge flowers": 4, "Frond": 5}
FANS = {4: [(0, 1, 2), (0, 2, 3)], 5: [(0, 1, 3), (0, 3, 2), (2, 3, 4)]}
plants = {}
for label, (things, moves, _) in templates.items():
    if label == "Grass":
        continue
    leaves, pile = [], Pile()
    for thing, matrix in things:
        shape, name = Shape(thing, dg, matrix), base(thing)
        if name in LEAVES:
            each = LEAVES[name]
            p = shape.points.reshape(-1, each, 3)
            normal = unit(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) + (np.cross(p[:, 2] - p[:, 0], p[:, 3] - p[:, 0]) if each == 4 else 0))
            leaves.append(dict(points=p, normals=normal, middles=p[:, [1, 3]].mean(1) if each == 4 else p[:, 2:4].mean(1), material=number(shape.materials[0]), each=each, name=name))
        else:
            for kind in np.unique(shape.kinds):
                part = shape.triangles[shape.kinds[shape.owners] == kind].reshape(-1)
                pile.add(shape.points[shape.corners[part]], shape.normals[part], number(shape.materials[min(kind, len(shape.materials) - 1)]))
    plants[label] = dict(leaves=leaves, wood=pile.finish(), moves=[np.array(m) for m in moves])
start.say("plants", {k: (sum(len(l["points"]) for l in p["leaves"]), len(p["wood"].points), len(p["moves"])) for k, p in plants.items()})

# The ground: rectangles for the path and the lawn, and a grid for the beach. kind says which pattern the page draws on it
def flat(material, x0, x1, y0, y1, z, each):
    charts.add(np.array((x0, y0, z)), np.array((1., 0, 0)), np.array((0., 1, 0)), x1 - x0, y1 - y0, each, np.array([(0, 0), (x1 - x0, 0), (x1 - x0, y1 - y0), (0, y1 - y0)], float), False,
               (1, 1, 1), PATTERN[material], gloss(bpy.data.materials[material]))


def ground(x, y):
    """The beach: like the ground in clinic.py, but it goes on below the water."""
    edge = inside.edge(x)
    z = -.045 - np.clip((np.minimum(y, edge) - 3.4) / 5.5, 0, 1) ** 1.4 * .75 - np.maximum(y - edge, 0) * .26
    bumps = .035 * np.sin(x * 1.9 + .7 * y) * np.sin(y * 1.3 + 2 + .4 * x) + .02 * np.sin(x * 4.1 - y * 2.2) * np.sin(y * 3.1 + 1)
    return z + bumps * np.clip((y - .9) / 1.5, 0, 1) * np.where((x > -.3) & (x < 12.8), np.clip((y - 3.3) / 1.5, 0, 1), 1)


LAWN, PATH = inside.LAWN, -.105
for box in () if STORE else ((-90, -44, .5), (-44, -17, .12), (-17, 21, .025), (21, 46, .12), (46, 90, .5)):
    flat("Path", box[0], box[1], -7, -.02, PATH, box[2])
for x0, x1, y0, y1, each in () if STORE else ((-32, 32, -20, -7, .075), (-108, -32, -20, -7, .15), (32, 42, -20, -7, .15), (-108, 42, -164, -20, .16), (-190, -108, -230, -7, .8), (42, 110, -230, -7, .8), (-108, 42, -230, -164, .8), (18, 90, -.1, 12, .3)):
    flat("Lawn", x0, x1, y0, y1, LAWN, each)
beaches = []
for x0, x1, step, each in () if STORE else ((-95, -32, 3, .4), (-32, 24, .4, .05), (24, 60, 3, .4)):
    gx, part = np.linspace(x0, x1, round((x1 - x0) / step) + 1), np.linspace(0, 1, 32)
    x = np.repeat(gx[:, None], len(part), 1)
    y = part[None] * 13.2
    z = ground(x, np.repeat(y, len(gx), 0))
    grid = np.stack([x, np.repeat(y, len(gx), 0), z], -1)
    index = np.arange(x.size).reshape(x.shape)
    faces = np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)
    material = bpy.data.materials["Ground"]
    data = bpy.data.meshes.new("Simple beach")
    data.from_pydata(grid.reshape(-1, 3).tolist(), [], faces.tolist())
    data.shade_smooth()
    data.materials.append(material)
    link(bpy.data.objects.new("Simple beach", data))
    slope = np.stack(np.gradient(z, gx, part * 13.2), -1)
    normals = unit(np.concatenate([-slope, np.ones_like(z)[..., None]], -1))
    charts.add(np.array((x0, 0, 0.)), np.array((1., 0, 0)), np.array((0., 1, 0)), x1 - x0, 13.2, each, None, False, (1, 1, 1), PATTERN["Ground"], gloss(material), (grid.reshape(-1, 3), normals.reshape(-1, 3), faces))
for obj in bpy.data.objects:
    if base(obj) in ("Beach", "Ground", "Foam"):
        obj.hide_render = True
    elif base(obj) in ("Lawn", "Road"):
        obj.location.z -= .06  # below the points that catch the light, but it still colours the light on the walls
charts.pack()
start.say("light map", WIDE, charts.high, "from", len(charts.items), "faces, filled", round(sum(i["size"][0] * i["size"][1] for i in charts.items) / WIDE / charts.high, 2))


# Everything that is needed to calculate the light: many tiny triangles, one for each point ---------------------------------

class Samples:
    def __init__(self):
        self.parts, self.count = [], 0

    def add(self, points, normals, material, notes=None, near=False, lift=.0015):
        """Returns the number of the first one."""
        first, n = self.count, len(points)
        self.parts.append((points + normals * lift, normals, np.broadcast_to(material, n), notes if notes is not None else np.zeros((n, len(NOTES))), np.broadcast_to(near, n)))
        self.count += n
        return first

    def pile(self, pile, near, lift=.0015, matrix=None):
        """One sample for each point, a little away from the edge, where other things may touch it."""
        way = pile.middles - pile.points
        way = way - pile.normals * (way * pile.normals).sum(1, keepdims=True)
        far = np.linalg.norm(way, axis=1, keepdims=True)
        points, normals = pile.points + way * np.minimum(.3, .02 / np.maximum(far, 1e-6)), pile.normals
        if matrix is not None:
            points, normals = points @ matrix[:3, :3].T + matrix[:3, 3], unit(normals @ np.linalg.inv(matrix[:3, :3]))
        return self.add(points, normals, pile.material, pile.notes, near, lift)


catalogue = Samples()
for (region, is_near), pile in piles.items():
    pile.first = catalogue.pile(pile, is_near, .008 if region.startswith("campus") else .0015)
for who, person in crowd.items():
    person["first"] = catalogue.pile(person["pile"], True, .0012, np.array(person["home"].inverted()))
for label, plant in plants.items():
    plant["first"] = []
    for move in plant["moves"]:
        begin = catalogue.count
        turn, shift = move[:3, :3], move[:3, 3]
        for leaf in plant["leaves"]:
            p, normal = leaf["middles"], leaf["normals"]
            out = p - np.array((0, 0, 4.2)) if leaf["name"] == "Crown" else p * (0, 1, 1) - (0, 0, .45) if leaf["name"].startswith("Hedge") else np.broadcast_to((0, 0, 1.), p.shape)
            normal = normal * np.where((normal * out).sum(1) < 0, -1, 1)[:, None]  # the side that you see from outside
            catalogue.add(p @ turn.T + shift, unit(normal @ turn.T), leaf["material"], None, False, .004)
        catalogue.pile(plant["wood"], False, .003, move)
        plant["first"].append(begin)
white = bpy.data.materials.new("Probe white")
white.use_nodes = True
shader = shader_of(white)
shader.inputs["Base Color"].default_value, shader.inputs["Roughness"].default_value, shader.inputs["Specular IOR Level"].default_value = (1, 1, 1, 1), 1, 0
# The light in the air, from six sides: where the doctor walks, or on the shelves and in the middle of the storage room
SIDES = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float)
if STORE:
    air = [(p["at"][0], p["at"][1], p["at"][2] + .17) for p in places] + [(sum(inside.PANELS) / 2, 1.55, 1.5)]
else:
    air = [(x, y, 1.0) for y in (-5.2, -3.4, -1.6) for x in range(-14, 19, 2)]
air_first = catalogue.add(np.repeat(np.array(air), 6, 0) + np.tile(SIDES, (len(air), 1)) * .12, np.tile(SIDES, (len(air), 1)), number(white))
start.say("samples", catalogue.count, "turned", Shape.turned)


def sampler(name, vertices, faces, uvs, kinds, slots, notes=None):
    """A mesh that only takes light in. Nothing else in the scene sees it."""
    data = bpy.data.meshes.new(name)
    size = faces.shape[1]
    data.vertices.add(len(vertices))
    data.vertices.foreach_set("co", vertices.astype(np.float32).ravel())
    data.loops.add(faces.size)
    data.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    data.polygons.add(len(faces))
    data.polygons.foreach_set("loop_start", np.arange(0, faces.size, size, dtype=np.int32))
    data.update(calc_edges=True)
    data.uv_layers.new(name="uv").data.foreach_set("uv", uvs.astype(np.float32).ravel())
    for i, name_ in enumerate(NOTES):
        if notes is not None:
            data.attributes.new(name_, "FLOAT", "POINT").data.foreach_set("value", notes[:, i].astype(np.float32))
    for material in slots:
        data.materials.append(material)
    data.polygons.foreach_set("material_index", kinds.astype(np.int32))
    obj = link(bpy.data.objects.new(name, data))
    for way in ("diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(obj, "visible_" + way, False)
    return obj


positions, normals, kinds, notes, is_near = (np.concatenate([p[i] for p in catalogue.parts]) for i in range(5))
side = 1024
rows = math.ceil(catalogue.count / side)
image = bpy.data.images.new("samples", side, rows, float_buffer=True, is_data=True)
map_image = bpy.data.images.new("map", WIDE, charts.high, float_buffer=True, is_data=True)

# Colours that need no light: eyes are white here, because the page draws the iris. Metal has nothing but reflections, so it gets some grey.
for material in materials:
    shader = shader_of(material)
    if shader is None:
        continue
    for name in ("Normal", "Coat Normal"):
        for old in list(shader.inputs[name].links):
            material.node_tree.links.remove(old)
    shader.inputs["Subsurface Weight"].default_value = 0
    shader.inputs["Transmission Weight"].default_value = 0
    if shader.inputs["Metallic"].default_value > .5:
        shader.inputs["Metallic"].default_value = 0
        shader.inputs["Base Color"].default_value = [c * .45 for c in shader.inputs["Base Color"].default_value[:3]] + [1]
    if material.name == "Eye":
        for name in ("Base Color", "Emission Strength"):
            for old in list(shader.inputs[name].links):
                material.node_tree.links.remove(old)
        shader.inputs["Base Color"].default_value, shader.inputs["Emission Strength"].default_value = (.8, .8, .8, 1), 0

objects = []
tangent = unit(np.cross(normals, np.where(np.abs(normals[:, 2:3]) > .8, (1., 0, 0), (0, 0, 1.))))
across = np.cross(normals, tangent)
for part, lit in (("near", True), ("rest", False)):
    few = np.flatnonzero(is_near == lit)
    if not len(few):
        continue
    r = .0008 if lit else .002
    corner = [positions[few] + (tangent[few] * math.cos(a) + across[few] * math.sin(a)) * r for a in (0, math.tau / 3, 2 * math.tau / 3)]
    middle = np.stack([few % side + .5, few // side + .5], 1)
    uv = np.stack([middle + .42 * np.array((math.cos(a), math.sin(a))) for a in (0, math.tau / 3, 2 * math.tau / 3)], 1) / (side, rows)
    obj = sampler("Samples " + part, np.stack(corner, 1).reshape(-1, 3), np.arange(len(few) * 3).reshape(-1, 3), uv.reshape(-1, 2), kinds[few], materials, np.repeat(notes[few], 3, 0))
    if lit:
        near.objects.link(obj)
    objects.append((obj, image))
for part, lit in (("near", True), ("rest", False)):
    points, faces, uvs = [], [], []
    for item in charts.items:
        if item["near"] != lit:
            continue
        first = sum(map(len, points))
        if item["grid"]:
            grid, up, quads = item["grid"]
            points.append(grid + up * .004)
            faces.append(quads + first)
            x, y = charts.place(item, grid[:, 0] - item["corner"][0], grid[:, 1])
            uvs.append(np.stack([x, y], 1)[quads].reshape(-1, 2))
        else:
            u, v = (np.array(k) for k in ((0, item["wide"], item["wide"], 0), (0, 0, item["high"], item["high"])))
            out = np.cross(item["u"], item["v"]) * (.002 if lit else .004)
            points.append(item["corner"] + u[:, None] * item["u"] + v[:, None] * item["v"] + out)
            faces.append(np.array([[0, 1, 2, 3]]) + first)
            uvs.append(np.stack(charts.place(item, u, v), 1))
    if not faces:
        continue
    faces = np.concatenate(faces)
    obj = sampler("Map " + part, np.concatenate(points), faces, np.concatenate(uvs) / (WIDE, charts.high), np.zeros(len(faces)), [white])
    if lit:
        near.objects.link(obj)
    objects.append((obj, map_image))

cast_doctor = [part for root in folk.values() if root == folk["doctor"] for part in (root, *root.children_recursive)]
shown = [part for part in cast_doctor if not part.hide_render]

# What the page needs to know about the shapes. All skies must get the same.
if not os.path.exists(os.path.join(start.OUT, WHAT + "_shapes.npz")) or "shapes" in start.ARGS:
    arrays, facts = {}, {"map": [WIDE, charts.high], "samples": catalogue.count, "side": side, "air": air, "air_first": air_first, "materials": [], "piles": [], "people": {}, "plants": {}, "charts": [], "places": places, "campus": campus.layout()}
    facts["materials"] = facts_of

    def keep(name, pile):
        arrays[name + ".points"], arrays[name + ".normals"], arrays[name + ".triangles"] = pile.points.astype(np.float32), pile.normals.astype(np.float32), pile.triangles.astype(np.int32)
        arrays[name + ".material"], arrays[name + ".extra"], arrays[name + ".notes"] = pile.material.astype(np.int16), pile.extra.astype(np.int16), pile.notes.astype(np.float32)

    for (region, is_near_), pile in piles.items():
        name = f"pile {region} {int(is_near_)}"
        keep(name, pile)
        facts["piles"].append(dict(name=name, first=pile.first))
    for who, person in crowd.items():
        keep("person " + who, person["pile"])
        place, turn, _ = STAND[who] if who in STAND else (tuple(folk[who].matrix_world.to_translation()), math.degrees(folk[who].matrix_world.to_euler().z), 1)
        facts["people"][who] = dict(first=person["first"], place=list(place), turn=turn, pivots=person["pivots"], scale=person["scale"])
    for label, plant in plants.items():
        keep("plant " + label, plant["wood"])
        for i, leaf in enumerate(plant["leaves"]):
            arrays[f"plant {label}.leaf{i}"] = leaf["points"].astype(np.float32)
            arrays[f"plant {label}.leafnormal{i}"] = leaf["normals"].astype(np.float32)
        facts["plants"][label] = dict(first=[int(f) for f in plant["first"]], leaves=[dict(each=l["each"], count=len(l["points"]), material=l["material"], name=l["name"]) for l in plant["leaves"]], moves=[m.tolist() for m in plant["moves"]])
    for i, item in enumerate(charts.items):
        fact = dict(size=item["size"], at=item["at"], turned=bool(item["turned"]), tint=[float(c) for c in item["tint"]], kind=item["kind"], shine=[float(s) for s in item["shine"]], wide=float(item["wide"]), high=float(item["high"]),
                    corner=[float(c) for c in item["corner"]], u=[float(c) for c in item["u"]], v=[float(c) for c in item["v"]], near=bool(item["near"]))
        if item["grid"]:
            arrays[f"chart {i}.points"], arrays[f"chart {i}.normals"], arrays[f"chart {i}.faces"] = (np.asarray(a, np.float32 if k < 2 else np.int32) for k, a in enumerate(item["grid"]))
        else:
            fact["polygon"] = item["polygon"].tolist()
        facts["charts"].append(fact)
    np.savez_compressed(os.path.join(start.OUT, WHAT + "_shapes.npz"), **arrays)
    json.dump(facts, open(os.path.join(start.OUT, WHAT + "_shapes.json"), "w"), default=float)
    start.say("shapes saved", len(arrays))

if samples:
    start.cycles(scene, 256, 128, samples)
    scene.cycles.use_adaptive_sampling = scene.cycles.use_denoising = False
    scene.render.bake.use_selected_to_active = False

    def bake(obj, target, kind, passes):
        for material in obj.data.materials:
            tree = material.node_tree
            node = tree.nodes.get("Bake") or tree.nodes.new("ShaderNodeTexImage")
            node.name, node.image = "Bake", target
            for other in tree.nodes:
                other.select = False
            node.select, tree.nodes.active = True, node
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.bake(type=kind, pass_filter=passes, margin=0, use_clear=False, target="IMAGE_TEXTURES", save_mode="INTERNAL")
        start.say("baked", obj.name, kind)

    def pixels(target):
        out = np.empty(target.size[0] * target.size[1] * 4, np.float32)
        target.pixels.foreach_get(out)
        return out.reshape(target.size[1], target.size[0], 4)

    SHARES = {"Samples near": 1, "Samples rest": 1 if STORE else .4, "Map near": 1.6, "Map rest": .4}  # the light map gets its grain taken out later, but on the white desk and shelves you would still see clouds of it. Far away nobody sees it.
    for obj, target in objects:
        scene.cycles.samples = max(4, round(samples * SHARES[obj.name]))
        for part in shown:
            part.hide_render = not obj.name.startswith("Samples")  # he walks around, so he leaves no shadow in one place
        if obj.name.startswith("Samples"):
            bake(obj, target, "COMBINED", {"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "EMIT"})
        else:
            bake(obj, target, "DIFFUSE", {"DIRECT", "INDIRECT"})
    np.savez(os.path.join(start.OUT, f"{WHAT}_light_{sky}.npz"), samples=pixels(image)[..., :3], map=pixels(map_image)[..., :3], check=positions[::97].astype(np.float32))
    start.say("light saved")

if STORE:  # the rest is the same as in the clinic
    start.say("done")
    sys.exit()

# What shiny things mirror: the room and the garden in small, all around
if samples and "air" not in start.ARGS:
    for obj, _ in objects:
        obj.hide_render = True
    data = bpy.data.cameras.new("Camera")
    data.type, data.panorama_type, data.clip_end, data.clip_start = "PANO", "EQUIRECTANGULAR", 5000, .02
    scene.camera = link(bpy.data.objects.new("Camera", data))
    scene.camera.rotation_euler = (math.pi / 2, 0, 0)
    start.cycles(scene, 512, 256, 16, transparent=True)
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode, scene.render.image_settings.color_depth = "OPEN_EXR", "RGBA", "16"
    for where, eye in (("in", (2.0, 1.75, 1.35)), ("out", (1.5, -3.6, 1.35))):
        scene.camera.location = eye
        scene.render.filepath = os.path.join(start.OUT, f"walk_mirror_{sky}_{where}.exr")
        bpy.ops.render.render(write_still=True)
    start.say("mirrors")

# How the renders turn light into colours: a cube of colours, for light from nothing to 64
scene.view_settings.exposure += {"day": 0, "dusk": -.12, "night": -.25}[sky]  # like in pov.py
size = 32
steps = 2 ** (np.linspace(0, 1, size) * 16 - 10)
steps[0] = 0
blue, green, red = np.meshgrid(steps, steps, steps, indexing="ij")
cube = np.stack([red, green, blue, np.ones_like(red)], -1).transpose(1, 0, 2, 3).reshape(size, size * size, 4)
table = bpy.data.images.new("tone", size * size, size, float_buffer=True, alpha=False)
table.pixels.foreach_set(cube[::-1].astype(np.float32).ravel())  # Blender keeps the lowest row first
settings = scene.render.image_settings
settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGB", "8"
table.save_render(os.path.join(start.OUT, f"walk_tone_{sky}.png"), scene=scene)
start.say("done")
