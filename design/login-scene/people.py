"""The four people of the login scene. Each one looks towards the camera (-y) and stands at z = 0."""
import math

import bpy
import numpy as np
from mathutils import Vector

from lib import (Clay, cross, emission, fabric, group, lathe, mat, mesh, new_material, plate, rgb, rod, smax, smin, subdivide, tube, turn)

ORANGE, CREAM, BROWN = "#ef6a35", "#eae0c9", "#392b22"


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


def lerp(a, b, t):
    return tuple(np.array(a, float) + (np.array(b, float) - np.array(a, float)) * t)


def loft(clay, rings, k=.004):
    """A body with an oval cross-section. rings are (z, half width, half depth, centre x, centre y), from low to high."""
    rings = np.array([(*r, *(0,) * (5 - len(r))) for r in rings], np.float32)
    z = clay.z.ravel()
    t = np.interp(z, rings[:, 0], np.arange(len(rings)))
    i = np.clip(t.astype(int), 0, len(rings) - 2)
    f = (t - i)[:, None]
    p0, p1, p2, p3 = rings[np.maximum(i - 1, 0)], rings[i], rings[i + 1], rings[np.minimum(i + 2, len(rings) - 1)]
    v = (.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)).astype(np.float32)
    rx, ry, cx, cy = (v[:, c][None, None, :] for c in (1, 2, 3, 4))
    x, y = clay.x - cx, clay.y - cy
    k0 = np.sqrt((x / rx) ** 2 + (y / ry) ** 2)
    k1 = np.sqrt((x / rx ** 2) ** 2 + (y / ry ** 2) ** 2)
    shape = k0 * (k0 - 1) / np.maximum(k1, 1e-5)
    return smax(smax(shape, clay.z - rings[-1, 0], k), rings[0, 0] - clay.z, k)


def front(clay, shape, x, z):
    """How far the shape comes to the front (-y) at this x and z."""
    i, k = (int(round((v - clay.low[a]) / clay.cell)) for v, a in ((x, 0), (z, 2)))
    column = np.broadcast_to(shape, clay.shape)[i, :, k]
    hit = int(np.argmax(column < 0))
    a, b = column[max(hit - 1, 0)], column[hit]
    return float(clay.low[1] + clay.cell * (hit - 1 + (a / (a - b) if a != b else 0)))


# Skin, eyes and hair ----------------------------------------------------------

def skin_material(name, base, flush):
    material, n = new_material(name)
    blush = n("Attribute", attribute_name="blush").outputs["Fac"]
    shader = n("BsdfPrincipled", {
        "Base Color": n.mix(blush, rgb(base), rgb(flush)), "Roughness": .5, "Specular IOR Level": .35,
        "Subsurface Weight": .3, "Subsurface Scale": .014, "Subsurface Radius": (1, .36, .2),
    })
    n("OutputMaterial", {"Surface": shader})
    return material


def places(obj):
    """x, y and z of all points of an object."""
    points = np.empty(len(obj.data.vertices) * 3, np.float32)
    obj.data.vertices.foreach_get("co", points)
    return points.reshape(-1, 3).T


def note(obj, **values):
    """Gives every point of an object a value that its material can read by name."""
    for name, value in values.items():
        obj.data.attributes.new(name, "FLOAT", "POINT").data.foreach_set("value", np.asarray(value, np.float32))
    return obj


def blush(obj, spots):
    """Reddens the skin around the given points: (centre, size, strength)."""
    points = places(obj).T
    amount = np.zeros(len(points), np.float32)
    for centre, size, strength in spots:
        amount = np.maximum(amount, strength * np.exp(-((points - np.array(centre)) ** 2).sum(1) / size ** 2))
    return note(obj, blush=amount)


def eye_material():
    material, n = new_material("Eye")
    where = n("VectorMath", {0: n("TexCoord").outputs["Object"]}, operation="NORMALIZE").outputs[0]

    def angle(direction):
        dot = n("VectorMath", {0: where, 1: tuple(unit(direction))}, operation="DOT_PRODUCT").outputs["Value"]
        return n.math("ARCCOSINE", n.math("MINIMUM", dot, 1.0))

    iris = n.ramp(n.math("DIVIDE", angle((0, -1, 0)), 1.2), [
        (0, "#050304"), (.30, "#050304"), (.34, "#4a2a16"), (.51, "#7a4a26"), (.58, "#24130c"), (.61, "#f0eeee"), (1, "#ddd3d1")])
    light = n.math("LESS_THAN", angle((.24, -.90, .36)), .17)
    shader = n("BsdfPrincipled", {
        "Base Color": iris, "Roughness": .12, "Coat Weight": 1.0, "Coat Roughness": .02,
        "Emission Color": rgb("#ffffff"), "Emission Strength": n.math("MULTIPLY", light, 1.1),
    })
    n("OutputMaterial", {"Surface": shader})
    return material


def hair_material(name, dark, light, rough=.38):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    where = n("TexCoord").outputs["Object"]
    noise = n("TexNoise", {"Vector": where, "Scale": 42.0, "Detail": 4.0, "Roughness": .7})
    fine = n("Bump", {"Height": n("TexNoise", {"Vector": where, "Scale": 160.0, "Detail": 3.0}).outputs[0], "Strength": .22, "Distance": .002})
    shader = n("BsdfPrincipled", {
        "Base Color": n.ramp(noise.outputs[0], [(.35, dark), (.68, light)]), "Roughness": rough,
        "Specular IOR Level": .45, "Sheen Weight": .12, "Normal": fine,
    })
    n("OutputMaterial", {"Surface": shader})
    return material


def strands(clay, pole, count, depth, seed=0, axis="z"):
    """Grooves that run out from a point, the way combed hair does."""
    x, y, z = clay.x - pole[0], clay.y - pole[1], clay.z - pole[2]
    angle = np.arctan2(x, -y) if axis == "z" else np.arctan2(x, z) if axis == "y" else np.arctan2(y, z)
    wobble = clay.noise(14, seed) * .16 + clay.noise(40, seed + 1) * .05
    wave = np.sin((angle + wobble) * count) + .5 * np.sin((angle + wobble * 1.6) * count * 2.3 + 1)
    return wave * depth


# Head -------------------------------------------------------------------------

