"""What only somebody inside the clinic can see: the end of the room, the desk from behind, the school across the path and
the rest of the coast. The picture on the login page shows none of it. pov.py adds it for the 360° pictures."""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

import clinic
import people
from clinic import BACK, CEILING, RIGHT, frame, leaf_material, tiles
from far import LOOKS, SEA, hazy
from lib import FONT_BOLD, box, cross, emission, fabric, group, lamp, lathe, mat, mesh, new_material, plate, rgb, rod, text, tube

END = 9.40  # the wall that closes the room on the right
LAWN = -.12  # how high the ground is in front of the clinic
DOOR, HALF = 2.10, .43  # the door in that wall: its middle, and half as wide as it is
HINGE = (END + .115, DOOR - HALF)  # it turns around the far side of the wall, into the storage room
STORE = (END + .10, .064, RIGHT - .064, BACK - .012)  # the walls of the storage room: left, front, right and back
LEAF = {"Door leaf", "Door window frame", "Door window", "Door plate", "Door handle"}  # what turns when it opens
SHELF, BOARDS = .36, (.94, 1.365, 1.79, 2.215)  # how deep the shelves of the storage room are, and how high their boards


def made(build, *values):
    """Everything that a function adds to the scene."""
    before = set(bpy.data.objects)
    build(*values)
    bpy.context.view_layer.update()
    return [obj for obj in bpy.data.objects if obj not in before]


def again(things, place, turn=0, scale=1, foot=(0, 0, 0)):
    """The same things once more in another place. They share their shapes, so a row of trees needs the memory of one."""
    move = Matrix.Translation(place) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(scale, 4) @ Matrix.Translation(-Vector(foot))
    for thing in things:
        copy = thing.copy()
        bpy.context.scene.collection.objects.link(copy)
        world = move @ thing.matrix_world
        copy.parent = None
        copy.matrix_world = world


# The clinic -----------------------------------------------------------------------

def room():
    """The right end: a wall with the door of the storage room."""
    white, wall = frame(), mat("Room wall", "#e6ecfb", .55)
    box("End wall", (END, -.03, 0), (END + .10, BACK, CEILING), wall, 0)
    box("End band", (END - .014, 1.25, .93), (END, BACK, 1.03), mat("Low wall", "#4c79e4"), .003)
    box("Skirting", (END - .016, 1.25, 0), (END, BACK, .09), white, .004)
    box("End post", (END - .03, -.045, 0), (END + .13, .05, CEILING), white, .008)
    box("Room front", (END + .10, -.03, 0), (RIGHT, .06, CEILING), wall, 0)

    door = group("Door", (END, 2.10, 0), -90)
    for x in (-.50, .43):
        box("Door frame", (x, -.034, 0), (x + .07, .02, 2.078), white, .006, parent=door)
    box("Door frame", (-.50, -.034, 2.08), (.50, .02, 2.15), white, .006, parent=door)
    box("Door leaf", (-.43, -.020, .012), (.43, .015, 2.08), mat("Door", "#7ea2f0", .42, coat=.2), .004, parent=door)
    plate("Door window frame", .27, .74, .03, .012, white, .003, door, (.12, -.026, 1.52))
    plate("Door window", .22, .69, .02, .006, mat("Door glass", "#cfe2ff", .12, coat=1, emit="#fff1d6", glow=.35), 0, door, (.12, -.029, 1.52))
    plate("Door plate", .05, .17, .015, .012, mat("Steel", "#cfd6e4", .22, metal=1), .003, door, (-.355, -.030, 1.02))
    tube("Door handle", [(-.355, -.03, 1.05), (-.355, -.085, 1.05), (-.330, -.090, 1.05), (-.225, -.090, 1.05)], .010, mat("Steel", "#cfd6e4"), parent=door)
    plate("Door sign", .70, .155, .025, .014, mat("Brand", "#1f5cf0"), .004, door, (0, -.022, 2.31))
    text("Door name", "Storage room", .082, .002, mat("Cross white", "#ffffff"), (0, -.026, 2.309), align="CENTER", round=0, parent=door)


