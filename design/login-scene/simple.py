"""Simpler shapes for the clinic that you can walk through, because the browser draws all of it again 60 times a second.
walk.py calls install() before it loads the files that build the clinic, and fewer_leaves() after that."""
import math

import bpy
import numpy as np
from mathutils import Vector

import lib


def reach(obj):
    """How long an object is on its longest side, before it is put in its place."""
    points = np.empty(len(obj.data.vertices) * 3, np.float32)
    obj.data.vertices.foreach_get("co", points)
    points = points.reshape(-1, 3)
    return float((points.max(0) - points.min(0)).max()) if len(points) else 0


def install():
    lathe, tube, text, rounded = lib.lathe, lib.tube, lib.text, lib.rounded

    def bevel(obj, width, segments=3, angle=40):
        """One cut on every edge instead of a round one. Soft things keep a few more, and thin ones have none."""
        if width >= .004:
            modifier = obj.modifiers.new("Bevel", "BEVEL")
            modifier.width, modifier.segments = width, 1 if width < .018 else 3
            modifier.limit_method, modifier.angle_limit = "ANGLE", math.radians(angle)
            modifier.harden_normals = True
            obj.data.shade_smooth()
        else:
            obj.data.set_sharp_from_angle(angle=math.radians(35))
        return obj

    def simple_lathe(name, profile, material, location=(0, 0, 0), sides=40, round=0, parent=None, rotation=(0, 0, 0), ring=False):
        wide = max(r for r, _ in profile)
        if wide < .1 and len(profile) > 8:
            profile = [*profile[::3], profile[-1]]
        return lathe(name, profile, material, location, min(sides, max(6, int(8 + 110 * wide))), 0, parent, rotation, ring)

    def simple_tube(name, points, radius, material, closed=False, radii=None, parent=None, straight=False, sides=5):
        thick = radius * max(radii or [1])
        obj = tube(name, points, radius, material, closed, radii, parent, straight, 0 if thick < .005 else 1 if thick < .02 else 2)
        obj.data.resolution_u = 4
        return obj

    def simple_text(*words, **more):
        obj = text(*words, **{**more, "round": 0})
        obj.data.bevel_resolution, obj.data.resolution_u = 0, 3
        return obj

    def smooth(obj, levels=2):
        obj.data.shade_smooth()
        return obj

    lib.bevel, lib.lathe, lib.tube, lib.text, lib.subdivide = bevel, simple_lathe, simple_tube, simple_text, smooth
    lib.rounded = lambda width, height, radius, steps=8: rounded(width, height, radius, 2 if radius < .012 else 3 if radius < .05 else 4)


def fewer_leaves():
    import clinic
    import inside
    leaves = inside.leaves

    def simple_leaves(name, spots, ways, size, material, pick):
        each = {"Crown": 3, "Hedge leaves": 5}.get(name, 1)
        order = np.random.default_rng(1).permutation(len(spots))[:len(spots) // each]  # mixed, so that far away the first few are enough
        return leaves(name, spots[order], ways[order], size * each ** .5 * .92, material, pick)

    def frond(start, way, length, droop, material, pick):
        """The same palm leaf as in clinic.py, with shorter work for every leaflet."""
        way = way.normalized()
        side = way.cross(Vector((0, 0, 1))).normalized()
        steps, point, rib = 34, Vector(start), []
        vertices, faces = [], []
        for i in range(steps + 1):
            t = i / steps
            rib.append(point.copy())
            up = side.cross(way).normalized()
            if t > .10:
                size = length * .34 * math.sin(math.pi * (.16 + .80 * t)) ** .8 * pick.uniform(.9, 1.08)
                wide = .0145 * (1 - .4 * t)
                for sign in (-1, 1):
                    tilt, p, spine = (side * sign + way * (.45 + .5 * t) + up * .12).normalized(), point.copy(), []
                    for _ in range(5):
                        spine.append(p.copy())
                        tilt = (tilt + Vector((0, 0, -1)) * (.20 + .16 * t)).normalized()
                        p = p + tilt * size / 4
                    first = len(vertices)
                    vertices += [spine[0] - way * wide * .6, spine[0] + way * wide * .6, spine[2] - way * wide * .9, spine[2] + way * wide * .9, spine[4]]
                    faces += [(first, first + 1, first + 3), (first, first + 3, first + 2), (first + 2, first + 3, first + 4)]
            way = (way + Vector((0, 0, -1)) * droop / steps).normalized()
            point = point + way * length / steps
        lib.mesh("Frond", vertices, np.array(faces), material)
        rib = rib[::5]
        lib.tube("Rib", rib, .011, lib.mat("Rib", "#7fb35a", .5), radii=[1 - .8 * i / len(rib) for i in range(len(rib))], straight=True).data.bevel_resolution = 0

    def no_grass(*_):
        """walk.js grows its own grass."""
        lib.mesh("Grass", [(0, 0, -9), (.01, 0, -9), (0, .01, -9)], [(0, 1, 2)], clinic.leaf_material("Grass", "#4fbf62", "#1f7a45", .5))

    inside.leaves, clinic.frond, clinic.grass = simple_leaves, frond, no_grass


def thin(obj, faces, keep=None):
    """Brings a sculpted shape down to about this many triangles. keep: the values that say which points should stay close together."""
    now = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if now <= faces:
        return
    modifier = obj.modifiers.new("Thin", "DECIMATE")
    modifier.ratio, modifier.use_collapse_triangulate = faces / now, True
    if keep is not None:
        group = obj.vertex_groups.new(name="Keep")
        steps = np.clip(np.round(np.asarray(keep) * 10), 0, 10).astype(int)
        for step in range(1, 11):
            group.add(np.flatnonzero(steps == step).tolist(), step / 10, "REPLACE")
        modifier.vertex_group, modifier.invert_vertex_group, modifier.vertex_group_factor = "Keep", True, 6