class Head:
    """A head around the middle of the skull. at is its place on the body, tilt its angles in degrees."""

    def __init__(self, parent, at, tilt, skin, hair, look=(0, 0), mouth="smile", scale=1.25, lash=1.0, brow=1.0, jaw=1.0, shut=False, wide=(38, 36)):
        self.root = group("Head", at, scale=scale, parent=parent)
        self.root.rotation_euler = [math.radians(a) for a in tilt]
        self.skin, self.hair = skin, hair
        c = self.clay = Clay((-.13, -.155, -.17), (.13, .15, .15), .0021)

        d = c.ball((0, .012, .02), (.100, .112, .108))
        d = smin(d, c.ball((0, -.028, -.048), (.082 * jaw, .080, .088)), .05)
        for side in (-1, 1):
            d = smin(d, c.ball((side * .044, -.062, -.046), .037 * jaw), .045)
        d = smin(d, c.ball((0, -.074, -.118), .028 * jaw), .045)
        d = smin(d, c.limb((0, -.096, -.010), (0, -.113, -.036), .007, .0125), .02)
        for side in (-1, 1):
            d = smin(d, c.ball((side * .0115, -.103, -.040), .0085), .010)
            ear = c.ball((side * .101, .012, -.022), (.013, .022, .032), turn(z=side * 18))
            ear = smax(ear, -c.ball((side * .114, .006, -.020), (.011, .013, .021)), .008)
            d = smin(d, ear, .010)

        self.eyes = [(side * .0405, -.0735, -.004) for side in (-1, 1)]
        radius = .0275
        for eye in self.eyes:
            d = smax(d, -c.ball((eye[0], -.108, -.004), (.0310, .020, .0260)), .016)
            shell = c.ball(eye, radius + .0032)
            upper, lower = (math.radians(a) for a in ((-34, 34) if shut else wide))
            lid = smax(shell, -(c.y - eye[1]) * math.sin(upper) - (c.z - eye[2]) * math.cos(upper), .003)
            under = smax(shell, -(c.y - eye[1]) * math.sin(lower) + (c.z - eye[2]) * math.cos(lower), .003)
            d = smin(smin(d, lid, .005), under, .006)

        if mouth == "open":
            top = c.z + .068 - 10 * c.x ** 2
            hole = smax(c.ball((0, -.095, -.062), (.0375, .045, .0265)), top, .003)
            d = smax(d, -hole, .004)
        self.shape = d
        self.face = blush(c.skin("Face", d, skin, 2, self.root), [
            ((-.058, -.078, -.046), .026, .75), ((.058, -.078, -.046), .026, .75), ((0, -.125, -.036), .014, .5),
            ((-.112, .01, -.02), .02, .5), ((.112, .01, -.02), .02, .5), ((0, -.112, -.082), .013, .35)])

        eye = bpy_material("Eye", eye_material)
        for index, place in enumerate(self.eyes):
            ball = lathe("Eyeball", [(radius * math.sin(a), -radius * math.cos(a)) for a in np.linspace(.03, math.pi - .03, 24)], eye, place, 32, parent=self.root)
            ball.data.shade_smooth()
            ball.rotation_euler = (math.radians(look[1]), 0, math.radians(look[0]))
            self.line(place, radius + .0042, -34 if shut else wide[0], .0024 * lash, index)
        self.brows(brow)
        if mouth == "open":
            self.open_mouth()
        else:
            self.smile(mouth)

    def line(self, eye, radius, rise, thickness, index):
        """The dark line of the lashes on the edge of the upper eyelid."""
        rise = math.radians(rise)
        ahead, points = Vector((0, -math.cos(rise), math.sin(rise))), []
        for a in np.linspace(-1.15, 1.15, 9):
            points.append(Vector(eye) + (ahead * math.cos(a) + Vector((1, 0, 0)) * math.sin(a)) * radius)
        outer = (.7, .8, .9, 1, 1.1, 1.2, 1.3, 1.4, 1.1)
        tube("Lashes", points, thickness, mat("Lashes", "#120c0c", .6), radii=outer if index else outer[::-1], parent=self.root)

    def brows(self, weight):
        for side in (-1, 1):
            points = []
            for x, z in ((.018, .0445), (.034, .0505), (.051, .0495), (.067, .0405)):
                points.append((side * x, front(self.clay, self.shape, side * x, z) - .0005, z))
            tube("Eyebrow", points, .0040 * weight, self.hair, radii=(.8, 1.15, 1, .5), parent=self.root)

    def smile(self, kind):
        width, drop = (.021, .0065) if kind == "smile" else (.014, .002)
        points = []
        for t in np.linspace(-1, 1, 9):
            x, z = t * width, -.0745 - drop * (1 - t * t) + .001
            points.append((x, front(self.clay, self.shape, x, z) - .0002, z))
        tube("Mouth", points, .0021, mat("Lips", "#8e3f34", .5), radii=(.5, .8, 1, 1.1, 1.1, 1.1, 1, .8, .5), parent=self.root)

    def open_mouth(self):
        c = Clay((-.046, -.13, -.10), (.046, -.03, -.045), .0014)
        inside = smax(c.ball((0, -.066, -.064), (.040, .040, .032)), c.z + .052, .002)
        c.skin("Mouth", inside, mat("Mouth", "#5b1420", .5), 1, self.root)
        teeth = smax(smax(c.ball((0, -.060, -.066), (.0385, .0505, .030)), c.z + .064 - 9 * c.x ** 2, .002), -(c.z + .0785 - 9 * c.x ** 2), .002)
        c.skin("Teeth", teeth, mat("Teeth", "#f7f4ee", .25, coat=.5), 1, self.root)
        tongue = c.ball((0, -.080, -.091), (.018, .024, .009))
        c.skin("Tongue", tongue, mat("Tongue", "#d9626a", .4), 1, self.root)


def bpy_material(name, make):
    return bpy.data.materials.get(name) or make()


# Body parts -------------------------------------------------------------------

def hand(clay, wrist, forward, palm, thumb, curl=8, spread=5, size=1.12, thumb_curl=10):
    """A hand with five fingers. forward points to the fingertips, palm out of the palm, thumb to the thumb's side."""
    f, n = unit(forward), np.array(palm, float)
    n = unit(n - f * (n @ f))
    s = np.cross(n, f)
    s = s if s @ np.array(thumb, float) > 0 else -s
    wrist = np.array(wrist, float)
    frame = np.stack([s, f, n], 1).astype(np.float32)
    d = clay.block(wrist + f * .046 * size, (.037 * size, .045 * size, .0145 * size), .0135 * size, frame)
    d = smin(d, clay.limb(wrist - f * .03, wrist + f * .03 * size, .0265, .024 * size), .03)
    for i, length in enumerate((.95, 1.07, 1.0, .80)):
        angle = math.radians((1.5 - i) * spread)
        way = f * math.cos(angle) + s * math.sin(angle)
        point = wrist + f * (.083 - (.006 if i == 3 else 0)) * size + s * (.0265 - .0177 * i) * size
        points, bend = [point], 0
        for part in (.036, .025, .020):
            bend += math.radians(curl)
            point = point + (way * math.cos(bend) + n * math.sin(bend)) * part * length * size
            points.append(point)
        d = smin(d, clay.path(points, [r * size for r in (.0098, .0094, .0088, .0078)], .004), .007)
    base = wrist + f * .022 * size + s * .024 * size + n * .004
    points, bend = [base], 0
    for part in (.034, .030, .024):
        way = unit(f * .72 + s * .70 + n * .18)
        base = base + (way * math.cos(bend) + n * math.sin(bend)) * part * size
        bend += math.radians(thumb_curl)
        points.append(base)
    return smin(d, clay.path(points, [r * size for r in (.0135, .0125, .0112, .0092)], .006), .014)


