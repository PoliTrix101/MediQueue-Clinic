"""The clinic by the sea: the building, what stands in it, and the garden in front of it.

The open front is at y = 0 and the back wall at y = 3.03. The floor is at z = 0.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Vector

from lib import (FONT_BOLD, Clay, along, box, cross, emission, group, lamp, lathe, mat, mesh, new_material, plate, rgb, rod, rounded,
                 subdivide, text, tube)

BACK, CEILING, RIGHT = 3.03, 2.70, 12.5
GLASS_END = 3.51  # here the glass ends and the wall behind the nurse begins


# Materials ------------------------------------------------------------------

def frame():
    return mat("Frame white", "#eef3ff", .32, coat=.25)


def glass(shine):
    if "Glass" in bpy.data.materials:  # one for all panes
        return bpy.data.materials["Glass"]
    material, n = new_material("Glass")
    # Slanting bands of reflected sky. A real mirror layer would leave grain in the see-through part of the picture.
    where = n("SeparateXYZ", {0: n("TexCoord").outputs["Object"]})
    slant = n.math("ADD", n.math("ADD", where.outputs[0], n.math("MULTIPLY", where.outputs[1], .8)), n.math("MULTIPLY", where.outputs[2], .62))
    bands = n.ramp(n.math("FRACT", n.math("DIVIDE", slant, 2.36)), [(0, "#000000"), (.30, "#000000"), (.34, "#bdbdbd"), (.52, "#8a8a8a"), (.55, "#101010"), (.60, "#101010"), (.62, "#9a9a9a"), (.68, "#7a7a7a"), (.70, "#000000"), (1, "#000000")])
    amount = n.math("MULTIPLY_ADD", bands, .13 * shine, .035 * shine)
    n("OutputMaterial", {"Surface": n("MixShader", {0: amount, 1: n("BsdfTransparent", {"Color": rgb("#ffffff")}), 2: n("Emission", {"Color": rgb("#dcebff"), "Strength": 1.0})})})
    return material


def tiles(name, light, dark, joint, size, gap, rough, wet=0, bump=.25):
    """Square tiles that are not all exactly the same colour. wet leaves shiny patches."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    where = n("TexCoord").outputs["Object"]
    brick = n("TexBrick", {"Vector": where, "Color1": rgb(light), "Color2": rgb(dark), "Mortar": rgb(joint), "Scale": 1.0,
                           "Mortar Size": gap, "Mortar Smooth": .1, "Bias": 0.0, "Brick Width": size, "Row Height": size}, offset=0.0, squash=1.0)
    stain = n("TexNoise", {"Vector": where, "Scale": 2.2, "Detail": 7.0, "Roughness": .62})
    grain = n("TexNoise", {"Vector": where, "Scale": 60.0, "Detail": 4.0})
    colour = n.mix(.35, brick.outputs["Color"], n.ramp(stain.outputs[0], [(.3, "#8d97b5"), (.7, "#ffffff")]), "MULTIPLY")
    shine = n("MapRange", {"Value": stain.outputs[0], 1: .38, 2: .62, 3: rough - wet, 4: rough + .06})
    height = n.math("SUBTRACT", n.math("MULTIPLY", grain.outputs[0], .12), n.math("MULTIPLY", brick.outputs["Fac"], 1.0))
    normal = n("Bump", {"Height": height, "Strength": bump, "Distance": .004})
    shader = n("BsdfPrincipled", {"Base Color": colour, "Roughness": shine, "Specular IOR Level": .5, "Normal": normal})
    n("OutputMaterial", {"Surface": shader})
    return material


