/* The life of the college: cars that drive, people who walk, birds, flags, a banner and what flies in the air. walk.js loads this file.
   Nothing here comes from Blender: the shapes are made below, and get their light from the sun of the sky that you see and from the light
   that lies on the ground where they stand. Metres: x goes right, y goes into the clinic and z goes up. */

const RAD = Math.PI / 180;
const LAWN = -0.122; // the height of the ground behind the gate
const KERB = 0.1; // how much higher the sidewalks are

/* The sun or the moon of every sky, like in stage.py: where it is, and its light on something white. Then the light from above, from the side and from below. thick, low and glows: the haze (HAZE in
   shine.js). rays, tint and bloom: how the finished picture glows (finish there). */
const power = (hex, strong) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((value) => ((value / 255) ** 2.2 * strong) / Math.PI);
const unit = (v) => { const long = Math.hypot(...v) || 1; return v.map((value) => value / long); };
export const SUNS = {
    day: { way: unit([-3.4, -5, 4.4]), light: power(0xfff0d2, 4.6), above: [0.42, 0.6, 0.92], side: [0.42, 0.5, 0.62], below: [0.26, 0.27, 0.22], haze: [0.80, 0.89, 0.97], thick: 0.0011, low: 0.6, glows: 0.34, lamps: 0, windows: 0, rays: 0.55, tint: [0.42, 0.38, 0.28], bloom: 0.14 },
    dusk: { way: unit([-1.2, 12, 3.5]), light: power(0xff9448, 5.5), above: [0.24, 0.12, 0.33], side: [0.36, 0.17, 0.27], below: [0.14, 0.08, 0.12], haze: [0.80, 0.50, 0.58], thick: 0.0018, low: 1.4, glows: 0.85, lamps: 0.8, windows: 0.7, rays: 0.95, tint: [0.62, 0.34, 0.20], bloom: 0.26 },
    night: { way: unit([5.5, 5, 7.5]), light: power(0xa9c4ff, 1.2), above: [0.018, 0.034, 0.105], side: [0.022, 0.034, 0.085], below: [0.014, 0.018, 0.034], haze: [0.075, 0.115, 0.26], thick: 0.0022, low: 2.0, glows: 0.14, lamps: 1, windows: 1, rays: 0.2, tint: [0.16, 0.20, 0.32], bloom: 0.34 },
};

/* The light on something that moves. ground: a picture of the light that lies on the ground, from above. env: what it mirrors (shine.js). */
export const LIGHT = `
    uniform vec3 sun, sunlight, above, side_, below; uniform sampler2D ground; uniform vec4 area; uniform float topped;
    vec3 lies(vec2 p) { return (exp2(textureLod(ground, (p - area.xy) / area.zw, 0.).rgb * log2(1. + topped * 32.)) - 1.) / 32.; }
    float sunny(vec3 lying) { // whether the sun reaches this place
        const vec3 W = vec3(.3, .55, .15); float shade = dot(above, W), full = dot(sunlight, W) * sun.z;
        return smoothstep(.30, .75, (dot(lying, W) - shade * .8) / max(full, .001));
    }
    vec3 lit(vec3 n, vec3 lying, float open) {
        float vis = sunny(lying);
        vec3 air = n.z > 0. ? mix(side_, above, n.z) : mix(side_, below, -n.z);
        vec3 more = max(lying - above - sunlight * sun.z * vis, vec3(0)); // from lamps
        return air * open + sunlight * max(dot(n, sun), 0.) * vis + more * (.55 + .45 * n.z);
    }`;

/* Shapes ---------------------------------------------------------------------------------------------------------- */

