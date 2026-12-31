"""Lapu-Lapu City College, laid out like the photo from the air: the gate opposite the clinic, the Admin building to its left, the field and
the EDUC building behind it, the oval behind that, the Hospitality Management building on the right, and at the top the school with the
horror game and the gym.
Every building has a place of its own to count from: a goes to the right of whoever stands in front of it, out comes to them, and z goes up."""
import math
import os
import random

import bpy
import numpy as np

import inside
import street
from lib import emission, lamp, mat, mesh, new_material, text

IMPACT = "C:/Windows/Fonts/impact.ttf"
LAWN = inside.LAWN

# The map, in metres. walk.py gives it to the page, which draws the ground from it (campus in walk.js).
GATE = (5.5, -15.0)  # the middle of its opening
TOP = -163.0  # the front of the school with the horror game
OVAL = dict(at=(-37.5, -117.8), long=10.0, outer=17.0, lanes=6, lane=.9)  # long: half of its straight part, which goes away from the clinic
ROADS = [  # from, to, and half as wide as it is
    (5.5, -7, 5.5, -159, 3.5),  # from the gate up to the horror game
    (3.0, -10, 8.0, -10, 4.2),  # the wide place in front of the gate
    (5.5, -50.5, -79.4, -50.5, 3.2),  # between the field and EDUC
    (5.5, -153, -72, -153, 3.5),  # along the top
    (-72, -153, -82, -15, 3.5),  # down past Hospitality to the second gate
    (-82, -7, -82, -15, 3.5),
    (5.5, -36, 17.5, -36, 3.2),  # to the door of Admin
    (-36, -50.5, -36, -60, 3.2),  # EDUC
    (-77, -84.5, -88, -85, 5.0),  # Hospitality
    (-46, -153, -46, -162, 3.0),  # the gym
    (5.5, -98, 18.0, -98, 1.8),
]
PAVED = [-60.0, -149.6, -15.0, -86.0]  # around the track: left, front, right and back
FIELD = [-71.0, -45.0, -1.5, -20.0]
LAMPS = [(-10.0, -6.55), (-1.6, -6.55), (12.6, -6.55), (-20, -6.55), (-31, -6.55), (24, -6.55), (.22, -27), (10.78, -56.5), (.22, -76), (10.78, -90), (.22, -108),
         (10.78, -128), (-16, -46.4), (-54, -46.4), (-30, -157.4), (-71.2, -100), (-76.2, -35), (.22, -140), (10.78, -30), (-46, -56.0)]
CRESTS = [(5.15, 6.40, .16, 1.20)]  # on the gate: a, z, out, and half as wide as it is. The page draws the logo there.