def sleeve(clay, start, end, r0, r1, length, wall=.017):
    """A short sleeve around the upper arm, open at its end."""
    stop = np.array(lerp(start, end, length))
    way = unit(np.array(end, float) - np.array(start, float))
    d = smax(clay.limb(start, stop + way * .05, r0, r1), clay.plane(stop, way), .006)
    return d, clay.limb(stop - way * .035, stop + way * .06, r1 - wall, r1 - wall)


def shoe(parent, ankle, turn_z, pitch, colour, sole, name):
    root = group(name, ankle, turn_z, parent=parent)
    root.rotation_euler.x = math.radians(pitch)
    c = Clay((-.07, -.21, -.085), (.07, .09, .05), .0028)
    foot = smin(c.limb((0, .035, -.022), (0, -.12, -.040), .042, .033), c.ball((0, -.135, -.044), (.044, .050, .030)), .03)
    foot = smin(foot, c.limb((0, .03, -.01), (0, .025, .03), .040, .042), .03)
    upper = smax(foot, -(c.z + .062), .003)
    upper = smax(upper, c.z - .030, .006)
    c.skin("Shoe", upper, colour, 2, root)
    under = smax(smin(c.ball((0, .025, -.066), (.045, .055, .05)), c.ball((0, -.115, -.066), (.049, .072, .05)), .07), np.abs(c.z + .068) - .011, .005)
    c.skin("Sole", under, sole, 2, root)
    for i in range(4):
        y = -.030 - i * .020
        z = -.004 - i * .0085
        tube("Lace", [(-.020, y, z), (0, y - .002, z + .0065), (.020, y, z)], .0030, sole, parent=root)
    return root


def black_leather():
    """The colours of a black shoe and its sole."""
    return mat("Shoe black", "#14161f", .25, coat=.7), mat("Sole dark", "#0b0c12", .6)


def trousers(name, parent, hips, knees, ankles, material, waist=1.0, size=1.0):
    points = [*hips, *knees, *ankles]
    low = np.min(points, 0) - .13
    high = np.max(points, 0) + .13
    high[2] = max(high[2], waist + .02)
    c = Clay(low, high, .0045)
    middle = np.mean(hips, 0)
    d = c.ball(middle + np.array((0, 0, .03)), (.150 * size, .112 * size, .105 * size))
    d = smin(d, loft(c, [(middle[2], .145 * size, .105 * size, middle[0], middle[1]), (waist, .130 * size, .094 * size, middle[0], middle[1])]), .05)
    for hip, knee, ankle in zip(hips, knees, ankles):
        leg = smin(c.limb(hip, knee, .080 * size, .062 * size), c.limb(knee, ankle, .062 * size, .056 * size), .03)
        d = smin(d, leg, .035)
    for knee, ankle in zip(knees, ankles):
        way = unit(np.array(ankle, float) - np.array(knee, float))
        near = np.sqrt(sum((v - np.float32(p)) ** 2 for v, p in zip((c.x, c.y, c.z), ankle))) < .10
        d = np.where(near, np.maximum(d, c.plane(np.array(ankle) + way * .012, way)), d)
    d = d + c.noise(16, 3, (1, 1, .55)) * .0045 + c.noise(38, 4, (.7, 1, 1.5)) * .0016
    return c.skin(name, d, material, 2, parent)


# Nurse ------------------------------------------------------------------------

def nurse(waves=(0,)):
    """She waves from behind the desk. There is one arm for each angle in waves, and a second head with closed eyes."""
    root = group("Nurse")
    skin = bpy_material("Skin nurse", lambda: skin_material("Skin nurse", "#e2a37b", "#d9685a"))
    hair = hair_material("Hair brown", "#1c0f0b", "#4a2a1d")
    scrubs = fabric("Scrubs", "#16a79f", folds=.3)

    c = Clay((-.34, -.20, .78), (.42, .17, 1.42), .004)
    shoulder, elbow = [(-.150, 0, 1.300), (.150, 0, 1.300)], [(-.232, -.030, 1.085), (.292, -.050, 1.120)]
    top = loft(c, [(.79, .160, .122), (.90, .154, .116), (1.0, .146, .108), (1.10, .150, .112), (1.20, .158, .116), (1.28, .146, .100), (1.335, .104, .078), (1.368, .066, .062)])
    for side in (0, 1):
        top = smin(top, c.limb((shoulder[side][0] * .4, .005, 1.322), shoulder[side], .050, .055), .05)
        arm, hollow = sleeve(c, shoulder[side], elbow[side], .058, .066, .68)
        top = smax(smin(top, arm, .035), -hollow, .004)
    top = top + c.noise(15, 11, (1, 1, .6)) * .0045 + c.noise(34, 12) * .0014
    neck = smax((np.abs(c.x) * 1.45 - (c.z - 1.222)) * .57, c.y + .01, .002)
    body = top
    top = smax(top, -neck, .004)
    c.skin("Scrubs", top, scrubs, 2, root)

    # The white edge of the V-neck
    edge = []
    for t in np.linspace(-1, 1, 15):
        z = 1.216 + abs(t) * .118
        x = t * .080
        edge.append((x, front(c, body, x, z) - .001, z))
    tube("Collar", [(-.066, .035, 1.362), *edge, (.066, .035, 1.362), (0, .066, 1.374)], .0062, mat("Trim", "#f2fbfa", .6), closed=True, parent=root)

    s = Clay((-.34, -.36, .98), (.50, .14, 1.62), .0034)
    wrist = (-.070, -.235, 1.050)
    bare = smin(s.limb((0, .012, 1.29), (0, .010, 1.45), .052, .049), s.ball((0, -.020, 1.235), (.095, .068, .10)), .05)
    arm = s.path([lerp(shoulder[0], elbow[0], .3), elbow[0], wrist], (.043, .038, .027), .03)
    arm = smin(arm, hand(s, wrist, (.95, -.32, -.03), (0, 0, -1), (0, 1, 0), curl=9, spread=4), .02)
    blush(s.skin("Skin", np.minimum(bare, arm), skin, 2, root), [((0, -.09, 1.24), .05, .15)])
    for i, wave in enumerate(waves):
        s = Clay((.14, -.22, 1.04), (.56, .10, 1.64), .0034)
        turned = math.radians(wave)
        reach = np.array((.052 * math.cos(turned) + .225 * math.sin(turned), -.045, .225 * math.cos(turned) - .052 * math.sin(turned)))
        raised = np.array(elbow[1]) + reach
        lag = math.radians(wave * .5)  # the hand bends a little further than the arm
        way = unit(reach) + np.array((.10 + math.sin(lag), 0, .15))
        arm = s.path([lerp(shoulder[1], elbow[1], .3), elbow[1], raised], (.043, .038, .027), .03)
        arm = smin(arm, hand(s, raised, way, (-.12, -1, .05), (-1, 0, 0), curl=5, spread=13, thumb_curl=4), .02)
        blush(s.skin(f"Wave {i:02}", arm, skin, 2, root), [])

    # Stethoscope around her neck
    def lay(x, z, out=.007):
        return (x, front(c, body, x, z) - out, z)

    black, steel = mat("Stethoscope", "#1b2a55", .3, coat=.6), mat("Steel", "#cfd6e4", .22, metal=1)
    tube("Stethoscope", [lay(-.052, 1.135), lay(-.066, 1.20), lay(-.078, 1.28), (-.074, -.030, 1.362), (-.040, .066, 1.385), (.040, .066, 1.385), (.074, -.030, 1.362), lay(.080, 1.28), lay(.074, 1.20), lay(.060, 1.145), lay(.040, 1.118)], .0064, black, parent=root)
    for x in (-.066, -.034):
        tube("Ear tube", [lay(-.052, 1.140), lay((x - .052) / 2, 1.115), lay(x, 1.080)], .0038, steel, parent=root)
        lathe("Ear tip", [(.001, -.008), (.0062, -.004), (.0062, .004), (.001, .008)], black, lay(x, 1.075), 12, parent=root)
    disc = lay(.030, 1.108, .008)
    lathe("Chest piece", [(.004, -.006), (.021, -.006), (.023, 0), (.019, .007), (.008, .009)], steel, disc, 32, parent=root, rotation=(math.pi / 2, 0, 0))

    # Badge with a red cross
    badge = lay(.100, 1.200, .010)
    plate("Badge", .058, .074, .008, .005, mat("Card", "#fbfcff", .3, coat=.6), .0015, root, badge, (math.radians(-4), 0, 0))
    cross("Badge cross", .034, .0125, .004, mat("Red", "#e5384a", .4, coat=.4), root, (badge[0], badge[1] - .002, badge[2] - .002), (math.radians(-4), 0, 0), .001)

    for shut in (False, True):
        head = Head(root, (0, -.012, 1.545), (4, 3, 4), skin, hair, (0, 0), "open", lash=1.25, brow=.9, shut=shut)
        head.root.name = "Head shut" if shut else "Head open"
        nurse_hair(head, hair)
    return root


