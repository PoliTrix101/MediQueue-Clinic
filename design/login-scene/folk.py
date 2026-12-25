"""Puts the people where you meet them inside the clinic, and turns their heads. pov.py and walk.py use it."""
import math

import bpy
from mathutils import Vector

import inside
import people
from lib import link

NURSE = (3.98, 1.50, 0)
GIRL = dict(mouth="smile", lash=1.2, brow=1.0)
BOY = dict(mouth="smile", lash=.8, brow=1.25, jaw=1.03)
DOCTOR = dict(mouth="smile", lash=.7, brow=1.45, jaw=1.06)


def another_head(root, name, keep, **more):
    """The same head once more, with other eyes. Its hair is shared. keep: the first head stays, to change between the two."""
    old = next(obj for obj in root.children_recursive if obj.type == "EMPTY" and obj.name.startswith("Head"))
    skin, hair = (next(c.data.materials[0] for c in old.children if c.name.startswith(part)) for part in ("Face", "Hair"))
    new = people.Head(old.parent, old.location, (0, 0, 0), skin, hair, **more).root
    new.name = name
    for part in list(old.children):
        if part.name.startswith("Hair"):
            copy = link(part.copy())
            copy.parent = new
    if not keep:
        for part in old.children:
            part.hide_render = True
        old.name = "Old head"
    return new


def toward(place, point, more=0):
    """The turn with which somebody at a place faces a point."""
    return math.degrees(math.atan2(point[0] - place[0], place[1] - point[1])) + more


def stand(root, place, turn, scale):
    root.location, root.rotation_euler.z, root.scale = place, math.radians(turn), (scale,) * 3


def surroundings(scene, sky, lights):
    """Adds the rest of the world. The soft light in front of the clinic stays only on the clinic."""
    near = bpy.data.collections.new("Clinic")
    for obj in scene.objects:
        if obj.type in ("MESH", "CURVE", "FONT"):
            near.objects.link(obj)
    fill = bpy.data.objects["Fill"]
    fill.light_linking.receiver_collection = fill.light_linking.blocker_collection = near
    inside.room()
    inside.behind_the_desk()
    inside.shore(sky != "day")
    inside.campus(lights, sky != "day")
    if sky == "night":  # here the moon is over the beach
        bpy.data.objects["Sun"].rotation_euler = Vector((6.5, 1.6, -4.4)).to_track_quat("-Z", "Y").to_euler()
    return near