class Build:
    """Collects flat faces, and makes one shape of each colour from them."""

    def __init__(self, region, at, turn=0):
        self.region, self.at, self.turn = region, at, math.radians(turn)
        self.c, self.s = math.cos(self.turn), math.sin(self.turn)
        self.parts, self.notes = {}, {}

    def spot(self, a, out, z=0):
        return (self.at[0] - a * self.c - out * self.s, self.at[1] - a * self.s + out * self.c, LAWN + z)

    def toward(self, way):
        return -way[0] * self.c - way[1] * self.s, -way[0] * self.s + way[1] * self.c, way[2]

    def face(self, points, way, material):
        """points: (a, out, z). way: to which side it looks."""
        p = np.array([self.spot(*point) for point in points])
        n = np.array(self.toward(way))
        if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), n) < 0:
            p = p[::-1]
        points_, faces = self.parts.setdefault(material, ([], []))
        faces.append(tuple(range(len(points_), len(points_) + len(p))))
        points_.extend(p.tolist())

    def box(self, a0, a1, o0, o1, z0, z1, material, sides="fklrt"):
        """sides: front, back (k), left, right, top and bottom. Where two of them meet, a solid thing has a small slanted edge."""
        if min(a1 - a0, o1 - o0, z1 - z0) >= .115 and not material.name.startswith(("School window", "School lit", "Corridor lamp", "Gate lamp", "Car ")):
            return self.round_box(a0, a1, o0, o1, z0, z1, material, sides)
        if "f" in sides:
            self.face([(a0, o1, z0), (a1, o1, z0), (a1, o1, z1), (a0, o1, z1)], (0, 1, 0), material)
        if "k" in sides:
            self.face([(a0, o0, z0), (a1, o0, z0), (a1, o0, z1), (a0, o0, z1)], (0, -1, 0), material)
        if "l" in sides:
            self.face([(a0, o0, z0), (a0, o1, z0), (a0, o1, z1), (a0, o0, z1)], (-1, 0, 0), material)
        if "r" in sides:
            self.face([(a1, o0, z0), (a1, o1, z0), (a1, o1, z1), (a1, o0, z1)], (1, 0, 0), material)
        if "t" in sides:
            self.face([(a0, o0, z1), (a1, o0, z1), (a1, o1, z1), (a0, o1, z1)], (0, 0, 1), material)
        if "b" in sides:
            self.face([(a0, o0, z0), (a1, o0, z0), (a1, o1, z0), (a0, o1, z0)], (0, 0, -1), material)

    def round_box(self, a0, a1, o0, o1, z0, z1, material, sides):
        """The same box with its edges cut. The cuts are a material of their own, because paint wears off there (walk.js)."""
        c = min(.022, .16 * min(a1 - a0, o1 - o0, z1 - z0))
        has = lambda one: c if one in sides else 0
        l, r, k, f, b, t = (has(one) for one in "lrkfbt")
        worn = bpy.data.materials.get(material.name + " edge")
        if worn is None:
            worn = material.copy()
            worn.name = material.name + " edge"
        for one, out, way in (("f", o1, 1), ("k", o0, -1)):
            if one in sides:
                self.face([(a0 + l, out, z0 + b), (a1 - r, out, z0 + b), (a1 - r, out, z1 - t), (a0 + l, out, z1 - t)], (0, way, 0), material)
        for one, a, way in (("l", a0, -1), ("r", a1, 1)):
            if one in sides:
                self.face([(a, o0 + k, z0 + b), (a, o1 - f, z0 + b), (a, o1 - f, z1 - t), (a, o0 + k, z1 - t)], (way, 0, 0), material)
        for one, z, way in (("t", z1, 1), ("b", z0, -1)):
            if one in sides:
                self.face([(a0 + l, o0 + k, z), (a1 - r, o0 + k, z), (a1 - r, o1 - f, z), (a0 + l, o1 - f, z)], (0, 0, way), material)
        for one, a, s in (("l", a0, 1), ("r", a1, -1)):  # upright edges
            for two, out, m in (("f", o1, -1), ("k", o0, 1)):
                if one in sides and two in sides:
                    self.face([(a + s * c, out, z0 + b), (a, out + m * c, z0 + b), (a, out + m * c, z1 - t), (a + s * c, out, z1 - t)], (-s, -m, 0), worn)
        for one, z, s in (("t", z1, -1), ("b", z0, 1)):
            for two, out, m in (("f", o1, -1), ("k", o0, 1)):
                if one in sides and two in sides:
                    self.face([(a0 + l, out, z + s * c), (a1 - r, out, z + s * c), (a1 - r, out + m * c, z), (a0 + l, out + m * c, z)], (0, -m, -s), worn)
            for two, a, m in (("l", a0, 1), ("r", a1, -1)):
                if one in sides and two in sides:
                    self.face([(a, o0 + k, z + s * c), (a, o1 - f, z + s * c), (a + m * c, o1 - f, z), (a + m * c, o0 + k, z)], (-m, 0, -s), worn)

    def bar(self, p, q, wide, o0, o1, material, back=True):
        """A straight bar from p to q, which are (a, z), as deep as from o0 to o1."""
        (a, z), (b, w) = p, q
        long = math.hypot(b - a, w - z) or 1
        x, y = -(w - z) / long * wide / 2, (b - a) / long * wide / 2
        ring = [(a + x, z + y), (b + x, w + y), (b - x, w - y), (a - x, z - y)]
        self.face([(k, o1, m) for k, m in ring], (0, 1, 0), material)
        if back:
            self.face([(k, o0, m) for k, m in ring], (0, -1, 0), material)
        for i, j, sign in ((0, 1, 1), (2, 3, -1)):
            self.face([(ring[i][0], o0, ring[i][1]), (ring[j][0], o0, ring[j][1]), (ring[j][0], o1, ring[j][1]), (ring[i][0], o1, ring[i][1])], (sign * x, 0, sign * y), material)

    def slope(self, a0, a1, ends, thick, material, under=None):
        """A roof or a ramp between two places in depth. ends: (out, z) of both."""
        (o0, z0), (o1, z1) = ends
        k = 1 if o1 > o0 else -1
        way = (0, -(z1 - z0) * k, abs(o1 - o0))
        self.face([(a0, o0, z0), (a1, o0, z0), (a1, o1, z1), (a0, o1, z1)], way, material)
        self.face([(a0, o0, z0 - thick), (a1, o0, z0 - thick), (a1, o1, z1 - thick), (a0, o1, z1 - thick)], tuple(-w for w in way), under or material)
        for o, z, side in ((o0, z0, -k), (o1, z1, k)):
            self.face([(a0, o, z - thick), (a1, o, z - thick), (a1, o, z), (a0, o, z)], (0, side, 0), material)
        for a, side in ((a0, -1), (a1, 1)):
            self.face([(a, o0, z0 - thick), (a, o1, z1 - thick), (a, o1, z1), (a, o0, z0)], (side, 0, 0), material)

    def tilt(self, p, q, o0, o1, thick, material, under=None):
        """The same, but it rises to the side. p and q: (a, z) of its left and right end."""
        (a0, z0), (a1, z1) = p, q
        way = (-(z1 - z0), 0, a1 - a0)
        self.face([(a0, o0, z0), (a1, o0, z1), (a1, o1, z1), (a0, o1, z0)], way, material)
        self.face([(a0, o0, z0 - thick), (a1, o0, z1 - thick), (a1, o1, z1 - thick), (a0, o1, z0 - thick)], tuple(-w for w in way), under or material)
        for o, side in ((o0, -1), (o1, 1)):
            self.face([(a0, o, z0 - thick), (a1, o, z1 - thick), (a1, o, z1), (a0, o, z0)], (0, side, 0), material)
        for a, z, side in ((a0, z0, -1), (a1, z1, 1)):
            self.face([(a, o0, z - thick), (a, o1, z - thick), (a, o1, z), (a, o0, z)], (side, 0, 0), material)

    def vault(self, a0, a1, o0, o1, foot, high, material, under, parts=10, thick=.10):
        """A round roof over a, from o0 to o1."""
        ring = [((a0 + a1) / 2 - (a1 - a0) / 2 * math.cos(math.pi * i / parts), foot + high * math.sin(math.pi * i / parts)) for i in range(parts + 1)]
        for p, q in zip(ring, ring[1:]):
            way = (-(q[1] - p[1]), 0, q[0] - p[0])
            self.face([(p[0], o0, p[1]), (q[0], o0, q[1]), (q[0], o1, q[1]), (p[0], o1, p[1])], way, material)
            self.face([(p[0], o0, p[1] - thick), (q[0], o0, q[1] - thick), (q[0], o1, q[1] - thick), (p[0], o1, p[1] - thick)], tuple(-w for w in way), under)
            for o, side in ((o0, -1), (o1, 1)):
                self.face([(p[0], o, p[1] - thick), (q[0], o, q[1] - thick), (q[0], o, q[1]), (p[0], o, p[1])], (0, side, 0), material)
        return ring

    def window(self, a0, a1, z0, z1, out, parts=2, share=.5, bar=None, pane=None, sill=None, deep=.13):
        """A pane with its frame, set back behind a ledge around it. In the evening some are lit. deep: how far the ledge stands out."""
        on = pane or (LIT if PICK.random() < share else PANE)
        bar = bar or FRAME
        self.pane([(a0, out + .03, z0), (a1, out + .03, z0), (a1, out + .03, z1), (a0, out + .03, z1)], (0, 1, 0), on)
        if deep and z1 - z0 > .9 and not sill:
            rim = WHITE
            self.box(a0 - .17, a1 + .17, out - .02, out + deep, z1 + .03, z1 + .15, rim, "flrtb")
            self.box(a0 - .22, a1 + .22, out - .02, out + deep + .07, z0 - .15, z0 - .03, rim, "flrtb")
            for a in (a0 - .17, a1 + .035):
                self.box(a, a + .135, out - .02, out + deep - .01, z0 - .03, z1 + .03, rim, "flr")
        for a in np.linspace(a0, a1, parts + 1):
            self.box(a - .035, a + .035, out, out + .06, z0, z1, bar, "flr")
        for z in (z0, z0 + (z1 - z0) * .68, z1):
            self.box(a0 - .035, a1 + .035, out, out + .055, z - .03, z + .03, bar, "ft")
        if sill:
            self.box(a0 - .1, a1 + .1, out, out + .14, z0 - .12, z0 - .02, sill, "flrt")

    def door(self, a, wide, high, out, material, z=0):
        self.box(a - wide / 2, a + wide / 2, out, out + .04, z, z + high, material, "f")
        self.box(a - wide / 2 - .06, a + wide / 2 + .06, out, out + .06, z + high, z + high + .08, FRAME, "fb")
        for side in (-1, 1):
            self.box(a + side * (wide / 2 + .03) - .03, a + side * (wide / 2 + .03) + .03, out, out + .06, z, z + high, FRAME, "flr")

    def words(self, words, size, a, out, z, depth, material, font=IMPACT, spacing=1):
        obj = text("Campus words", words, size, depth, material, self.spot(a, out, z), (math.pi / 2, 0, self.turn + math.pi), align="CENTER", font=font, spacing=spacing)
        obj["region"] = self.region
        return obj

    def light(self, name, a, out, z, colour, power, wide, deep=.25, to=(0, 0, -1)):
        """A long soft lamp. to: where it shines, from there."""
        lamp(name, "AREA", self.spot(a, out, z), colour, power, self.spot(a + to[0], out + to[1], z + to[2]), wide, shape="RECTANGLE", size_y=deep)

    def pane(self, points, way, material):
        """Glass. Every corner knows where it is on the pane, and which window it is, so that the page can put a room behind it."""
        first = len(self.parts.get(material, ((), ()))[0])
        self.face(points, way, material)
        places = [np.array(self.spot(*point)) for point in points]
        for i, one in enumerate(self.parts[material][0][first:]):
            k = min(range(4), key=lambda k: np.linalg.norm(places[k] - one))  # face() may have turned them around
            self.notes.setdefault(material, {})[first + i] = ((0, 1, 1, 0)[k], (0, 0, 1, 1)[k], Build.windows % 250 + 1)
        Build.windows += 1

    windows = 0

    def finish(self, name="Campus "):
        for material, (points, faces) in self.parts.items():
            obj = mesh(name + material.name, points, faces, material, smooth=False)
            obj["region"] = self.region
            if material in self.notes:
                values = np.zeros((len(points), 3), np.float32)
                for i, note in self.notes[material].items():
                    values[i] = note
                for k, title in enumerate(("along", "trim", "across")):
                    obj.data.attributes.new(title, "FLOAT", "POINT").data.foreach_set("value", values[:, k])


class Plan(Build):
    """The same on the map itself: a is x, and out is y."""

    def __init__(self, region):
        super().__init__(region, (0, 0))

    def spot(self, a, out, z=0):
        return a, out, LAWN + z

    def toward(self, way):
        return way


# Colours. begin() makes them, because the windows are lit only in the evening ---------------------------------

