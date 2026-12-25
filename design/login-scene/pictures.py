"""The big pictures of the login page: pictures.py clinic|banner|far sky scale samples
clinic: the building with everyone in it except the doctor, who walks. banner: the low picture for phones. far: the sea and the bridge."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
what, sky, scale, samples = start.ARGS[0], start.ARGS[1], float(start.ARGS[2]), int(start.ARGS[3])
name = f"{what}_{sky}"
scene = start.begin(name)
import bpy
import stage
from cast import clinic_scene

AREAS = {"clinic": (-460, 1100, -60, 500), "banner": (-240, 640, 92, 340), "far": (-500, 460, 40, 420)}


if what == "far":
    import far
    stage.light(scene, sky, far=True)
    far.build(sky)
else:
    clinic_scene(scene, sky)
if what == "banner":  # an open terrace: nothing behind the name of the page but the sky and the sea
    from lib import box, emission
    for obj in list(bpy.data.objects):
        kind, above = obj.name.split(".")[0], obj
        while above.parent:
            above = above.parent
        if kind in ("Rail", "Pane left", "Pane back", "Beam") or (kind == "Post" and obj.data.vertices[0].co.x < 3.4):
            obj.hide_render = True
        elif above.name.split(".")[0] in ("Sign", "Bush", "Chairs", "Seat place", "Plant") or kind in ("Roof", "Roof edge", "Ceiling", "Trunk", "Frond", "Rib", "Coconut", "Grass", "Ground", "Kerb"):
            obj.visible_camera = False
        elif kind in ("Lamp", "Lamp ring") and obj.type == "MESH" and obj.location.x < 3.6:
            obj.visible_camera = False
    box("Canopy", (3.46, -.02, 2.697), (12.5, 3.03, 2.80), bpy.data.materials["Ceiling"], 0)  # only over the desk
    colour = {"day": "#e3e9fb", "dusk": "#8f80b8", "night": "#5c70b4"}[sky]
    box("Canopy end", (3.44, -.02, 2.697), (3.459, 3.03, 2.80), emission("Canopy end", colour, 1), 0)  # shines a little, because no light gets there
area = AREAS[what]
stage.camera(scene, *area)
start.say("built")
start.cycles(scene, round((area[1] - area[0]) * scale), round((area[3] - area[2]) * scale), samples, threads=4, transparent=True)
scene.render.filepath = os.path.join(start.OUT, name + ".png")
bpy.ops.render.render(write_still=True)
start.say("rendered")
stage.only_glow(scene, os.path.join(start.OUT, name + "_glow.exr"))
start.say("glow rendered")
