"""Building blocks for the MediQueue login scene. Runs inside Blender.

Units are metres. x goes right, y goes away from the camera, z goes up.
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

FONT = "C:/Windows/Fonts/seguisb.ttf"
FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"


# Colours and materials ------------------------------------------------------

def rgb(value, alpha=1.0):
    """'#2563eb' as the linear colour Blender works with."""
    if not isinstance(value, str):
        return tuple(value) if len(value) == 4 else (*value, alpha)
    value = value.lstrip("#")
    parts = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in parts], alpha)


class Nodes:
    """Writes a node graph in few words: n("TexNoise", {"Scale": 4}) adds a node and fills its inputs."""

    def __init__(self, tree):
        self.tree = tree
        tree.nodes.clear()

    def __call__(self, kind, inputs=None, **props):
        node = self.tree.nodes.new("ShaderNode" + kind)
        for key, value in props.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.put(node.inputs[key], value)
        return node

    def put(self, socket, value):
        if isinstance(value, bpy.types.Node):
            value = value.outputs[0]
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def mix(self, factor, a, b, blend="MIX"):
        """Mixes two colours. Returns the colour socket."""
        node = self.tree.nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type = "RGBA", blend
        colours = [s for s in node.inputs if s.type == "RGBA"]
        self.put(node.inputs[0], factor)
        self.put(colours[0], a)
        self.put(colours[1], b)
        return next(s for s in node.outputs if s.type == "RGBA")

    def ramp(self, factor, stops, interpolation="LINEAR"):
        node = self.tree.nodes.new("ShaderNodeValToRGB")
        ramp = node.color_ramp
        ramp.interpolation = interpolation
        while len(ramp.elements) < len(stops):
            ramp.elements.new(.5)
        for element, (position, colour) in zip(ramp.elements, stops):
            element.position, element.color = position, rgb(colour)
        self.put(node.inputs[0], factor)
        return node.outputs[0]

    def math(self, operation, a, b=0.0, c=0.0, clamp=False):
        node = self.tree.nodes.new("ShaderNodeMath")
        node.operation, node.use_clamp = operation, clamp
        for socket, value in zip(node.inputs, (a, b, c)):
            self.put(socket, value)
        return node.outputs[0]


INPUTS = {
    "metal": "Metallic", "coat": "Coat Weight", "coat_rough": "Coat Roughness", "sss": "Subsurface Weight",
    "sheen": "Sheen Weight", "spec": "Specular IOR Level", "trans": "Transmission Weight", "ior": "IOR",
    "glow": "Emission Strength", "alpha": "Alpha",
}


def new_material(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    return material, Nodes(material.node_tree)


def mat(name, colour="#cccccc", rough=.5, emit=None, bump=None, vary=0, sss_radius=(.6, .22, .12), sss_scale=.012, **more):
    """A Principled material. bump is (scale, strength), vary makes the colour a little uneven."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    shader = n("BsdfPrincipled", {"Base Color": rgb(colour), "Roughness": rough})
    for key, value in more.items():
        shader.inputs[INPUTS[key]].default_value = value
    if more.get("sss"):
        shader.inputs["Subsurface Radius"].default_value = sss_radius
        shader.inputs["Subsurface Scale"].default_value = sss_scale
    if emit:
        shader.inputs["Emission Color"].default_value = rgb(emit)
    if bump or vary:
        where = n("TexCoord").outputs["Object"]
    if bump:
        noise = n("TexNoise", {"Vector": where, "Scale": bump[0], "Detail": 6.0, "Roughness": .6})
        n.put(shader.inputs["Normal"], n("Bump", {"Height": noise.outputs[0], "Strength": bump[1], "Distance": .004}))
    if vary:
        noise = n("TexNoise", {"Vector": where, "Scale": 5.0, "Detail": 5.0})
        dark = tuple(c * (1 - vary) for c in rgb(colour)[:3]) + (1,)
        n.put(shader.inputs["Base Color"], n.mix(noise.outputs[0], dark, rgb(colour)))
    n("OutputMaterial", {"Surface": shader})
    return material