def storage(lights, near):
    """The room behind the door, where the medicines are. Only the clinic that you can walk through has it, because elsewhere the door is shut.
    The page puts the medicines on the shelves (public/js/store.js). Returns the places for them: the middle of each one in the world,
    the direction in which it faces, and how wide, deep and high it is."""
    white, wall, steel = frame(), mat("Room wall", "#e6ecfb", .55), mat("Steel", "#cfd6e4", .22, metal=1)
    west, south, east, north = STORE

    # What went on behind the wall as one long piece now ends inside it, and the wall gets an opening. walk_finish.py does the same with the shapes of walk.py.
    for obj in list(bpy.data.objects):
        name = obj.name.split(".")[0]
        if name in ("End wall", "End band", "Skirting") and min(v.co.x for v in obj.data.vertices) > END - .1 or name == "Joint" and obj.data.vertices[0].co.x > END:
            bpy.data.objects.remove(obj)
        elif name in ("Desk front", "Desk foot", "Desk stripe", "Counter", "Foot light", "Slats") and max(v.co.x for v in obj.data.vertices) > END:
            shape = bmesh.new()
            shape.from_mesh(obj.data)
            bmesh.ops.bisect_plane(shape, geom=[*shape.verts, *shape.edges, *shape.faces], plane_co=(END + .05, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
            shape.to_mesh(obj.data)
            shape.free()
    if lights:  # the light under the counter ends there too
        long = bpy.data.objects["Counter light"]
        long.data.energy *= (END - 3.35) / long.data.size
        long.location.x, long.data.size = (3.30 + END - .05) / 2, END - 3.35
    low, high = DOOR - HALF - .04, DOOR + HALF + .04
    walls = [box("End wall", (END, *a), (west, *b), wall, 0) for a, b in (((-.03, 0), (low, CEILING)), ((high, 0), (BACK, CEILING)), ((low, 2.10), (high, CEILING)))]
    for a, b in ((1.25, DOOR - .50), (DOOR + .50, BACK)):
        box("End band", (END - .014, a, .93), (END, b, 1.03), mat("Low wall", "#4c79e4"), .003)
        box("Skirting", (END - .016, a, 0), (END, b, .09), white, .004)
    walls.append(box("Store wall", (west, north, 0), (east, BACK, CEILING), wall, 0))
    walls.append(box("Store wall", (west, .05, 0), (east, south, CEILING), wall, 0))
    walls.append(box("Store wall", (east, .05, 0), (east + .02, BACK, CEILING), wall, 0))
    box("Store floor", (END + .05, south, -.004), (east, north, .001), bpy.data.materials["Floor"], 0)
    box("Store ceiling", (west, south, CEILING - .002), (east, north, CEILING), bpy.data.materials["Ceiling"], 0)
    box("Skirting", (west, high + .03, 0), (west + .014, north, .09), white, .004)
    box("Skirting", (west, south, 0), (west + .014, low - .03, .09), white, .004)

    # The door from behind. Its front and its frame are in room().
    door = bpy.data.objects["Door"]
    for x in (-.50, .43):
        box("Door frame", (x, .021, 0), (x + .07, .116, 2.078), white, .006, parent=door)
    box("Door frame", (-.50, .021, 2.08), (.50, .116, 2.15), white, .006, parent=door)
    for x in (-.4305, .4295):  # the inner side of the frame, which only shows when the door is open
        box("Door lining", (x, -.034, 0), (x + .001, .116, 2.08), white, 0, parent=door)
    box("Door lining", (-.43, -.034, 2.0795), (.43, .116, 2.0805), white, 0, parent=door)
    box("Threshold", (END - .012, DOOR - HALF, 0), (west + .012, DOOR + HALF, .006), steel, .002)
    back = group("Door back", (0, 0, 0), 180, parent=door)
    plate("Door window frame", .27, .74, .03, .006, white, .003, back, (-.12, -.021, 1.52))
    plate("Door window", .22, .69, .02, .003, bpy.data.materials["Door glass"], 0, back, (-.12, -.023, 1.52))
    plate("Door plate", .05, .17, .015, .010, steel, .003, back, (.355, -.025, 1.02))
    tube("Door handle", [(.355, -.025, 1.05), (.355, -.075, 1.05), (.330, -.080, 1.05), (.225, -.080, 1.05)], .010, steel, parent=back)

    # Two flat lamps
    power = .5 + .5 * lights  # it has no windows, so it needs its lamps in the daytime too
    bulb = emission("Panel", "#fff6e6", 3.2 * power)
    for x in PANELS:
        box("Panel frame", (x - .17, .93, CEILING - .022), (x + .17, 2.17, CEILING), white, .004)
        box("Panel", (x - .15, .95, CEILING - .025), (x + .15, 2.15, CEILING - .021), bulb, 0).visible_diffuse = False
        lamp("Store lamp", "AREA", (x, 1.55, CEILING - .035), "#ffe6c2", 20 * power, (x, 1.55, 0), .30, shape="RECTANGLE", size_y=1.2)

    places, pick = [], random.Random(12)
    for corner, turn, wide in (((west + .48, north - SHELF, 0), 0, east - SHELF - .04 - west - .48), ((east - SHELF, north - SHELF - .04, 0), -90, north - south - 2 * SHELF - .08), ((east - SHELF - .04, south + SHELF, 0), 180, east - SHELF - .04 - west - .48)):
        places += cupboard(group("Cupboard", corner, turn), wide, power, pick)

    # The soft light in front of the clinic must not come through its walls
    fill, blocks = bpy.data.objects["Fill"], bpy.data.collections.new("Blocks")
    for obj in (*near.objects, *walls, *(o for o in bpy.data.objects if o.name.split(".")[0] in ("Room front", "Room side"))):
        blocks.objects.link(obj)
    fill.light_linking.blocker_collection = blocks
    return places


PANELS = (END + 1.05, END + 2.10)  # the lamps in the storage room. store.js mirrors them in shiny things.


def cupboard(root, wide, power, pick, bays=3):
    """Drawers below and open shelves above, as wide as a wall. Its front is at y = 0. Returns its places for medicines."""
    white, blue, steel = frame(), mat("Drawer", "#5b86ea", .4, coat=.2), mat("Steel", "#cfd6e4", .22, metal=1)
    first, each, top = BOARDS[0], wide / bays, BOARDS[-1]
    box("Cupboard", (0, .02, .10), (wide, SHELF, first - .035), white, 0, parent=root)
    box("Cupboard foot", (0, .05, 0), (wide, SHELF, .10), mat("Foot", "#27417f", .5), 0, parent=root)
    box("Cupboard top", (-.036, -.014, first - .034), (wide + .036, SHELF, first), mat("Counter", "#fafcff", .18, coat=.5), .008, parent=root)
    box("Cupboard back", (0, SHELF - .015, first), (wide, SHELF, top), mat("Shelf back", "#2d55bd", .6), 0, parent=root)
    for z in BOARDS[1:]:
        box("Cupboard board", (-.016, .004, z - .028), (wide + .016, SHELF - .001, z), white, .004, parent=root)
    for i in range(bays + 1):
        box("Cupboard side", (each * i - .016, 0, first), (each * i + .016, SHELF - .002, top + .004), white, .004, parent=root)
    for x in (-.036, wide + .016):  # the corner between two cupboards
        box("Cupboard corner", (x, .002, 0), (x + .020, SHELF, top + .004), white, 0, parent=root)
    for i in range(bays):
        for low, high in ((.115, .375), (.385, .645), (.655, .895)):
            box("Cupboard drawer", (each * i + .008, 0, low), (each * (i + 1) - .008, .02, high), blue, .005, parent=root)
            middle, z = each * (i + .5), high - .06
            tube("Drawer handle", [(middle - .08, .002, z), (middle - .08, -.026, z), (middle + .08, -.026, z), (middle + .08, .002, z)], .006, steel, parent=root)
    strip = emission("Cupboard light", "#fff3de", 5.5 * power)
    for z in BOARDS[1:]:
        box("Cupboard light", (.03, .014, z - .034), (wide - .03, .026, z - .028), strip, 0, parent=root)
        lamp("Cupboard glow", "AREA", (wide / 2, .03, z - .04), "#ffe6c2", 2.2 * power, None, wide - .1, root, shape="RECTANGLE", size_y=.02)

    # Boxes that are not unpacked yet, up to the ceiling
    x = .05
    while x < wide - .30:
        w, d, h = pick.uniform(.24, .40), pick.uniform(.24, .31), pick.uniform(.17, .30)
        carton = group("Carton", (x + w / 2, SHELF / 2 + .01, top), pick.uniform(-3, 3), parent=root)
        box("Carton", (-w / 2, -d / 2, 0), (w / 2, d / 2, h), mat("Carton", "#d2a679", .8), .004, parent=carton)
        box("Carton tape", (-.025, -d / 2 - .001, h * .55), (.025, d / 2 + .001, h + .001), mat("Carton tape", "#e9cfa8", .5), 0, parent=carton)
        box("Carton label", (-w * .38, -d / 2 - .0015, h * .18), (-w * .38 + .09, -d / 2, h * .18 + .06), mat("Label white", "#fff8ee", .6), 0, parent=carton)
        cross("Carton cross", .034, .011, .001, mat("Red", "#e5384a", .4, coat=.4), carton, (-w * .38 + .045, -d / 2 - .0026, h * .18 + .03), round=0)
        x += w + pick.uniform(.02, .12)

    bpy.context.view_layer.update()
    turn = math.degrees(root.matrix_world.to_euler().z)
    return [dict(at=[round(c, 4) for c in root.matrix_world @ Vector((each * (i + .5), SHELF / 2, z))], turn=round(turn), size=[round(each - .036, 4), SHELF - .03, round(above - .036 - z, 4)])
            for i in range(bays) for z, above in reversed(list(zip(BOARDS, BOARDS[1:])))]


def behind_the_desk():
    """What the nurse has on her side: drawers, a shelf with files, a chair and a laptop. Both screens show the queue."""
    white, blue, steel = mat("Desk", "#e9effd"), mat("Drawer", "#5b86ea", .4, coat=.2), mat("Steel", "#cfd6e4", .22, metal=1)
    for x in (5.02, 5.66, 6.90, 8.10):
        box("Desk side", (x, .54, .02), (x + .035, 1.17, .895), white, .004)
    for i, (low, high) in enumerate(((.05, .40), (.41, .65), (.66, .885))):
        box("Drawer", (5.06, .60, low), (5.655, 1.175, high), blue, .006)
        tube("Drawer handle", [(5.26, 1.17, high - .06), (5.26, 1.200, high - .06), (5.455, 1.200, high - .06), (5.455, 1.17, high - .06)], .006, steel)
    box("Desk shelf", (5.69, .56, .44), (6.90, 1.12, .465), white, .003)
    pick = random.Random(4)
    for x, z, kind in ((5.82, .465, "files"), (5.97, .465, "files"), (6.20, .465, "aid"), (6.47, .465, "files"), (6.70, .465, "mint"), (5.88, .03, "aid"), (6.15, .03, "files"), (6.31, .03, "files"), (6.60, .03, "aid")):
        clinic.MEDICINE[kind]((x, .93, z), pick)
    laptop((4.37, 1.00, .95), 176)
    screen = group("Queue", (0, -.0045, .255), parent=bpy.data.objects["Monitor"])
    screen.rotation_euler.x = math.radians(-5)
    page(screen, 1.80)
    chair((5.05, 2.12, 0), 205)


def laptop(place, turn):
    """The nurse's own screen. It opens to -y of its group."""
    root = group("Laptop", place, turn)
    shell, dark = mat("Laptop", "#c9d2e6", .3, metal=.7), mat("Keys", "#1b2546", .5)
    box("Laptop base", (-.170, -.120, .004), (.170, .115, .018), shell, .004, parent=root)
    box("Keys", (-.150, -.045, .0175), (.150, .085, .0195), dark, .001, 1, root)
    box("Touch", (-.050, -.110, .0175), (.050, -.055, .0190), mat("Touch", "#aab6d2", .3), .001, 1, root)
    lid = group("Lid", (0, .112, .018), parent=root)
    lid.rotation_euler.x = math.radians(-22)
    plate("Lid", .340, .226, .010, .007, shell, .002, lid, (0, .001, .113))
    page(group("Queue", (0, 0, .114), parent=lid))
    lamp("Laptop light", "AREA", (0, -.03, .11), "#bcd0ff", .5, (0, -.5, .15), .2, parent=root)


def page(root, scale=1):
    """MediQueue with the people who wait, .32 m wide and .204 m high around the middle of its group."""
    root.scale = (scale,) * 3
    white, ink, soft = (emission(name, colour, 1.0) for name, colour in (("Page", "#eef3ff"), ("Ink", "#1b2c63"), ("Soft", "#c9d6f6")))
    brand, green, amber = (emission(name, colour, 1.0) for name, colour in (("Page blue", "#2563eb"), ("Page green", "#1fa971"), ("Page amber", "#f2a33a")))

    def part(name, x0, x1, z0, z1, colour, lift):
        box(name, (x0, -.0012 - lift * .0004, z0 - .114), (x1, -.0008 - lift * .0004, z1 - .114), colour, 0, 1, root)

    def words(what, x, z, size, colour, align="LEFT"):
        text("Page text", what, size, 0, colour, (x, -.0032, z - .114), align=align, round=0, font=FONT_BOLD, parent=root)

    part("Page", -.160, .160, .012, .216, white, 0)
    part("Page top", -.160, .160, .190, .216, brand, 1)
    cross("Page cross", .014, .005, .0002, white, root, (-.146, -.0024, .203 - .114), round=0)
    words("MediQueue", -.134, .2025, .0150, white)
    part("Page card", -.150, -.052, .030, .178, brand, 1)
    words("Now serving", -.101, .160, .0125, white, "CENTER")
    words("12", -.101, .108, .0640, white, "CENTER")
    words("Student", -.101, .053, .0125, white, "CENTER")
    words("Next in the queue", -.040, .170, .0125, ink)
    for i, (number, state, colour) in enumerate((("13", "Waiting", amber), ("14", "Waiting", amber), ("15", "Booked", green), ("16", "Booked", green))):
        z = .1385 - i * .032
        part("Page row", -.040, .150, z - .0125, z + .0125, soft, 1)
        words(number, -.030, z, .0165, ink)
        part("Page line", .000, .062, z - .003, z + .003, ink, 2)
        part("Page pill", .086, .144, z - .0085, z + .0085, colour, 2)
        words(state, .115, z, .0105, white, "CENTER")


def chair(place, turn):
    root = group("Office chair", place, turn)
    seat, dark, steel = mat("Seat", "#3f6fe6"), mat("Chair dark", "#1b2546", .5), mat("Chrome", "#dfe6f5")
    box("Seat", (-.24, -.24, .47), (.24, .23, .545), seat, .035, 6, root)
    back = box("Chair back", (-.215, -.028, -.25), (.215, .028, .25), seat, .027, 6, root)
    back.location, back.rotation_euler = (0, .265, .83), (math.radians(-8), 0, 0)
    tube("Chair arm", [(0, .10, .46), (0, .28, .47), (0, .315, .62), (0, .295, .78)], .018, dark, parent=root)
    rod("Gas lift", (0, 0, .10), (0, 0, .47), .026, steel, parent=root)
    for i in range(5):
        a = math.tau * i / 5 + .3
        end = (math.cos(a) * .29, math.sin(a) * .29)
        rod("Star", (0, 0, .125), (*end, .085), .022, dark, .014, parent=root)
        wheel = lathe("Wheel", [(.030, -.012), (.034, -.008), (.034, .008), (.030, .012)], dark, (*end, .034), 20, parent=root, rotation=(math.pi / 2, 0, a))
        wheel.data.shade_smooth()


def nurse_legs(root):
    """In the picture on the login page the desk hides them."""
    scrubs = fabric("Scrubs", "#16a79f", folds=.3)
    people.trousers("Scrub trousers", root, [(-.078, .004, .84), (.078, .004, .84)], [(-.088, -.010, .46), (.088, -.004, .46)], [(-.092, .022, .080), (.094, .026, .080)], scrubs, .90, .97)
    white = mat("Shoe white", "#f4f6fb", .35, coat=.3), mat("Sole white", "#cfd9ee", .6)
    for x, y in ((-.092, .016), (.094, .020)):
        people.shoe(root, (x, y, .082), 7 if x > 0 else -7, 0, *white, "Shoe")


def doctor_close(root):
    """What you see of him when he stands in front of you: he has only legs for walking, and nothing is on his paper."""
    for part in root.children_recursive:
        if part.name.startswith("Legs"):
            for piece in part.children_recursive:
                piece.hide_render = True
    board = next(part for part in root.children_recursive if part.name.startswith("Clipboard"))
    blue, grey = mat("Form blue", "#2f63d8", .6), mat("Form grey", "#9aa7c4", .7)
    cross("Form cross", .026, .009, .0006, blue, board, (-.072, -.0088, .092), round=0)
    for x, z, wide, high, colour in ((.012, .096, .110, .010, blue), (-.004, .080, .078, .005, grey)):
        plate("Form line", wide, high, .001, .0006, colour, 0, board, (x, -.0088, z))
    for i in range(6):
        z = .050 - i * .029
        plate("Form line", .046, .0055, .001, .0006, blue, 0, board, (-.061, -.0088, z))
        plate("Form line", .098 - (i % 3) * .018, .0045, .001, .0006, grey, 0, board, (.026 - (i % 3) * .009, -.0088, z))
    people.trousers("Trousers", root, [(-.080, .004, .86), (.080, .004, .86)], [(-.090, -.008, .47), (.092, -.004, .47)], [(-.096, .012, .092), (.100, .022, .092)], fabric("Navy dark", "#1d2a55"), .95, .98)
    for x, y in ((-.096, .006), (.100, .016)):
        people.shoe(root, (x, y, .082), 10 if x > 0 else -10, 0, *people.black_leather(), "Shoe")


# Plants ----------------------------------------------------------------------------

def leaves(name, spots, ways, size, material, pick):
    """One mesh of many small folded leaves. spots are the places where they grow, and ways the directions in which they point."""
    count = len(spots)
    ways = ways / np.linalg.norm(ways, axis=1, keepdims=True)
    side = np.cross(ways, pick.normal(0, 1, (count, 3)))
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, ways)
    long = (pick.uniform(.7, 1.2, count) * size)[:, None]
    middle = spots + ways * long * .45 + up * long * .10
    vertices = np.stack([spots, middle - side * long * .27, spots + ways * long, middle + side * long * .27], 1).reshape(-1, 3)
    first = np.arange(count)[:, None] * 4
    return mesh(name, vertices, np.concatenate([first + np.array([[0, 1, 2]]), first + np.array([[0, 2, 3]])]), material, smooth=False)


def ball_of_leaves(pick, count):
    ways = pick.normal(0, 1, (count, 3))
    return ways / np.linalg.norm(ways, axis=1, keepdims=True)


def tree(seed, light, dark, size=.19):
    """A round tree, about 6 m high, around (0, 0)."""
    pick = np.random.default_rng(seed)
    bark = mat("Bark", "#6b5140", .9, bump=(14, .9), vary=.35)
    tube("Tree trunk", [(0, 0, -.1), (.05, .02, 1.0), (-.04, .05, 2.0), (.02, 0, 2.9)], 1.0, bark, radii=[.24, .155, .125, .10], sides=6)
    spots, ways = [], []
    for i in range(17):
        a, far = i * 2.399, (.35 + .65 * (i / 17) ** .6) * 1.75
        middle = np.array((math.cos(a) * far, math.sin(a) * far, 4.35 - .55 * far + pick.uniform(-.25, .85)))
        r = pick.uniform(.72, 1.10)
        if i % 3 == 0:
            tube("Branch", [(0, 0, 2.3 + .04 * i), tuple(middle * (.45, .45, .5) + np.array((0, 0, 1.25))), tuple(middle)], .055, bark, radii=[1.2, .8, .3], sides=4)
        out = ball_of_leaves(pick, int(1050 * r * r))
        spots.append(middle + out * r * (1, 1, .80) * pick.uniform(.70, 1.03, (len(out), 1)))
        ways.append(out + pick.normal(0, .45, out.shape) + (0, 0, -.30))
    leaves("Crown", np.concatenate(spots), np.concatenate(ways), size, leaf_material("Tree " + light, light, dark, .45), pick)


def hedge():
    """Three metres of hedge with flowers, around (0, 0)."""
    pick = np.random.default_rng(17)
    box("Hedge inside", (-1.38, -.26, 0), (1.38, .26, .78), mat("Hedge inside", "#0d2f1f", .95), .10)
    count = 11000
    a = pick.uniform(-.35, math.pi + .35, count)  # half a tube: up one side and down the other
    x, r = pick.uniform(-1.5, 1.5, count), pick.uniform(.88, 1.06, count)
    y, z = np.cos(a) * .36 * r, np.maximum(np.sin(a), 0) ** .55 * .36 * r + .52
    z = np.where(np.sin(a) < .75, z * pick.uniform(.06, 1, count) ** .75, z)
    z = z + .035 * np.sin(x * 3.1) + .025 * np.sin(x * 7.3 + 1)
    out = np.stack([pick.normal(0, .5, count), np.cos(a), np.sin(a) + .4], 1)
    ends = pick.uniform(0, 1, count) < .16  # and some at both ends
    x = np.where(ends, np.sign(x) * pick.uniform(1.36, 1.52, count), x)
    y, z = np.where(ends, y * pick.uniform(0, 1, count), y), np.where(ends, z * pick.uniform(.1, 1, count), z)
    out[ends] = np.stack([np.sign(x) * 1.2, y * 1.5, np.full(count, .4)], 1)[ends]
    leaves("Hedge leaves", np.stack([x, y, z], 1), out + pick.normal(0, .35, out.shape), .085, leaf_material("Hedge", "#4bb364", "#176238", .42), pick)
    few = pick.choice(np.flatnonzero(z > .45), 130, replace=False)
    leaves("Hedge flowers", np.stack([x, y, z], 1)[few] * (1, 1.08, 1.03), out[few] + pick.normal(0, .3, (130, 3)), .075, mat("Bougainvillea", "#f0508c", .6, sss=.2), pick)


# In front of the clinic -------------------------------------------------------------

def lamp_post(place, lights):
    root = group("Lamp post", place)
    dark = mat("Post dark", "#2b3a66", .4, coat=.3)
    lathe("Post foot", [(.11, 0), (.11, .06), (.07, .12), (.05, .40), (.045, .42)], dark, sides=24, parent=root)
    rod("Post", (0, 0, .40), (0, 0, 3.05), .038, dark, .030, parent=root)
    lathe("Post top", [(.030, 3.02), (.075, 3.06), (.080, 3.10), (.05, 3.12)], dark, sides=24, parent=root)
    ball = lathe("Globe", [(.004, 3.08)] + [(.165 * math.sin(a), 3.26 - .165 * math.cos(a)) for a in np.linspace(.35, 2.95, 14)] + [(.004, 3.425)], emission("Globe", "#ffe2ad", .9 + 9 * lights), sides=32, parent=root)
    ball.data.shade_smooth()
    if lights > .6:
        ball.visible_shadow = ball.visible_diffuse = False
        lamp("Post light", "POINT", (0, 0, 3.26), "#ffc982", 150 * lights, size=.16, parent=root)


def bench(place, turn):
    root = group("Bench", place, turn)
    wood, dark = mat("Bench wood", "#b87a48", .55, bump=(40, .3), vary=.25), mat("Post dark", "#2b3a66")
    for i in range(4):
        box("Slat", (-.80, -.24 + i * .115, .43), (.80, -.145 + i * .115, .462), wood, .008, parent=root)
    for z in (.60, .74):
        slat = box("Slat", (-.80, -.016, -.05), (.80, .016, .05), wood, .008, parent=root)
        slat.location, slat.rotation_euler.x = (0, .245 + (z - .6) * .2, z), math.radians(-12)
    for x in (-.62, .62):
        tube("Bench leg", [(x, -.22, .01), (x, -.20, .42), (x, .20, .42), (x, .29, .82)], .020, dark, parent=root, straight=True)
        rod("Bench leg", (x, .19, .42), (x, .24, .01), .020, dark, parent=root)


def school(lights, night, front=-31.0):
    """The school on the other side of the lawn, like the real one: three floors in warm cream, with a block of dark windows in the
    middle, open corridors on both sides, and a flat roof with a wall around it."""
    wall, white = mat("School wall", "#f8d8b0", .8), mat("School white", "#fff0d8", .7)
    bar, door, metal = mat("School frame", "#3b2a22", .5), mat("School door", "#6f4a34", .55), mat("School metal", "#e8ebf0", .5)
    pane = mat("School window", "#2a2f3a", .12, coat=.6)
    shine = emission("School lit", "#ffcf8a", 1.5 * lights) if night else pane
    lit = emission("Corridor lamp", "#fff0d0", 14 * lights) if night else white
    pick, tall, wide = random.Random(8), 3.35, .21
    roof = LAWN + tall * 3

    def block(name, low, high, material):
        """A box with hard edges."""
        box(name, low, high, material, 0).data.shade_flat()

    def window(x0, x1, z0, z1, y, parts, share=.6):
        """Dark panes in a dark frame, with a sill below."""
        on = shine if pick.random() < share else pane
        block("School window", (x0, y, z0), (x1, y + .04, z1), on)
        for x in np.linspace(x0, x1, parts + 1):
            block("School bar", (x - .035, y + .02, z0), (x + .035, y + .09, z1), bar)
        for z in (z0, z0 + (z1 - z0) * .70, z1):
            block("School bar", (x0 - .035, y + .02, z - .03), (x1 + .035, y + .08, z + .03), bar)
        block("School sill", (x0 - .12, y, z0 - .13), (x1 + .12, y + .16, z0 - .03), white)

    def top(x0, x1, y0, y1, high=.95, over=.32):
        """The edge of the flat roof: a slab that stands out, the low wall on it and its cover."""
        block("School roof", (x0 - over, y0, roof - .12), (x1 + over, y1 + over, roof + .16), white)
        block("School parapet", (x0, y0, roof + .16), (x1, y1, roof + high), wall)
        block("School cover", (x0 - .10, y0, roof + high), (x1 + .10, y1 + .10, roof + high + .13), white)

    def corridors(x0, x1, count, front):
        """Three open floors in front of the classrooms."""
        bay, back = (x1 - x0) / count, front - 2.1
        block("School", (x0, back - 7, LAWN), (x1, back, roof), wall)
        for floor in range(3):
            z = LAWN + tall * floor
            if floor < 2:
                block("School floor", (x0, back, z + tall - .34), (x1, front + .16, z + tall), white)
            if floor:
                block("School rail", (x0, front - .06, z), (x1, front + .06, z + .62), wall)
                for high in (.78, .98):
                    block("School rail bar", (x0, front - .03, z + high - .03), (x1, front + .03, z + high + .03), white)
            for i in range(count + 1):
                x = min(max(x0 + i * bay, x0 + wide), x1 - wide)
                block("School column", (x - wide, front - .30, z), (x + wide, front + .12, z + tall), wall)
            for i in range(count):
                x = x0 + i * bay
                block("School door", (x + .45, back, z), (x + 1.40, back + .05, z + 2.15), door)
                window(x + 1.80, x + bay - .45, z + .95, z + 2.35, back, 4, .55)
                block("Corridor lamp", (x + 1.9, back + .95, z + tall - .38), (x + 2.6, back + 1.10, z + tall - .34), lit)
            if night:
                lamp("Corridor light", "AREA", ((x0 + x1) / 2, back + 1.0, z + tall - .42), "#ffe4b8", 10.5 * (x1 - x0) * lights, ((x0 + x1) / 2, back + 1.0, 0), x1 - x0, shape="RECTANGLE", size_y=.2)
        top(x0, x1, back - 7, front)

    def cooler(x, y, z):
        """The outside part of an air conditioner."""
        block("Cooler", (x - .45, y, z), (x + .45, y + .36, z + .66), metal)
        lathe("Cooler fan", [(.004, 0), (.25, 0), (.25, .02), (.004, .02)], bar, (x - .10, y + .36, z + .33), 20, rotation=(-math.pi / 2, 0, 0))
        for side in (-.32, .32):
            block("Cooler foot", (x + side - .03, y, z - .10), (x + side + .03, y + .34, z), bar)

    # Seen from the clinic, the short wing on the left comes forward and ends in a plain wall. The long one is on the right.
    near = front + 2.4
    corridors(16.4, 25.0, 2, near)
    block("School end", (14.4, near - 9.1, LAWN), (16.4, near + .12, roof), wall)
    top(14.4, 16.4, near - 9.1, near + .12, 1.25)
    corridors(-22.4, 0, 5, front)
    block("School stairs", (-26, front - 9.1, LAWN), (-22.4, front + .5, roof), wall)
    top(-26, -22.4, front - 9.1, front + .5, 1.55)
    for floor in range(3):
        window(-25.1, -23.3, LAWN + tall * floor + 1.0, LAWN + tall * floor + 2.4, front + .5, 2)

    # The part that lies back, next to the middle, with the air conditioners
    block("School", (11, front - 9.1, LAWN), (14.4, front, roof), wall)
    top(11, 14.4, front - 9.1, front)
    # The block in the middle: two wide windows on each floor, and a ledge above and below them
    a, b, face = 0.0, 11.0, front + 1.3
    block("School middle", (a, front - 9.1, LAWN), (b, face, roof), wall)
    top(a, b, front - 9.1, face, 1.25, .42)
    for floor in range(3):
        z = LAWN + tall * floor
        window(11.7, 13.7, z + 1.05, z + 2.45, front, 2)
        if floor:
            cooler(12.7, front, z + .22)
            block("School ledge", (a - .30, front, z - .16), (b + .30, face + .42, z + .10), white)
            block("School ledge", (b + .30, front, z - .16), (14.4, front + .22, z + .10), white)
            for x in (.95, 6.25):
                window(x, x + 3.8, z + .95, z + 2.55, face, 4)
    for x in (a, b - .5):  # both corners stand out a little
        block("School corner", (x, face, LAWN), (x + .5, face + .14, roof - .12), wall)
    for x in (.95, 8.15):
        window(x, x + 1.9, 1.0, 2.45, face, 2)
    # The entrance, where the walk ends
    block("School gate", (3.95, face, LAWN), (7.05, face + .04, 2.55), shine)
    for x in np.linspace(3.95, 7.05, 5):
        block("School bar", (x - .05, face + .02, LAWN), (x + .05, face + .10, 2.55), bar)
    for z in (2.05, 2.55):
        block("School bar", (3.90, face + .02, z - .05), (7.10, face + .09, z + .05), bar)
    for x in (5.28, 5.64):
        block("School handle", (x, face + .08, .85), (x + .08, face + .16, 1.35), metal)
    block("School canopy", (2.9, face, tall + LAWN - .34), (8.1, face + 2.1, tall + LAWN + .10), white)
    for x in (3.25, 7.75):
        block("School porch", (x - .20, face + 1.55, LAWN), (x + .20, face + 1.95, tall + LAWN - .34), wall)
    if night:  # soft light from the ground, so that you see its colour in the dark
        for x, power in ((5.5, 420), (-12, 300), (20, 200)):
            lamp("School flood", "AREA", (x, face + 7.5, LAWN + .3), "#ffe8cc", power * lights, (x, front, 6.5), 5)


def lawn():
    material, n = new_material("Lawn")
    where = n("TexCoord").outputs["Object"]
    patches = n("TexNoise", {"Vector": where, "Scale": .35, "Detail": 5.0})
    fine = n("TexNoise", {"Vector": where, "Scale": 26.0, "Detail": 6.0, "Roughness": .7})
    colour = n.mix(fine.outputs[0], n.ramp(patches.outputs[0], [(.35, "#2f8a4a"), (.65, "#5fb158")]), rgb("#1c5a35"))
    n("OutputMaterial", {"Surface": n("BsdfPrincipled", {"Base Color": colour, "Roughness": .9, "Normal": n("Bump", {"Height": fine.outputs[0], "Strength": .8, "Distance": .05})})})
    mesh("Lawn", [(-190, -230, LAWN), (110, -230, LAWN), (110, -6.9, LAWN), (-190, -6.9, LAWN)], [(0, 1, 2, 3)], material, smooth=False)
    for x0, x1 in ((18, 90), (90, 91)):  # behind and next to the clinic
        mesh("Lawn", [(x0, -.1, LAWN), (x1, -.1, LAWN), (x1, 12, LAWN), (x0, 12, LAWN)], [(0, 1, 2, 3)], material, smooth=False)


def campus(lights, night):
    """The path along the clinic with its plants, and the college behind it (campus.py)."""
    import campus as college
    path = bpy.data.materials["Path"]
    for x0, x1 in ((-90, -14), (18, 90)):  # the path goes on to both sides
        box("Path", (x0, -7, -.30), (x1, -.02, -.105), path, 0)
    for x0, x1, y0, y1 in ((-90, -85.6, -7.10, -6.98), (-78.4, -1.4, -7.10, -6.98), (12.4, 90, -7.10, -6.98)):
        box("Edge stone", (x0, y0, -.30), (x1, y1, -.03), frame(), .010)
    lawn()
    row = made(hedge)
    for i in range(-14, 12):
        x = i * 3.0 + 1.55
        if not -3.2 < x < 14.2:
            again(row, (x, -7.62, LAWN), 0 if i % 2 else 180, 1)
    for x in (-4.0, -7.1, -10.2, 13.6, 16.7, 19.8):  # at the foot of the fence, next to the gate
        again(row, (x, -14.75, LAWN), 0 if x > 0 else 180, .85)
    for y in (-24.5, -28.0, -44.0, -47.5):  # in front of Admin
        again(row, (15.2, y, LAWN), 90, .8)
    for obj in row:
        obj.location.x += 400  # the first one was only the pattern

    round_, wide = made(tree, 3, "#57b562", "#1d6b3c"), made(tree, 9, "#7cbf55", "#2c7a3a", .17)
    for i, (x, y, size) in enumerate((
            (-13.5, -11.5, 1.1), (-24, -11.0, 1.2), (-37, -11.6, 1.3), (-50, -11.0, 1.3), (22.5, -11.4, 1.15), (31, -12, 1.4), (38.5, -10.5, 1.3), (-65, -11.3, 1.2), (-4.6, -22, 1.25), (-66, -22.5, 1.35),
            (13.4, -57, 1.1), (13.6, -70, .95), (-6, -61, 1.05), (-64, -63, 1.2), (-2.5, -84, .85), (-2.4, -104, .8), (-2.5, -124, .9), (-2.4, -143, .8), (13.4, -124, 1.15), (13.8, -139, 1.25), (-84, -56, 1.1), (-81.5, -116, 1.2),
            (-12, -159.4, .95), (-28.5, -160, 1.1), (-63, -160, 1.4))):
        again((round_, wide)[i % 2], (x, y, LAWN), i * 77, size)
    for obj in round_ + wide:
        obj.location.x += 400

    trunk = made(clinic.palm, 0, (0, 0, 0), (.35, -.10, 3.3))
    for i, (x, y, size) in enumerate(((-7.2, 1.5, 1.15), (-13.5, 2.3, 1.3), (-21, 1.4, 1.35), (-30, 2.2, 1.5), (-41, 1.6, 1.6), (-54, 2.4, 1.7), (-93, -23, 1.5), (-97, -36, 1.6), (-92, -46, 1.4), (16.5, 2.4, 1.3), (-6.4, 7.4, 1.35), (1.4, 8.3, 1.25), (6.2, 8.6, 1.4))):
        again(trunk, (x, y, LAWN if y < 5 else -.45), i * 131, size)
    for obj in trunk:
        obj.location.x += 400

    for x, y in college.LAMPS:
        lamp_post((x, y, -.105), lights)
    for x in (-5.6, 1.2, 10.2):
        bench((x, -6.35, -.105), 180)
    college.build(lights, night)


# The beach ---------------------------------------------------------------------------

def edge(x):
    """Where the sand ends and the sea begins."""
    return 10.1 + .55 * np.sin(x * .31 + .6) + .28 * np.sin(x * .83) + .10 * np.sin(x * 2.1)


def shore(night):
    """The same ground as next to the clinic, but along the whole coast, with foam where the waves end."""
    old = bpy.data.objects["Ground"]
    grid_x = np.concatenate([np.linspace(-95, -13, 130)[:-1], np.linspace(-13, 0, 120), np.linspace(0, 60, 220)[1:]])
    part = np.linspace(0, 1, 110)
    pick = np.random.default_rng(5)
    bumps = [(pick.uniform(-13, 0), pick.uniform(1, 9), pick.uniform(.5, 1.5), pick.uniform(-.03, .05)) for _ in range(60)]
    bumps += [(pick.uniform(0, 14), pick.uniform(3.6, 9), pick.uniform(.5, 1.5), pick.uniform(-.03, .05)) for _ in range(60)]
    x = np.repeat(grid_x[:, None], len(part), 1)
    y = part[None] * edge(x[:, :1])
    z = -.045 - np.clip((y - 3.4) / 5.5, 0, 1) ** 1.4 * .75
    for bx, by, size, high in bumps:
        z += high * np.exp(-((x - bx) ** 2 + (y - by) ** 2) / size ** 2)
    z = np.where(y < .1, -.045, z)
    index = np.arange(x.size).reshape(x.shape)
    faces = np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)
    mesh("Beach", np.stack([x, y, z], -1).reshape(-1, 3), faces, old.data.materials[0])
    old.hide_render = True

    material, n = new_material("Foam")
    where = n("TexCoord").outputs["Object"]
    across = n("Attribute", attribute_name="across").outputs["Fac"]
    noise = n("TexNoise", {"Vector": where, "Scale": 3.2, "Detail": 7.0, "Roughness": .7})
    amount = n.math("MULTIPLY", n.ramp(across, [(0, "#000000"), (.10, "#ffffff"), (.35, "#9a9a9a"), (1, "#000000")]), n("MapRange", {"Value": noise.outputs[0], 1: .36, 2: .58}))
    n("OutputMaterial", {"Surface": n("MixShader", {0: amount, 1: n("BsdfTransparent"), 2: n("BsdfDiffuse", {"Color": rgb("#ffffff")})})})
    line = np.linspace(-95, 60, 900)
    ends = np.stack([edge(line) - .12, edge(line) + .75 + .25 * np.sin(line * 1.7)], 1)
    vertices = np.stack([np.repeat(line, 2), ends.ravel(), np.full(len(line) * 2, -.79)], 1)
    first = np.arange(len(line) - 1)[:, None] * 2
    people.note(mesh("Foam", vertices, first + np.array([[0, 2, 3, 1]]), material), across=np.tile((0, 1), len(line)))

    grass = [bpy.data.objects["Grass"]]
    again(grass, (-9.0, 0, 0))
    again(grass, (-18.0, 0, 0))
    stones = random.Random(12)
    rock = mat("Rock", "#8b93a8", .9, bump=(6, .8), vary=.3)
    for _ in range(26):
        sx = stones.uniform(-24, 14)
        stone = lathe("Rock", [(.02, -.10), (.75, -.06), (1.0, .18), (.72, .52), (.02, .66)], rock, (sx, float(edge(sx)) - stones.uniform(.2, 1.6), -.78), 9)
        stone.scale = [stones.uniform(.10, .34) * s for s in (1.3, 1, .8)]
        stone.rotation_euler.z = stones.uniform(0, 6)
        stone.data.shade_smooth()


