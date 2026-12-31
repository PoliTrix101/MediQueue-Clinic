"""What makes the college look lived in: sidewalks with kerbs, traffic lights, power lines, stalls, bikes, benches, bins and posters, air
conditioners, water tanks, pipes and plants on the buildings, and trees that branch like real ones.
campus.py builds the rest. Cars that drive, people, flags and cloth move, so the page makes those (public/js/town.js): layout() says where."""
import math
import random

import bpy
import numpy as np

import campus
import inside
from lib import mat, mesh, new_material, tube

LAWN = inside.LAWN
KERB = .10  # how much higher the sidewalks are
WALKS = [  # from the left, the front, to the right, the back
    (0.0, -149.4, 2.0, -54.1), (0.0, -46.9, 2.0, -17.5),
    (9.0, -149.4, 11.0, -100.2), (9.0, -95.8, 11.0, -39.6), (9.0, -32.4, 11.0, -17.5),
    (-75.0, -55.7, -39.6, -53.7), (-32.4, -55.7, 0.0, -53.7),
]
CROSSING = (-60.0, 3.2)  # its middle, and how wide it is
MANHOLES = [(4.1, -26.5), (7.4, -44.0), (3.6, -73.5), (7.2, -101.0), (4.0, -133.5), (-20.0, -51.6), (-55.0, -49.6), (-30.0, -152.0), (-74.6, -110.0)]
PUDDLES = [(7.7, -24.5, 1.5), (3.1, -39.5, 1.3), (7.2, -68.0, 1.9), (3.0, -84.5, 1.6), (7.6, -112.0, 1.7), (3.4, -141.0, 1.5), (-13.0, -52.6, 1.6), (-46.0, -48.6, 1.4), (6.9, -12.6, 1.1)]  # where the road is a little lower: x, y and how large
STALL, STALL2 = (14.4, -54.6), (-4.6, -58.6)
SIGNALS, CLOTHS, CHIMNEYS = [], [], []  # what moves or shines there. The page draws it.
PARKED = []  # x, y, turn, colour and kind


def colours():
    """The few colours that everything here is made of."""
    look = dict(kerb=("#c9c5b8", .9), slab=("#b5b1a6", .9), dark=("#33373b", .6), pole=("#8f8b82", .85), steel=("#9ba0a3", .45), yellow=("#e3b21c", .6), red=("#c23b2e", .55), blue=("#2c67ad", .55),
                teal=("#2f8f83", .6), wood=("#a9713f", .7), rust=("#7b4a30", .85), tank=("#2f6fb0", .5), tank2=("#d7d9d6", .5), pot=("#b5653c", .85), brick=("#a9583f", .9), white=("#ebe9e2", .7),
                rubber=("#1b1c1f", .8), leaf=("#3f8f45", .7), leaf2=("#6aa84a", .7), flower=("#e0527e", .7), paper=("#f1eee2", .9), cream=("#e9d8b4", .8), green=("#2f7d4f", .6))
    return {name: mat("Street " + name, colour, rough) for name, (colour, rough) in look.items()}


def sidewalks(c):
    b = campus.Plan("campus street")
    for x0, y0, x1, y1 in WALKS:
        b.box(x0, x1, y0, y1, 0, KERB, c["slab"], "t")
        road = (x1, 1) if x1 == 2.0 else (x0, -1) if x0 == 9.0 else None
        ring = [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]
        for (ax, ay), (bx, by) in ring:  # kerb stones, each about 1.2 m long
            long = math.hypot(bx - ax, by - ay)
            many = max(1, round(long / 2.4))
            for i in range(many):
                p, q = ((ax + (bx - ax) * k / many, ay + (by - ay) * k / many) for k in (i, i + 1))
                xs, ys = sorted((p[0], q[0])), sorted((p[1], q[1]))
                if ax == bx:
                    xs = [ax - .09, ax + .09]
                    ys[0] += .006
                else:
                    ys = [ay - .09, ay + .09]
                b.box(*xs, *ys, 0, KERB + .018, c["yellow"] if road and ax == bx == road[0] and abs(p[1] - CROSSING[0]) < 9 and i % 2 else c["kerb"], "fklrt")
    b.finish()


def ring_of(a, out, z, r, sides=8):
    return [(a + r * math.cos(math.tau * i / sides), out + r * math.sin(math.tau * i / sides), z) for i in range(sides)]


def drum(b, a, out, r, z0, z1, material, sides=10, r1=None, top=True):
    """A round thing that stands."""
    low, high = ring_of(a, out, z0, r, sides), ring_of(a, out, z1, r if r1 is None else r1, sides)
    for i in range(sides):
        j, angle = (i + 1) % sides, math.tau * (i + .5) / sides
        b.face([low[i], low[j], high[j], high[i]], (math.cos(angle), math.sin(angle), 0), material)
    if top:
        b.face(high, (0, 0, 1), material)


