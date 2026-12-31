/* Everything you see in the maze except the nurse, made from boxes, tubes and balls. The light of the lamps is counted here once for every
   corner of every shape, with the walls in between. The shader only makes each lamp brighter or darker. */

import { BLOCK, chestBody, chestLid, CODE, draws } from './chest.js';
import { CELL, HIGH, THIN, GAP, WAYS, SIZES, dice } from './maze.js';

/* What a surface is made of. The shader (engine.js) paints it. */
export const M = { wall: 0, floor: 1, ceiling: 2, metal: 3, cloth: 4, lamp: 5, decal: 6, wood: 7, glow: 8, face: 10, skin: 11, dress: 12, hair: 13, eye: 14, teeth: 15, book: 16, cap: 17, mouth: 18,
    child: 20, gown: 21, stripes: 22, china: 23, black: 24, plush: 25, spark: 26, dead: 27, rubber: 28, rot: 29, wax: 30, human: 31, enamel: 32, meat: 33, steel: 34, pool: 35, wool: 36 }; // from 20: the three children. The last two: you, on the floor (fall.js)
export const STRIDE = 32;

export class Shape {
    points = []; // x y z, nx ny nz, u v, r g b, material, shade
    faces = [];
    move = null;
    colour = [255, 255, 255];
    made = 0;
    cell = -1;
    cells = [];

    look(material, colour) { this.made = material; this.colour = [colour >> 16, (colour >> 8) & 255, colour & 255]; return this; }

    /* Where the next pieces go: turned around y, after they lean over x and z */
    at(x, y, z, turn = 0, lean = 0, roll = 0) {
        const [c, s, C, S, k, t] = [Math.cos(turn), Math.sin(turn), Math.cos(lean), Math.sin(lean), Math.cos(roll), Math.sin(roll)];
        this.move = [c * k + s * S * t, -c * t + s * S * k, s * C, x, C * t, C * k, -S, y, -s * k + c * S * t, s * t + c * S * k, c * C, z];
        return this;
    }

    vert(x, y, z, nx, ny, nz, u, v, shade = 1) {
        const { move: m, colour: c } = this; // no lists in here: this runs half a million times for one maze
        if (m) this.points.push(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11], m[0] * nx + m[1] * ny + m[2] * nz, m[4] * nx + m[5] * ny + m[6] * nz, m[8] * nx + m[9] * ny + m[10] * nz, u, v, c[0], c[1], c[2], this.made, shade);
        else this.points.push(x, y, z, nx, ny, nz, u, v, c[0], c[1], c[2], this.made, shade);
        this.cells.push(this.cell);
        return this.points.length / 13 - 1;
    }

    /* A flat piece: a corner, two sides, and the way it faces. us, vs: where it is cut. shade says how dark a spot is. */
    sheet([x, y, z], [ax, ay, az], [bx, by, bz], n, us = [0, 1], vs = [0, 1], uv = (u, v) => [u, v], shade = () => 1) {
        const first = this.points.length / 13;
        for (const v of vs) for (const u of us) this.vert(x + ax * u + bx * v, y + ay * u + by * v, z + az * u + bz * v, ...n, ...uv(u, v), shade(u, v));
        const w = us.length;
        const front = (ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2] > 0;
        for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) {
            const a = first + j * w + i;
            this.faces.push(...(front ? [a, a + 1, a + w, a + 1, a + w + 1, a + w] : [a, a + w, a + 1, a + 1, a + w, a + w + 1]));
        }
        return this;
    }

    box(x0, y0, z0, x1, y1, z1) {
        const [w, h, d] = [x1 - x0, y1 - y0, z1 - z0];
        for (const [corner, a, b, n, u, v] of [
            [[x0, y0, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], w, h], [[x0, y0, z0], [w, 0, 0], [0, h, 0], [0, 0, -1], w, h],
            [[x1, y0, z0], [0, 0, d], [0, h, 0], [1, 0, 0], d, h], [[x0, y0, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], d, h],
            [[x0, y1, z0], [w, 0, 0], [0, 0, d], [0, 1, 0], w, d], [[x0, y0, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], w, d],
        ]) this.sheet(corner, a, b, n, undefined, undefined, (s, t) => [x0 + s * u, y0 + t * v]);
        return this;
    }

    /* From one point to another, open at the ends */
    tube(a, b, r, end = r, sides = 7) {
        const way = [0, 1, 2].map((i) => b[i] - a[i]);
        const long = Math.hypot(...way) || 1;
        const w = way.map((v) => v / long);
        const side = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
        let u = cross(side, w);
        u = u.map((v) => v / Math.hypot(...u));
        const v = cross(w, u);
        const first = this.points.length / 13;
        for (let i = 0; i <= sides; i++) {
            const angle = (i / sides) * Math.PI * 2;
            const n = [0, 1, 2].map((k) => u[k] * Math.cos(angle) + v[k] * Math.sin(angle));
            this.vert(...a.map((p, k) => p + n[k] * r), ...n, i / sides, 0);
            this.vert(...b.map((p, k) => p + n[k] * end), ...n, i / sides, long);
            if (i) { const at = first + i * 2; this.faces.push(at - 2, at, at - 1, at, at + 1, at - 1); }
        }
        return this;
    }

    path(points, r) { for (let i = 1; i < points.length; i++) this.tube(points[i - 1], points[i], r); return this; }

    ball(x, y, z, a, b = a, c = a, n = 10, front = false) { // front: measured from its front, for an eye
        const first = this.points.length / 13;
        for (let j = 0; j <= n / 2 + 1; j++) for (let i = 0; i <= n; i++) {
            const [p, q] = [(j / (n / 2 + 1)) * Math.PI, (i / n) * Math.PI * 2];
            const [nx, ny, nz] = [Math.sin(p) * Math.sin(q), Math.cos(p), Math.sin(p) * Math.cos(q)];
            const long = Math.hypot(nx / a, ny / b, nz / c);
            this.vert(x + nx * a, y + ny * b, z + nz * c, nx / a / long, ny / b / long, nz / c / long, front ? nx : i / n, front ? ny : j / n);
            if (i && j) { const at = first + j * (n + 1) + i; this.faces.push(at - n - 2, at - 1, at - n - 1, at - 1, at, at - n - 1); }
        }
        return this;
    }

    wheel(x, y, z, r, thick = 0.012, axis = 0) {
        for (let i = 0; i < 14; i++) {
            const at = (k) => { const a = (k / 14) * Math.PI * 2; return axis ? [x + Math.cos(a) * r, y + Math.sin(a) * r, z] : [x, y + Math.sin(a) * r, z + Math.cos(a) * r]; };
            this.tube(at(i), at(i + 1), thick, thick, 5);
        }
        return this;
    }

    /* The bytes for the graphics chip. light: which two lamps a corner sees, and how strong. */
    pack(light) {
        const { points: p } = this;
        const count = p.length / 13;
        const bytes = new ArrayBuffer(count * STRIDE);
        const [floats, small, large] = [new Float32Array(bytes), new Int8Array(bytes), new Uint8Array(bytes)];
        for (let i = 0; i < count; i++) {
            const from = i * 13;
            const f = i * 8;
            const b = i * STRIDE;
            floats[f] = p[from]; floats[f + 1] = p[from + 1]; floats[f + 2] = p[from + 2];
            for (let k = 0; k < 3; k++) small[b + 12 + k] = Math.round(p[from + 3 + k] * 127);
            small[b + 15] = Math.round(p[from + 12] * 127);
            floats[f + 4] = p[from + 6]; floats[f + 5] = p[from + 7];
            for (let k = 0; k < 4; k++) large[b + 24 + k] = p[from + 8 + k];
            if (light) large.set(light(p, from, this.cells[i]), b + 28);
        }
        return { bytes, faces: new Uint32Array(this.faces), count: this.faces.length };
    }
}