def nurse_hair(head, hair):
    c = Clay((-.15, -.16, -.13), (.15, .17, .26), .0022)
    pole = (0, .045, .125)
    cap = c.ball((0, .018, .024), (.1115, .1225, .1155))
    face = c.ball((0, -.128, -.046), (.093, .092, .122))
    cap = smax(cap, -face, .012)
    cap = smax(cap, -(c.z + .085 + (c.y + .02) * .15), .02)
    cap = smax(cap, -c.ball((0, .01, -.125), (.09, .10, .075)), .02)
    for i in range(5):  # locks that lie next to each other, combed to both sides
        up, thick = i * .0125, 1 - abs(i - 2) * .12
        fringe = c.path([(.034, -.070 + up * .5, .104 + up * .55), (-.018, -.104 + up * .5, .078 + up * .9), (-.062, -.093 + up * .5, .044 + up * 1.1), (-.092, -.055 + up * .6, .004 + up), (-.101, -.026 + up * .7, -.044 + up * .5)], [r * thick for r in (.010, .0135, .0135, .011, .006)], .03)
        other = c.path([(.034, -.070 + up * .5, .104 + up * .55), (.064, -.086 + up * .5, .070 + up * .9), (.090, -.060 + up * .6, .030 + up), (.101, -.028 + up * .7, -.018 + up * .8), (.100, -.018 + up * .7, -.056 + up * .5)], [r * thick for r in (.010, .0125, .0115, .010, .006)], .03)
        cap = smin(smin(cap, fringe, .009), other, .009)
    cap = cap + strands(c, pole, 30, .0009, 5)
    bun = c.ball((0, .038, .172), (.050, .050, .046))
    x, y, z = c.local((0, .038, .172))
    swirl = np.arctan2(x, z) * 9 + np.sqrt(x * x + z * z) * 210 + c.noise(30, 8) * .7
    bun = bun + np.sin(swirl) * .0021
    c.skin("Hair", smin(cap, bun, .012), hair, 1, head.root)
    tube("Hair tie", [(.030 * math.cos(a), .036 + .030 * math.sin(a), .136 + .004 * math.sin(a)) for a in np.linspace(0, math.tau, 13)[:-1]], .0062, mat("Hair tie", "#2fd3c7", .5), closed=True, parent=head.root)


# School uniform ---------------------------------------------------------------

NECK = 1.288  # how low the open collar goes
TRIM = .0080  # half the width of the woven trim


def follow(line, *where):
    """How far every point is from a line through the given points, and how far along the line that is."""
    best, place, start = np.float32(9), np.float32(0), 0
    for a, b in zip(line, line[1:]):
        way = np.subtract(b, a).astype(np.float32)
        long = float(np.linalg.norm(way))
        t = np.clip(sum((w - np.float32(p)) * v for w, p, v in zip(where, a, way)) / long ** 2, 0, 1)
        far = np.sqrt(sum((w - np.float32(p) - v * t) ** 2 for w, p, v in zip(where, a, way)))
        place = np.where(far < best, start + t * long, place)
        best = np.minimum(best, far)
        start += long
    return best, place


def woven(n, cream):
    """The cloth of the uniform: darker at the seams, and with a row of diamonds in the colours of the school as its trim."""
    trim, along, seam = (n("Attribute", attribute_name=name).outputs["Fac"] for name in ("trim", "along", "seam"))
    cream = n.mix(seam, cream, tuple(c * s for c, s in zip(cream, (.50, .44, .38, 1))))
    part = n.math("DIVIDE", along, .019)
    tone = n.ramp(n.math("FRACT", n.math("DIVIDE", n.math("FLOOR", part), 4)), [(0, "#3f9355"), (.2, "#e8b923"), (.45, "#db7f42"), (.7, "#7a69b8")], "CONSTANT")
    wave = n.math("ABSOLUTE", n.math("SUBTRACT", n.math("MULTIPLY", n.math("FRACT", part), 2), 1))
    return n.mix(n.math("GREATER_THAN", trim, n.math("ADD", n.math("MULTIPLY", wave, .55), .03)), cream, tone)


def weave(obj, bands, seams):
    """Puts the woven trim and the seams on cloth. A band is, for every point, the distance from the middle of the trim
    and the place along it. A seam is the distance from its line."""
    trim, along, seam = np.zeros((3, len(obj.data.vertices)), np.float32)
    for across, place in bands:
        near = np.clip(1 - np.abs(across) / TRIM, 0, 1)
        along = np.where(near > trim, place, along)
        trim = np.maximum(trim, near)
    for away in seams:
        seam = np.maximum(seam, np.clip(1.4 - np.abs(away) / .0032, 0, 1))
    return note(obj, trim=trim, along=along, seam=seam)