def signals(c):
    """The traffic lights at the zebra crossing: one for each direction, and a man for those who walk."""
    y0, half = CROSSING[0], CROSSING[1] / 2
    for x, y, way in ((9.45, y0 + half + .75, 1), (1.55, y0 - half - .75, -1)):
        b = campus.Build("campus street", (x, y), 0 if way > 0 else 180)
        b.box(-.13, .13, -.13, .13, KERB, .55, c["dark"])
        drum(b, 0, 0, .055, .5, 3.9, c["dark"], 8)
        b.box(-.17, .17, .06, .27, 2.72, 3.62, c["dark"], "fklrtb")
        b.box(-.21, .21, .04, .07, 2.66, 3.68, c["yellow"], "fklrtb")
        for i in range(3):  # a small roof over each lamp
            b.box(-.12, .12, .27, .39, 3.55 - i * .27, 3.57 - i * .27, c["dark"], "flrtb")
        px, py, _ = b.spot(0, .28, 0)
        SIGNALS.append([px, py, LAWN + 3.45, 90 if way > 0 else -90, 0])
        # The lamp for those who walk looks over the road
        side = -1 if way > 0 else 1
        w = campus.Build("campus street", (x, y), 90 if way > 0 else -90)
        w.box(-.14, .14, .06, .22, 1.98, 2.52, c["dark"], "fklrtb")
        px, py, _ = w.spot(0, .23, 0)
        SIGNALS.append([px, py, LAWN + 2.39, 180 if side < 0 else 0, 1])
        w.finish()
        b.finish()


def wires(c):
    """Power lines: concrete poles with a transformer, and wires that hang between them."""
    b, places = campus.Plan("campus street"), [(12.1, -52.6), (12.1, -75.5), (12.1, -99.6), (12.1, -124.0), (12.1, -148.5)]
    for i, (x, y) in enumerate(places):
        drum(b, x, y, .15, 0, 8.6, c["pole"], 8, .095)
        for z in (7.7, 8.25):
            b.box(x - .85, x + .85, y - .05, y + .05, z, z + .1, c["rust"], "fklrtb")
            for k in (-.75, 0, .75):
                drum(b, x + k, y, .04, z + .1, z + .22, c["white"], 6)
        if i in (0, 3):
            drum(b, x - .42, y, .26, 5.9, 6.8, c["steel"], 10)
            b.box(x - .2, x, y - .05, y + .05, 6.2, 6.3, c["rust"], "fktb")
        b.box(x - .17, x + .17, y + .10, y + .125, 1.5, 1.95, c["paper"] if i % 2 else c["yellow"], "f")
    b.finish()

    def wire(p, q, sag):
        ts = np.linspace(0, 1, 7)
        points = [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t - sag * 4 * t * (1 - t)) for t in ts]
        r, vertices, faces = .013, [], []
        side = np.array((-(q[1] - p[1]), q[0] - p[0], 0.))
        side /= np.linalg.norm(side)
        for x, y, z in points:
            for a in (90, 210, 330):
                vertices.append((x + side[0] * r * math.cos(math.radians(a)), y + side[1] * r * math.cos(math.radians(a)), LAWN + z + r * math.sin(math.radians(a))))
        for i in range(len(points) - 1):
            for k in range(3):
                faces.append((i * 3 + k, i * 3 + (k + 1) % 3, i * 3 + 3 + (k + 1) % 3, i * 3 + 3 + k))
        mesh("Wire", vertices, faces, c["rubber"], smooth=False)["region"] = "campus street"

    for (x0, y0), (x1, y1) in zip(places, places[1:]):
        for k, z in ((-.75, 7.92), (.75, 7.92), (-.75, 8.47), (0, 8.47), (.75, 8.47)):
            wire((x0 + k, y0, z), (x1 + k, y1, z), .55)
        wire((x0, y0, 6.6), (x1, y1, 6.6), .8)
        wire((x0, y0, 6.45), (x1, y1, 6.45), 1.0)
    wire((12.1, -52.6, 6.9), (18.2, -48.5, 9.6), .3)  # to Admin, to the long house and to the stall
    wire((12.1, -99.6, 6.9), (18.6, -92.0, 6.9), .3)
    wire((12.1, -52.6, 6.3), (STALL[0], STALL[1], 3.0), .2)