def begin(lights, night):
    global PICK, PANE, LIT, FRAME, DOOR, WHITE, CREAM, GREY, METAL, CONCRETE, TUBE, NIGHT, LIGHTS
    PICK, NIGHT, LIGHTS = random.Random(21), night, lights
    PANE = mat("School window", "#2a2f3a", .12, coat=.6)
    # By day these look like the others, but they are materials of their own, because all skies share one shape
    LIT = emission("School lit", "#ffcf8a", 1.5 * lights) if night else mat("School lit", "#2a2f3a", .12, coat=.6)
    FRAME, DOOR = mat("Campus frame", "#3a3632", .5), mat("Campus door", "#6b4030", .55)
    WHITE, CREAM = mat("Campus white", "#f1efe8", .7), mat("Campus cream", "#f0d9ae", .8)
    GREY, METAL = mat("Campus grey", "#a9a8a2", .85), mat("Campus steel", "#8d9194", .5)
    CONCRETE = mat("Campus concrete", "#bdb9ae", .9)
    TUBE = emission("Corridor lamp", "#fff0d0", 14 * lights) if night else mat("Corridor lamp", "#f1efe8", .7)


def corridor_light(b, a0, a1, out, z):
    """The lamps under the ceiling of an open floor."""
    for a in np.arange(a0 + 2, a1 - 1, 4):
        b.box(a - .35, a + .35, out - .07, out + .07, z - .05, z, TUBE, "bf")
    if NIGHT:
        b.light("Corridor light", (a0 + a1) / 2, out, z - .1, "#ffe4b8", 9.5 * (a1 - a0) * LIGHTS, a1 - a0)


# The gate ----------------------------------------------------------------------------

def cracks(pick, a0, a1, z0, z1, count):
    """Lines that break a rectangle into pieces, like the panels in the gate."""
    pieces, lines = [[(a0, z0), (a1, z0), (a1, z1), (a0, z1)]], []
    while len(pieces) < count:
        size = lambda ring: abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])))
        ring = pieces.pop(max(range(len(pieces)), key=lambda i: size(pieces[i])))
        middle = [sum(p[k] for p in ring) / len(ring) + pick.uniform(-.08, .08) for k in (0, 1)]
        angle = pick.uniform(0, math.pi)
        side = [(p[0] - middle[0]) * math.sin(angle) - (p[1] - middle[1]) * math.cos(angle) for p in ring]
        first, second, ends = [], [], []
        for i, p in enumerate(ring):
            j = (i + 1) % len(ring)
            (first if side[i] >= 0 else second).append(p)
            if side[i] * side[j] < 0:
                t = side[i] / (side[i] - side[j])
                cut = (p[0] + (ring[j][0] - p[0]) * t, p[1] + (ring[j][1] - p[1]) * t)
                first.append(cut)
                second.append(cut)
                ends.append(cut)
        if len(ends) == 2:
            lines.append(ends)
            pieces += [first, second]
        else:
            pieces.append(ring)
    return lines


def leaf(b, pick, a0, a1, z0, z1, out, metal, pattern):
    """One wing of the gate: slats above and below, and broken panes between them. pattern: from which height to which."""
    deep = (out - .05, out + .05)
    for a in (a0 + .05, a1 - .05):
        b.box(a - .05, a + .05, *deep, z0, z1, metal)
    for z in (z0 + .05, z1 - .05, *pattern):
        b.box(a0, a1, *deep, z - .05, z + .05, metal, "fktb")
    for low, high in ((z0 + .1, pattern[0] - .05), (pattern[1] + .05, z1 - .1)):
        count = max(1, round((high - low) / .24))
        for i in range(count):
            z = low + (i + .5) * (high - low) / count
            b.box(a0 + .1, a1 - .1, out - .025, out + .025, z - .065, z + .065, metal, "fktb")
    for p, q in cracks(pick, a0 + .1, a1 - .1, pattern[0] + .05, pattern[1] - .05, round((a1 - a0) * 6)):
        b.bar(p, q, .05, out - .025, out + .025, metal)


def gate():
    b, pick = Build("campus gate", GATE), random.Random(4)
    copper, dark, line = mat("Gate copper", "#c8906c", .55), mat("Gate copper dark", "#a56b4c", .6), mat("Gate joint", "#7a4a37", .7)
    wood, metal, blue = mat("Gate wood", "#a8744a", .6), mat("Gate metal", "#8a8c8b", .45), mat("Gate letters", "#2f62a8", .4, coat=.3)
    stones = [mat(f"Gate stone {i}", c, .9) for i, c in enumerate(("#b3a48f", "#c4b6a2", "#9a8b77", "#d2c6b4", "#a8957c"))]
    lit = emission("Gate lamp", "#fff0d0", 12 * LIGHTS) if NIGHT else mat("Gate lamp", "#f1efe8", .7)

    # The house of the guard, on the left
    b.box(-6.5, -6.0, -1.7, .12, 0, 6.75, copper, "fklrt")
    b.box(-6.0, -3.5, -1.7, -.25, 0, 4.6, copper, "fkr")
    b.box(-6.0, -3.5, -.25, 0, 0, 1.0, copper, "frt")
    b.box(-3.95, -3.5, -.25, 0, 1.0, 4.6, copper, "flr")
    b.box(-6.0, -3.5, -.25, 0, 2.55, 2.75, copper, "frtb")
    b.window(-5.45, -4.45, 1.12, 2.45, -.25, 2, .9)
    b.box(-5.95, -3.98, -.24, -.2, 2.78, 4.58, dark, "f")
    for a in np.arange(-5.88, -4.0, .145):
        b.box(a - .04, a + .04, -.2, -.06, 2.76, 4.6, wood, "flr")
    b.box(-6.75, -3.35, -.05, .2, 2.60, 2.70, dark, "fbtlr")

    # The beam with the name
    b.box(-6.0, 3.6, -1.7, .12, 4.6, 6.75, copper, "fktb")
    for a in (-4.4, -2.0, .4, 2.6):
        b.box(a - .012, a + .012, .12, .125, 4.62, 6.73, line, "f")
    for z in (4.82, 6.52):
        b.box(-6.0, 3.6, .12, .125, z - .012, z + .012, line, "f")
    b.words("LAPU-LAPU CITY COLLEGE", 1.27, -1.2, .22, 5.66, .06, blue, spacing=1.08)
    for a in (-1.7, 1.7):
        b.box(a - .16, a + .16, -.95, -.63, 4.54, 4.6, lit, "bflrk")
        if NIGHT:
            lamp("Gate light", "POINT", b.spot(a, -.8, 4.3), "#ffe2b4", 110 * LIGHTS, size=.12)

    # The stone pillar with the logo, in its copper frame
    b.box(7.0, 7.65, -1.8, .30, 0, 8.75, copper, "fklrt")
    b.box(3.6, 7.0, -1.8, .30, 8.05, 8.75, copper, "fkltb")
    b.box(3.6, 7.0, -1.65, .02, 3.95, 8.05, stones[0], "klb")
    b.box(3.6, 4.35, -1.65, .02, 0, 3.95, stones[0], "klr")
    b.box(6.45, 7.0, -1.65, .02, 0, 3.95, stones[0], "kl")
    z = 0.0
    while z < 8.04:
        high = min(pick.uniform(.09, .16), 8.05 - z)
        for a, end in (((3.6, 4.35), (6.45, 7.0)) if z < 3.93 else ((3.6, 7.0),)):
            while a < end - .01:
                wide = pick.uniform(.22, .62)
                wide = end - a if a + wide > end - .15 else wide
                out = pick.uniform(.03, .085)
                b.box(a, a + wide - .008, 0, out, z, z + high - .008, stones[pick.choice((0, 0, 1, 1, 2, 3, 4))], "fltrb")
                a += wide
        z += high
    b.box(4.35, 6.45, -.6, -.2, 3.80, 3.95, copper, "fkb")

    # The small gate for people is shut, and the big one stands open
    leaf(b, pick, 4.38, 6.42, .10, 3.78, -.45, metal, (1.35, 2.75))
    leaf(b, pick, -3.48, -.55, .14, 2.75, -.95, metal, (1.05, 2.05))
    b.box(-3.5, 3.5, -1.0, -.9, .0, .02, metal, "ft")
    if NIGHT:
        b.light("Gate flood", -1.4, 4.2, .3, "#ffe9cc", 210 * LIGHTS, 6, .4, (0, -4.2, 5.4))
        b.light("Gate flood", 5.3, 3.4, .3, "#ffe9cc", 110 * LIGHTS, 1.6, .4, (0, -3.4, 5.6))
    else:  # the sun is behind it
        b.light("Gate day", 0, 9, 5.5, "#ffe3c0", 700, 13, 5, (0, -9, -.5))
    b.finish()


