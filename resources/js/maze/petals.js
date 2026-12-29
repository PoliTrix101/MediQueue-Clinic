/* How the face of a child opens when it gets you. It is cut into eight plates that sit around the nose like the petals of a flower.
   Shut, one sees nothing of it. Then they crack out of their places, one after the other, and spring open. Every plate is held by an arm that comes
   out from behind: the dead fingers of the girl, the bare bones of the boy, and the steel of the doll. Between the plates a second ring unfolds,
   of raw flesh with teeth. What is in the middle is made in kids.js (INSIDE). */

import { M, Shape } from './models.js';

const { abs, min, max, hypot, sin, cos, PI } = Math;
export const clamp = (v) => min(max(v, 0), 1);
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const say = (...all) => all.reduce((sum, v) => (sum << 8) | Math.round(clamp(v) * 255), 0); // for materials whose tint is no colour, but how much of three things
export const unit = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];

/* Matrices: lists of 16, column after column */
export const times = (a, b) => { const c = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) c[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return c; };
export const on = (m, [x, y, z]) => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
const frame = (o, x, y, z) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
/* Turned around a joint: forward (a leg that swings to the front is below zero), to the side, over to one side, and bigger */
export function joint([px, py, pz], x = 0, y = 0, z = 0, size = 1, high = 1) {
    const [a, b, c, d, e, f] = [cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)];
    const m = [c * e + d * b * f, a * f, -d * e + c * b * f, -c * f + d * b * e, a * e, d * f + c * b * e, d * a, -b, c * a].map((v, i) => v * size * (i > 2 && i < 6 ? high : 1));
    return new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, px - m[0] * px - m[3] * py - m[6] * pz, py - m[1] * px - m[4] * py - m[7] * pz, pz - m[2] * px - m[5] * py - m[8] * pz, 1]);
}
/* Around a line through a point, and then a bit away */
function around([px, py, pz], [x, y, z], angle, [mx, my, mz]) {
    const [c, s] = [cos(angle), sin(angle)];
    const t = 1 - c;
    const m = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
    return new Float32Array([m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, px + mx - m[0] * px - m[3] * py - m[6] * pz, py + my - m[1] * px - m[4] * py - m[7] * pz, pz + mz - m[2] * px - m[5] * py - m[8] * pz, 1]);
}

export const [HEAD, MIDDLE] = [1, [0, 1.043, 0.008]]; // of the head
export const EYES = [0.0288, -0.004, 0.0585]; // from there
/* The face has bones of its own: the plates, the eyes, and the dark behind a hole. 4 stays free. */
export const [BACK, PETALS, LOOK, DARK] = [0, [1, 2, 3, 5, 6, 7, 8, 9], [10, 11], 12];
const [NEAR, FAR] = [[0, 1, 2, 3, 5, 6, 7, 8], [9, 10, 11, 12, 13, 14, 15, 16]]; // of the arms: the half at the head, and the half at the plate
const ROOT = [0.001, -0.014]; // where the plates meet
const LOW = { girl: 0.4, boy: 0.58, doll: 0.56 }; // how flat the inner face is while the plates are shut: its jaw is longer than theirs
const DOWN = { girl: 0.128, boy: 0.104, doll: 0.1 }; // and how far down it goes
const ORDER = [0, 5, 2, 7, 4, 1, 6, 3]; // which one is first
/* When they crack out of their places: how far the face is open then. For the sounds, too. */
export const POPS = ORDER.map((k) => 0.012 + k * 0.034);
export const SHUT = 0.29; // until here they have only cracked

export const plateOf = (x, y, z) => {
    if (z < 0.006) return BACK;
    const [a, b] = [x - ROOT[0], y - ROOT[1]];
    const turn = Math.atan2(b, a) / PI * 4 + 0.5 + 0.07 * sin(hypot(a, b) * 130 + 1); // not quite straight
    return PETALS[((Math.floor(turn) % 8) + 8) % 8];
};