def fabric(name, colour, rough=.85, weave=420, strength=.25, folds=.35, paint=None):
    """Cloth: a fine weave, soft folds and a little fuzz at the edges. paint gets the nodes and the colour, and gives the colour with a pattern."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    where = n("TexCoord").outputs["Object"]
    fold = n("TexNoise", {"Vector": where, "Scale": 9.0, "Detail": 3.0, "Distortion": 1.2})
    thread = n("TexVoronoi", {"Vector": where, "Scale": float(weave)})
    first = n("Bump", {"Height": fold.outputs[0], "Strength": folds, "Distance": .02})
    second = n("Bump", {"Height": thread.outputs[0], "Strength": strength, "Distance": .001, "Normal": first})
    shader = n("BsdfPrincipled", {
        "Base Color": paint(n, rgb(colour)) if paint else rgb(colour), "Roughness": rough, "Sheen Weight": .25, "Sheen Roughness": .4,
        "Specular IOR Level": .25, "Normal": second,
    })
    n("OutputMaterial", {"Surface": shader})
    return material


def emission(name, colour, strength):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    material, n = new_material(name)
    n("OutputMaterial", {"Surface": n("Emission", {"Color": rgb(colour), "Strength": strength})})
    return material


# Objects --------------------------------------------------------------------

def link(obj, material=None, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    if parent:
        obj.parent = parent
    return obj


def group(name, location=(0, 0, 0), turn=0, scale=1, parent=None):
    """An empty that carries other objects. turn is in degrees around z."""
    empty = bpy.data.objects.new(name, None)
    empty.location, empty.scale = location, (scale,) * 3
    empty.rotation_euler.z = math.radians(turn)
    return link(empty, parent=parent)


def mesh(name, vertices, faces, material=None, smooth=True, parent=None):
    data = bpy.data.meshes.new(name)
    vertices = np.asarray(vertices, dtype=np.float32)
    if isinstance(faces, np.ndarray):
        size = faces.shape[1]
        data.vertices.add(len(vertices))
        data.vertices.foreach_set("co", vertices.ravel())
        data.loops.add(faces.size)
        data.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
        data.polygons.add(len(faces))
        data.polygons.foreach_set("loop_start", np.arange(0, faces.size, size, dtype=np.int32))
        data.update(calc_edges=True)
    else:
        data.from_pydata([tuple(map(float, v)) for v in vertices], [], faces)
        data.update()
    if smooth:
        data.shade_smooth()
    return link(bpy.data.objects.new(name, data), material, parent)


def bevel(obj, width, segments=3, angle=40):
    if width > 0:
        modifier = obj.modifiers.new("Bevel", "BEVEL")
        modifier.width, modifier.segments = width, segments
        modifier.limit_method, modifier.angle_limit = "ANGLE", math.radians(angle)
        modifier.harden_normals = True
        obj.data.shade_smooth()
    return obj


def subdivide(obj, levels=2):
    modifier = obj.modifiers.new("Subdivision", "SUBSURF")
    modifier.levels = modifier.render_levels = levels
    return obj


def box(name, low, high, material, round=.008, segments=3, parent=None):
    (x0, y0, z0), (x1, y1, z1) = low, high
    vertices = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    smallest = min(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0))
    return bevel(mesh(name, vertices, faces, material, parent=parent), min(round, smallest * .49), segments)


def outline(points, depth, name, material, round=.004, segments=3, parent=None):
    """A flat shape in x and z, given as points, that is depth thick towards y."""
    count = len(points)
    vertices = [(x, 0, z) for x, z in points] + [(x, depth, z) for x, z in points]
    faces = [tuple(range(count)), tuple(range(2 * count - 1, count - 1, -1))]
    faces += [(i, i + count, (i + 1) % count + count, (i + 1) % count) for i in range(count)]
    obj = mesh(name, vertices, faces, material, parent=parent)
    if signed_area(points) > 0:
        obj.data.flip_normals()
    return bevel(obj, round, segments, 50)


def signed_area(points):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) / 2


def rounded(width, height, radius, steps=8):
    """The outline of a rectangle with round corners, around the middle."""
    points = []
    for corner, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for step in range(steps + 1):
            angle = math.pi / 2 * (corner + step / steps)
            points.append((sx * (width / 2 - radius) + radius * math.cos(angle), sz * (height / 2 - radius) + radius * math.sin(angle)))
    return points


def plate(name, width, height, radius, depth, material, round=.004, parent=None, location=(0, 0, 0), rotation=(0, 0, 0)):
    obj = outline(rounded(width, height, radius), depth, name, material, round, parent=parent)
    obj.location, obj.rotation_euler = location, rotation
    return obj


def cross(name, size, thickness, depth, material, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), round=.004):
    a, b = size / 2, thickness / 2
    points = [(b, a), (-b, a), (-b, b), (-a, b), (-a, -b), (-b, -b), (-b, -a), (b, -a), (b, -b), (a, -b), (a, b), (b, b)]
    obj = outline(points, depth, name, material, round, parent=parent)
    obj.location, obj.rotation_euler = location, rotation
    return obj


def lathe(name, profile, material, location=(0, 0, 0), sides=40, round=0, parent=None, rotation=(0, 0, 0), ring=False):
    """Turns a profile of (radius, height) points around z, like a pot or a bottle. A ring is open in the middle."""
    if ring:
        profile = [*profile, profile[0]]
    vertices, faces = [], []
    for radius, height in profile:
        for side in range(sides):
            angle = math.tau * side / sides
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), height))
    for ring in range(len(profile) - 1):
        for side in range(sides):
            a, b = ring * sides + side, ring * sides + (side + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    if not ring:
        faces.append(tuple(range(sides - 1, -1, -1)))
        faces.append(tuple(range((len(profile) - 1) * sides, len(profile) * sides)))
    obj = mesh(name, vertices, faces, material, parent=parent)
    obj.location, obj.rotation_euler = location, rotation
    if round:
        bevel(obj, round, 3, 30)
    else:
        obj.data.set_sharp_from_angle(angle=math.radians(35))
    return obj


def rod(name, start, end, radius, material, end_radius=None, sides=24, round=0, parent=None):
    """A straight bar between two points."""
    start, end = Vector(start), Vector(end)
    along = end - start
    last = radius if end_radius is None else end_radius
    obj = lathe(name, [(radius, 0), (last, along.length)], material, start, sides, round, parent)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = along.to_track_quat("Z", "Y")
    return obj


def tube(name, points, radius, material, closed=False, radii=None, parent=None, straight=False, sides=5):
    """A round cable through points. radii scales the thickness at each point."""
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions, data.bevel_depth, data.bevel_resolution = "3D", radius, sides
    data.use_fill_caps, data.resolution_u = True, 14
    spline = data.splines.new("POLY" if straight else "BEZIER")
    items = spline.points if straight else spline.bezier_points
    items.add(len(points) - 1)
    for index, (item, point) in enumerate(zip(items, points)):
        item.co = (*point, 1) if straight else point
        item.radius = radii[index] if radii else 1
        if not straight:
            item.handle_left_type = item.handle_right_type = "AUTO"
    spline.use_cyclic_u = closed
    return link(bpy.data.objects.new(name, data), material, parent)


def text(name, words, size, depth, material, location, rotation=(math.pi / 2, 0, 0), align="LEFT", font=FONT, round=.0015, spacing=1, parent=None):
    data = bpy.data.curves.new(name, "FONT")
    data.body, data.size, data.extrude = words, size, depth
    data.bevel_depth, data.bevel_resolution, data.space_character = round, 2, spacing
    data.align_x, data.align_y = align, "CENTER"
    data.font = bpy.data.fonts.load(font, check_existing=True)
    obj = link(bpy.data.objects.new(name, data), material, parent)
    obj.location, obj.rotation_euler = location, rotation
    return obj


def lamp(name, kind, location, colour, power, target=None, size=.1, parent=None, **props):
    data = bpy.data.lights.new(name, kind)
    data.color, data.energy = rgb(colour)[:3], power
    if kind == "AREA":
        data.size = size
    elif kind == "SUN":
        data.angle = size
    else:
        data.shadow_soft_size = size
    for key, value in props.items():
        setattr(data, key, value)
    obj = link(bpy.data.objects.new(name, data), parent=parent)
    obj.location = location
    if target is not None:
        obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    return obj


# Sculpting with distance fields ---------------------------------------------
# Every shape is a grid of distances to its surface. Shapes melt together with smin and are
# cut out of each other with smax. skin() turns the result into a mesh.

def smin(a, b, k=.02):
    """Joins two shapes. k is how wide the soft seam is."""
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k=.01):
    """Keeps only what is inside both shapes. smax(a, -b) cuts b out of a."""
    return -smin(-a, -b, k)


def turn(x=0, y=0, z=0):
    """A rotation in degrees, for the sculpted shapes."""
    return np.array(Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X"), dtype=np.float32)


class Clay:
    """The space in which something is sculpted: a grid from low to high with cells of the given size."""

    def __init__(self, low, high, cell):
        self.low, self.cell = np.array(low, np.float32), cell
        sizes = [int(math.ceil((h - l) / cell)) + 1 for l, h in zip(low, high)]
        axes = [np.float32(l) + np.arange(s, dtype=np.float32) * np.float32(cell) for l, s in zip(low, sizes)]
        self.x, self.y, self.z = axes[0][:, None, None], axes[1][None, :, None], axes[2][None, None, :]
        self.shape = tuple(sizes)

    def local(self, centre, rotation=None):
        x, y, z = self.x - np.float32(centre[0]), self.y - np.float32(centre[1]), self.z - np.float32(centre[2])
        if rotation is None:
            return x, y, z
        r = rotation
        return tuple(x * r[0, i] + y * r[1, i] + z * r[2, i] for i in range(3))

    def ball(self, centre, radius, rotation=None):
        """A sphere, or an ellipsoid when radius has three values."""
        x, y, z = self.local(centre, rotation)
        if np.isscalar(radius):
            return np.sqrt(x * x + y * y + z * z) - np.float32(radius)
        a, b, c = (np.float32(r) for r in radius)
        k0 = np.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2)
        k1 = np.sqrt((x / a ** 2) ** 2 + (y / b ** 2) ** 2 + (z / c ** 2) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    def limb(self, start, end, radius, end_radius=None):
        """A bar with round ends."""
        a, b = np.array(start, np.float32), np.array(end, np.float32)
        last = radius if end_radius is None else end_radius
        x, y, z = self.local(a)
        d = b - a
        t = np.clip((x * d[0] + y * d[1] + z * d[2]) / max(float(d @ d), 1e-9), 0, 1)
        return np.sqrt((x - d[0] * t) ** 2 + (y - d[1] * t) ** 2 + (z - d[2] * t) ** 2) - (np.float32(radius) + np.float32(last - radius) * t)

    def path(self, points, radii, k=.01):
        """Bars from point to point, with one radius for each point."""
        shape = None
        for (a, ra), (b, rb) in zip(zip(points, radii), zip(points[1:], radii[1:])):
            part = self.limb(a, b, ra, rb)
            shape = part if shape is None else smin(shape, part, k)
        return shape

    def block(self, centre, half, round=.01, rotation=None):
        x, y, z = self.local(centre, rotation)
        qx, qy, qz = (np.abs(v) - np.float32(h - round) for v, h in zip((x, y, z), half))
        outside = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2 + np.maximum(qz, 0) ** 2)
        return outside + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - np.float32(round)

    def plane(self, point, normal):
        """Everything on the side that the normal points away from."""
        normal = np.array(normal, np.float32)
        normal /= np.linalg.norm(normal)
        x, y, z = self.local(point)
        return x * normal[0] + y * normal[1] + z * normal[2]

    def noise(self, scale, seed=0, stretch=(1, 1, 1)):
        """Smooth random values between -1 and 1."""
        lattice = np.random.default_rng(seed).uniform(-1, 1, (32, 32, 32)).astype(np.float32)
        cells, weights = [], []
        for axis, factor in zip((self.x, self.y, self.z), stretch):
            value = axis.ravel() * np.float32(scale * factor) + 700
            whole = np.floor(value)
            part = value - whole
            cells.append(whole.astype(np.int64))
            weights.append(part * part * (3 - 2 * part))
        total = 0
        for i in (0, 1):
            for j in (0, 1):
                for k in (0, 1):
                    corner = lattice[np.ix_((cells[0] + i) % 32, (cells[1] + j) % 32, (cells[2] + k) % 32)]
                    wx = weights[0] if i else 1 - weights[0]
                    wy = weights[1] if j else 1 - weights[1]
                    wz = weights[2] if k else 1 - weights[2]
                    total = total + corner * wx[:, None, None] * wy[None, :, None] * wz[None, None, :]
        return total

    def skin(self, name, shape, material, smooth=2, parent=None):
        """Turns the shape into a mesh (naive surface nets)."""
        d = np.broadcast_to(shape, self.shape)
        inside = d < 0
        count = sum(inside[i:self.shape[0] - 1 + i, j:self.shape[1] - 1 + j, k:self.shape[2] - 1 + k].astype(np.uint8) for i in (0, 1) for j in (0, 1) for k in (0, 1))
        active = (count > 0) & (count < 8)
        cells = np.argwhere(active)
        number = np.full(active.shape, -1, np.int64)
        number[active] = np.arange(len(cells))

        total, hits = np.zeros((len(cells), 3), np.float32), np.zeros(len(cells), np.float32)
        for axis in range(3):
            others = [o for o in range(3) if o != axis]
            for u in (0, 1):
                for v in (0, 1):
                    a = np.zeros(3, np.int64)
                    a[others[0]], a[others[1]] = u, v
                    b = a.copy()
                    b[axis] = 1
                    da, db = d[tuple((cells + a).T)], d[tuple((cells + b).T)]
                    crossed = (da < 0) != (db < 0)
                    t = np.zeros(len(cells), np.float32)
                    t[crossed] = da[crossed] / (da[crossed] - db[crossed])
                    point = np.tile(a.astype(np.float32), (len(cells), 1))
                    point[:, axis] = t
                    total[crossed] += point[crossed]
                    hits += crossed
        vertices = self.low + self.cell * (cells + total / hits[:, None])

        faces = []
        for axis in range(3):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            low, high = [slice(None)] * 3, [slice(None)] * 3
            low[axis], high[axis] = slice(0, -1), slice(1, None)
            edges = np.argwhere(inside[tuple(low)] != inside[tuple(high)])
            edges = edges[(edges[:, u] > 0) & (edges[:, v] > 0) & (edges[:, u] < self.shape[u] - 1) & (edges[:, v] < self.shape[v] - 1)]
            corners = []
            for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                cell = edges.copy()
                cell[:, u] += du
                cell[:, v] += dv
                corners.append(number[tuple(cell.T)])
            quads = np.stack(corners, 1)
            leaving = inside[tuple(edges.T)]
            quads[~leaving] = quads[~leaving][:, ::-1]
            faces.append(quads)
        obj = mesh(name, vertices, np.concatenate(faces), material, parent=parent)
        if smooth:
            modifier = obj.modifiers.new("Smooth", "SMOOTH")
            modifier.factor, modifier.iterations = .5, smooth
        return obj


def along(points, count):
    """count points at equal distances on a smooth line through the given points."""
    points = [Vector(p) for p in points]
    ends = [points[0] * 2 - points[1], *points, points[-1] * 2 - points[-2]]
    fine = []
    for p0, p1, p2, p3 in zip(ends, ends[1:], ends[2:], ends[3:]):
        for step in range(24):
            t = step / 24
            fine.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    fine.append(points[-1])
    lengths = np.cumsum([0] + [(b - a).length for a, b in zip(fine, fine[1:])])
    wanted = np.linspace(0, lengths[-1], count)
    array = np.array([tuple(p) for p in fine])
    return np.stack([np.interp(wanted, lengths, array[:, i]) for i in range(3)], 1)