def fence():
    """Pickets along the front, a wall around the rest, and the second gate with its blue roof."""
    b = Build("campus fence", (0, GATE[1] - .6))
    post = mat("Fence post", "#b7b4ab", .9)
    for x0, x1 in ((-78.0, GATE[0] - 7.65), (GATE[0] + 6.5, 42), (-106, -86.0)):
        a0, a1 = -x1, -x0
        many = max(1, round((a1 - a0) / 3.2))
        for i in range(many):
            left, right = a0 + (a1 - a0) * i / many, a0 + (a1 - a0) * (i + 1) / many
            b.box(left, right, -.09, .09, 0, .38, GREY, "fkt")
            b.box(left, left + .28, -.14, .14, 0, 2.02, post)
            count = round((right - left - .28) / .33)
            for k in range(count):
                a = left + .28 + (k + .5) * (right - left - .28) / count
                b.box(a - .10, a + .10, -.045, .045, .38, 1.80, post)
            b.box(left + .28, right, -.06, .06, 1.42, 1.52, post, "fktb")
    b.finish()
    for x, side in ((42, 1), (-106, -1)):
        w = Build("campus wall", (x, GATE[1] - .6), 90 * side)
        for i in range(20):
            w.box(side * i * 8, side * (i + 1) * 8, -.1, .1, 0, 2.3, CREAM, "fkt")
        w.finish()
    g, blue, metal = Build("campus fence", (-82, GATE[1] - .6)), mat("Second roof", "#2f6fc4", .5), mat("Gate metal")
    for a in (-4, 4):
        g.box(a - .3, a + .3, -1.4, .5, 0, 4.2, CREAM)
    g.tilt((-4.9, 4.45), (4.9, 4.45), -2.2, 1.3, .22, blue, WHITE)
    g.box(-4.9, 4.9, 1.2, 1.32, 4.0, 4.7, blue)
    leaf(g, random.Random(9), -3.7, -.03, .12, 2.5, -.4, metal, (.95, 1.8))
    leaf(g, random.Random(10), .03, 3.7, .12, 2.5, -.4, metal, (.95, 1.8))
    g.finish()


# The buildings -------------------------------------------------------------------------

def admin():
    """Two towers of dark glass, roofs that rise to both ends, and brown columns between white walls."""
    b, floor = Build("campus admin", (18.0, -36), 90), 3.4
    brown, soft = mat("Admin brown", "#9c6b5d", .7), mat("Admin roof", "#e9ebea", .6)
    under = mat("Admin roof below", "#b9a9a0", .8)
    back = -12
    b.box(-11, 11, back, 0, 0, floor * 3 + .5, WHITE, "klr")
    b.box(-11, 11, back, -.2, floor * 3 + .4, floor * 3 + .5, WHITE, "t")
    for side in (-1, 1):
        a0, a1 = sorted((side * 11.0, side * 14.2))
        b.box(a0, a1, back + 1, .9, 0, 11.0, WHITE, "klrt")
        # The tower: glass with a net of bars
        g0, g1 = sorted((side * 11.5, side * 14.0))
        b.box(a0, a1, .5, .9, 0, .9, WHITE, "f")
        b.box(a0, a1, .5, .9, 10.6, 11.0, WHITE, "f")
        for low, high in ((a0, g0), (g1, a1)):
            b.box(low, high, .5, .9, .9, 10.6, WHITE, "f")
        for i in range(4):
            for k in range(8):
                w, h = (g1 - g0) / 4, 9.7 / 8
                b.pane([(g0 + i * w, .88, .9 + k * h), (g0 + (i + 1) * w, .88, .9 + k * h), (g0 + (i + 1) * w, .88, .9 + (k + 1) * h), (g0 + i * w, .88, .9 + (k + 1) * h)], (0, 1, 0), LIT if PICK.random() < .12 else PANE)
        for i in range(5):
            b.box(g0 + i * (g1 - g0) / 4 - .03, g0 + i * (g1 - g0) / 4 + .03, .88, .95, .9, 10.6, METAL, "flr")
        for k in range(9):
            b.box(g0, g1, .88, .94, .9 + k * 9.7 / 8 - .03, .9 + k * 9.7 / 8 + .03, METAL, "ftb")
        # The roofs: the high one over the tower, and a lower one towards the middle
        for (p, q), (o0, o1) in ((((9.6, 11.4), (15.8, 12.75)), (back - .4, 2.4)), (((3.2, 10.75), (10.9, 11.75)), (back + .6, 1.6))):
            ends = [(side * p, z) for p, z in (p, q)]
            b.tilt(*sorted(ends), o0, o1, .34, soft, under)
        b.box(*sorted((side * 11.0, side * 14.2)), back + 1.2, .7, 11.0, 11.9, WHITE, "fklr")
        b.box(*sorted((side * 3.6, side * 10.9)), back + 1, -.1, floor * 3 + .4, floor * 3 + .95, WHITE, "fklr")

        # Two wide bays on each side
        for i in range(2):
            c0, c1 = sorted((side * (3.6 + i * 3.7), side * (7.3 + i * 3.7)))
            b.box(c0, c1, -.35, -.05, 0, .85, WHITE, "ft")
            b.window(c0 + .3, c1 - .3, .9, 2.75, -.3, 4, .7, deep=0)
            b.box(c0, c1, -.35, -.05, 2.8, floor + .55, WHITE, "ftb")
            if i:  # white panels with narrow windows
                b.box(c0, c1, -.35, -.1, floor + .55, floor * 2 - .1, WHITE, "f")
                for k in range(3):
                    a = c0 + .55 + k * (c1 - c0 - 1.1) / 2
                    b.window(a - .26, a + .26, floor + .75, floor * 2 - .35, -.1, 1, .4)
            else:
                b.window(c0 + .25, c1 - .25, floor + .6, floor * 2 - .15, -.3, 4, .5)
            b.box(c0, c1, -.35, 0, floor * 2 - .1, floor * 2 + .12, brown, "ftb")
            # The balcony on top
            b.box(c0, c1, -2.2, -2.1, floor * 2, floor * 3 + .4, WHITE, "f")
            b.box(c0, c1, -2.2, 0, floor * 2, floor * 2 + .12, GREY, "t")
            b.box(c0, c1, -2.2, 0, floor * 3 + .3, floor * 3 + .4, WHITE, "b")
            b.window(c0 + .35, c1 - .35, floor * 2 + .7, floor * 3 - .2, -2.1, 4, .5)
            for z in (.45, .75, 1.05):
                b.box(c0, c1, -.12, -.06, floor * 2 + z - .03, floor * 2 + z + .03, WHITE, "fktb")
            for a in np.linspace(c0, c1, 5):
                b.box(a - .03, a + .03, -.12, -.06, floor * 2 + .12, floor * 2 + 1.05, WHITE, "flrk")
        for i in range(3):
            a = side * (3.6 + i * 3.7)
            b.box(a - .24, a + .24, -.4, .22, 0, floor * 3 + .5, brown, "flr")
    for z in (floor + .1, floor * 3 + .15):
        b.box(-11, 11, -.4, .12, z - .16, z + .16, brown, "ftb")
    # The middle, and the entrance in front of it
    b.window(-3.3, 3.3, floor + .5, floor * 2 - .2, -.25, 6, .3)
    b.window(-3.3, 3.3, floor * 2 + .2, floor * 3 - .1, -.25, 6, .3)
    b.box(-3.6, 3.6, -.35, -.25, 0, floor * 3 + .5, WHITE, "f")
    b.box(-3.3, 3.3, -.25, -.2, .3, 2.9, LIT, "f")
    for a in np.linspace(-3.3, 3.3, 8):
        b.box(a - .04, a + .04, -.2, -.12, .3, 2.9, brown, "flr")
    b.box(-3.9, 3.9, -.2, 3.6, 3.1, 3.55, brown, "flrtb")
    b.box(-3.9, 3.9, 3.6, 3.68, 3.5, 3.62, soft, "ft")
    for a in (-3.6, -1.3, 1.3, 3.6):
        b.box(a - .16, a + .16, 3.1, 3.42, .3, 3.1, brown, "fklr")
    for i in range(3):
        b.box(-4.4 + i * .1, 4.4 - i * .1, -.2, 4.6 - i * .35, i * .1, (i + 1) * .1, GREY, "flrt")
    for side in (-1, 1):  # the ramp with its white railing
        a0, a1 = sorted((side * 4.4, side * 10.6))
        b.box(a0, a1, .5, 1.9, 0, .06, GREY, "flrt")
        for z in (.55, .95):
            b.box(a0, a1, 1.85, 1.9, z - .03, z + .03, WHITE, "fktb")
        for a in np.linspace(a0, a1, 6):
            b.box(a - .03, a + .03, 1.85, 1.9, 0, .98, WHITE, "fklr")
    # Both ends, with brown bands and windows. One of them is what you see behind the gate.
    for a, turn in ((-14.2, 0), (14.2, 180)):
        x, y, _ = b.spot(a, -5.5)
        e = Build("campus admin", (x, y), turn)
        for z in (floor + .1, floor * 2 + .1, floor * 3 + .1):
            e.box(-5.4, 5.4, 0, .1, z - .16, z + .16, brown, "ftb")
        for c in (-5.2, -1.7, 1.7, 5.2):
            e.box(c - .2, c + .2, 0, .14, 0, 11.6, brown, "flr")
        for level in range(3):
            for c in (-3.45, 0, 3.45):
                e.window(c - 1.0, c + 1.0, level * floor + 1.1, level * floor + 2.6, 0, 3, .4)
        e.finish()
    if NIGHT:
        b.light("Admin light", 0, 1.8, 3.0, "#ffd79a", 120 * LIGHTS, 6, 2)
        for a in (-8, 8):
            b.light("Admin flood", a, 6, .3, "#ffe8cc", 190 * LIGHTS, 5, .5, (0, -5, 5))
    b.finish()