const GORE = { // what each of them is made of. fang: teeth. slime: what still holds the plates together: [material, colours, how thick, how thin in the middle]
    girl: { fang: [0x9a8f78, 0x6f634f, 0xb0a68e], long: 0.0068, film: 0.75, slime: [M.rubber, [0x060304, 0x0a0406, 0x1c0505], 0.0019, 0.00035] },
    boy: { fang: [0xdcd6c4, 0xb9ae94, 0xcdc4ac], long: 0.0082, film: 0.35, slime: [M.meat, [say(0.2, 0.3, 0), say(0.7, 0, 0)], 0.0023, 0.0004] },
    doll: { fang: [0xeee6d6, 0xd2c6ac, 0xe2d8c2], long: 0.0062, film: 0.15, slime: [M.rubber, [0x3a0806, 0x0a0a0a, 0x2c2408, 0x0a0a0a], 0.0011, 0.0009] },
};

/* A tooth, from its root to where it points */
export function fang(shape, at, way, long, r, colour, sides = 6) {
    const w = unit(way);
    const u = unit(cross(abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w));
    const v = cross(w, u);
    const first = shape.points.length / 13;
    shape.look(M.enamel, colour);
    for (const [t, k] of [[0, 1], [0.45, 0.86], [0.8, 0.45], [1, 0.05]]) for (let i = 0; i <= sides; i++) {
        const [c, s] = [cos(i / sides * PI * 2), sin(i / sides * PI * 2)];
        const n = u.map((q, j) => q * c + v[j] * s);
        shape.vert(...at.map((q, j) => q + w[j] * long * t + n[j] * r * k), ...unit(n.map((q, j) => q + w[j] * (0.2 + 0.6 * t))), i / sides * 0.4 + at[0] * 80, 1 - t, 0.5 + 0.5 * t);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < sides; i++) { const a = first + j * (sides + 1) + i; shape.faces.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1); }
}

/* Gives every corner of a face its plate. marks: [from, to, bone], what does not belong to the skin.
   flesh: the inner side of the plates, and all that hangs on them. That is only drawn while they are open. */