/* The maze itself, in pieces of 4 by 4 cells, so that only what you can see is drawn ------------------------- */

const PART = 4;
const CUTS = [0, 0.06, 0.2, 0.5, 0.8, 0.94, 1];
const UP = [0, 0.07, 0.3, 0.65, 0.93, 1];

/* A shape that nobody will see: whatever it is told to do, it does nothing */
const idle = () => Object.assign(Object.fromEntries(Object.getOwnPropertyNames(Shape.prototype).map((name) => [name, function same() { return this; }])), { cell: -1, move: null });

/* real: house.js makes everything that stands here, and only what somebody left on the walls and the floor is needed */
export function buildMaze(maze, real = false) {
    maze.marked = new Set(); // walls with something on them
    const { size, room, edge, at, middle, closed, taken, sees } = maze;
    const roll = dice(maze.seed + 7);
    const wide = Math.ceil(size / PART);
    const parts = Array.from({ length: wide * wide }, (_, k) => ({ solid: real ? idle() : new Shape(), marks: new Shape(), box: [(k % wide) * PART * CELL, Math.floor(k / wide) * PART * CELL, PART * CELL] }));
    const partOf = (c) => { const [i, j] = at(c); return parts[Math.floor(j / PART) * wide + Math.floor(i / PART)]; };
    const edges = (hard) => (u, v) => Math.min(...hard.map(([on, k]) => (on ? (k(u, v) < 0.01 ? 0.42 : k(u, v) < 0.08 ? 0.72 : 1) : 1)));

    for (let c = 0; c < maze.cells; c++) {
        const [i, j] = at(c);
        const { solid, marks } = partOf(c);
        const [x, z] = [i * CELL, j * CELL];
        solid.cell = marks.cell = c;
        solid.move = marks.move = null;
        const wall = [0, 1, 2, 3].map((way) => edge(i, j, way) !== 0);
        const flat = edges([[wall[0], (u) => 1 - u], [wall[2], (u) => u], [wall[1], (u, v) => 1 - v], [wall[3], (u, v) => v]]);
        const here = room[c] >= 0;
        solid.look(M.floor, here ? 0x8f978c : 0x86897c).sheet([x, 0, z], [CELL, 0, 0], [0, 0, CELL], [0, 1, 0], CUTS, CUTS, (u, v) => [x + u * CELL, z + v * CELL], flat);
        solid.look(M.ceiling, 0x9a988c).sheet([x, HIGH, z], [CELL, 0, 0], [0, 0, CELL], [0, -1, 0], CUTS, CUTS, (u, v) => [x + u * CELL, z + v * CELL], flat);

        const paint = here ? [0x8fa39b, 0xa39c80, 0x93a0a8][room[c] % 3] : 0x8a9a86;
        for (let way = 0; way < 4; way++) {
            const what = edge(i, j, way);
            if (!what) continue;
            const [dx, dz] = WAYS[way];
            const back = CELL / 2 - THIN;
            const [mx, mz] = [x + CELL / 2 + dx * back, z + CELL / 2 + dz * back];
            const [ax, az] = [-dz, dx]; // along the wall
            const face = (from, to, low, high) => solid.look(M.wall, paint).sheet([mx + ax * from, low, mz + az * from], [ax * (to - from), 0, az * (to - from)], [0, high - low, 0], [-dx, 0, -dz], CUTS, UP,
                (u, v) => [(dx ? z : x) + CELL / 2 + (ax + az) * (from + (to - from) * u) + way * 31, low + (high - low) * v],
                edges([[!low, (u, v) => v], [true, (u, v) => (high === HIGH ? 1 - v : 1)], [from < -1.4, (u) => u], [to > 1.4, (u) => 1 - u]]));
            if (what === 1) face(-CELL / 2, CELL / 2, 0, HIGH);
            else {
                face(-CELL / 2, -GAP, 0, HIGH);
                face(GAP, CELL / 2, 0, HIGH);
                face(-GAP, GAP, 2.12, HIGH);
            }
            // What somebody left on the walls
            if (what === 1 && !taken.has(`${c}:${way}`) && roll() < 0.42) {
                const kind = roll() < 0.62 ? roll.of([0, 1, 2, 3, 4, 4, 5, 5]) : roll.of([7, 8, 9, 10, 11, 12, 14, 14]);
                const big = kind < 6 ? roll.from(0.8, 1.7) : kind < 10 ? 1.5 : 0.62;
                const [high, off] = [kind === 4 ? HIGH - big / 2 - 0.1 : kind > 9 ? 1.55 : roll.from(1.0, 1.6), roll.from(-0.5, 0.5)];
                maze.marked.add(`${c}:${way}`);
                if (!real || (kind !== 10 && kind !== 12)) stick(marks, kind, [mx + ax * off - dx * 0.006, high, mz + az * off - dz * 0.006], [ax * big, 0, az * big], [0, big, 0], [-dx, 0, -dz]);
            }
        }
        if (roll() < 0.3) {
            const [kind, big, turn] = [roll.of([0, 1, 2, 3, 6, 6, 13, 13]), roll.from(0.9, 2), roll() * 6.28];
            const [px, pz] = [x + CELL / 2 + roll.from(-0.4, 0.4), z + CELL / 2 + roll.from(-0.4, 0.4)];
            stick(marks, kind, [px, 0.005 + roll() * 0.003, pz], [Math.cos(turn) * big, 0, Math.sin(turn) * big], [-Math.sin(turn) * big, 0, Math.cos(turn) * big], [0, 1, 0]);
        }
        // A pipe under the ceiling of the corridors
        if (!here && !wall[0] && !wall[2]) solid.look(M.metal, 0x5d4a3c).tube([x, HIGH - 0.13, z + 0.32], [x + CELL, HIGH - 0.13, z + 0.32], 0.055);
    }

    // The posts where walls meet, and the frames and what is left of the doors
    for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
        const c = maze.id(Math.min(i, size - 1), Math.min(j, size - 1));
        const around = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].filter(([a, b]) => maze.inside(a, b)).map(([a, b]) => maze.id(a, b));
        const { solid } = partOf(c);
        solid.cell = -1;
        solid.at(i * CELL, 0, j * CELL).look(M.wall, 0x7c8876).box(-THIN - 0.02, 0, -THIN - 0.02, THIN + 0.02, HIGH, THIN + 0.02);
    }
    for (const { x, z, along, door } of maze.walls) {
        if (!door) continue;
        const [mx, mz] = along ? [x + CELL / 2, z] : [x, z + CELL / 2];
        const { solid } = partOf(maze.cellAt(mx - 0.1, mz - 0.1));
        const turn = along ? 0 : Math.PI / 2;
        const deep = THIN + 0.03;
        solid.cell = -1;
        solid.at(mx, 0, mz, turn).look(M.metal, 0x4f574f).box(-GAP - 0.07, 0, -deep, -GAP, 2.16, deep).box(GAP, 0, -deep, GAP + 0.07, 2.16, deep).box(-GAP, 2.09, -deep, GAP, 2.16, deep);
    }

    maze.lamps.forEach((lamp, k) => {
        const { solid } = partOf(lamp.cell);
        solid.cell = -1;
        const hang = lamp.state === 'dead' ? roll.of([0, 0, 0.24]) : 0;
        solid.at(lamp.x, HIGH - 0.03 - hang * 1.2, lamp.z, lamp.along ? Math.PI / 2 : 0, 0, hang).look(M.metal, 0x8d918c).box(-0.64, -0.05, -0.13, 0.64, 0.03, 0.13);
        solid.cell = -2 - k; // these shine with their own lamp
        solid.look(M.lamp, 0xf4fff4).tube([-0.6, -0.075, -0.05], [0.6, -0.075, -0.05], 0.019).tube([-0.6, -0.075, 0.05], [0.6, -0.075, 0.05], 0.019);
    });
    for (const thing of maze.things) {
        const { solid } = partOf(thing.cell);
        solid.cell = thing.cell;
        FURNITURE[thing.kind]?.(solid, thing, (x, y, z, turn = 0, lean = 0, tip = 0) => {
            const [c, s] = [Math.cos(thing.turn), Math.sin(thing.turn)];
            return solid.at(thing.x + x * c + z * s, y, thing.z - x * s + z * c, thing.turn + turn, lean, tip);
        }, dice(Math.floor(thing.some * 1e9)));
    }
    // Around the way out: its frame, and the sign that lights up at the end
    const { door } = maze;
    // The hole that she waits in, what hangs from it, and what dripped out of it
    if (maze.trap) {
        const { cell, x, z } = maze.trap;
        const { solid, marks } = partOf(cell);
        solid.cell = marks.cell = cell;
        solid.move = marks.move = null;
        solid.look(M.cloth, 0x030303).sheet([x - 0.3, HIGH - 0.012, z - 0.3], [0.6, 0, 0], [0, 0, 1.2], [0, -1, 0], [0, 1], [0, 1], (u, v) => [u, v]);
        solid.at(x - 0.3, HIGH - 0.015, z + 0.02, 0, 0, -1.25).look(M.cloth, 0x8f8d82).box(0, -0.018, -0.29, 0.57, 0, 0.29);
        solid.at(x + 0.27, HIGH - 0.01, z + 0.6, 0.5, 0.5, -1.45).look(M.metal, 0x6d4c3a).box(0, -0.012, -0.012, 0.42, 0, 0.012);
        solid.move = null;
        stick(marks, 1, [x + 0.05, HIGH - 0.006, z + 0.2], [1.9, 0, 0], [0, 0, 1.9], [0, -1, 0]);
        stick(marks, 2, [x, 0.009, z + 0.2], [1.7, 0, 0.3], [-0.3, 0, 1.7], [0, 1, 0]);
    }

    const { solid, marks } = partOf(maze.exit);
    solid.cell = marks.cell = maze.exit;
    solid.move = marks.move = null;
    const [ns, nc] = [Math.sin(door.turn), Math.cos(door.turn)];
    stick(marks, 15, [door.x + ns * 0.098, 2.49, door.z + nc * 0.098], [nc * 0.8, 0, -ns * 0.8], [0, 0.4, 0], [ns, 0, nc]);
    solid.at(door.x, 0, door.z, door.turn).look(M.metal, 0x2c2523).box(-0.95, 0, -0.02, -0.82, 2.3, 0.09).box(0.82, 0, -0.02, 0.95, 2.3, 0.09).box(-0.82, 2.17, -0.02, 0.82, 2.3, 0.09);

    /* The lamps that shine on a corner: the two strongest, and how strong they are */
    const lit = maze.lamps.map((lamp, k) => ({ ...lamp, k })).filter(({ state }) => state !== 'dead');
    const near = new Map();
    const shine = (p, from, cell) => {
        if (cell < -1) return [-2 - cell, 0, 255, 0];
        const [x, y, z, nx, ny, nz] = [p[from], p[from + 1], p[from + 2], p[from + 3], p[from + 4], p[from + 5]];
        const key = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
        if (!near.has(key)) near.set(key, lit.filter((one) => Math.hypot(one.x - x, one.z - z) < 11));
        let [sx, sz] = [x + nx * 0.12, z + nz * 0.12];
        if (cell >= 0) { const [mx, mz] = middle(cell); [sx, sz] = [sx + (mx - sx) * 0.07, sz + (mz - sz) * 0.07]; }
        const out = [0, 0, 0, 0];
        for (const one of near.get(key)) {
            const [dx, dy, dz] = [one.x - x, HIGH - 0.12 - y, one.z - z];
            const far = Math.hypot(dx, dy, dz);
            if (far > 8.5) continue;
            const facing = (dx * nx + dy * ny + dz * nz) / (far || 1);
            const power = 255 * Math.min(1, (0.16 + 0.84 * Math.max(0, facing)) * 1.7 / (1 + far * far * 0.42) * (1 - (far / 8.5) ** 2));
            if (power <= out[3] || !sees(one.x, one.z, sx, sz)) continue;
            if (power > out[2]) [out[0], out[1], out[2], out[3]] = [one.k, out[0], power, out[2]];
            else [out[1], out[3]] = [one.k, power];
        }
        return out;
    };
    return parts.map(({ solid: a, marks: b, box }) => ({ box, solid: real ? null : a.pack(shine), marks: b.pack(shine) }));
}