MURAL = ("#1fa9a4", "#63b84a", "#f5c935", "#ef7f25", "#2f93cf", "#e4572e", "#8ccf4d")


def mural(b, a0, a1, z0, z1, out, turn=0):
    """The painted front of a balcony: splinters in many colours, with an orange flower at the left end."""
    paints = [mat(f"Mural {i}", c, .7) for i, c in enumerate(MURAL)]
    high = z1 - z0
    flower = min(high, a1 - a0)
    count = max(1, round((a1 - a0 - flower) / .62))
    way = (0, 1, 0)
    order = (0, 2, 1, 0, 3, 2, 4, 1, 0, 6, 2, 3, 1, 4, 5, 2)
    for i in range(count):
        left, right = (a0 + flower + (a1 - a0 - flower) * k / count for k in (i, i + 1))
        middle, lean = z0 + high * (.35 + .3 * ((i * 7 + turn) % 3) / 2), (.25, .75, .5)[(i + turn) % 3]
        top, k = left + (right - left) * lean, i * 4 + turn * 5
        for n, ring in enumerate((((left, z0), (right, z0), (left, middle)), ((right, z0), (top, z1), (left, middle)), ((left, middle), (top, z1), (left, z1)), ((right, z0), (right, z1), (top, z1)))):
            b.face([(a, out, z) for a, z in ring], way, paints[order[(k + n) % 16]])
    ca, cz = a0 + flower / 2, z0 + high / 2
    b.face([(a0, out, z0), (a0 + flower, out, z0), (a0 + flower, out, z1), (a0, out, z1)], way, paints[2])
    for i in range(8):
        angle, half = i * math.pi / 4, math.pi / 9
        tip = [(ca + r * flower / 2 * math.cos(angle + d), out + .006, cz + r * high / 2 * math.sin(angle + d)) for r, d in ((.16, 0), (.62, -half), (.95, 0), (.62, half))]
        b.face(tip, way, paints[3 + 2 * (i % 2)])


def educ():
    """The EDUC building: open floors behind painted balconies, green roofs, and white posts like trees."""
    b, floor, ground = Build("campus educ", (-36, -60.0)), 3.4, .45
    green, below, sand = mat("Educ roof", "#12a487", .5), mat("Educ roof below", "#1c5e52", .7), mat("Educ sand", "#ecd2a4", .8)
    back, deep, half, end = -2.4, -9.0, 15.6, 20.0
    roof = ground + floor * 3
    b.box(-end, end, deep, 0, 0, ground, GREY, "fklrt")
    b.box(-end, end, deep, back, ground, roof, sand, "fklr")
    b.box(-end, end, deep, 0, roof - .12, roof, GREY, "t")
    for level in range(3):
        z = ground + level * floor
        b.box(-end, end, back, .1, z + floor - .38, z + floor - .02, sand, "fblr")
        if level:
            b.box(-end, end, back, 0, z - .02, z, GREY, "t")
        for i in range(8):
            a = -half + i * 3.9
            b.window(a + 1.55, a + 3.6, z + .95, z + 2.4, back, 6, .5, bar=WHITE)
            b.door(a + .85, .95, 2.15, back, DOOR, z)
        corridor_light(b, -end, end, -1.2, z + floor - .4)
        rails = [(-half + i * 3.9, -half + (i + 1) * 3.9) for i in range(8)] + [(-end, -half), (half, end)]
        for i, (a0, a1) in enumerate(rails):
            if level == 0 and i in (4, 5, 6):  # the steps go in here
                continue
            b.box(a0 + .22, a1 - .22, -.12, .02, z, z + 1.02, sand, "ktb")
            mural(b, a0 + .22, a1 - .22, z, z + 1.0, .025, i + level)
            b.box(a0 + .22, a1 - .22, -.05, 0, z + 1.13, z + 1.19, WHITE, "fktb")
    for i, (a0, a1) in enumerate([(-half + k * 3.9, -half + (k + 1) * 3.9) for k in range(8)] + [(-end, -half), (half, end)]):  # around the roof
        b.box(a0, a1, -.14, .02, roof, roof + 1.02, sand, "kt")
        mural(b, a0 + .22, a1 - .22, roof, roof + 1.0, .025, i + 1)
    for a in [-end + .22, *(-half + i * 3.9 for i in range(9)), end - .22]:
        b.box(a - .22, a + .22, -.35, .16, 0, roof + 1.05, sand, "fklr")

    # The big roof rises to the front, on posts with four branches
    b.slope(-13.4, 13.4, ((deep + .4, 12.9), (1.5, 15.0)), .16, green, below)
    for a in np.linspace(-13.2, 13.2, 12):
        b.slope(a - .05, a + .05, ((deep + .5, 12.72), (1.4, 14.82)), .22, WHITE)
    for a in (-11.7, -7.8, -3.9, 0, 3.9, 7.8, 11.7):
        for out, top in ((-.1, 14.35), (-5.2, 13.2)):
            b.box(a - .07, a + .07, out - .07, out + .07, roof, top - 1.0, WHITE, "fklr")
            for to in (-1.35, -.5, .5, 1.35):
                b.bar((a, top - 1.05), (a + to, top + .02), .08, out - .04, out + .04, WHITE)
    # Round roofs over both ends and over the entrance
    for side in (-1, 1):
        a0, a1 = sorted((side * 15.2, side * 21.0))
        ring = b.vault(a0, a1, deep - .2, 1.2, roof + 1.35, 1.35, green, below)
        for p, q in zip(ring, ring[1:]):
            b.bar((p[0], p[1] - .32), (q[0], q[1] - .32), .06, .9, .97, WHITE)
        b.bar((a0 + .1, roof + 1.38), (a1 - .1, roof + 1.38), .07, .9, .97, WHITE)
        for i in range(1, 10):
            b.bar((ring[i][0], roof + 1.4), (ring[i + (1 if i % 2 else -1)][0], ring[i + (1 if i % 2 else -1)][1] - .3), .045, .91, .96, WHITE)
        for a in (a0 + .8, a1 - .8):
            b.box(a - .08, a + .08, -.2, -.04, roof + 1, roof + 1.9, WHITE, "fklr")
    ring = b.vault(1.6, 10.2, .1, 5.2, 3.35, 1.25, green, below, 12)
    for p, q in zip(ring, ring[1:]):
        b.bar((p[0], p[1] - .3), (q[0], q[1] - .3), .06, 4.95, 5.02, WHITE)
    b.bar((1.7, 3.36), (10.1, 3.36), .09, 4.95, 5.05, WHITE)
    for a in (2.2, 9.6):
        for out in (1.2, 4.6):
            b.box(a - .2, a + .2, out - .2, out + .2, 0, 3.4, sand, "fklr")
    for i in range(3):
        b.box(.3, 11.5, 0, 1.5 - i * .4, i * .15, (i + 1) * .15, GREY, "flrt")
    # The board with the name
    b.box(1.9, 9.9, .04, .26, roof - .25, roof + .85, WHITE, "ftblr")
    b.words("LAPU-LAPU CITY COLLEGE", .60, 6.25, .275, roof + .30, .012, mat("Educ letters", "#1c2f63", .5), "C:/Windows/Fonts/ariblk.ttf", .98)
    CRESTS.append((*_flat(b, 2.45, .30, roof + .30), .42))
    if NIGHT:
        b.light("Educ light", 5.9, 2.8, 3.1, "#ffdca8", 70 * LIGHTS, 6, 2)
        for a in (-12, 12):
            b.light("Educ flood", a, 5.5, .3, "#ffe8cc", 190 * LIGHTS, 6, .5, (0, -5, 6))
    b.finish()