export function cutUp(shape, marks, coarse, who) {
    const [out, raw] = [new Shape(), new Shape()];
    const { points: p, faces } = shape;
    const { fang: tones, long, film, slime } = GORE[who];
    const bone = new Int8Array(p.length / 13).fill(-1);
    for (const [from, to, one] of marks) bone.fill(one, from, to);
    const known = [];
    const at = (v) => known[v] ??= plateOf(p[v * 13] - MIDDLE[0], p[v * 13 + 1] - MIDDLE[1], p[v * 13 + 2] - MIDDLE[2]);
    // Where a cut goes through a triangle, that is cut into smaller ones: so the edges are sharp
    const halves = new Map();
    const half = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!halves.has(key)) { halves.set(key, p.length / 13); for (let k = 0; k < 13; k++) p.push((p[a * 13 + k] + p[b * 13 + k]) / 2); } return halves.get(key); };
    const pieces = [];
    const split = (a, b, c, deep) => {
        const [x, y, z] = [at(a), at(b), at(c)];
        if (!deep || (x === y && y === z) || x === BACK || y === BACK || z === BACK) return pieces.push(a, b, c);
        const [d, e, f] = [half(a, b), half(b, c), half(c, a)];
        split(a, d, f, deep - 1); split(d, b, e, deep - 1); split(f, e, c, deep - 1); split(d, e, f, deep - 1);
    };
    for (let i = 0; i < faces.length; i += 3) { const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]]; if (bone[a] >= 0) pieces.push(a, b, c); else split(a, b, c, coarse ? 0 : 2); }
    const [corners, edges, back] = [new Map(), new Map(), new Map()];
    const copy = (v, plate) => {
        const key = v * 16 + plate;
        if (!corners.has(key)) { corners.set(key, out.points.length / 13); for (let k = 0; k < 13; k++) out.points.push(p[v * 13 + k]); out.cells.push(plate); }
        return corners.get(key);
    };
    const DEEP = 0.0052; // how thick they are
    const flesh = (v, plate, deep, n, fat) => { // its fibres run away from the nose
        const i = v * 13;
        const [x, y] = [p[i] - MIDDLE[0] - ROOT[0], p[i + 1] - MIDDLE[1] - ROOT[1]];
        raw.cell = plate;
        raw.look(M.meat, say(film, 0.4, fat));
        return raw.vert(p[i] - p[i + 3] * deep, p[i + 1] - p[i + 4] * deep, p[i + 2] - p[i + 5] * deep, ...n, Math.atan2(y, x) * 0.045 + plate, hypot(x, y), fat ? 0.8 : 1);
    };
    const inner = (v, plate) => { const key = v * 16 + plate; if (!back.has(key)) back.set(key, flesh(v, plate, DEEP, [3, 4, 5].map((k) => -p[v * 13 + k]), 0)); return back.get(key); };
    const count = 1e6;
    for (let i = 0; i < pieces.length; i += 3) {
        const all = [pieces[i], pieces[i + 1], pieces[i + 2]];
        const mid = [0, 1, 2].map((k) => (p[all[0] * 13 + k] + p[all[1] * 13 + k] + p[all[2] * 13 + k]) / 3 - MIDDLE[k]);
        const marked = bone[all[0]] ?? -1;
        const plate = marked >= 0 ? marked : plateOf(...mid);
        for (const v of all) out.faces.push(copy(v, plate));
        if (marked >= 0 || plate === BACK || coarse) continue;
        raw.faces.push(inner(all[2], plate), inner(all[1], plate), inner(all[0], plate));
        for (let k = 0; k < 3; k++) { const [a, b] = [all[k], all[(k + 1) % 3]]; const other = (b * count + a) * 16 + plate; if (edges.has(other)) edges.delete(other); else edges.set((a * count + b) * 16 + plate, [a, b, plate]); }
    }
    if (coarse) return { plates: out, flesh: raw };

    // How thick they are, and where their rims go
    const rims = Object.fromEntries(PETALS.map((plate) => [plate, []]));
    for (const [a, b, plate] of edges.values()) {
        const [A, B] = [a, b].map((v) => p.slice(v * 13, v * 13 + 6));
        const w = [0, 1, 2].map((k) => B[k] - A[k]);
        const n = unit([w[1] * A[5] - w[2] * A[4], w[2] * A[3] - w[0] * A[5], w[0] * A[4] - w[1] * A[3]]);
        const [q, r, s, t] = [flesh(a, plate, 0, n, 1), flesh(b, plate, 0, n, 1), flesh(b, plate, DEEP, n, 0.3), flesh(a, plate, DEEP, n, 0.3)];
        raw.faces.push(q, s, r, q, t, s);
        rims[plate].push(A);
    }
    const roll = (i) => { const v = sin(i * 71.3) * 4375.5; return v - Math.floor(v); };
    const mine = Object.fromEntries(PETALS.map((plate) => [plate, []]));
    for (const [key, v] of back) mine[key % 16].push(raw.points.slice(v * 13, v * 13 + 6));
    const goal = (turn, r) => [MIDDLE[0] + ROOT[0] + cos(turn) * r, MIDDLE[1] + ROOT[1] + sin(turn) * r * 1.2];
    const nearest = (list, [x, y]) => { let [best, one] = [1, null]; for (const q of list) { const d = hypot(q[0] - x, q[1] - y) + (q[2] < MIDDLE[2] + 0.02 ? 0.02 : 0); if (d < best) [best, one] = [d, q]; } return one; };
    PETALS.forEach((plate, i) => {
        const turn = i * PI / 4;
        raw.cell = plate;
        // Cords and veins on the inner side. The doll has ribs of steel, with rivets.
        for (const [k, side] of [-0.27, -0.12, 0, 0.13, 0.26].entries()) {
            const steel = who === 'doll' && k % 2 === 0;
            const path = [];
            for (let j = 0; j < 9; j++) { const q = nearest(mine[plate], goal(turn + side * (0.7 + 0.6 * j / 8) + (steel ? 0 : 0.05 * sin(j * 1.9 + k)), 0.014 + 0.0068 * j)); if (q && q !== path.at(-1)) path.push(q); }
            const lifted = path.map((q) => [0, 1, 2].map((e) => q[e] + q[e + 3] * 0.0009));
            for (let j = 1; j < lifted.length; j++) raw.look(steel ? M.steel : M.meat, steel ? 0x66625b : say(k % 2 ? 0 : 0.9, k % 2 ? 1 : 0, 0)).tube(lifted[j - 1], lifted[j], steel ? 0.0017 : 0.0021 - 0.0001 * j * (k % 2 + 1), steel ? 0.0017 : 0.002 - 0.0001 * j * (k % 2 + 1), 6);
            if (steel) for (const j of [1, 4, 7]) if (lifted[j]) raw.look(M.steel, 0x8d8779).ball(...lifted[j], 0.0029, 0.0029, 0.0029, 8);
        }
        // Teeth all along the rim. They point inwards, at you.
        const middle = [0, 1, 2].map((k) => mine[plate].reduce((sum, q) => sum + q[k], 0) / (mine[plate].length || 1));
        const set = [];
        for (const q of rims[plate]) {
            if (q[2] < MIDDLE[2] + 0.014 || set.some((o) => hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < (who === 'boy' ? 0.0052 : 0.0061))) continue;
            set.push(q);
            const [r, n] = [roll(set.length + i * 40), q.slice(3)];
            const way = [0, 1, 2].map((k) => -n[k] + (middle[k] - q[k]) * 16 * (0.6 + 0.8 * r));
            fang(raw, [0, 1, 2].map((k) => q[k] - n[k] * DEEP * 0.75 + (middle[k] - q[k]) * 0.05), way, long * (0.65 + 0.7 * r), 0.0017 + 0.0005 * roll(set.length * 3 + i), tones[Math.floor(r * 90) % tones.length]);
        }
        // What holds them: from the head to their inner side
        for (let k = 0; k < 6; k++) {
            const end = nearest(mine[plate], goal(turn + (k % 3 - 1) * 0.24, 0.028 + 0.006 * k));
            if (!end) continue;
            const [from, far] = [raw.points.length / 13, turn + 0.22 * sin(k * 3)];
            raw.look(M.meat, say(k % 2 ? 1 : 0.2, k % 2 ? 0 : 0.6, 0)).tube([MIDDLE[0] + cos(far) * 0.046, MIDDLE[1] + 0.004 + sin(far) * 0.056, MIDDLE[2] + 0.008 + 0.003 * (k % 3)], end.slice(0, 3), 0.0024 - 0.0002 * k, 0.0011, 6);
            for (let v = from; v < raw.points.length / 13; v++) raw.cells[v] = (v - from) % 2 ? plate : BACK; // one end stays, and the other goes with the plate
        }
        // And what still sticks two of them together: it gets long and thin
        const next = PETALS[(i + 1) % 8];
        const cut = turn + PI / 8;
        for (let k = 0; k < 5; k++) {
            const [r, wants] = [roll(i * 9 + k), goal(cut, 0.036 + 0.0068 * k)];
            const [a, b] = [nearest(rims[plate], wants), nearest(rims[next], wants)];
            if (!a || !b) continue;
            const [material, colours, thick, thin] = slime;
            const first = raw.points.length / 13;
            const steps = 8;
            raw.look(material, colours[Math.floor(r * 50) % colours.length]);
            for (let j = 0; j <= steps; j++) for (let e = 0; e <= 5; e++) {
                const [t, angle] = [j / steps, e / 5 * PI * 2];
                const size = thin + (thick * (0.7 + 0.6 * r) - thin) * abs(2 * t - 1) ** 2.4;
                const n = [cos(cut) * cos(angle), sin(cut) * cos(angle), sin(angle)];
                const share = Math.round((1 - t) * 255);
                raw.cell = [plate, next, share, 255 - share];
                raw.vert(...[0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t - (q === 2 ? 0.003 : 0) + n[q] * size), ...n, angle * 0.01, t * 0.05);
                if (j && e) { const v = first + j * 6 + e; raw.faces.push(v - 7, v - 6, v - 1, v - 6, v, v - 1); }
            }
        }
    });
    return { plates: out, flesh: raw };
}

