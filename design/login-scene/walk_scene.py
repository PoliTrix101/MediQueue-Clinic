"""Builds the light version of the clinic for walk.py: simpler shapes, and people whose heads look straight ahead."""
import bpy
import numpy as np
from mathutils import Matrix, Vector

import simple

simple.install()
import cast
import clinic
import inside
import lib
import people
import stage
from folk import BOY, DOCTOR, GIRL, NURSE, another_head, stand, surroundings

simple.fewer_leaves()

templates = {}  # plants that stand in many places: their parts, where each one goes, and the names of the copies
copy = inside.again


def again(things, place, turn=0, scale=1, foot=(0, 0, 0)):
    """Like in inside.py, and it writes down what it does."""
    label = "+".join(sorted({base(thing) for thing in things})) + f" {things[0].name}"
    label = base(things[0]) if label.startswith("Grass") else label
    move = Matrix.Translation(place) @ Matrix.Rotation(np.radians(turn), 4, "Z") @ Matrix.Scale(scale, 4) @ Matrix.Translation(-Vector(foot))
    parts, moves, names = templates.setdefault(label, ([(thing, thing.matrix_world.copy()) for thing in things], [], set()))
    before = set(bpy.data.objects)
    copy(things, place, turn, scale, foot)
    moves.append(move)
    names.update(obj.name for obj in bpy.data.objects if obj not in before)


inside.again = again

STAND = {"nurse": (NURSE, -11, 1.10), "student": ((2.90, .92, 0), 74, 1.04), "doctor": ((6.2, -1.75, -.105), -60, 1.10)}
# How many triangles every sculpted part keeps
DETAIL = {"Face": 4200, "Hair": 4400, "Scrubs": 3400, "Skin": 3200, "Wave 04": 2600, "Scrub trousers": 1800, "Trousers": 2000, "Shoe": 640, "Sole": 260,
          "Blouse": 15000, "Polo": 8000, "Collar": 8000, "Tee": 900, "Backpack": 2200, "Pocket": 1000, "Coat": 4800, "Shirt": 1000, "Mouth": 400,
          "Teeth": 400, "Tongue": 240, "Heart": 800}


def base(obj):
    return obj.name.split(".")[0]


def values(obj, name):
    note = obj.data.attributes.get(name)
    if note is None:
        return np.zeros(len(obj.data.vertices), np.float32)
    out = np.empty(len(note.data), np.float32)
    note.data.foreach_get("value", out)
    return out


def lighter(root):
    """Fewer triangles for a person. Eyes, mouth and the woven trim of the uniform keep the most."""
    ball = lib.lathe("Eyeball", [(.0275 * np.sin(a), -.0275 * np.cos(a)) for a in np.linspace(.05, np.pi - .05, 11)], bpy.data.materials["Eye"], sides=18)
    ball.data.shade_smooth()
    for obj in root.children_recursive:
        name = base(obj)
        if obj.type == "CURVE":
            thick = obj.data.bevel_depth
            obj.data.bevel_resolution, obj.data.resolution_u = 0 if thick < .0035 else 1 if thick < .012 else 2, 4
        elif obj.type == "MESH":
            if name == "Eyeball":
                obj.data = ball.data
                continue
            keep = None
            if name == "Face":
                x, y, z = people.places(obj)
                near = lambda px, py, pz, size: np.exp(-((np.abs(x) - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) / size ** 2)
                keep = np.maximum(near(.0405, -.095, -.002, .034), near(0, -.105, -.072, .030)) * (y < 0)
            elif name in ("Blouse", "Collar", "Polo"):
                keep = np.maximum(np.clip(values(obj, "trim") * 3, 0, 1), values(obj, "seam") * .5)
            bevels = [m for m in obj.modifiers if m.type == "BEVEL"]
            for modifier in bevels:
                modifier.segments = 1
            if name in DETAIL or (len(obj.data.polygons) > 400 and not bevels):
                simple.thin(obj, DETAIL.get(name, 400), keep)
    bpy.data.objects.remove(ball)


def build(scene, sky):
    """Returns the people by name, and the collection of what belongs to the clinic."""
    folk = cast.clinic_scene(scene, sky, doctor=True)
    near = surroundings(scene, sky, stage.SKIES[sky]["lights"])
    nurse, girl, boy, doctor = (folk[who] for who in ("nurse", "student", "waiting", "doctor"))
    inside.nurse_legs(nurse)
    for who, where in STAND.items():
        stand(folk[who], *where)
    inside.doctor_close(doctor)
    another_head(boy, "Head open", False, wide=(35, 36), **BOY)
    for root, look in ((girl, GIRL), (doctor, DOCTOR)):
        next(o for o in root.children_recursive if o.type == "EMPTY" and o.name.startswith("Head")).name = "Head open"
        another_head(root, "Head shut", True, shut=True, **look)
    another_head(boy, "Head shut", True, shut=True, **BOY)
    for root in folk.values():
        for head in root.children_recursive:
            if head.type == "EMPTY" and head.name.startswith("Head"):
                head.rotation_euler = (0, 0, 0)
                for eye in head.children:
                    if eye.name.startswith("Eyeball"):
                        eye.rotation_euler = (0, 0, 0)
        cast.show(root, "Head shut", False)
        lighter(root)
    lib.box("Room side", (clinic.RIGHT - .06, -.03, 0), (clinic.RIGHT, clinic.BACK + .1, clinic.CEILING), bpy.data.materials["Room wall"], 0)  # nobody sees it in the pictures
    for obj in bpy.data.objects:
        if base(obj) in ("Beam", "Pane left", "Pane back", "Grass"):
            obj.hide_render = True
        if base(obj) == "Heart":
            simple.thin(obj, DETAIL["Heart"])
    return folk, near


def build_store(scene, sky):
    """Only the storage room, its door, and as much of the clinic as gives them light, so that it is quick and needs little memory.
    Returns the collection of what belongs to the clinic, the names of what is new, and the places for medicines."""
    lights = stage.light(scene, sky)
    clinic.building(lights)
    clinic.ceiling_lamps(lights)
    clinic.desk(lights)
    clinic.shelves(lights)
    near = bpy.data.collections.new("Clinic")
    for obj in scene.objects:
        if obj.type in ("MESH", "CURVE", "FONT"):
            near.objects.link(obj)
    fill = bpy.data.objects["Fill"]
    fill.light_linking.receiver_collection = near
    inside.room()
    lib.box("Room side", (clinic.RIGHT - .06, -.03, 0), (clinic.RIGHT, clinic.BACK + .1, clinic.CEILING), bpy.data.materials["Room wall"], 0)
    before = set(bpy.data.objects)
    places = inside.storage(lights, near)
    new = {obj.name for obj in bpy.data.objects if obj not in before}
    new |= {obj.name for obj in bpy.data.objects if base(obj) in inside.LEAF or base(obj) == "Door name"}
    for obj in bpy.data.objects:
        if base(obj) in ("Pane left", "Pane back"):
            obj.hide_render = True
    return near, new, places