def _flat(b, a, out, z):
    """A place on another building, counted from the gate, which looks to the same side."""
    x, y, _ = b.spot(a, out)
    return GATE[0] - x, z, y - GATE[1]


def hospitality():
    """The long Hospitality Management building: ramps on the left, the entrance, and terracotta fins on the right."""
    b, floor = Build("campus hospitality", (-88.2, -85.0), -85.85), 3.4
    clay, soft, pale = mat("Clay", "#c08468", .75), mat("Clay light", "#e0b9a0", .8), mat("Hospitality wall", "#f3e2cf", .8)
    back, deep, half, roof = -2.3, -11.0, 24.0, floor * 3 + .25
    b.box(-9, half, deep, back, 0, roof, pale, "fklr")
    b.box(-half, -9, deep, -6.2, 0, roof, pale, "fkl")
    for level in range(3):
        z = level * floor
        b.box(-9, half, back, .1, z + floor - .36, z + floor, pale, "fbtr")
        corridor_light(b, 2.4, half, -1.2, z + floor - .38)
        for i in range(9):  # the rooms behind the fins
            a = 2.4 + i * 2.4
            if i % 3 == 2:
                b.door(a + 1.2, .95, 2.15, back, DOOR, z)
            else:
                b.window(a + .3, a + 2.1, z + 1.0, z + 2.5, back, 3, .5)
            b.box(a, a + 2.4, -.14, .04, z, z + 1.0, pale, "fkt")
    b.box(-9, 2.4, -.4, -.1, 0, roof, pale, "flr")
    for level in range(3):  # above the entrance
        for i in range(3):
            if level:
                b.window(-8.3 + i * 3.6, -5.4 + i * 3.6, level * floor + 1.0, level * floor + 2.6, -.1, 4, .4, sill=WHITE)
    # The fins stand in pairs, in front of all floors
    for i in range(10):
        a = 2.4 + i * 2.4
        for side in (-.26, .26):
            b.box(a + side - .09, a + side + .09, -.1, .75, .0 if i in (0, 9) else 1.0, roof - .1, clay, "fklrb")
        b.box(a - .26, a + .26, .02, .3, 1.0, roof - .1, soft, "f")
    for z in (floor, floor * 2):
        b.box(2.0, half + .2, .04, .5, z - .12, z + .06, soft, "ftb")

    # The ramps: up to the right in front, and back to the left behind
    left, right = -half, -9.0
    for level in range(3):
        z = level * floor
        for (o0, o1), (z0, z1) in (((-2.9, 0), (z, z + floor / 2)), ((-6.0, -3.1), (z + floor, z + floor / 2))):
            if level == 2 and o0 < -5:
                break
            if level == 2:
                break
            p, q = (left + 2.6, z0), (right - 2.4, z1)
            b.tilt(p, q, o0, o1, .28, GREY, soft)
            for out in (o1 - .1, o0):  # its walls
                b.face([(p[0], out + .1, p[1] - .3), (q[0], out + .1, q[1] - .3), (q[0], out + .1, q[1] + .95), (p[0], out + .1, p[1] + .95)], (0, 1, 0), clay)
                b.face([(p[0], out, p[1] - .3), (q[0], out, q[1] - .3), (q[0], out, q[1] + .95), (p[0], out, p[1] + .95)], (0, -1, 0), clay)
                b.face([(p[0], out, p[1] + .95), (q[0], out, q[1] + .95), (q[0], out + .1, q[1] + .95), (p[0], out + .1, p[1] + .95)], (0, 0, 1), clay)
        if level:
            b.box(left, left + 2.6, -6.0, 0, z - .28, z, GREY, "ftbr")
            b.box(left, left + 2.6, -.1, 0, z, z + .95, clay, "fkt")
        if level < 2:
            b.box(right - 2.4, right, -6.0, 0, z + floor / 2 - .28, z + floor / 2, GREY, "ftbl")
            b.box(right - 2.4, right, -.1, 0, z + floor / 2 - .28, z + floor / 2 + .95, clay, "fkt")
    b.box(left, right, -6.0, 0, floor * 2 - .28, floor * 2, GREY, "tb")
    b.box(left, right, -.1, 0, floor * 2 - .28, floor * 2 + .95, clay, "fkt")
    for a in np.linspace(left + .2, right - .2, 6):
        b.box(a - .2, a + .2, -.42, .08, 0, roof, clay, "fklr")
        b.box(a - .2, a + .2, -6.2, -5.8, 0, roof, clay, "flr")
    corridor_light(b, left, right, -3, roof - .1)

    # The entrance: a wide roof on four columns
    b.box(-8.4, 1.6, -.1, 4.6, 3.05, 3.75, WHITE, "flrtb")
    for a in (-7.9, -4.9, -1.9, 1.1):
        b.box(a - .22, a + .22, 3.8, 4.24, 0, 3.05, pale, "fklr")
    b.window(-6.6, -.2, .1, 2.8, -.1, 6, 1)
    b.box(-8.4, 1.6, -.1, 3.4, 0, .16, GREY, "flrt")
    # The long white roof
    metal = mat("Roof white", "#eef1f2", .5)
    b.box(-half, half, deep, 0, roof - .1, roof, WHITE, "b")
    b.slope(-half - .9, half + .9, ((-5.5, roof + 1.35), (1.3, roof + .12)), .2, metal, WHITE)
    b.slope(-half - .9, half + .9, ((-5.5, roof + 1.35), (deep - 1.0, roof + .2)), .2, metal, WHITE)
    for a, side in ((-half, -1), (half, 1)):
        b.face([(a, deep, roof), (a, 0, roof), (a, 0, roof + .2), (a, -5.5, roof + 1.2), (a, deep, roof + .2)], (side, 0, 0), pale)
    if NIGHT:
        b.light("Hospitality light", -3.4, 2.2, 2.95, "#ffdca8", 80 * LIGHTS, 7, 2)
        for a in (-16, 14):
            b.light("Hospitality flood", a, 5.0, .3, "#ffe8cc", 190 * LIGHTS, 7, .5, (0, -4, 5.5))
    b.finish()


def rooms(b, a0, a1, bays, floors, out, floor=3.35, wall=None, column=None, deep=1.9):
    """A plain front of classrooms with an open corridor on every floor."""
    wall, column, bay = wall or CREAM, column or CREAM, (a1 - a0) / bays
    for level in range(floors):
        z = level * floor
        b.box(a0, a1, out - deep, out, z + floor - .34, z + floor, WHITE, "ftb")
        if level:
            b.box(a0, a1, out - .1, out, z, z + .95, wall, "fkt")
        for i in range(bays):
            a = a0 + i * bay
            b.door(a + .85, .95, 2.15, out - deep, DOOR, z)
            b.window(a + 1.65, a + bay - .35, z + .95, z + 2.35, out - deep, 3, .5)
        corridor_light(b, a0, a1, out - deep / 2, z + floor - .36)
    for i in range(bays + 1):
        a = min(max(a0 + i * bay, a0 + .2), a1 - .2)
        b.box(a - .2, a + .2, out - .3, out + .1, 0, floors * floor, column, "fklr")


