/* The old house that the whole maze is in: papered walls that peel, boards, beams, windows with the moon behind them, and what people left there.
   The walls, the doors and the furniture stand exactly where maze.js puts them, so nothing changes for whoever walks, hides or hunts here. Only the
   look does. Walls, floors and ceilings are flat: their boards, grooves and stains are painted once when the game loads (tiles in real.js). */

import { chestBody, chestLid } from './chest.js';
import { CELL, HIGH, THIN, GAP, WAYS, SIZES, dice } from './maze.js';
import { Shape } from './models.js';
import { H, TILES } from './real.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wave = (x, y, k) => Math.sin(x * 1.7 + k) * Math.cos(y * 2.3 + k * 1.7) * 0.5 + Math.sin(x * 4.1 - y * 3.3 + k * 2.9) * 0.3 + Math.sin(x * 9.7 + y * 7.9 + k * 4.3) * 0.2; // soft hills between -1 and 1


/* A bent surface: at(u, v) says where, and everything else follows. nu, nv: how many pieces. */
function skin(s, nu, nv, at, uv = (u, v) => [u, v], shade = () => 1, tint = null) {
    const w = nu + 1;
    const p = new Float64Array(w * (nv + 1) * 3);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.set(at(i / nu, j / nv), (j * w + i) * 3);
    const first = s.points.length / 13;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = (j * w + i) * 3;
        const [a, b, c, d] = [i ? k - 3 : k, i < nu ? k + 3 : k, j ? k - w * 3 : k, j < nv ? k + w * 3 : k]; // the ones next to it
        const [ax, ay, az, bx, by, bz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[d] - p[c], p[d + 1] - p[c + 1], p[d + 2] - p[c + 2]];
        const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        const long = Math.sqrt(x * x + y * y + z * z) || 1;
        if (tint) s.colour = tint(i / nu, j / nv).map((v) => Math.round(clamp(v) * 255));
        const on = uv(i / nu, j / nv);
        s.vert(p[k], p[k + 1], p[k + 2], x / long, y / long, z / long, on[0], on[1], shade(i / nu, j / nv));
        if (i && j) { const m = first + j * w + i; s.faces.push(m - w - 1, m - w, m - 1, m - w, m, m - 1); }
    }
    return s;
}

/* A piece of wood with soft edges. grain: the way it grew (0 x, 1 y, 2 z). */
function beam(s, lo, hi, grain, roll, { made = H.timber, soft = 0.006, colour = null } = {}) {
    const b = Math.min(soft, ...[0, 1, 2].map((r) => (hi[r] - lo[r]) * 0.35));
    const [k, v, light] = [Math.floor(roll() * 9), roll() * 3, colour ?? [255, 90 + roll() * 150, 0]];
    s.made = made; s.colour = light;
    const uv = (p, n) => {
        const other = [0, 1, 2].filter((r) => r !== n && r !== grain);
        const [along, across] = n === grain ? [p[other[0]], p[other[1]] - lo[other[1]]] : [p[grain], p[other[0]] - lo[other[0]] + n * 0.03];
        if (made === H.trim) return [along + v, across + k * 0.31];
        return [0.075 + (k + clamp(across / 0.21, 0, 0.88)) / 9, along / 2 + v]; // out of one board of the picture
    };
    const corner = (sx, sy, sz, n) => [0, 1, 2].map((r) => { const e = [sx, sy, sz][r]; const q = r === n ? 0 : b; return e > 0 ? hi[r] - q : lo[r] + q; });
    const put = (list, normals) => { // points with a normal of their own, seen from outside
        const at = list.map((p, i) => { const n = normals[i]; const m = [0, 0, 0]; m[n[0]] = n[1]; return s.vert(...p, ...m, ...uv(p, n[0])); });
        const m = normals.reduce((sum, n) => { sum[n[0]] += n[1]; return sum; }, [0, 0, 0]);
        const f = cross(add(list[1], list[0], -1), add(list[2], list[0], -1));
        const right = f[0] * m[0] + f[1] * m[1] + f[2] * m[2] > 0;
        for (let i = 2; i < at.length; i++) s.faces.push(...(right ? [at[0], at[i - 1], at[i]] : [at[0], at[i], at[i - 1]]));
    };
    for (let n = 0; n < 3; n++) for (const e of [-1, 1]) {
        const [p, q] = [(n + 1) % 3, (n + 2) % 3];
        const c = (a, z) => { const t = [0, 0, 0]; t[n] = e; t[p] = a; t[q] = z; return corner(...t, n); };
        put([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], Array(4).fill([n, e]));
        for (const g of [-1, 1]) { // the soft edge between this side and the next
            const t = (a, k_, on) => { const o = [0, 0, 0]; o[n] = e; o[p] = g; o[q] = a; return corner(...o, on); };
            put([t(-1, 0, n), t(1, 0, n), t(1, 0, p), t(-1, 0, p)], [[n, e], [n, e], [p, g], [p, g]]);
        }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) put([corner(x, y, z, 0), corner(x, y, z, 1), corner(x, y, z, 2)], [[0, x], [1, y], [2, z]]);
    return s;
}