/* A picture from the sheet of blood, writings and signs */
function stick(shape, kind, middle, a, b, n) {
    const [x, y, z] = middle.map((v, i) => v - a[i] / 2 - b[i] / 2);
    const front = (a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2] > 0; // or the words are mirrored
    shape.look(M.decal, 0xffffff).sheet([x, y, z], a, b, n, [0, 0.5, 1], [0, 0.5, 1], (u, v) => [(kind % 4 + 0.01 + 0.98 * (front ? u : 1 - u)) / 4, (Math.floor(kind / 4) + 0.99 - 0.98 * v) / 4]);
}

const [STEEL, RUST, CREAM, DARK] = [0x8b9090, 0x6d4c3a, 0xb3ab98, 0x23211f];
const FURNITURE = {
    bed(s, t, at, roll) {
        const tip = roll() < 0.2 ? 0.05 : 0;
        at(0, 0, 0, 0, 0, tip);
        s.look(M.metal, STEEL);
        for (const x of [-0.98, 0.98]) for (const z of [-0.42, 0.42]) s.tube([x, 0.04, z], [x, x < 0 ? 1.0 : 0.82, z], 0.017);
        for (const [x, tops] of [[-0.98, [0.98, 0.72]], [0.98, [0.8, 0.6]]]) for (const y of tops) s.tube([x, y, -0.42], [x, y, 0.42], 0.014);
        for (const z of [-0.42, 0.42]) s.tube([-0.98, 0.42, z], [0.98, 0.42, z], 0.02);
        if (roll() < 0.6) for (const y of [0.62, 0.76]) s.tube([-0.4, y, 0.44], [0.5, y, 0.44], 0.011);
        s.look(M.cloth, roll.of([0x9c9582, 0x8f8a76, 0xa49b8c])).box(-0.95, 0.44, -0.4, 0.95, 0.57, 0.4);
        s.look(M.cloth, 0xb0a999).ball(-0.72, 0.6, 0, 0.17, 0.06, 0.29);
        if (roll() < 0.7) s.look(M.cloth, 0x7f8a86).box(-0.2 + roll() * 0.3, 0.5, -0.43, 0.97, 0.592, 0.435).box(0.25, 0.14, 0.425, 0.8, 0.55, 0.445);
    },
    cabinet(s, t, at) {
        at(0, 0, 0).look(M.metal, 0x8e938a).box(-0.24, 0.06, -0.2, 0.24, 0.76, 0.2).look(M.metal, 0x5e625c).box(-0.25, 0.76, -0.22, 0.25, 0.78, 0.22);
        for (const y of [0.1, 0.42]) s.look(M.metal, 0x9ba197).box(-0.215, y, 0.2, 0.215, y + 0.29, 0.212).look(M.metal, DARK).box(-0.05, y + 0.2, 0.212, 0.05, y + 0.225, 0.235);
        s.look(M.metal, DARK).box(-0.22, 0, -0.18, 0.22, 0.06, 0.16);
    },
    stool(s, t, at) {
        at(0, 0, 0).look(M.metal, STEEL);
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.tube([x * 0.17, 0, z * 0.17], [x * 0.11, 0.53, z * 0.11], 0.013);
        s.wheel(0, 0.2, 0, 0.001).look(M.wood, 0x5c4030).box(-0.18, 0.525, -0.18, 0.18, 0.56, 0.18);
    },
    locker(s, t, at) {
        at(0, 0, 0).look(M.metal, 0x55645f).box(-0.41, 0, -0.31, 0.41, 1.95, 0.29);
        for (const x of [-0.395, 0.01]) {
            s.look(M.metal, 0x647670).box(x, 0.05, 0.29, x + 0.385, 1.9, 0.306);
            s.look(M.metal, 0x141817);
            for (let i = 0; i < 6; i++) s.box(x + 0.08, 1.5 + i * 0.05, 0.306, x + 0.305, 1.52 + i * 0.05, 0.309);
        }
        s.look(M.metal, 0xa7a79a).box(-0.05, 0.95, 0.306, -0.03, 1.1, 0.33).box(0.03, 0.95, 0.306, 0.05, 1.1, 0.33);
    },
    desk(s, t, at, roll) {
        at(0, 0, 0).look(M.wood, 0x5b4331).box(-0.7, 0.72, -0.32, 0.7, 0.76, 0.32).box(-0.68, 0, -0.3, -0.64, 0.72, 0.3).box(0.28, 0, -0.3, 0.68, 0.72, 0.29);
        s.look(M.cloth, 0xb5ac96).box(-0.35, 0.76, -0.1, -0.12, 0.772, 0.2).look(M.metal, DARK).box(0.1, 0.76, -0.22, 0.5, 1.1, 0.06).look(M.metal, 0x111615).box(0.13, 0.8, 0.06, 0.47, 1.06, 0.066);
        if (roll() < 0.6) at(-0.1, 0, 0.75, roll() * 6, 0, 0).look(M.metal, 0x3a3533).box(-0.2, 0.42, -0.2, 0.2, 0.46, 0.2).box(-0.2, 0.46, -0.2, 0.2, 0.9, -0.17).tube([0, 0, 0], [0, 0.42, 0], 0.03);
    },
    trolley(s, t, at, roll) {
        at(0, 0, 0).look(M.metal, STEEL);
        for (const x of [-0.37, 0.37]) for (const z of [-0.21, 0.21]) s.tube([x, 0.05, z], [x, 0.86, z], 0.012).ball(x, 0.04, z, 0.035);
        for (const y of [0.24, 0.8]) s.box(-0.38, y, -0.22, 0.38, y + 0.018, 0.22);
        for (let i = 0; i < 5; i++) {
            const [x, z] = [roll.from(-0.3, 0.3), roll.from(-0.15, 0.15)];
            if (roll() < 0.5) s.look(M.metal, roll.of([0x6b4a22, 0x41584f, 0x9aa0a0])).tube([x, 0.818, z], [x, 0.93, z], 0.026).tube([x, 0.93, z], [x, 0.955, z], 0.012);
            else s.look(M.metal, 0xb9bdbb).box(x - 0.08, 0.818, z, x + 0.08, 0.824, z + 0.012);
        }
        s.look(M.cloth, 0x7d1712).box(-0.3, 0.258, -0.15, 0.05, 0.3, 0.12);
    },
    shelf(s, t, at, roll) {
        at(0, 0, 0).look(M.metal, RUST);
        for (const x of [-0.53, 0.53]) for (const z of [-0.18, 0.18]) s.box(x - 0.015, 0, z - 0.015, x + 0.015, 1.8, z + 0.015);
        for (const y of [0.2, 0.7, 1.2, 1.7]) {
            s.look(M.metal, RUST).box(-0.54, y, -0.19, 0.54, y + 0.02, 0.19);
            for (let x = -0.45; x < 0.4; x += 0.2) if (roll() < 0.55) { const h = roll.from(0.1, 0.3); s.look(roll() < 0.5 ? M.cloth : M.wood, roll.of([0x8d7a5a, 0x6d6f66, 0x4d3b32, 0x9a917d])).box(x, y + 0.02, -0.14, x + 0.15, y + 0.02 + h, 0.12); }
        }
    },
    stand(s, t, at) {
        at(0, 0, 0).look(M.metal, STEEL).tube([0, 0.06, 0], [0, 1.9, 0], 0.012).tube([-0.14, 1.86, 0], [0.14, 1.86, 0], 0.008);
        for (let i = 0; i < 5; i++) { const a = i * 1.257; s.tube([0, 0.09, 0], [Math.sin(a) * 0.2, 0.04, Math.cos(a) * 0.2], 0.01); }
        s.look(M.cloth, 0x8a2a20).box(0.06, 1.5, -0.02, 0.19, 1.78, 0.02).look(M.metal, 0x6e1410).path([[0.12, 1.5, 0], [0.1, 1.1, 0.05], [0.16, 0.7, 0.1], [0.05, 0.3, 0.16]], 0.004);
    },
    wheelchair(s, t, at, roll) {
        const over = roll() < 0.18;
        at(0, over ? 0.32 : 0, 0, roll.from(-0.5, 0.5), 0, over ? 1.5 : 0).look(M.metal, 0x2c2b2b);
        for (const x of [-0.29, 0.29]) {
            s.wheel(x, 0.3, -0.1, 0.29, 0.014).wheel(x * 0.9, 0.09, 0.32, 0.08, 0.013);
            s.look(M.metal, STEEL).path([[x, 0.98, -0.34], [x, 0.9, -0.24], [x, 0.46, -0.2], [x, 0.46, 0.22], [x, 0.12, 0.36]], 0.012).path([[x, 0.7, -0.22], [x, 0.7, 0.16], [x, 0.46, 0.2]], 0.012);
            for (let i = 0; i < 4; i++) { const a = i * 0.785; s.tube([x, 0.3 - Math.sin(a) * 0.28, -0.1 - Math.cos(a) * 0.28], [x, 0.3 + Math.sin(a) * 0.28, -0.1 + Math.cos(a) * 0.28], 0.003, 0.003, 4); }
        }
        s.look(M.cloth, 0x3b2422).box(-0.28, 0.45, -0.2, 0.28, 0.475, 0.22).box(-0.28, 0.5, -0.235, 0.28, 0.92, -0.215).look(M.metal, DARK).box(-0.2, 0.1, 0.32, 0.2, 0.115, 0.45);
    },
    seats(s, t, at, roll) {
        at(0, 0, 0).look(M.metal, STEEL).box(-0.78, 0.36, -0.03, 0.78, 0.4, 0.03);
        for (const x of [-0.6, 0.6]) s.box(x - 0.02, 0, -0.03, x + 0.02, 0.38, 0.03).box(x - 0.02, 0, -0.22, x + 0.02, 0.03, 0.24);
        for (const x of [-0.53, 0, 0.53]) if (roll() < 0.85) s.look(M.metal, 0x6f5a3e).box(x - 0.23, 0.42, -0.2, x + 0.23, 0.45, 0.23).box(x - 0.23, 0.45, -0.23, x + 0.23, 0.82, -0.2);
    },
    bin(s, t, at) { at(0, 0, 0).look(M.metal, 0x7c3b22).tube([0, 0, 0], [0, 0.58, 0], 0.15, 0.19, 12).look(M.cloth, DARK).ball(0, 0.54, 0, 0.17, 0.06, 0.17); },
    sink(s, t, at) {
        at(0, 0, 0).look(M.metal, CREAM).box(-0.28, 0.68, -0.23, 0.28, 0.86, 0.2).look(M.metal, 0x2f1512).box(-0.21, 0.858, -0.14, 0.21, 0.862, 0.15);
        s.look(M.metal, STEEL).path([[0, 0.86, -0.18], [0, 1.02, -0.18], [0, 1.02, -0.05]], 0.012).tube([0, 0, -0.1], [0, 0.68, -0.05], 0.03).look(M.metal, 0x39423f).box(-0.24, 1.2, -0.24, 0.24, 1.75, -0.225);
    },
    monitor(s, t, at) {
        at(0, 0, 0).look(M.metal, STEEL).tube([0, 0.05, 0], [0, 1.02, 0], 0.02).box(-0.2, 0.02, -0.2, 0.2, 0.05, 0.2);
        s.look(M.metal, CREAM).box(-0.2, 1.02, -0.16, 0.2, 1.38, 0.13).look(M.glow, 0x0d2a18).box(-0.16, 1.07, 0.13, 0.16, 1.34, 0.134).look(M.glow, 0x3fae66).box(-0.15, 1.19, 0.134, 0.15, 1.196, 0.137);
    },
};