/* The second ring: eight tongues of raw flesh with teeth on both sides. They lie along x here, with their inner side to z. */
export function tongues(shape, who, coarse) {
    const { fang: tones, film } = GORE[who];
    const [n, m] = coarse ? [6, 4] : [16, 8];
    PETALS.forEach((bone, i) => {
        shape.cell = bone;
        const long = 0.082 + 0.012 * sin(i * 2.7);
        const wide = (u) => 0.0185 * max(sin(PI * (0.2 + 0.8 * u ** 0.9)), 0) ** 0.75;
        const at = (u, v, under) => [u * long, v * wide(u) + 0.004 * sin(u * 5 + i) * u, 0.013 * sin(u * 2.6) - 0.02 * u * u + 0.36 * wide(u) * v * v + 0.0016 * sin(u * 40 + v * 2) * (1 - u) - (under ? 0.0058 * (1 - 0.8 * u) * (1 - v ** 4) : 0)];
        for (const under of [false, true]) {
            const first = shape.points.length / 13;
            shape.look(M.meat, under ? say(1, 0.7, 0.25) : say(film * 0.6, 0.2, 0));
            for (let a = 0; a <= n; a++) for (let b = 0; b <= m; b++) {
                const [u, v, e] = [a / n, b / m * 2 - 1, 0.01];
                const q = at(u, v, under);
                const [x, y] = [at(min(u + e, 1), v, under).map((k, j) => k - at(max(u - e, 0), v, under)[j]), at(u, min(v + e, 1), under).map((k, j) => k - at(u, max(v - e, -1), under)[j])];
                const k = u > 0.98 ? [0.6, 0, under ? -0.8 : 0.8] : unit(cross(x, y).map((c) => (under ? -c : c)));
                shape.vert(...q, ...k, q[1] + i * 0.31 + (under ? 0.7 : 0), q[0], under ? 0.7 : 0.55 + 0.45 * abs(v));
                if (a && b) { const o = first + a * (m + 1) + b; shape.faces.push(o - m - 2, o - 1, o - m - 1, o - 1, o, o - m - 1); }
            }
        }
        const many = coarse ? 4 : 9;
        for (const s of [-1, 1]) for (let k = 0; k < many; k++) {
            const u = 0.1 + 0.8 * k / (many - 1) + 0.02 * sin(k * 5 + i);
            const q = at(u, s * 0.93);
            fang(shape, q, [0.25 * sin(k * 3 + i), -s * 0.7, 1], (0.0105 - 0.006 * u) * (0.8 + 0.4 * abs(sin(k * 7 + i))), 0.0019 - 0.0008 * u, tones[(k + i) % tones.length], coarse ? 3 : 6);
        }
    });
}