/* Turned around a line that stands up: a knob, a bottle, a plate. line: [how wide, how high] from below. */
const turned = (s, line, sides = 14, colour = [255, 255, 255], made = s.made) => { s.made = made; s.colour = colour; return skin(s, sides, line.length - 1, (u, v) => { const [r, y] = line[Math.round(v * (line.length - 1))]; const a = -u * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, (u, v) => [u, v]); };

/* A door of the house: a frame of wood with panels in it, and a knob. It hangs like the other doors (models.js). look: 0 to 2, and 3 for the locked ones. */
export function houseDoor(look = 0) {
    const s = new Shape();
    const roll = dice(77 + look);
    const [long, high, thick] = [1.165, 2.07, 0.021];
    const wood = (x0, y0, x1, y1, grain, t = thick) => beam(s, [x0, y0, -t], [x1, y1, t], grain, roll, { made: H.trim, soft: 0.005, colour: [255, [200, 90, 150, 40][look], 0] });
    if (look === 2) { // boards next to each other, held by three others
        for (let i = 0; i < 7; i++) wood(0.012 + i * 0.1647, 0, 0.012 + (i + 1) * 0.1647 - 0.004, high, 1, 0.012 + 0.002 * roll());
        for (const y of [0.22, 1.02, 1.78]) wood(0.05, y, long - 0.04, y + 0.13, 0, 0.026);
    } else {
        wood(0.012, 0, 0.15, high, 1); wood(long - 0.138, 0, long, high, 1);
        for (const [a, b] of [[0, 0.24], [0.88, 1.06], [high - 0.15, high]]) wood(0.15, a, long - 0.138, b, 0);
        const sides = look === 1 ? [[0.15, long - 0.138]] : [[0.15, 0.53], [0.63, long - 0.138]];
        if (look !== 1) { wood(0.53, 0.24, 0.63, 0.88, 1); wood(0.53, 1.06, 0.63, high - 0.15, 1); }
        for (const [x0, x1] of sides) for (const [y0, y1] of [[0.24, 0.88], [1.06, high - 0.15]]) { wood(x0, y0, x1, y1, 1, 0.007); wood(x0 + 0.045, y0 + 0.045, x1 - 0.045, y1 - 0.045, 1, 0.014); }
    }
    for (const n of [1, -1]) {
        s.at(long - 0.07, 0.97, n * thick, 0, n * Math.PI / 2);
        turned(s, [[0.03, 0], [0.03, 0.004], [0.012, 0.008], [0.011, 0.03], [0.022, 0.037], [0.029, 0.05], [0.027, 0.063], [0.015, 0.071], [0, 0.073]], 16, [255, 255, 255], H.rust);
        s.move = null;
    }
    return s;
}

/* The locked chest (chest.js), or only its lid */
export function houseChest(lid = false) {
    const s = new Shape();
    const roll = dice(lid ? 33 : 31);
    const put = (made, soft, colour) => (lo, hi, grain, lean) => { if (lean) s.at(0, lean[0], lean[1], 0, lean[2]); beam(s, lo, hi, grain, roll, { made, soft, colour: colour?.() }); s.move = null; };
    const iron = put(H.rust, 0.002, () => [255, 255, 255]);
    (lid ? chestLid : chestBody)({ wood: put(H.timber, 0.004, () => [255, roll() * 36, 0]), iron: (lo, hi, lean) => iron(lo, hi, 0, lean), dark: (lo, hi) => { s.look(H.wire, 0x070504); s.box(...lo, ...hi); } });
    return s;
}

/* The way out: the front door, with two leaves and iron on them. It faces z. */
/* The fire that comes out of the gun: a star of thin sheets, and one across. It begins at 0 and points along z. */
export function houseShot() {
    const s = new Shape();
    s.made = H.shot;
    for (let k = 0; k < 3; k++) for (const n of [1, -1]) { const [c, d] = [Math.cos(k * Math.PI / 3), Math.sin(k * Math.PI / 3)]; s.sheet([-c, -d, -0.4], [2 * c, 2 * d, 0], [0, 0, 2.6], [-d * n, c * n, 0], undefined, undefined, (u, v) => [u * 2 - 1, v * 1.3 - 0.3]); }
    for (const n of [1, -1]) s.sheet([-0.7, -0.7, 0.05], [1.4, 0, 0], [0, 1.4, 0], [0, 0, n], undefined, undefined, (u, v) => [u * 2 - 1, v * 2 - 1]);
    return s;
}

export function houseExit() {
    const s = new Shape();
    const roll = dice(5);
    const wood = (x0, y0, x1, y1, grain, z0, z1, more = {}) => beam(s, [x0, y0, z0], [x1, y1, z1], grain, roll, { made: H.timber, soft: 0.006, ...more });
    for (const x of [-0.82, 0.005]) {
        for (let i = 0; i < 5; i++) wood(x + i * 0.163, 0, x + (i + 1) * 0.163 - 0.003, 2.17, 1, 0, 0.04 + 0.003 * roll());
        for (const y of [0.25, 1.75]) { s.made = H.rust; s.colour = [255, 255, 255]; beam(s, [x + 0.03, y, 0.04], [x + 0.78, y + 0.07, 0.052], 0, roll, { made: H.rust, soft: 0.003, colour: [255, 255, 255] }); }
        s.at(x < 0 ? x + 0.73 : x + 0.085, 1, 0.045, 0, Math.PI / 2);
        turned(s, [[0.034, 0], [0.034, 0.005], [0.014, 0.01], [0.012, 0.035], [0.026, 0.044], [0.034, 0.06], [0.031, 0.076], [0.016, 0.086], [0, 0.088]], 18, [255, 255, 255], H.rust);
        s.move = null;
    }
    return s;
}

const away = (d, r) => Math.exp(-Math.max(d, 0) / r);
const PART = 3; // so many cells of the corridors are one block. Every room is a block of its own.
const WINDOW = [0.56, 0.98, 1.24]; // half as wide, from how high, and how high
export const BULB = 2.2; // how high the bulbs hang
const [US, VS, FLOOR] = [[0, 0.09, 0.32, 0.9, 1.5, 2.1, 2.68, 2.91, 3], [0, 0.12, 0.5, 0.94, 1.5, 2.12, 2.6, HIGH], [0, 0.12, 0.45, 1, 1.5, 2, 2.55, 2.88, 3]];
const between = (list, a, b) => [a, ...list.filter((v) => v > a + 0.02 && v < b - 0.02), b];

/* Everything that stands still in the house, in blocks, and its windows. real: the shapes from the pack. */
/* shelf: puts something on every bookshelf. Only the library does (resources/js/library/shelves.js). */
export function makeHouse(maze, real, { shelf } = {}) {
    const { size, room, edge, at, id, middle, taken, inside } = maze;
    const roll = dice(maze.seed + 4242);
    let solid, soft, flat, props; // what is being built now. soft: thin things that you see from both sides
    const into = (block) => { ({ solid, soft, flat, props } = block); solid.move = soft.move = null; solid.cell = soft.cell = flat.cell = -1; };
    const prop = (name, x, y, z, turn = 0, size_ = [1, 1, 1]) => { const [c, s] = [Math.cos(turn), Math.sin(turn)]; props.push({ shape: real.props[name], home: new Float32Array([c * size_[0], 0, -s * size_[0], 0, 0, size_[1], 0, 0, s * size_[2], 0, c * size_[2], 0, x, y, z, 1]) }); };

    /* What belongs together */
    const blocks = new Map();
    const blockOf = (c) => {
        const [i, j] = at(c);
        const key = room[c] >= 0 ? `r${room[c]}` : `${Math.floor(i / PART)},${Math.floor(j / PART)}`;
        if (!blocks.has(key)) blocks.set(key, { room: room[c], cells: new Set(), flat: new Shape(), solid: new Shape(), soft: new Shape(), props: [] });
        blocks.get(key).cells.add(c);
        return blocks.get(key);
    };
    for (let c = 0; c < maze.cells; c++) blockOf(c);

    /* The walls: every straight piece of one side. u goes to the right for somebody who looks at it. */
    const walls = [];
    for (let way = 0; way < 4; way++) {
        const n = [-WAYS[way][0], 0, -WAYS[way][1]];
        const r = cross([-n[0], 0, -n[2]], [0, 1, 0]);
        const right = WAYS.findIndex(([a, b]) => a === r[0] && b === r[2]);
        const left = (right + 2) % 4;
        for (let c = 0; c < maze.cells; c++) {
            const [i, j] = at(c);
            const starts = !edge(i, j, way) ? false : edge(i, j, left) || !edge(i + WAYS[left][0], j + WAYS[left][1], way);
            if (!starts) continue;
            const spots = [];
            for (let [a, b] = [i, j]; ;) {
                const here = id(a, b);
                spots.push({ c: here, way, k: spots.length, mid: (spots.length + 0.5) * CELL, door: edge(a, b, way) === 2, taken: taken.has(`${here}:${way}`), marked: maze.marked?.has(`${here}:${way}`) });
                if (edge(a, b, right) || !edge(a + WAYS[right][0], b + WAYS[right][1], way)) break;
                [a, b] = [a + WAYS[right][0], b + WAYS[right][1]];
            }
            const long = spots.length * CELL;
            const [mx, mz] = middle(c);
            const o = [mx - n[0] * (CELL / 2 - THIN) - r[0] * CELL / 2, 0, mz - n[2] * (CELL / 2 - THIN) - r[2] * CELL / 2];
            const [la, lb] = at(spots.at(-1).c);
            const [shutL, shutR] = [edge(i, j, left) !== 0, edge(la, lb, right) !== 0]; // another wall stands there, or this one ends
            walls.push({ way, n, r, long, spots, room: room[c], from: shutL ? THIN : 0, to: shutR ? long - THIN : long, shutL, shutR, first: Math.floor(roll() * TILES.wall), holes: spots.filter((one) => one.door).map(({ mid }) => [mid - GAP, mid + GAP, 0, 2.12]),
                at: (u, h, out = 0) => [o[0] + r[0] * u + n[0] * out, h, o[2] + r[2] * u + n[2] * out] });
        }
    }

    /* Where the windows are: one in every room, and some in the corridors where you walk towards them */
    const windows = [];
    const free = (one) => !one.door && !one.taken && !one.marked;
    const opening = (wall, one) => {
        const [w, low, tall] = WINDOW;
        const { n, r } = wall;
        const way = unit(add(add([0, -0.62, 0], n, 1), r, roll() < 0.5 ? 0.42 : -0.42)); // the way its light goes
        const c = wall.at(one.mid, low + tall / 2);
        // Along its light everything is moved back into the opening of the window, and that is the picture for its shadows
        const d = way[0] * n[0] + way[2] * n[2];
        const row = (axis, half) => { const k = axis.reduce((sum, v, i) => sum + v * way[i], 0) / d; const q = axis.map((v, i) => (v - n[i] * k) / half); return [...q, -(q[0] * c[0] + q[1] * c[1] + q[2] * c[2])]; };
        const [x, y] = [row(r, w), row([0, 1, 0], tall / 2)];
        const z = [...n.map((v) => v / 2.6), -(n[0] * c[0] + n[2] * c[2]) / 2.6 - 0.98];
        wall.holes.push([one.mid - w, one.mid + w, low, low + tall]);
        one.window = true;
        windows.push({ wall, spot: one, cell: one.c, at: c, n, low: c.map((v, i) => (i === 1 ? -0.1 : v - 0.2 - 4.4 * Math.max(-n[i], 0) - 2.2 * Math.abs(r[i]))), high: c.map((v, i) => (i === 1 ? HIGH + 0.05 : v + 0.2 + 4.4 * Math.max(n[i], 0) + 2.2 * Math.abs(r[i]))), moon: { way, hue: [0.62, 0.86, 1.3], view: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1]) } });
    };
    maze.rooms.forEach((_, k) => { // as far as possible from the doors, so that you see it when you come in
        const mine = walls.filter((wall) => wall.room === k);
        const doors = mine.flatMap((wall) => wall.spots.filter((one) => one.door).map((one) => wall.at(one.mid, 0)));
        const best = mine.flatMap((wall) => wall.spots.filter(free).map((one) => { const p = wall.at(one.mid, 0); return { wall, one, far: Math.min(9, ...doors.map((q) => Math.hypot(p[0] - q[0], p[2] - q[2]))) }; })).sort((a, b) => b.far - a.far)[0];
        if (best) opening(best.wall, best.one);
    });
    const straight = (one) => { let [i, j] = at(one.c); let far = 0; const back = (one.way + 2) % 4; while (!edge(i, j, back) && far < 6) { [i, j] = [i + WAYS[back][0], j + WAYS[back][1]]; far++; } return far; };
    for (const { wall, one } of walls.filter((wall) => wall.room < 0).flatMap((wall) => wall.spots.filter(free).map((one) => ({ wall, one, good: straight(one) + roll() * 2.5 }))).sort((a, b) => b.good - a.good)) {
        if (windows.length > maze.cells / 13) break;
        const p = wall.at(one.mid, 1);
        if (!windows.some((other) => Math.hypot(other.at[0] - p[0], other.at[2] - p[2]) < 8.5)) opening(wall, one);
    }


    /* A window with a blind, curtains and a board over it. wall: which one. u: how far along it. */
    function window_(wall, u) {
        const [w, low, tall] = WINDOW;
        const bar = (u0, h0, u1, h1, in_, out, grain, soft_ = 0.006) => { const [p, q] = [wall.at(u0, h0, in_), wall.at(u1, h1, out)]; beam(solid, p.map((v, r) => Math.min(v, q[r])), p.map((v, r) => Math.max(v, q[r])), grain ? 1 : wall.way % 2 ? 0 : 2, roll, { made: H.trim, soft: soft_, colour: [255, 200, 0] }); };
        solid.made = H.glass; solid.colour = [255, 255, 255];
        skin(solid, 1, 1, (p, q) => wall.at(u - w + 2 * w * p, low + tall * q, -0.058));
        for (const [a, b] of [[-w - 0.09, -w + 0.004], [w - 0.004, w + 0.09]]) bar(u + a, low - 0.02, u + b, low + tall + 0.02, -0.06, 0.028, true, 0.009);
        bar(u - w - 0.12, low + tall, u + w + 0.12, low + tall + 0.11, -0.06, 0.036, false, 0.009);
        bar(u - w - 0.13, low - 0.045, u + w + 0.13, low, -0.06, 0.075, false, 0.01); // the sill
        bar(u - w - 0.08, low - 0.13, u + w + 0.08, low - 0.045, 0, 0.022, false);
        for (const [a, b] of [[-w, -w + 0.05], [w - 0.05, w], [-0.02, 0.02]]) bar(u + a, low, u + b, low + tall, -0.056, -0.022, true, 0.005);
        for (const h of [0, tall / 2 - 0.022, tall - 0.05]) bar(u - w, low + h, u + w, low + h + 0.045, -0.054, -0.02, false, 0.005);
        // A blind with slats of tin. Some are bent, some hang by one end, and some are gone.
        const many = 30;
        for (let i = 0; i < many; i++) {
            const some = roll();
            if (some < 0.1 || (i < 7 && some < 0.45)) continue;
            const [h, tip, drop, bent] = [low + 0.02 + (i / many) * (tall - 0.06), 0.62 + (roll() - 0.5) * 0.35, some > 0.93 ? 0.22 : (roll() - 0.5) * 0.012, some > 0.82 ? 0.03 : 0.002];
            soft.move = null; soft.made = H.slat; soft.colour = [255, 255, 255];
            skin(soft, 6, 2, (p, q) => { const a = (q - 0.5) * 0.036; return wall.at(u + (p - 0.5) * (w * 2 - 0.02), h - drop * p * (1 - 0.1 * p) - bent * Math.sin(p * 3.14) ** 6 + a * Math.sin(tip) + 0.003 * Math.sin(q * 3.14), 0.006 + a * Math.cos(tip)); }, (p, q) => [p * w * 2, q * 0.036 + i]);
        }
        bar(u - w + 0.005, low + tall - 0.035, u + w - 0.005, low + tall - 0.002, -0.018, 0.024, false, 0.004);
        solid.made = H.wire; solid.colour = [150, 142, 120];
        for (const k of [-0.36, 0.33]) solid.tube(wall.at(u + k, low + tall - 0.03, 0.026), wall.at(u + k + 0.01, low + 0.04, 0.022), 0.0014, 0.0014, 4);
        // Curtains that nobody drew for years, torn at the foot
        solid.made = H.rust; solid.colour = [255, 255, 255];
        const top = low + tall + 0.2;
        solid.tube(wall.at(u - w - 0.34, top, 0.085), wall.at(u + w + 0.34, top - 0.02, 0.085), 0.009, 0.009, 9);
        for (const k of [-w - 0.3, w + 0.3]) solid.tube(wall.at(u + k, top, 0), wall.at(u + k, top, 0.085), 0.007, 0.007, 7);
        for (const side of [-1, 1]) {
            const [wide, long, k] = [side < 0 ? 0.46 : 0.36, side < 0 ? 1.62 : 1.3, roll() * 9];
            soft.made = H.cloth;
            const rag = (p) => 0.07 * Math.abs(Math.sin(p * 23 + k)) + 0.1 * Math.abs(Math.sin(p * 9.1 + k * 2)) + 0.05 * Math.sin(p * 61) ** 2;
            skin(soft, 40, 11, (p, q) => {
                const d = 1 - q, fall = d * (long - rag(p)), full = 0.45 + 0.55 * ease(0, 0.5, d);
                const x = side * (w + 0.29) - side * p * wide * (0.62 + 0.38 * full + 0.06 * Math.sin(d * 5 + k)) - side * 0.05 * d;
                return wall.at(u + x, top + 0.012 - fall - (d < 0.02 ? 0 : 0.03 * Math.abs(Math.sin(p * 25))) * (1 - d) ** 4, 0.085 + (0.012 + 0.024 * full) * Math.sin(p * 31 + k + d * 1.3) + 0.012 * Math.sin(p * 12 + d * 4 + k) + 0.03 * d);
            }, (p, q) => [p * wide * 1.8 + k, q * long], (p, q) => 0.62 + 0.38 * Math.sin(p * 31 + k) ** 2, () => [0.74, 0.68, 0.52]);
        }
        // One board that somebody nailed over it
        solid.at(...wall.at(u, low + tall * 0.42, 0.062), Math.atan2(wall.n[0], wall.n[2]), 0, 0.34);
        beam(solid, [-w - 0.16, -0.075, -0.011], [w + 0.12, 0.075, 0.011], 0, roll);
        solid.move = null;
    }

    /* A piece of plaster that fell down */
    const chunk = (x, z, r) => { // a piece of plaster
        solid.at(x, r * 0.45, z, roll() * 6, roll() * 6, roll() * 6); solid.made = H.rubble; const [k, g] = [roll() * 9, 0.6 + roll() * 0.4];
        skin(solid, 7, 5, (p, q) => { const [a, b] = [-p * 6.2832, (q - 0.5) * Math.PI]; const f = r * (0.75 + 0.3 * Math.sin(a * 2 + k) * Math.cos(b * 3 + k) + 0.2 * Math.sin(a * 5 + k * 2) * Math.cos(b)); return [Math.cos(b) * Math.cos(a) * f, Math.sin(b) * f * 0.55, Math.cos(b) * Math.sin(a) * f * 0.8]; }, (p, q) => [p * r * 5 + k, q * r * 3], () => 0.8, () => [g, g, g]);
    };

    /* The furniture, each as large as what stood there before */
    const plank = (lo, hi, grain, more) => beam(solid, lo, hi, grain, roll, more);
    const paint = { made: H.trim, colour: [255, 200, 0], soft: 0.005 };
    const BUILD = {
        bed(t, at) {
            prop('bed', t.x, 0, t.z, t.turn + Math.PI / 2, [0.99, 0.95, 1.01]);
            const [k, top, half, wide] = [roll() * 9, 0.6, 0.93, 0.385];
            at(0, 0, 0);
            // The mattress: soft corners, hollow where somebody lay
            soft.move = solid.move; solid.made = H.sheet;
            const body = (p, q, lift) => { const [a, b] = [p * 2 * Math.PI, (q - 0.5) * Math.PI]; const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e; const [cx, cz, cy] = [pow(Math.cos(b), 0.22) * pow(Math.cos(a), 0.16), pow(Math.cos(b), 0.22) * pow(Math.sin(a), 0.2), pow(Math.sin(b), 0.3)];
                const up = cy > 0 ? 1 : 0.6; return [cx * half, lift + cy * 0.075 * up - (cy > 0.5 ? 0.028 * Math.exp(-((cx * 1.6) ** 2) - (cz * 1.9) ** 2) : 0) + 0.008 * wave(cx * 5, cz * 3, k), cz * wide + 0.006 * wave(cx * 6, cy * 3, k)]; };
            skin(solid, 32, 14, (p, q) => body(1 - p, q, top - 0.075), (p, q) => { const [x, , z] = body(1 - p, q, 0); return [x + k, z + q * 0.3]; }, (p, q) => 0.35 + 0.65 * ease(0.2, 0.75, q), () => [0.74, 0.7, 0.6]);
            // A blanket thrown back, hanging down at the front
            const fold = (x, z) => 0.016 * wave(x * 3.1, z * 2.2, k) + 0.013 * Math.sin(x * 11 + 3 * Math.sin(z * 5 + k)) * ease(-0.5, 0.4, z) + 0.022 * Math.exp(-(((x + 0.12 + 0.1 * Math.sin(z * 4)) / 0.07) ** 2));
            soft.made = H.sheet;
            skin(soft, 38, 26, (p, q) => {
                const [x, r] = [-0.16 + p * 1.05 + 0.05 * Math.sin(q * 6 + k), 0.36 - q * 1.06]; // r: over the mattress, and then down its front
                const edge = -0.40, over = Math.max(edge - r, 0), turn = Math.min(over / 0.05, Math.PI / 2);
                const z = over > 0 ? edge - 0.032 * Math.sin(turn) - 0.012 * Math.sin(x * 14 + k) * ease(0, 0.2, over) - 0.01 : r;
                return [x, top + 0.02 + fold(x, z) - (over > 0 ? 0.032 * (1 - Math.cos(turn)) + Math.max(over - 0.079, 0) : 0) + (r > 0.33 ? -0.02 : 0), -z];
            }, (p, q) => [p * 1.1 + 3, q * 1.1 + k], (p, q) => 0.75 + 0.25 * Math.sin(p * 9 + q * 7), () => [0.44, 0.42, 0.36]);
            // A pillow, flat and stained
            const pillow = (p, q) => { const [x, z] = [(p - 0.5) * 2, (q - 0.5) * 2]; const [ex, ez] = [Math.sin(x * 1.45) / Math.sin(1.45), Math.sin(z * 1.45) / Math.sin(1.45)]; const full = Math.max((1 - x ** 6) * (1 - z ** 6), 0) ** 0.6; return [ex, ez, full]; };
            for (const n of [1, -1]) skin(solid, 14, 14, (p, q) => { const [x, z, full] = pillow(p, n > 0 ? 1 - q : q); return [-0.7 + x * 0.17 * (1 - 0.06 * z * z) + 0.02 * z, top + 0.052 + n * full * 0.06 - 0.03 * full * Math.exp(-((x * 1.8) ** 2) - (z * 1.6) ** 2) * n + 0.006 * wave(x * 5, z * 4, k), 0.03 + z * 0.27 * (1 - 0.06 * x * x)]; }, (p, q) => [p * 0.4 + 7 + n, q * 0.6], (p, q) => 0.55 + 0.45 * Math.min(1, 4 * Math.min(p, 1 - p, q, 1 - q) + (n > 0 ? 0.4 : 0)), () => [0.78, 0.74, 0.64]);
        },
        cabinet(t, at) {
            prop('nightstand', t.x, 0, t.z, t.turn, [0.98, 0.78 / 0.62, 0.86]);
            if (maze.loot.some((one) => Math.hypot(one.x - t.x, one.z - t.z) < 0.2)) return;
            at(0.17, 0.78, -0.1);
            const [x, y, z] = [solid.move[3], solid.move[7], solid.move[11]];
            prop('candlestick', x, y, z, roll() * 6, [0.62, 0.62, 0.62]);
            solid.at(x, y + 0.13, z);
            turned(solid, [[0.0112, 0], [0.0118, 0.02], [0.0108, 0.05], [0.0112, 0.058], [0.0086, 0.06], [0.003, 0.057], [0, 0.057]], 14, [255, 255, 255], H.wax);
            solid.at(x, y + 0.187, z);
            turned(solid, [[0.0008, 0], [0.0008, 0.008], [0, 0.0085]], 5, [20, 16, 14], H.wire);
            turned(solid, [[0, 0.004], [0.0038, 0.008], [0.0052, 0.014], [0.0042, 0.024], [0.0018, 0.036], [0, 0.044]], 10, [255, 255, 255], H.flame);
        },
        stool(t) { prop('chair', t.x, 0, t.z, t.turn, [0.9, 0.56 / 0.47, 0.72]); },
        locker(t, at) { // a wardrobe with two doors, as large as the locker was
            at(0, 0, 0);
            plank([-0.4, 0.09, -0.3], [-0.375, 1.86, 0.27], 1, paint); plank([0.375, 0.09, -0.3], [0.4, 1.86, 0.27], 1, paint); plank([-0.375, 0.1, -0.3], [0.375, 1.86, -0.285], 1); plank([-0.4, 0.06, -0.3], [0.4, 0.13, 0.285], 0, paint);
            plank([-0.41, 1.85, -0.31], [0.41, 1.885, 0.31], 0, paint); plank([-0.4, 1.885, -0.3], [0.4, 1.915, 0.295], 0, paint); plank([-0.41, 1.915, -0.31], [0.41, 1.95, 0.31], 0, { ...paint, soft: 0.012 });
            for (const x of [-0.36, 0.36]) for (const z of [-0.26, 0.24]) plank([x - 0.03, 0, z - 0.03], [x + 0.03, 0.07, z + 0.03], 1, { ...paint, soft: 0.012 });
            for (const [a, b] of [[-0.374, -0.002], [0.002, 0.374]]) {
                const [f, g] = [0.268, 0.29];
                plank([a, 0.135, f], [a + 0.065, 1.845, g], 1, paint); plank([b - 0.065, 0.135, f], [b, 1.845, g], 1, paint);
                for (const [h0, h1] of [[0.135, 0.235], [0.86, 0.94], [1.755, 1.845]]) plank([a + 0.065, h0, f], [b - 0.065, h1, g], 0, paint);
                for (const [h0, h1] of [[0.235, 0.86], [0.94, 1.755]]) { plank([a + 0.065, h0, f], [b - 0.065, h1, f + 0.008], 1, paint); plank([a + 0.09, h0 + 0.03, f + 0.006], [b - 0.09, h1 - 0.03, f + 0.0165], 1, { ...paint, soft: 0.01 }); }
            }
            for (const x of [-0.034, 0.034]) { at(x, 0.98, 0.29, 0, Math.PI / 2); turned(solid, [[0.012, 0], [0.007, 0.005], [0.007, 0.012], [0.014, 0.018], [0.015, 0.026], [0.009, 0.032], [0, 0.033]], 14, [255, 255, 255], H.rust); }
        },
        shelf(t, at) { prop('bookshelf', t.x, 0, t.z, t.turn, [0.79, 0.87, 0.68]); shelf?.({ solid, at, roll }); },
        monitor(t) { prop('nightstand', t.x, 0, t.z, t.turn, [0.96, 0.95, 0.96]); prop('television', t.x, 0.59, t.z, t.turn, [0.82, 0.82, 0.82]); },
        wheelchair(t) { prop('wheelchair', t.x, 0, t.z, t.turn, [0.81, 0.86, 0.8]); },
        seats(t, at) { for (const x of [-0.5, 0.02, 0.52]) { at(x, 0, 0); prop('chair', solid.move[3], 0, solid.move[11], t.turn + (roll() - 0.5) * 0.7, [1, 1, 1]); } },
        trolley(t, at) { at(-0.18, 0, 0); prop('chair', solid.move[3], 0, solid.move[11], t.turn + (roll() - 0.5) * 0.4, [1, 0.94, 0.86]); at(0.22, 0, 0); prop('trashbag', solid.move[3], 0, solid.move[11], roll() * 6, [0.7, 0.8, 0.7]); },
        bin(t) { prop('trashbag', t.x, 0, t.z, roll() * 6, [0.8, 1.05, 0.8]); },
        sink(t, at) { for (const [x, k] of [[-0.15, 1], [0.17, 0.75]]) { at(x, 0, 0); prop('trashbag', solid.move[3], 0, solid.move[11], roll() * 6, [0.66 * k, 0.86 * k, 0.8 * k]); } },
        desk(t, at) { // a table of old boards, and a chair pushed under it
            at(0, 0, 0);
            for (let i = 0; i < 4; i++) plank([-0.7, 0.728 + roll() * 0.003, -0.32 + i * 0.16], [0.7, 0.758, -0.163 + i * 0.16], 0);
            for (const x of [-0.63, 0.57]) for (const z of [-0.28, 0.22]) plank([x, 0, z], [x + 0.06, 0.73, z + 0.06], 1);
            plank([-0.57, 0.63, -0.265], [0.57, 0.73, -0.24], 0); plank([-0.57, 0.63, 0.24], [0.57, 0.73, 0.265], 0); for (const x of [-0.615, 0.585]) plank([x, 0.63, -0.22], [x + 0.025, 0.73, 0.22], 2);
            const dish = [[0, 0.004], [0.045, 0.004], [0.05, 0], [0.056, 0.002], [0.075, 0.012], [0.1, 0.02], [0.101, 0.022], [0.075, 0.016], [0.056, 0.007], [0, 0.007]].reverse();
            for (const [x, z, y, lean] of [[-0.32, 0.1, 0.76, 0], [-0.31, 0.11, 0.774, 0.05], [0.1, -0.12, 0.76, 0]]) { at(x, y, z, 0, lean); turned(solid, dish.slice().reverse(), 24, [255, 255, 255], H.china); }
            for (const [x, z, c] of [[0.42, -0.14, [90, 120, 70]], [0.5, -0.05, [130, 86, 44]]]) { at(x, 0.76, z); turned(solid, [[0.03, 0], [0.035, 0.004], [0.036, 0.13], [0.031, 0.16], [0.014, 0.19], [0.012, 0.235], [0.015, 0.238], [0.015, 0.247], [0.011, 0.248]], 18, c, H.bottle); }
        },
        stand(t, at) { for (const [x, turn, lean] of [[-0.1, 0.2, -0.13], [0.02, -0.3, -0.1], [0.12, 0.1, -0.15]]) { at(x, 0, 0.1, turn, lean); plank([-0.055, 0, -0.012], [0.055, 1.6 + 0.25 * roll(), 0.012], 1); } },
    };

    /* A flat piece whose picture is a tile (real.js). us, vs: where it is cut, so that corners can be darker. */
    const pane = (made, us, vs, where, n, uv, shade, tint) => {
        const [first, w] = [flat.points.length / 13, us.length];
        flat.made = made;
        for (const v of vs) for (const u of us) { flat.colour = tint(u, v).map((t) => Math.round(clamp(t) * 255)); flat.vert(...where(u, v), ...n, ...uv(u, v), clamp(shade(u, v), 0.12)); }
        const [p, q, r] = [where(us[0], vs[0]), where(us[1], vs[0]), where(us[0], vs[1])];
        const f = cross(add(q, p, -1), add(r, p, -1));
        const front = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] > 0;
        for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = first + j * w + i; flat.faces.push(...(front ? [a, a + 1, a + w, a + 1, a + w + 1, a + w] : [a, a + w, a + 1, a + 1, a + w, a + w + 1])); }
    };
    const spill = new Map(); // where it is wet: water that came in through a window or the ceiling
    const wetter = (x, z, r, k) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const key = `${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`; if (!spill.has(key)) spill.set(key, []); spill.get(key).push([x, z, r, k]); } };
    for (const { at: [x, , z], n } of windows) wetter(x + n[0] * 0.3, z + n[2] * 0.3, 0.8, 0.75);
    const leaks = [];
    for (let c = 0; c < maze.cells; c++) if (roll() < 0.24) { const [x, z] = middle(c); const one = [x + (roll() - 0.5) * 1.8, z + (roll() - 0.5) * 1.8, 0.75 + roll() * 0.6, 0.65 + roll() * 0.35]; wetter(...one); leaks.push({ c, x: one[0], z: one[1] }); }
    const wetAt = (x, z) => Math.min((spill.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).reduce((sum, [a, b, r, k]) => sum + k * ease(r, r * 0.15, Math.hypot(x - a, z - b)), 0), 1);

    /* Walls ------------------------------------------------------------------------------------------------------- */
    const RAIL = 0.94; // how high the boards on the lower half go
    const SKIRT = [[0, 0.165], [0.02, 0.165], [0.029, 0.135], [0.024, 0.128], [0.027, 0.012], [0.034, 0]];
    const TOPS = [[0, 0.03], [0.03, 0.03], [0.043, 0.01], [0.034, 0], [0.02, -0.034], [0.012, -0.04]];
    const CROWN = [[0.085, 0], [0.085, -0.014], [0.052, -0.04], [0.02, -0.078], [0.02, -0.092], [0, -0.1]];
    for (const wall of walls) for (const one of wall.spots) {
        into(blockOf(one.c));
        flat.cell = solid.cell = soft.cell = one.c;
        const from = one.k * CELL;
        const [lo, hi] = [Math.max(from, wall.from), Math.min(from + CELL, wall.to)];
        const hole = wall.holes.find(([a, b]) => a > from - 0.01 && b < from + CELL + 0.01);
        const ends = (u, r) => (wall.shutL ? away(u - THIN, r) : 0) + (wall.shutR ? away(wall.long - THIN - u, r) : 0);
        const drip = roll() < 0.4 ? { u: from + roll() * CELL, r: 0.4 + roll() * 0.8, k: 0.45 + roll() * 0.5 } : null;
        const wet = (u, h) => (drip ? drip.k * ease(drip.r * 1.4, 0.1, Math.hypot(u - drip.u, (HIGH - h) * 0.45)) : 0) + 0.2 * ends(u, 0.3) + (one.window ? 0.55 * ease(0.9, 0.2, Math.hypot(u - one.mid, h - WINDOW[1] + 0.2)) : 0);
        for (const [a, b, low, high] of hole ? [[lo, hole[0], 0, HIGH], [hole[1], hi, 0, HIGH], [hole[0], hole[1], hole[3], HIGH], ...(hole[2] ? [[hole[0], hole[1], 0, hole[2]]] : [])] : [[lo, hi, 0, HIGH]]) {
            if (b - a < 0.01) continue;
            pane((wall.first + one.k) % TILES.wall, between(US.map((u) => u + from), a, b), between(VS, low, high), (u, h) => wall.at(u, h), wall.n, (u, h) => [(u - from) / CELL, h / HIGH],
                (u, h) => 1 - 0.5 * ends(u, 0.18) - 0.42 * away(h, 0.2) - 0.42 * away(HIGH - h, 0.16), (u, h) => [1, 0, wet(u, h)]);
        }
        /* A line of trim along the wall. line: [out, up] from above to below. */
        const mould = (a, b, h, line) => {
            if (b - a < 0.02) return;
            solid.move = null; solid.made = H.trim; solid.colour = [255, 200, 0];
            for (let k = 1; k < line.length; k++) {
                const [p, q] = [line[k - 1], line[k]];
                skin(solid, 3, 1, (u, t) => wall.at(a + (b - a) * [0, 0.12, 0.88, 1][Math.round(u * 3)], h + q[1] + (p[1] - q[1]) * t, q[0] + (p[0] - q[0]) * t), (u, t) => [a + (b - a) * [0, 0.12, 0.88, 1][Math.round(u * 3)] + wall.first * 1.7 + h, k * 0.05 + t * 0.045], (u) => clamp(1 - 0.45 * ends(a + (b - a) * [0, 0.12, 0.88, 1][Math.round(u * 3)], 0.14), 0.1));
            }
        };
        const runs = one.door ? [[lo, hole[0] - 0.1], [hole[1] + 0.1, hi]] : [[lo, hi]];
        for (const [a, b] of runs) mould(a, b, 0, SKIRT);
        for (const [a, b] of one.window ? [[lo, hole[0] - 0.09], [hole[1] + 0.09, hi]] : runs) mould(a, b, RAIL, TOPS);
        mould(lo, hi, HIGH, CROWN);
        if (one.window) { window_(wall, one.mid); continue; }
        // Strips of paper that hang from the wall
        if (one.door || roll() > 0.4) continue;
        for (let k = 0, u0 = from + 0.6 + roll() * 1.8; k < 2; k++) {
            const [u, top, long, wide, bend] = [clamp(u0 + (roll() - 0.5) * 0.8, lo + 0.3, hi - 0.3), 1.6 + roll() * 0.95, 0.2 + 0.34 * roll(), 0.1 + 0.15 * roll(), 0.5 + roll() ** 2 * 2.6];
            soft.move = null; soft.made = H.curl; soft.colour = [255, 255, 255];
            skin(soft, 4, 10, (p, q) => { let [y, out] = [top, 0.003]; for (let i = 0; i < 16; i++) { const e = (i + 0.5) / 16 * (1 - q), a = bend * ease(0.25, 1.1, e) * (1 + 0.25 * (p - 0.5)); y -= Math.cos(a) * long * (1 - q) / 16; out += Math.sin(a) * long * (1 - q) / 16; } return wall.at(u + (p - 0.5) * wide * (0.75 + 0.25 * Math.sin(q * 6 + k * 2)) + 0.012 * Math.sin(q * 11 + p * 3), y - 0.02 * Math.sin(p * 17 + k) * (1 - q), out + 0.004 * Math.sin(p * 9) * (1 - q)); }, (p, q) => [u + (p - 0.5) * wide, top - (1 - q) * long], (p, q) => 0.55 + 0.45 * (1 - q));
        }
    }

    /* The posts where a wall ends or turns, and the frames around the doors ------------------------------------------- */
    const stands = (i, j, way) => inside(i, j) && edge(i, j, way) !== 0;
    for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
        const [e, s, w, n] = [stands(i, j, 3) || stands(i, j - 1, 1), stands(i, j, 2) || stands(i - 1, j, 0), stands(i - 1, j, 3) || stands(i - 1, j - 1, 1), stands(i, j - 1, 2) || stands(i - 1, j - 1, 0)];
        const many = e + s + w + n;
        if (!many || many > 2 || (e && w) || (n && s)) continue;
        const side = [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]].filter(([a, b]) => inside(a, b));
        const out = side.find(([a, b]) => (a < i) === e && (b < j) === s) ?? side[0]; // the cell that sees most of it
        into(blockOf(id(...out)));
        solid.at(i * CELL, 0, j * CELL);
        const [r, t] = [THIN + 0.044, THIN + 0.09];
        plank([-r, 0, -r], [r, HIGH - 0.09, r], 1, { ...paint, soft: 0.012 });
        plank([-t, HIGH - 0.1, -t], [t, HIGH, t], 0, { ...paint, soft: 0.02 });
        plank([-r - 0.012, 0, -r - 0.012], [r + 0.012, 0.17, r + 0.012], 0, { ...paint, soft: 0.01 });
    }
    for (const { x, z, along, door } of maze.walls) {
        if (!door) continue;
        const [mx, mz] = along ? [x + CELL / 2, z] : [x, z + CELL / 2];
        into(blockOf(maze.cellAt(mx - 0.1, mz - 0.1)));
        solid.at(mx, 0, mz, along ? 0 : Math.PI / 2);
        const [d, more] = [THIN + 0.045, { ...paint, soft: 0.009 }];
        plank([-GAP - 0.1, 0, -d], [-GAP + 0.002, 2.12, d], 1, more);
        plank([GAP - 0.002, 0, -d], [GAP + 0.1, 2.12, d], 1, more);
        plank([-GAP - 0.13, 2.095, -d - 0.006], [GAP + 0.13, 2.22, d + 0.006], 0, more);
        plank([-GAP, -0.02, -THIN - 0.01], [GAP, 0.009, THIN + 0.01], 0);
    }

    /* Floors and ceilings, and the beams under them ------------------------------------------------------------------- */
    const under = new Map(maze.things.map((one) => [one, SIZES[one.kind] ?? [0.5, 0.5]]));
    for (let c = 0; c < maze.cells; c++) {
        const [i, j] = at(c);
        const [x0, z0] = [i * CELL, j * CELL];
        into(blockOf(c));
        flat.cell = solid.cell = c;
        const place = maze.rooms[room[c]];
        const alongX = !place || place.w >= place.h; // which way the boards run
        const shut = [0, 1, 2, 3].map((way) => edge(i, j, way) !== 0);
        const mine = [...under].filter(([one]) => one.cell === c);
        const near = (x, z, r) => (shut[0] ? away(CELL - THIN - x, r) : 0) + (shut[2] ? away(x - THIN, r) : 0) + (shut[1] ? away(CELL - THIN - z, r) : 0) + (shut[3] ? away(z - THIN, r) : 0);
        const foot = (x, z) => mine.reduce((sum, [one, [w, d]]) => { const [a, b] = Math.abs(Math.sin(one.turn)) > 0.7 ? [d, w] : [w, d]; return sum + 0.62 * ease(0.32, -0.08, Math.max(Math.abs(x0 + x - one.x) - a / 2, Math.abs(z0 + z - one.z) - b / 2)); }, 0);
        const [a, b] = alongX ? [i, j] : [j, i];
        for (const [first, y, dark] of [[TILES.wall, 0, foot], [TILES.wall + TILES.floor, HIGH, () => 0]]) {
            pane(first + (a % 2) + (b % 2) * 2, FLOOR, FLOOR, (u, v) => [x0 + u, y, z0 + v], [0, y ? -1 : 1, 0], alongX ? (u, v) => [u / CELL, v / CELL] : (u, v) => [v / CELL, u / CELL],
                (u, v) => 1 - 0.45 * near(u, v, 0.18) - dark(u, v), (u, v) => [1, 0, wetAt(clamp(x0 + u, x0 + 0.01, x0 + 2.99), clamp(z0 + v, z0 + 0.01, z0 + 2.99))]);
        }
        solid.move = null;
        if (maze.trap?.cell === c) continue;
        const beams = place ? (alongX ? [0] : [1]) : shut[1] && shut[3] ? [0] : shut[0] && shut[2] ? [1] : []; // across a corridor, or over the short side of a room
        for (const way of beams) for (const off of [0.75, 2.25]) {
            const [p, d] = [off + (roll() - 0.5) * 0.1, 0.1 + 0.012 * roll()];
            beam(solid, way ? [x0, HIGH - d, z0 + p - 0.055] : [x0 + p - 0.055, HIGH - d, z0], way ? [x0 + CELL, HIGH + 0.01, z0 + p + 0.055] : [x0 + p + 0.055, HIGH + 0.01, z0 + CELL], way ? 0 : 2, roll, { soft: 0.012 });
        }
    }

    /* The bulbs on their wires. A dead one is dark, or only the socket is left. ------------------------------------------ */
    maze.lamps.forEach((lamp, k) => {
        into(blockOf(lamp.cell));
        const { x, z, state } = lamp;
        solid.made = H.wire; solid.colour = [70, 62, 52];
        solid.path([[x, HIGH - 0.01, z], [x + 0.006, 2.5, z - 0.004], [x, BULB + 0.13, z]], 0.0035);
        solid.at(x, HIGH - 0.03, z);
        turned(solid, [[0.018, 0], [0.045, 0.012], [0.05, 0.03]], 14, [70, 60, 50], H.wire);
        solid.at(x, BULB + 0.055, z);
        turned(solid, [[0.016, 0], [0.021, 0.004], [0.021, 0.03], [0.017, 0.042], [0.013, 0.07], [0.005, 0.08], [0, 0.081]], 14, [82, 58, 40], H.wire);
        if (state === 'dead' && roll() < 0.4) return;
        if (state !== 'dead') solid.cell = -2 - k; // it shines with its own light
        solid.at(x, BULB, z);
        turned(solid, [[0, -0.047], [0.011, -0.045], [0.022, -0.038], [0.029, -0.024], [0.031, -0.008], [0.028, 0.012], [0.02, 0.032], [0.0145, 0.046], [0.0135, 0.06]], 16, state === 'dead' ? [60, 52, 40] : [255, 255, 255], state === 'dead' ? H.bottle : H.bulb);
        solid.cell = -1;
    });

    /* What stands here ------------------------------------------------------------------------------------------------ */
    for (const thing of maze.things) {
        into(blockOf(thing.cell));
        solid.cell = soft.cell = thing.cell;
        const [c, s] = [Math.cos(thing.turn), Math.sin(thing.turn)];
        BUILD[thing.kind]?.(thing, (x, y, z, turn = 0, lean = 0, tip = 0) => solid.at(thing.x + x * c + z * s, y, thing.z - x * s + z * c, thing.turn + turn, lean, tip));
    }

    /* Pictures on the walls ------------------------------------------------------------------------------------------- */
    const TALL = ['locker', 'shelf', 'stand', 'monitor'];
    for (const wall of walls) for (const one of wall.spots) {
        if (one.door || one.window || one.marked || roll() > (wall.room < 0 ? 0.34 : 0.6)) continue;
        if (one.taken && maze.things.some((t) => t.cell === one.c && t.way === one.way && TALL.includes(t.kind))) continue;
        into(blockOf(one.c));
        solid.cell = one.c;
        for (let k = 0; k < (roll() < 0.35 ? 2 : 1); k++) {
            const [u, h, big, tip, pic] = [one.mid + (k ? 0.62 : -0.25) + (roll() - 0.5) * 0.4, 1.62 + (roll() - 0.5) * 0.22, 0.6 + roll() * 0.28, (roll() - 0.5) * 0.16, Math.floor(roll() * 4)];
            const turn = Math.atan2(wall.n[0], wall.n[2]);
            const [x, y, z] = wall.at(u, h, 0.004);
            const [c, s, C, S] = [Math.cos(turn), Math.sin(turn), Math.cos(tip), Math.sin(tip)];
            props.push({ shape: real.props.frame, home: new Float32Array([c * C * big, S * big, -s * C * big, 0, -c * S * big, C * big, s * S * big, 0, s * big, 0, c * big, 0, x, y, z, 1]) });
            solid.at(x, y, z, turn, 0, tip);
            solid.look(H.art, 0xffffff).sheet([-0.257 * big, -0.381 * big, 0.0077 * big], [0.514 * big, 0, 0], [0, 0.762 * big, 0], [0, 0, 1], [0, 1], [0, 1], (p, q) => [(pic % 2) * 0.5 + 0.004 + p * 0.492, (pic >> 1) * 0.5 + 0.004 + (1 - q) * 0.492]);
        }
    }

    /* Rugs, and what lies around: plaster under the holes, letters, bottles and broken boards ------------------------------ */
    maze.rugs = []; // for fall.js: the blood lies on top of them
    const rug = (x, z, turn, [long, wide]) => {
        maze.rugs.push([x, z]);
        soft.at(x, 0, z, turn); soft.made = H.rug;
        const k = roll() * 9;
        skin(soft, 30, 16, (p, q) => { const [a, b] = [(p - 0.5) * long, (0.5 - q) * wide]; const fold = 0.034 * Math.exp(-(((a - 0.35 - b * 0.5) / 0.06) ** 2)) * ease(-0.2, 0.5, b) + 0.02 * Math.exp(-(((a + 0.6 + b * 0.3) / 0.05) ** 2)) * ease(0.4, -0.3, b); return [a, 0.013 + fold + 0.003 * wave(a * 4, b * 5, k) - 0.006 * ease(0.47, 0.5, Math.max(Math.abs(p - 0.5), Math.abs(q - 0.5))), b + 0.02 * wave(a * 2, b, k)]; }, (p, q) => [p * 2.3, q * 1.5]);
        soft.move = null;
    };
    maze.rooms.forEach(({ x, y, w, h }, k) => {
        if (roll() > 0.75) return;
        into(blocks.get(`r${k}`));
        soft.cell = id(x + (w >> 1), y + (h >> 1));
        rug((x + w / 2) * CELL + (roll() - 0.5) * 0.8, (y + h / 2) * CELL + (roll() - 0.5) * 0.6, (roll() - 0.5) * 0.6 + (w >= h ? 0 : Math.PI / 2), [2.3, 1.5]);
    });
    const filled = new Set(maze.things.map((one) => one.cell));
    for (let c = 0; c < maze.cells; c++) {
        const [i, j] = at(c);
        const [mx, mz] = middle(c);
        into(blockOf(c));
        solid.cell = soft.cell = c;
        const shut = [0, 1, 2, 3].map((way) => edge(i, j, way) !== 0);
        const free = (x, z, r) => maze.things.every((one) => one.cell !== c || Math.hypot(one.x - x, one.z - z) > r + 0.45) && !maze.loot.some((one) => one.kind === 'block' && Math.hypot(one.x - x, one.z - z) < r + 0.14);
        const spot = () => [mx + (roll() - 0.5) * 2.5, mz + (roll() - 0.5) * 2.5];
        if (room[c] < 0 && !filled.has(c) && roll() < 0.16 && shut[0] !== shut[1]) rug(mx, mz, (roll() - 0.5) * 0.2 + (shut[0] ? Math.PI / 2 : 0), [2.3, 1.05]);
        const pile = leaks.find((one) => one.c === c);
        for (let k = 0, many = pile ? 11 : roll() < 0.45 ? 4 : 0, [x0, z0] = pile ? [pile.x, pile.z] : spot(); k < many; k++) { const [a, d] = [roll() * 6.28, roll() ** 1.6 * 0.8]; const p = [clamp(x0 + Math.cos(a) * d, mx - 1.36, mx + 1.36), clamp(z0 + Math.sin(a) * d, mz - 1.36, mz + 1.36)]; chunk(...p, 0.01 + 0.05 * roll() ** 3 + 0.012 * roll()); }
        for (let k = Math.floor(roll() * 3); k > 0; k--) { // letters, a newspaper
            const [[x, z], w, t] = [spot(), 0.07 + roll() * 0.11, roll() * 9];
            if (!free(x, z, 0.1)) continue;
            soft.at(x, 0, z, roll() * 6); soft.made = H.rubble; const g = 0.7 + roll() * 0.3;
            skin(soft, 4, 4, (p, q) => [(p - 0.5) * w * 1.4 * (1 - 0.04 * Math.sin(q * 9)), 0.009 + 0.02 * Math.max(p - 0.6, 0) ** 1.5 * w * 40 * (t > 4 ? 1 : 0.2) + 0.004 * (1 + Math.sin(p * 7 + q * 4 + t)), (0.5 - q) * w * 2], (p, q) => [p * w + t, q * w], () => 0.95, () => [g, g * 0.95, g * 0.8]);
        }
        soft.move = null;
        if (roll() < 0.12) { const [x, z] = spot(); const lies = roll() < 0.6; if (free(x, z, 0.15)) { solid.at(x, lies ? 0.045 : 0.004, z, roll() * 6, lies ? Math.PI / 2 : 0); turned(solid, [[0.03, 0], [0.035, 0.004], [0.036, 0.13], [0.031, 0.16], [0.014, 0.19], [0.012, 0.235], [0.015, 0.238], [0.015, 0.247], [0.011, 0.248]], 14, [[90, 120, 70], [130, 86, 44], [150, 150, 140]][Math.floor(roll() * 3)], H.bottle); } }
        if (roll() < 0.12) { const [x, z] = spot(); if (free(x, z, 0.4)) { solid.at(x, 0.014, z, roll() * 6, 0, (roll() - 0.5) * 0.03); beam(solid, [-0.3 - 0.3 * roll(), 0, -0.05], [0.4, 0.02, 0.05], 0, roll); } }
        solid.move = null;
        if (pile && roll() < 0.6) for (let k = 0; k < 2; k++) { // wires that came out of the ceiling with the plaster
            const [x, z, down, bend] = [pile.x + (roll() - 0.5) * 0.4, pile.z + (roll() - 0.5) * 0.4, 0.25 + roll() * 0.5, (roll() - 0.5) * 0.5];
            solid.made = H.wire; solid.colour = [[120, 40, 34], [60, 58, 56], [150, 140, 110]][Math.floor(roll() * 3)];
            solid.path(Array.from({ length: 7 }, (_, m) => { const t = m / 6; return [x + bend * Math.sin(t * 2.4) * 0.4, HIGH - 0.01 - down * t + 0.09 * ease(0.7, 1, t), z + bend * t * t * 0.5]; }), 0.0032);
        }
    }

    /* The hole in the ceiling that she waits in, and the frame of the way out --------------------------------------------- */
    if (maze.trap) {
        const { cell, x, z } = maze.trap;
        into(blockOf(cell));
        solid.cell = soft.cell = cell;
        solid.look(H.wire, 0x030303).sheet([x - 0.3, HIGH - 0.004, z - 0.3], [0.6, 0, 0], [0, 0, 1.2], [0, -1, 0]);
        for (const [a, b, turn] of [[-0.33, 0.28, 0.02], [0.33, 0.35, -0.03]]) { solid.at(x + a, HIGH - 0.035, z + b, turn); plank([-0.04, 0, -0.75], [0.04, 0.03, 0.7], 2); }
        for (const [a, b, turn, long, down] of [[-0.24, 0.02, 0.1, 0.62, 1.15], [0.2, 0.5, 0.5, 0.45, 1.35], [0.02, -0.26, 1.7, 0.5, 1.25], [-0.1, 0.84, -1.4, 0.36, 1.4]]) { solid.at(x + a, HIGH - 0.02, z + b, turn, 0, -down); plank([0, -0.01, -0.05], [long, 0.01, 0.05], 0); }
        solid.move = null;
        for (let k = 0; k < 14; k++) { const [a, d] = [roll() * 6.28, roll() * 0.8]; chunk(x + Math.cos(a) * d, z + 0.2 + Math.sin(a) * d, 0.012 + 0.05 * roll() ** 2); }
    }
    const { door } = maze;
    into(blockOf(maze.exit));
    solid.cell = -1;
    solid.at(door.x, 0, door.z, door.turn);
    plank([-0.96, 0, -0.02], [-0.82, 2.2, 0.09], 1, paint); plank([0.82, 0, -0.02], [0.96, 2.2, 0.09], 1, paint); plank([-1, 2.17, -0.02], [1, 2.31, 0.1], 0, paint);

    /* The light of the lamps on every corner: the two strongest that it sees, and how strong they are ------------------------ */
    const lit = maze.lamps.map((lamp, k) => ({ x: lamp.x, z: lamp.z, k, dead: lamp.state === 'dead' })).filter(({ dead }) => !dead);
    const known = new Map();
    const from = (x, z, cell) => { // the lamps that shine on a spot. Spots close to each other see the same ones.
        const [i, j] = cell >= 0 ? at(cell) : [Math.floor(x / CELL), Math.floor(z / CELL)].map((v) => clamp(v, 0, size - 1));
        const [a, b] = [x - i * CELL, z - j * CELL].map((v) => clamp(Math.round(v * 4), 1, 11));
        const key = ((j * size + i) * 16 + a) * 16 + b;
        if (!known.has(key)) { const [px, pz] = [i * CELL + a / 4, j * CELL + b / 4]; known.set(key, lit.filter((one) => Math.hypot(one.x - px, one.z - pz) < 9.3 && maze.sees(one.x, one.z, px, pz))); }
        return known.get(key);
    };
    const shine = (p, at_, cell) => {
        if (cell < -1) return [-2 - cell, 0, 255, 0];
        const [x, y, z, nx, , nz] = [p[at_], p[at_ + 1], p[at_ + 2], p[at_ + 3], 0, p[at_ + 5]];
        const out = [0, 0, 0, 0];
        for (const one of from(x + nx * 0.12, z + nz * 0.12, cell)) {
            const far2 = (one.x - x) ** 2 + (BULB - y) ** 2 + (one.z - z) ** 2;
            if (far2 > 81) continue;
            const power = 255 * Math.sqrt(Math.min(1, (1 - far2 / 81) ** 2 / (0.12 + far2) / 3)); // its root, or the weak ones would come in steps
            if (power <= out[3]) continue;
            if (power > out[2]) [out[0], out[1], out[2], out[3]] = [one.k, out[0], power, out[2]];
            else [out[1], out[3]] = [one.k, power];
        }
        return out;
    };
    const near = (x, z) => lit.filter((one) => Math.hypot(one.x - x, one.z - z) < 8 && maze.sees(one.x, one.z, x, z)).map(({ k }) => k);
    const list = [...blocks.values()].map(({ cells, props: loose, ...shapes }) => {
        const all = [...cells].map(middle);
        const [xs, zs] = [all.map(([x]) => x), all.map(([, z]) => z)];
        const [x, z] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
        return { cells, x, z, reach: Math.max(...all.map(([a, b]) => Math.hypot(a - x, b - z))) + CELL * 0.75, ...Object.fromEntries(['flat', 'solid', 'soft'].map((name) => [name, shapes[name].pack(shine)])), props: loose.map((one) => ({ ...one, near: near(one.home[12], one.home[14]) })) };
    });
    return { blocks: list, windows, lamps: new Float32Array(504).map((_, i) => maze.lamps[i >> 1]?.[i % 2 ? 'z' : 'x'] ?? 0) };
}