/* The things that can disappear ------------------------------------------------------------------------------ */

/* A door, from its hinge along x. Three looks, and the ones of the locked rooms. */
const leaf = (colour, lock) => () => {
    const s = new Shape();
    const long = 1.165;
    s.look(M.metal, colour).box(0.012, 0, -0.022, long, 2.07, 0.022);
    for (const n of [1, -1]) {
        const out = (x0, y0, x1, y1, thick) => s.box(x0, y0, Math.min(n * 0.02, n * thick), x1, y1, Math.max(n * 0.02, n * thick));
        s.look(M.metal, 0x8b8d86);
        out(0.05, 0.05, long - 0.05, 0.3, 0.025); // where people kick it
        if (lock) { // no window: iron, and a sign
            s.look(M.metal, 0x57544c);
            out(0.03, 0.62, long - 0.03, 0.7, 0.032); out(0.03, 1.62, long - 0.03, 1.7, 0.032);
            s.look(M.glow, 0x7c120c); out(0.36, 1.22, long - 0.36, 1.42, 0.026);
            s.look(M.cloth, 0xcfc8b6); out(0.44, 1.31, long - 0.44, 1.335, 0.028);
        } else {
            s.look(M.metal, 0x3a3f3e); out(0.37, 1.28, long - 0.37, 1.8, 0.026);
            s.look(M.metal, 0x0d1213); out(0.4, 1.31, long - 0.4, 1.77, 0.028); // its glass is black
        }
        s.look(M.metal, 0xb9b39f);
        out(long - 0.17, 0.92, long - 0.09, 1.16, 0.029);
        s.tube([long - 0.13, 1.06, n * 0.025], [long - 0.13, 1.06, n * 0.075], 0.011).tube([long - 0.125, 1.06, n * 0.07], [long - 0.27, 1.055, n * 0.07], 0.011);
    }
    return s;
};
export const DOORS = {
    door0: leaf(0x6f7a70), door1: leaf(0x7d6f58), door2: leaf(0x5e6d74), doorLocked: leaf(0x6b3b31, true),
    padlock() {
        const s = new Shape();
        const at = 1.05;
        for (const n of [1, -1]) {
            const [low, high] = [Math.min(n * 0.045, n * 0.085), Math.max(n * 0.045, n * 0.085)];
            s.look(M.metal, 0x6e5526).box(at - 0.045, 0.72, low, at + 0.045, 0.82, high).look(M.metal, 0x15130f).box(at - 0.007, 0.745, Math.min(n * 0.084, n * 0.087), at + 0.007, 0.775, Math.max(n * 0.084, n * 0.087));
            s.look(M.metal, 0x5b5a55).path([[at - 0.028, 0.82, n * 0.065], [at - 0.028, 0.875, n * 0.065], [at, 0.895, n * 0.065], [at + 0.028, 0.875, n * 0.065], [at + 0.028, 0.82, n * 0.065]], 0.008);
            for (let i = 0; i < 21; i++) { // a rusty chain: every other link lies flat
                const [x, y, flat] = [0.18 + i * 0.043, 0.9 - 0.05 * Math.sin(((i + 0.5) / 21) * Math.PI), i % 2];
                const ring = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 2; const side = Math.sin(a) * 0.014; return [x + Math.cos(a) * 0.028, y + (flat ? 0 : side), n * (0.05 + (flat ? side * 0.8 : 0))]; });
                s.look(M.metal, [0x3a2a20, 0x2e2622, 0x46301f][i % 3]);
                for (let k = 1; k < ring.length; k++) s.tube(ring[k - 1], ring[k], 0.0052, 0.0052, 5);
            }
        }
        return s;
    },
};
/* The tranq gun, along z, and one of its darts */
function pistol(s) {
    s.look(M.metal, 0x24282a).tube([0, 0.03, 0.03], [0, 0.03, 0.27], 0.0115, 0.0115, 12).tube([0, 0.03, 0.255], [0, 0.03, 0.275], 0.015, 0.015, 12);
    s.look(M.metal, 0x8d9294).tube([0, 0.004, 0.03], [0, 0.004, 0.2], 0.0125, 0.0125, 12).tube([0, 0.004, 0.2], [0, 0.004, 0.212], 0.0125, 0.004, 12);
    s.look(M.metal, 0x38453b).box(-0.017, -0.014, -0.075, 0.017, 0.046, 0.055).look(M.metal, 0x1b1e1f).box(-0.004, 0.046, -0.07, 0.004, 0.054, -0.058).box(-0.0025, 0.041, 0.25, 0.0025, 0.053, 0.262);
    s.look(M.glow, 0xb98d12).box(-0.0176, 0.012, -0.055, 0.0176, 0.022, 0.035).look(M.glow, 0xa3170f).tube([0, 0.03, 0.225], [0, 0.03, 0.24], 0.0122, 0.0122, 12);
    s.look(M.metal, 0x77736a).tube([0.017, 0.032, -0.04], [0.034, 0.032, -0.046], 0.005).tube([0.034, 0.032, -0.046], [0.042, 0.032, -0.046], 0.008);
    s.look(M.cloth, 0x1c1a18).tube([0, -0.01, -0.045], [0, -0.115, -0.078], 0.0175, 0.02, 9).tube([0, -0.113, -0.077], [0, -0.12, -0.079], 0.021, 0.012, 9);
    s.look(M.metal, 0x1b1e1f).path([[0, -0.014, 0.022], [0, -0.042, 0.016], [0, -0.05, -0.012], [0, -0.042, -0.036]], 0.0028).path([[0, -0.012, -0.004], [0, -0.034, -0.002]], 0.0028);
    return s;
}
const dart = (s) => s.look(M.cloth, 0xd8d2c0).tube([0, 0, -0.012], [0, 0, 0.03], 0.0068, 0.0068, 9).look(M.glow, 0x2f8a4c).tube([0, 0, -0.004], [0, 0, 0.02], 0.0071, 0.0071, 9)
    .look(M.metal, 0xc9cdcf).tube([0, 0, 0.03], [0, 0, 0.038], 0.0068, 0.0015, 9).tube([0, 0, 0.036], [0, 0, 0.062], 0.0012, 0.0006, 5).look(M.glow, 0xb3122c).tube([0, 0, -0.045], [0, 0, -0.01], 0.013, 0.003, 9);

