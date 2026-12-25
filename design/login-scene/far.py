"""What you see behind the clinic: the sea, the Mactan bridge, the city and the hills. Also the boat, the plane, the clouds and the moon."""
import math
import random

import bpy
import numpy as np
from mathutils import Vector

from lib import Clay, box, emission, group, lamp, lathe, link, mat, mesh, new_material, rgb, rod, smax, smin, tube
from stage import EYE, FOCUS, HORIZON, SCALE

SEA = -.85
LOOKS = {
    "day": dict(haze="#8cc4f5", mist=.55, shine=.25, hill="#4c9a72", hill2="#2f7d55", water="#0fb6cf", deep="#0868b4", city="#c3d2e6", windows=0, bridge="#f6f8fc", glow=0, lamps=0),
    "dusk": dict(haze="#ff8d74", mist=.8, shine=.75, hill="#7a4285", hill2="#4a2f70", water="#a04a86", deep="#4a2c78", city="#4b3670", windows=1.5, bridge="#33296e", glow=.10, lamps=7),
    "night": dict(haze="#2f55ac", mist=1, shine=.6, hill="#122456", hill2="#0c1a42", water="#0f2f72", deep="#071a48", city="#13224f", windows=1.9, bridge="#8fa9e6", glow=.9, lamps=14),
}


def at(u, v, depth):
    """The point that is seen at u, v on the stage, at a depth of y = depth."""
    away = depth - EYE.y
    return Vector((EYE.x + (u - FOCUS) * away / SCALE, depth, EYE.z + (HORIZON - v) * away / SCALE))


def hazy(name, colour, haze, amount, rough=.8, glow=0, woods=False):
    """A material that is partly lost in the haze of the distance. woods: with patches of trees."""
    material, n = new_material(name)
    colour, relief = rgb(colour), {}
    if woods:
        where = n("Mapping", {"Vector": n("TexCoord").outputs["Object"], "Scale": (.05, .02, .09)})
        trees = n("TexNoise", {"Vector": where, "Scale": 1.0, "Detail": 9.0, "Roughness": .68})
        colour = n.mix(n("MapRange", {"Value": trees.outputs[0], 1: .40, 2: .62, 3: 0.0, 4: .75}).outputs[0], colour, rgb("#1d5b3a"))
        relief = {"Normal": n("Bump", {"Height": trees.outputs[0], "Strength": .8, "Distance": 14.0})}
    solid = n("BsdfPrincipled", {"Base Color": colour, "Roughness": rough, "Emission Color": colour, "Emission Strength": glow, **relief})
    n("OutputMaterial", {"Surface": n("MixShader", {0: amount, 1: solid, 2: n("Emission", {"Color": rgb(haze), "Strength": 1.0})})})
    return material


def water(look):
    material, n = new_material("Water")
    where = n("TexCoord").outputs["Object"]
    away = n("SeparateXYZ", {0: where}).outputs[1]
    long = n("Mapping", {"Vector": where, "Scale": (.55, 1.5, 1)})
    swell = n("TexNoise", {"Vector": long, "Scale": .55, "Detail": 3.0, "Distortion": .4})
    ripple = n("TexNoise", {"Vector": long, "Scale": 2.6, "Detail": 5.0, "Roughness": .6})
    height = n.math("ADD", n.math("MULTIPLY", swell.outputs[0], .6), n.math("MULTIPLY", ripple.outputs[0], .22))
    calm = n("MapRange", {"Value": away, 1: 8.0, 2: 260.0, 3: .55, 4: .12})
    normal = n("Bump", {"Height": height, "Strength": calm.outputs[0], "Distance": .5})
    colour = n.mix(n("MapRange", {"Value": away, 1: 10.0, 2: 90.0}).outputs[0], rgb(look["water"]), rgb(look["deep"]))
    if look["windows"] == 0:  # by day the sea has its own colour: turquoise near the beach, and blue further out
        colour = n.ramp(n("MapRange", {"Value": away, 1: 14.0, 2: 420.0}), [(0, "#39d3d6"), (.07, "#18b4d2"), (.22, "#0d8fcb"), (.6, "#1478c4"), (1, "#2f8fd8")])
        patches = n("TexNoise", {"Vector": n("Mapping", {"Vector": where, "Scale": (.02, .05, 1)}), "Scale": 1.0, "Detail": 3.0})
        colour = n.mix(n.math("MULTIPLY", n("MapRange", {"Value": patches.outputs[0], 1: .5, 2: .66}).outputs[0], .35), colour, rgb("#0a6fae"))
    shader = n("BsdfPrincipled", {"Base Color": colour, "Roughness": .07, "IOR": 1.33, "Specular IOR Level": look["shine"], "Normal": normal})
    haze = n("MapRange", {"Value": away, 1: 150.0, 2: 1500.0, 3: 0.0, 4: .75 * look["mist"]})
    n("OutputMaterial", {"Surface": n("MixShader", {0: haze.outputs[0], 1: shader, 2: n("Emission", {"Color": rgb(look["haze"]), "Strength": 1.0})})})
    mesh("Sea", [(-2500, 4, SEA), (2500, 4, SEA), (2500, 3000, SEA), (-2500, 3000, SEA)], [(0, 1, 2, 3)], material, smooth=False)