/* Which cells can be seen from a spot. A cell counts when any of nine points in it can be seen, and what lies next to it without a wall counts too. */
export function sight(maze, x, z, far = 11) {
    const seen = new Set();
    const [i0, j0] = maze.at(maze.cellAt(x, z));
    for (let j = Math.max(j0 - far, 0); j <= Math.min(j0 + far, maze.size - 1); j++) for (let i = Math.max(i0 - far, 0); i <= Math.min(i0 + far, maze.size - 1); i++) {
        for (let k = 0; k < 9; k++) if (maze.sees(x, z, (i + [0.5, 0.06, 0.94][k % 3]) * CELL, (j + [0.5, 0.06, 0.94][Math.floor(k / 3)]) * CELL)) { seen.add(maze.id(i, j)); break; }
    }
    for (const c of [...seen, maze.cellAt(x, z)]) { const [i, j] = maze.at(c); seen.add(c); for (let way = 0; way < 4; way++) if (maze.edge(i, j, way) !== 1 && maze.inside(i + WAYS[way][0], j + WAYS[way][1])) seen.add(maze.id(i + WAYS[way][0], j + WAYS[way][1])); }
    return seen;
}

/* Before every picture: what you can see from here, and which bulb and which window throw shadows. The others only shine. When it becomes another one,
   its light goes over slowly. lamps: how bright every lamp is now. */