# Far away ----------------------------------------------------------------------------

def woods(name, line, tall, look, seed, haze=.22):
    """A row of trees, seen from far away. line is where they stand."""
    pick = np.random.default_rng(seed)
    points = [np.array(p, float) for p in line]
    lengths = np.cumsum([0] + [np.linalg.norm(b - a) for a, b in zip(points, points[1:])])
    along = np.arange(0, lengths[-1], .8)
    x, y = (np.interp(along, lengths, [p[i] for p in points]) for i in (0, 1))
    top = np.zeros(len(along))
    for wave, high in ((40, .30), (14, .34), (6, .24), (2.5, .16)):
        smooth = np.hanning(max(3, int(wave / .8)))
        rough = np.convolve(pick.normal(0, 1, len(along)), smooth, "same")
        top += rough / max(rough.std(), 1e-6) * high
    top = tall * np.clip(.62 + .22 * top, .22, 1.2)
    top *= .12 + .88 * np.sin(np.clip(np.minimum(along, along[::-1]) / 34, 0, 1) * math.pi / 2)  # lower at both ends
    rows = np.linspace(0, 1, 7)
    vertices = np.stack([np.repeat(x, 7), np.repeat(y, 7), (SEA + top[:, None] * rows[None]).ravel()], 1)
    vertices += pick.normal(0, .12, vertices.shape) * np.tile(rows > 0, len(along))[:, None]
    index = np.arange(len(vertices)).reshape(len(along), 7)
    faces = np.stack([index[:-1, :-1], index[1:, :-1], index[1:, 1:], index[:-1, 1:]], -1).reshape(-1, 4)
    material, n = new_material(name)
    where = n("TexCoord").outputs["Object"]
    leaves_ = n("TexNoise", {"Vector": where, "Scale": .55, "Detail": 8.0, "Roughness": .72})
    day = look["windows"] == 0
    light, dark = ("#5da65a", "#1f5f3b") if day else (look["hill"], look["hill2"])
    colour = n.ramp(leaves_.outputs[0], [(.36, dark), (.62, light)])
    solid = n("BsdfPrincipled", {"Base Color": colour, "Roughness": .9, "Emission Color": colour, "Emission Strength": .12 if day else .5})
    n("OutputMaterial", {"Surface": n("MixShader", {0: haze * look["mist"], 1: solid, 2: n("Emission", {"Color": rgb(look["haze"]), "Strength": 1.0})})})
    return mesh(name, vertices, faces, material, smooth=False)