def shirt(root, shoulder, elbow, name, seed, hem, blouse=False, lap=()):
    """The cream shirt of the school, worn over the trousers. The girls' blouse has pockets, and the woven trim on its collar
    and sleeves. lap has the thighs of somebody who sits, as (hip, knee). Returns the clay and the shape, to lay things on."""
    cloth = fabric("Uniform", CREAM, folds=.3, paint=woven)

    def body(clay):
        d = loft(clay, [(hem, .180, .136), (hem + .10, .170, .126), (hem + .20, .158, .114), (1.12, .151, .109), (1.24, .152, .108), (1.30, .138, .092), (1.342, .098, .074), (1.368, .064, .060)])
        for x, y, z in shoulder:
            d = smin(d, clay.limb((x * .4, .004, 1.318), (x, y, z), .048, .053), .05)
        if lap:
            over = smin(*(clay.limb(*thigh, .086, .078) for thigh in lap), .10)
            over = smax(smax(over, -.150 - clay.y, .004), lap[0][0][2] - .012 - clay.z, .004)
            d = smin(d, over, .05)
        return d

    def pocket(x, z):
        return smax(np.abs(np.abs(x) - .094) - .050, np.abs(z - .870 - (np.abs(x) - .094) * .12) - .052, .012)

    c = Clay((-.34, -.22, hem - .02), (.34, .22, 1.42), .0036)
    plain = body(c)
    d = smin(plain, smax(smax(plain - .0045, np.abs(c.x - .006) - .016, .002), c.y + .02), .002)  # the fold over the buttons
    if blouse:
        d = smin(d, smax(smax(plain - .0065, pocket(c.x, c.z), .002), c.y + .02), .002)
    ends = []
    for start, end in zip(shoulder, elbow):
        arm, hollow = sleeve(c, start, end, .057, .067, .64)
        d = smax(smin(d, arm, .035), -hollow, .004)
        ends.append((np.array(lerp(start, end, .64)), unit(np.subtract(end, start))))
    d = d + c.noise(15, seed, (1, 1, .6)) * .0045 + c.noise(36, seed + 1) * .0014
    slope = 1.30
    opening = smax((np.abs(c.x) * slope - (c.z - NECK)) * .61, c.y + .005, .002)
    piece = c.skin(name, smax(d, -opening, .003), cloth, 2, root)

    x, y, z = places(piece)
    back = np.where(y < 0, 0, 1)  # moves everything that is only on the front far away from the points on the back
    bands = [(np.where(z > 1.12, x - (.006 if blouse else .030), 1) + back, z)]
    seams = [np.abs(x - .006) - .0175 + back, z - hem - .022]
    if blouse:
        seams.append(pocket(x, z) + back)
        seams.append(np.where(pocket(x, z) < 0, z - .904 - (np.abs(x) - .094) * .12, 1) + back)
        beside = plain[tuple(np.rint((v - low) / c.cell).astype(int) for v, low in zip((x, y, z), c.low))] > .004
        for stop, way in ends:
            q = np.stack([x, y, z], 1) - stop
            down = q @ way
            side = unit(np.cross(way, (0, 1, 0)))
            angle = np.arctan2(q @ np.cross(way, side), q @ side)
            bands.append((np.where(beside & (x * stop[0] > 0), down + .017, 1), (angle + math.pi) * .066))
    weave(piece, bands, seams)

    # The collar lies open. It is made around the edge of the neck opening, from the front to the back.
    edge = []
    for t in np.linspace(0, .85, 7):
        px, pz = .060 * t, NECK + .060 * t * slope
        edge.append((px, front(c, plain, px, pz) - .003, pz))
    edge += [(.0635, -.018, 1.374), (.0665, .014, 1.380), (.045, .052, 1.386), (0, .068, 1.389)]
    whole = sum(math.dist(a, b) for a, b in zip(edge, edge[1:]))
    rim = [(0, 0), (.040, .062), (.098, .046), (whole, .044)]  # along the neck, and away from it

    def leaf(px, py, pz):
        """How far inside the outline of the collar a point is, and where along the outline."""
        far, place = follow(edge, np.abs(px), py, pz)
        inside, along = follow(rim, place, far)
        return np.where(far < np.interp(place, *zip(*rim)), inside, -inside), along, far

    k = Clay((-.17, -.16, 1.215), (.17, .15, 1.425), .0026)
    inside, _, far = leaf(k.x, k.y, k.z)
    flat = np.abs(body(k) - .0065 - far * .06) - .0032
    flat = smax(flat, -inside, .002)
    flat = smax(flat, np.where(k.y < -.01, (k.z - NECK - np.abs(k.x) * slope) * .61 - .001, -1), .002)
    piece = k.skin("Collar", smin(flat, far - .0068, .006), cloth, 1, root)
    inside, along, _ = leaf(*places(piece))
    weave(piece, [(inside - .0155, along)] if blouse else [], [] if blouse else [inside - .008])
    return c, plain


LACES = {"yellow": "#f7c70f", "orange": "#f06a12", "green": "#1c9447", "blue": "#1c56c0"}  # the ID lace comes in four colours, like in public/js/town.js
WEARS = {"student": "green", "waiting": "orange"}


def lace_material(name):
    """The ID lace: one colour, with small white letters."""
    material, n = new_material("Lace " + name)
    across, along = (n("Attribute", attribute_name=name).outputs["Fac"] for name in ("across", "along"))
    side = n.math("ABSOLUTE", across)
    letter = n.math("MULTIPLY", n.math("LESS_THAN", side, .45), n.math("LESS_THAN", n.math("FRACT", n.math("MULTIPLY", along, 9)), .62))
    colour = n.mix(letter, rgb(LACES[name]), rgb("#fbf8ef"))
    n("OutputMaterial", {"Surface": n("BsdfPrincipled", {"Base Color": colour, "Roughness": .6})})
    return material


def lanyard(parent, clay, shape, low, name):
    """The ID lace with its black buckle and the card, that every student wears."""
    lace = bpy_material("Lace " + name, lambda: lace_material(name))
    end, black, steel = mat("Lace end " + name, LACES[name], .6), mat("Buckle", "#15161c", .35, coat=.4), mat("Steel", "#cfd6e4", .22, metal=1)

    def lay(x, z, out):
        return (x, front(clay, shape, x, z) - out, z)

    top, wide, half = 1.336, .054, .0105
    way = unit((-wide, low - top))
    for side in (-1, 1):
        points, across, along = [], [], []
        for t in np.linspace(0, 1, 16):
            x, z = wide * (1 - t) + .003, top + (low - top) * t
            for edge in (-1, 1):
                points.append(lay(side * (x - way[1] * half * edge), z + way[0] * half * edge, .0062 + (side > 0) * .0018))
                across.append(edge)
                along.append(t)
        faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(points) - 2, 2)]
        note(mesh("Lace", points, faces, lace, parent=parent), across=across, along=along)
    y = lay(0, low, .014)[1]
    plate("Lace end", .021, .020, .002, .005, end, .0008, parent, (0, y, low - .002))
    plate("Buckle", .027, .034, .005, .010, black, .002, parent, (0, y - .003, low - .026))
    plate("Lace end", .021, .026, .002, .005, end, .0008, parent, (0, y, low - .053))
    tube("Hook", [(0, y, low - .062), (.004, y - .001, low - .070), (0, y - .002, low - .078), (-.004, y - .001, low - .070)], .0016, steel, closed=True, parent=parent)
    card = group("ID card", (0, y - .002, low - .120), parent=parent)
    plate("Card", .062, .084, .005, .003, mat("Card", "#fbfcff", .3, coat=.6), .0008, card)
    for name, width, height, x, z, colour in (("Card foot", .058, .014, 0, -.033, "#5673c9"), ("Card stripe", .009, .048, .0235, -.002, "#f6cb1c"), ("Card photo", .021, .026, -.013, .018, "#a9bfe6"), ("Card name", .030, .0035, -.008, -.004, "#5c6480"), ("Card line", .024, .0025, -.011, -.012, "#8f97b3")):
        plate(name, width, height, .001, .001, mat(name, colour, .4), 0, card, (x, -.0010, z))
    lathe("Card head", [(.0045, 0), (.0045, .001)], mat("Card head", "#7a5546", .5), (-.013, -.0012, .021), 16, parent=card, rotation=(math.pi / 2, 0, 0))
    lathe("Card seal", [(.0065, 0), (.0065, .001)], mat("Card seal", "#8d80cf", .5), (.013, -.0012, .028), 16, parent=card, rotation=(math.pi / 2, 0, 0))


