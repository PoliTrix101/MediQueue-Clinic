"""The 360° pictures from inside the clinic: pov.py desk|chair|nurse|far sky width samples [life]
desk: you stand in front of the nurse. chair: you sit next to the student who waits. nurse: you look through her eyes.
far: the sea, the bridge and the land around, for all three.
life: only the small pictures of the people who wave and blink, instead of the big one."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
what, sky, wide, samples = start.ARGS[0], start.ARGS[1], int(start.ARGS[2]), int(start.ARGS[3])
life = start.ARGS[4:] == ["life"]
name = f"pov_{what}_{sky}" + ("_life" if life else "")
scene = start.begin(name)
import json
import math
import bpy
from mathutils import Vector
import cast
import inside
import stage
from folk import BOY, GIRL, NURSE, another_head, stand, surroundings, toward
from lib import link

EYES = {"desk": (3.55, -.52, 1.56), "chair": (1.20, 2.22, 1.20), "nurse": (3.98, 1.44, 1.64), "far": (3.0, .5, 1.5)}


# People ---------------------------------------------------------------------------

def look(root, point, share=.62):
    """Turns the head of a person, and then the eyes, until they look at a point."""
    bpy.context.view_layer.update()
    for head in root.children_recursive:
        if head.type != "EMPTY" or not head.name.startswith("Head"):
            continue
        x, y, z = head.parent.matrix_world.inverted() @ Vector(point) - head.location
        turn, down = math.degrees(math.atan2(x, -y)), math.degrees(math.atan2(-z, math.hypot(x, y)))
        head.rotation_euler.x, head.rotation_euler.z = math.radians(down * share), math.radians(turn * share)
        for eye in head.children:
            if eye.name.startswith("Eyeball"):
                eye.rotation_euler = (math.radians(down * (1 - share)), 0, math.radians(turn * (1 - share)))


def switch(root, shut):
    """Opens or closes the eyes of a person who has two heads."""
    cast.show(root, "Head shut", shut)
    cast.show(root, "Head open", not shut)


def pose(folk, spot):
    """Everybody looks at you, wherever you are."""
    eye = EYES[spot]
    nurse, girl, boy, doctor = (folk[who] for who in ("nurse", "student", "waiting", "doctor"))
    inside.nurse_legs(nurse)
    stand(nurse, NURSE, {"desk": -11, "chair": -64, "nurse": 0}[spot], 1.10)
    stand(girl, *{"desk": ((2.90, .92, 0), 74), "chair": ((2.84, .90, 0), 104), "nurse": ((2.84, .90, 0), 104)}[spot], 1.04)
    path = {"desk": (6.2, -1.75, -.105), "chair": (3.1, -3.4, -.105), "nurse": (5.45, -1.15, -.105)}[spot]
    stand(doctor, path, toward(path, eye, {"desk": 16, "chair": 14, "nurse": 18}[spot]), 1.10)
    inside.doctor_close(doctor)
    if spot != "desk":  # at the desk you see him reading on his phone
        another_head(boy, "Head open", False, wide=(35, 36), **BOY)
    if life and spot != "chair":
        next(o for o in girl.children_recursive if o.type == "EMPTY" and o.name.startswith("Head")).name = "Head open"
        another_head(girl, "Head shut", True, shut=True, **GIRL)
        switch(girl, False)
    if life and spot == "chair":
        another_head(boy, "Head shut", True, shut=True, **BOY)
        switch(boy, False)
    look(nurse, eye)
    look(girl, (3.98, 1.50, 1.68) if spot == "chair" else eye)
    look(doctor, eye)
    if spot != "desk":
        look(boy, eye, .70)
    if spot == "nurse":
        for part in nurse.children_recursive:
            part.hide_render = True


# The world around ------------------------------------------------------------------

def camera(eye):
    data = bpy.data.cameras.new("Camera")
    data.type, data.panorama_type, data.clip_end, data.clip_start = "PANO", "EQUIRECTANGULAR", 5000, .02
    obj = link(bpy.data.objects.new("Camera", data))
    obj.location, obj.rotation_euler = eye, (math.pi / 2, 0, 0)
    scene.camera = obj
    return data


def part(low, high, left=-180, right=180, small=1):
    """Chooses the part of the 360° picture to render, in degrees. small: it gets this many times fewer pixels."""
    data = scene.camera.data
    data.latitude_min, data.latitude_max = math.radians(low), math.radians(high)
    data.longitude_min, data.longitude_max = math.radians(left), math.radians(right)
    each = wide / 360 / small
    scene.render.resolution_x, scene.render.resolution_y = round(each * (right - left)), round(each * (high - low))


def render(ending=""):
    scene.render.filepath = os.path.join(start.OUT, name + ending + ".png")
    bpy.ops.render.render(write_still=True)
    start.say("rendered", name + ending, scene.render.resolution_x, scene.render.resolution_y)


# Life: small pictures of what moves -------------------------------------------------

def around(objects, eye, more=1.0):
    """The part of the 360° picture that these things cover, in whole pixels: low, high, left, right in degrees."""
    bpy.context.view_layer.update()
    turns, ups = [], []
    for obj in objects:
        for corner in obj.bound_box if obj.type != "MESH" else [v.co for v in obj.data.vertices]:
            x, y, z = obj.matrix_world @ Vector(corner) - Vector(eye)
            turns.append(math.degrees(math.atan2(x, y)))
            ups.append(math.degrees(math.atan2(z, math.hypot(x, y))))
    each = 360 / wide * 4  # blocks of four pixels
    return [f(v / each) * each for f, v in ((math.floor, min(ups) - more), (math.ceil, max(ups) + more), (math.floor, min(turns) - more), (math.ceil, max(turns) + more))]


def pictures_of_life(folk):
    eye, found = EYES[what], {}
    scene.render.use_persistent_data = True

    def take(label, area, change, count=1):
        part(*area)
        found[label] = {"area": area, "count": count}
        for i in range(count):
            change(i)
            scene.render.filepath = os.path.join(start.OUT, "frames", f"{name}_{label}_{i}.png")
            bpy.ops.render.render(write_still=True)
        start.say(label, [round(a, 2) for a in area], scene.render.resolution_x, scene.render.resolution_y)

    def blink(who):
        root = folk[who]
        eyes = [o for head in root.children_recursive if head.name.startswith("Head open") for o in head.children if o.name.startswith(("Eyeball", "Lashes"))]
        area = around(eyes, eye, .7)
        take(f"blink_{who}", area, lambda i: switch(root, True))
        switch(root, False)

    if what == "desk":
        arms = [o for o in folk["nurse"].children_recursive if o.name.startswith("Wave ")]
        take("wave", around(arms, eye), lambda i: cast.wave(folk["nurse"], i), len(cast.WAVES))
        cast.wave(folk["nurse"], 4)
    if what != "nurse":
        blink("nurse")
    blink("waiting" if what == "chair" else "student")
    with open(os.path.join(start.OUT, f"pov_{what}_life.json"), "w") as file:
        json.dump(found, file)


# -------------------------------------------------------------------------------------

if what == "far":
    import far
    stage.light(scene, sky, far=True)
    far.build(sky)
    inside.coast(sky)
else:
    folk = cast.clinic_scene(scene, sky, doctor=True)
    for obj in bpy.data.objects:
        if obj.type == "MESH" and obj.data.materials and obj.data.materials[0] and obj.data.materials[0].name == "Beam":
            obj.hide_render = True  # the light in the air was made for one side only
    surroundings(scene, sky, stage.SKIES[sky]["lights"])
    pose(folk, what)
    scene.view_settings.exposure += {"day": 0, "dusk": -.12, "night": -.25}[sky]  # from inside you see more of the lamps
camera(EYES[what])
start.say("built", len(bpy.data.objects), "objects")
start.cycles(scene, wide, wide // 2, samples, transparent=True)
if life:
    pictures_of_life(folk)
elif what == "far":
    part(*stage.PARTS["far"][:2])
    render()
else:
    for ending, (low, high, small) in stage.PARTS.items():
        if ending != "far":
            part(low, high, small=small)
            render(ending)
    part(-90, 90, small=2)
    stage.only_glow(scene, os.path.join(start.OUT, name + "_glow.exr"))
    start.say("glow rendered")