def houses(places, look, seed, wide=(5, 11), tall=(3.5, 9)):
    pick = random.Random(seed)
    for x, y in places:
        w, h = pick.uniform(*wide), pick.uniform(*tall)
        root = group("House", (x, y, SEA + .4), math.degrees(math.atan2(y, x)) - 90)
        house = box("Building", (-w / 2, 0, 0), (w / 2, 8, h), bpy.data.materials["City"], 0, parent=root)
        house.data.shade_flat()


def coast(sky):
    """What far.py does not have, because the login page never shows it: both ends of the bridge, and the land around."""
    look = LOOKS[sky]
    pick = random.Random(31)
    ground = hazy("Land", {"day": "#4f9a5c", "dusk": "#3a2a5c", "night": "#0b1838"}[sky], look["haze"], .12 * look["mist"])
    mine = [(-60, 9), (-78, 20), (-104, 56), (-128, 112), (-146, 176), (-190, 232), (-420, 270), (-1200, 230), (-1200, -900), (1200, -900), (1200, 4), (-60, 4)]
    other = [(88, 150), (130, 138), (210, 128), (430, 100), (1200, 40), (1200, 900), (70, 520), (60, 330), (72, 190)]
    for name, outline in (("Land", mine), ("Other land", other)):
        mesh(name, [(x, y, SEA + .35) for x, y in outline], [tuple(range(len(outline)))], ground, smooth=False)
    # Our own island, from the beach to the bridge
    woods("Woods", [(-66, 12), (-82, 21), (-108, 57), (-133, 113), (-151, 178), (-196, 238), (-420, 282)], 9.5, look, 1, .16)
    woods("Woods behind", [(-90, 14), (-120, 40), (-160, 120), (-190, 190), (-330, 262)], 15, look, 2, .24)
    houses([(-86, 26), (-100, 47), (-117, 78), (-126, 98), (-139, 140), (-148, 168), (-160, 200)], look, 3)
    # The other side, where the city is
    woods("Woods there", [(84, 156), (132, 141), (212, 131), (430, 104), (900, 66)], 8, look, 4, .26)
    houses([(92 + i * 9.5 + pick.uniform(-3, 3), 172 - i * 1.1 + pick.uniform(0, 30)) for i in range(34)], look, 5, (6, 15), (6, 26))
    # Around the school
    woods("Woods school", [(-1000, -60), (-420, -110), (-150, -96), (-60, -92), (60, -96), (170, -88), (420, -90), (1000, -30)], 15, look, 6, .20)
    woods("Woods east", [(120, -70), (150, -20), (170, 20), (230, 70), (420, 90)], 14, look, 7, .20)
    # Hills to the left and right of the ones in far.py
    pick2 = np.random.default_rng(12)
    for name, a0, a1, tops, colour, away in (("Hill left", -64, -36, (.3, .9, 1.55), look["hill"], 1520), ("Hill right", 5.5, 84, (2.35, 1.7, 2.6, 2.0, 2.9, 1.5, .8), look["hill"], 1520), ("Hill right near", 5.5, 84, (1.2, .8, 1.4, 1.7, 1.0, 1.3, .5), look["hill2"], 920)):
        angles = np.linspace(a0, a1, 260)
        high = np.interp(np.linspace(0, 1, 260), np.linspace(0, 1, len(tops)), tops)
        for wave in (12, 30, 70):
            high += np.convolve(pick2.normal(0, 1, 260), np.hanning(260 // wave * 2 + 3), "same") * .075
        high = np.convolve(np.pad(high, 4, "edge"), np.hanning(9) / np.hanning(9).sum(), "valid")
        rows, vertices = 10, []
        for row in range(rows + 1):
            t = row / rows
            for a, h in zip(np.radians(angles), high):
                d = away + 240 * t
                vertices.append((3 + d * math.sin(a), d * math.cos(a), 1.5 + d * math.tan(math.radians(h * math.sin(t * math.pi / 2) - .15 * (1 - t)))))
        faces = [(r * 260 + i, r * 260 + i + 1, (r + 1) * 260 + i + 1, (r + 1) * 260 + i) for r in range(rows) for i in range(259)]
        mesh(name, vertices, faces, hazy(name, colour, look["haze"], (.55 if away > 1000 else .30) * look["mist"], woods=look["windows"] == 0))
