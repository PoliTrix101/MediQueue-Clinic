"""Puts the people into the clinic. They are sculpted once and kept in out/cast_<name>.blend."""
import math
import os

import bpy

import clinic
import lib
import people
import stage
from start import OUT

# Angles of her raised arm. The steps are small at both ends, so that the frames play like a real swing. 4 is the middle.
WAVES = [13 * math.sin(math.pi / 2 * (i - 4) / 4) for i in range(9)]
STEPS = 20  # moments in the walk of the doctor
PLACES = {  # place, turn and scale
    "nurse": ((3.98, 1.50, -.03), -3, 1.22),
    "student": ((2.74, .84, 0), 58, 1.08),
    "waiting": ((-.30, -.05, -.045), 10, 1.12),
    "doctor": ((-.52, -.95, -.105), 58, 1.10),
}


def file(name):
    return os.path.join(OUT, f"cast_{name}.blend")


def sculpt(name):
    """Sculpts a person and keeps the result."""
    if name == "nurse":
        people.nurse(WAVES)
    elif name == "doctor":
        people.doctor([.03] + [i / STEPS for i in range(STEPS)])  # the first one is for standing still in the picture
    else:
        getattr(people, name)()
    bpy.data.libraries.write(file(name), set(bpy.data.objects), fake_user=True)


def load(name):
    with bpy.data.libraries.load(file(name)) as (there, here):
        here.objects = there.objects
    for obj in here.objects:
        bpy.context.scene.collection.objects.link(obj)
    return next(obj for obj in here.objects if obj.parent is None)


def show(root, name, on):
    """Shows or hides one part of a person, with everything that belongs to it."""
    for obj in root.children_recursive:
        if obj.name.split(".")[0] == name:
            for part in (obj, *obj.children_recursive):
                part.hide_render = not on
            return obj


def put(name, parent=None):
    place, turn, scale = PLACES[name]
    root = load(name)
    root.parent, root.location, root.scale = parent, place, (scale,) * 3
    root.rotation_euler.z = math.radians(turn)
    if name == "nurse":
        head(root)
        wave(root, 4)
    elif name == "doctor":
        walk(root, 0)
    return root


def head(root, yaw=0, pitch=0, shut=False):
    """Turns the head of the nurse, in degrees from the way she normally looks. Her eyes go a little further."""
    for name, on in (("Head open", not shut), ("Head shut", shut)):
        part = show(root, name, on)
        part.rotation_euler = (math.radians(4 + pitch), math.radians(3), math.radians(4 + yaw))
        for eye in part.children:
            if eye.name.startswith("Eyeball"):
                eye.rotation_euler = (math.radians(pitch * .55), 0, math.radians(yaw * .55))


def wave(root, step):
    for i in range(len(WAVES)):
        show(root, f"Wave {i:02}", i == step)


def walk(root, step):
    """step 0 is the pose for the still picture, and 1 to STEPS are the moments of the walk."""
    for i in range(STEPS + 1):
        legs = show(root, f"Legs {i:02}", i == step)
        if i == step:
            root.location.z = PLACES["doctor"][0][2] + legs["low"] * root.scale.z


def place(doctor=True):
    """Everyone in their place. Returns them by name."""
    folk = {"nurse": put("nurse"), "student": put("student"), "waiting": put("waiting", lib.group("Seat place", (.86, 2.30, 0), 14))}
    if doctor:
        folk["doctor"] = put("doctor")
    return folk


def clinic_scene(scene, sky, doctor=False):
    """The finished clinic with its light and its people. Returns the people by name."""
    clinic.build(stage.light(scene, sky))
    return place(doctor)