def leaf_material(name, light, dark, shine=.35):
    """A leaf that lets some light through."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    noise = n("TexNoise", {"Vector": n("TexCoord").outputs["Object"], "Scale": 7.0, "Detail": 3.0})
    colour = n.ramp(noise.outputs[0], [(.32, dark), (.7, light)])
    shader = n("BsdfPrincipled", {"Base Color": colour, "Roughness": shine, "Specular IOR Level": .4})
    through = n("BsdfTranslucent", {"Color": n.mix(.5, colour, rgb("#b9e04a"), "MIX")})
    n("OutputMaterial", {"Surface": n("MixShader", {0: .28, 1: shader, 2: through})})
    return material


# Building ---------------------------------------------------------------------

def building(lights):
    white, blue = frame(), mat("Low wall", "#4c79e4", .38, coat=.2)
    floor = tiles("Floor", "#cddaf6", "#c0cff0", "#93a7d6", .60, .006, .16, .06, .12)
    box("Floor", (-.05, -.04, -.10), (RIGHT, BACK + .1, 0), floor, .012)
    box("Step", (-.07, -.075, -.105), (RIGHT, -.035, .004), white, .010)

    # Glass on the left and at the back, above a low blue wall
    top, sill = CEILING - .07, .918
    for y in (0.03, 1.34, BACK):
        box("Post", (-.045, y - .045, 0), (.045, y + .045, CEILING), white, .008)
    for x in (1.141, 2.328, GLASS_END):
        box("Post", (x - .032, BACK - .033, 0), (x + .032, BACK + .033, top + .02), white, .006)  # ends inside the rail
    # The pieces on the left are 1 mm lower and higher, so that no two surfaces share one place in the corner
    box("Rail", (-.04, 0, top + .001), (.04, BACK, CEILING), white, .006)
    box("Rail", (0, BACK - .035, top), (GLASS_END, BACK + .035, CEILING), white, .006)
    box("Sill", (-.05, 0, sill - .019), (.075, BACK, sill + .021), white, .008)
    box("Sill", (0, BACK - .085, sill - .02), (GLASS_END, BACK + .04, sill + .022), white, .008)
    box("Low wall", (-.025, .06, .07), (.018, BACK, sill), blue, .003)
    box("Low wall", (0, BACK - .018, .07), (GLASS_END, BACK + .02, sill), blue, .003)
    box("Skirting", (-.03, .06, 0), (.030, BACK, .075), white, .004)
    box("Skirting", (0, BACK - .030, 0), (GLASS_END, BACK, .075), white, .004)
    mesh("Pane left", [(0, .07, sill), (0, BACK - .04, sill), (0, BACK - .04, top), (0, .07, top)], [(0, 1, 2, 3)], glass(1 - .45 * lights), smooth=False)
    mesh("Pane back", [(.04, BACK, sill), (GLASS_END - .03, BACK, sill), (GLASS_END - .03, BACK, top), (.04, BACK, top)], [(0, 1, 2, 3)], glass(1 - .45 * lights), smooth=False)

    # The wall behind the nurse has upright slats
    points, pitch = [], .078
    for i in range(int((RIGHT - GLASS_END) / pitch)):
        for t in np.linspace(0, math.pi, 7):
            points.append((GLASS_END + pitch * (i + .5) - math.cos(t) * pitch * .44, BACK - .010 - math.sin(t) * .024))
    count = len(points)
    vertices = [(x, y, z) for z in (0, CEILING) for x, y in points]
    wall = mesh("Slats", vertices, [(i, i + 1, i + 1 + count, i + count) for i in range(count - 1)], mat("Slats", "#3f72ea", .42, coat=.1))
    wall.data.set_sharp_from_angle(angle=math.radians(50))
    box("Wall", (GLASS_END, BACK, 0), (RIGHT, BACK + .10, CEILING), blue, 0)

    # Roof, with a lit blue edge like the one on the school
    box("Ceiling", (-.05, -.02, CEILING), (RIGHT, BACK + .1, CEILING + .02), mat("Ceiling", "#f3f5fb", .8), 0)
    box("Roof", (-.24, -.36, CEILING + .012), (RIGHT, BACK + .3, CEILING + .165), white, .012)
    box("Roof edge", (-.246, -.366, CEILING + .012), (RIGHT, -.355, CEILING + .052), emission("Edge light", "#2f6bff", 1.5 + 3 * lights), 0)
    box("Roof edge", (-.246, -.366, CEILING + .012), (-.235, BACK + .3, CEILING + .052), emission("Edge light", "#2f6bff", 0), 0)

    # A soft light runs along the top of the slats
    if lights:
        lamp("Cove", "AREA", ((GLASS_END + 9) / 2, BACK - .10, CEILING - .03), "#bcd3ff", 30 * lights, ((GLASS_END + 9) / 2, BACK + .05, 0), 5.4, shape="RECTANGLE", size_y=.05)


def ceiling_lamps(lights):
    white, bulb = frame(), emission("Bulb", "#ffe9c2", 3 + 13 * lights)
    bulb.cycles.emission_sampling = "NONE"
    for x in (.95, 2.05, 3.15, 4.25, 5.35, 6.45, 7.55, 8.65):
        for y in (.75, 2.05):
            lathe("Lamp ring", [(.078, -.004), (.098, -.012), (.104, 0), (.078, 0)], white, (x, y, CEILING), 32, ring=True)
            shine = lathe("Lamp", [(.080, -.003), (.080, -.002)], bulb, (x, y, CEILING), 32)
            shine.visible_diffuse = False  # only to look at: the light itself comes from the spot below
            if lights:
                lamp("Spot", "SPOT", (x, y, CEILING - .03), "#ffcb86", 78 * lights, (x, y, 0), .07, spot_size=math.radians(112), spot_blend=.75)
    if lights:
        lamp("Room", "AREA", (4.2, 1.3, CEILING - .05), "#ffd9a6", 108 * lights, (4.2, 1.3, 0), 8.4, shape="RECTANGLE", size_y=1.8)
        # Under the front of the roof: it lights the desk, the people and the path
        lamp("Porch", "AREA", (5.2, -.62, CEILING - .04), "#ffdaaa", 112 * lights, (5.2, .55, .25), 11, shape="RECTANGLE", size_y=.16)


def beams(lights):
    """The light that you see in the air under the lamps."""
    if lights < .5:
        return
    material, n = new_material("Beam")
    z = n("SeparateXYZ", {0: n("TexCoord").outputs["Generated"]}).outputs[2]
    facing = n("LayerWeight", {"Blend": .35}).outputs["Facing"]
    edge = n.math("POWER", n.math("SUBTRACT", 1.0, facing), 1.5)
    fade = n.ramp(z, [(0, "#000000"), (.45, "#4a4a4a"), (.85, "#8c8c8c"), (1, "#6e6e6e")])
    amount = n.math("MULTIPLY", fade, n.math("MULTIPLY", edge, .30 * lights))
    n("OutputMaterial", {"Surface": n("MixShader", {0: amount, 1: n("BsdfTransparent"), 2: n("Emission", {"Color": rgb("#ffe0a6"), "Strength": 2.2})})})
    for x in (.95, 2.05, 3.15, 4.25, 5.35, 6.45, 7.55):
        cone = lathe("Beam", [(.66, 0), (.10, CEILING - .7)], material, (x, 2.05, .68), 40)
        cone.data.shade_smooth()
        cone.visible_shadow = cone.visible_diffuse = cone.visible_glossy = False


# Reception ----------------------------------------------------------------------

def desk(lights):
    white, blue = mat("Desk", "#e9effd", .35, coat=.15), mat("Brand", "#1f5cf0", .35, coat=.4, emit="#1f5cf0", glow=.25 * lights)
    left, y = 3.23, .49
    box("Desk front", (left, y, .085), (RIGHT, y + .05, .90), white, .006)
    box("Desk side", (left, y + .02, .085), (left + .05, 1.20, .90), white, .006)
    box("Desk foot", (left + .06, y + .06, 0), (RIGHT, y + .09, .09), mat("Foot", "#27417f", .5), 0)
    box("Desk stripe", (left - .004, y - .008, .640), (RIGHT, y + .01, .690), blue, .003)
    box("Desk stripe", (left - .004, y - .008, .640), (left + .01, 1.18, .690), blue, .003)
    box("Counter", (left - .085, y - .075, .895), (RIGHT, 1.24, .950), mat("Counter", "#fafcff", .18, coat=.5), .016, 5)
    for x in np.arange(left + 1.86, RIGHT, 1.86):  # the joints between the panels
        box("Joint", (x - .003, y - .002, .09), (x + .003, y + .004, .895), mat("Joint", "#8fa3cf", .6), 0)
    if lights:
        lamp("Counter light", "AREA", (7.7, y - .035, .888), "#ffe3bb", 13 * lights, (7.7, y + .012, 0), 8.8, shape="RECTANGLE", size_y=.02)
    box("Foot light", (left + .055, y + .040, .083), (RIGHT, y + .052, .090), emission("Foot light", "#8fe3ff", 2 + 12 * lights), 0)

    # The name on the desk
    x, z = 4.265, .355
    plate("Mark", .205, .205, .055, .022, blue, .004, None, (x, y - .022, z))
    cross("Mark cross", .125, .036, .010, mat("Cross white", "#ffffff", .4, emit="#ffffff", glow=.25 * lights), None, (x, y - .029, z), round=.003)
    text("Name", "MediQueue", .245, .008, blue, (x + .150, y - .010, z + .002), font=FONT_BOLD, round=.0008)


def monitor(lights):
    root = group("Monitor", (4.83, .84, .95), -4)
    dark = mat("Monitor", "#11193a", .3, coat=.5)
    plate("Monitor", .640, .400, .022, .030, dark, .005, root, (0, 0, .255), (math.radians(-5), 0, 0))
    plate("Screen", .606, .366, .010, .002, mat("Screen", "#0b1430", .16, coat=1, emit="#10306a", glow=.35), 0, root, (0, -.0035, .255), (math.radians(-5), 0, 0))
    rod("Stand", (0, .035, .01), (0, .030, .16), .020, dark, parent=root)
    plate("Stand foot", .22, .15, .03, .012, dark, .003, root, (0, .03, .012), (math.radians(90), 0, 0))
    lamp("Screen light", "AREA", (4.83, .78, 1.2), "#5fe0c0", 1.2, (4.83, 0, 1.0), .4)


def on_the_desk():
    """Small things that make the desk look used."""
    # Hand gel
    root = group("Gel", (3.55, .80, .95))
    lathe("Gel", [(.030, 0), (.033, .008), (.033, .105), (.020, .125), (.012, .128), (.012, .140)], mat("Gel", "#bfe6ff", .08, trans=.75, ior=1.4), sides=32, parent=root)
    lathe("Pump", [(.015, .136), (.015, .152), (.006, .154), (.006, .172), (.010, .172), (.010, .182)], mat("Pump", "#f5f8ff", .4), sides=24, parent=root)
    rod("Spout", (0, 0, .178), (-.035, -.010, .176), .0045, mat("Pump", "#f5f8ff", .4), parent=root)
    plate("Label", .040, .055, .004, .004, mat("Label blue", "#2563eb", .5), 0, root, (0, -.0345, .055))

    # Pens in a cup
    cup = group("Cup", (5.42, .86, .95))
    lathe("Cup", [(.034, 0), (.038, .004), (.040, .095), (.036, .095), (.034, .010)], mat("Cup", "#ffb35c", .4, coat=.3), sides=32, parent=cup)
    for i, colour in enumerate(("#e5384a", "#2563eb", "#18a37c")):
        a = i * 2.1 + .4
        rod("Pen", (.010 * math.cos(a), .010 * math.sin(a), .01), (.040 * math.cos(a), .030 * math.sin(a), .165), .0048, mat("Pen " + colour, colour, .3, coat=.5), parent=cup)

    # Papers
    for i in range(5):
        plate("Sheet", .21, .297, .003, .0014, mat("Paper", "#fbfbf8", .8), 0, None, (5.86, .82, .952 + i * .0016), (math.radians(-90), 0, math.radians(8 + i * 3)))


def shelves(lights):
    x0, x1, z0, z1, depth = 5.28, 8.52, 1.06, 2.46, .30
    white, front = frame(), BACK - .04 - depth
    box("Shelf back", (x0, BACK - .05, z0), (x1, BACK - .035, z1), mat("Shelf back", "#2d55bd", .6), 0)
    heights = [z0, z0 + .47, z0 + .94, z1]
    for z in heights:
        box("Board", (x0 - .02, front, z - .016), (x1 + .02, BACK - .035, z + .016), white, .004)
    for i in range(4):
        x = x0 + (x1 - x0) * i / 3
        box("Board", (x - .016, front + .003, z0 - .012), (x + .016, BACK - .037, z1 + .012), white, .004)  # a little smaller, so that no two surfaces share one place
    if lights:
        strip = emission("Shelf light", "#fff0d6", 9 * lights)
        for z in heights[1:]:
            box("Shelf light", (x0 + .03, front + .018, z - .022), (x1 - .03, front + .030, z - .016), strip, 0)
            lamp("Shelf glow", "AREA", ((x0 + x1) / 2, front + .03, z - .03), "#ffedd0", 6.5 * lights, ((x0 + x1) / 2, BACK, z - .35), x1 - x0 - .1, shape="RECTANGLE", size_y=.02)

    pick = random.Random(7)
    for row in range(3):
        for bay in range(3):
            left = x0 + (x1 - x0) * bay / 3 + .055
            end = x0 + (x1 - x0) * (bay + 1) / 3 - .045
            kinds = ["pills", "syrup", "mint", "aid", "files", "pills", "syrup"]
            pick.shuffle(kinds)
            x = left
            for kind in kinds * 2:
                width = {"pills": .098, "syrup": .092, "mint": .115, "aid": .200, "files": .125}[kind]
                if x + width > end:
                    continue
                MEDICINE[kind]((x + width / 2, front + .13 + pick.uniform(-.02, .02), heights[row] + .016), pick)
                x += width + pick.uniform(.012, .035)


def pills(place, pick):
    root = group("Pills", place, pick.uniform(-12, 12))
    colour = pick.choice(("#ff7d6b", "#ff7d6b", "#5b8def"))
    lathe("Bottle", [(.040, 0), (.044, .006), (.044, .150), (.036, .166), (.034, .170)], mat("Bottle white", "#f7f9ff", .35, coat=.3), sides=32, parent=root)
    lathe("Band", [(.0447, .040), (.0447, .108)], mat("Band " + colour, colour, .5), sides=32, parent=root)
    lathe("Cap", [(.037, .168), (.039, .172), (.039, .206), (.034, .212)], mat("Cap white", "#e4ebfb", .4), sides=32, parent=root)


def syrup(place, pick):
    root = group("Syrup", place, pick.uniform(-12, 12))
    lathe("Bottle", [(.038, 0), (.042, .006), (.042, .112), (.030, .138), (.017, .148), (.017, .165)], mat("Amber", "#b4591a", .10, trans=.35, coat=.8), sides=32, parent=root)
    lathe("Label", [(.0428, .026), (.0428, .092)], mat("Label white", "#fff8ee", .6), sides=32, parent=root)
    lathe("Cap", [(.020, .162), (.021, .166), (.021, .192), (.017, .196)], mat("Cap white", "#e4ebfb", .4), sides=24, parent=root)


def mint(place, pick):
    tall = pick.uniform(.17, .22)
    root = group("Box", place, pick.uniform(-7, 7))
    box("Box", (-.052, -.035, 0), (.052, .035, tall), mat("Mint", "#7fe8cf", .55), .003, 2, root)
    box("Box band", (-.0525, -.0356, tall * .52), (.0525, .0356, tall * .74), mat("Label white", "#fff8ee", .6), 0, 1, root)


def aid(place, pick):
    root = group("First aid", place, pick.uniform(-5, 5))
    box("First aid", (-.092, -.055, 0), (.092, .055, .135), mat("Aid", "#fbfcff", .35, coat=.4), .014, 4, root)
    cross("Aid cross", .066, .022, .006, mat("Red", "#e5384a", .4, coat=.4), root, (0, -.0575, .066), round=.0015)
    tube("Aid handle", [(-.030, 0, .134), (-.026, 0, .152), (.026, 0, .152), (.030, 0, .134)], .0055, mat("Aid grey", "#aebbdb", .4), parent=root)


def files(place, pick):
    root = group("Files", place)
    x = -.055
    for colour in pick.sample(("#ffcf66", "#b8ccff", "#ffcf66", "#8fb2ff"), 3):
        tall = pick.uniform(.20, .27)
        box("File", (x, -.06, 0), (x + .033, .07, tall), mat("File " + colour, colour, .6), .003, 2, root)
        x += .037


MEDICINE = {"pills": pills, "syrup": syrup, "mint": mint, "aid": aid, "files": files}


def heart(parent, location, size, material):
    c = Clay((-1.25, -.55, -1.25), (1.25, .55, 1.25), .035)
    x, y, z = c.x, c.y * 1.55, c.z + .12
    lifted = z - .55 * np.sqrt(np.abs(x) + .012)
    shape = np.sqrt(x * x + lifted * lifted + y * y * (1.1 + .35 * np.abs(x))) - .82
    obj = c.skin("Heart", shape * .7, material, 3, parent)
    obj.location, obj.scale = location, (size, size, size)
    return obj


def on_the_wall():
    # Poster with a heart
    root = group("Poster", (4.87, BACK - .045, 2.205))
    plate("Poster frame", .56, .72, .020, .022, frame(), .005, root)
    plate("Poster", .50, .66, .008, .004, mat("Poster", "#e8f0ff", .55), 0, root, (0, -.003, 0))
    heart(root, (0, -.020, .055), .150, mat("Heart", "#ee3a4d", .22, coat=.8, sss=.15))
    plate("Poster line", .30, .026, .012, .004, mat("Poster line", "#9db7ee", .6), 0, root, (0, -.005, -.215))
    plate("Poster line", .20, .020, .010, .004, mat("Poster line", "#9db7ee", .6), 0, root, (0, -.005, -.262))

    # Clock. The page draws the hands, because they show the real time.
    clock = group("Clock", (3.83, BACK - .060, 2.335))
    lathe("Clock ring", [(.168, 0), (.196, 0), (.200, .010), (.196, .034), (.176, .038), (.168, .030)], mat("Clock ring", "#cddaf7", .25, coat=.5), sides=64, parent=clock, rotation=(math.pi / 2, 0, 0), ring=True)
    lathe("Clock face", [(.170, .004), (.170, .012)], mat("Clock face", "#fbfcff", .5), sides=64, parent=clock, rotation=(math.pi / 2, 0, 0))
    for hour in range(12):
        a = math.tau * hour / 12
        long, half = (.034, .0065) if hour % 3 == 0 else (.022, .0045)
        r = .152 - long / 2
        mark = box("Mark", (-half, -.0165, -long / 2), (half, -.012, long / 2), mat("Mark dark", "#22315f", .5), 0, 1, clock)
        mark.location, mark.rotation_euler = (r * math.sin(a), 0, r * math.cos(a)), (0, a, 0)


# Waiting room -------------------------------------------------------------------

def chairs():
    seat, steel = mat("Seat", "#3f6fe6", .55, sheen=.4, bump=(420, .12)), mat("Chrome", "#dfe6f5", .16, metal=1)
    root = group("Chairs", (.86, 2.30, 0), 14)
    for x in (-.30, .30):
        box("Seat", (x - .265, -.27, .405), (x + .265, .22, .475), seat, .034, 6, root)
        back = box("Chair back", (-.265, -.030, -.25), (.265, .030, .25), seat, .029, 6, root)
        back.location, back.rotation_euler = (x, .262, .765), (math.radians(-9), 0, 0)
        for side in (-.12, .12):
            rod("Back bar", (x + side, .215, .42), (x + side, .275, .70), .010, steel, parent=root)
    rod("Beam", (-.56, -.02, .375), (.56, -.02, .375), .022, steel, parent=root)
    for x in (-.42, .42):
        tube("Leg", [(x, -.27, .012), (x, -.20, .06), (x, -.03, .36), (x, .16, .06), (x, .23, .012)], .015, steel, parent=root)
    for x in (-.60, .60):
        tube("Arm", [(x, .20, .43), (x, .17, .66), (x, .08, .675), (x, -.16, .665), (x, -.21, .60), (x, -.21, .43)], .013, steel, parent=root)
        box("Arm rest", (x - .024, -.17, .672), (x + .024, .12, .692), mat("Arm rest", "#22315f", .5), .008, 3, root)
    return root


def leaf(name, start, way, length, width, droop, material, parent=None, fold=.22, steps=10, wave=0):
    """One leaf: it starts at a point, goes a way and bends down."""
    way = Vector(way).normalized()
    side = way.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > .01 else Vector((1, 0, 0))
    point, vertices = Vector(start), []
    for i in range(steps + 1):
        t = i / steps
        half = width * (math.sin(math.pi * min(1, t * .93 + .055)) ** .75) * (1 - .30 * t)
        up = side.cross(way).normalized()
        ripple = wave * math.sin(t * 17)
        vertices += [point - side * half + up * (half * fold + ripple), point - side * half * .5 + up * half * fold * .3, point, point + side * half * .5 + up * half * fold * .3, point + side * half + up * (half * fold - ripple)]
        way = (way + Vector((0, 0, -1)) * droop / steps).normalized()
        point = point + way * length / steps
    faces = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(steps) for j in range(4)]
    return subdivide(mesh(name, vertices, faces, material, parent=parent), 1)


def pot_plant(place=(1.93, .92, 0)):
    root = group("Plant", place)
    clay, soil = mat("Pot", "#ef8a4a", .55, bump=(30, .15), vary=.12), mat("Soil", "#33221a", .95, bump=(90, .8))
    lathe("Pot", [(.105, 0), (.112, .006), (.150, .235), (.150, .240), (.166, .240), (.170, .246), (.172, .285), (.166, .292), (.152, .290), (.146, .262)], clay, sides=56, parent=root)
    lathe("Soil", [(.147, .262), (.147, .268)], soil, sides=40, parent=root)
    green, dark = leaf_material("Leaf light", "#3cb878", "#178254", .28), leaf_material("Leaf dark", "#239a68", "#0d5c40", .28)
    pick, stem = random.Random(3), mat("Stem", "#3a9a5c", .5)
    for i in range(17):
        a = i * 2.399 + .3
        lift = pick.uniform(.55, 1) if i < 11 else pick.uniform(1.2, 1.9)
        out = Vector((math.cos(a), math.sin(a) * .85, 0))
        start = out * pick.uniform(.01, .05) + Vector((0, 0, .262))
        bend = start + out * pick.uniform(.03, .08) + Vector((0, 0, pick.uniform(.09, .20) * lift))
        tube("Stem", [start, (start + bend) / 2 + out * .004, bend], .0055, stem, parent=root)
        leaf("Leaf", bend, out * .62 + Vector((0, 0, lift)), pick.uniform(.27, .37), pick.uniform(.058, .078), pick.uniform(1.0, 1.7), green if i % 3 else dark, root, wave=.004)


# Roof sign -----------------------------------------------------------------------

def sign(lights):
    root = group("Sign", (4.445, -.17, 3.165))
    steel, navy = frame(), mat("Sign navy", "#0f2151", .35, coat=.5)
    glow = emission("Sign line", "#6fa6ff", 1.2 + 6 * lights)
    for x in (-.45, .45):
        rod("Sign post", (x, .09, -.32), (x, .09, -.20), .019, steel, parent=root)
        plate("Sign foot", .11, .09, .012, .012, steel, .002, root, (x, .09, -.310), (math.radians(90), 0, 0))
    plate("Sign", 1.60, .485, .085, .13, navy, .010, root)
    ring = [(x, -.008, z) for x, z in rounded(1.545, .430, .062, 8)]
    tube("Sign line", ring, .0065, glow, closed=True, parent=root, straight=True)
    plate("Sign mark", .300, .300, .070, .022, mat("Sign blue", "#2563eb", .35, emit="#2563eb", glow=.6 + 1.3 * lights), .006, root, (-.565, -.022, 0))
    cross("Sign cross", .190, .056, .014, mat("Sign white", "#ffffff", .4, emit="#ffffff", glow=.5 + 2.2 * lights), root, (-.565, -.034, 0), round=.004)
    for words, z in (("Lapu-Lapu City", .070), ("College Clinic", -.078)):
        text("Sign text", words, .146, .004, mat("Sign white", "#ffffff"), (-.372, -.006, z), round=0, spacing=1.03, parent=root)
    if lights:
        lamp("Sign glow", "AREA", (4.445, -.50, 3.0), "#7fb0ff", 5 * lights, (4.445, -.2, 2.8), 1.4)


# Garden --------------------------------------------------------------------------

def garden(lights):
    path = tiles("Path", "#a9b9de", "#9aabd5", "#6d7fb0", .92, .012, .34, .22, .35)
    box("Path", (-14, -7, -.30), (18, -.02, -.105), path, 0)
    box("Kerb", (-14, -.075, -.20), (-.07, .02, -.020), frame(), .010)

    # Ground that slopes to the sea
    grid_x, grid_y = np.linspace(-13, 0, 120), np.linspace(0, 11, 110)
    clay = Clay((-13, 0, 0), (0, 11, 1), .11)
    pick = np.random.default_rng(5)
    bumps = [(pick.uniform(-13, 0), pick.uniform(1, 9), pick.uniform(.5, 1.5), pick.uniform(-.03, .05)) for _ in range(60)]
    x, y = np.meshgrid(grid_x, grid_y, indexing="ij")
    z = -.045 - np.clip((y - 3.4) / 5.5, 0, 1) ** 1.4 * .75
    for bx, by, size, high in bumps:
        z += high * np.exp(-((x - bx) ** 2 + (y - by) ** 2) / size ** 2)
    z = np.where(y < .1, -.045, z)
    vertices = np.stack([x, y, z], -1).reshape(-1, 3)
    index = np.arange(x.size).reshape(x.shape)
    faces = np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)
    material, n = new_material("Ground")
    where = n("TexCoord").outputs["Object"]
    noise = n("TexNoise", {"Vector": where, "Scale": 1.1, "Detail": 6.0})
    edge = n.math("ADD", n("SeparateXYZ", {0: where}).outputs[1], n.math("MULTIPLY", n.math("SUBTRACT", noise.outputs[0], .5), 2.6))
    sandy = n("MapRange", {"Value": edge, 1: 3.0, 2: 3.5})
    fine = n("TexNoise", {"Vector": where, "Scale": 120.0, "Detail": 5.0})
    sand = n.ramp(fine.outputs[0], [(.3, "#c9a877"), (.7, "#f0d9ae")])
    soil = n.ramp(n("TexNoise", {"Vector": where, "Scale": 9.0, "Detail": 5.0}).outputs[0], [(.3, "#1f6b43"), (.7, "#3f9a58")])
    shader = n("BsdfPrincipled", {"Base Color": n.mix(sandy.outputs[0], soil, sand), "Roughness": .9, "Normal": n("Bump", {"Height": n("TexNoise", {"Vector": where, "Scale": 26.0, "Detail": 8.0}).outputs[0], "Strength": .5, "Distance": .03})})
    n("OutputMaterial", {"Surface": shader})
    mesh("Ground", vertices, faces, material)
    grass(z, grid_x, grid_y)
    bush((-.62, .42, -.05), .34, 11)
    bush((-1.05, .62, -.05), .24, 12)
    bush((-3.3, .75, -.05), .36, 13)
    palm(lights)


def grass(ground, grid_x, grid_y):
    """Blades of grass between the path and the sand."""
    pick = np.random.default_rng(9)
    count = 26000
    x, y = pick.uniform(-9, -.06, count), .03 + pick.beta(1, 1.5, count) * 3.7
    keep = pick.uniform(0, 1, count) < np.clip((3.6 - y) / 1.0, 0, 1)
    x, y = x[keep], y[keep]
    column = np.clip(np.searchsorted(grid_x, x), 0, len(grid_x) - 1), np.clip(np.searchsorted(grid_y, y), 0, len(grid_y) - 1)
    z = ground[column] - .005
    a, tall, lean = pick.uniform(0, math.tau, len(x)), pick.uniform(.035, .095, len(x)), pick.uniform(.2, .9, len(x))
    wide = .0055
    way = np.stack([np.cos(a), np.sin(a), np.zeros_like(a)], 1)
    side = np.stack([-np.sin(a), np.cos(a), np.zeros_like(a)], 1) * wide
    base = np.stack([x, y, z], 1)
    up = np.array([0, 0, 1.0])
    middle = base + way * (tall * lean * .25)[:, None] + up * (tall * .6)[:, None]
    tip = base + way * (tall * lean * .8)[:, None] + up * tall[:, None]
    vertices = np.stack([base - side, base + side, middle + side * .7, middle - side * .7, tip], 1).reshape(-1, 3)
    first = np.arange(len(x))[:, None] * 5
    faces = np.concatenate([first + np.array([[0, 1, 2]]), first + np.array([[0, 2, 3]]), first + np.array([[3, 2, 4]])])
    mesh("Grass", vertices, faces, leaf_material("Grass", "#4fbf62", "#1f7a45", .5))


def bush(place, size, seed):
    pick = random.Random(seed)
    root = group("Bush", place)
    leaves = [leaf_material("Bush light", "#46b56c", "#1d7a4b", .4), leaf_material("Bush dark", "#2b8f59", "#115a3b", .4)]
    petal, heart_ = mat("Petal", "#ff8fb0", .5, sss=.3), mat("Pollen", "#ffd45c", .6)
    for i in range(int(560 * size)):
        a, up = pick.uniform(0, math.tau), pick.uniform(-.05, 1)
        flat = math.sqrt(max(0, 1 - up * up))
        out = Vector((math.cos(a) * flat, math.sin(a) * flat * .8, up))
        r = size * pick.uniform(.72, 1.02)
        spot = Vector((out.x * r * 1.25, out.y * r, max(out.z, 0) * r * .95 + .02))
        way = out + Vector((pick.uniform(-.5, .5), pick.uniform(-.5, .5), pick.uniform(-.1, .5)))
        leaf("Bush leaf", spot, way, pick.uniform(.07, .11), pick.uniform(.017, .026), .6, leaves[i % 2], root, steps=3)
    for i in range(int(46 * size) + 3):
        a, up = pick.uniform(math.pi, math.tau), pick.uniform(.25, .95)
        flat = math.sqrt(1 - up * up)
        spot = Vector((math.cos(a) * flat * size * 1.32, math.sin(a) * flat * size * 1.06, up * size * 1.03 + .03))
        flower = group("Flower", spot, 0, pick.uniform(.8, 1.25), root)
        flower.rotation_euler = (math.radians(pick.uniform(30, 75)), 0, math.radians(pick.uniform(-40, 40)))
        for k in range(5):
            b = math.tau * k / 5
            p = lathe("Petal", [(.001, 0), (.016, .002), (.018, .006), (.010, .009)], petal, (.017 * math.cos(b), .017 * math.sin(b), 0), 12, parent=flower)
            p.data.shade_smooth()
        lathe("Pollen", [(.001, .002), (.009, .006), (.006, .014), (.001, .016)], heart_, (0, 0, 0), 12, parent=flower)


def palm(lights, foot=(-1.62, 1.15, -.08), top=(-1.33, 1.02, 2.38)):
    trunk, n = new_material("Trunk")
    where = n("TexCoord").outputs["Object"]
    ring = n("TexWave", {"Vector": where, "Scale": 2.6, "Distortion": 3.0, "Detail": 3.0}, bands_direction="Z")
    colour = n.ramp(ring.outputs["Fac"] if "Fac" in ring.outputs else ring.outputs[1], [(.1, "#7a5a40"), (.6, "#94714f"), (1, "#a98560")])
    n("OutputMaterial", {"Surface": n("BsdfPrincipled", {"Base Color": colour, "Roughness": .85, "Normal": n("Bump", {"Height": ring.outputs[1], "Strength": .5, "Distance": .02})})})
    foot, top = Vector(foot), Vector(top)
    line = [foot, foot.lerp(top, .3) + Vector((-.13, 0, 0)), foot.lerp(top, .65) + Vector((-.11, 0, 0)), top]
    points = along(line, 46)
    radii = [(.150 if i == 0 else .120 - .042 * i / 45) * (1.05 if i % 2 else .97) for i in range(46)]
    tube("Trunk", points, 1.0, trunk, radii=radii, straight=True, sides=8)
    pick = random.Random(21)
    light, dark = leaf_material("Frond light", "#5cc56b", "#22804a", .38), leaf_material("Frond dark", "#2f9a58", "#12593a", .38)
    husk = mat("Coconut", "#8a5a34", .7, bump=(40, .4))
    for i in range(5):
        a = i * 1.3 + .5
        nut = lathe("Coconut", [(.004, -.085)] + [(.078 * math.sin(t), -.085 * math.cos(t)) for t in np.linspace(.25, 2.9, 12)] + [(.004, .085)], husk, top + Vector((math.cos(a) * .12, math.sin(a) * .12, -.09)), 20)
        nut.data.shade_smooth()
    for i in range(17):
        a = i * 2.399
        rise = 1.05 - 1.15 * (i / 16)
        frond(top + Vector((0, 0, .02)), Vector((math.cos(a), math.sin(a), rise)), pick.uniform(1.15, 1.45) * (1 - .12 * max(rise, 0)), 1.75 + .35 * (1 - rise), light if i % 3 else dark, pick)
    if lights > .4:  # a garden lamp at the foot of the tree
        lamp("Garden lamp", "SPOT", (-2.05, .10, .02), "#ffdba6", 130 * lights, top + Vector((0, 0, -.2)), .05, spot_size=math.radians(62), spot_blend=.9)


def frond(start, way, length, droop, material, pick):
    """A palm leaf: a bent rib with leaflets that hang from both sides."""
    way = way.normalized()
    side = way.cross(Vector((0, 0, 1))).normalized()
    steps, point, rib = 34, Vector(start), []
    vertices, faces = [], []
    for i in range(steps + 1):
        t = i / steps
        rib.append(point.copy())
        up = side.cross(way).normalized()
        if t > .10:
            size = length * .34 * math.sin(math.pi * (.16 + .80 * t)) ** .8 * pick.uniform(.9, 1.08)
            wide = .013 * (1 - .4 * t)
            for sign in (-1, 1):
                out = (side * sign + way * (.45 + .5 * t) + up * .12).normalized()
                p, first, tilt = point.copy(), len(vertices), out.copy()
                for j in range(5):
                    s = j / 4
                    half = way * wide * (1 - s) ** .6 * (1.15 if j else .6)
                    vertices.extend((p - half, p + half))
                    tilt = (tilt + Vector((0, 0, -1)) * (.20 + .16 * t)).normalized()
                    p = p + tilt * size / 4
                faces.extend((first + j * 2, first + j * 2 + 1, first + j * 2 + 3, first + j * 2 + 2) for j in range(4))
        way = (way + Vector((0, 0, -1)) * droop / steps).normalized()
        point = point + way * length / steps
    mesh("Frond", vertices, faces, material)
    tube("Rib", rib[::3], .011, mat("Rib", "#7fb35a", .5), radii=[1 - .8 * i / len(rib[::3]) for i in range(len(rib[::3]))])


def build(lights):
    """The whole clinic without people. lights: 0 is off and 1 is full."""
    building(lights)
    ceiling_lamps(lights)
    beams(lights)
    desk(lights)
    monitor(lights)
    on_the_desk()
    shelves(lights)
    on_the_wall()
    chairs()
    pot_plant()
    sign(lights)
    garden(lights)
