"""Makes the files for the clinic that you can walk through, from what walk.py left in out/: walk_finish.py sky...
The storage room and its door come from a scene of their own (walk.py ... store), and take the place of what was there.
walk.bin has the shapes and where the walls are, and walk-<sky>.bin the light of every point. Both are packed with gzip.
Pictures: walk-<sky>-map.webp is the light on flat faces, -far.webp the sky and the sea, -mirror.webp what shiny things reflect, and -tone.png the colours of light."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
skies = start.ARGS
start.begin("walk_finish_" + "_".join(skies))
import gzip
import json
import shutil
import time
import bpy
import numpy as np
import campus
import inside
from clinic import BACK, CEILING
from dome import backdrop
from inside import DOOR, END, HALF, HINGE
from lib import rgb
from people import CREAM, LACES, WEARS
from paint import FOLDER, buffer, read, resize, save



def load(what):
    """The shapes, the facts about them, and the light of every sky."""
    out = lambda name: os.path.join(start.OUT, f"{what}_{name}")
    lights = {}
    for sky in skies:
        with np.load(out(f"light_{sky}.npz")) as found:
            lights[sky] = dict(samples=found["samples"].reshape(-1, 3), map=found["map"], check=found["check"])
        assert np.allclose(lights[sky]["check"], lights[skies[0]]["check"], atol=1e-3), "the skies have different shapes"
    with np.load(out("shapes.npz")) as found:
        return {name: found[name] for name in found.files}, json.load(open(out("shapes.json"))), lights


shapes, facts, lights = load("walk")
kinds = facts["materials"]
WIDE, HIGH = facts["map"]

# The storage room goes behind everything else: in the lists, and below it on the light map
store_shapes, store, store_lights = load("store")
for name in store_shapes:
    if name.endswith(".material"):
        store_shapes[name] = store_shapes[name] + len(kinds)
shapes |= store_shapes
kinds += store["materials"]
count = len(lights[skies[0]]["samples"])
for thing in (*store["piles"], store):
    key = "air_first" if thing is store else "first"
    thing[key] += count
for chart in store["charts"]:
    chart["at"][1] += HIGH
HIGH += store["map"][1]
for sky in skies:
    lights[sky] = {name: np.concatenate([lights[sky][name], store_lights[sky][name]]) for name in ("samples", "map")}
ALL = count + len(store_lights[skies[0]]["samples"])


# Making room: what lies in one of these boxes is cut out of the clinic ------------------------------------------------------------

EDGE = .0005
BOXES = [((END + .05, .06 - EDGE, -.001), (12.44 + EDGE, BACK + .005, CEILING + EDGE)),  # the closed room behind the wall
         ((END - .12, DOOR - HALF - EDGE, .0008), (END + .06, DOOR + HALF + EDGE, 2.0805)),  # the door, and the wall behind it
         ((END - .0305, DOOR - .4, 2.24), (END - .0228, DOOR + .4, 2.38))]  # the words above it


def clip(shares, side):
    """The part of a flat shape where side is not below 0. A shape is a list of points, and every point has a share of each corner."""
    out = []
    for i in range(len(shares)):
        j = (i + 1) % len(shares)
        if side[i] >= 0:
            out.append(shares[i])
        if side[i] * side[j] < 0:
            t = side[i] / (side[i] - side[j])
            out.append(shares[i] * (1 - t) + shares[j] * t)
    return np.array(out).reshape(-1, shares.shape[1])


def beyond(corners):
    """The pieces of a flat shape that lie in none of the boxes, or None when it touches none of them."""
    pieces, touched = [np.eye(len(corners))], False
    for low, high in BOXES:
        now = []
        for whole in pieces:
            p, parts, rest = whole @ corners, [], whole
            if (p.min(0) < high).all() and (p.max(0) > low).all():
                for axis in range(3):
                    for sign, limit in ((-1, low[axis]), (1, high[axis])):
                        side = sign * (rest @ corners[:, axis] - limit)
                        parts.append(clip(rest, side))
                        rest = clip(rest, -side)
                        if len(rest) < 3:
                            break
                    if len(rest) < 3:
                        break
                if len(rest) >= 3:
                    touched = True
                    now += [part for part in parts if len(part) >= 3]
                    continue
            now.append(whole)
        pieces = now
    return pieces if touched else None


extra_light = []  # for every new point: the three samples around it, and its share of each


def opened(first, p, triangles):
    """Cuts the boxes out of triangles. Returns the new triangles, and the corners and shares of the points that they need."""
    a = p[triangles]
    near = np.zeros(len(triangles), bool)
    for low, high in BOXES:
        near |= (a.min(1) < high).all(1) & (a.max(1) > low).all(1)
    keep, new, corners, shares = ~near, [], [], []
    for i in np.flatnonzero(near):
        pieces = beyond(a[i].astype(float))
        if pieces is None:
            keep[i] = True
            continue
        for piece in pieces:
            at = len(p) + len(corners)
            corners += [triangles[i]] * len(piece)
            shares += list(piece)
            new += [(at, at + k, at + k + 1) for k in range(1, len(piece) - 1)]
    corners, shares = np.array(corners, np.int64).reshape(-1, 3), np.array(shares).reshape(-1, 3)
    source = np.concatenate([first + np.arange(len(p)), ALL + sum(len(s) for _, s in extra_light) + np.arange(len(corners))])
    extra_light.append((first + corners, shares))
    return np.concatenate([triangles[keep], np.array(new, triangles.dtype).reshape(-1, 3)]), corners, shares, source


# Packing: every column is saved as steps from one value to the next, and the low and the high bytes apart. gzip likes that. -----------

class Pack:
    def __init__(self):
        self.lists, self.data = {}, []

    def add(self, name, values):
        values = np.asarray(values)
        values = values.reshape(len(values), -1)
        size = values.dtype.itemsize
        self.lists[name] = [size, values.shape[1], len(values)]
        for column in values.T:
            steps = np.diff(column.astype(np.int64), prepend=0)
            if size == 4:
                steps = np.where(steps < 0, -2 * steps - 1, 2 * steps)
            steps = steps.astype(np.uint64)
            for byte in range(size):
                self.data.append(((steps >> np.uint64(8 * byte)) & np.uint64(255)).astype(np.uint8).tobytes())

    def save(self, name, **more):
        head = json.dumps({"lists": self.lists, **more}, separators=(",", ":"), default=float).encode()
        path = os.path.join(FOLDER, name + ".bin")
        with open(path, "wb") as file:
            file.write(gzip.compress(len(head).to_bytes(4, "little") + head + b"".join(self.data), 9, mtime=0))
        start.say(name, os.path.getsize(path) // 1024, "KB")


def octa(n):
    """A direction in two bytes."""
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9)
    x, y = n[:, 0], n[:, 1]
    low = n[:, 2] < 0
    x, y = np.where(low, (1 - np.abs(y)) * np.where(x >= 0, 1, -1), x), np.where(low, (1 - np.abs(x)) * np.where(y >= 0, 1, -1), y)
    return np.round(np.stack([x, y], 1) * 127 + 128).astype(np.uint8)


def shine(gloss):
    return np.clip(np.round(np.asarray(gloss) * (400, 255)), 0, 255).astype(np.uint8)


def boxed(points):
    """Points as whole numbers in a box."""
    low, size = points.min(0), np.maximum(np.ptp(points, 0), 1e-4)
    return np.round((points - low) / size * 65535).astype(np.uint16), [*low.tolist(), *size.tolist()]


def sort_near(points, triangles, group):
    """Triangles that are close together follow each other, and the points come in the order in which they are used."""
    middle = points[triangles].mean(1)
    cell = ((middle - middle.min(0)) / max(np.ptp(middle, 0).max(), 1e-6) * 1023).astype(np.int64)
    code = sum(((cell[:, axis] >> bit) & 1) << (3 * bit + axis) for bit in range(10) for axis in range(3))
    triangles = triangles[np.lexsort((code, group[triangles[:, 0]]))]
    used, first = np.unique(triangles.ravel(), return_index=True)
    order = used[np.argsort(first)]
    place = np.zeros(len(points), np.int64)
    place[order] = np.arange(len(order))
    return order, place[triangles]


pack, orders = Pack(), []
gloss = shine([m["gloss"] for m in kinds])
points, faces, parts, count, corners, standing = [], [], [], 0, 0, {}


TONES = np.array([rgb(c)[:3] for c in ("#3f9355", "#e8b923", "#db7f42", "#7a69b8")])


def cloth(name):
    """What is woven into the uniform, like in people.py: its colour in every point, and the same without the trim, which the page draws."""
    material, notes = np.array([m["name"].split(".")[0] == "Uniform" for m in kinds])[shapes[name + ".material"]], shapes[name + ".notes"]
    _, trim, along, seam, _ = notes.T
    plain = np.where(material[:, None], np.array(rgb(CREAM)[:3]) * (1 - seam[:, None] * (1 - np.array((.50, .44, .38)))), 1)
    part = along / .019
    on = material & (trim > np.abs((part - np.floor(part)) * 2 - 1) * .55 + .03)
    return np.where(on[:, None], TONES[np.floor(part).astype(int) % 4], plain), plain, np.stack([np.where(material, trim, 0), np.where(material, along + 1, 0) / 2], 1)


def round_eyes(name, pivots, p, n, material, extra, triangles, woven):
    """Smooth eyeballs instead of the simple ones. Their light comes from the old points, and is the same all over."""
    eye = np.array([m["name"] == "Eye" for m in kinds])[material]
    source, triangles = np.arange(len(p)), triangles[~eye[triangles].any(1)]
    for i in range(2):
        old = np.flatnonzero(eye & (extra[:, 0] == 2 + i))
        middle = np.array(pivots[f"eye {i}"])
        size = np.linalg.norm(p[old] - middle, axis=1).max()
        away, around = (a.ravel() for a in np.meshgrid(np.radians(np.linspace(0, 105, 13)), np.linspace(0, 2 * np.pi, 25), indexing="ij"))
        way = np.stack([np.sin(away) * np.cos(around), -np.cos(away), np.sin(away) * np.sin(around)], 1)
        a = (np.arange(12)[:, None] * 25 + np.arange(24)).ravel()
        triangles = np.concatenate([triangles, np.concatenate([np.stack([a, a + 1, a + 25], 1), np.stack([a + 1, a + 26, a + 25], 1)]) + len(p)])
        same = np.full(len(way), old[0])
        p, n, source = np.concatenate([p, middle + way * size]), np.concatenate([n, way]), np.concatenate([source, source[same]])
        both = extra[same].copy()
        both[:, 1:] = 255, 0
        material, extra, woven, eye = np.concatenate([material, material[same]]), np.concatenate([extra, both]), np.concatenate([woven, woven[same]]), np.concatenate([eye, eye[same]])
    return p, n, material, extra, triangles, woven, source


BLOCK, SMALL = 30, .06  # the college is cut into blocks of so many metres. A face with less than so many square metres is only drawn near you.


def solid(name, first, **more):
    """One group of shapes in the big list. The page draws it with one call, or the college with one for every block that it sees."""
    p, n, material, extra, triangles = (shapes[f"{name}.{k}"] for k in ("points", "normals", "material", "extra", "triangles"))
    woven, source = cloth(name)[2], first + np.arange(len(p))
    if name.startswith("pile"):  # nothing here has bones, so their place says what it is made of, and which window it is. On glass, cloth says where.
        made, notes, extra = np.array([m.get("surface", 0) for m in kinds])[material], shapes[name + ".notes"], extra.copy()
        glass = np.isin(made, (7, 8))
        extra[:, 0], extra[:, 1] = made, np.where(glass, np.round(notes[:, 4]), 0)
        woven = np.where(glass[:, None], notes[:, [2, 1]], woven)
    if name.startswith("pile clinic"):
        triangles, corners_, shares, source = opened(first, p, triangles)
        p, n, woven = (np.concatenate([v, np.einsum("ij,ijk->ik", shares, v[corners_])]) for v in (p, n, woven))
        material, extra = (np.concatenate([v, v[corners_[:, 0]]]) for v in (material, extra))
    if "pivots" in more:
        p, n, material, extra, triangles, woven, source = round_eyes(name, more["pivots"], p, n, material, extra, triangles, woven)
        source = source + first
    standing[name] = p, triangles
    if not name.startswith("pile") or not len(p) or p[:, 1].mean() > -7:
        return place(name, p, n, material, extra, triangles, woven, source, **more)
    ring = p[triangles]
    small = (extra[triangles[:, 0], 0] > 31) | (np.linalg.norm(np.cross(ring[:, 1] - ring[:, 0], ring[:, 2] - ring[:, 0]), axis=1) / 2 < SMALL)
    where = np.floor(ring.mean(1)[:, :2] / BLOCK).astype(int)
    for x, y, few in np.unique(np.column_stack([where, small]), axis=0):
        on = triangles[(where == (x, y)).all(1) & (small == few)]
        used, new = np.unique(on, return_inverse=True)
        place(name, p[used], n[used], material[used], extra[used], new.reshape(-1, 3), woven[used], source[used], small=bool(few))


def place(name, p, n, material, extra, triangles, woven, source, **more):
    global count, corners
    order, triangles = sort_near(p, triangles, extra[:, 2])
    group = extra[order, 2][triangles[:, 0]]
    whole, box = boxed(p[order])
    points.append((whole, octa(n[order]), gloss[material[order]], extra[order, :2].astype(np.uint8), np.round(np.clip(woven[order], 0, 1) * 65535).astype(np.uint16)))
    faces.append(triangles + count)
    parts.append(dict(name=name.split(" ", 1)[1], box=box, first=corners, counts=[int((group == g).sum()) * 3 for g in range(3)], **more))
    orders.append(source[order])
    count += len(order)
    corners += triangles.size


for pile in facts["piles"] + store["piles"]:
    solid(pile["name"], pile["first"])
for who, person in facts["people"].items():
    solid("person " + who, person["first"], place=person["place"], turn=person["turn"], pivots=person["pivots"], scale=person["scale"], person=who)
for i, name in enumerate(("points", "normals", "shine", "bones", "cloth")):
    pack.add(name, np.concatenate([p[i] for p in points]))
pack.add("faces", np.concatenate(faces).astype(np.uint32).reshape(-1))

def coarser(p, n, triangles, cell):
    """The same wood with fewer triangles, for a tree far away. It uses the same points: in every cell, those that look the same way become one.
    No branch loses its middle, because each one keeps its four sides."""
    side = np.abs(n).argmax(1)
    side = side * 2 + (n[np.arange(len(n)), side] > 0)
    _, group = np.unique(np.column_stack([np.floor(p / cell).astype(int), side]), axis=0, return_inverse=True)
    group = group.reshape(-1)
    many = np.bincount(group)
    middle = np.stack([np.bincount(group, p[:, i]) / many for i in range(3)], 1)
    order = np.lexsort((((p - middle[group]) ** 2).sum(1), group))
    chosen = order[np.r_[0, np.cumsum(many)[:-1]]]  # the real point that is nearest to the middle of its group
    small = chosen[group[triangles]]
    small = small[(small[:, 0] != small[:, 1]) & (small[:, 1] != small[:, 2]) & (small[:, 0] != small[:, 2])]
    return small[np.unique(np.sort(small, axis=1), axis=0, return_index=True)[1]]


plants = []
for n, (label, plant) in enumerate(facts["plants"].items()):
    name = "plant " + label
    leaf_points = [shapes[f"{name}.leaf{i}"].reshape(-1, 3) for i in range(len(plant["leaves"]))]
    leaf_normals = [np.repeat(shapes[f"{name}.leafnormal{i}"], leaf["each"], 0) for i, leaf in enumerate(plant["leaves"])]
    leaf_shine = [np.repeat(gloss[[leaf["material"]]], leaf["count"] * leaf["each"], 0) for leaf in plant["leaves"]]
    leaves, at = [], 0
    for leaf in plant["leaves"]:
        fan = np.array([(0, 1, 2), (0, 2, 3)] if leaf["each"] == 4 else [(0, 1, 3), (0, 3, 2), (2, 3, 4)])
        leaves.append((np.arange(leaf["count"])[:, None, None] * leaf["each"] + fan + at).reshape(-1, 3))
        at += leaf["count"] * leaf["each"]
    order, triangles = sort_near(shapes[name + ".points"], shapes[name + ".triangles"], shapes[name + ".extra"][:, 2])
    far = [coarser(shapes[name + ".points"][order], shapes[name + ".normals"][order], triangles, cell) for cell in (.16, .42)]
    print(name, "wood", len(triangles), [len(one) for one in far])
    whole, box = boxed(np.concatenate([*leaf_points, shapes[name + ".points"][order]]))
    pack.add(f"plant{n}.points", whole)
    pack.add(f"plant{n}.normals", octa(np.concatenate([*leaf_normals, shapes[name + ".normals"][order]])))
    pack.add(f"plant{n}.shine", np.concatenate([*leaf_shine, gloss[shapes[name + ".material"][order]]]))
    pack.add(f"plant{n}.faces", np.concatenate([triangles + at, *leaves, *(one + at for one in far)]).astype(np.uint32).reshape(-1))  # the wood first, so that a tree far away can leave out leaves. Its simple wood comes last.
    plants.append(dict(box=box, leaves=[[leaf["count"], leaf["each"]] for leaf in plant["leaves"]], wood=len(order), woodCorners=int(triangles.size), far=[int(one.size) for one in far], moves=np.array(plant["moves"]).transpose(0, 2, 1).reshape(-1, 16).round(4).tolist(), order=order, first=plant["first"]))


# Flat faces ------------------------------------------------------------------------------------------

first_light = np.maximum.reduce([lights[sky]["map"] for sky in skies])
for i, chart in enumerate(facts["charts"]):
    chart["name"] = f"chart {i}"
own = len(facts["charts"])
facts["charts"] += store["charts"]


def inside_of(chart):
    """The pixels of a chart that lie on its face."""
    w, h = chart["size"]
    if "polygon" not in chart:
        return np.ones((h, w), bool)
    x, y = np.meshgrid((np.arange(w) + .5) / w * chart["wide"], (np.arange(h) + .5) / h * chart["high"])
    ring, on = np.array(chart["polygon"]), np.ones((h, w), bool)
    if np.sum(ring[:, 0] * np.roll(ring[:, 1], -1) - ring[:, 1] * np.roll(ring[:, 0], -1)) < 0:
        ring = ring[::-1]
    for a, b in zip(ring, np.roll(ring, -1, 0)):
        on &= (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > -1e-4
    return on


def cut(picture, chart):
    (w, h), (x, y) = chart["size"], chart["at"]
    return picture[y:y + w, x:x + h].transpose(1, 0, 2) if chart["turned"] else picture[y:y + h, x:x + w]


flats = {True: [], False: []}
for i, chart in enumerate(facts["charts"]):
    chart["on"] = inside_of(chart)
    chart["seen"] = bool(chart["on"].any()) and float(cut(first_light, chart)[chart["on"]].max()) > .004  # the others lie against something
    if not chart["seen"]:
        continue
    u, v, corner = (np.array(chart[k]) for k in ("u", "v", "corner"))
    if "polygon" in chart:
        ring = np.array(chart["polygon"])
        pieces = beyond(corner + ring[:, :1] * u + ring[:, 1:] * v) if i < own and chart["corner"][1] > -5 else None
        rings = [ring] if pieces is None else [piece @ ring for piece in pieces]
        if not rings:
            continue  # all of it is gone
        first = np.cumsum([0, *map(len, rings)])
        tris = np.array([(at, at + k, at + k + 1) for at, one in zip(first, rings) for k in range(1, len(one) - 1)])
        ring = np.concatenate(rings)
        p = corner + ring[:, :1] * u + ring[:, 1:] * v
        n = np.repeat(np.cross(u, v)[None], len(ring), 0)
        a, b = ring.T
    else:
        p, n, quads = (shapes[f"{chart['name']}.{k}"] for k in ("points", "normals", "faces"))
        tris = quads[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3)
        a, b = p[:, 0] - corner[0], p[:, 1]
    (w, h), (x, y) = chart["size"], chart["at"]
    # How far it is to every edge of the face. The last one is the edge at the top.
    border = np.stack([a, chart["wide"] - a, b, chart["high"] - b], 1)
    border = np.roll(border, 3 - int(np.argmax([-u[2], u[2], -v[2], v[2]])), 1) if "polygon" in chart else np.full((len(p), 4), 300.)
    a, b = a / chart["wide"] * w, b / chart["high"] * h
    uv = np.stack([x + b, y + a] if chart["turned"] else [x + a, y + b], 1)
    tint = np.clip(np.array(chart["tint"]), 0, 1) ** (1 / 2.2) * 255
    close = p[:, 0].min() > -1 and p[:, 0].max() < 13.2 and p[:, 1].min() > -1 and p[:, 1].max() < 4
    flats[close].append((p, n, uv, np.repeat([[*tint, chart["kind"]]], len(p), 0), np.repeat(shine(chart["shine"])[None], len(p), 0), tris, np.clip(np.round(border * 200), 0, 65535).astype(np.uint16)))
flat_parts, columns, tris_all, at, corner_at = [], [], [], 0, 0
for close, items in flats.items():
    p = np.concatenate([i[0] for i in items])
    whole, box = boxed(p)
    columns.append((whole, octa(np.concatenate([i[1] for i in items])), np.round(np.concatenate([i[2] for i in items]) * 16).astype(np.uint16), np.round(np.concatenate([i[3] for i in items])).astype(np.uint8), np.concatenate([i[4] for i in items]), np.concatenate([i[6] for i in items])))
    tris = []
    for item in items:
        tris.append(item[5] + at)
        at += len(item[0])
    tris = np.concatenate(tris)
    tris_all.append(tris)
    flat_parts.append(dict(box=box, first=corner_at, count=int(tris.size)))
    corner_at += tris.size
for i, name in enumerate(("points", "normals", "uv", "tint", "shine", "border")):
    pack.add("flat." + name, np.concatenate([c[i] for c in columns]))
pack.add("flat.faces", np.concatenate(tris_all).astype(np.uint32).reshape(-1))
start.say("flat faces", sum(c["seen"] for c in facts["charts"]), "of", len(facts["charts"]), "all points", count, "corners", corners)


# Where you can walk: how far every spot is from the next wall, in steps of 2 cm -------------------------------------------

X0, Y0, CELL, NX, NY = -106.0, -162.8, .1, 1480, 1756
blocked = np.zeros((NY, NX), bool)


def block(p, triangles, low=.16, high=1.55):
    """Marks what stands in the way between the knees and the head."""
    a, b, c = (p[triangles[:, i]] for i in range(3))
    keep = (np.minimum(np.minimum(a, b), c)[:, 2] < high) & (np.maximum(np.maximum(a, b), c)[:, 2] > low)
    a, b, c = a[keep], b[keep], c[keep]
    longest = np.max([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)], 0)
    for steps in (1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024):
        few = (np.ceil(longest / .07) <= steps) & (np.ceil(longest / .07) > steps // 2 if steps > 1 else True)
        for k in np.flatnonzero(few) if steps > 32 else [few] if few.any() else []:
            s, t = np.meshgrid(np.linspace(0, 1, steps + 1), np.linspace(0, 1, steps + 1))
            on = s + t <= 1.0001
            s, t = s[on][:, None, None], t[on][:, None, None]
            q = (np.atleast_2d(a[k]) * (1 - s - t) + np.atleast_2d(b[k]) * s + np.atleast_2d(c[k]) * t).reshape(-1, 3)
            q = q[(q[:, 2] > low) & (q[:, 2] < high)]
            x, y = ((q[:, 0] - X0) / CELL).astype(int), ((q[:, 1] - Y0) / CELL).astype(int)
            fits = (x >= 0) & (y >= 0) & (x < NX) & (y < NY)
            blocked[y[fits], x[fits]] = True


for name, (p, triangles) in standing.items():
    if not name.startswith("pile door"):  # walk.js opens and shuts it
        block(p, triangles)
for close, items in flats.items():
    for p, n, _, tint, _, tris, _ in items:
        if tint[0, 3] not in (1, 2, 3, 4):
            block(p, tris)
for label, plant in facts["plants"].items():
    for move in np.array(plant["moves"]):
        p = shapes[f"plant {label}.points"]
        block(p @ move[:3, :3].T + move[:3, 3], shapes[f"plant {label}.triangles"])
for who in ("nurse", "student", "waiting"):
    person = facts["people"][who]
    turn = np.radians(person["turn"])
    p = shapes[f"person {who}.points"] @ np.array(((np.cos(turn), -np.sin(turn), 0), (np.sin(turn), np.cos(turn), 0), (0, 0, 1))).T + person["place"]
    block(p, shapes[f"person {who}.triangles"])
ys, xs = np.mgrid[0:NY, 0:NX]
wx, wy = X0 + (xs + .5) * CELL, Y0 + (ys + .5) * CELL
for x, y, turn, _, kind in facts["campus"].get("parked", ()):  # the page draws the parked cars
    along, across = (wx - x) * np.cos(np.radians(turn)) + (wy - y) * np.sin(np.radians(turn)), (wy - y) * np.cos(np.radians(turn)) - (wx - x) * np.sin(np.radians(turn))
    blocked |= (np.abs(along) < 2.3) & (np.abs(across) < .9)
shore = 10.1 + .55 * np.sin(wx * .31 + .6) + .28 * np.sin(wx * .83) + .10 * np.sin(wx * 2.1)
blocked |= (wy > shore + .45) | (wx > 12.4) & (wx < 12.6) & (wy > 0) & (wy < 3.1) | (wx < -90) & (wy > -7.2)
blocked[[0, -1]] = blocked[:, [0, -1]] = True
near_x, near_y = np.where(blocked, xs, -9999), np.where(blocked, ys, -9999)
for step in (256, 128, 64, 32, 16, 8, 4, 2, 1, 1):
    for dx, dy in ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)):
        sx, sy = np.clip(xs + dx * step, 0, NX - 1), np.clip(ys + dy * step, 0, NY - 1)
        tx, ty = near_x[sy, sx], near_y[sy, sx]
        better = (tx - xs) ** 2 + (ty - ys) ** 2 < (near_x - xs) ** 2 + (near_y - ys) ** 2
        near_x, near_y = np.where(better, tx, near_x), np.where(better, ty, near_y)
far = np.hypot(near_x - xs, near_y - ys) * CELL
pack.add("walls", np.clip(np.round(far / .02), 0, 255).astype(np.uint8).reshape(-1))
start.say("walls", round(float((far > .28).mean()), 2), "free")

lamps = [[x, y, 2.66, .30] for x in (.95, 2.05, 3.15, 4.25, 5.35, 6.45, 7.55, 8.65) for y in (.75, 2.05)] + [[x, y, 3.155, .9] for x, y in campus.LAMPS]
pack.save("walk", parts=parts, flats=flat_parts, plants=[{k: v for k, v in p.items() if k not in ("order", "first")} for p in plants], map=[WIDE, HIGH], grid=[X0, Y0, CELL, NX, NY], campus=facts["campus"], air=[facts["air"][0], len(facts["air"])], lamps=lamps,
          store=dict(places=store["places"], door=[END, DOOR, HALF], hinge=HINGE, room=inside.STORE, panels=inside.PANELS))


# The light of every sky -----------------------------------------------------------------------------------

def shared(colour):
    """Light in four bytes: red, green and blue, and how bright all three are."""
    colour = np.maximum(np.nan_to_num(colour), 0)
    power = np.clip(np.ceil(np.log2(np.maximum(colour.max(1), 1e-3))), -9, 6)
    return np.concatenate([np.round(np.minimum(colour / 2 ** power[:, None], 1) * 255), power[:, None] + 128], 1).astype(np.uint8)


def around(values, reach):
    """The sum of everything in a square around each pixel."""
    for axis in (0, 1):
        wide = np.pad(values, [(reach + 1, reach) if k == axis else (0, 0) for k in (0, 1)]).cumsum(axis)
        values = np.take(wide, np.arange(2 * reach + 1, wide.shape[axis]), axis) - np.take(wide, np.arange(0, wide.shape[axis] - 2 * reach - 1), axis)
    return values


def covered(lit, on):
    """The pixels of a wall that lie behind something, and the ring around them that is half behind it. lit has to be the light of the day,
    for every sky: then a wall has some light everywhere, and at night a window that is on would shine on the wall behind it."""
    mean = around(lit * on, 1) / np.maximum(around(on.astype(float), 1), 1)
    seen = mean[on & (mean > .1 * np.percentile(mean[on], 90))]
    if not len(seen):
        return on & False
    dark = on & (lit < .12 * np.median(seen))
    core = dark & (around(dark.astype(float), 1) >= 5)  # one dark pixel is only grain, but one without any light is not
    core = dark & (around(core.astype(float), 1) > 0) | on & (lit < .002 * np.median(seen))
    return on & (around(core.astype(float), 1) > 0)


def quiet(part, on, reach=3):
    """Takes the grain out of a wall of the college, which has few pixels, and keeps the edges of the shadows. Grain jumps from every pixel
    to the next one in both directions, and an edge only in one. Where there is more change than that, the wall stays as it is."""
    n = np.maximum(around(on.astype(float), reach), 1)
    mean = np.stack([around(part[..., k] * on, reach) for k in range(3)], 2) / n[..., None]
    lit = part.sum(2) * on
    change = np.maximum(around(lit ** 2, reach) / n - (around(lit, reach) / n) ** 2, 1e-12)
    grain = []
    for axis in (0, 1):
        both = on & np.roll(on, 1, axis)
        both[(0, slice(None)) if axis == 0 else (slice(None), 0)] = False
        grain.append(around(np.where(both, lit - np.roll(lit, 1, axis), 0) ** 2, reach) / np.maximum(around(both.astype(float), reach), 1) / 2)
    keep = np.clip(1 - 1.4 * np.minimum(*grain) / change, 0, 1)[..., None]
    return np.where(on[..., None], mean + keep * (part - mean), part)


def even(part, on):
    """Takes weak stains out of a wall: every pixel gets the mean light of those around it that are about as bright, first of the near ones and
    then of others further away. The edge of a shadow is much stronger than a stain, so it stays."""
    edge = 8
    part, on = np.pad(part, [(edge, edge), (edge, edge), (0, 0)]), np.pad(on, edge)
    for step in (1, 2, 4):
        bright = np.log(np.maximum(around(part.sum(2) * on, 1) / np.maximum(around(on.astype(float), 1), 1), 1e-4))
        total, n = np.zeros_like(part), np.zeros(on.shape)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                like = lambda values: np.roll(values, (dy * step, dx * step), (0, 1))
                share = like(on) * np.exp(-((bright - like(bright)) / .4) ** 2)
                total += like(part) * share[..., None]
                n += share
        part = np.where(on[..., None], total / np.maximum(n, 1e-6)[..., None], part)
    return part[edge:-edge, edge:-edge]


def clean(picture):
    """Takes the grain out of the light map, strip by strip: for all of it at once Blender needs so much memory that it may leave the grain in."""
    more = 32
    rough = lambda part: float(np.abs(np.diff(part[..., 1], 2, 1)).mean())

    def strips(begin, end, strip):
        done = []
        for first in range(begin, end, strip):
            low, last = max(0, first - more), min(first + strip, end)
            part = clean_strip(picture[low:last + more])[first - low:last - low]
            if strip > 60 and rough(part) > .5 * rough(picture[first:last]) > .01:  # there was too little memory for this one
                start.say("again in smaller strips", first, last)
                part = strips(first, last, strip // 2)
            done.append(part)
        return np.concatenate(done)
    return strips(0, len(picture), 480)


def clean_strip(picture):
    """Blender can take the grain out of a render, so this renders a picture of the light."""
    high, wide = picture.shape[:2]
    scene = bpy.context.scene
    start.cycles(scene, wide, high, 1)
    scene.cycles.denoising_input_passes, scene.cycles.pixel_filter_type = "RGB", "BOX"
    scene.view_settings.view_transform = "Raw"
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.color_depth = "OPEN_EXR", "RGB", "32"
    image = bpy.data.images.new("map", wide, high, float_buffer=True, is_data=True)
    image.pixels.foreach_set(np.concatenate([picture, np.ones((high, wide, 1), np.float32)], 2).astype(np.float32).ravel())
    material = bpy.data.materials.new("map")
    tree = material.node_tree
    tree.nodes.clear()
    paint, light, out = (tree.nodes.new("ShaderNode" + kind) for kind in ("TexImage", "Emission", "OutputMaterial"))
    paint.image, paint.interpolation = image, "Closest"
    tree.links.new(paint.outputs[0], light.inputs[0])
    tree.links.new(light.outputs[0], out.inputs[0])
    data = bpy.data.meshes.new("map")
    data.from_pydata([(0, 0, 0), (1, 0, 0), (1, high / wide, 0), (0, high / wide, 0)], [], [(0, 1, 2, 3)])
    data.uv_layers.new(name="uv").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    data.materials.append(material)
    camera = bpy.data.cameras.new("map")
    camera.type, camera.ortho_scale = "ORTHO", 1
    objects = [bpy.data.objects.new("map", thing) for thing in (data, camera)]
    for obj in objects:
        scene.collection.objects.link(obj)
    objects[1].location, scene.camera = (.5, high / wide / 2, 1), objects[1]
    scene.render.filepath = os.path.join(start.OUT, "walk_clean.exr")
    bpy.ops.render.render(write_still=True)
    for obj in objects:
        bpy.data.objects.remove(obj)
    bpy.data.images.remove(image)
    for last in (False, False, False, True):  # another program, like a virus scanner, may still hold the new file
        try:
            return read(scene.render.filepath)[::-1, :, :3].copy()  # Blender starts at the bottom
        except AssertionError:
            if last:
                raise
            time.sleep(2)


def calm(name, colour):
    """Takes the grain out: every point gets a little from its neighbours in the same colour, and dark specks get all of it."""
    triangles, material = shapes[name + ".triangles"], shapes[name + ".material"]
    woven, plain, _ = cloth(name)
    colour = colour / woven
    normals = shapes[name + ".normals"]
    pairs = np.concatenate([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]])
    pairs = np.concatenate([pairs, pairs[:, ::-1]])
    pairs = pairs[(material[pairs[:, 0]] == material[pairs[:, 1]]) & ((normals[pairs[:, 0]] * normals[pairs[:, 1]]).sum(1) > .6)]
    paint = np.where(plain[:, 0] < 1, 3, np.maximum(np.array([m["colour"] for m in kinds])[material].sum(1), .05))
    lit = colour.sum(1) / paint
    dark = lit < .03 * np.median(lit[lit > 1e-4])  # inside something else: the light comes from the next point that you can see
    for _ in range(14):
        new = dark[pairs[:, 0]] & ~dark[pairs[:, 1]]
        total, n = np.zeros_like(colour), np.zeros(len(colour))
        np.add.at(total, pairs[new, 0], colour[pairs[new, 1]])
        np.add.at(n, pairs[new, 0], 1)
        colour = np.where(n[:, None] > 0, total / np.maximum(n, 1)[:, None], colour)
        dark &= n == 0
    for one in np.unique(material):  # an eye is the same white all over
        if kinds[one]["name"] == "Eye":
            on = (material == one) & ~dark
            colour[material == one] = colour[on][colour[on].sum(1) >= np.median(colour[on].sum(1))].mean(0)
    patterned = np.array([m["name"].startswith("Lace") for m in kinds])[material]
    for share in (.6, .6, .5, .5, .35):
        total, n = np.zeros_like(colour), np.zeros(len(colour))
        np.add.at(total, pairs[:, 0], colour[pairs[:, 1]])
        np.add.at(n, pairs[:, 0], 1)
        mean = np.where(n[:, None] > 0, total / np.maximum(n, 1)[:, None], colour)
        amount = np.where(colour.sum(1) < mean.sum(1) * .4, 1, np.where(patterned, 0, share))[:, None]
        colour = colour * (1 - amount) + mean * amount
    for one in np.unique(material):  # the dark windows of the school get the light of its walls, because their corners are inside the frame. Lit ones keep their own.
        if kinds[one]["name"] in ("School window", "School lit"):
            white = np.array([m["name"] in ("School white", "Campus white") for m in kinds])[material]
            if not white.any():
                continue
            wall = np.median(colour[white] / np.array([m["colour"] for m in kinds])[material[white]], 0)
            colour[(material == one) & (colour.sum(1) < .8)] = wall * kinds[one]["colour"]
    who = name.removeprefix("person ")
    if who in WEARS:  # the ID lace: its colour, in the light that falls on the shirt behind it
        shirt, spots = np.array([m["name"].split(".")[0] == "Uniform" for m in kinds])[material], shapes[name + ".points"]
        for i in np.flatnonzero(patterned):
            near = np.argpartition(((spots[shirt] - spots[i]) ** 2).sum(1), 8)[:8]
            colour[i] = colour[shirt][near].mean(0) * rgb(LACES[WEARS[who]])[:3]
    return colour * plain


by_day = lights["day" if "day" in lights else skies[0]]["map"]  # shows what lies behind something
K = 32
# People get a little more light than the room, and less of its orange, so that their skin keeps its colour
FACES = {"day": (1.15, 1.20, 1.26), "dusk": (1.25, 1.38, 1.55), "night": (1.22, 1.33, 1.48)}
for sky in skies:
    samples, picture = lights[sky]["samples"], lights[sky]["map"].copy()
    light = Pack()
    done = samples.copy()
    for name, first in [(p["name"], p["first"]) for p in facts["piles"] + store["piles"]] + [("person " + who, p["first"]) for who, p in facts["people"].items()]:
        n = len(shapes[name + ".points"])
        done[first:first + n] = calm(name, samples[first:first + n]) * (FACES[sky] if name.startswith("person") else 1)
    done = np.concatenate([done, *(np.einsum("ij,ijk->ik", shares, done[corners_]) for corners_, shares in extra_light)])
    light.add("solid", shared(done[np.concatenate(orders)]))
    for n, (plant, fact) in enumerate(zip(plants, facts["plants"].items())):
        few = sum(c for c, _ in plant["leaves"])
        middles = np.concatenate([shapes[f"plant {fact[0]}.leaf{i}"].reshape(c, each, 3).mean(1) for i, (c, each) in enumerate(plant["leaves"])])
        _, spot = np.unique(np.floor(middles / .22).astype(int), axis=0, return_inverse=True)
        spot = spot.reshape(-1)
        for first in plant["first"]:  # leaves that are close together share some of their light
            own = samples[first:first + few]
            mean = np.stack([np.bincount(spot, own[:, i]) for i in range(3)], 1) / np.bincount(spot)[:, None]
            samples[first:first + few] = own * .5 + mean[spot] * .5
        light.add(f"plant{n}", shared(np.concatenate([samples[np.concatenate([np.arange(first, first + few), first + few + plant["order"]])] for first in plant["first"]])))
    air = samples[facts["air_first"]:facts["air_first"] + len(facts["air"]) * 6]
    light.add("air", shared(air))
    light.add("store", shared(samples[store["air_first"]:store["air_first"] + len(store["air"]) * 6]))

    top = float(np.clip(np.percentile(picture, 99.9), 1.5, 24))
    for chart in facts["charts"]:
        if not chart["seen"]:
            continue
        part, on = cut(picture, chart).copy(), chart["on"].copy()
        if chart["corner"][1] < -14 and chart["kind"] not in (1, 2, 3, 4):  # behind the windows of the college there is no light, and it would show around them as a dark edge
            hidden = covered(cut(by_day, chart).sum(2), on)
            if (on & ~hidden).any():
                on &= ~hidden
                part = quiet(part, on)
                for reach in (2, 4, 8, 16, 32):  # the middle light of what is around it, so that no grain gets smeared
                    n = around(on.astype(float), reach)
                    new = hidden & (n > 2)
                    part[new] = np.stack([around(part[..., k] * on, reach) for k in range(3)], 2)[new] / n[new][:, None]
                    on, hidden = on | new, hidden & ~new
                    if not hidden.any():
                        break
                part = even(part, on)
        while not on.all():  # pixels beside the face get the light of the next one on it
            total, n = np.zeros_like(part), np.zeros(on.shape)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                moved, there = np.roll(part, (dy, dx), (0, 1)), np.roll(on, (dy, dx), (0, 1))
                total += moved * there[..., None]
                n += there
            new = ~on & (n > 0)
            part[new] = (total / np.maximum(n, 1)[..., None])[new]
            on |= new
        part = np.pad(part, ((1, 1), (1, 1), (0, 0)), "edge")
        if chart["turned"]:
            part = part.transpose(1, 0, 2)
        x, y = chart["at"]
        picture[y - 1:y - 1 + part.shape[0], x - 1:x - 1 + part.shape[1]] = part
    noisy, picture = picture, clean(np.clip(picture, 0, top * 2))
    grain = [float(np.abs(np.diff(p[..., 1], 2, 1))[p[:, 1:-1, 1] > .01].mean()) for p in (noisy, picture)]
    start.say("grain", *(round(g, 4) for g in grain))
    for chart in facts["charts"]:  # the edges again, because the cleaning mixes them with their neighbours
        if chart["seen"]:
            (w, h), (x, y) = chart["size"], chart["at"]
            w, h = (h, w) if chart["turned"] else (w, h)
            part = picture[y:y + h, x:x + w]
            if min(w, h) < (9 if chart["corner"][1] < -14 else 6):  # too narrow for that, and at the school a little more is. Here every pixel gets the middle light of what is around it on the long side.
                part = noisy[y:y + h, x:x + w]
                axis = 0 if h > w else 1
                line = np.sort(part, 1 - axis).mean(1 - axis) if min(w, h) < 3 else np.median(part, 1 - axis)
                reach = min(6, len(line) // 2)
                wide = np.pad(line, ((reach, reach), (0, 0)), "edge")
                line = np.median(np.stack([wide[k:k + len(line)] for k in range(2 * reach + 1)]), 0)
                wide = np.pad(line, ((3, 3), (0, 0)), "edge")
                line = np.mean([wide[k:k + len(line)] for k in range(7)], 0)
                part = np.broadcast_to(line[:, None] if axis == 0 else line[None], part.shape)
            picture[y - 1:y + h + 1, x - 1:x + w + 1] = np.pad(part, ((1, 1), (1, 1), (0, 0)), "edge")
    save(f"walk-{sky}-map", buffer(np.log2(1 + np.clip(picture, 0, top) * K) / np.log2(1 + top * K)), 90)

    if os.path.exists(os.path.join(start.OUT, f"pov_far_{sky}.png")):
        back = backdrop(sky)
        rows = round(back.shape[0] * 118 / 180)  # below that is only the beach
        save(f"walk-{sky}-far", buffer(np.clip(back[:rows], 0, 1)), 82)
        small = resize(back, 2560, 1280)
        save(f"walk-{sky}-far-small", buffer(np.clip(small[:round(1280 * 118 / 180)], 0, 1)), 80)
    else:  # it was not rendered again, so the finished picture still fits
        back = read(os.path.join(FOLDER, f"walk-{sky}-far.webp"))[..., :3]
        back = np.concatenate([back, np.repeat(back[-1:], back.shape[1] // 2 - len(back), 0)])
    behind = np.maximum(resize(back, 512, 256), 0) ** 2.2 * {"day": 1.1, "dusk": .9, "night": .8}[sky]
    both = []
    for where in ("in", "out"):
        mirror = read(os.path.join(start.OUT, f"walk_mirror_{sky}_{where}.exr"))
        both.append(mirror[..., :3] + np.maximum(behind, 0) * (1 - mirror[..., 3:4]))
    save(f"walk-{sky}-mirror", buffer(np.log2(1 + np.clip(np.concatenate(both), 0, 16) * K) / np.log2(1 + 16 * K)), 88)
    shutil.copyfile(os.path.join(start.OUT, f"walk_tone_{sky}.png"), os.path.join(FOLDER, f"walk-{sky}-tone.png"))
    light.save(f"walk-{sky}", top=top)
start.say("done")