def long_house():
    """The white building between Admin and the school at the top."""
    b = Build("campus long", (18.6, -98), 90)
    b.box(-17, 17, -9, -1.9, 0, 7.2, WHITE, "fklr")
    rooms(b, -17, 17, 8, 2, 0, 3.4, WHITE, WHITE)
    roof = mat("Roof white", "#eef1f2", .5)
    b.slope(-17.8, 17.8, ((-4.5, 8.4), (1.0, 7.1)), .2, roof, WHITE)
    b.slope(-17.8, 17.8, ((-4.5, 8.4), (-9.8, 7.1)), .2, roof, WHITE)
    for a, side in ((-17, -1), (17, 1)):
        b.face([(a, -9, 6.8), (a, 0, 6.8), (a, 0, 7.2), (a, -4.5, 8.2), (a, -9, 7.2)], (side, 0, 0), WHITE)
    b.finish()


def stand(b, a0, a1, bays, ends=""):
    """One side of the oval: rooms below, a walk with a railing, rows to sit on, and a white roof over them. out = 0 is its front, at the track."""
    bay, deep, wall = (a1 - a0) / bays, -8.0, mat("Stand wall", "#d9b79c", .85)
    raw, old = CONCRETE, mat("Campus old concrete", "#98948a", .95)
    b.box(a0, a1, -8.0, -1.5, 0, 3.0, wall, "f" + ends)
    b.box(a0, a1, -2.4, 0, 2.75, 3.05, raw, "ftb" + ends)
    for i in range(bays):
        a = a0 + i * bay
        b.door(a + .9, 1.0, 2.1, -1.5, DOOR)
        b.window(a + 1.8, a + bay - .4, .95, 2.2, -1.5, 3, .4)
    for i in range(bays + 1):
        a = min(max(a0 + i * bay, a0 + .15), a1 - .15)
        b.box(a - .15, a + .15, -.35, -.05, 0, 2.75, raw, "fklr")
        b.box(a - .035, a + .035, -.12, -.05, 3.05, 4.1, METAL, "fklr")
        b.box(a - .22, a + .22, -7.9, -7.4, 6.6, 10.2, wall, "fklr")  # and what holds the roof
        b.bar((a, 10.0), (a, 6.7), .2, -7.4, -7.3, wall)
    for z in (3.6, 4.05):
        b.box(a0, a1, -.12, -.06, z - .03, z + .03, METAL, "fktb")
    for k in range(9):
        o1, z = -1.6 - k * .62, 3.35 + k * .40
        b.box(a0, a1, o1 - .62, o1, 3.0 if ends else z - .40, z, old if k % 2 else raw, "ft" + ends)
    b.box(a0, a1, -8.0, -7.18, 6.55, 6.95, raw, "ft" + ends)
    for i in range(1, bays, 2):  # narrow steps between the rows
        a = a0 + i * bay
        for k in range(18):
            o1, z = -1.4 - k * .31, 3.15 + (k + 1) * .2
            b.box(a - .5, a + .5, o1 - .31, o1, z - .2, z, WHITE, "ftlr")
        b.box(a - .56, a - .5, -7.0, -1.4, 3.05, 3.2, METAL, "t")
    # The roof, and the bars below it
    roof = mat("Roof white", "#eef1f2", .5)
    b.slope(a0 - .3, a1 + .3, ((-8.8, 10.35), (-.6, 11.5)), .12, roof, WHITE)
    steel = mat("Stand steel", "#77797c", .6)
    for i in range(bays * 2 + 1):
        a = a0 + i * bay / 2
        low, high = ((-7.6, 9.75), (-.8, 11.0)), ((-7.6, 10.3), (-.8, 11.3))
        b.slope(a - .04, a + .04, low, .08, steel)
        for k in range(6):
            t, u = k / 6, (k + 1) / 6
            p, q = (-7.6 + 6.8 * t, 9.75 + 1.25 * t), (-7.6 + 6.8 * u, 10.26 + 1.02 * u)
            b.slope(a - .025, a + .025, (p, q), .05, steel)
    b.box(a0 - .3, a1 + .3, -.75, -.68, 10.9, 11.4, steel, "fk")
    # The outside, with classrooms on three floors
    b.box(a0, a1, -8.0, -7.9, 0, 10.0, wall, ends)


def outside(b, a0, a1, bays):
    """What you see of a stand from behind."""
    wall = mat("Stand wall", "#d9b79c", .85)
    b.box(a0, a1, -.2, 0, 0, 10.0, wall, "f")
    bay = (a1 - a0) / bays
    for level in range(3):
        for i in range(bays):
            a = a0 + i * bay
            if level or i % 3:
                b.window(a + .6, a + bay - .6, level * 3.3 + 1.0, level * 3.3 + 2.4, 0, 3, .35)
            else:
                b.door(a + bay / 2, 1.0, 2.1, 0, DOOR)
        b.box(a0, a1, 0, .45, level * 3.3 + 3.0, level * 3.3 + 3.2, CONCRETE, "ftb")
    for i in range(bays + 1):
        a = min(max(a0 + i * bay, a0 + .2), a1 - .2)
        b.box(a - .2, a + .2, 0, .5, 0, 10.2, CONCRETE, "flr")


def oval():
    """The stands around the track, open to the top of the map. The track itself is drawn by the page, and here only for the pictures."""
    x0, y0, x1, y1 = PAVED
    half, middle = (x1 - x0) / 2, (y0 + y1) / 2
    parts = (("campus stand back", (x0 + half, y1), 180, half + 8, 14), ("campus stand left", (x1, middle), 90, (y1 - y0) / 2 - .1, 14), ("campus stand right", (x0, middle), -90, (y1 - y0) / 2 - .1, 14))
    for region, at, turn, half, bays in parts:
        b = Build(region, at, turn)
        stand(b, -half, half, bays, "lr")
        b.finish()
        if NIGHT:
            b.light("Stand light", 0, -3.2, 10.0, "#fff0d8", 14 * half * LIGHTS, half * 1.8, .3)
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        o = Build(region + " outside", (at[0] + 8.0 * s, at[1] - 8.0 * c), turn + 180)
        outside(o, -half, half, bays)
        o.finish()


def gym():
    """The hall next to the school: a round white roof, grey louvers, and brick below."""
    b = Build("campus gym", (-46, TOP + .5))
    brick, louver = mat("Gym brick", "#d6b99b", .85), mat("Gym louver", "#c4c6c4", .6)
    half, foot, high = 9.0, 5.0, 2.4
    b.box(-half, half, -13, 0, 0, 3.0, brick, "flr")
    b.box(-half, half, -13, -.15, 3.0, foot, louver, "flr")
    ring = b.vault(-half - .9, half + .9, -13, 1.6, foot, high, mat("Roof white", "#eef1f2", .5), WHITE, 14, .16)
    for i in range(1, 14):
        p, q = ring[i - 1], ring[i]
        for (a, z), (c, w) in ((p, q),):
            b.face([(a, -.15, foot), (c, -.15, foot), (c, -.15, max(w - .15, foot)), (a, -.15, max(z - .15, foot))], (0, 1, 0), louver)
    b.face([(ring[13][0], -.15, foot), (ring[14][0], -.15, foot), (ring[13][0], -.15, ring[13][1] - .15)], (0, 1, 0), louver)
    for k in range(17):
        z = 3.15 + k * .24
        wide = half if z < foot else (half + .9) * math.sqrt(max(0, 1 - ((z + .3 - foot) / high) ** 2)) - .2
        if wide > 1:
            b.box(-wide, wide, -.15, -.02, z - .05, z + .05, WHITE, "fb")
    for a in (-6, -3, 3, 6):
        b.box(a - .14, a + .14, -.1, .06, 0, foot + 1.4, WHITE, "flr")
    b.box(-half - 1.2, half + 1.2, 0, 1.5, 3.0, 3.18, WHITE, "ftblr")
    b.box(-1.7, 1.7, 0, .05, 0, 2.7, PANE, "f")
    for a in np.linspace(-1.7, 1.7, 8):
        b.box(a - .03, a + .03, .05, .1, 0, 2.7, FRAME, "flr")
    for side in (-1, 1):
        for a in (4.4, 7.4):
            b.window(side * a - .9, side * a + .9, 1.5, 2.6, 0, 3, .6)
    if NIGHT:
        b.light("Gym light", 0, .9, 2.95, "#ffe4b8", 60 * LIGHTS, 14)
        b.light("Gym flood", 0, 5.5, .3, "#ffe8cc", 150 * LIGHTS, 6, .5, (0, -5, 5))
    b.finish()


