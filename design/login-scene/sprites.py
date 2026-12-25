"""Renders one thing that moves over the page by itself: sprites.py cloud1|cloud2|moon|plane|boat sky pixels samples"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import start
what, sky, wide, samples = start.ARGS[0], start.ARGS[1], int(start.ARGS[2]), int(start.ARGS[3])
name = f"{what}_{sky}"
scene = start.begin(name)
import math
import bpy
from mathutils import Vector
import far
from lib import Nodes, lamp, link

CLOUDS = {
    "cloud1": [(-1.02, -.02, .30), (-.62, .16, .42), (-.10, .36, .56), (.42, .22, .46), (.86, .04, .36), (1.18, -.06, .22), (.12, -.02, .46), (-.42, -.04, .40)],
    "cloud2": [(-.92, -.04, .28), (-.48, .10, .38), (.02, .14, .42), (.50, .34, .48), (.94, .06, .34), (.30, -.04, .40)],
}
VIEWS = {"moon": (2.10, 1.0, (0, 0, 0)), "plane": (3.5, .46, (0, 0, .12)), "boat": (2.9, .92, (0, 0, .82))}
width, ratio, middle = VIEWS.get(what, (3.3, .52, (0, 0, .24)))
SUNS = {  # colour, power, place, size of the light in degrees
    "day": ("#fff4e2", 9.0, (3.0, -2.2, 4.4), 3), "dusk": ("#ff9a62", 7.5, (-3.4, -1.0, -.5), 6), "night": ("#bcd0ff", 3.2, (2.6, .2, 3.4), 6)}
SKYLIGHT = {"day": ("#4f8ff0", "#dcecff", 1.0), "dusk": ("#5a3f9c", "#ff8f86", .55), "night": ("#101f5c", "#2f4fa4", .55)}

world = bpy.data.worlds.new("Sky")
scene.world = world
n = Nodes(world.node_tree)
top, low, strength = SKYLIGHT[sky]
up = n("SeparateXYZ", {0: n("TexCoord").outputs["Generated"]}).outputs[2]
n("OutputWorld", {"Surface": n("Background", {"Color": n.ramp(n("MapRange", {"Value": up, 1: -.7, 2: .7}), [(0, low), (1, top)]), "Strength": strength})})
colour, power, place, size = SUNS[sky]

if what == "moon":
    far.moon()
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
    # At sunset it is a thin new moon, and at night a full one.
    lamp("Sun", "SUN", (2.6, .75, -2.2) if sky == "dusk" else (1.1, -3.6, .9), "#fff3dc" if sky == "dusk" else "#f2f5ff", 7.5 if sky == "dusk" else 4.4, (0, 0, 0), math.radians(.5))
elif what == "plane":
    root = far.plane(sky)
    root.rotation_euler = (math.radians(-6), math.radians(-17), math.radians(-20))
elif what == "boat":
    root = far.boat(sky)
    root.rotation_euler = (math.radians(2), math.radians(-1.5), math.radians(16))
else:
    far.cloud(CLOUDS[what], os.path.join(start.OUT, name + ".vdb"))
if what != "moon":
    lamp("Sun", "SUN", place, colour, power * (1 if what.startswith("cloud") else .45), (0, 0, 0), math.radians(size))
start.say("built")

data = bpy.data.cameras.new("Camera")
data.sensor_width, data.lens = 36, 36 * 30 / width
camera = link(bpy.data.objects.new("Camera", data))
camera.location, camera.rotation_euler = Vector(middle) + Vector((0, -30, 0)), (math.pi / 2, 0, 0)
scene.camera = camera
start.cycles(scene, wide, round(wide * ratio), samples, threads=4, transparent=True, bounces=8)
scene.cycles.volume_bounces = 5
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.filepath = os.path.join(start.OUT, name + ".png")
bpy.ops.render.render(write_still=True)
start.say("rendered")