/* Collects points: where, which way they look, and four numbers for the shader. */
function clay() {
    const [points, normals, marks, faces] = [[], [], [], []];
    return {
        points, normals, marks, faces,
        /* A smooth sheet of rows and columns. at(i, j) is a point, and mark(i, j) its four numbers. */
        sheet(rows, cols, at, mark, turned = false) {
            const first = points.length / 3;
            const grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (__, j) => at(i, j)));
            const loops = [0, 1].map((way) => (way ? grid.every((row) => near(row[0], row[cols])) : grid[0].every((p, j) => near(p, grid[rows][j]))));
            const pick = (i, j) => grid[loops[0] ? (i + rows) % rows : Math.min(Math.max(i, 0), rows)][loops[1] ? (j + cols) % cols : Math.min(Math.max(j, 0), cols)];
            for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
                const [a, b, c, d] = [pick(i + 1, j), pick(i - 1, j), pick(i, j + 1), pick(i, j - 1)];
                let n = cross(minus(a, b), minus(c, d));
                if (Math.hypot(...n) < 1e-9) n = minus(grid[i][j], middle(grid));
                n = unit(turned ? n.map((value) => -value) : n);
                points.push(...grid[i][j]);
                normals.push(...n);
                marks.push(...mark(i, j));
            }
            for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
                const k = first + i * (cols + 1) + j;
                faces.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
            }
        },
        ball(at, size, mark, many = 8) {
            this.sheet(many, many * 2, (i, j) => { const [a, b] = [(i / many) * Math.PI, (j / many) * Math.PI]; return [at[0] + size[0] * Math.sin(a) * Math.cos(b), at[1] + size[1] * Math.sin(a) * Math.sin(b), at[2] - size[2] * Math.cos(a)]; }, () => mark, true);
        },
        /* A round limb through points: [x, y, z, how wide, how deep], and what mark says at each of them */
        limb(rings, mark, many = 8) {
            this.sheet(rings.length - 1, many, (i, j) => { const [x, y, z, w, d = w] = rings[i]; const a = (j / many) * 2 * Math.PI; return [x + w * Math.cos(a), y + d * Math.sin(a), z]; }, (i) => mark(i), rings[0][2] < rings.at(-1)[2]);
        },
        box([x0, y0, z0], [x1, y1, z1], mark) {
            for (const [axis, way] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
                const [low, high] = [[x0, y0, z0], [x1, y1, z1]];
                const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
                const first = points.length / 3;
                for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
                    const p = [];
                    p[axis] = way > 0 ? high[axis] : low[axis];
                    p[u] = a ? high[u] : low[u];
                    p[v] = b ? high[v] : low[v];
                    points.push(...p);
                    normals.push(...[0, 1, 2].map((k) => (k === axis ? way : 0)));
                    marks.push(...mark);
                }
                faces.push(first, first + 1, first + 2, first, first + 2, first + 3);
            }
        },
    };
}
const minus = (a, b) => a.map((value, i) => value - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const near = (a, b) => Math.hypot(...minus(a, b)) < 1e-6;
const middle = (grid) => { const all = grid.flat(); return [0, 1, 2].map((c) => all.reduce((sum, p) => sum + p[c], 0) / all.length); };
const mix = (a, b, t) => a + (b - a) * t;
const inside = (low, value, high) => Math.min(Math.max(value, low), high);
const ease = (a, b, x) => { const t = inside(0, (x - a) / (b - a), 1); return t * t * (3 - 2 * t); };

/* A smooth line through [x, y] points that never swings over them */
function line(keys) {
    const slope = keys.map(([x, y], i) => {
        if (!i || i === keys.length - 1) { const [a, b] = i ? [keys[i - 1], keys[i]] : [keys[0], keys[1]]; return (b[1] - a[1]) / (b[0] - a[0]); }
        const [p, q] = [(y - keys[i - 1][1]) / (x - keys[i - 1][0]), (keys[i + 1][1] - y) / (keys[i + 1][0] - x)];
        return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
    });
    return (x) => {
        let i = 0;
        while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
        const [[x0, y0], [x1, y1]] = [keys[i], keys[i + 1]];
        const [h, t] = [x1 - x0, inside(0, (x - x0) / (x1 - x0), 1)];
        return y0 * (1 + 2 * t) * (1 - t) ** 2 + h * slope[i] * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + h * slope[i + 1] * t * t * (t - 1);
    };
}

/* Cars. top: the line from the back over the roof to the front, foot: where the windscreen ends, belt: where the windows begin. doors: the gaps between them, from the front.
   Everything else (windows, lamps, gaps, grille) is painted on the smooth body by the shader. */
const CARS = {
    sedan: { foot: 1.1, long: 2.24, wide: 0.89, wheel: 0.325, axles: [1.38, -1.34], low: 0.21, end: 9, top: [[-2.24, 0.74], [-1.95, 0.965], [-1.42, 1.01], [-0.72, 1.40], [-0.1, 1.455], [0.42, 1.40], [1.12, 0.965], [1.75, 0.86], [2.24, 0.62]], belt: [[-2.24, 0.73], [-1.5, 0.96], [0, 0.92], [1.1, 0.90], [2.24, 0.60]], doors: [0.92, -0.06, -1.0], lamps: [0.56, 0.72], tails: [0.66, 0.86] },
    hatch: { foot: 1.06, long: 1.94, wide: 0.85, wheel: 0.305, axles: [1.2, -1.2], low: 0.21, end: 10, top: [[-1.94, 0.86], [-1.86, 1.05], [-1.55, 1.38], [-0.9, 1.50], [-0.1, 1.53], [0.42, 1.46], [1.08, 1.0], [1.6, 0.88], [1.94, 0.64]], belt: [[-1.94, 0.86], [-1.2, 0.98], [0, 0.95], [1.05, 0.92], [1.94, 0.62]], doors: [0.86, -0.08, -0.94], lamps: [0.60, 0.79], tails: [0.80, 1.06] },
    suv: { foot: 1, long: 2.3, wide: 0.94, wheel: 0.375, axles: [1.42, -1.36], low: 0.29, end: 11, top: [[-2.3, 1.02], [-2.22, 1.25], [-2.0, 1.66], [-1.2, 1.78], [-0.1, 1.79], [0.42, 1.70], [1.02, 1.17], [1.8, 1.08], [2.3, 0.84]], belt: [[-2.3, 1.02], [-1.5, 1.14], [0, 1.12], [1, 1.10], [2.3, 0.82]], doors: [0.86, -0.14, -1.06], lamps: [0.74, 0.95], tails: [0.92, 1.26] },
    van: { foot: 1.93, long: 2.42, wide: 0.93, wheel: 0.33, axles: [1.62, -1.38], low: 0.22, end: 12, top: [[-2.42, 1.06], [-2.38, 1.5], [-2.22, 1.92], [-1.4, 2.0], [0.4, 2.0], [1.2, 1.88], [1.95, 1.18], [2.2, 1.0], [2.42, 0.72]], belt: [[-2.42, 1.05], [-1, 1.14], [0.6, 1.12], [1.9, 1.06], [2.42, 0.7]], doors: [1.36, 0.36, -0.86], lamps: [0.68, 0.92], tails: [0.80, 1.22] },
    jeepney: { foot: 1.28, long: 2.9, wide: 0.93, wheel: 0.375, axles: [1.95, -1.55], low: 0.33, end: 14, top: [[-2.9, 1.3], [-2.87, 1.9], [-2.75, 2.1], [-1.6, 2.13], [0.7, 2.13], [1.02, 2.06], [1.3, 1.28], [2.2, 1.22], [2.75, 1.17], [2.9, 0.92]], belt: [[-2.9, 1.28], [0.9, 1.30], [1.3, 1.24], [2.9, 0.9]], doors: [1.1, 0.42, 0.42], lamps: [0.82, 1.04], tails: [0.72, 0.92] },
};

function carBody(kind, fine = 1) {
    const { long, wide, low, end, top, belt } = CARS[kind];
    const [roof, sill] = [line(top), line(belt)];
    const [rows, cols] = [56 * fine, 48 * fine];
    const made = clay();
    const ring = (x) => {
        const share = Math.abs(x) / long;
        const round = Math.max(1 - share ** end, 0) ** (1 / end); // both ends are round
        const w = wide * (1 - 0.13 * share ** 3) * mix(0.35, 1, round ** 0.6);
        const [zb, zt] = [sill(x), roof(x)];
        const bottom = low + 0.10 * share ** 6;
        const glass = ease(0.02, 0.3, zt - zb);
        const at = (a, b) => [mix(a[0], b[0], glass), mix(a[1], b[1], glass)];
        const half = [[0, bottom], [w * 0.84, bottom], [w * 0.96, bottom + 0.05], [w, bottom + 0.15], [w * 1.012, mix(bottom, zb, 0.52)], [w * 1.0, mix(bottom, zb, 0.80)], [w * 0.98, zb - 0.045], [w * 0.945, zb - 0.004],
            at([w * 0.80, mix(zb, zt, 0.6) + 0.012], [w * 0.905, zb + 0.03]), at([w * 0.55, zt + 0.008], [w * (kind === 'van' || kind === 'jeepney' ? 0.85 : 0.76), zt - 0.12]), at([w * 0.28, zt + 0.012], [w * (kind === 'van' || kind === 'jeepney' ? 0.74 : 0.60), zt - 0.018]), [0, zt + 0.014]];
        const mid = (bottom + zb) / 2;
        return (v) => { // v goes from 0, below, to 11, on the roof
            const i = Math.min(Math.floor(v), 10);
            const t = v - i;
            const p = [half[Math.max(i - 1, 0)], half[i], half[i + 1], half[Math.min(i + 2, 11)]];
            const c = [0, 1].map((k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t * 0.55 + (3 * (p[2][k] - p[1][k]) * 2 - 0.55 * (2 * (p[2][k] - p[0][k]) + (p[3][k] - p[1][k]))) * t * t + (2 * (p[1][k] - p[2][k]) * 2 + 0.55 * (p[2][k] - p[0][k] + p[3][k] - p[1][k])) * t ** 3));
            return [Math.max(c[0], 0) * mix(0.0, 1, Math.min(round * 1.6, 1)), mix(mid, c[1], Math.min(round * 1.25, 1))];
        };
    };
    made.sheet(rows, cols, (i, j) => {
        const t = (i / rows) * 2 - 1;
        const x = long * Math.sign(t) * (1 - (1 - Math.abs(t)) ** 1.55); // more rows at both ends
        const u = (j / cols) * 2 - 1;
        const [y, z] = ring(x)(Math.abs(u) * 11);
        return [x, u < 0 ? y : -y, z];
    }, (i, j) => [Math.abs((j / cols) * 2 - 1) * 11, 0, 0, 0]);
    for (const side of [1, -1]) { // the mirrors, and the dark arches behind the wheels
        const x = CARS[kind].doors[0] - 0.12;
        made.ball([x, side * (wide + 0.08), sill(x) + 0.09], [0.065, 0.105, 0.075], [20, 0, 0, 0], 5);
        for (const axle of CARS[kind].axles) { // half a tunnel around the wheel, and the wall behind it
            const r = CARS[kind].wheel + 0.065;
            made.sheet(1, 14, (i, j) => {
                const a = ((j / 14) * 1.24 - 0.12) * Math.PI;
                const x = axle + r * Math.cos(a);
                const share = Math.abs(x) / long;
                return [x, side * (i ? wide * (1 - 0.13 * share ** 3) * mix(0.35, 1, Math.max(1 - share ** end, 0) ** (0.6 / end)) - 0.035 : wide - 0.36), Math.max(CARS[kind].wheel + r * Math.sin(a), low)];
            }, () => [21, 0, 0, 0]);
            made.box([axle - r, side * (wide - 0.355) - 0.005, low], [axle + r, side * (wide - 0.355) + 0.005, CARS[kind].wheel + r], [21, 0, 0, 0]);
        }
    }
    if (kind === 'jeepney') { // the rack on the roof, the horse and the horns that no jeepney goes without
        for (const y of [-0.62, 0.62]) made.limb([[-2.3, y, 2.17, 0.018], [-2.3, y, 2.34, 0.018]], () => [22, 0, 0, 0], 5);
        for (const y of [-0.62, 0.62]) made.box([-2.32, y - 0.015, 2.32], [0.5, y + 0.015, 2.35], [22, 0, 0, 0]);
        for (let i = 0; i < 6; i++) made.box([-2.32 + i * 0.56, -0.62, 2.32], [-2.29 + i * 0.56, 0.62, 2.35], [22, 0, 0, 0]);
        made.ball([2.35, 0, 1.36], [0.11, 0.035, 0.09], [22, 0, 0, 0], 5);
        made.box([-3.02, -0.62, 0.42], [-2.86, 0.62, 0.47], [22, 0, 0, 0]);
    }
    return made;
}

/* A wheel around its own middle: tire, rim and five spokes. It turns around y. */
function wheel() {
    const made = clay();
    const ringed = (keys, part) => made.sheet(keys.length - 1, 28, (i, j) => { const [r, y] = keys[i]; const a = (j / 28) * 2 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }, (i) => [part, keys[i][0], 0, 0]);
    ringed([[0.62, -0.30], [0.80, -0.36], [0.95, -0.34], [1.0, -0.26], [1.0, 0.26], [0.95, 0.34], [0.80, 0.36], [0.66, 0.32]], 30);
    ringed([[0.68, 0.33], [0.66, 0.30], [0.61, 0.12], [0.60, -0.28]], 31);
    ringed([[0.60, 0.0], [0.01, 0.0]], 33); // the brake behind the spokes
    made.sheet(3, 28, (i, j) => { const [r, y] = [[0.17, 0.10], [0.16, 0.24], [0.10, 0.27], [0.005, 0.28]][i]; const a = (j / 28) * 2 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }, () => [31, 0.1, 0, 0]);
    for (let s = 0; s < 5; s++) for (const twin of [-0.11, 0.11]) {
        const a = (s / 5) * 2 * Math.PI;
        const put = (r, off, y) => [r * Math.cos(a) - off * Math.sin(a), y, r * Math.sin(a) + off * Math.cos(a)];
        made.sheet(1, 4, (i, j) => { const [r, wide, y] = i ? [0.64, 0.045, 0.27] : [0.12, 0.035, 0.24]; const [o, d] = [[-1, -1], [-0.7, 0], [0.7, 0], [1, -1], [1, -1]][j]; return put(r, twin * (i ? 1.5 : 0.5) + o * wide, y + d * 0.09); }, () => [31, 0.4, 0, 0], true);
    }
    return made;
}

/* People, 1.70 m tall, with the bones of BONES. The second number says how much a point follows its bone and not the one before.
   The third is what it is: 0 skin, 1 hair, 2 shirt, 3 trousers or skirt, 4 shoes, 5 bag, 6 the head with its face. */
const BONES = [[-1, [0, 0, 0.9]], [0, [0, 0, 1.0]], [1, [0, 0, 1.40]], [1, [0.165, 0, 1.33]], [1, [-0.165, 0, 1.33]], [3, [0.205, 0, 1.07]], [4, [-0.205, 0, 1.07]], [0, [0.082, 0, 0.88]], [0, [-0.082, 0, 0.88]], [7, [0.088, 0, 0.47]], [8, [-0.088, 0, 0.47]], [9, [0.09, 0, 0.09]], [10, [-0.09, 0, 0.09]]];
const LOOKS = { trousers: {}, skirt: { skirt: true, bun: true }, slacks: { long: true }, sporty: { bag: false, card: false }, sportyBun: { bun: true, bag: false, card: false } };
function body({ skirt, long, bun, bag = true, card = true }) {
    const made = clay();
    const all = (bone, what, share = 1) => () => [bone, share, what, 0];
    // The body: hips, waist, chest and shoulders
    made.limb([[0, 0.005, 0.80, 0.03, 0.03], [0, 0.005, 0.82, 0.125, 0.098], [0, 0.004, 0.90, 0.147, 0.112], [0, 0.002, 0.985, 0.140, 0.105]], (i) => [0, 1, 3, 0], 12);
    if (bun) made.ball([0, 0.142, 1.60], [0.052, 0.046, 0.050], [2, 1, 1, 0], 7);
    if (card) made.box([-0.027, -0.128, 1.035], [0.027, -0.119, 1.118], [1, 1, 8, 0]); // the college ID on its lanyard
    made.limb([[0, 0.004, 0.905, 0.165, 0.130], [0, 0.002, 1.04, 0.145, 0.110], [0, 0, 1.18, 0.152, 0.112], [0, 0.002, 1.30, 0.168, 0.106], [0, 0.004, 1.36, 0.140, 0.088], [0, 0.004, 1.405, 0.066, 0.060]], (i) => [1, [0.2, 0.6, 1, 1, 1, 1][i], 2, 0], 14);
    made.limb([[0, 0.004, 1.37, 0.048, 0.048], [0, -0.002, 1.47, 0.045, 0.047]], (i) => [2, i ? 1 : 0.2, 0, 0], 8); // neck
    made.ball([0, -0.012, 1.565], [0.112, 0.124, 0.142], [2, 1, 6, 0], 12);
    made.sheet(8, 18, (i, j) => { // hair: a cap that is open at the face
        const b = (j / 18) * 2 * Math.PI;
        const front_ = Math.max(-Math.sin(b), 0);
        const down = mix(long ? 2.15 : 1.75, 1.02, ease(0.35, 0.8, front_));
        const a = (i / 8) * down;
        const thick = 1.09 + 0.05 * Math.sin(b * 3 + i) * (i / 8) + (long && i > 5 ? 0.05 : 0);
        return [0.112 * thick * Math.sin(a) * Math.cos(b), -0.008 + 0.127 * thick * Math.sin(a) * Math.sin(b), 1.572 + 0.142 * thick * Math.cos(a) - (long ? 0.16 * ease(5, 8, i) * (1 - front_) : 0)];
    }, () => [2, 1, 1, 0]);
    for (const [side, up, fore] of [[1, 3, 5], [-1, 4, 6]]) {
        const [x, e] = [0.165 * side, 0.205 * side];
        made.limb([[x * 0.86, 0, 1.375, 0.03], [x, 0, 1.36, 0.058], [x * 1.08, 0, 1.29, 0.056], [mix(x, e, 0.6), 0, 1.17, 0.052], [mix(x, e, 0.65), 0, 1.165, 0.04]], (i) => [up, [0.3, 0.6, 1, 1, 1][i], 7, 0], 9); // sleeve
        made.limb([[mix(x, e, 0.55), 0, 1.18, 0.037], [e, 0, 1.09, 0.034], [e, 0, 1.05, 0.033], [e * 1.02, -0.004, 0.94, 0.028], [e * 1.03, -0.006, 0.845, 0.022]], (i) => [i < 2 ? up : fore, i === 2 ? 0.6 : 1, 0, 0], 8);
        made.ball([e * 1.03, -0.012, 0.80], [0.021, 0.034, 0.052], [fore, 1, 0, 0], 5);
    }
    for (const [side, thigh, shin, foot] of [[1, 7, 9, 11], [-1, 8, 10, 12]]) {
        const [x, k] = [0.082 * side, 0.088 * side];
        const bare = skirt ? 0 : 3;
        const hem = 0.10;
        made.limb(skirt ? [[x, 0.004, 0.72, 0.03, 0.03], [x, 0.004, 0.70, 0.056, 0.058], [mix(x, k, 0.5), 0.002, 0.62, 0.056, 0.058], [k, 0, 0.52, 0.052, 0.054]] : [[x, 0.004, 0.90, 0.078, 0.092], [x, 0.004, 0.80, 0.082, 0.090], [mix(x, k, 0.5), 0.002, 0.66, 0.070, 0.076], [k, 0, 0.52, 0.058, 0.060]], (i) => [thigh, skirt ? 1 : [0.3, 0.8, 1, 1][i], bare, 0], 9);
        made.limb([[k, 0, 0.525, 0.058, 0.060], [k, 0, 0.44, skirt ? 0.047 : 0.056, skirt ? 0.050 : 0.058], [k, 0.012, 0.32, skirt ? 0.046 : 0.054, skirt ? 0.052 : 0.058], [k, 0.004, hem > 0.2 ? 0.1 : hem, skirt ? 0.030 : 0.050, skirt ? 0.032 : 0.054]], (i) => [shin, [0.35, 0.8, 1, 1][i], skirt ? 0 : 3, 0], 9);
        made.limb([[0.09 * side, -0.035, 0.0, 0.044, 0.108], [0.09 * side, -0.035, 0.03, 0.050, 0.118], [0.09 * side, -0.020, 0.065, 0.044, 0.092], [0.09 * side, 0.008, 0.105, 0.034, 0.042]], (i) => [foot, i === 3 ? 0.5 : 1, 4, 0], 10);
    }
    if (skirt) made.sheet(5, 20, (i, j) => { const [a, t] = [(j / 20) * 2 * Math.PI, i / 5]; const r = [0.138, 0.152, 0.163, 0.167, 0.165, 0.162][i]; return [r * Math.cos(a), 0.005 + r * [0.7, 0.75, 0.86, 0.9, 0.9, 0.9][i] * Math.sin(a), mix(0.985, 0.51, t)]; }, (i, j) => { const c = Math.cos((j / 20) * 2 * Math.PI); return [c > 0 ? 7 : 8, 0.7 * (i / 5) ** 1.1 * Math.abs(c) ** 0.45, 3, 0]; }); // narrow, down to the knees
    if (bag) {
        made.sheet(6, 14, (i, j) => { const [a, b] = [(i / 6) * Math.PI, (j / 14) * 2 * Math.PI]; const r = Math.sin(a) ** 0.45; return [0.125 * r * Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.6, 0.165 + 0.072 * r * Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.7, 1.17 - 0.175 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6]; }, () => [1, 1, 5, 0], true);
        const STRAP = [[0.09, 0.115, 1.27], [0.09, 0.092, 1.345], [0.09, 0.050, 1.392], [0.09, -0.010, 1.404], [0.09, -0.060, 1.383], [0.09, -0.099, 1.310], [0.09, -0.107, 1.200], [0.094, -0.103, 1.095], [0.122, -0.082, 1.030], [0.156, -0.020, 1.000], [0.146, 0.070, 1.010], [0.108, 0.140, 1.035]]; // over the shoulder, down the chest and back under the arm
        for (const side of [-1, 1]) made.sheet(STRAP.length - 1, 2, (i, j) => { const [x, y, z] = STRAP[i]; const low = i > 7 ? 1 : 0; return [side * x + (j - 1) * 0.019 * (1 - low), y, z + (j - 1) * 0.017 * low * -side]; }, () => [1, 1, 5, 0], true);
    }
    return made;
}

/* The shaders ----------------------------------------------------------------------------------------------------- */

const SHAPE = `layout(location = 0) in vec3 point; layout(location = 1) in vec3 normal_; layout(location = 2) in vec4 mark; uniform mat4 clip, home;`;
const makeShaders = (HEAD, ENV) => {
    const NOTHING = `#version 300 es
        precision mediump float; void main() {}`;
    const car = `#version 300 es
        ${SHAPE}
        uniform vec3 stand; // where the car is, for the light on it
        out vec3 at, own, n; out vec4 what;
        void main() { own = point; what = mark; vec4 p = home * vec4(point, 1); at = p.xyz; n = mat3(home) * normal_; gl_Position = clip * p; }`;
    const folk = `#version 300 es
        ${SHAPE}
        uniform mat4 bones[13]; const int BEFORE[13] = int[13](0, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, 9, 10);
        out vec3 at, own, n; flat out int what;
        void main() {
            int one = int(mark.x + .5); own = point; what = int(mark.z + .5);
            mat4 turn = bones[BEFORE[one]] * (1. - mark.y) + bones[one] * mark.y;
            vec4 p = home * (turn * vec4(point, 1)); at = p.xyz; n = normalize(mat3(home) * (mat3(turn) * normal_)); gl_Position = clip * p;
        }`;
    const cloth = `#version 300 es
        ${SHAPE}
        uniform vec4 hangs; uniform vec3 blowing; uniform float time; uniform vec2 sized; // hangs: which picture, a number of its own, and 1 when it hangs from above. blowing: where the wind goes, and how strong it is.
        out vec3 at, n; out vec2 on; flat out float picture;
        void main() {
            on = point.xy; picture = hangs.x; float free = hangs.z > .5 ? 1. - on.y : on.x, t = time * (hangs.z > .5 ? 2.6 : 5.) + hangs.y * 9.;
            float strong = blowing.z, long_ = hangs.z > .5 ? on.x * 5. + on.y * 3. : on.x * 7.5 - on.y * 1.6;
            float wave = sin(long_ - t) + .45 * sin(long_ * 1.9 - t * 1.63 + 1.) + .25 * sin(on.y * 6. + t * .8), size_ = free * (.05 + .13 * strong) * (hangs.z > .5 ? 1.5 : 1.);
            vec3 p = vec3(on.x * sized.x, wave * size_ * sized.x * .55, on.y * sized.y);
            if (hangs.z > .5) p.y += free * free * strong * .5 * sized.y; else p.z -= free * free * (1. - clamp(strong * 1.3, 0., 1.)) * sized.x * .42;
            float dx = (cos(long_ - t) + .85 * cos(long_ * 1.9 - t * 1.63 + 1.)) * size_ * .55 * (hangs.z > .5 ? 5. : 7.5);
            at = (home * vec4(p, 1)).xyz; n = normalize(mat3(home) * vec3(-dx, 1, -.15 * dx)); gl_Position = clip * vec4(at, 1);
        }`;
    const birds = `#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec4 bird; layout(location = 2) in vec4 flies; // bird: where, and which way. flies: how the wings stand, how it leans, how large
        uniform mat4 clip; out vec3 at; out float wing;
        void main() {
            float up = abs(point.y) * flies.x, c = cos(bird.w), s = sin(bird.w); vec3 p = point; wing = abs(point.y);
            p.z += up * (.8 + .5 * wing); p.y *= 1. - .25 * abs(flies.x) * wing; p.z += p.y * flies.y; p *= flies.z;
            at = bird.xyz + vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); gl_Position = clip * vec4(at, 1);
        }`;
    return {
        car: [car, `${HEAD}
            ${LIGHT} ${ENV}
            in vec3 at, own, n; in vec4 what; uniform mat4 home; uniform vec3 stand, paint, second; uniform vec4 body, lamps, tails, doors; uniform vec2 axles; uniform sampler2D plates; uniform vec4 state; uniform vec4 lines;
            // body: half as long and wide, the wheels, and which kind. lamps, tails: low, high. doors: three gaps and the lowest edge. state: head lamps, brakes, blinkers (-1 left, 1 right), and its plate. lines: where the belt is, behind and before
            float box2(vec2 p, vec2 a, vec2 b, float r) { vec2 d = abs(p - (a + b) * .5) - (b - a) * .5 + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
            float gap(float d, float w) { float s = fwidth(d) + 1e-4; return (1. - smoothstep(w, w + s * 1.5, abs(d))) * min(1., 2.5 * w / s); }
            vec3 cabin(vec3 from, vec3 way) { // what you see through the glass: seats, and light from the other side
                vec3 inv = 1. / (way + vec3(1e-5)), seen = vec3(.05, .052, .058); float first = 9.;
                for (int i = 0; i < 6; i++) {
                    bool van = body.w > 2.5; float row = i < 4 ? .08 : -.78 - (van ? .2 : 0.), y = i < 4 ? (i < 2 ? .36 : -.36) : 0., z = lines.x;
                    vec3 low = i < 4 ? (i % 2 == 0 ? vec3(row - .12, y - .23, z - .42) : vec3(row - .08, y - .11, z + .17)) : i == 4 ? vec3(row - .12, -.62, z - .40) : vec3(doors.x - .12, -.66, z - .30);
                    vec3 high = i < 4 ? (i % 2 == 0 ? vec3(row + .06, y + .23, z + .15) : vec3(row + .02, y + .11, z + .34)) : i == 4 ? vec3(row + .06, .62, z + .16) : vec3(doors.x + .3, .66, z + .01);
                    vec3 a = (low - from) * inv, b = (high - from) * inv, l = min(a, b), h = max(a, b); float in_ = max(max(l.x, l.y), l.z), out_ = min(min(h.x, h.y), h.z);
                    if (in_ < out_ && out_ > 0. && in_ < first) { first = max(in_, 0.); vec3 hit = from + way * first; seen = (i == 5 ? vec3(.045) : vec3(.10, .092, .085)) * (.30 + .60 * smoothstep(low.z, high.z, hit.z)); }
                }
                vec3 end = (sign(way) * vec3(body.x * .62, body.y * .84, 9.) - from) * inv; float far_ = min(abs(end.x), abs(end.y)), high_ = from.z + way.z * far_;
                float open = first > 8. ? smoothstep(lines.x + .02, lines.x + .08, high_) * (1. - smoothstep(lines.z - .16, lines.z - .1, high_)) : 0.;
                return mix(seen * (above + side_), vec3(-1), open);
            }
            void main() {
                float part = what.x; vec3 lying = lies(stand.xy), way = normalize(at - eye), nn = normalize(n), albedo = paint, glow = vec3(0); float rough = .06, coat = 1., metal = 0., open = 1.;
                float x = own.x, y = abs(own.y), z = own.z, ends = sign(x), v = part;
                vec3 flat_ = normalize(own.xyz - vec3(clamp(own.x, -body.x + .5, body.x - .5), 0, .7));
                float dust = texture(grain, own.xz * .7 + own.y * .3).r, belt = mix(lines.x, lines.y, smoothstep(0., body.x, x));
                if (part < 12.) {
                    for (int i = 0; i < 2; i++) { // the arches are open, with a lip around them
                        float d = distance(vec2(x, z), vec2(i == 0 ? axles.x : axles.y, body.z)) - body.z - .055;
                        if (d < 0. && y > body.y * .55) discard;
                        if (y > body.y * .6) { albedo = mix(albedo, vec3(.018), 1. - smoothstep(.022, .03, d)); open *= smoothstep(-.02, .05, d) * .4 + .6; }
                    }
                    vec3 nl = normalize(transpose(mat3(home)) * nn); bool jeep = body.w > 3.5, van = body.w > 2.5;
                    float front = smoothstep(.12, .3, abs(nl.x)), glassy = 0., line_ = 0.;
                    if (z > belt + .03 && v > 7.9) { // glass: at the sides between the posts, and before and behind
                        float s = 1. - smoothstep(.0, .012, box2(vec2(v, 0), vec2(8.06, -1), vec2(8.95, 1), .04));
                        float posts = min(abs(x - doors.y), van ? abs(x - doors.z) : abs(x - doors.z + .02)) - (van ? .055 : .04);
                        if (v < 9.02) glassy = s * smoothstep(0., .012, posts) * (jeep && x < doors.y ? 0. : 1.);
                        else glassy = smoothstep(.20, .26, abs(nl.x)) * smoothstep(9.12, 9.2, v) * smoothstep(belt + .05, belt + .065, z) * (jeep && x < 0. ? 0. : 1.);
                        glassy *= smoothstep(lines.w + .01, lines.w - .01, x); // the hood begins there
                        if (jeep && x < doors.y && v < 9.02 && v > 8.06) { // open at the sides, with a rail
                            float bay = abs(fract((x + .3) / .62) - .5) * .62; glassy = smoothstep(.04, .05, bay);
                        }
                    }
                    if (v > 2.6 && v < 7.7 && !(jeep && x < doors.y)) for (int i = 0; i < 3; i++) line_ = max(line_, gap(x - doors[i] - .05 * smoothstep(.55, .2, z) * (i == 2 ? -4. * smoothstep(.75, .3, z) : 0.), .004));
                    if (v > 2.6 && v < 7.8 && x < doors.x && x > doors.z) line_ = max(line_, gap(z - doors.w - .13, .004));
                    line_ = max(line_, gap(x - (body.x - .30 - .10 * smoothstep(.2, .8, y)), .0035) * step(v, 5.6) + gap(x + body.x - .28, .0035) * step(v, 5.6)); // bumpers
                    if (v > 7.) line_ = max(line_, max(gap(x - doors.x - .28, .004) * step(v, 10.9) * step(z, belt + .16), gap(v - 7.55, .02) * step(doors.x + .28, x)));
                    float grip = 1. - smoothstep(0., .008, min(box2(vec2(x, z), vec2(doors.y + .06, belt - .135), vec2(doors.y + .24, belt - .105), .012), box2(vec2(x, z), vec2(doors.z + .10, belt - .135), vec2(doors.z + .28, belt - .105), .012)));
                    albedo = mix(albedo, second, jeep ? smoothstep(.02, .0, abs(fract((z - .1 * sin(x * 2.4)) * 4.2) - .5) - .16) * step(v, 7.6) * step(2.7, v) : 0.);
                    albedo *= 1. - .86 * line_; albedo = mix(albedo, albedo * 1.5 + .06, grip * step(6., v + 1.) * step(v, 7.6));
                    float low_ = 1. - smoothstep(doors.w + .055, doors.w + .065, z); albedo = mix(albedo, vec3(.022), low_); coat *= 1. - low_ * .8;
                    vec2 face = vec2(y, z); float px = fwidth(z) + 1e-4;
                    if (x > body.x - .62 && nl.x > .10) { // the front: lamps, grille and plate
                        float eye_ = box2(face, vec2(body.y * .50, lamps.x), vec2(body.y * .93, lamps.y), .05), bulb = min(distance(face, vec2(body.y * .64, mix(lamps.x, lamps.y, .5))), distance(face, vec2(body.y * .80, mix(lamps.x, lamps.y, .52)))) - .036;
                        float on = 1. - smoothstep(-px, px, eye_); albedo = mix(albedo, mix(vec3(.30), vec3(.75), smoothstep(px, -px, bulb)), on); albedo *= 1. - .8 * gap(eye_, .006);
                        glow += on * state.x * vec3(1., .93, .78) * (.5 + 7. * smoothstep(.03, -.01, bulb)); glow += on * step(.5, state.z * -sign(own.y)) * vec3(2.4, .8, .02) * step(body.y * .84, y);
                        float grill = box2(face, vec2(-1, lamps.x - .20), vec2(body.y * (jeep ? .42 : .56), lamps.x - .015 + (jeep ? .16 : 0.)), .03), bars = smoothstep(.35, .5, abs(fract(z * 34.) - .5) * 2.); float g = 1. - smoothstep(-px, px, grill);
                        albedo = mix(albedo, mix(vec3(.012), vec3(.35), bars * min(1., .012 / px) * .6), g); albedo = mix(albedo, vec3(.6), gap(grill, .007)); coat *= 1. - .6 * g;
                    }
                    if (x < -body.x + .34 && nl.x < -.10) {
                        float eye_ = box2(face, vec2(body.y * (van ? .74 : .58), tails.x), vec2(body.y * .95, tails.y), .03), on = 1. - smoothstep(-px, px, eye_), white = step(tails.y - .05, z);
                        vec2 mid = vec2(body.y * (van ? .845 : .765), mix(tails.x, tails.y - .05, .5)); float ribs = .55 + .65 * smoothstep(.1, .4, abs(fract(z * 46.) - .5)), ring = smoothstep(.012, .004, abs(distance(face, mid) - min(.055, (tails.y - tails.x) * .34)));
                        albedo = mix(albedo, mix(vec3(.30, .010, .008) * ribs + vec3(.35, .05, .04) * ring, vec3(.62, .60, .56) * ribs, white), on); albedo *= 1. - .7 * gap(eye_, .006);
                        glow += on * (1. - white) * vec3(1., .035, .02) * (state.x * .55 + state.y * 3.4); glow += on * step(.5, state.z * -sign(own.y)) * vec3(2.2, .7, .02) * white;
                        line_ = gap(box2(face, vec2(-1, tails.x - .06), vec2(body.y * .72, 9.), .05), .004); albedo *= 1. - .8 * line_;
                    }
                    if (abs(x) > body.x - .2 && abs(nl.x) > .3) { // number plates
                        vec2 p = vec2(own.y * ends, z - (x > 0. ? lamps.x - .25 : tails.x - .10 + (van ? .02 : 0.))) / vec2(.44, .15) + .5;
                        if (all(lessThan(abs(p - .5), vec2(.5)))) { albedo = texture(plates, vec2((p.x + mod(state.w, 4.)) / 4., (1. - p.y + floor(state.w / 4.)) / 4.)).rgb; coat = .3; }
                    }
                    float dirt = smoothstep(.62, .2, z - doors.w * .5) * (.25 + .6 * dust) * (1. - glassy); albedo = mix(albedo, vec3(.20, .17, .13), dirt * .42); coat *= 1. - dirt * .7;
                    if (glassy > .5) {
                        mat3 back = transpose(mat3(home)); vec3 local = back * way, in_ = cabin(own, local), through = in_.x < 0. ? tone_(env(at, way, .1)) * vec3(.62, .68, .66) : tone(in_);
                        float edge = .04 + .96 * pow(1. - abs(dot(way, nn)), 5.); vec3 over = tone_(env(at, reflect(way, nn), .02));
                        colour = vec4(hazed(mix(through, over, clamp(edge * 1.3 + .05, 0., 1.)) + vec3(.02, .03, .03)), 1); return;
                    }
                }
                else if (part < 20.5) albedo = paint;
                else if (part < 21.5) { albedo = vec3(.008); coat = 0.; open = .3; }
                else if (part < 22.5) { albedo = vec3(.55); metal = 1.; rough = .2; }
                else if (part < 30.5) { float r = what.y, ribs = step(.5, fract(atan(own.z, own.x) * 22.)); albedo = vec3(.022) * (r > .96 ? .7 + .5 * ribs : 1.) + .02 * dust * smoothstep(.7, 1., r); coat = .06; rough = .6; }
                else if (part < 32.5) { albedo = vec3(.56, .57, .59); metal = 1.; rough = .16; open = .5 + .5 * smoothstep(-.1, .25, own.y); }
                else { albedo = vec3(.05); coat = .2; rough = .4; open = .35; }
                float under = smoothstep(-.02, .42, own.z) * .5 + .5; if (part > 29.) under = .8;
                vec3 seen = albedo * (1. - metal * .75) * lit(nn, lying, open * under) + glow;
                float edge = pow(1. - abs(dot(way, nn)), 5.), share = (metal > .5 ? .55 : .035 + .55 * edge) * coat * open; vec3 over = reflect(way, nn);
                float hot = pow(max(dot(over, sun), 0.), 420.) * sunny(lying) * coat; seen += sunlight * hot * 7. + (metal < .5 ? sunlight * pow(max(dot(over, sun), 0.), 28.) * .05 * sunny(lying) * coat : vec3(0));
                colour = vec4(hazed(mix(tone(seen), tone_(env(at, over, rough)), clamp(share, 0., 1.))), 1);
            }`],
        carDark: [car, NOTHING],
        folk: [folk, `${HEAD}
            ${LIGHT}
            in vec3 at, own, n; flat in int what; uniform vec3 stand, looks[7]; uniform vec2 face; // face: how far the eyes are shut, and 1 for the sports uniform
            void main() {
                vec3 nn = normalize(n), way = normalize(at - eye), lying = lies(stand.xy), albedo = looks[what == 7 ? 2 : min(what, 5)]; if (dot(way, nn) > 0.) nn = -nn;
                float open = 1.; vec3 p = own;
                if (what == 6) { // eyes, brows, mouth and cheeks are painted on the head
                    albedo = looks[0]; vec2 q = vec2(abs(p.x), p.z - 1.553);
                    float e = length((q - vec2(.043, .004)) / vec2(.0155, mix(.021, .003, face.x))), s = fwidth(e);
                    if (p.y < -.03) {
                        albedo = mix(albedo, looks[0] * vec3(1.08, .72, .68), .55 * smoothstep(.035, .0, distance(q, vec2(.062, -.034))));
                        albedo = mix(albedo, vec3(.92), smoothstep(1.35 + s, 1.35, e) * (1. - face.x)); albedo = mix(albedo, vec3(.022, .014, .012), smoothstep(1. + s, 1., e));
                        albedo = mix(albedo, vec3(1), smoothstep(.0055, .004, distance(q, vec2(.047, .012))) * (1. - face.x));
                        float brow = abs(q.y - .038 + 3.5 * (q.x - .043) * (q.x - .043)) - .0036; albedo = mix(albedo, looks[1] * .8, smoothstep(.002, .0, max(brow, abs(q.x - .043) - .021)));
                        float smile = abs(q.y + .062 - 6. * q.x * q.x) - .0032; albedo = mix(albedo, vec3(.33, .075, .06), smoothstep(.002, .0, max(smile, q.x - .027)));
                    }
                    open = .75 + .25 * smoothstep(1.43, 1.52, p.z);
                } else if (what == 8) { // the ID: a blue head, a face and two lines
                    vec2 q = vec2(p.x / .054 + .5, (p.z - 1.035) / .083); albedo = mix(vec3(.82), vec3(.03, .12, .42), step(.72, q.y)); albedo = mix(albedo, vec3(.32, .19, .13), step(distance(q * vec2(1., 1.5), vec2(.5, .72)), .16)); albedo = mix(albedo, vec3(.12), step(abs(fract(q.y * 8.) - .5), .2) * step(q.y, .25) * step(abs(q.x - .5), .32));
                } else if (what == 2 || what == 7) {
                    float side = abs(p.x), s = fwidth(p.x) + fwidth(p.z) + 1e-4; bool front = p.y < -.03 && what == 2;
                    if (face.y > .5) { // sports: the sleeves are blue up to the neck, and the logo is on the heart
                        float raglan = what == 7 ? 1. : smoothstep(-s, s, side - mix(.165, .062, clamp((p.z - 1.21) / .185, 0., 1.)));
                        albedo = mix(albedo, looks[3], max(raglan * step(1.19, p.z + float(what == 7)), smoothstep(1.388, 1.392, p.z)));
                        if (front) { vec2 q = (p.xz - vec2(.068, 1.285)) / vec2(.026, .024); float r = length(q); albedo = mix(albedo, mix(mix(vec3(.62, .03, .03), vec3(.02, .07, .38), step(0., q.y)), vec3(.85, .58, .08), step(r, .42)), smoothstep(1.05, .95, r)); }
                    } else { // school: thin trims at the sleeves and the collar, buttons, and the lanyard
                        float trim = what == 7 ? smoothstep(.0045 + s, .0045, abs(p.z - 1.182)) : smoothstep(.004 + s, .004, abs(p.z - 1.372 - .10 * max(-p.y, 0.) * (1. - smoothstep(.0, .05, side)) * -3.));
                        albedo = mix(albedo, vec3(.045, .13, .17), trim * .85);
                        if (what == 7) albedo = mix(albedo, vec3(.62, .45, .10), smoothstep(.002 + s, .002, abs(p.z - 1.192)) * .7);
                        if (front && p.z > 1.11) { float strap = abs(side - mix(.006, .056, clamp((p.z - 1.115) / .27, 0., 1.))); albedo = mix(albedo, mix(looks[6], vec3(.8), .75 * step(.70, fract(p.z * 26.)) * step(strap, .0032)), smoothstep(.0085 + s, .0085, strap)); }
                    }
                    float fold = texture(grain, p.xz * 1.6 + p.y).r; albedo *= .88 + .24 * fold; if (what == 2 && face.y < .5) { float button = smoothstep(.007, .005, length(vec2(p.x, fract(p.z * 9.) / 9. - .055))) * step(p.y, -.05); albedo = mix(albedo, albedo * .6, button); } if (what == 2) albedo *= 1. - .35 * smoothstep(.006, .0, abs(p.z - .912)); }
                else if (what == 3) {
                    albedo *= .84 + .32 * texture(grain, p.xz * vec2(2.4, .8) + p.y).r;
                    if (face.y > .5 && p.x > .11 && abs(p.y + .002) < .019 && p.z > .58 && p.z < .80) { // LLCC, down the leg
                        float line = (.80 - p.z) / .055, one = floor(line); vec2 q = vec2((p.y + .021) / .038, fract(line) / .78);
                        float ink = max(step(q.x, .30), step(.74, q.y)); if (one > 1.5) ink = max(ink, step(q.y, .26));
                        albedo = mix(albedo, vec3(.8), ink * step(q.y, 1.));
                    } // white letters down the leg
                }
                else if (what == 1) albedo *= .7 + .6 * texture(grain, vec2(atan(p.x, p.y) * 1.8, p.z * .6)).r;
                else if (what == 4) albedo = mix(vec3(.75), albedo, step(.022, p.z));
                open *= mix(.62, 1., smoothstep(.0, .9, p.z)) * (what == 0 && p.z < 1.1 && p.z > .7 ? .9 : 1.);
                vec3 light = lit(nn, lying, open);
                if (what == 0 || what == 6) light += sunlight * vec3(1., .28, .14) * .22 * smoothstep(-.45, .1, dot(nn, sun)) * smoothstep(.5, -.05, dot(nn, sun)) * sunny(lying); // light that goes through the skin, where the shadow begins
                vec3 seen = albedo * light; seen += light * pow(1. - abs(dot(way, nn)), 4.) * (what == 1 ? .10 : .05);
                colour = vec4(hazed(tone(seen)), 1);
            }`],
        folkDark: [folk, NOTHING],
        cloth: [cloth, `${HEAD}
            ${LIGHT}
            in vec3 at, n; in vec2 on; flat in float picture; uniform sampler2D cloths; uniform vec3 stand;
            void main() {
                float across = picture > 1.5 && dot(at - eye, n) < 0. ? 1. - on.x : on.x; // the banner can be read from both sides
                vec4 look = texture(cloths, vec2((mod(picture, 4.) + clamp(across, .004, .996)) / 4., (floor(picture / 4.) + clamp(1. - on.y, .004, .996)) / 4.));
                float cover = (look.a - .5) / max(fwidth(look.a), .001) + .5; if (cover < .5) discard;
                vec3 nn = normalize(n), way = normalize(at - eye); if (dot(way, nn) > 0.) nn = -nn;
                vec3 lying = lies(stand.xy), light = lit(nn, lying, .95) + sunlight * max(dot(-nn, sun), 0.) * .55 * sunny(lying); // cloth lets light through
                colour = vec4(hazed(tone(pow(look.rgb, vec3(2.2)) * light)), 1);
            }`],
        clothDark: [cloth, `#version 300 es
            precision highp float; in vec2 on; flat in float picture; uniform sampler2D cloths;
            void main() { if (texture(cloths, vec2((mod(picture, 4.) + on.x) / 4., (floor(picture / 4.) + 1. - on.y) / 4.)).a < .5) discard; }`],
        birds: [birds, `${HEAD}
            uniform vec3 above, sunlight; in vec3 at; in float wing;
            void main() { colour = vec4(hazed(tone(mix(vec3(.055, .05, .055), vec3(.22), smoothstep(.55, .2, wing) * .3) * (above * 1.4 + sunlight * .5))), 1); }`],
        birdsDark: [birds, NOTHING],
        /* The dark under a car and around feet, where no light from the sky comes */
        contact: [`#version 300 es
            layout(location = 0) in vec2 corner; uniform mat4 clip; uniform vec4 lies_, sized; out vec2 p; flat out vec4 how; // lies_: where, and which way. sized: half as long and wide, how soft, and how dark
            void main() { p = corner * (sized.xy + sized.z); how = sized; float c = cos(lies_.w), s = sin(lies_.w); gl_Position = clip * vec4(lies_.xy + vec2(c * p.x - s * p.y, s * p.x + c * p.y), lies_.z, 1); }`, `#version 300 es
            precision highp float; in vec2 p; flat in vec4 how; out vec4 colour;
            void main() { vec2 d = abs(p) - how.xy + how.z * .8; float far = length(max(d, 0.)) + min(max(d.x, d.y), 0.); float dark = 1. - smoothstep(-how.z * .6, how.z * 1.4, far); colour = vec4(vec3(1. - how.w * dark), 1); }`],
        /* Everything that glows: the cones under lamps and before cars, and the light that they throw on the ground. kind: 0 a cone, 1 a pool on the ground, 2 a lamp */
        beam: [`#version 300 es
            layout(location = 0) in vec3 point; uniform mat4 clip, home; uniform vec3 eye; out vec3 at, own, n;
            void main() { own = point; vec4 p = home * vec4(point, 1); at = p.xyz; n = mat3(home) * vec3(point.xy, .25); gl_Position = clip * p; }`, `${HEAD}
            in vec3 at, own, n; uniform vec4 glows; uniform float kind; // glows: colour, and how strong
            void main() {
                float strong;
                if (kind < .5) { // a cone is brightest in its middle, near the lamp
                    vec3 way = normalize(at - eye); float across = abs(dot(normalize(n), way)), long_ = 1. - own.z;
                    strong = pow(across, 1.6) * (.22 + .78 * own.z * own.z) * smoothstep(0., .3, own.z) * smoothstep(0., .04, long_) * (.75 + .5 * texture(grain, at.xz * .11 + at.y * .07 + time * vec2(.006, .011)).r) * smoothstep(.3, 1.6, distance(at, eye));
                } else if (kind < 1.5) { float r = length(own.xy); strong = pow(max(1. - r, 0.), 1.7); }
                else { float r = 1. - min(length(own.xy), 1.); strong = r * r * r + .8 * smoothstep(.72, .86, r); }
                colour = vec4(glows.rgb * strong * glows.w, 1);
            }`],
        /* Rocks, shrubs and flowers. Each kind is one shape that stands in many places. kind: 0 rock, 1 shrub, 2 flower */
        wild: [`#version 300 es
            ${SHAPE.replace(', home', '')} layout(location = 3) in vec4 stands; layout(location = 4) in vec4 own_; // stands: where, how it is turned, and its size. own_: two numbers of its own, and how tall it is
            uniform float kind, time; uniform vec3 blowing, eye; uniform float reach; out vec3 at, n; out vec2 on; flat out vec4 own; out float up;
            void main() {
                float c = cos(stands.z), s = sin(stands.z), size_ = stands.w * smoothstep(reach, reach * .75, distance(stands.xy, eye.xy)); vec3 p = point * vec3(1, 1, own_.z);
                if (kind < .5) p += normal_ * .16 * sin(p.x * 5. + own_.x * 40.) * sin(p.y * 6. + own_.y * 30.);
                up = p.z; own = own_; on = mark.xy; n = vec3(c * normal_.x - s * normal_.y, s * normal_.x + c * normal_.y, normal_.z);
                at = vec3(stands.xy, ${LAWN}) + vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z) * size_;
                if (kind > .5) { float shake = sin(time * (4. + 3. * own_.x) + stands.x * 1.7 + mark.z * 5.) * (.02 + .06 * blowing.z); at.xy += (blowing.xy * (.10 * blowing.z + shake)) * p.z * size_ * (kind > 1.5 ? 1.3 : .8); }
                gl_Position = clip * vec4(at, 1);
            }`, `${HEAD}
            ${LIGHT} in vec3 at, n; in vec2 on; flat in vec4 own; in float up; uniform float kind;
            void main() {
                vec3 lying = lies(at.xy), paint, m = normalize(n); float deep = 1.;
                if (kind < .5) {
                    float a = texture(grain, at.xy * 1.3 + at.z * .9).r, b = texture(grain, at.yz * 3.1 + own.x).g; m = normalize(m + (vec3(a, b, texture(grain, at.xz * 2.3).r) - .5) * .9);
                    paint = mix(vec3(.17, .165, .16), vec3(.36, .33, .28), a * .6 + b * .5) * (.8 + .4 * own.x); paint = mix(paint, vec3(.10, .17, .05), smoothstep(.45, .8, m.z * .6 + a * .5) * step(.45, own.y) * .75); // moss on its top
                    deep = mix(.45, 1., smoothstep(.0, .35, up));
                } else {
                    if (dot(m, at - eye) > 0.) m = -m;
                    vec2 p = on * 2. - 1.; bool bloom = kind > 1.5 && on.y > 1.5; float far_ = distance(at, eye);
                    if (bloom) { p = vec2(on.x, on.y - 2.) * 2. - 1.; float r = length(p), a = atan(p.y, p.x); if (r > .62 + .36 * abs(cos(a * 2.5))) discard;
                        vec3 tint = own.y < .34 ? vec3(.86, .80, .70) : own.y < .6 ? vec3(.86, .52, .05) : own.y < .82 ? vec3(.68, .12, .30) : vec3(.38, .20, .62); paint = mix(vec3(.80, .52, .03), tint * (.65 + .4 * r), smoothstep(.22, .32, r)); }
                    else { float wide = .92 * sin(clamp(on.y, 0., 1.) * 3.14159) * (1.15 - .5 * on.y); if (abs(p.x) > wide + .06) discard; paint = mix(vec3(.045, .13, .03), vec3(.16, .30, .06), on.y * .6 + own.x * .5) * (1. - .30 * smoothstep(.10, .0, abs(p.x))); }
                    deep = mix(.35, 1.1, smoothstep(.0, .55, up)); float behind = pow(max(dot(normalize(at - eye), sun), 0.), 3.); paint *= 1. + vec3(1.2, 1.4, .3) * behind; // thin leaves let the sun through
                }
                colour = vec4(hazed(tone(paint * lit(m, lying, 1.) * deep)), 1);
            }`],
        /* Particles: smoke, dust, leaves and fireflies. Each one is a small picture that looks at you. */
        bits: [`#version 300 es
            layout(location = 0) in vec2 corner; layout(location = 1) in vec4 bit; layout(location = 2) in vec4 look; // bit: where, and how large. look: which kind, how old it is, how it is turned, a number of its own
            uniform mat4 clip; uniform vec3 right, up; out vec2 p; out vec3 at; flat out vec4 one;
            void main() {
                float a = look.z, c = cos(a), s = sin(a); vec2 q = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y); if (look.x > 1.5 && look.x < 2.5) q.x *= .25 + .75 * abs(sin(a * 1.7 + look.w * 9.));
                at = bit.xyz + (normalize(right) * q.x + normalize(up) * q.y) * bit.w; p = corner; one = look; gl_Position = clip * vec4(at, 1);
            }`, `${HEAD}
            ${LIGHT}
            in vec2 p; in vec3 at; flat in vec4 one;
            void main() {
                float r = length(p), kind = one.x, age = one.y; vec3 lying = lies(at.xy);
                if (kind < 1.5) { // 0 smoke and exhaust, 1 dust: noise on noise, so that it curls
                    vec2 q = p * .16 + one.w * 7.3; q += (texture(grain, q * .7 + time * .013).rg - .5) * .22; float t = texture(grain, q).r * .6 + texture(grain, q * 2.3 + .4).g * .4;
                    float thick = smoothstep(1., .15, r + (t - .5) * 1.1) * smoothstep(0., .12, age) * pow(1. - age, 1.4) * (kind < .5 ? .20 : .20);
                    vec3 tint = kind < .5 ? vec3(.80, .81, .84) : vec3(.66, .56, .40); colour = vec4(hazed(tone(tint * (lit(vec3(0, 0, 1), lying, 1.) * .8))), thick);
                } else if (kind < 2.5) { // a leaf
                    float wide = .62 * sin(clamp(p.y * .5 + .5, 0., 1.) * 3.14159) * (.8 + .2 * p.y); if (abs(p.x) > wide) discard;
                    colour = vec4(hazed(tone(mix(vec3(.30, .20, .035), vec3(.12, .22, .04), step(.5, one.w)) * (1. - .4 * smoothstep(.05, .0, abs(p.x))) * lit(vec3(0, 0, 1), lying, 1.))), 1);
                } else { float on = pow(max(sin(age * 6.2832 * 2.), 0.), 3.), g = max(1. - r, 0.); colour = vec4(vec3(.85, 1., .30) * (g * g * g + 1.2 * smoothstep(.75, .95, g)) * on, 0); } // a firefly adds its light
            }`],
    };
};

/* Pictures that are drawn here: number plates, flags and the banner -------------------------------------- */

function drawPlates() {
    const sheet = new OffscreenCanvas(1024, 512);
    const pen = sheet.getContext('2d');
    for (let i = 0; i < 16; i++) {
        const [x, y] = [(i % 4) * 256, Math.floor(i / 4) * 128];
        pen.fillStyle = '#f4f4ee';
        pen.fillRect(x, y, 256, 128);
        pen.strokeStyle = pen.fillStyle = '#17324f';
        pen.lineWidth = 6;
        pen.strokeRect(x + 5, y + 5, 246, 118);
        pen.textAlign = 'center';
        pen.font = '700 70px "Arial Narrow", Arial, sans-serif';
        const letters = 'ABCDFGHJKLMNPRSTUVWXYZ';
        const letter = (k) => letters[(i * 7 + k * 5 + 3) % letters.length];
        pen.fillText(`G${letter(1)}${letter(2)} ${String(1000 + ((i * 2657 + 811) % 8999))}`, x + 128, y + 84, 230);
        pen.font = '600 18px Arial, sans-serif';
        pen.fillText('REGION 7', x + 128, y + 110);
    }
    return sheet;
}

/* 0 the flag of the Philippines, 1 the flag of the college, 2 the banner */
function drawCloths() {
    const sheet = new OffscreenCanvas(1024, 1024);
    const pen = sheet.getContext('2d');
    const at = (i, work) => { pen.save(); pen.beginPath(); pen.rect((i % 4) * 256, Math.floor(i / 4) * 256, 256, 256); pen.clip(); pen.translate((i % 4) * 256, Math.floor(i / 4) * 256); work(); pen.restore(); };
    const shape = (colour, points) => { pen.fillStyle = colour; pen.beginPath(); points.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x, y)); pen.closePath(); pen.fill(); };
    const star = (x, y, r, many, deep) => shape('#fcd116', Array.from({ length: many * 2 }, (_, i) => { const a = (i * Math.PI) / many - Math.PI / 2; const s = i % 2 ? r * deep : r; return [x + s * Math.cos(a), y + s * Math.sin(a)]; }));
    at(0, () => {
        shape('#0038a8', [[0, 0], [256, 0], [256, 128], [0, 128]]);
        shape('#ce1126', [[0, 128], [256, 128], [256, 256], [0, 256]]);
        shape('#ffffff', [[0, 0], [112, 128], [0, 256]]);
        pen.save(); pen.translate(38, 128); pen.scale(0.5, 1); star(0, 0, 46, 8, 0.42); pen.beginPath(); pen.arc(0, 0, 22, 0, 7); pen.fill();
        for (const [x, y] of [[-52, -92], [-52, 92], [110, 0]]) star(x, y, 17, 5, 0.4);
        pen.restore();
    });
    at(1, () => {
        shape('#12397c', [[0, 0], [256, 0], [256, 256], [0, 256]]);
        shape('#f5c935', [[0, 200], [256, 200], [256, 218], [0, 218]]);
        pen.fillStyle = '#ffffff'; pen.textAlign = 'center'; pen.font = '800 86px Arial, sans-serif'; pen.fillText('LLCC', 128, 128, 220); pen.font = '600 24px Arial, sans-serif'; pen.fillText('LAPU-LAPU CITY COLLEGE', 128, 168, 230);
    });
    at(2, () => { shape('#ffffff', [[0, 0], [256, 0], [256, 256], [0, 256]]); shape('#1d5fb4', [[0, 0], [256, 0], [256, 70], [0, 70]]); pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.font = '800 40px Arial, sans-serif'; pen.fillText('WELCOME', 128, 50); pen.fillStyle = '#1d3a6b'; pen.font = '700 34px Arial, sans-serif'; pen.fillText('ENROLLMENT', 128, 128, 212); pen.fillText('IS OPEN', 128, 168); shape('#f5c935', [[0, 196], [256, 196], [256, 256], [0, 256]]); });
    return sheet;
}