/* The chest and its lid (chest.js), of old boards and rusty iron */
function chest(make) {
    const s = new Shape();
    let tone = 0;
    const box = (lo, hi, lean) => { if (lean) s.at(0, lean[0], lean[1], 0, lean[2]); s.box(...lo, ...hi); s.move = null; };
    make({
        wood: (lo, hi, _, lean) => { s.look(M.wood, [0x4a3020, 0x3f291b, 0x553824][tone++ % 3]); box(lo, hi, lean); },
        iron: (lo, hi, lean) => { s.look(M.metal, 0x55504a); box(lo, hi, lean); },
        dark: (lo, hi) => { s.look(M.black, 0x050403); box(lo, hi); },
    });
    return s;
}
/* A toy block of a child, with the same sign on all sides, so that you can read it from everywhere */
const FACES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]]];
function block(sign) {
    const s = new Shape();
    const half = BLOCK / 2;
    s.look(M.wood, 0x4a2f18).box(-half, 0, -half, half, BLOCK, half);
    for (const [r, u, n] of FACES) {
        const middle = n.map((v, i) => v * (half + 0.0012) + (i === 1 ? half : 0));
        s.look(M.cloth, 0x6b1a12); // a painted frame
        for (const [a, b, k] of [[r, u, 1], [r, u, -1], [u, r, 1], [u, r, -1]]) s.sheet(middle.map((v, i) => v - b[i] * half + a[i] * (k > 0 ? half - 0.014 : -half)), b.map((v) => v * BLOCK), a.map((v) => v * 0.014), n);
        s.look(M.glow, 0xf0a030);
        draws(sign, s.sheet.bind(s), middle.map((v, i) => v + n[i] * 0.0012), r, u, n, 0.098);
    }
    return s;
}
/* One sign that lights up on the lock */
function sign(one) { const s = new Shape(); s.look(M.glow, 0xf0a030); draws(one, s.sheet.bind(s), [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.056, 0.19); return s; }

export const ITEMS = {
    chest: () => chest(chestBody),
    chestLid: () => chest(chestLid),
    ...Object.fromEntries([...new Set(CODE)].flatMap((one) => [[`block${one}`, () => block(one)], [`sign${one}`, () => sign(one)]])),
    gun() { // it lies on its side, and the darts lie next to it
        const s = new Shape();
        pistol(s.at(-0.09, 0.02, -0.05, Math.PI / 2, 0, Math.PI / 2));
        dart(s.at(-0.03, 0.009, 0.115, 1.75));
        dart(s.at(0.09, 0.009, 0.125, 1.4));
        return s;
    },
    pistol() { // and this is how you hold it
        const s = pistol(new Shape());
        s.look(M.cloth, 0x8a604a);
        for (let i = 0; i < 4; i++) { const [y, z] = [-0.032 - i * 0.021, -0.051 - i * 0.0068]; s.path([[0.024, y, z - 0.012], [0.022, y, z + 0.018], [0.004, y - 0.001, z + 0.03], [-0.02, y - 0.002, z + 0.02]], 0.0102 - i * 0.0006); }
        s.path([[0.02, -0.02, -0.075], [-0.012, -0.012, -0.07], [-0.024, -0.008, -0.03]], 0.0105).tube([0.012, -0.03, -0.075], [0.012, -0.1, -0.1], 0.024, 0.028, 10).tube([0.012, -0.075, -0.085], [0.02, -0.155, -0.17], 0.03, 0.03, 10);
        s.look(M.cloth, 0x23282d).tube([0.018, -0.135, -0.15], [0.034, -0.25, -0.31], 0.042, 0.055, 12);
        return s;
    },
    dart: () => dart(new Shape()),
    bullet: () => dart(new Shape()), // one that lies in the maze
    book() {
        const s = new Shape();
        s.look(M.book, 0x5e0f0c).box(-0.115, 0, -0.16, 0.115, 0.012, 0.16).box(-0.115, 0.055, -0.16, 0.115, 0.067, 0.16).box(-0.122, 0, -0.16, -0.108, 0.067, 0.16);
        s.look(M.cloth, 0xcbbd9c).box(-0.108, 0.012, -0.152, 0.106, 0.055, 0.152).look(M.glow, 0x8a1a10).box(-0.05, 0.067, -0.008, 0.05, 0.0685, 0.008).box(-0.008, 0.067, -0.075, 0.008, 0.0685, 0.05);
        return s;
    },
    medkit() {
        const s = new Shape();
        s.look(M.metal, 0xc9c5ba).box(-0.17, 0, -0.1, 0.17, 0.22, 0.1).look(M.glow, 0xa11a14).box(-0.02, 0.05, 0.1, 0.02, 0.17, 0.103).box(-0.06, 0.09, 0.1, 0.06, 0.13, 0.103);
        s.look(M.metal, 0x3c3a38).box(-0.172, 0.13, -0.102, 0.172, 0.137, 0.1015).path([[-0.06, 0.22, 0], [-0.05, 0.26, 0], [0.05, 0.26, 0], [0.06, 0.22, 0]], 0.009);
        return s;
    },
    pills() {
        const s = new Shape();
        s.look(M.glow, 0x9a4310).tube([0, 0.002, 0], [0, 0.12, 0], 0.036, 0.036, 14).look(M.cloth, 0xcfc8b6).tube([0, 0.028, 0], [0, 0.09, 0], 0.0372, 0.0372, 14);
        s.look(M.metal, 0xd8d5cc).tube([0, 0.115, 0], [0, 0.15, 0], 0.04, 0.04, 14).sheet([-0.028, 0.15, -0.028], [0.056, 0, 0], [0, 0, 0.056], [0, 1, 0]);
        s.look(M.glow, 0x7d1a12).box(-0.02, 0.05, 0.036, 0.02, 0.066, 0.0385);
        return s;
    },
    inhaler() { // lies on its back, with the mouthpiece up
        const s = new Shape();
        s.look(M.glow, 0x1c5f9c).tube([-0.052, 0.019, 0], [0.03, 0.019, 0], 0.019, 0.0185, 16).tube([-0.052, 0.019, 0], [-0.0535, 0.019, 0], 0.019, 0.004, 16);
        s.look(M.glow, 0x174f84).tube([-0.034, 0.024, 0], [-0.048, 0.066, 0], 0.0155, 0.0135, 14).look(M.black, 0x020202).tube([-0.0478, 0.0655, 0], [-0.0484, 0.0672, 0], 0.0112, 0.0108, 14);
        s.look(M.metal, 0xc9ccd0).tube([0.03, 0.019, 0], [0.058, 0.019, 0], 0.0135, 0.0135, 16).tube([0.058, 0.019, 0], [0.063, 0.019, 0], 0.0135, 0.0075, 16);
        s.look(M.cloth, 0xd8d4c8).box(-0.03, 0.03, -0.0115, 0.02, 0.0386, 0.0115); // the label
        return s;
    },
    shred() { const s = new Shape(); s.look(M.rubber, 0xa8110d).ball(0, 0.004, 0, 0.03, 0.004, 0.021, 8); return s; }, // of the red balloon
    spare() { // two batteries for the flashlight: one stands, one has rolled over
        const s = new Shape();
        const one = (from, way) => {
            const at = (far) => from.map((v, i) => v + way[i] * far);
            s.look(M.metal, 0x1b1d20).tube(at(0), at(0.078), 0.025, 0.025, 16).look(M.metal, 0xc98a3c).tube(at(0.078), at(0.112), 0.0252, 0.0252, 16);
            s.look(M.glow, 0xd9b13a).tube(at(0.071), at(0.078), 0.0254, 0.0254, 16).look(M.metal, 0xd8dadb).tube(at(0.112), at(0.114), 0.025, 0.009, 16).tube(at(0.113), at(0.121), 0.009, 0.0085, 10).tube(at(0), at(-0.001), 0.025, 0.002, 16);
        };
        one([-0.045, 0.002, -0.01], [0, 1, 0]);
        one([-0.005, 0.026, 0.055], [0.94, 0, -0.342]);
        return s;
    },
    key() { // with a red tag, so that you find it
        const s = new Shape();
        const ring = Array.from({ length: 9 }, (_, i) => [-0.055 + 0.026 * Math.cos(i * Math.PI / 4), 0.012, 0.026 * Math.sin(i * Math.PI / 4)]);
        s.look(M.metal, 0xd0a546).path(ring, 0.0065).tube([-0.03, 0.012, 0], [0.085, 0.012, 0], 0.006).box(0.052, 0.008, 0, 0.061, 0.016, 0.03).box(0.07, 0.008, 0, 0.08, 0.016, 0.036);
        s.look(M.glow, 0xa3170f).at(-0.1, 0.004, 0.02, 0.5).box(-0.055, 0, -0.022, 0.02, 0.005, 0.022).look(M.cloth, 0xd9d2c0).box(-0.045, 0.005, -0.013, 0.008, 0.006, 0.013);
        return s;
    },
    knife() { // a long old one, for operations. She holds it at 0, and it points along z.
        const s = new Shape();
        const [cuts, back] = [[0.03, 0.08, 0.13, 0.17, 0.2, 0.225, 0.245, 0.26, 0.27], 0.014];
        const edge = (z) => -0.018 + 0.032 * Math.max(0, (z - 0.17) / 0.1) ** 1.7; // it bends up to the point
        for (const n of [1, -1]) {
            const first = s.points.length / 13;
            for (const z of cuts) for (const [y, x] of [[edge(z), 0.0002], [back, 0.0024]]) { s.look(M.metal, z < 0.1 ? 0xa9adab : z < 0.15 ? 0x77504c : 0x5a0f0b); s.vert(x * n, y, z, n, -0.12, 0, z * 4, y * 4); }
            for (let i = 0; i < cuts.length - 1; i++) { const at = first + i * 2; s.faces.push(...(n > 0 ? [at, at + 1, at + 2, at + 1, at + 3, at + 2] : [at, at + 2, at + 1, at + 1, at + 2, at + 3])); }
        }
        s.look(M.metal, 0x6b3a36).box(-0.0024, back - 0.001, 0.03, 0.0024, back, 0.265);
        s.look(M.metal, 0x5b5a55).box(-0.008, -0.03, 0.018, 0.008, 0.028, 0.03).look(M.cloth, 0x2c1a12).box(-0.011, -0.014, -0.1, 0.011, 0.013, 0.018);
        return s;
    },
    map() { // an old plan of the floor that was folded once
        const s = new Shape();
        s.look(M.book, 0xd9c999).sheet([-0.16, 0.016, -0.12], [0.16, -0.012, 0], [0, 0, 0.24], [0, 1, 0]).sheet([0, 0.004, -0.12], [0.16, 0.014, 0], [0, 0, 0.24], [0, 1, 0]);
        s.look(M.cloth, 0x1c130d);
        for (const [x0, z0, x1, z1] of [[-0.14, -0.1, 0.14, -0.096], [-0.14, 0.096, 0.14, 0.1], [-0.14, -0.1, -0.136, 0.1], [0.136, -0.1, 0.14, 0.1], [-0.08, -0.1, -0.076, 0.03], [-0.08, 0.03, 0.02, 0.034], [0.04, -0.05, 0.044, 0.1], [0.04, -0.05, 0.1, -0.046]]) s.box(x0, 0.0185, z0, x1, 0.0195, z1);
        s.look(M.glow, 0x9a1610).box(0.08, 0.0195, 0.04, 0.11, 0.0205, 0.047).box(0.0915, 0.0195, 0.0285, 0.0985, 0.0205, 0.0585);
        return s;
    },
    exit() { // both leaves of the door, closed. It faces z.
        const s = new Shape();
        for (const x of [-0.82, 0.005]) s.look(M.metal, 0x6e1a14).box(x, 0, 0, x + 0.815, 2.17, 0.045).look(M.metal, 0x1a1c1c).box(x + 0.26, 1.3, 0.045, x + 0.55, 1.85, 0.048).look(M.metal, STEEL).box(x + 0.06, 0.98, 0.06, x + 0.75, 1.03, 0.1);
        s.look(M.metal, 0x231a18).box(-0.42, 2.36, 0, 0.42, 2.62, 0.09);
        return s;
    },
    exitSign() { const s = new Shape(); s.look(M.metal, 0x231a18).box(-0.42, 2.36, 0, 0.42, 2.62, 0.09); return s; }, // its letters are with the marks (stick)
    eyes() {
        const s = new Shape();
        for (const x of [-0.034, 0.034]) s.look(M.glow, 0xff2a1a).ball(x, 0, 0, 0.012, 0.009, 0.006, 8);
        return s;
    },
};


/* The sheet of blood, writings and signs: 4 by 4 pictures ----------------------------------------------------- */

export function paintMarks(seed) {
    const sheet = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    const pen = sheet.getContext('2d');
    const roll = dice(seed + 99);
    const red = (a = 1) => `rgb(${70 + roll() * 34} ${roll() * 8} ${roll() * 7} / ${a})`;
    const dot = (x, y, r) => { pen.beginPath(); pen.ellipse(x, y, r, r * roll.from(0.7, 1.1), roll() * 3, 0, 7); pen.fill(); };
    const on = (kind, draw) => {
        pen.save();
        pen.translate((kind % 4) * 256, Math.floor(kind / 4) * 256);
        pen.beginPath();
        pen.rect(2, 2, 252, 252);
        pen.clip();
        draw();
        pen.restore();
    };
    const drip = (x, y, long, w) => { pen.beginPath(); pen.moveTo(x - w, y); pen.quadraticCurveTo(x - w * 0.4, y + long * 0.5, x - w * 0.5, y + long); pen.arc(x, y + long, w * 0.6, Math.PI, 0, true); pen.quadraticCurveTo(x + w * 0.4, y + long * 0.5, x + w, y); pen.fill(); };
    const splash = (many, reach, x0 = 128, y0 = 128) => {
        for (let i = 0; i < many; i++) { const [a, far] = [roll() * 6.28, roll() ** 1.7 * reach]; pen.fillStyle = red(roll.from(0.75, 1)); dot(x0 + Math.cos(a) * far, y0 + Math.sin(a) * far, (1 - far / reach) * reach * 0.2 + roll() * 4 + 1); }
    };
    for (const kind of [0, 1, 2, 3]) on(kind, () => {
        splash(130, 105);
        for (let i = 0; i < 7; i++) { const a = roll() * 6.28; for (let k = 0; k < 9; k++) { pen.fillStyle = red(); dot(128 + Math.cos(a) * (45 + k * 9), 128 + Math.sin(a) * (45 + k * 9), 7 - k * 0.7); } }
    });
    on(4, () => { pen.fillStyle = red(0.95); pen.fillRect(0, 0, 256, 12); for (let i = 0; i < 22; i++) { pen.fillStyle = red(0.95); drip(roll() * 256, 0, roll() ** 1.6 * 215 + 14, roll.from(2, 9)); } });
    on(5, () => {
        for (const [x, y, turn] of [[78, 78, -0.2], [176, 100, 0.25]]) {
            pen.save(); pen.translate(x, y); pen.rotate(turn); pen.fillStyle = red(0.9);
            dot(0, 10, 23);
            [-0.95, -0.42, -0.08, 0.26, 0.6].forEach((a, i) => { for (let k = 0; k < 6; k++) dot(Math.sin(a) * (22 + k * (i ? 7.5 : 5)), 8 - Math.cos(a) * (22 + k * (i ? 7.5 : 5)), 6.2); });
            pen.globalAlpha = 0.7;
            for (let i = 0; i < 12; i++) drip(roll.from(-26, 26), 14, roll.from(40, 130), roll.from(1.5, 5));
            pen.restore();
        }
    });
    on(6, () => { for (let i = 0; i < 90; i++) { const x = roll.from(86, 170); pen.strokeStyle = red(roll.from(0.2, 0.6)); pen.lineWidth = roll.from(2, 9); pen.beginPath(); pen.moveTo(x, roll.from(8, 60)); pen.bezierCurveTo(x + 14, 90, x - 16, 170, x + roll.from(-8, 8), roll.from(180, 248)); pen.stroke(); } });
    const write = (lines, size) => {
        pen.textAlign = 'center';
        pen.font = `700 ${size}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`;
        lines.forEach((line, k) => {
            [...line].forEach((letter, i) => {
                const [x, y] = [128 + (i - (line.length - 1) / 2) * size * 0.66, 100 + k * size * 1.15 + roll.from(-5, 5)];
                pen.save(); pen.translate(x, y); pen.rotate(roll.from(-0.12, 0.12)); pen.fillStyle = red(); pen.strokeStyle = pen.fillStyle; pen.lineWidth = 3; pen.fillText(letter, 0, 0); pen.strokeText(letter, 0, 0); pen.restore();
                if (letter !== ' ' && roll() < 0.6) drip(x + roll.from(-8, 8), y - 4, roll.from(12, 70), 2);
            });
        });
    };
    on(7, () => write(['SHE', 'HEARS', 'YOU'], 50));
    on(8, () => write(['DO NOT', 'RUN'], 52));
    on(9, () => write(['LOOK', 'BEHIND', 'YOU'], 50));
    const plate = (paper, ink, draw) => { pen.fillStyle = paper; pen.fillRect(4, 4, 248, 248); pen.fillStyle = ink; pen.textAlign = 'center'; draw(); for (let i = 0; i < 60; i++) { pen.fillStyle = `rgb(50 34 18 / ${roll() * 0.16})`; dot(roll() * 256, roll() * 256, roll() * 34); } };
    const sign = (kind, big, small) => on(kind, () => { pen.beginPath(); pen.rect(4, 62, 248, 132); pen.clip(); plate('#33524d', '#d9d6c6', () => { pen.font = '700 54px Arial'; pen.fillText(big, 128, 132); pen.font = '700 24px Arial'; pen.fillText(small, 128, 170); }); });
    sign(10, 'WARD 3', 'Night shift only');
    on(11, () => plate('#cfc8b2', '#171412', () => ['E', 'F P', 'T O Z', 'L P E D', 'S H E I S', 'B E H I N D', 'Y O U'].forEach((row, i) => { const size = [58, 42, 32, 25, 20, 16, 13][i]; pen.font = `700 ${size}px Georgia`; pen.fillText(row, 128, [58, 100, 135, 164, 189, 210, 228][i]); })));
    sign(12, 'SURGERY', 'No way back');
    on(13, () => { for (let i = 0; i < 7; i++) { pen.save(); pen.translate(roll.from(60, 196), roll.from(60, 196)); pen.rotate(roll() * 6.3); pen.fillStyle = `rgb(${178 + roll() * 24} ${168 + roll() * 20} ${142 + roll() * 20})`; pen.fillRect(-26, -36, 52, 72); pen.fillStyle = 'rgb(40 34 28 / 60%)'; for (let k = 0; k < 8; k++) pen.fillRect(-20, -28 + k * 7, roll.from(18, 40), 1.6); pen.restore(); } });
    on(14, () => plate('#c4b894', '#2a1512', () => {
        pen.beginPath(); pen.ellipse(128, 108, 40, 54, 0, 0, 7); pen.fill();
        pen.fillStyle = '#c4b894'; pen.beginPath(); pen.ellipse(128, 114, 29, 41, 0, 0, 7); pen.fill(); pen.fillRect(92, 44, 72, 24);
        pen.fillStyle = '#7d120d'; pen.fillRect(123, 47, 10, 19); pen.fillRect(118, 52, 20, 9);
        for (const x of [116, 141]) { pen.beginPath(); pen.arc(x, 108, 6, 0, 7); pen.fill(); pen.fillRect(x - 1.5, 108, 3, 34); }
        pen.fillStyle = '#2a1512'; pen.fillRect(124, 126, 9, 48); pen.font = '700 31px Georgia'; pen.fillText('QUIET', 128, 212); pen.font = '700 15px Georgia'; pen.fillText('the nurse is listening', 128, 234);
    }));
    on(15, () => { pen.beginPath(); pen.rect(4, 66, 248, 124); pen.clip(); pen.fillStyle = '#3a0705'; pen.fillRect(0, 0, 256, 256); pen.fillStyle = '#ff5a48'; pen.textAlign = 'center'; pen.font = '700 92px Arial'; pen.fillText('EXIT', 128, 161); });
    dry(pen, roll);
    return sheet;
}

/* Blood that has dried: what was painted becomes one stain with a ragged edge, dark where it is thick, brown where it is thin, and with a dark rim */
function dry(pen, roll) {
    const many = 64;
    const table = Float32Array.from({ length: many * many }, () => roll());
    const cloud = (x, y) => {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const [s, t] = [x - i, y - j].map((k) => k * k * (3 - 2 * k));
        const at = (a, b) => table[((j + b) & 63) * many + ((i + a) & 63)];
        return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
    };
    const soft = Object.assign(document.createElement('canvas'), { width: 1024, height: 768 }).getContext('2d');
    soft.filter = 'blur(4px)';
    soft.drawImage(pen.canvas, 0, 0);
    const [round, sheet] = [soft.getImageData(0, 0, 1024, 768).data, pen.getImageData(0, 0, 1024, 768)];
    const { data } = sheet;
    const ease = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
    for (let y = 0; y < 768; y++) for (let x = 0; x < 1024; x++) {
        if ((y >> 8) * 4 + (x >> 8) > 9) continue; // only the blood
        const at = (y * 1024 + x) * 4;
        if (!round[at + 3]) continue;
        const [big, fine] = [cloud(x / 21, y / 21) * 0.65 + cloud(x / 9, y / 9 + 31) * 0.35, cloud(x / 3.1, y / 3.1 + 7)];
        const [here, near] = [data[at + 3] / 255, round[at + 3] / 255];
        const cover = Math.max(ease(0.4, 0.58, near + (fine - 0.5) * 0.3 + (big - 0.5) * 0.2), here * ease(0.12, 0.4, fine * 0.5 + near * 0.6));
        const thick = Math.min(Math.max((near - 0.45) * 1.7 + (big - 0.5) * 1.3, 0), 1);
        const rim = 1 - 0.45 * ease(0.3, 0.1, Math.abs(near - 0.62));
        data[at] = (92 - 46 * thick) * rim;
        data[at + 1] = (17 - 13 * thick) * rim;
        data[at + 2] = (11 - 8 * thick) * rim;
        data[at + 3] = 255 * cover * (0.8 + 0.2 * Math.max(thick, fine));
    }
    pen.putImageData(sheet, 0, 0);
}