def bike(b, a, out, turn, paint, c):
    """A parked bike: two wheels, a frame, a seat and a basket."""
    k, s = math.cos(turn), math.sin(turn)
    at = lambda x, y=0: (a + x * k - y * s, out + x * s + y * k)
    def rod(p, q, r, material):  # p and q: (along, up)
        long = math.hypot(q[0] - p[0], q[1] - p[1])
        nx, nz = -(q[1] - p[1]) / long * r, (q[0] - p[0]) / long * r
        for side in (-1, 1):
            b.face([(*at(x, side * r), z) for x, z in ((p[0] + nx, p[1] + nz), (q[0] + nx, q[1] + nz), (q[0] - nx, q[1] - nz), (p[0] - nx, p[1] - nz))], (-s * side, k * side, 0), material)
        for way in (-1, 1):
            b.face([(*at(p[0] + nx * way, -r), p[1] + nz * way), (*at(q[0] + nx * way, -r), q[1] + nz * way), (*at(q[0] + nx * way, r), q[1] + nz * way), (*at(p[0] + nx * way, r), p[1] + nz * way)], (nx * way * k, nx * way * s, nz * way), material)
    for x in (-.52, .52):
        for i in range(12):
            p, q = math.tau * i / 12, math.tau * (i + 1) / 12
            rod((x + .32 * math.cos(p), .34 + .32 * math.sin(p)), (x + .32 * math.cos(q), .34 + .32 * math.sin(q)), .016, c["rubber"])
        for i in range(4):
            p = math.pi * i / 4 + .3
            rod((x - .31 * math.cos(p), .34 - .31 * math.sin(p)), (x + .31 * math.cos(p), .34 + .31 * math.sin(p)), .004, c["steel"])
    for p, q in (((-.52, .34), (-.02, .30)), ((-.02, .30), (.36, .82)), ((-.18, .80), (.36, .80)), ((-.20, .90), (-.02, .30)), ((-.52, .34), (-.18, .78)), ((.52, .34), (.34, .98))):
        rod(p, q, .016, paint)
    b.face([(*at(-.34, -.05), .93), (*at(-.08, -.03), .94), (*at(-.08, .03), .94), (*at(-.34, .05), .93)], (0, 0, 1), c["rubber"])
    b.face([(*at(.32, -.27), .99), (*at(.36, -.27), .99), (*at(.36, .27), .99), (*at(.32, .27), .99)], (0, 0, 1), c["rubber"])
    for side, way in (((.40, .62), (0, 1)), ((.40, .62), (0, -1))):
        b.face([(*at(side[0], way[1] * .14), .74), (*at(side[1], way[1] * .14), .74), (*at(side[1] + .03, way[1] * .16), .94), (*at(side[0] - .01, way[1] * .16), .94)], (-s * way[1], k * way[1], 0), c["wood"])
    b.face([(*at(.62, -.14), .74), (*at(.62, .14), .74), (*at(.65, .16), .94), (*at(.65, -.16), .94)], (k, s, 0), c["wood"])


def plant(b, a, out, z, size, c, pick, flowers=False):
    """A pot with a leafy ball: flat leaves that point everywhere."""
    drum(b, a, out, .11 * size, z, z + .22 * size, c["pot"], 8, .15 * size)
    for i in range(int(22 + 8 * size)):
        turn, up = pick.uniform(0, math.tau), pick.uniform(.1, 1.35)
        way = np.array((math.cos(turn) * math.cos(up), math.sin(turn) * math.cos(up), math.sin(up)))
        long, wide = pick.uniform(.22, .42) * size, pick.uniform(.035, .06) * size
        side = np.array((-math.sin(turn), math.cos(turn), 0)) * wide
        foot = np.array((a, out, z + .2 * size))
        middle, tip = foot + way * long * .6, foot + way * long + np.array((0, 0, -.08 * size))
        b.face([tuple(foot), tuple(middle + side), tuple(tip), tuple(middle - side)], (way[0] * -.3, way[1] * -.3, 1), c["flower"] if flowers and i % 4 == 0 else c["leaf2"] if i % 3 else c["leaf"])


