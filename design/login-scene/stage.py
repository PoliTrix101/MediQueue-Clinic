"""The view of the login scene: the same units as the drawing that it replaces, 640 wide and 500 high in the middle."""
import math

import bpy
from mathutils import Vector

from lib import Nodes, lamp, link

FOCUS, HORIZON, SCALE = 320, 247, 1350  # where the lines meet, and units for each metre at 1 m distance
EYE = Vector((2.637, -10, 1.43))

# A 360° picture is rendered in parts: from and to which height in degrees, and how many times smaller. The middle, where people
# look, is the sharpest. pov.py renders these parts and pov_finish.py joins them.
PARTS = {"": (-52, 44, 1), "_top": (42, 90, 3), "_low": (-90, -50, 2), "far": (-25, 20, 1)}

SKIES = {
    "day": dict(lights=.5, exposure=-.05, view="Khronos PBR Neutral", look="None", sky=[(0, "#dff1ff"), (.12, "#b4d9ff"), (.45, "#7fb3f6"), (1, "#4a86ea")], ground="#a9bcd8", strength=1.0,
                sun=("#fff0d2", 4.6, (-3.4, -5.0, 4.4), .9), fill=("#fff3e4", 560)),
    "dusk": dict(lights=.75, exposure=.25, look="AgX - Medium High Contrast", sky=[(0, "#ffb070"), (.08, "#ff8f7a"), (.25, "#c0609a"), (.6, "#5a3fa0"), (1, "#2a2670")], ground="#4a3a78", strength=.85,
                 sun=("#ff9448", 2.2, (-1.2, 12, 3.5), 1.5), fill=("#c3b2ff", 520)),
    "night": dict(lights=1.0, exposure=.0, look="AgX - Medium High Contrast", sky=[(0, "#3a5cb4"), (.10, "#23418f"), (.4, "#101f5c"), (1, "#060b2b")], ground="#0c1638", strength=.55,
                  sun=("#a9c4ff", .8, (5.5, 5.0, 7.5), 2.5), fill=("#a9beff", 420)),
}


def camera(scene, left, right, top, bottom):
    """Looks at one part of the stage. Every part fits the others, like cut-outs of one picture."""
    data = bpy.data.cameras.new("Camera")
    data.sensor_fit, data.sensor_width = "HORIZONTAL", 36
    width = right - left
    data.lens = SCALE / width * 36
    data.shift_x = ((left + right) / 2 - FOCUS) / width
    data.shift_y = (HORIZON - (top + bottom) / 2) / width
    data.clip_end = 5000
    obj = link(bpy.data.objects.new("Camera", data))
    obj.location, obj.rotation_euler = EYE, (math.pi / 2, 0, 0)
    scene.camera = obj
    return obj


def spot(point):
    """Where a point of the scene is on the stage, in its units."""
    x, y, z = point
    return FOCUS + SCALE * (x - EYE.x) / (y - EYE.y), HORIZON - SCALE * (z - EYE.z) / (y - EYE.y)


def light(scene, sky, far=False):
    look = SKIES[sky]
    world = bpy.data.worlds.new("Sky")
    scene.world = world
    world.use_nodes = True
    n = Nodes(world.node_tree)
    up = n("SeparateXYZ", {0: n("TexCoord").outputs["Generated"]}).outputs[2]
    colour = n.ramp(n("MapRange", {"Value": up, 1: -.02, 2: 1.0}), [(0, look["ground"]), *[(.02 + .98 * p, c) for p, c in look["sky"]]])
    n("OutputWorld", {"Surface": n("Background", {"Color": colour, "Strength": look["strength"]})})
    tint, power, place, size = look["sun"]
    if not (far and sky == "dusk"):  # there the sun itself is in the picture
        lamp("Sun", "SUN", place, tint, power, (0, 0, 0), math.radians(size))
    if look["fill"] and not far:  # soft light from behind the camera, so that nothing in front turns black
        lamp("Fill", "AREA", (-3.5, -9.5, 5.5), look["fill"][0], look["fill"][1], (1.5, 0, 1.0), 7)
    view = scene.view_settings
    if far and sky == "day":  # clear colours for the sea and the hills
        view.view_transform, view.look, view.exposure = "Standard", "None", -.38
    else:
        view.view_transform = look.get("view", "AgX")
        view.look, view.exposure = look["look"], look["exposure"]
    return look["lights"]


def only_glow(scene, path):
    """Renders once more with nothing but the things that shine by themselves. The soft glow around lamps is made from it."""
    for obj in bpy.data.objects:
        if obj.type == "LIGHT" or obj.name == "Canopy end":
            obj.hide_render = True
    for node in scene.world.node_tree.nodes:
        if node.type == "BACKGROUND":
            node.inputs["Strength"].default_value = 0
    engine, render = scene.cycles, scene.render
    engine.samples, engine.use_denoising, engine.max_bounces, engine.use_adaptive_sampling = 12, False, 0, False
    render.image_settings.file_format, render.image_settings.color_mode, render.image_settings.color_depth = "OPEN_EXR", "RGBA", "16"
    render.filepath = path
    bpy.ops.render.render(write_still=True)