/* The arms, one for every plate, in two halves. Every half is one metre long here and goes along y: opens() makes it as long as it has to be. */
export function grips(who) {
    const shape = new Shape();
    const turned = (list, material, colour, sides = 10) => { // [how far, how thick, a colour]
        const first = shape.points.length / 13;
        for (const [y, r, tint = colour] of list) { shape.look(material, tint); for (let i = 0; i <= sides; i++) { const a = i / sides * PI * 2; shape.vert(sin(a) * r, y, cos(a) * r, sin(a), 0, cos(a), a * 0.006, y * 0.05); } }
        for (let j = 0; j < list.length - 1; j++) for (let i = 0; i < sides; i++) { const a = first + j * (sides + 1) + i; shape.faces.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1); }
    };
    for (let i = 0; i < 8; i++) {
        const thick = (who === 'girl' ? 1.4 : 1.2) * (1 + 0.1 * sin(i * 3.1));
        const of = (list) => list.map(([y, r, ...more]) => [y, r * thick, ...more]);
        if (who === 'girl') { // the long fingers of something that sits in her head
            const [skin, sore] = [say(0.72, 0.1, 0.25), say(0.6, 0.75, 0.6)];
            shape.cell = NEAR[i];
            turned(of([[0, 0.0066, sore], [0.12, 0.0062, sore], [0.35, 0.0049, skin], [0.62, 0.0047, skin], [0.84, 0.0063, skin], [0.95, 0.0067, sore], [1.03, 0.005, sore], [1.06, 0.001, sore]]), M.rot, skin);
            shape.cell = FAR[i];
            turned(of([[-0.06, 0.001, sore], [-0.03, 0.005, sore], [0.05, 0.0064, sore], [0.22, 0.0048, skin], [0.44, 0.0042, skin], [0.52, 0.0052, skin], [0.6, 0.005, sore], [0.74, 0.0039, skin], [0.92, 0.0036, sore], [1, 0.001, sore]]), M.rot, skin);
            turned(of([[0.8, 0.0043, 0x120a08], [0.9, 0.0042, 0x120a08], [1.02, 0.0031, 0x0a0605], [1.2, 0.0004, 0x0a0605]]), M.black, 0x120a08, 7); // and its nails
        } else if (who === 'boy') { // bare bones, and what is left on them
            shape.cell = NEAR[i];
            turned(of([[-0.03, 0.002], [0, 0.0066], [0.08, 0.0072], [0.17, 0.0045], [0.5, 0.0036], [0.82, 0.0044], [0.92, 0.0074], [1, 0.0066], [1.05, 0.002]]), M.enamel, 0xc9bfa6);
            turned(of([[0.02, 0.0076], [0.2, 0.0066], [0.42, 0.0042], [0.5, 0.0034]]), M.meat, say(0.3, 0.3, 0.1));
            shape.cell = FAR[i];
            turned(of([[-0.05, 0.002], [0, 0.0062], [0.07, 0.0066], [0.16, 0.0042], [0.45, 0.0034], [0.7, 0.004], [0.8, 0.005], [0.9, 0.0036], [1.02, 0.0018], [1.16, 0.0003]]), M.enamel, 0xb9ad92);
            turned(of([[0.1, 0.0054], [0.3, 0.0052], [0.6, 0.0045], [0.72, 0.0038]]), M.meat, say(0.8, 0.1, 0));
        } else { // steel: a piston, its spring, and a clamp
            shape.cell = NEAR[i];
            turned([[0, 0.0052], [0.05, 0.0052], [0.05, 0.0042], [0.55, 0.0042], [0.55, 0.0054], [0.62, 0.0054], [0.62, 0.0024], [0.98, 0.0024]], M.steel, 0x6e6a62, 12);
            for (let k = 0; k < 44; k++) { const [a, b] = [k, k + 1].map((v) => { const t = v / 44 * PI * 2 * 5.5; return [sin(t) * 0.0044, 0.62 + 0.33 * v / 44, cos(t) * 0.0044]; }); const from = shape.points.length / 13; shape.look(M.steel, 0x4b4843).tube(a, b, 0.0009, 0.0009, 4); for (let v = from; v < shape.points.length / 13; v++) shape.points[v * 13 + 1] = (v - from) % 2 ? b[1] : a[1]; }
            turned([[0.955, 0.001], [0.956, 0.0062], [1.044, 0.0062], [1.045, 0.001]], M.steel, 0x7d776c, 12);
            shape.cell = FAR[i];
            turned([[0, 0.0046], [0.06, 0.0046], [0.08, 0.0029], [0.8, 0.0029], [0.8, 0.0046], [0.86, 0.0046], [0.88, 0.0034], [1, 0.0034], [1.0, 0.0052], [1.06, 0.0052], [1.06, 0.0005]], M.steel, 0x68645c, 12);
            for (const s of [-1, 1]) { shape.look(M.rubber, s > 0 ? 0x4a0a07 : 0x0b0b0b); for (let k = 0; k < 8; k++) { const [a, b] = [k, k + 1].map((v) => [s * (0.0036 + 0.0026 * sin(v / 8 * PI)), 0.06 + 0.76 * v / 8, 0.0025 * sin(v * 1.3)]); const from = shape.points.length / 13; shape.tube(a, b, 0.0011, 0.0011, 5); for (let v = from; v < shape.points.length / 13; v++) shape.points[v * 13 + 1] = (v - from) % 2 ? b[1] : a[1]; } } // its cables
        }
    }
    return shape;
}