def stall(at, turn, c, pick, name, words, awning):
    """A small shop: a counter with goods, a striped awning, stools, a menu, and crates next to it."""
    b = campus.Build("campus street", at, turn)
    b.box(-1.9, 1.9, -1.5, 0, 0, .12, c["slab"], "flrt")
    b.box(-1.8, 1.8, -1.45, -1.38, .12, 2.5, c["teal"], "fk")
    for side in (-1, 1):
        b.box(*sorted((side * 1.8, side * 1.73)), -1.45, -.35, .12, 2.5, c["teal"], "fklr")
        b.box(side * 1.75 - .05, side * 1.75 + .05, -.08, .02, .12, 2.45, c["white"])
    b.box(-1.8, 1.8, -.42, -.32, .12, .98, c["cream"], "fkt")
    b.box(-1.9, 1.9, -.62, -.18, .98, 1.04, c["wood"], "fklrtb")
    b.slope(-2.05, 2.05, ((-1.7, 2.82), (.25, 2.5)), .06, c["steel"])
    for i in range(10):  # the awning in two colours, with an edge that hangs down
        a0, a1 = -2.0 + i * .4, -2.0 + (i + 1) * .4
        b.slope(a0, a1, ((.2, 2.46), (1.25, 2.08)), .02, c[awning] if i % 2 else c["white"])
        b.face([(a0, 1.25, 2.08), (a1, 1.25, 2.08), (a1 - .05, 1.25, 1.88), (a0 + .05, 1.25, 1.88)], (0, 1, 0), c[awning] if i % 2 else c["white"])
        b.face([(a0, 1.24, 2.08), (a1, 1.24, 2.08), (a1 - .05, 1.24, 1.88), (a0 + .05, 1.24, 1.88)], (0, -1, 0), c[awning] if i % 2 else c["white"])
    for side in (-1, 1):
        b.bar((side * 1.95, 2.46), (side * 1.95, 1.7), .03, .0, .03, c["steel"])
    b.box(-1.5, 1.5, .22, .27, 2.62, 3.12, c[awning], "fklrtb")
    b.words(name, .30, 0, .285, 2.87, .01, c["white"])
    for shelf in (1.35, 1.75, 2.12):  # goods behind the counter, in a few colours
        b.box(-1.65, 1.65, -1.38, -1.12, shelf - .03, shelf, c["wood"], "ftb")
        a = -1.6
        while a < 1.5:
            w, h = pick.uniform(.07, .17), pick.uniform(.12, .27)
            b.box(a, a + w, -1.34, -1.17, shelf, shelf + h, c[pick.choice(("red", "yellow", "blue", "green", "white", "cream", "flower"))], "flrt")
            a += w + pick.uniform(.01, .05)
    for a in (-1.35, -1.0, -.62):  # jars, and fruit in a tray
        drum(b, a, -.40, .10, 1.04, 1.28, c["cream"], 8)
        drum(b, a, -.40, .105, 1.28, 1.33, c["red"], 8)
    b.box(.1, 1.0, -.58, -.24, 1.04, 1.10, c["wood"], "flrt")
    for i in range(9):
        drum(b, .2 + (i % 5) * .17, -.5 + (i // 5) * .16, .07, 1.10, 1.2, c["yellow" if i % 2 else "red"], 6, .045)
    for i in range(6):  # bags that hang from a string
        a = -1.5 + i * .3
        b.box(a - .07, a + .07, -.12, -.09, 2.02, 2.3, c[("red", "yellow", "blue", "green", "flower", "yellow")[i]], "fklr")
    for a, out in ((-1.1, .75), (0, .85), (1.1, .7)):  # stools
        b.box(a - .16, a + .16, out - .16, out + .16, .42, .46, c["red" if a else "blue"], "fklrtb")
        for x in (-.12, .12):
            for y in (-.12, .12):
                b.box(a + x - .018, a + x + .018, out + y - .018, out + y + .018, 0, .42, c["red" if a else "blue"], "fklr")
    for a in (2.25, 2.72):  # crates
        for k in range(2 if a < 2.5 else 1):
            b.box(a - .21, a + .21, -.95, -.6, k * .3, k * .3 + .27, c["yellow" if k else "red"], "fklrt")
    # The board with today's food
    b.slope(-2.75, -2.15, ((.55, 0), (.25, 1.0)), .03, c["dark"])
    for i in range(5):
        z, out = .82 - i * .13, .3 + i * .039
        b.face([(-2.66, out + .012, z), (-2.66 + (.42, .3, .46, .36, .28)[i], out + .012, z), (-2.66 + (.42, .3, .46, .36, .28)[i], out, z + .04), (-2.66, out, z + .04)], (0, 1, .3), c["paper"])
    b.finish()
    x, y, _ = b.spot(1.5, -1.0)
    drum(b2 := campus.Build("campus street", (x, y)), 0, 0, .08, 2.6, 3.4, c["rust"], 8)
    b2.box(-.13, .13, -.13, .13, 3.46, 3.5, c["rust"], "fklrtb")
    b2.finish()
    CHIMNEYS.append([x, y, LAWN + 3.55])


def bin_(at, turn, c):
    """Three bins, for paper, bottles and the rest."""
    b = campus.Build("campus street", at, turn)
    for i, name in enumerate(("green", "blue", "yellow")):
        a = (i - 1) * .52
        drum(b, a, 0, .17, .06, .72, c[name], 10, .21)
        drum(b, a, 0, .225, .72, .77, c["dark"], 10)
        drum(b, a, 0, .22, .77, .90, c[name], 10, .10)
    b.box(-.85, .85, -.03, .03, .03, .08, c["dark"], "fklrt")
    b.finish()


def board(at, turn, c, pick):
    """A notice board under a small roof, full of posters."""
    b = campus.Build("campus street", at, turn)
    for a in (-1.15, 1.15):
        b.box(a - .05, a + .05, -.05, .05, 0, 2.2, c["green"])
    b.box(-1.1, 1.1, -.03, .03, .85, 2.0, c["wood"], "fklrtb")
    b.slope(-1.35, 1.35, ((-.3, 2.12), (.3, 2.32)), .04, c["green"])
    for i in range(9):
        a, z, w, h = -.98 + (i % 5) * .42 + pick.uniform(-.02, .02), (1.45, .92)[i // 5], pick.uniform(.27, .36), pick.uniform(.36, .46)
        paint = c[("paper", "yellow", "flower", "paper", "blue", "teal", "paper", "red", "paper")[i]]
        b.box(a, a + w, .03, .034 + .002 * i, z, z + h, paint, "f")
        for k in range(3):
            b.box(a + .03, a + w - .03 - .05 * (k % 2), .036 + .002 * i, .037 + .002 * i, z + .06 + k * .06, z + .085 + k * .06, c["dark" if paint is c["paper"] or paint is c["yellow"] else "white"], "f")
        b.box(a + .04, a + w - .04, .036 + .002 * i, .037 + .002 * i, z + h - .15, z + h - .04, c["red" if paint is c["paper"] else "white"], "f")
    b.finish()


def cooler(b, a, out, z, c):
    """The outside part of an air conditioner, with its pipe."""
    b.box(a - .42, a + .42, out, out + .32, z, z + .58, c["white"], "fklrtb")
    b.face([(a - .10 + .22 * math.cos(math.tau * i / 12), out + .325, z + .29 + .22 * math.sin(math.tau * i / 12)) for i in range(12)], (0, 1, 0), c["dark"])
    for i in range(4):
        b.box(a - .32 + .001, a + .12, out + .326, out + .334, z + .13 + i * .1, z + .145 + i * .1, c["white"], "f")
    for side in (-.3, .3):
        b.box(a + side - .02, a + side + .02, out, out + .34, z - .06, z, c["rust"], "flrb")
    b.box(a + .34, a + .38, out, out + .04, z - .9, z, c["white"], "flr")


def pipe(b, a, out, top, c, foot=.1):
    """A rain pipe down a wall."""
    b.box(a - .05, a + .05, out, out + .1, foot, top, c["white"], "flr")
    for z in np.arange(foot + .8, top, 1.7):
        b.box(a - .075, a + .075, out, out + .12, z, z + .05, c["steel"], "flrtb")
    b.box(a - .05, a + .05, out, out + .24, foot - .06, foot + .04, c["white"], "flrtb")


def tank(b, a, out, z, c, blue=True):
    """A water tank on its stand."""
    for x in (-.5, .5):
        for y in (-.5, .5):
            b.box(a + x - .05, a + x + .05, out + y - .05, out + y + .05, z, z + .9, c["rust"], "fklr")
    b.box(a - .62, a + .62, out - .62, out + .62, z + .9, z + .98, c["rust"], "fklrtb")
    paint = c["tank" if blue else "tank2"]
    drum(b, a, out, .60, z + .98, z + 2.2, paint, 14, top=False)
    drum(b, a, out, .60, z + 2.2, z + 2.42, paint, 14, .22)
    drum(b, a, out, .2, z + 2.42, z + 2.5, c["dark"], 10)
    for k in range(3):
        drum(b, a, out, .615, z + 1.2 + k * .36, z + 1.26 + k * .36, paint, 14, top=False)
    b.box(a + .55, a + .61, out - .03, out + .03, z - .4, z + 1.1, c["white"], "fklr")


def dish(b, a, out, z, c):
    """A satellite dish."""
    drum(b, a, out, .03, z, z + .8, c["steel"], 6)
    ring, middle = [(a + .38 * math.cos(math.tau * i / 12), out + .16 - .10 * math.sin(math.tau * i / 12), z + .95 + .36 * math.sin(math.tau * i / 12)) for i in range(12)], (a, out + .02, z + .92)
    for i in range(12):
        b.face([ring[i], ring[(i + 1) % 12], middle], (0, 1, .3), c["white"])
        b.face([ring[i], ring[(i + 1) % 12], middle], (0, -1, -.3), c["steel"])
    b.bar((a, z + .92), (a, z + 1.0), .03, out + .02, out + .42, c["steel"])


def details(c, pick):
    """What people put on and around the buildings. Every building gets other things, and never at the same places."""
    floor = 3.4
    # EDUC: plants on the balconies, coolers between the rooms, tanks on the flat ends, and pipes
    b = campus.Build("campus educ", (-36, -60.0))
    for level in range(3):
        z = .45 + level * floor
        for a in ((-12.6, -9.4, 5.2, 12.9), (-14.3, -4.1, 1.4, 9.2), (-10.8, -2.2, 6.9, 14.1))[level]:
            plant(b, a, -.55, z, pick.uniform(.9, 1.4), c, pick, pick.random() < .5)
        for i in ((1, 5), (0, 3, 6), (2, 4, 7))[level]:
            cooler(b, -15.6 + i * 3.9 + 2.6, -2.4, z + 2.44, c)
        for a in ((-13.9,), (3.1, 10.8), (-6.2,))[level]:  # posters by the doors
            b.box(a - .22, a + .22, -2.4, -2.385, z + 1.2, z + 1.8, c[pick.choice(("yellow", "teal", "flower"))], "f")
            b.box(a - .16, a + .16, -2.384, -2.38, z + 1.55, z + 1.7, c["white"], "f")
    for a in (-19.2, 19.2):
        pipe(b, a, .0, 10.6, c, .5)
    for a, out in ((-17.8, -6.6), (17.2, -7.2)):
        tank(b, a, out, 10.65, c, a < 0)
    dish(b, 16.2, -3.0, 10.65, c)
    b.finish()

    # Admin: units behind the roofs, a flower bed in brick, and flags in front
    b = campus.Build("campus admin", (18.0, -36), 90)
    for a, out in ((-7.5, -8.5), (-5.6, -8.5), (6.4, -7.8), (8.3, -9.6)):
        b.box(a - .7, a + .7, out - .5, out + .5, 11.0, 11.95, c["tank2"], "fklrt")
        for k in range(2):
            drum(b, a - .35 + k * .7, out, .26, 11.95, 12.05, c["dark"], 10)
    tank(b, 0, -9.4, 10.7, c)
    for side in (-1, 1):
        a0, a1 = sorted((side * 5.0, side * 10.2))
        b.box(a0, a1, 2.2, 3.4, 0, .45, c["brick"], "fklr")
        b.box(a0 - .04, a1 + .04, 2.16, 3.44, .45, .52, c["kerb"], "fklrt")
        for i in range(9):
            plant(b, a0 + .35 + i * (a1 - a0 - .7) / 8, 2.8 + pick.uniform(-.2, .2), .38, pick.uniform(1.1, 1.7), c, pick, i % 2 == 0)
    for a in (-13.6, 13.6):
        pipe(b, a, .9, 10.5, c)
    poles = campus.Build("campus street", (12.9, -36), 90)
    for i, (a, high) in enumerate(((-5.6, 7.4), (-7.0, 8.0))):
        poles.box(a - .35, a + .35, -.35, .35, 0, .35, c["kerb"])
        drum(poles, a, 0, .045, .35, high, c["steel"], 8, .03)
        drum(poles, a, 0, .07, high, high + .1, c["yellow"], 8, .02)
        x, y, _ = poles.spot(a, 0)
        CLOTHS.append([x, y, LAWN + high - 1.25, 0, 1.9, 1.1, 1 - i, 0])
    poles.finish()
    b.finish()

    # Hospitality: plants on the ramps, coolers and tanks
    b = campus.Build("campus hospitality", (-88.2, -85.0), -85.85)
    for level in range(3):
        z = level * floor
        for i in ((2, 5, 8), (2, 8), (5, 8))[level]:
            cooler(b, 2.4 + i * 2.4 + 2.05, -2.3, z + 2.45, c)
        for a in ((4.9, 14.0, 22.0), (7.2, 19.1), (9.6, 16.4))[level]:
            plant(b, a, -.5, z, pick.uniform(.9, 1.4), c, pick, pick.random() < .4)
    for a in (-8.6, 1.9):
        pipe(b, a, -.1, 10.2, c)
    for i in range(5):
        plant(b, -7.6 + i * 2.05, 4.0, .16, pick.uniform(1.0, 1.5), c, pick, i % 2 == 1)
    b.finish()

    # The long house: coolers, pipes and a tank behind the roof
    b = campus.Build("campus long", (18.6, -98), 90)
    for i in (0, 2, 3, 6):
        cooler(b, -17 + i * 4.25 + 1.35, -1.9, 3.4 * (i % 2) + 2.4, c)
    for a in (-16.7, -4.25, 4.25, 16.7):
        pipe(b, a - .25 * np.sign(a), .1, 6.9, c)
    for a in (-12.0, -7.6, 2.2, 9.8, 13.9):
        plant(b, a, .55, 0, pick.uniform(1.1, 1.7), c, pick, pick.random() < .5)
    for a in (-10.9, 6.2):
        plant(b, a, -.5, 3.4, 1.1, c, pick)
    tank(b, 12.5, -10.6, 0, c, False)
    b.finish()

    # The school and the gym: tanks, a dish, and what stands behind the walls
    b = campus.Build("campus school", (0, campus.TOP - 4.5))
    for a, out, blue in ((8.5, 0, True), (10.6, .4, False), (-20.0, 1.0, True), (17.5, .2, False)):
        tank(b, a, out, 10.2, c, blue)
    dish(b, -9.5, 1.2, 10.1, c)
    b.finish()
    b = campus.Build("campus gym", (-46, campus.TOP + .5))
    for a in (-8.6, 8.6):
        pipe(b, a, 0, 4.9, c)
    b.finish()

    # The banner over the road, from pole to pole
    b = campus.Build("campus street", (-9.0, -46.6))
    for a in (-1.5, 1.5):
        drum(b, a, 0, .05, 0, 3.4, c["steel"], 8)
    b.finish()
    CLOTHS.append([-10.4, -46.6, LAWN + 1.5, 0, 2.8, 1.7, 2, 1])


def things(c, pick):
    """Along the streets."""
    for at, turn in (((11.7, -68.5), 90), ((-1.0, -78.6), -90), ((11.7, -118.5), 90), ((-9.0, -56.6), 180), ((-52.0, -56.8), 180), ((11.6, -21.5), 90), ((-66.0, -156.9), 0)):
        bin_(at, turn, c)
    for at, turn in (((11.75, -64.6), 90), ((-24.4, -57.0), 0), ((-.75, -69.6), -90)):
        board(at, turn, c, pick)
    for x, y, turn in ((11.55, -71.6, 90), (11.55, -106.5, 90), (-.55, -66.4, -90), (-.55, -96.5, -90), (-.55, -118.0, -90), (-46.4, -56.4, 180), (-6.6, -56.4, 180), (11.55, -86.0, 90), (-30.5, -150.0 + .6, 180)):
        inside.bench((x, y, LAWN), turn)
    # Bikes at a rack next to EDUC
    b = campus.Build("campus street", (-47.6, -57.9))
    for i in range(6):
        a = -2.0 + i * .75
        b.bar((a - .02, 0), (a - .02, .75), .04, -.35, -.31, c["steel"])
        b.bar((a - .02, 0), (a - .02, .75), .04, .31, .35, c["steel"])
        b.box(a - .04, a, -.35, .35, .72, .76, c["steel"], "fklrtb")
    for i, paint in ((0, "red"), (1, "teal"), (3, "blue"), (4, "yellow")):
        bike(b, -1.68 + i * .75, pick.uniform(-.06, .06), math.pi / 2 + pick.uniform(-.05, .05), c[paint], c)
    b.finish()
    lone = campus.Build("campus street", (11.45, -80.5), 90)
    bike(lone, 0, 0, .12, c["green"], c)
    lone.finish()
    stall(STALL, 90, c, pick, "SARI-SARI STORE", "", "red")
    stall(STALL2, -90, c, pick, "KUYA'S SNACKS", "", "teal")
    # Traffic cones and a hole that somebody repairs
    b = campus.Build("campus street", (-60.5, -52.4))
    for a, out in ((-.9, -.5), (.9, -.4), (0, .7), (-1.0, .5)):
        b.box(a - .17, a + .17, out - .17, out + .17, 0, .035, c["dark"], "fklrt")
        drum(b, a, out, .125, .035, .26, c["red"], 8, .085)
        drum(b, a, out, .085, .26, .40, c["white"], 8, .062)
        drum(b, a, out, .062, .40, .66, c["red"], 8, .02)
    b.finish()
    # Brick beds with the trees of the main road
    for x, y in BEDS:
        b = campus.Build("campus street", (x, y))
        for k0, k1, o0, o1 in ((-.95, .95, .75, .95), (-.95, .95, -.95, -.75), (-.95, -.75, -.75, .75), (.75, .95, -.75, .75)):
            b.box(k0, k1, o0, o1, 0, .38, c["brick"], "fklr")
            b.box(k0 - .02, k1 + .02, o0 - .02, o1 + .02, .38, .43, c["kerb"], "fklrtb")
        b.box(-.75, .75, -.75, .75, 0, .30, c["rust"], "t")
        b.finish()
    # Papers, cups and leaves that nobody has picked up yet
    b = campus.Plan("campus street")
    for _ in range(46):
        x0, y0, x1, y1 = pick.choice(WALKS)
        x, y, turn, s = pick.uniform(x0 + .1, x1 - .1), pick.uniform(y0, y1), pick.uniform(0, 6), pick.uniform(.04, .11)
        k, m = math.cos(turn) * s, math.sin(turn) * s
        b.face([(x + k, y + m, KERB + .004), (x - m * .7, y + k * .7, KERB + .012), (x - k, y - m, KERB + .004), (x + m * .7, y - k * .7, KERB + .006)], (0, 0, 1), c[pick.choice(("paper", "paper", "cream", "red", "leaf2", "rust"))])
    b.finish()


# Trees ------------------------------------------------------------------------------------------------------------

BEDS = [(-1.6, -86.0), (-1.6, -104.5), (-1.6, -126.0), (-1.6, -139.5), (13.9, -66.5), (13.9, -121.5)]


def branching(seed, high, wide, deep, spread, lift, light, dark, size, count, flowers=None, bark="#6b5140"):
    """A tree that grows like a real one: every branch parts into two or three thinner ones, which lean away from each other and up to the
    light, until the last ones carry the leaves. high: of the trunk. wide: its radius. deep: how often it parts."""
    pick, tips, segments = np.random.default_rng(seed), [], []

    def grow(at, way, long, r, level):
        points, here, turn = [at], at.copy(), way.copy()
        for _ in range(3):
            turn = turn + pick.normal(0, .10 + .03 * level, 3) + np.array((0, 0, lift * .10))
            turn /= np.linalg.norm(turn)
            here = here + turn * long / 3
            points.append(here.copy())
        end = r * (.74 if level else .80)
        segments.append((points, r, end, level))
        if level >= deep:
            tips.extend([points[2], points[3]])
            return
        if level >= deep - 1:
            tips.append(points[3])
        side = np.cross(turn, (0, 0, 1) if abs(turn[2]) < .9 else (1, 0, 0))
        side /= np.linalg.norm(side)
        up, start = np.cross(side, turn), pick.uniform(0, math.tau)
        many = 3 if level == 0 or pick.random() < .35 else 2
        for i in range(many):
            angle, lean = start + math.tau * i / many + pick.uniform(-.35, .35), spread * pick.uniform(.75, 1.2)
            new = turn * math.cos(lean) + (side * math.cos(angle) + up * math.sin(angle)) * math.sin(lean) + np.array((0, 0, lift * .22))
            grow(here, new / np.linalg.norm(new), long * pick.uniform(.66, .84), end * (many ** -.42), level + 1)

    grow(np.array((0., 0, -.12)), np.array((pick.normal(0, .05), pick.normal(0, .05), 1.)), high, wide, 0)
    wood = mat("Bark " + bark, bark, .9, vary=.3)
    for points, r0, r1, level in segments:
        if r1 > .012:
            tube("Tree trunk" if level == 0 else "Branch", [tuple(p) for p in points], 1.0, wood, radii=[r0 * (1.35 if level == 0 else 1), r0 + (r1 - r0) * .33, r0 + (r1 - r0) * .66, r1], sides=5 if level < 2 else 3)
    tips = np.array(tips)
    each = max(1, round(count / len(tips)))
    middle = tips.mean(0)
    spots = np.repeat(tips, each, 0) + pick.normal(0, 1, (len(tips) * each, 3)) * np.array((.36, .36, .24)) * (high / 2.4)
    ways = spots - middle * (1, 1, .8)
    ways = ways / np.maximum(np.linalg.norm(ways, axis=1, keepdims=True), .1) + pick.normal(0, .45, ways.shape) + (0, 0, .1)
    inside.leaves("Crown", spots, ways, size, inside.leaf_material("Leaves " + light, light, dark, .45), pick)


def poisson(area, gap, free, pick, most):
    """Places that are never closer than gap: every new one is thrown near an old one (Bridson)."""
    x0, y0, x1, y1 = area
    found, active = [], []
    for _ in range(400):
        p = (pick.uniform(x0, x1), pick.uniform(y0, y1))
        if free(*p):
            found.append(p)
            active.append(p)
            break
    while active and len(found) < most:
        p = pick.choice(active)
        for _ in range(24):
            a, r = pick.uniform(0, math.tau), gap * pick.uniform(1, 2)
            q = (p[0] + r * math.cos(a), p[1] + r * math.sin(a))
            if x0 < q[0] < x1 and y0 < q[1] < y1 and free(*q) and all(math.dist(q, o) >= gap for o in found):
                found.append(q)
                active.append(q)
                break
        else:
            active.remove(p)
    return found


BUILDINGS = [(12.6, -53, 31, -20), (-58, -70, -14, -54), (-101, -111, -81, -59), (17.0, -117, 30, -79), (-70, -150, -5, -76.5), (-57, -164, -35, -160), (-28, -164, 27, -160), (12.6, -57.4, 17.4, -51.5), (-8.0, -62, -3.0, -55.5)]


def free_ground(margin):
    """Whether something with this much room around it can stand on the lawn there."""
    def free(x, y):
        for ax, ay, bx, by, half in campus.ROADS:
            t = min(max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0), 1)
            if math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < half + margin:
                return False
        for x0, y0, x1, y1 in (*WALKS, *BUILDINGS):
            if x0 - margin < x < x1 + margin and y0 - margin < y < y1 + margin:
                return False
        if abs(x - 12.1) < .8 + margin * .4 and y > -150:  # the power lines
            return False
        x0, y0, x1, y1 = campus.FIELD
        return -104 < x < 40.5 and not (x0 + 2 < x < x1 - 2 and y0 + 2 < y < y1 - 2) and not (-16.6 - margin < y < -13.2)
    return free


def trees():
    """Four kinds, each made once. The first six stand in the brick beds, and the others where there is room."""
    kinds = [
        inside.made(branching, 3, 2.2, .20, 4, .58, .9, "#5aa84f", "#1f6a36", .40, 2500),  # a mango: round and dense
        inside.made(branching, 8, 2.5, .22, 4, .78, .25, "#86b84f", "#3a7a34", .36, 2300),  # an acacia: wide and flat
        inside.made(branching, 14, 2.9, .17, 4, .42, 1.3, "#6fb45c", "#2a7440", .38, 2100),  # a slim one that goes up
        inside.made(branching, 21, 2.0, .18, 4, .74, .35, "#e2553a", "#a02a20", .34, 2000),  # a fire tree in bloom
    ]
    pick = random.Random(17)
    spots = [(x, y, 2 if i % 2 else 0, .78, .30) for i, (x, y) in enumerate(BEDS)]
    for area, gap, margin, most in (((-104, -13, 40, -8.2), 8.5, 2.0, 11), ((-104, -76, -2.5, -17.5), 9.5, 2.4, 13), ((12.5, -159, 40, -56), 8.0, 1.9, 9), ((-104, -162, -70, -90), 9.0, 2.4, 6), ((-34, -160.5, 24, -157), 9.0, 1.6, 4)):
        for x, y in poisson(area, gap, free_ground(margin), pick, most):
            spots.append((x, y, pick.choice((0, 0, 1, 1, 2, 3)), pick.uniform(.95, 1.35), 0))
    for i, (x, y, kind, size, up) in enumerate(spots):
        inside.again(kinds[kind], (x, y, LAWN + up), i * 77, size)
    for obj in sum(kinds, []):
        obj.location.x += 400


def build():
    for made in (SIGNALS, CLOTHS, CHIMNEYS):
        made.clear()
    c, pick = colours(), random.Random(5)
    sidewalks(c)
    signals(c)
    wires(c)
    details(c, pick)
    things(c, pick)


def layout():
    """What the page needs to know about it."""
    return dict(walks=WALKS, kerb=KERB, crossing=CROSSING, manholes=MANHOLES, puddles=PUDDLES, signals=SIGNALS, cloths=CLOTHS, chimneys=CHIMNEYS, parked=PARKED, buildings=BUILDINGS,
                streetlights=[[x, y, 3.05, 2.3] for x, y in campus.LAMPS])
