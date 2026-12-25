"""Renders the moving people, one small picture for each pose: frames.py head|wave|doctor sky scale samples
head: 9 ways to look from left to right, times up, straight, down, and straight with closed eyes. wave: 9 places of the hand. doctor: 20 moments of his walk."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
what, sky, scale, samples = start.ARGS[0], start.ARGS[1], float(start.ARGS[2]), int(start.ARGS[3])
name = f"{what}_{sky}"
scene = start.begin(name)
import math
import bpy
from mathutils import Vector
import cast, stage

AREAS = {"head": (450, 505, 150, 230), "wave": (505, 560, 190, 270), "doctor": (260, 430, 180, 500)}
YAWS, PITCHES = [i * 8 for i in range(-4, 5)], [(-9, False), (0, False), (10, False), (4, True)]
COUNT = {"head": 36, "wave": 9, "doctor": cast.STEPS}[what]
folk = cast.clinic_scene(scene, sky, doctor=what == "doctor")
area = AREAS[what]
stage.camera(scene, *area)
wide, high = round((area[1] - area[0]) * scale), round((area[3] - area[2]) * scale)
start.cycles(scene, wide, high, samples, threads=4, transparent=True)
scene.render.use_persistent_data = True

if what == "doctor":
    root = folk["doctor"]
    own = {root, *root.children_recursive}
    root.location.x, root.rotation_euler.z = stage.EYE.x, math.radians(76)  # he walks to the right, a little towards you
    for obj in bpy.data.objects:
        if obj.name == "Sun" and sky == "day":  # from higher up, so that his shadow stays near him
            obj.rotation_euler = Vector((.9, 4.6, -5.4)).to_track_quat("-Z", "Y").to_euler()
        if obj in own or obj.type == "LIGHT":
            continue
        # The clinic is already in the big picture. Here it only catches his shadow and his reflection.
        obj.is_shadow_catcher = True
        obj.visible_camera = obj.name.split(".")[0] in ("Path", "Step", "Kerb", "Floor")
start.say("built")
for i in range(COUNT):
    if what == "head":
        pitch, shut = PITCHES[i // 9]
        cast.head(folk["nurse"], YAWS[i % 9], pitch, shut)
    elif what == "wave":
        cast.wave(folk["nurse"], i)
    else:
        cast.walk(folk["doctor"], i + 1)
    scene.render.filepath = os.path.join(start.OUT, "frames", f"{name}_{i:02}.png")
    bpy.ops.render.render(write_still=True)
    start.say("frame", i)
start.say("rendered")