const KEEN = { on: 1, flicker: 0.85, exit: 0.7, dying: 0.3 };
export function lightHouse(house, { maze, x, z, lamps, s }) {
    const first = !house.dim;
    house.dim ??= new Float32Array(252);
    house.wait = (house.wait ?? 0) - s;
    if (first || house.wait <= 0 || Math.hypot(x - house.from[0], z - house.from[1]) > 0.7) {
        house.wait = 0.12;
        house.from = [x, z];
        const seen = house.sees = sight(maze, x, z);
        for (const one of house.blocks) one.seen = [...one.cells].some((c) => seen.has(c));
        const best = (list, score, old) => { let [top, most] = [null, 0]; for (const one of list) { const v = score(one) * (one === old ? 1.5 : 1); if (v > most) [top, most] = [one, v]; } return top; };
        house.wantBulb = best(maze.lamps, (one) => (KEEN[one.state] && seen.has(one.cell) ? KEEN[one.state] / (2 + (one.x - x) ** 2 + (one.z - z) ** 2) * (maze.sees(x, z, one.x, one.z) ? 3 : 1) : 0), house.wantBulb);
        house.wantMoon = best(house.windows, (one) => (seen.has(one.cell) ? (maze.sees(x, z, one.at[0] + one.n[0] * 0.4, one.at[2] + one.n[2] * 0.4) ? 3 : 1) / (2 + (one.at[0] - x) ** 2 + (one.at[2] - z) ** 2) : 0), house.wantMoon);
    }
    for (const [now, want, power] of [['bulbOn', house.wantBulb, 'bulbPower'], ['moonOn', house.wantMoon, 'moonPower']]) {
        if (first || (house[now] !== want && house[power] <= 0)) { house[now] = want; house[power] = first ? 1 : 0; }
        house[power] = clamp(house[power] + (house[now] === want ? s : -s) * 3);
    }
    for (let k = 0; k < maze.lamps.length; k++) house.dim[k] = lamps[k] * 2; // 1: a lamp that is on
    const lead = house.bulbOn ? maze.lamps.indexOf(house.bulbOn) : -1;
    house.lead = lead;
    house.bulb = lead < 0 ? null : { at: [house.bulbOn.x, BULB, house.bulbOn.z], power: house.dim[lead] * house.bulbPower };
    if (lead >= 0) house.dim[lead] *= 1 - house.bulbPower;
}