# Student at the desk ------------------------------------------------------------


def student(skin_tone=("#c98659", "#bb5a45")):
    """She stands at the desk with an orange backpack. One hand rests on the desk."""
    root = group("Student")
    skin = bpy_material("Skin student", lambda: skin_material("Skin student", *skin_tone))
    hair = hair_material("Hair black", "#0b0808", "#2a1c1a", .3)
    shoulder, elbow = [(-.146, .004, 1.296), (.146, .004, 1.296)], [(-.198, -.080, 1.085), (.222, .060, 1.075)]
    c, d = shirt(root, shoulder, elbow, "Blouse", 21, .80, blouse=True)
    lanyard(root, c, d, 1.13, WEARS["student"])

    s = Clay((-.29, -.52, .78), (.29, .14, 1.52), .0036)
    wrists = [(-.158, -.300, .925), (.216, -.075, .860)]
    bare = smin(s.limb((0, .012, 1.28), (0, .010, 1.45), .050, .047), s.ball((0, -.020, 1.270), (.088, .064, .090)), .04)
    for side in (0, 1):
        bare = np.minimum(bare, s.path([lerp(shoulder[side], elbow[side], .3), elbow[side], wrists[side]], (.041, .036, .026), .03))
    bare = smin(bare, hand(s, wrists[0], (.12, -1, -.06), (0, 0, -1), (1, 0, 0), curl=6, spread=5), .02)
    bare = smin(bare, hand(s, wrists[1], (-.05, -.22, -1), (-1, 0, 0), (0, -1, 0), curl=16, spread=3), .02)
    blush(s.skin("Skin", bare, skin, 2, root), [])

    trousers("Trousers", root, [(-.078, .004, .84), (.078, .004, .84)], [(-.088, -.012, .47), (.086, .010, .47)], [(-.092, .022, .085), (.092, .030, .085)], fabric("Brown", BROWN), .90, .95)
    for x, y in ((-.092, .016), (.092, .024)):
        shoe(root, (x, y, .082), 6 if x < 0 else -6, 0, *black_leather(), "Shoe")

    head = Head(root, (0, -.014, 1.540), (3, 0, -9), skin, hair, (4, -2), "smile", lash=1.2, brow=1.0)
    c = Clay((-.16, -.16, -.46), (.16, .21, .15), .0028)
    cap = smax(c.ball((0, .018, .022), (.113, .124, .117)), -c.ball((0, -.128, -.056), (.090, .090, .120)), .012)
    cap = smax(cap, -(c.z + .10), .02)
    for side in (-1, 1):
        lock = c.path([(side * .006, -.074, .116), (side * .060, -.094, .074), (side * .095, -.056, .012), (side * .106, -.026, -.060), (side * .104, -.012, -.150)], (.014, .022, .020, .017, .008), .03)
        cap = smin(cap, lock, .022)
    fall = loft(c, [(-.43, .050, .020, 0, .118), (-.36, .078, .032, 0, .118), (-.22, .096, .042, 0, .108), (-.10, .108, .056, 0, .082), (.02, .110, .080, 0, .044), (.10, .070, .060, 0, .03)], .02)
    cap = smin(cap, fall, .03)
    side_angle = np.arctan2(c.x, -(c.y - .06))
    grooves = np.sin((side_angle + c.noise(11, 31, (1, 1, .3)) * .2) * 30) * .0016 + np.sin((side_angle + c.noise(20, 32, (1, 1, .25)) * .1) * 71) * .0007
    c.skin("Hair", cap + grooves, hair, 1, head.root)
    tube("Hair band", [(.114 * math.sin(a), .012 - .02 * math.cos(a), .024 + .1175 * math.cos(a)) for a in np.linspace(-1.35, 1.35, 13)], .0065, mat("Hair band", "#3f7cf4", .4, coat=.4), parent=head.root)
    backpack(root, c, shoulder)
    return root


def backpack(root, clay, shoulder):
    orange, dark = fabric("Backpack", ORANGE, weave=300, folds=.25), fabric("Backpack dark", "#c9481d", weave=300, folds=.2)
    c = Clay((-.19, .06, .80), (.19, .36, 1.36), .0042)
    body = smin(c.block((0, .200, 1.05), (.142, .082, .200), .07), c.ball((0, .190, 1.215), (.130, .085, .095)), .05)
    body = body + c.noise(13, 41) * .004
    seam = np.abs(np.sqrt((c.y - .205) ** 2)) - .0035
    body = smax(body, -smax(seam, -(body + .0045), .001), .002)
    c.skin("Backpack", body, orange, 2, root)
    pocket = smax(c.block((0, .268, .965), (.112, .052, .095), .042) + c.noise(16, 43) * .003, -(c.y - .20), .01)
    c.skin("Pocket", pocket, dark, 2, root)
    zip_ = mat("Zip", "#ffe1c9", .4)
    tube("Zip", [(-.095, .318, 1.015), (0, .324, 1.030), (.095, .318, 1.015)], .0040, zip_, parent=root)
    tube("Handle", [(-.035, .150, 1.300), (-.020, .165, 1.345), (.020, .165, 1.345), (.035, .150, 1.300)], .0085, dark, parent=root)
    for side in (-1, 1):
        points = [(side * .085, .130, 1.255), (side * .096, .060, 1.352), (side * .098, -.030, 1.356), (side * .104, -.092, 1.275), (side * .114, -.090, 1.160), (side * .144, -.066, 1.050), (side * .178, 0, .965), (side * .152, .105, .935), (side * .120, .140, .930)]
        tube("Strap", points, .011, dark, parent=root)


# Student on the chair ------------------------------------------------------------