/* Where all of it is now. kid: plates, core and rig are the bones that it fills. head: where the head is. */
export function opens(kid, head) {
    const { who, plates, core, rig, evil, time, here, jerk } = kid;
    const put = (all, k, m) => all.set(m, k * 16);
    for (let k = 0; k < 17; k++) for (const all of [plates, core, rig]) put(all, k, k === 4 ? here : head);
    if (!evil) return;
    const loud = step(0.9, 1, evil);
    const spring = (t) => (t ? 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 : 0); // a little too far, and back
    PETALS.forEach((bone, i) => {
        const [c, s] = [cos(i * PI / 4), sin(i * PI / 4)];
        const low = s < -0.1 ? -s * (DOWN[who] - 0.07) : 0; // further down, past the jaw
        const ajar = step(POPS[i], POPS[i] + 0.022, evil);
        const t = clamp((evil - SHUT - 0.03 - ORDER[i] * 0.02) / 0.5);
        const fit = jerk?.now[9 + i] ?? 0; // some of them snap half shut, and open again
        const open = spring(t) * (1 - 0.55 * max(fit, 0));
        const shake = 0.035 * ajar * (1 - t) * sin(time * 67 + i * 2.1) + loud * (0.075 * sin(time * 23 + i * 2.1) + 0.04 * sin(time * 51 + i)); // they never hold still
        // Every second one turns right over and shows its raw side. The others still look at you: pieces of the old face, far apart.
        const over = i % 2 === 0;
        const angle = 0.12 * ajar + ((over ? 1.92 : -0.42) + 0.14 * sin(i * 2.4)) * open + shake + fit * 0.7 * ajar;
        const far = 0.004 * ajar + ((over ? 0.034 : 0.082) + 0.006 * sin(i * 3.7) + low) * open;
        const hinge = [MIDDLE[0] + ROOT[0] + c * 0.063, MIDDLE[1] + ROOT[1] + s * (s > 0 ? 0.088 : 0.07), MIDDLE[2] + 0.014];
        const plate = around(hinge, [-s, c, 0], angle, [c * far, s * far, 0.007 * ajar + (over ? -0.008 : -0.03) * open]);
        const grown = joint(hinge, 0, 0, 0, 1 + 0.24 * open); // and they grow a little: one should see them
        const now = times(plate, grown);
        put(plates, bone, times(head, now));
        // Its arm: from behind the inner face, over an elbow that comes at you, to the inner side
        const from = [MIDDLE[0] + c * 0.054, MIDDLE[1] - 0.006 + s * (0.066 + low), MIDDLE[2] - 0.004];
        const to = on(now, [MIDDLE[0] + ROOT[0] + c * 0.044, MIDDLE[1] + ROOT[1] + s * 0.05, MIDDLE[2] + 0.052]);
        const bend = [c * 0.01 - s * 0.014, s * 0.01 + c * 0.014, 0.05].map((v) => v * open);
        const elbow = from.map((v, k) => (v + to[k]) / 2 + bend[k]);
        const bar = (a, b) => { const y = b.map((v, k) => v - a[k]); const x = unit(cross(y, [0, 0, 1])); return frame(a, x, y, unit(cross(x, y))); };
        put(rig, NEAR[i], times(head, bar(from, elbow)));
        put(rig, FAR[i], times(head, bar(elbow, to)));
        // And the tongue beside it
        const [C, S] = [cos((i + 0.5) * PI / 4), sin((i + 0.5) * PI / 4)];
        const deep = S < -0.1 ? -S * (DOWN[who] - 0.066) : 0;
        const late = spring(clamp((evil - 0.5 - ORDER[(i + 3) % 8] * 0.018) / 0.36));
        const lean = 1.35 - (0.92 + 0.2 * sin(i * 1.9)) * late + loud * (0.16 * sin(time * 9 + i * 1.7) + 0.05 * sin(time * 37 + i)) + fit * 0.8 * late;
        const swing = loud * 0.14 * sin(time * 7 + i * 2.6);
        const size = max(late * 1.5, 0.0001);
        const out = [C - S * swing, S + C * swing, 0];
        const x = unit([out[0] * cos(lean), out[1] * cos(lean), sin(lean)]);
        const y = unit([-out[1], out[0], 0]);
        const scale = (v) => v.map((q) => q * size);
        put(core, bone, times(head, frame([MIDDLE[0] + C * 0.046, MIDDLE[1] - 0.004 + S * (0.062 + deep), MIDDLE[2] + 0.004], scale(x), scale(y), scale(cross(x, y)))));
    });
    // Her hair is pushed apart
    const away = 1 + { girl: 0.34, boy: 0.08, doll: 0.26 }[who] * step(SHUT, 0.7, evil);
    kid.hairHome = times(head, frame([MIDDLE[0] * (1 - away), 0, -0.03 * (away - 1)], [away, 0, 0], [0, 1, 0], [0, 0, 1]));
    LOOK.forEach((bone, i) => put(plates, bone, times(head, joint([MIDDLE[0] + (i ? -1 : 1) * EYES[0], MIDDLE[1] + EYES[1], MIDDLE[2] + EYES[2] - 0.01], 0, 0, 0, max(1 - evil / 0.36, 0.0001))))); // the old eyes sink in
    put(plates, DARK, times(head, joint(MIDDLE, 0, 0, 0, evil > 0.02 ? 0.0001 : 1)));
    const out = step(SHUT, 0.8, evil); // and the inner face pushes itself out. Its mouth never shuts any more.
    const wide = 0.8 + 0.22 * out;
    const high = LOW[who] + (1.02 - LOW[who]) * out + loud * (0.05 * sin(time * 27) + 0.03 * sin(time * 61) - 0.16 * max(jerk?.now[9] ?? 0, 0)); // and it snaps at you
    put(core, HEAD, times(head, times(around(MIDDLE, [1, 0, 0], 0, [0, 0.012 * (1 - out), 0.026 * out - 0.012 * (1 - out)]), joint(MIDDLE, 0, 0, 0, wide, high / wide))));
}