def hills(look):
    pick = np.random.default_rng(4)
    for depth, colour, amount, tops in (
            (1500, look["hill"], .55, [(-700, 214), (-480, 206), (-400, 193), (-290, 208), (-170, 188), (-60, 206), (60, 208), (140, 230), (250, 240), (330, 232), (470, 200)]),
            (900, look["hill2"], .30, [(-700, 236), (-540, 220), (-430, 230), (-310, 219), (-220, 231), (-110, 222), (-10, 232), (90, 228), (160, 241), (250, 246), (340, 241), (470, 226)])):
        us = np.linspace(-700, 470, 420)
        line = np.interp(us, [p[0] for p in tops], [p[1] for p in tops])
        line = np.convolve(np.pad(line, 30, "edge"), np.hanning(61) / np.hanning(61).sum(), "valid")
        for wave in (18, 40, 90):
            line += np.convolve(pick.normal(0, 1, 420), np.hanning(420 // wave * 2 + 3), "same") * 5.5 / wave ** .55 * .35
        rows, vertices = 14, []
        for row in range(rows + 1):
            t = row / rows
            for u, v in zip(us, line):
                bottom = HORIZON + 3
                point = at(u, bottom + (v - bottom) * math.sin(t * math.pi / 2), depth + 240 * t)
                vertices.append(point + Vector((0, 0, pick.normal(0, .5) * (1 - t))))
        wide = len(us)
        faces = [(r * wide + i, r * wide + i + 1, (r + 1) * wide + i + 1, (r + 1) * wide + i) for r in range(rows) for i in range(wide - 1)]
        mesh("Hill", vertices, faces, hazy(f"Hill {depth}", colour, look["haze"], amount * look["mist"], woods=look["windows"] == 0))
        if look["windows"]:
            house = emission("House light", "#ffd58a", 3.0 * look["windows"])
            for _ in range(70 if depth < 1000 else 90):
                i = pick.integers(5, wide - 5)
                v = HORIZON - (HORIZON - line[i]) * pick.uniform(.04, .55)
                box("House", at(us[i], v, depth - 8), at(us[i] + pick.uniform(.5, 1.0), v - pick.uniform(.4, .8), depth - 6), house, 0)


def city(look):
    material, n = new_material("City")
    where = n("TexCoord").outputs["Object"]
    cell = n("VectorMath", {0: n("VectorMath", {0: where, 1: (1 / .62, 1 / 9, 1 / .74)}, operation="MULTIPLY").outputs[0]}, operation="FLOOR").outputs[0]
    inside = n("VectorMath", {0: n("VectorMath", {0: where, 1: (1 / .62, 1 / 9, 1 / .74)}, operation="MULTIPLY").outputs[0]}, operation="FRACTION").outputs[0]
    parts = n("SeparateXYZ", {0: inside})
    window = n.math("MULTIPLY", n.math("GREATER_THAN", parts.outputs[0], .38), n.math("GREATER_THAN", parts.outputs[2], .42))
    chance = n("TexWhiteNoise", {"Vector": cell}, noise_dimensions="3D")
    lit = n.math("MULTIPLY", window, n.math("GREATER_THAN", chance.outputs["Value"], .70))
    tone = n.ramp(chance.outputs["Value"], [(.70, "#ffbf62"), (.90, "#ffe2a6"), (1, "#bfe0ff")])
    wall, glass = rgb(look["city"]), .35
    if look["windows"] == 0:  # by day every building has its own colour, and one side of it is in the shade
        own = n("ObjectInfo").outputs["Random"]
        wall = n.ramp(own, [(0, "#f7f4ee"), (.22, "#d6e1f0"), (.42, "#f1dcc0"), (.60, "#b9cbe3"), (.80, "#edc8b3")], "CONSTANT")
        across = n("SeparateXYZ", {0: n("TexCoord").outputs["Generated"]}).outputs[0]
        shade = n.math("GREATER_THAN", across, n.math("ADD", .56, n.math("MULTIPLY", own, .3)))
        wall, glass = n.mix(n.math("MULTIPLY", shade, .5), wall, rgb("#6580ad")), .65
    wall = n.mix(n.math("MULTIPLY", window, glass), wall, rgb("#5f7fa8"))
    solid = n("BsdfPrincipled", {"Base Color": wall, "Roughness": .5, "Emission Color": tone, "Emission Strength": n.math("MULTIPLY", lit, look["windows"])})
    n("OutputMaterial", {"Surface": n("MixShader", {0: .28 * look["mist"], 1: solid, 2: n("Emission", {"Color": rgb(look["haze"]), "Strength": .9})})})
    pick = random.Random(12)
    u = -330
    while u < 300:
        middle = 1 if -60 < u < 60 or 120 < u < 280 else .45
        wide, tall = pick.uniform(5, 13), pick.uniform(7, 27) * middle
        depth = pick.uniform(330, 400)
        a, b = at(u, HORIZON + 4, depth), at(u + wide, HORIZON - tall, depth)
        parts = [box("Building", (a.x, depth, SEA), (b.x, depth + 14, b.z), material, 0)]
        if pick.random() > .6:
            parts.append(box("Building top", (a.x + (b.x - a.x) * .3, depth + 2, b.z), (a.x + (b.x - a.x) * .7, depth + 8, b.z + pick.uniform(.5, 1.6)), material, 0))
        for part in parts:
            part.data.shade_flat()
        u += wide * pick.uniform(.55, 1.6)
    box("Shore", (at(-900, 0, 420).x, 325, SEA - .2), (at(700, 0, 420).x, 420, SEA + .9), hazy("Shore", look["hill2"], look["haze"], .3), .1)


def bridge(look, depth=172):
    paint = hazy("Bridge", look["bridge"], look["haze"], .12, .5, look["glow"] * .45)
    cable = hazy("Cable", look["bridge"], look["haze"], .15, .5, look["glow"] * .8 + .05)
    road = hazy("Road", "#7c8bb0", look["haze"], .2)
    deck, near, wide = at(0, 226, depth).z, depth - 2.2, 4.4
    ends = at(-1000, 0, depth).x, at(1000, 0, depth).x
    box("Deck", (ends[0], near, deck - .45), (ends[1], near + wide, deck + .12), paint, .05)
    box("Road", (ends[0], near + .1, deck + .10), (ends[1], near + wide - .1, deck + .16), road, 0)
    for y in (near, near + wide):
        box("Rail", (ends[0], y - .04, deck + .50), (ends[1], y + .04, deck + .58), paint, 0)
    low = SEA - .5
    towers = [at(-118, 0, depth).x, at(214, 0, depth).x]
    for x in towers:
        peak = at(0, 132, depth).z
        for y0, y1 in ((near - .5, near + .7), (near + wide + .5, near + wide - .7)):
            for side in (-1, 1):
                rod("Tower", (x + side * 1.05, y0, low), (x + side * .62, y1, peak), .34, paint, .24, sides=8)
        for v in (178, 141):
            z = at(0, v, depth).z
            box("Tower beam", (x - .95, near - .2, z - .20), (x + .95, near + wide + .2, z + .20), paint, .04)
        box("Tower beam", (x - 1.25, near - .7, deck - .9), (x + 1.25, near + wide + .7, deck - .42), paint, .06)
        box("Tower foot", (x - 2.2, near - 1.4, low), (x + 2.2, near + wide + 1.4, SEA + .5), paint, .2)
        for side in (-1, 1):
            for y0, y1 in ((near + .1, near + .5), (near + wide - .1, near + wide - .5)):
                for i in range(9):
                    start = (x + side * .3, y1, at(0, 137 + i * 5.0, depth).z)
                    end = (x + side * (160 - i * 16.5) * (depth + 10) / SCALE, y0, deck + .5)
                    rod("Cable", start, end, .034, cable, sides=5)
    gap = 70 * (depth + 10) / SCALE
    for side in (-1, 1):
        x = (towers[0] if side < 0 else towers[1]) + side * 172 * (depth + 10) / SCALE
        for _ in range(9):
            for y in (near + .6, near + wide - .6):
                rod("Pier", (x, y, low), (x, y, deck - .4), .30, paint, sides=10)
            box("Pier top", (x - .5, near + .1, deck - .85), (x + .5, near + wide - .1, deck - .42), paint, .05)
            x += side * gap
    if look["lamps"]:
        bulb = emission("Road lamp", "#ffd894", look["lamps"] * 2.2)
        for u in range(-480, 460, 27):
            x = at(u, 0, depth).x
            rod("Lamp post", (x, near + .1, deck), (x, near + .1, deck + 1.35), .035, paint, sides=5)
            ball = lathe("Road lamp", [(.02, -.12), (.12, -.05), (.12, .05), (.02, .12)], bulb, (x, near + .1, deck + 1.42), 8)
            ball.data.shade_smooth()
        beacon = emission("Beacon", "#ff5a4a", look["lamps"] * 3)
        for x in towers:
            lathe("Beacon", [(.02, -.14), (.15, 0), (.02, .14)], beacon, (x, near + wide / 2, at(0, 129, depth).z), 8)


def low_sun(u=251, v=199, depth=1700):
    """The setting sun, right over the water. Its light on the sea comes from this disc."""
    size = 25 * (depth + 10) / SCALE
    disc = lathe("Low sun", [(size, 0), (size, .1)], emission("Low sun", "#ffcf7d", 9), at(u, v, depth), 64, rotation=(math.pi / 2, 0, 0))
    glow = lathe("Sun glow", [(size * 3.2, 0), (size * 3.2, .1)], emission("Sun glow", "#ff8a4a", 1.1), at(u, v, depth + 40), 64, rotation=(math.pi / 2, 0, 0))
    glow.visible_camera = False
    return disc


def build(sky):
    look = LOOKS[sky]
    water(look)
    hills(look)
    city(look)
    bridge(look)
    if sky == "dusk":
        low_sun()
    return look


# Things that move over the page on their own -----------------------------------

def boat(sky):
    """A small boat with outriggers, like the ones around Mactan. Around (0, 0, 0), 2.6 m long."""
    root = group("Boat")
    lit = sky != "day"
    hull, wood = mat("Hull", "#f5f7fc", .3, coat=.6), mat("Wood", "#a8703f", .6)
    c = Clay((-1.5, -.32, -.30), (1.5, .32, .42), .018)
    curve = .16 * np.abs(c.x / 1.3) ** 2.6
    half = .22 * np.clip(1 - np.abs(c.x / 1.36) ** 2.4, 0, 1) ** .7
    side = np.abs(c.y) - half * np.clip((c.z - curve + .30) / .34, 0, 1) ** .55
    shape = smax(side, c.z - .10 - curve, .01)
    shape = smax(shape, -smax(side + .035, -(c.z - .03 - curve), .01), .008)
    shape = np.where(np.abs(c.x) < 1.35, shape, .1)
    c.skin("Hull", shape, hull, 3, root)
    stripe = mat("Stripe", "#e5484d", .4, coat=.4)
    for sign in (-1, 1):
        points = [(x, sign * (.22 * max(0, 1 - abs(x / 1.36) ** 2.4) ** .7 + .012), .055 + .16 * abs(x / 1.3) ** 2.6) for x in np.linspace(-1.28, 1.28, 15)]
        tube("Stripe", points, .022, stripe, parent=root)
        tube("Outrigger", [(-.85, sign * .62, -.02), (-.4, sign * .64, -.06), (.4, sign * .64, -.06), (.85, sign * .62, -.02)], .026, wood, parent=root)
        for x in (-.45, .45):
            tube("Arm", [(x, 0, .16), (x, sign * .4, .14), (x, sign * .64, -.03)], .018, wood, parent=root)
    rod("Mast", (.10, 0, .05), (.10, 0, 1.92), .020, wood, .013, parent=root)

    def sail(name, a, b, d, colour):
        a, b, d, rows, vertices = Vector(a), Vector(b), Vector(d), 12, []
        for i in range(rows + 1):
            for j in range(rows + 1):
                s, t = i / rows, j / rows
                p = a.lerp(b, s).lerp(d, t)
                vertices.append(p + Vector((0, -.16 * math.sin(math.pi * s) * math.sin(math.pi * min(1, t * .9 + .08)), 0)))
        wide = rows + 1
        faces = [(i * wide + j, (i + 1) * wide + j, (i + 1) * wide + j + 1, i * wide + j + 1) for i in range(rows) for j in range(rows)]
        material, n = new_material(name)
        front, back = n("BsdfDiffuse", {"Color": rgb(colour)}), n("BsdfTranslucent", {"Color": rgb(colour)})
        cloth = n("MixShader", {0: .45, 1: front, 2: back})
        n("OutputMaterial", {"Surface": n("AddShader", {0: cloth, 1: n("Emission", {"Color": rgb(colour), "Strength": .30 if lit else 0})})})
        mesh(name, vertices, faces, material, parent=root)

    sail("Main sail", (.15, 0, .26), (1.18, 0, .36), (.13, 0, 1.86), "#ff7f45")
    sail("Jib", (.05, 0, .30), (-1.05, 0, .30), (.08, 0, 1.66), "#fdfbf5")
    if lit:
        ball = lathe("Lantern", [(.004, -.04), (.035, 0), (.004, .04)], emission("Lantern", "#ffd58a", 30), (-.55, 0, .34), 12, parent=root)
        ball.data.shade_smooth()
        lamp("Lantern light", "POINT", (-.5, -.35, .5), "#ffcf87", 7, size=.05, parent=root)
    return root


def plane(sky):
    """A passenger plane that has just left Mactan airport. It flies to +x and is 3 m long."""
    root = group("Plane")
    paint = mat("Plane", "#f6f8fd", .22, coat=.6)
    body = lathe("Body", [(.004, -1.50), (.040, -1.47), (.085, -1.38), (.125, -1.24), (.150, -1.05), (.158, -.80), (.158, .55), (.140, .85), (.100, 1.18), (.050, 1.42), (.012, 1.52)], paint, sides=40, parent=root, rotation=(0, math.radians(-90), 0))
    body.data.shade_smooth()

    def wing(points, thick, material, name):
        obj = mesh(name, points, [(0, 1, 2, 3)], material, parent=root)
        solid = obj.modifiers.new("Solid", "SOLIDIFY")
        solid.thickness, solid.offset = thick, 0
        soft = obj.modifiers.new("Bevel", "BEVEL")
        soft.width, soft.segments = thick * .4, 2
        return obj

    red, blue = mat("Tail red", "#e5384a", .3, coat=.6), mat("Plane blue", "#2f63e0", .3, coat=.6)
    for sign in (-1, 1):
        wing([(.42, sign * .10, -.06), (-.22, sign * .10, -.06), (-.72, sign * 1.42, .07), (-.50, sign * 1.42, .07)], .035, paint, "Wing")
        wing([(-.50, sign * 1.42, .07), (-.72, sign * 1.42, .07), (-.80, sign * 1.47, .20), (-.70, sign * 1.47, .20)], .022, blue, "Wing tip")
        wing([(-1.08, sign * .05, .05), (-1.34, sign * .05, .05), (-1.52, sign * .52, .10), (-1.40, sign * .52, .10)], .025, paint, "Tail wing")
        engine = lathe("Engine", [(.050, -.17), (.074, -.12), (.082, .02), (.078, .14), (.064, .17), (.058, .10)], blue, (.10, sign * .46, -.15), 28, parent=root, rotation=(0, math.radians(90), 0))
        engine.data.shade_smooth()
    wing([(-.98, 0, .12), (-1.36, 0, .10), (-1.58, 0, .62), (-1.38, 0, .62)], .030, red, "Tail")
    glow = emission("Cabin", "#ffe9b8", 7) if sky != "day" else mat("Cabin", "#27355f", .1, coat=1)
    for i in range(22):
        x = .95 - i * .082
        for sign in (-1, 1):
            window = box("Window", (x - .016, -.004, -.022), (x + .016, .004, .022), glow, .003, 2, root)
            window.location, window.rotation_euler = (0, sign * .1575, .045), (math.radians(-sign * 14), 0, 0)
    if sky != "day":
        for name, place, colour, power in (("Red light", (-.62, -1.48, .10), "#ff3b30", 90), ("Front light", (.46, -.12, -.10), "#ffffff", 120), ("Top light", (-.1, 0, .175), "#ff4a3a", 60)):
            lathe(name, [(.002, -.022), (.022, 0), (.002, .022)], emission(name, colour, power), place, 10, parent=root)
    return root


def moon():
    """The full moon, 2 m wide, with its dark plains and craters."""
    material, n = new_material("Moon")
    where = n("TexCoord").outputs["Object"]
    plains = n("TexNoise", {"Vector": where, "Scale": 1.35, "Detail": 7.0, "Roughness": .58, "Distortion": .35})
    grain = n("TexNoise", {"Vector": where, "Scale": 9.0, "Detail": 8.0, "Roughness": .65})
    colour = n.ramp(plains.outputs[0], [(.38, "#7a829c"), (.49, "#b9c0d4"), (.60, "#f6f7fc")])
    colour = n.mix(.35, colour, n.ramp(grain.outputs[0], [(.3, "#a7adc0"), (.7, "#ffffff")]), "MULTIPLY")
    height = None
    for scale, weight in ((2.1, 1.0), (4.6, .55), (9.5, .28)):
        cell = n("TexVoronoi", {"Vector": where, "Scale": scale, "Randomness": 1.0})
        bowl = n.ramp(cell.outputs["Distance"], [(0, "#404040"), (.16, "#4a4a4a"), (.25, "#ffffff"), (.36, "#808080"), (1, "#808080")])
        part = n.math("MULTIPLY", bowl, weight)
        height = part if height is None else n.math("ADD", height, part)
    normal = n("Bump", {"Height": n.math("ADD", height, n.math("MULTIPLY", grain.outputs[0], .5)), "Strength": .5, "Distance": .055})
    n("OutputMaterial", {"Surface": n("BsdfDiffuse", {"Color": colour, "Roughness": 1.0, "Normal": normal})})
    ball = lathe("Moon", [(math.sin(a), -math.cos(a)) for a in np.linspace(.004, math.pi - .004, 160)], material, sides=320)
    ball.data.shade_smooth()
    ball.rotation_euler = (math.radians(20), math.radians(-25), math.radians(40))
    return ball


def cloud(shape, file):
    """A real cloud: a volume of fine drops. shape is a list of (x, z, radius); it is about 2.4 m wide."""
    import openvdb
    clay = Clay((-1.75, -.85, -.62), (1.75, .85, 1.15), .017)
    pick = np.random.default_rng(len(shape))
    body = None
    for x, z, r in shape:
        for _ in range(3):
            spot = (x + pick.uniform(-.25, .25) * r, pick.uniform(-.45, .45) * r, z + pick.uniform(-.12, .12) * r)
            part = clay.ball(spot, r * pick.uniform(.72, 1))
            body = part if body is None else smin(body, part, .16)
    body = smax(body, -(clay.z + .20 + .03 * clay.noise(2.2, 8)), .10)
    puffs = -np.abs(clay.noise(3.4, 1)) * .20 - np.abs(clay.noise(7.4, 2)) * .105 - np.abs(clay.noise(15, 3)) * .050 - np.abs(clay.noise(31, 4)) * .024
    body = body + puffs + .075
    density = np.clip(-body / .055, 0, 1) * (1 + .3 * clay.noise(20, 5))
    grid = openvdb.FloatGrid()
    grid.copyFromArray(np.ascontiguousarray(np.maximum(density, 0).astype(np.float32)))
    grid.transform = openvdb.createLinearTransform(voxelSize=clay.cell)
    grid.name = "density"
    openvdb.write(file, grids=[grid])
    volume = bpy.data.volumes.new("Cloud")
    volume.filepath = file
    obj = link(bpy.data.objects.new("Cloud", volume))
    obj.location = tuple(float(v) for v in clay.low)
    material, n = new_material("Cloud")
    n("OutputMaterial", {"Volume": n("VolumePrincipled", {"Color": rgb("#ffffff"), "Density": 26.0, "Anisotropy": .25})})
    volume.materials.append(material)
    return obj