def waiting(skin_tone=("#c98a60", "#bb5f4a")):
    """He sits and reads his phone. His seat is .46 m high."""
    floor = .040  # where his shoes stand. cast.py makes him bigger and puts him lower, so that he sits on the chair
    root = group("Waiting")
    skin = bpy_material("Skin waiting", lambda: skin_material("Skin waiting", *skin_tone))
    hair = hair_material("Hair dark", "#0f0a09", "#33211c", .4)
    body = group("Upper body", (0, .06, -.36), parent=root)
    body.rotation_euler.x = math.radians(4)

    shoulder, elbow = [(-.148, .004, 1.296), (.148, .004, 1.296)], [(-.205, -.075, 1.085), (.205, -.075, 1.085)]
    c, d = shirt(body, shoulder, elbow, "Polo", 51, .83, lap=[((-.080, .052, .893), (-.098, -.326, .930)), ((.080, .052, .893), (.092, -.341, .926))])
    lanyard(body, c, d, 1.13, WEARS["waiting"])
    tee = smax(d + .007, c.z - 1.343 - np.maximum(c.y, -.07) * .25, .003)
    c.skin("Tee", smax(tee, 1.24 - c.z), fabric("Tee", "#f4ecdb", folds=.15), 2, body)
    s = Clay((-.28, -.38, .98), (.28, .12, 1.50), .0034)
    wrists = [(-.066, -.262, 1.120), (.066, -.262, 1.120)]
    bare = smin(s.limb((0, .012, 1.28), (0, -.004, 1.44), .051, .049), s.ball((0, -.010, 1.285), (.078, .060, .070)), .04)
    for side, sign in ((0, -1), (1, 1)):
        bare = np.minimum(bare, s.path([lerp(shoulder[side], elbow[side], .3), elbow[side], wrists[side]], (.042, .037, .027), .03))
        bare = smin(bare, hand(s, wrists[side], (-sign * .52, -.55, .62), (-sign * .7, .3, .62), (0, .5, .8), curl=30, spread=2, thumb_curl=16), .02)
    blush(s.skin("Skin", bare, skin, 2, body), [])

    phone = group("Phone", (0, -.330, 1.205), parent=body)
    phone.rotation_euler = (math.radians(-38), 0, 0)
    plate("Phone", .078, .158, .012, .009, mat("Phone", "#0f1730", .25, coat=.8), .003, phone)
    plate("Phone screen", .068, .144, .008, .001, emission("Phone screen", "#8fc8ff", 2.6), 0, phone, (0, .0095, 0))

    head = Head(body, (0, -.030, 1.530), (17, 0, 5), skin, hair, (0, -18), "smile", lash=.8, brow=1.25, jaw=1.03, wide=(24, 36))
    c = Clay((-.15, -.17, -.12), (.15, .16, .20), .0022)
    cap = smax(c.ball((0, .018, .022), (.108, .118, .112)), -c.ball((0, -.128, -.040), (.096, .094, .122)), .008)
    cap = smax(cap, -(c.z + .040 - c.y * .30), .014)
    pick = np.random.default_rng(6)
    for row, (y, z, reach) in enumerate(((-.082, .098, 1.0), (-.055, .116, 1.0), (-.018, .128, .9), (.026, .126, .8), (.064, .106, .7))):
        for i in range(7):  # short locks, brushed up and to the side
            x = -.072 + i * .024 + (row % 2) * .010
            low = z - (x / .098) ** 2 * .052
            out = np.array((-.024 + pick.uniform(-.006, .006), -.020 * reach + pick.uniform(-.004, .004), .020 + pick.uniform(-.004, .006)))
            root_ = np.array((x + .010, y + .010, low - .012))
            cap = smin(cap, c.path([root_, root_ + out * .7, root_ + out * 1.25 + np.array((-.006, -.004, -.004))], (.0165, .0135, .0045), .01), .012)
    cap = cap + strands(c, (0, .05, .06), 30, .0009, 61, "z")
    c.skin("Hair", cap, hair, 1, head.root)

    trousers("Trousers", root, [(-.080, .050, .535), (.080, .050, .535)], [(-.098, -.330, .545), (.092, -.345, .540)], [(-.108, -.330, floor + .130), (.112, -.420, floor + .120)], fabric("Brown", BROWN), .60, .95)
    shoe(root, (-.108, -.335, floor + .082), 7, 0, *black_leather(), "Shoe")
    shoe(root, (.112, -.425, floor + .082), -9, 0, *black_leather(), "Shoe")
    return root


# Doctor --------------------------------------------------------------------------

WALK = .92  # how far he comes with two steps, in metres
STAND = .58  # the part of the time that a foot is on the ground


def stride(phase):
    """One leg of a walk, seen from the side: how far the ankle is to the front, its height, and the angle of the foot.
    phase goes from 0 to 1, and the heel lands at 0. On the ground the foot moves back at one speed, so it never slides."""
    reach, high = WALK * STAND, .082
    if phase < STAND:
        t = phase / STAND
        land, push = max(0, 1 - t / .16), max(0, (t - .60) / .40) ** 1.5
        angle = 17 * land - 40 * push
        rise = .125 * math.sin(math.radians(40 * push)) + .012 * land
        return reach * (.5 - t) + .03 * push, high + rise, angle
    t = (phase - STAND) / (1 - STAND)
    ease = t * t * (3 - 2 * t)
    rise = .125 * math.sin(math.radians(40)) * (1 - t) ** 2 + .060 * math.sin(math.pi * t) + .012 * t ** 3
    return reach * (ease - .5) + .03 * (1 - t), high + rise, -40 * (1 - t) ** 1.6 + 17 * t ** 2


def legs(root, phase, name):
    """The trousers and shoes for one moment of the walk. The empty remembers how low the body is then."""
    part = group(name, parent=root)
    low = .844 - .016 * math.cos(4 * math.pi * phase) - .86
    part["low"] = low
    thigh, shin, hip = .402, .388, (.004, .86)
    hips, knees, ankles, feet = [], [], [], []
    for side, moment in ((-1, phase), (1, (phase + .5) % 1)):
        ahead, high, angle = stride(moment)
        y, z = hip[0] - ahead, high - low
        dy, dz = y - hip[0], z - hip[1]
        long = min(math.hypot(dy, dz), thigh + shin - .002)
        bend = math.acos((thigh ** 2 + long ** 2 - shin ** 2) / (2 * thigh * long))
        way = math.atan2(-dy, -dz) + bend
        hips.append((side * .080, *hip))
        knees.append((side * .086, hip[0] - thigh * math.sin(way), hip[1] - thigh * math.cos(way)))
        ankles.append((side * .088, y, z + .010))
        feet.append((side, y, z, angle))
    trousers("Trousers", part, hips, knees, ankles, fabric("Navy dark", "#1d2a55"), .95, .98)
    for side, y, z, angle in feet:
        shoe(part, (side * .088, y + .006, z), -side * 4, angle, *black_leather(), "Shoe")
    return part