/* Where they drive and walk ------------------------------------------------------------------------------------------- */

/* A closed way with round corners. Every step of it is 0.25 m. */
function track(corners, round, closed = true) {
    const spots = [];
    const many = corners.length;
    const push = (x, y) => { const last = spots.at(-1); if (!last || Math.hypot(x - last[0], y - last[1]) > 0.02) spots.push([x, y]); };
    corners.forEach((c, i) => {
        if (!closed && (i === 0 || i === many - 1)) return push(...c);
        const [a, b] = [corners[(i + many - 1) % many], corners[(i + 1) % many]];
        const [p, q] = [unit([a[0] - c[0], a[1] - c[1]]), unit([b[0] - c[0], b[1] - c[1]])];
        const r = Math.min(c[2] ?? round, Math.hypot(a[0] - c[0], a[1] - c[1]) * 0.45, Math.hypot(b[0] - c[0], b[1] - c[1]) * 0.45);
        for (let k = 0; k <= 12; k++) { const t = k / 12; push(...[0, 1].map((d) => (c[d] + p[d] * r) * (1 - t) ** 2 + 2 * c[d] * t * (1 - t) + (c[d] + q[d] * r) * t * t)); }
    });
    if (closed) spots.push(spots[0]);
    const even = [];
    let left = 0;
    for (let i = 0; i < spots.length - 1; i++) {
        const [[ax, ay], [bx, by]] = [spots[i], spots[i + 1]];
        const long = Math.hypot(bx - ax, by - ay);
        for (; left < long; left += 0.25) even.push([mix(ax, bx, left / long), mix(ay, by, left / long)]);
        left -= long;
    }
    const n = even.length;
    const at = (s) => { const u = closed ? ((s / 0.25) % n + n) % n : inside(0, s / 0.25, n - 1.001); const i = Math.floor(u); const [a, b] = [even[i], even[(i + 1) % n]]; return [mix(a[0], b[0], u - i), mix(a[1], b[1], u - i)]; };
    const turn = (s) => { const [a, b] = [at(s - 0.6), at(s + 0.6)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    return { long: n * 0.25, at, turn, closed, near: (x, y) => { let [best, far] = [0, 1e9]; even.forEach(([a, b], i) => { const d = (a - x) ** 2 + (b - y) ** 2; if (d < far) [best, far] = [i * 0.25, d]; }); return best; } };
}
const between = (low, high) => low + Math.random() * (high - low);
const nearer = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/* The block of roads around EDUC and the oval, once with it on the left and once on the right. Everybody drives on the right side. */
const [EAST, NORTH, SOUTH, HALF] = [5.5, -153, -50.5, 1.7];
const west = (y) => -72 - (10 * (y + 153)) / 138;
const LANES = [
    [[EAST + HALF, SOUTH + HALF], [EAST + HALF, NORTH - HALF], [west(NORTH - HALF) - HALF, NORTH - HALF], [west(SOUTH + HALF) - HALF, SOUTH + HALF]].reverse(),
    [[EAST - HALF, SOUTH - HALF], [EAST - HALF, NORTH + HALF], [west(NORTH + HALF) + HALF, NORTH + HALF], [west(SOUTH - HALF) + HALF, SOUTH - HALF]],
];
export const CROSSING = { y: -60, wide: 3.2 }; // the zebra crossing with the traffic lights, on the main road
const SIGNAL = { green: 17, yellow: 2.6, red: 11 }; // seconds

const TRAFFIC = [['jeepney', 0xc9302c, 0xf5c935], ['sedan', 0x9fb3c8]]; // one for each lane. More of them made slow computers stutter.
const SKINS = [0xc98659, 0xb87850, 0xd59a6f, 0xa86a45, 0xc58a62];
const HAIRS = [0x17110f, 0x241814, 0x120f12, 0x3a2418];
/* The uniforms that Lapu-Lapu City College prescribes: a cream blouse or polo with trimmed edges over dark brown, and white and blue for sports */
const UNIFORM = [0xeae0c9, 0x392b22];
const LACES = [0xf7c70f, 0xf06a12, 0x1c9447, 0x1c56c0]; // the ID lace comes in yellow, orange, green and blue
const SPORTS = [0xf4f5f7, 0x1d3fae];
const colour = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((value) => (value / 255) ** 2.2);

/* gl and what walk.js lends: compile, bundle, HEAD, ENV (what shiny things mirror), room (how far the next wall is), campus (the numbers of the map) */
export function settle(gl, { compile, bundle, HEAD, ENV, small, room, campus }) {
    compile(makeShaders(HEAD, ENV));
    const shape = (made) => ({ vao: bundle([[new Float32Array(made.points), 3], [new Float32Array(made.normals), 3], [new Float32Array(made.marks), 4]], new Uint32Array(made.faces)), many: made.faces.length });
    const bodies = Object.fromEntries(Object.keys(CARS).map((kind) => [kind, [shape(carBody(kind)), shape(carBody(kind, 0.5))]])); // the second one is for far away
    const tire = shape(wheel());
    const people = Object.fromEntries(Object.entries(LOOKS).map(([kind, look]) => [kind, shape(body(look))]));
    const weave = clay();
    weave.sheet(14, 20, (i, j) => [j / 20, i / 14, 0], () => [0, 0, 0, 0]);
    const fabric = shape(weave);
    const square = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    const cone = clay();
    cone.sheet(6, 20, (i, j) => { const [t, a] = [i / 6, (j / 20) * 2 * Math.PI]; return [Math.cos(a) * mix(1, 0.06, t), Math.sin(a) * mix(1, 0.06, t), t]; }, () => [0, 0, 0, 0]);
    const beam = shape(cone);
    const disc = clay();
    disc.sheet(1, 1, (i, j) => [i * 2 - 1, j * 2 - 1, 0], () => [0, 0, 0, 0]);
    const pool = shape(disc);

    function picture(canvas) {
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, made);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [name, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
        return made;
    }
    const [plates, cloths] = [picture(drawPlates()), picture(drawCloths())];

    /* Many small things that are drawn at once. Their numbers go to the graphics card again for every picture. */
    function swarm(corners, most) {
        const vao = bundle([[new Float32Array(corners), corners.wide ?? 2]]);
        gl.bindVertexArray(vao);
        const values = new Float32Array(most * 8);
        const made = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, made);
        gl.bufferData(gl.ARRAY_BUFFER, values.byteLength, gl.DYNAMIC_DRAW);
        for (const i of [1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
        gl.bindVertexArray(null);
        return { vao, values, send(count) { gl.bindBuffer(gl.ARRAY_BUFFER, made); gl.bufferSubData(gl.ARRAY_BUFFER, 0, values, 0, count * 8); } };
    }
    const bits = swarm([-1, -1, 1, -1, -1, 1, 1, 1], 420);
    const wings = [[0.30, 0, 0], [0.08, 0.05, 0.02], [-0.10, 0.05, 0], [-0.30, 0.03, 0], [0.08, -0.05, 0.02], [-0.10, -0.05, 0], [-0.30, -0.03, 0], [0.12, 0.36, 0.01], [-0.06, 0.38, 0], [-0.04, 0.78, 0], [0.12, -0.36, 0.01], [-0.06, -0.38, 0], [-0.04, -0.78, 0]];
    const flock = swarm(Object.assign([0, 1, 4, 1, 2, 4, 2, 5, 4, 2, 3, 6, 2, 6, 5, 1, 7, 8, 1, 8, 2, 7, 9, 8, 4, 11, 10, 4, 5, 11, 10, 11, 12].flatMap((i) => wings[i]), { wide: 3 }), 48);

    /* The cars -------------------------------------------------------------------------------------------------------- */

    const lanes = LANES.map((corners) => track(corners, 5.2));
    const makeCar = (kind, paint, second, i) => ({ kind, paint: colour(paint), second: colour(second ?? paint), home: new Float32Array(16), roll: 0, steer: 0, brake: 0, blink: 0, speed: 0, lean: 0, plate: (i * 5 + 2) % 16, puff: Math.random() });
    const driving = TRAFFIC.map(([kind, paint, second], i) => ({ ...makeCar(kind, paint, second, i), lane: i % 2, s: 0, wants: between(5.4, 7.4), stopped: 0 }));
    for (const lane of [0, 1]) { const mine = driving.filter((car) => car.lane === lane); mine.forEach((car, i) => { car.s = ((i + 0.6) / mine.length) * lanes[lane].long; }); } // none of them starts at the school, where you may come out of the door
    const parked = (campus.parked ?? []).map(([x, y, turn, paint, kind], i) => ({ ...makeCar(kind, parseInt(paint.slice(1), 16), undefined, i + 7), spot: [x, y], turn: turn * RAD, still: true }));
    const stops = lanes.map((lane) => lane.near(lane.at(0)[0], 0)).map((_, i) => { // where they wait at the traffic light
        const x = EAST + (i ? -HALF : HALF);
        return lanes[i].near(x, CROSSING.y + (Math.sin(lanes[i].turn(lanes[i].near(x, CROSSING.y))) < 0 ? 1 : -1) * (CROSSING.wide / 2 + 1.2));
    });
    let clock = 0;
    const signal = () => { const t = clock % (SIGNAL.green + SIGNAL.yellow + SIGNAL.red); return t < SIGNAL.green ? 'green' : t < SIGNAL.green + SIGNAL.yellow ? 'yellow' : 'red'; };

    function place(car, x, y, turn) {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const nose = car.lean * 0.02;
        car.home.set([c, s, nose, 0, -s, c, 0, 0, -nose * c, -nose * s, 1, 0, x, y, LAWN, 1]);
        [car.x, car.y, car.turn] = [x, y, turn];
    }
    parked.forEach((car) => place(car, ...car.spot, car.turn));

    /* waits: she has you at the door of the school, and nobody drives through that (grab.js) */
    function drive(ms, eye, honk, waits) {
        const dt = ms / 1000;
        const light = signal();
        for (const car of driving) {
            const lane = lanes[car.lane];
            const { long } = CARS[car.kind];
            let free = waits ? 0 : 60;
            for (const other of driving) if (other !== car && other.lane === car.lane) { const ahead = (other.s - car.s + lane.long) % lane.long; if (ahead > 0.01) free = Math.min(free, ahead - long - CARS[other.kind].long - 1.6); }
            const toStop = (stops[car.lane] - car.s + lane.long) % lane.long - long;
            if (toStop > -0.5 && toStop < 40 && (light === 'red' || (light === 'yellow' && toStop > (car.speed * car.speed) / 5))) free = Math.min(free, toStop);
            const [c, s] = [Math.cos(car.turn ?? 0), Math.sin(car.turn ?? 0)];
            const blocks = ([x, y]) => { const [dx, dy] = [x - car.x, y - car.y]; const [ahead, aside] = [dx * c + dy * s, Math.abs(-dx * s + dy * c)]; return ahead > 0 && ahead < 14 && aside < 1.35 ? ahead - long - 1 : 60; };
            if (car.x !== undefined) {
                const you = blocks(eye);
                if (you < 7 && car.speed < 1.2 && car.stopped > 2500 && !waits) { honk?.(car); car.stopped = -6000; } // it waited long enough
                free = Math.min(free, you, ...folk.filter((one) => Math.abs(one.x - car.x) < 14 && Math.abs(one.y - car.y) < 14).map((one) => blocks([one.x, one.y])));
            }
            const bends = Math.abs(nearer(lane.turn(car.s + 1), lane.turn(car.s + 6)));
            const wants = Math.min(car.wants, mix(car.wants, 3.1, ease(0.12, 0.7, bends)), Math.sqrt(Math.max(free, 0) * 2 * 2.3));
            const force = inside(-6, (wants - car.speed) * 2.2, 1.7);
            car.speed = Math.max(0, car.speed + force * dt);
            if (free <= 0.05) car.speed = Math.max(0, car.speed - 9 * dt);
            car.brake += ((force < -0.5 || car.speed < 0.15 ? 1 : 0) - car.brake) * (1 - Math.exp(-ms / 70));
            car.lean += (inside(-1, -force * 0.35, 1) - car.lean) * (1 - Math.exp(-ms / 190));
            car.stopped = car.speed < 0.3 ? car.stopped + ms : Math.min(car.stopped, 0);
            car.s = (car.s + car.speed * dt) % lane.long;
            car.roll = (car.roll + (car.speed * dt) / CARS[car.kind].wheel) % (Math.PI * 2);
            car.steer += (inside(-0.6, nearer(lane.turn(car.s), lane.turn(car.s + 2.4)) * 1.1, 0.6) - car.steer) * (1 - Math.exp(-ms / 120));
            const soon = nearer(lane.turn(car.s + 2), lane.turn(car.s + 13));
            car.blink = Math.abs(soon) > 0.7 ? Math.sign(soon) * -1 : 0;
            place(car, ...lane.at(car.s), lane.turn(car.s));
        }
    }

    /* The people ------------------------------------------------------------------------------------------------------ */

    const { at: [ox, oy], long: ol, outer } = { at: [campus.oval[0], campus.oval[1]], long: campus.oval[2], outer: campus.oval[3] };
    const round = (r) => track([[ox - r, oy - ol - r, r * 1.3], [ox + r, oy - ol - r, r * 1.3], [ox + r, oy + ol + r, r * 1.3], [ox - r, oy + ol + r, r * 1.3]], r * 1.3);
    const PATHS = {
        east: track([[9.9, -21], [9.9, -31.4], [9.9, -40.4], [9.9, -147]], 0.6, false),
        west: track([[1.1, -21], [1.1, -46], [1.1, -55], [1.1, -147]], 0.6, false),
        cross: track([[-1.5, -54.7], [-31, -54.7], [-41, -54.7], [-74, -54.7]], 0.6, false),
        beach: track([[-30, -5.1], [-6, -4.6], [18, -5.2], [33, -4.7]], 3, false),
        oval: round(outer - 1.35), inner: round(outer - 3.2), apron: round(outer + 2.2),
        zebra: track([[9.9, -57], [9.9, CROSSING.y, 0.4], [1.1, CROSSING.y, 0.4], [1.1, -72]], 0.5, false),
    };
    const WALKERS = [['east', 1], ['east', -1], ['west', 1], ['west', -1], ['west', 1], ['cross', 1], ['cross', -1], ['beach', 1], ['beach', -1], ['zebra', 1], ['zebra', -1], ['zebra', 1], ['apron', 1], ['apron', -1], ['east', 1], ['cross', 1], ['oval', 1, true], ['inner', 1, true], ['oval', 1, true]];
    const GROUPS = [[-31.5, -56.3, 3], [-6.2, -100, 0], [12.6, -52, 2], [-44, -88.6, 3, true], [2.4, -11.6, 2], [-18, -9.2, 2]]; // where friends stand and talk
    const folk = [];
    function person(more, i) {
        const sports = Boolean(more.runs || more.sports);
        const kind = sports ? ['sporty', 'sportyBun'][i % 2] : ['trousers', 'skirt', 'trousers', 'slacks', 'skirt'][i % 5];
        const [top, bottom] = sports ? SPORTS : UNIFORM;
        return { kind, dress: Number(sports), looks: [SKINS[i % 5], HAIRS[(i * 3) % 4], top, bottom, sports ? 0xf0efec : 0x141214, [0x2f4f8a, 0xb5483f, 0x3f6b57, 0x3b3b44, 0xd9a441][i % 5], LACES[(i + Math.floor(i / 4)) % 4]].flatMap(colour), size: between(0.93, 1.06), phase: Math.random() * 6.28, pace: 0, turn: 0, x: 0, y: 0, z: LAWN, wait: 0, blink: between(500, 4000), look: 0, talk: Math.random() * 9, home: new Float32Array(16), bones: new Float32Array(13 * 16), ...more };
    }
    WALKERS.forEach(([path, way, runs], i) => folk.push(person({ path, way, runs, wants: runs ? between(2.7, 3.5) : between(1.05, 1.5), s: Math.random() * PATHS[path].long, off: between(-0.35, 0.35) }, i)));
    GROUPS.forEach(([x, y, many, sports], g) => { for (let i = 0; i < many; i++) { const a = (i / many) * 2 * Math.PI + g; const [px, py] = [x + 0.62 * Math.cos(a), y + 0.62 * Math.sin(a)]; folk.push(person({ stands: true, sports, x: px, y: py, turn: Math.atan2(x - px, -(y - py)) }, folk.length)); } });
    // A slow computer shows only the first ones (some). The two at the gate are always there, because one of them says where the horror game is (guide in pov.js).
    folk.unshift(...folk.splice(folk.findIndex((one) => one.stands && Math.hypot(one.x - 2.4, one.y + 11.6) < 1), 2));

    const raised = (x, y) => (y < -17.5 && ((x > 9 && x < 10.95) || (x > 0.05 && x < 2)) && Math.abs(y + 36) > 3.6 && Math.abs(y + 98) > 2.2 && (x > 5 || Math.abs(y + 50.5) > 3.6) && y > -149.4 && Math.abs(y - CROSSING.y) > 1.9) || (y < -53.7 && y > -55.7 && x < 0 && x > -75 && Math.abs(x + 36) > 3.6) ? KERB : 0;

    const bone = new Float32Array(16);
    function pose(one) {
        const { phase, pace, runs } = one;
        const [swing, bend] = runs ? [0.85, 1.75] : one.kind === 'skirt' ? [0.34, 0.85] : [0.46, 0.95];
        const turns = Array.from({ length: 13 }, () => [0, 0, 0]);
        const legs = [phase, phase + Math.PI];
        legs.forEach((p, i) => {
            const thigh = Math.sin(p) * swing * pace + (runs ? 0.22 * pace : 0);
            const knee = pace * bend * Math.max(0, Math.sin(p + (runs ? 1.0 : 0.95))) ** 2 * (Math.cos(p) > -0.35 ? 1 : 0.35) + 0.05;
            turns[7 + i][0] = -thigh;
            turns[9 + i][0] = knee;
            turns[11 + i][0] = -(knee - thigh) * 0.55 - 0.2 * pace * Math.max(0, -Math.sin(p));
            turns[3 + i][0] = Math.sin(p) * swing * (runs ? 0.9 : 0.75) * pace;
            turns[3 + i][1] = (i ? -1 : 1) * (0.07 + (runs ? 0.12 : 0));
            turns[5 + i][0] = -(runs ? 1.45 : 0.16 + 0.22 * pace + 0.16 * pace * Math.max(0, -Math.sin(p)));
        });
        turns[1] = [runs ? 0.16 * pace : 0.02, 0, Math.sin(phase) * 0.09 * pace];
        turns[0][2] = -Math.sin(phase) * 0.06 * pace;
        turns[2] = [one.nod ?? 0, 0, one.look - Math.sin(phase) * 0.06 * pace];
        if (one.stands) { // they talk with their hands
            const t = one.talk;
            turns[5][0] = -0.7 - 0.5 * Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 0.61));
            turns[3][0] = -0.25 - 0.3 * Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 0.61));
            turns[6][0] = -1.1; turns[4][0] = -0.18; turns[4][1] = -0.05;
            turns[1][2] = 0.05 * Math.sin(t * 0.8);
        }
        BONES.forEach(([before, [px, py, pz]], i) => {
            const [[x, y, z]] = [turns[i]];
            const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
            const m = [[cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx], [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx], [-sy, cy * sx, cy * cx]];
            for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) bone[c * 4 + r] = m[r][c];
            const move = [px, py, pz].map((value, r) => value - m[r][0] * px - m[r][1] * py - m[r][2] * pz);
            bone.set([...move, 1], 12);
            bone[3] = bone[7] = bone[11] = 0;
            const out = i * 16;
            if (before < 0) return one.bones.set(bone, out);
            const from = before * 16;
            for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) one.bones[out + c * 4 + r] = one.bones[from + r] * bone[c * 4] + one.bones[from + 4 + r] * bone[c * 4 + 1] + one.bones[from + 8 + r] * bone[c * 4 + 2] + one.bones[from + 12 + r] * bone[c * 4 + 3];
        });
    }

    function stroll(ms, eye) {
        const dt = ms / 1000;
        const cars = driving.filter((car) => car.speed > 0.4);
        const may = signal() === 'red';
        for (const one of folk) {
            const far = Math.hypot(one.x - eye[0], one.y - eye[1]);
            one.talk += dt;
            one.blink -= ms;
            if (one.blink < -130) one.blink = between(1800, 5200);
            let wants = 0;
            if (!one.stands) {
                const path = PATHS[one.path];
                wants = one.wait > 0 ? 0 : one.wants;
                one.wait -= ms;
                const [nx, ny] = path.at(one.s + one.way * 0.9);
                const ahead = Math.atan2(nx - one.x, -(ny - one.y));
                if (Math.hypot(nx - eye[0], ny - eye[1]) < 0.75) wants = 0; // somebody stands in the way
                if (one.path === 'zebra' && Math.abs(one.y - CROSSING.y) < 1) { // they wait at the kerb for a green man
                    const edge = one.x > 8.7 ? one.x - 9.3 : one.x < 2.3 ? 1.7 - one.x : 9;
                    const leaves = (one.x > 8.7 && nx < one.x - 0.2) || (one.x < 2.3 && nx > one.x + 0.2);
                    if (leaves && edge < 0.35 && (!may || cars.some((car) => Math.abs(car.y - CROSSING.y) < 7))) wants = 0;
                    if (!leaves && edge === 9) wants *= 1.25;
                }
                for (const other of folk) if (other !== one && !other.stands) { const [dx, dy] = [other.x - one.x, other.y - one.y]; const gap = Math.hypot(dx, dy); if (gap < 0.8 && dx * Math.sin(ahead) - dy * Math.cos(ahead) > 0.3) wants *= Math.max(0.25, gap - 0.3); }
                const speed = one.pace * one.wants;
                one.s += one.way * speed * dt;
                if (path.closed) one.s = (one.s + path.long) % path.long;
                else if (one.s < 0.5 || one.s > path.long - 0.5) { one.way *= -1; one.s = inside(0.5, one.s, path.long - 0.5); one.wait = between(500, 5000); }
                const [x, y] = path.at(one.s);
                const turn = path.turn(one.s);
                [one.x, one.y] = [x - Math.sin(turn) * one.off * one.way, y + Math.cos(turn) * one.off * one.way];
                const goal = turn + (one.way > 0 ? 0 : Math.PI);
                one.turn += nearer(one.turn, Math.atan2(Math.cos(goal), -Math.sin(goal))) * (1 - Math.exp(-ms / 200));
                one.phase = (one.phase + (speed * dt * 2 * Math.PI) / (one.runs ? 2.3 : 1.36)) % (2 * Math.PI);
            }
            one.pace += (wants / (one.wants || 1) - one.pace) * (1 - Math.exp(-ms / 260));
            const sees = far < 5 ? nearer(one.turn, Math.atan2(eye[0] - one.x, -(eye[1] - one.y))) : 0;
            one.look += ((Math.abs(sees) < 1.7 ? inside(-1, sees, 1) : one.stands ? 0.35 * Math.sin(one.talk * 0.5) : 0) - one.look) * (1 - Math.exp(-ms / 320));
            const floor = LAWN + raised(one.x, one.y);
            one.z += (floor - one.z) * (1 - Math.exp(-ms / 80));
            if (far > 70) continue;
            pose(one);
            const [c, s, k] = [Math.cos(one.turn), Math.sin(one.turn), one.size];
            const bob = one.runs ? 0.05 * Math.abs(Math.sin(one.phase + 0.5)) * one.pace : -0.022 * Math.abs(Math.sin(one.phase)) * one.pace;
            one.home.set([c * k, s * k, 0, 0, -s * k, c * k, 0, 0, 0, 0, k, 0, one.x, one.y, one.z + bob, 1]);
        }
    }

    /* Birds, and what the air carries ------------------------------------------------------------------------------------- */

    const flights = [0, 1, 2].map((i) => ({ middle: [[-30, -60], [-8, 20], [-45, -120]][i], wide: [44, 60, 36][i], high: [19, 26, 15][i], speed: [7.5, 9, 6.5][i], phase: Math.random() * 6.28, birds: Array.from({ length: [9, 7, 8][i] }, (_, k) => ({ off: [between(-4, 4) - k * 0.5, between(-5, 5), between(-1.6, 1.6)], beat: between(7, 9), at: Math.random() * 6 })) }));
    let flying = 0;
    function flap(ms, now) {
        const dt = ms / 1000;
        flying = 0;
        for (const flight of flights) {
            flight.phase += (flight.speed * dt) / flight.wide;
            const [a, w] = [flight.phase, flight.wide];
            const spot = (t) => [flight.middle[0] + w * Math.cos(t), flight.middle[1] + w * 0.7 * Math.sin(t) + w * 0.18 * Math.sin(t * 2.3), flight.high + 3 * Math.sin(t * 1.7)];
            const [p, q] = [spot(a), spot(a + 0.02)];
            const turn = Math.atan2(q[1] - p[1], q[0] - p[0]);
            for (const bird of flight.birds) {
                const glides = Math.sin(now * 0.45 + bird.at) > 0.35 ? 0.12 : 1;
                bird.much = (bird.much ?? 1) + (glides - (bird.much ?? 1)) * (1 - Math.exp(-ms / 300));
                const [x, y, z] = bird.off;
                const drift = [0.6 * Math.sin(now * 0.7 + bird.at), 0.6 * Math.cos(now * 0.5 + bird.at)];
                flock.values.set([p[0] + (x + drift[0]) * Math.cos(turn) - (y + drift[1]) * Math.sin(turn), p[1] + (x + drift[0]) * Math.sin(turn) + (y + drift[1]) * Math.cos(turn), p[2] + z, turn, 0.12 + 0.75 * bird.much * Math.sin(now * bird.beat + bird.at), -0.35, 0.62, 0], flying++ * 8);
            }
        }
    }

    const parts = []; // every particle: kind, place, speed, age and how long it lives
    const CHIMNEYS = campus.chimneys ?? [[21.5, -103, 9.2]];
    let grassy = () => false; // where grass grows
    let owed = { smoke: 0, dust: 0, leaf: 0, fly: 0 };
    const puff = (kind, at, speed, size, grows, lives) => { if (parts.length < (small ? 160 : 400)) parts.push({ kind, at, speed, size, grows, lives, age: 0, turn: Math.random() * 6.28, spin: between(-0.6, 0.6), some: Math.random() }); };
    function drift(ms, eye, wind, trees, sky) {
        const dt = ms / 1000;
        const [wx, wy] = wind;
        for (const [x, y, z] of CHIMNEYS) if (Math.hypot(x - eye[0], y - eye[1]) < 90 && Math.random() < dt * 5) puff(0, [x + between(-0.1, 0.1), y + between(-0.1, 0.1), z], [wx * 0.8, wy * 0.8, 0.9], 0.3, 0.42, 5.5);
        for (const car of driving) {
            const far = Math.hypot(car.x - eye[0], car.y - eye[1]);
            if (far > 40) continue;
            const [c, s] = [Math.cos(car.turn), Math.sin(car.turn)];
            const { long } = CARS[car.kind];
            if (Math.random() < dt * (car.kind === 'jeepney' ? 9 : 3.5)) puff(0, [car.x - c * (long + 0.05) - s * 0.45, car.y - s * (long + 0.05) + c * 0.45, LAWN + 0.3], [c * car.speed * 0.25 + wx * 0.4, s * car.speed * 0.25 + wy * 0.4, 0.35], 0.09, 0.34, car.kind === 'jeepney' ? 1.9 : 1.1);
        }
        const [fx0, fy0, fx1, fy1] = campus.field;
        if (sky === 'day' && Math.random() < dt * 1.6 * (0.3 + Math.hypot(wx, wy))) { const [x, y] = [between(Math.max(fx0, eye[0] - 25), Math.min(fx1, eye[0] + 25)), between(fy0, fy1)]; if (x > fx0 && x < fx1 && Math.abs(y - eye[1]) < 40) puff(1, [x, y, LAWN + 0.2], [wx * 1.5, wy * 1.5, 0.15], 0.5, 0.7, 3.2); }
        const nearTree = trees.filter(({ root }) => Math.hypot(root[0] - eye[0], root[1] - eye[1]) < 26);
        if (nearTree.length && Math.random() < dt * (0.5 + 1.6 * Math.hypot(wx, wy))) { const { root, tall } = nearTree[Math.floor(Math.random() * nearTree.length)]; puff(2, [root[0] + between(-2, 2), root[1] + between(-2, 2), LAWN + tall * between(0.55, 0.8)], [wx, wy, -0.75], between(0.05, 0.085), 0, 9); }
        if (sky === 'night' && parts.filter(({ kind }) => kind === 3).length < 46 && Math.random() < dt * 9) { const [a, r] = [Math.random() * 6.28, between(3, 20)]; const spot = [eye[0] + r * Math.cos(a), eye[1] + r * Math.sin(a)]; if (grassy(...spot)) puff(3, [...spot, LAWN + between(0.3, 1.8)], [between(-0.3, 0.3), between(-0.3, 0.3), 0], 0.11, 0, between(4, 8)); }
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.age += dt / p.lives;
            if (p.age >= 1) { parts.splice(i, 1); continue; }
            if (p.kind === 2) { // a leaf sails from side to side, and then lies on the ground
                if (p.at[2] > LAWN + 0.03) { const t = p.age * p.lives; p.at[0] += (p.speed[0] * 1.2 + 0.7 * Math.sin(t * 2.6 + p.some * 9)) * dt; p.at[1] += (p.speed[1] * 1.2 + 0.7 * Math.cos(t * 2.1 + p.some * 5)) * dt; p.at[2] += p.speed[2] * (0.7 + 0.5 * Math.sin(t * 5.2)) * dt; p.turn += 2.4 * p.spin * dt * 3; }
                continue;
            }
            if (p.kind === 3) { const t = p.age * 9 + p.some * 20; p.speed = [0.35 * Math.sin(t), 0.35 * Math.cos(t * 1.3), 0.15 * Math.sin(t * 2.1)]; }
            p.at = p.at.map((value, k) => value + p.speed[k] * dt);
            if (p.kind === 0) p.speed[2] *= Math.exp(-dt * 0.5);
            p.size += p.grows * dt;
            p.turn += p.spin * dt;
        }
        // Whoever is further away is drawn first
        parts.sort((a, b) => Math.hypot(b.at[0] - eye[0], b.at[1] - eye[1]) - Math.hypot(a.at[0] - eye[0], a.at[1] - eye[1]));
        parts.forEach((p, i) => bits.values.set([...p.at, p.size, p.kind, p.age, p.turn, p.some], i * 8));
    }

    /* Cloths: [x, y, z, turn in degrees, wide, high, picture, 1 when it hangs from above] */
    const CLOTHS = [...(campus.cloths ?? [])];

    /* Drawing ------------------------------------------------------------------------------------------------------------ */

    const matrix = new Float32Array(16);
    const LIGHTS = (campus.streetlights ?? []);
    let told = { sky: '', since: 0 }; // for how long the evening is there
    const wheels = new Float32Array(16);

    let seenFrom = [0, 0];
    function drawCars(at, all, dark) {
        for (const car of all) {
            const { long, wide, wheel: r, axles, low, lamps, tails, doors, belt, top } = CARS[car.kind];
            const kind = Object.keys(CARS).indexOf(car.kind);
            gl.uniformMatrix4fv(at.home, false, car.home);
            if (!dark) {
                gl.uniform3f(at.stand, car.x, car.y, LAWN);
                gl.uniform3fv(at.paint, car.paint);
                gl.uniform3fv(at.second, car.second);
                gl.uniform4f(at.body, long, wide, r, kind);
                gl.uniform2fv(at.axles, axles);
                gl.uniform4f(at.lamps, ...lamps, 0, 0);
                gl.uniform4f(at.tails, ...tails, 0, 0);
                gl.uniform4f(at.doors, ...doors, low);
                gl.uniform4f(at.lines, line(belt)(0), belt.at(-1)[1], Math.max(...top.map(([, z]) => z)), CARS[car.kind].foot);
                gl.uniform4f(at.state, car.still ? 0 : told.lamps, car.still ? 0 : car.brake, car.still || (clock % 0.8) > 0.42 ? 0 : car.blink, car.plate);
            }
            const { vao, many } = bodies[car.kind][Number(dark || Math.hypot(car.x - seenFrom[0], car.y - seenFrom[1]) > 24)];
            gl.bindVertexArray(vao);
            gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, 0);
            gl.bindVertexArray(tire.vao);
            axles.forEach((x, i) => {
                for (const side of [1, -1]) {
                    const [a, turn] = [car.roll * -side, (i ? 0 : car.steer) + (side < 0 ? Math.PI : 0)];
                    const [ca, sa, ct, st] = [Math.cos(a) * r, Math.sin(a) * r, Math.cos(turn), Math.sin(turn)];
                    const w = 0.33;
                    // turned around its own axis, then with the steering, and then put on the car
                    const own = [[ca * ct, ca * st, -sa], [-st * w, ct * w, 0], [sa * ct, sa * st, ca], [x, side * (wide - 0.115), r]];
                    const h = car.home;
                    own.forEach(([p, q, s], c) => { for (let k = 0; k < 3; k++) wheels[c * 4 + k] = h[k] * p + h[4 + k] * q + h[8 + k] * s + (c === 3 ? h[12 + k] : 0); wheels[c * 4 + 3] = c === 3 ? 1 : 0; });
                    gl.uniformMatrix4fv(at.home, false, wheels);
                    gl.drawElements(gl.TRIANGLES, tire.many, gl.UNSIGNED_INT, 0);
                }
            });
        }
    }
    function drawFolk(at, all, dark) {
        for (const one of all) {
            gl.uniformMatrix4fv(at.home, false, one.home);
            gl.uniformMatrix4fv(at.bones, false, one.bones);
            if (!dark) {
                gl.uniform3f(at.stand, one.x, one.y, 0);
                gl.uniform3fv(at.looks, one.looks);
                gl.uniform2f(at.face, one.blink < 0 ? 1 : 0, one.dress);
            }
            gl.bindVertexArray(people[one.kind].vao);
            gl.drawElements(gl.TRIANGLES, people[one.kind].many, gl.UNSIGNED_INT, 0);
        }
    }
    function drawCloth(at, all, wind, dark) {
        gl.activeTexture(gl.TEXTURE16);
        gl.bindTexture(gl.TEXTURE_2D, cloths);
        gl.uniform1i(at.cloths, 16);
        gl.bindVertexArray(fabric.vao);
        all.forEach(([x, y, z, turn, wide, high, which, hangs], i) => {
            const force = wind.at(x, y, clock) ;
            const flies = hangs ? turn * RAD : Math.atan2(wind.way[1], wind.way[0]);
            const [c, s] = [Math.cos(flies), Math.sin(flies)];
            gl.uniformMatrix4fv(at.home, false, matrix.fill(0) && new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1]));
            gl.uniform4f(at.hangs, which, i * 0.37, hangs ? 1 : 0, 0);
            gl.uniform3f(at.blowing, ...wind.way, Math.min(force, 1.1));
            gl.uniform2f(at.sized, wide, high);
            if (!dark) gl.uniform3f(at.stand, x, y, 0);
            gl.drawElements(gl.TRIANGLES, fabric.many, gl.UNSIGNED_INT, 0);
        });
    }

    /* What grows and lies on the lawn. free(x, y) says where there is room. The places come from Poisson disk sampling: nobody is closer than gap to the
       next one, and still there are no rows. */
    function scatter([x0, y0, x1, y1], gap, free, tries = 14) {
        const cell = gap / Math.SQRT2;
        const wide = Math.ceil((x1 - x0) / cell);
        const taken = new Map();
        const [found, open] = [[], []];
        const put = (p) => { taken.set(Math.floor((p[1] - y0) / cell) * wide + Math.floor((p[0] - x0) / cell), p); found.push(p); open.push(p); };
        const fits = ([x, y]) => {
            const [i, j] = [Math.floor((x - x0) / cell), Math.floor((y - y0) / cell)];
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const other = taken.get((j + b) * wide + i + a); if (other && Math.hypot(other[0] - x, other[1] - y) < gap) return false; }
            return true;
        };
        put([between(x0, x1), between(y0, y1)]);
        while (open.length) { // the net covers all of it. Only afterwards we look where there is room.
            const k = Math.floor(Math.random() * open.length);
            let more = false;
            for (let t = 0; t < tries && !more; t++) {
                const [a, r] = [Math.random() * 2 * Math.PI, gap * (1 + Math.random())];
                const p = [open[k][0] + r * Math.cos(a), open[k][1] + r * Math.sin(a)];
                if (p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1 && fits(p)) { put(p); more = true; }
            }
            if (!more) open.splice(k, 1);
        }
        return found.filter(([x, y]) => free(x, y));
    }
    function rock() {
        const made = clay();
        made.ball([0, 0, 0.22], [0.5, 0.4, 0.34], [0, 0, 0, 0], 6);
        return shape(made);
    }
    function leafy(kind) { // a shrub is a ball of leaves, and a flower has a few leaves, stems and blooms
        const made = clay();
        let seed = 5 + kind;
        const any = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
        const card = (foot, way, long, wide, bloom) => {
            const side = unit(cross(way, [0.13, 0.21, 1])).map((value) => value * wide);
            made.sheet(1, 1, (i, j) => foot.map((value, k) => value + way[k] * long * i + side[k] * (j * 2 - 1) - (k === 2 && !bloom ? 0.10 * long * i : 0)), (i, j) => [j, i + (bloom ? 2 : 0), any(0, 1), 0]);
        };
        if (kind === 1) for (let i = 0; i < 74; i++) { const [a, b] = [any(0, 6.283), any(-0.15, 1.45)]; const way = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; const r = any(0.12, 0.34); card([way[0] * r, way[1] * r, 0.16 + way[2] * r * 0.9], unit(way.map((v) => v + any(-0.5, 0.5))), any(0.15, 0.24), any(0.035, 0.055)); }
        else for (let i = 0; i < 6; i++) {
            const [a, lean] = [i * 1.05 + any(-0.3, 0.3), any(0.15, 0.6)];
            const way = unit([Math.cos(a) * lean, Math.sin(a) * lean, 1]);
            const long = any(0.16, 0.30);
            const foot = [Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0];
            card(foot, unit([Math.cos(a + 1), Math.sin(a + 1), 0.7]), 0.15, 0.018);
            card(foot, way, long, 0.006);
            const [top, u, v] = [foot.map((value, k) => value + way[k] * long * 0.97), unit([Math.cos(a), Math.sin(a), -lean]), [-Math.sin(a), Math.cos(a), 0]];
            made.sheet(1, 1, (p, q) => top.map((value, k) => value + 0.034 * (u[k] * (p * 2 - 1) + v[k] * (q * 2 - 1))), (p, q) => [q, 2 + p, 0, 0]);
        }
        return shape(made);
    }
    let wild = [];
    const PATCH = 14; // they are drawn by squares of this many metres
    function grow(free) {
        if (wild.length) return;
        grassy = free;
        const clump = (x, y, s) => Math.sin(x * s + 2.1 * Math.sin(y * s * 0.7)) * Math.sin(y * s * 1.13 + 1.7 * Math.sin(x * s * 0.6));
        const all = [-104, -162, 41, -8];
        const [a, b, c, d] = campus.field;
        const [hx, hy, half, far] = campus.oval;
        const onField = (x, y) => (x > a - 0.5 && x < c + 0.5 && y > b - 0.5 && y < d + 0.5) || Math.hypot(x - hx, Math.max(Math.abs(y - hy) - half, 0)) < far + 1; // the parking field, and the oval
        const kinds = [
            { made: rock(), reach: 75, gap: small ? 7 : 4.6, size: () => between(0.16, 1) ** 2 * 0.75 + 0.12, tall: () => between(0.6, 1.1), when: (x, y) => !onField(x, y) && clump(x, y, 0.19) > 0.15 },
            { made: leafy(1), reach: 60, gap: small ? 6 : 4, size: () => between(0.9, 1.9), tall: () => between(0.8, 1.25), when: (x, y) => !onField(x, y) && clump(x + 40, y, 0.13) > 0.2 },
            { made: leafy(2), reach: 26, gap: small ? 1.5 : 0.95, size: () => between(0.8, 1.35), tall: () => between(0.8, 1.2), when: (x, y) => clump(x, y + 30, 0.21) > 0.42 },
        ];
        wild = kinds.map(({ made, reach, gap, size, tall, when }) => {
            const patches = new Map();
            for (const [x, y] of scatter(all, gap, (px, py) => when(px, py) && free(px, py))) {
                const key = `${Math.floor(x / PATCH)},${Math.floor(y / PATCH)}`;
                if (!patches.has(key)) patches.set(key, []);
                patches.get(key).push([x, y, Math.random() * 6.28, size(), Math.random(), clump(x, y, 0.35) * 0.5 + 0.5, tall(), 0]);
            }
            gl.bindVertexArray(made.vao);
            const places = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, places);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...patches.values()].flat(2)), gl.STATIC_DRAW);
            for (const i of [3, 4]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
            gl.bindVertexArray(null);
            let first = 0;
            return { made, places, reach, squares: [...patches].map(([key, rows]) => { const [i, j] = key.split(',').map(Number); const one = { x: (i + 0.5) * PATCH, y: (j + 0.5) * PATCH, first, many: rows.length }; first += rows.length; return one; }) };
        });
    }
    function drawWild({ use, lights, seen, eye, wind }) {
        const at = use('wild');
        lights(at);
        gl.uniform3f(at.blowing, ...wind.way, Math.min(wind.at(eye[0], eye[1], clock), 1.1));
        wild.forEach(({ made, places, reach, squares }, kind) => {
            const far = reach * (0.55 + 0.45 * few);
            gl.uniform1f(at.kind, kind);
            gl.uniform1f(at.reach, far);
            gl.bindVertexArray(made.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, places);
            for (const { x, y, first, many } of squares) {
                if (Math.hypot(x - eye[0], y - eye[1]) > far + PATCH * 0.7 || !seen([x, y, 0], PATCH * 0.75)) continue;
                for (const i of [3, 4]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, first * 32 + (i - 3) * 16);
                gl.drawElementsInstanced(gl.TRIANGLES, made.many, gl.UNSIGNED_INT, 0, many);
            }
        });
    }

    let few = 1; // how much of everything there is, from the quality setting
    const some = (list) => list.slice(0, Math.max(2, Math.round(list.length * few)));

    return {
        signal, driving, folk, CROSSING, grow, get wild() { return wild; },
        set share(value) { few = value; },
        /* The seconds, everything that moves, and what you hear from it */
        live(ms, eye, { wind, trees, sky, calm, honk, waits }) {
            const dt = calm ? 0 : ms;
            clock += dt / 1000;
            if (told.sky !== sky) told = { sky, since: 0, lamps: 0 };
            told.since += ms;
            told.lamps = SUNS[sky].lamps ? ease(300, 1500, told.since) : 0;
            const force = wind.at(eye[0], eye[1], clock);
            if (dt) {
                drive(Math.min(dt, 60), eye, honk, waits);
                stroll(Math.min(dt, 60), eye);
                flap(dt, clock);
                drift(dt, eye, wind.way.map((value) => value * (0.25 + force)), trees, sky);
            } else if (!folk[0].home[0]) { drive(1, eye); stroll(1, eye); flap(1, 0); }
            const car = driving.reduce((best, one) => (Math.hypot(one.x - eye[0], one.y - eye[1]) < Math.hypot(best.x - eye[0], best.y - eye[1]) ? one : best));
            return { car: { far: Math.hypot(car.x - eye[0], car.y - eye[1]), x: car.x - eye[0], y: car.y - eye[1], speed: car.speed } };
        },
        evening: () => told.since / 1000,
        /* The shadows: the same things once more, seen from the sun */
        cast({ use, near: close, wind }) {
            const cars = [...some(driving), ...parked].filter((car) => close(car.x, car.y, 4));
            if (cars.length) drawCars(use('carDark'), cars, true);
            const ones = some(folk).filter((one) => close(one.x, one.y, 2));
            if (ones.length) drawFolk(use('folkDark'), ones, true);
            const hung = CLOTHS.filter(([x, y]) => close(x, y, 3));
            if (hung.length) drawCloth(use('clothDark'), hung, wind, true);
            if (flying) { use('birdsDark'); flock.send(flying); gl.bindVertexArray(flock.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 33, flying); }
        },
        /* plain: for the mirror in the water. There nobody needs the small things. */
        draw({ use, lights, seen, eye, wind, plain }) {
            if (wild.length && !plain) drawWild({ use, lights, seen, eye, wind });
            const away = (x, y) => Math.hypot(x - eye[0], y - eye[1]);
            const cars = [...some(driving), ...parked].filter((car) => seen([car.x, car.y, 0.8], 3.2)).sort((a, b) => away(a.x, a.y) - away(b.x, b.y));
            let at;
            if (cars.length) {
                at = use('car');
                lights(at);
                gl.activeTexture(gl.TEXTURE16);
                gl.bindTexture(gl.TEXTURE_2D, plates);
                gl.uniform1i(at.plates, 16);
                seenFrom = plain ? [1e4, 0] : eye;
                drawCars(at, cars, false);
            }
            const ones = some(folk).filter((one) => away(one.x, one.y) < 70 && seen([one.x, one.y, 0.8], 1.2));
            if (ones.length) { at = use('folk'); lights(at); drawFolk(at, ones, false); }
            const hung = CLOTHS.filter(([x, y, z, , wide, high]) => away(x, y) < 130 && seen([x, y, z], wide + high));
            if (hung.length) { at = use('cloth'); lights(at); drawCloth(at, hung, wind, false); }
            if (flying) { at = use('birds'); lights(at); flock.send(flying); gl.bindVertexArray(flock.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 33, flying); }
            if (plain) return;
            // The dark on the ground under all of them
            at = use('contact');
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
            gl.depthMask(false);
            gl.bindVertexArray(square);
            for (const car of cars) { if (away(car.x, car.y) > 60) continue; const { long, wide } = CARS[car.kind]; gl.uniform4f(at.lies_, car.x, car.y, LAWN + 0.022, car.turn); gl.uniform4f(at.sized, long * 0.94, wide * 0.92, 0.42, 0.78); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
            for (const one of ones) { if (away(one.x, one.y) > 30) continue; gl.uniform4f(at.lies_, one.x, one.y, one.z + 0.024, one.turn); gl.uniform4f(at.sized, 0.13, 0.10, 0.2, 0.5); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
            gl.depthMask(true);
            gl.disable(gl.BLEND);
        },
        /* What glows, and what flies in the air. Everything else must be there already. */
        shine({ use, lights, seen, eye, right, up, sky, cones }) {
            const away = (x, y) => Math.hypot(x - eye[0], y - eye[1]);
            gl.enable(gl.BLEND);
            gl.depthMask(false);
            let at = use('beam');
            gl.blendFunc(gl.ONE, gl.ONE);
            const lamp = (kind, home, [r, g, b], strong) => { gl.uniform1f(at.kind, kind); gl.uniformMatrix4fv(at.home, false, home); gl.uniform4f(at.glows, r, g, b, strong); const one = kind ? pool : beam; gl.bindVertexArray(one.vao); gl.drawElements(gl.TRIANGLES, one.many, gl.UNSIGNED_INT, 0); };
            const facing = (x, y, z, size) => { const [a, b] = [unit(right), unit(up)]; const c = unit([eye[0] - x, eye[1] - y, eye[2] - z]); return new Float32Array([...a.map((v) => v * size), 0, ...b.map((v) => v * size), 0, ...c, 0, x + c[0] * 0.12, y + c[1] * 0.12, z + c[2] * 0.12, 1]); };
            const on = SUNS[sky].lamps;
            if (on) for (const car of some(driving)) {
                if (away(car.x, car.y) > 85 || !seen([car.x + Math.cos(car.turn) * 5, car.y + Math.sin(car.turn) * 5, 0.5], 8)) continue;
                const { long, wide, lamps, tails } = CARS[car.kind];
                const [c, s, z] = [Math.cos(car.turn), Math.sin(car.turn), LAWN + (lamps[0] + lamps[1]) / 2];
                for (const side of [-1, 1]) {
                    const [x, y] = [car.x + c * (long - 0.06) - s * side * wide * 0.72, car.y + s * (long - 0.06) + c * side * wide * 0.72];
                    // Its cone lies: its tip is at the lamp, and it goes ahead and a little down
                    if (cones) lamp(0, new Float32Array([-s * 0.95, c * 0.95, 0, 0, 0, 0, 0.55, 0, -c * 7, -s * 7, 0.45, 0, x + c * 7, y + s * 7, z - 0.45, 1]), [1, 0.92, 0.74], 0.17 * told.lamps * on);
                    lamp(2, facing(x, y, z, 0.34), [1, 0.93, 0.78], 0.8 * told.lamps * on);
                    lamp(2, facing(car.x - c * long - s * side * wide * 0.8, car.y - s * long + c * side * wide * 0.8, LAWN + (tails[0] + tails[1]) / 2, 0.26), [1, 0.08, 0.05], (0.22 + 0.7 * car.brake) * told.lamps);
                }
                lamp(1, new Float32Array([c * 5.2, s * 5.2, 0, 0, -s * 2.3, c * 2.3, 0, 0, 0, 0, 1, 0, car.x + c * (long + 4.4), car.y + s * (long + 4.4), LAWN + 0.045, 1]), [0.34, 0.31, 0.24], (sky === 'night' ? 0.85 : 0.35) * told.lamps);
            }
            if (on && cones) LIGHTS.forEach(([x, y, z, r], i) => { // the lamps of the street come on one after the other
                const lit = ease(0, 0.5, told.since / 1000 - 0.4 - ((i * 7) % 11) * 0.16);
                if (!lit || away(x, y) > 70 || !seen([x, y, z / 2], 4)) return;
                const flicker = i % 13 === 5 && Math.sin(clock * 31) * Math.sin(clock * 7.3) > 0.72 ? 0.35 : 1;
                lamp(0, new Float32Array([r, 0, 0, 0, 0, r, 0, 0, 0, 0, z - LAWN, 0, x, y, LAWN, 1]), [1, 0.80, 0.50], (sky === 'night' ? 0.23 : 0.13) * lit * flicker);
            });
            // The traffic lights and the men for those who walk
            const now = signal();
            for (const [x, y, z, turn, kind] of campus.signals ?? []) {
                if (away(x, y) > 110 || !seen([x, y, z], 1)) continue;
                const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
                if ((eye[0] - x) * c + (eye[1] - y) * s < 0) continue; // you see it only from its front
                const rows = kind ? [['red', [1, 0.13, 0.08], now !== 'red'], ['green', [0.12, 1, 0.42], now === 'red']] : [['red', [1, 0.13, 0.08], now === 'red'], ['yellow', [1, 0.68, 0.08], now === 'yellow'], ['green', [0.12, 1, 0.42], now === 'green']];
                rows.forEach(([, tint, lit], i) => { if (lit) for (const [size, strong] of [[0.10, 1.3], [0.42, sky === 'day' ? 0.22 : 0.55]]) lamp(2, facing(x + c * 0.02, y + s * 0.02, z - i * 0.27, size), tint, strong); });
            }
            if (parts.length) {
                at = use('bits');
                lights(at);
                gl.uniform3fv(at.right, right);
                gl.uniform3fv(at.up, up);
                gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                bits.send(parts.length);
                gl.bindVertexArray(bits.vao);
                const flies = parts.filter(({ kind }) => kind === 3).length;
                if (flies < parts.length) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, parts.length);
                if (flies) { gl.blendFunc(gl.ONE, gl.ONE); const only = parts.filter(({ kind }) => kind === 3); only.forEach((p, i) => bits.values.set([...p.at, p.size, p.kind, p.age, p.turn, p.some], i * 8)); bits.send(only.length); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, only.length); }
            }
        },
    };
}