# On the field --------------------------------------------------------------------------

def car(at, turn, colour, van):
    """A simple car. a goes along it, so its nose is on the right."""
    b = Build("campus cars", at, turn)
    paint, rubber, trim = mat(f"Car {colour}", colour, .25, coat=.8), mat("Car rubber", "#1b1c1f", .8), mat("Car lamp", "#e9edf0", .3)
    glass = mat("Car glass", "#20262d", .1, coat=.6)
    long, wide = (2.35, .88) if van else (2.1, .84)
    body, top = (1.05, 1.95) if van else (.88, 1.42)
    b.box(-long, long, -wide, wide, .28, body, paint, "fklrt")
    for z in (.30, .50):
        for side in (-1, 1):
            b.box(*sorted((side * long, side * (long + .06))), -wide + .05, wide - .05, z - .06, z + .08, trim if z > .4 else rubber, "fklrt")
    # The cabin gets narrower to the top
    a0, a1, t0, t1 = (-long + .05, long - .75, -long + .15, long - 1.35) if van else (-1.75, 1.0, -1.15, .35)
    w, u = wide - .03, wide - .16
    low = [(a0, -w, body), (a1, -w, body), (a1, w, body), (a0, w, body)]
    high = [(t0, -u, top), (t1, -u, top), (t1, u, top), (t0, u, top)]
    for i, way in enumerate(((0, -1, .2), (1, 0, .6), (0, 1, .2), (-1, 0, .3))):
        j = (i + 1) % 4
        b.face([low[i], low[j], high[j], high[i]], way, glass)
    b.box(t0 - .03, t1 + .03, -u - .03, u + .03, top - .03, top + .05, paint, "fklrt")
    for share in ((0, .36, .7, 1) if van else (0, .5, 1)):  # the posts between the windows
        for side in (-1, 1):
            p, q = (a0 + (a1 - a0) * share, side * w, body), (t0 + (t1 - t0) * share, side * u, top)
            b.face([(p[0] - .06, p[1] + side * .012, p[2]), (p[0] + .06, p[1] + side * .012, p[2]), (q[0] + .06, q[1] + side * .012, q[2]), (q[0] - .06, q[1] + side * .012, q[2])], (0, side, .2), paint)
    for a in (-long * .62, long * .62):
        for side in (-1, 1):
            out = side * (wide + .015)
            for r, look, more in ((.33, rubber, 0), (.19, trim, .01)):
                ring = [(a + r * math.cos(i * math.pi / 6), out + side * more, .33 + r * math.sin(i * math.pi / 6)) for i in range(12)]
                b.face(ring, (0, side, 0), look)
    b.finish("Parked ")  # walk.py leaves them out, because the page draws better ones there. Their shadows stay.


def cars():
    """Parked like on the photo: some in a row, and some where there was room."""
    street.PARKED.clear()
    white, silver, black, red = "#f2f3f4", "#aab0b6", "#24272c", "#9e2430"
    for x, y, turn, colour, van in ((-13.5, -28.5, 84, white, 1), (-17.8, -28.9, 90, white, 0), (-22.1, -28.5, 95, black, 0), (-26.7, -29.1, 88, silver, 0), (-31.3, -28.7, 92, white, 1),
                                    (-19.6, -36.7, 12, red, 0), (-37.8, -36.0, 170, white, 1), (-52.7, -30.5, 60, white, 0), (-59.4, -35.0, 75, silver, 1), (-66.8, -32.5, 100, white, 1)):
        car((x, y), turn, colour, van)
        street.PARKED.append([x, y, turn + 180, colour, ("van", "suv")[len(street.PARKED) % 2] if van else ("sedan", "hatch")[len(street.PARKED) % 2]])


# All together --------------------------------------------------------------------------

def ground():
    """Roads, field and track for the light and for the 360° pictures. Where you walk, walk.js draws them from the numbers above."""
    road, dirt, track = mat("Road", "#b3b0a6", .9), mat("Field", "#b7a679", .95), mat("Track", "#b04a3c", .8)
    for i, (x0, y0, x1, y1, half) in enumerate(ROADS):
        long = math.hypot(x1 - x0, y1 - y0)
        c, s, z = (x1 - x0) / long, (y1 - y0) / long, LAWN + .012 + i * .0008
        ends = [(x0 - c * half * (i in (1, 8)), y0 - s * half * (i in (1, 8))), (x1 + c * half * (i in (1, 3, 8)), y1 + s * half * (i in (1, 3, 8)))]
        mesh("Road", [(x + k * -s * half, min(y + k * c * half, -7.0), z) for (x, y), k in ((ends[0], -1), (ends[1], -1), (ends[1], 1), (ends[0], 1))], [(0, 1, 2, 3)], road, smooth=False)
    for name, (x0, y0, x1, y1), material, z in (("Road", PAVED, road, .010), ("Road", FIELD, dirt, .010)):
        mesh(name, [(x0, y0, LAWN + z), (x1, y0, LAWN + z), (x1, y1, LAWN + z), (x0, y1, LAWN + z)], [(0, 1, 2, 3)], material, smooth=False)
    (cx, cy), long = OVAL["at"], OVAL["long"]
    for r, material, z in ((OVAL["outer"], track, .022), (OVAL["outer"] - OVAL["lanes"] * OVAL["lane"], dirt, .032)):
        angles = np.linspace(0, math.tau, 65)[:-1]
        ring = [(cx + r * math.cos(a), cy + long * (1 if math.sin(a) > 0 else -1) + r * math.sin(a), LAWN + z) for a in angles]
        mesh("Road", ring, [tuple(range(len(ring)))], material, smooth=False)


def crests():
    """The logo for the 360° pictures. Where you walk, walk.js draws it, so walk.py leaves these out."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "images", "clinic", "crest.webp")
    material, n = new_material("Crest")
    image = n("TexImage")
    image.image = bpy.data.images.load(path, check_existing=True)
    paint = n("BsdfPrincipled", {"Base Color": image.outputs[0], "Roughness": .5})
    n("OutputMaterial", {"Surface": n("MixShader", {0: image.outputs[1], 1: n("BsdfTransparent"), 2: paint})})
    for a, z, out, half in CRESTS:
        x, y = GATE[0] - a, GATE[1] + out
        flat = mesh("Crest", [(x + half, y, LAWN + z - half), (x - half, y, LAWN + z - half), (x - half, y, LAWN + z + half), (x + half, y, LAWN + z + half)], [(0, 1, 2, 3)], material, smooth=False)
        flat.data.uv_layers.new(name="uv").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])


def tag(things, region):
    for obj in things:
        obj["region"] = region


def build(lights, night):
    del CRESTS[1:]
    begin(lights, night)
    ground()
    gate()
    fence()
    admin()
    educ()
    hospitality()
    long_house()
    oval()
    gym()
    cars()
    street.build()
    crests()
    tag(inside.made(inside.school, lights, night, TOP), "campus school")


def layout():
    """What the page needs to know."""
    crests = [[GATE[0] - a, GATE[1] + out, LAWN + z, r] for a, z, out, r in CRESTS]
    return dict(roads=ROADS, paved=PAVED, field=FIELD, oval=[*OVAL["at"], OVAL["long"], OVAL["outer"], OVAL["lanes"], OVAL["lane"]], crests=crests, **street.layout())