def doctor(phases=(.03,), skin_tone=("#d59a6f", "#c9705a")):
    """He walks past with a clipboard. There is one pair of legs for each moment in phases (0 to 1 is two steps)."""
    root = group("Doctor")
    skin = bpy_material("Skin doctor", lambda: skin_material("Skin doctor", *skin_tone))
    hair = hair_material("Hair grey", "#5d626e", "#b9bec9", .45)
    coat, shirt_blue = fabric("Coat", "#f1f4fb", folds=.25), fabric("Shirt blue", "#7fa8ee", folds=.1)

    shoulder, elbow = [(-.158, .004, 1.318), (.158, .004, 1.318)], [(-.215, -.045, 1.080), (.205, .070, 1.070)]
    wrists = [(-.125, -.230, 1.105), (.200, -.045, .865)]
    c = Clay((-.34, -.30, .48), (.34, .30, 1.44), .0044)
    d = loft(c, [(.50, .205, .178), (.60, .194, .164), (.75, .180, .146), (.90, .168, .130), (1.02, .158, .118), (1.15, .162, .120), (1.26, .162, .114), (1.322, .138, .092), (1.360, .094, .074), (1.386, .066, .062)], .006)
    ripple = np.sin(np.arctan2(c.x, -c.y) * 9 + c.noise(6, 72)) * np.clip((.98 - c.z) / .5, 0, 1) * .011
    d = d + ripple
    arms = None
    for side in (0, 1):
        d = smin(d, c.limb((shoulder[side][0] * .4, .004, 1.336), shoulder[side], .050, .058), .05)
        arm = smin(c.limb(shoulder[side], elbow[side], .058, .050), c.limb(elbow[side], wrists[side], .050, .043), .03)
        way = unit(np.array(wrists[side]) - np.array(elbow[side]))
        arm = smax(arm, c.plane(np.array(wrists[side]) - way * .012, way), .005)
        arms = arm if arms is None else np.minimum(arms, arm)
    whole = d
    opening = smax((np.abs(c.x) - .020 - np.maximum(c.z - 1.06, 0) * .18 - np.maximum(.80 - c.z, 0) * .26) * .9, c.y + .02, .004)
    d = smax(d, -opening, .006)
    d = smax(d, -smax(whole + .016, c.z - .92, .01), .004)
    folds = c.noise(13, 73, (1, 1, .5)) * .0050 + c.noise(32, 74) * .0015
    c.skin("Coat", smin(d, arms, .022) + folds, coat, 2, root)
    chest = loft(c, [(.88, .150, .110), (1.02, .142, .103), (1.15, .146, .106), (1.26, .146, .100), (1.33, .110, .080), (1.392, .058, .056)], .006)
    c.skin("Shirt", chest, shirt_blue, 2, root)
    tie = mat("Tie", "#1f3f9f", .6)
    y = [front(c, chest, 0, z) - .006 for z in (1.345, 1.20, 1.02)]
    mesh("Tie", [(-.013, y[0], 1.35), (.013, y[0], 1.35), (.024, y[1], 1.18), (.026, y[2], 1.03), (0, y[2], .985), (-.026, y[2], 1.03), (-.024, y[1], 1.18)], [(0, 1, 2, 3, 4, 5, 6)], tie, parent=root)
    for side in (-1, 1):
        flap = []
        for x, z in ((.026, 1.362), (.078, 1.335), (.092, 1.255), (.034, 1.075)):
            flap.append((side * x, front(c, whole, side * x, min(z, 1.345)) - (.006 if z > 1.1 else .003), z))
        lapel = mesh("Lapel", flap, [(0, 1, 2, 3) if side > 0 else (3, 2, 1, 0)], coat, parent=root)
        thick = lapel.modifiers.new("Solid", "SOLIDIFY")
        thick.thickness, thick.offset = .006, 0
        subdivide(lapel, 1)
    pocket = (-.088, front(c, whole, -.088, 1.13) - .003, 1.13)
    plate("Pocket", .070, .078, .006, .005, coat, .002, root, pocket)
    for i, colour in enumerate(("#e5384a", "#2563eb")):
        rod("Pen", (pocket[0] - .012 + i * .018, pocket[1] - .001, 1.13), (pocket[0] - .012 + i * .018, pocket[1] - .001, 1.186), .0042, mat("Pen " + colour, colour, .3, coat=.5), parent=root)

    s = Clay((-.25, -.40, .70), (.29, .12, 1.52), .0036)
    bare = s.limb((0, .012, 1.32), (0, .008, 1.47), .052, .050)
    bare = np.minimum(bare, hand(s, wrists[0], (.75, -.62, .10), (.30, .60, .70), (-.2, .2, 1), curl=30, spread=2, thumb_curl=18))
    bare = np.minimum(bare, hand(s, wrists[1], (-.02, -.18, -1), (-1, 0, 0), (0, -1, 0), curl=16, spread=3))
    blush(s.skin("Skin", bare, skin, 2, root), [])

    board = group("Clipboard", (-.022, -.345, 1.185), parent=root)
    board.rotation_euler = (math.radians(-14), math.radians(6), math.radians(8))
    plate("Board", .215, .300, .014, .009, mat("Board", "#e8863a", .5, bump=(60, .1)), .003, board)
    for i in range(3):
        plate("Paper", .190, .262, .004, .0016, mat("Paper", "#fbfbf8", .8), 0, board, (.001 * i, .0098 + i * .0018, -.010 + .001 * i))
        plate("Paper front", .190, .262, .004, .0016, mat("Paper", "#fbfbf8", .8), 0, board, (.001 * i, -.0025 - i * .0018, -.010))
    plate("Clip", .088, .030, .008, .016, mat("Steel", "#cfd6e4", .22, metal=1), .003, board, (0, -.012, .138))

    for i, phase in enumerate(phases):
        legs(root, phase, f"Legs {i:02}")

    head = Head(root, (0, -.018, 1.560), (3, 0, -6), skin, hair, (0, -2), "smile", lash=.7, brow=1.45, jaw=1.06)
    k = Clay((-.15, -.17, -.12), (.15, .16, .19), .0022)
    cap = smax(k.ball((0, .018, .022), (.111, .121, .113)), -k.ball((0, -.126, -.052), (.094, .094, .122)), .010)
    cap = smax(cap, -(k.z + .064 - k.y * .16), .018)
    sweep = k.path([(.050, -.052, .122), (.000, -.092, .122), (-.050, -.092, .100), (-.090, -.052, .060)], (.024, .032, .029, .016), .03)
    crown = k.path([(.060, .020, .108), (.0, .000, .128), (-.060, .010, .104)], (.030, .036, .030), .03)
    cap = smin(smin(cap, sweep, .024), crown, .03)
    cap = cap + np.sin((k.y * 1.0 + k.z * .25 + k.noise(16, 81) * .012) * 260) * .0011 + k.noise(42, 82) * .0012
    k.skin("Hair", cap, hair, 1, head.root)
    glasses(head)
    return root


def glasses(head):
    frame = mat("Frame", "#1a2140", .25, coat=.8)
    for side in (-1, 1):
        middle = (side * .0415, -.1125, -.005)
        ring = [(middle[0] + .0305 * math.cos(a), middle[1] + abs(math.cos(a)) * .002, middle[2] + .0265 * math.sin(a)) for a in np.linspace(0, math.tau, 17)[:-1]]
        tube("Glasses", ring, .0024, frame, closed=True, parent=head.root)
        tube("Glasses arm", [(side * .0715, -.110, .002), (side * .102, -.070, .003), (side * .108, .010, -.002)], .0022, frame, parent=head.root)
    tube("Glasses bridge", [(-.0115, -.1135, .001), (0, -.1165, .004), (.0115, -.1135, .001)], .0022, frame, parent=head.root)
