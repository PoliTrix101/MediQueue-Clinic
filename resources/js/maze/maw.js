/* What is behind the face of the nurse. In a jumpscare it splits lengthwise, from her hair down to her chin, and the two halves swing open like doors.
   Behind them is no skull, but one long mouth. flesh.js cuts her skin, and both files bend it in the same way. Everything here stands where it is while she stands (nurse.js). */

import { M, Shape } from './models.js';
import { clamp, fang, joint, say, step, times, unit } from './petals.js';

const { abs, cos, max, min, PI, sin } = Math;
export const WIDE = 0.44; // how far a half turns when she is all open
export const HINGE = 0.066; // where they turn, to the left and to the right of the middle
export const HELD = [1.475, 1.54, 1.69, 1.742]; // above and below they are still fixed to her head. Between the inner two they are free.
const [HEAD, HALF, TONGUE] = [0, { 1: 1, '-1': 2 }, 3]; // the bones of what is made here
const ROOT = [0, 1.575, -0.005]; // of her tongue
const free = (y) => step(HELD[0], HELD[1], y) * (1 - step(HELD[2], HELD[3], y));
const roll = (i) => { const v = sin(i * 71.3) * 4375.5; return v - Math.floor(v); };

/* How far she is open, some seconds after it began: first it cracks, then it flies open, and then it never holds still. calm: without the shaking. */
export function splitAt(t, calm = false) {
    if (t <= 0) return 0;
    if (t < 0.24) return 0.11 * Math.ceil(t / 0.08) / 3;
    const k = clamp((t - 0.24) / 0.2);
    return 0.11 + 0.89 * (1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2) + (calm ? 0 : k * (0.045 * sin(t * 23) + 0.025 * sin(t * 51)));
}

/* A sheet that is bent: n by m pieces. at(u, v): where a spot of it is. look(u, v, spot): its picture and how light it is there. */
export function sheet(shape, n, m, at, look) {
    const first = shape.points.length / 13;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
        const [u, v, e] = [i / n, j / m, 0.004];
        const [p, a, b, c, d] = [at(u, v), at(min(u + e, 1), v), at(max(u - e, 0), v), at(u, min(v + e, 1)), at(u, max(v - e, 0))];
        const [x, y] = [a.map((q, k) => q - b[k]), c.map((q, k) => q - d[k])];
        const way = unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]);
        shape.vert(...p, ...way, ...look(u, v, p));
        if (i && j) { const o = first + i * (m + 1) + j; shape.faces.push(o - m - 2, o - 1, o - m - 1, o - 1, o, o - m - 1); }
    }
}

/* cut: how far her face stands out along the middle, [height, how far] from the bottom up */
export function makeMaw(cut) {
    const shape = new Shape();
    const out = (y) => { const i = max(1, cut.findIndex(([high]) => high >= y)); const [[a, p], [b, q]] = [cut[i - 1], cut[i]]; return p + (q - p) * clamp((y - a) / (b - a)); };
    const [low, high] = [HELD[0] + 0.012, HELD[3] - 0.012];
    const net = (...sheets) => sheet(shape, ...sheets);

    // The throat: a long hole with folds, darker the deeper it goes
    shape.cell = HEAD;
    const half = (u) => 0.063 * max(sin(PI * (0.04 + 0.92 * u)), 0) ** 0.6;
    const hole = (u, v) => { const w = 1 - v * 2; const deep = max(1 - abs(w) ** 2.3, 0) ** 0.55; return [w * half(u), low + (high - low) * u, 0.047 - 0.088 * deep * sin(PI * (0.08 + 0.84 * u)) ** 0.5 + 0.0028 * sin(u * 46 + 2 * w) + 0.0022 * sin(w * 21 + u * 9)]; };
    shape.look(M.meat, say(0.35, 0.3, 0));
    net(44, 30, hole, (u, v, p) => [p[0] * 1.4, p[1], 0.42 + 0.58 * step(-0.035, 0.045, p[2])]);
    for (const [ring, long, many] of [[0.1, 0.017, 21], [0.21, 0.013, 17], [0.33, 0.009, 13]]) for (const side of [ring, 1 - ring]) for (let i = 0; i < many; i++) {
        const u = 0.12 + 0.76 * (i + 0.5 * roll(i + ring * 90) + (side > 0.5 ? 0.4 : 0)) / many;
        const [x, y, z] = hole(u, side);
        fang(shape, [x, y, z - 0.002], [-Math.sign(x) * (0.9 + 0.3 * roll(i * 3)), 0.5 * (roll(i * 7 + ring) - 0.5), 0.75], long * (0.7 + 0.6 * roll(i * 5 + side * 9)), 0.0021 - ring * 0.002, [0xb3a37e, 0x8d7b58, 0xc7bb9c][i % 3]);
    }

    // The two halves: how thick they are, and long teeth all along the cut
    for (const s of [1, -1]) {
        const cell = (y) => { const share = Math.round(free(y) * 255); return [HALF[s], HEAD, share, 255 - share]; };
        const rim = (u, v) => { const y = low + (high - low) * u; const t = s > 0 ? v : 1 - v; return [s * (0.0003 + 0.005 * t * t), y, out(y) - 0.0012 - 0.026 * t - 0.002 * sin(u * 70 + s) * t]; };
        shape.look(M.meat, say(0.35, 0.25, 0));
        const first = shape.points.length / 13;
        net(60, 5, rim, (u, v, p) => [p[2] * 1.5 + s, p[1], 0.75]);
        for (let i = first; i < shape.points.length / 13; i++) shape.cells[i] = cell(shape.points[i * 13 + 1]);
        for (const [row, many, long] of [[0.12, 25, 0.0175], [0.6, 19, 0.0105]]) for (let i = 0; i < many; i++) {
            const y = HELD[1] - 0.022 + (HELD[2] - HELD[1] + 0.03) * (i + (s > 0 ? 0 : 0.5) + 0.3 * roll(i + s)) / many;
            const [x, , z] = rim((y - low) / (high - low), s > 0 ? row : 1 - row);
            shape.cell = cell(y);
            fang(shape, [x + s * 0.001, y, z], [-s * (1 + 0.3 * roll(i * 3 + s)), 0.55 * (roll(i * 11 + row + s) - 0.5), 0.45 - row], long * (0.55 + 0.75 * roll(i * 5 + s * 3)), 0.0023, [0xcabd9b, 0xa08e69, 0xd9cfb4][(i + (s > 0 ? 1 : 0)) % 3]);
        }
    }

    // What still holds the halves together: threads that get long and thin
    for (let i = 0; i < 17; i++) {
        const [y, to, thick] = [HELD[1] + 0.146 * (i + roll(i)) / 17, 0.02 * (roll(i * 9) - 0.5), 0.0012 + 0.0017 * roll(i * 13)];
        const first = shape.points.length / 13;
        const steps = 10;
        shape.look(i % 3 ? M.rubber : M.meat, i % 3 ? [0x3a0806, 0x1c0505][i % 2] : say(0.4, 0.4, 0));
        for (let j = 0; j <= steps; j++) for (let e = 0; e <= 5; e++) {
            const [t, angle] = [j / steps, e / 5 * PI * 2];
            const size = 0.0003 + thick * abs(2 * t - 1) ** 2.2;
            const share = Math.round((1 - t) * 255);
            shape.cell = [1, 2, share, 255 - share];
            shape.vert(0.001 * (1 - 2 * t), y + to * t + cos(angle) * size - 0.018 * roll(i * 17) * sin(PI * t), out(y) - 0.008 - 0.01 * roll(i * 5) + sin(angle) * size, 0, cos(angle), sin(angle), angle * 0.01, t * 0.05);
            if (j && e) { const v = first + j * 6 + e; shape.faces.push(v - 7, v - 6, v - 1, v - 6, v, v - 1); }
        }
    }

    // And her tongue
    shape.cell = TONGUE;
    shape.look(M.rubber, 0x6b1814);
    const first = shape.points.length / 13;
    for (let i = 0; i <= 22; i++) for (let j = 0; j <= 12; j++) {
        const [t, a] = [i / 22, j / 12 * PI * 2];
        const [w, h] = [0.0165 * (1 - t ** 3) ** 0.6 + 0.0004, 0.0085 * (1 - 0.7 * t) * (1 - t ** 6) + 0.0003];
        const bend = 0.02 * sin(t * 2.4) - 0.085 * t ** 3;
        shape.vert(cos(a) * w, ROOT[1] + bend + sin(a) * h - (sin(a) > 0 ? 0.004 * (1 - abs(cos(a))) : 0), ROOT[2] + 0.165 * t, cos(a), sin(a), 0.25 * t, a * 0.01, t * 0.16, 0.35 + 0.65 * step(0.1, 0.5, t));
        if (i && j) { const v = first + i * 13 + j; shape.faces.push(v - 14, v - 13, v - 1, v - 13, v, v - 1); }
    }
    return shape.pack((p, from, cell) => (cell.length ? cell : [cell, cell, 255, 0]));
}

/* The bones of it: her head, its two halves, and the tongue. all: 17 of them, filled here. */
export function bendMaw(all, bones, split, time) {
    const head = bones.subarray(64, 80);
    for (let k = 0; k < 17; k++) all.set(head, k * 16);
    for (const s of [1, -1]) all.set(times(head, joint([s * HINGE, 0, 0], 0, s * split * WIDE)), HALF[s] * 16);
    const long = step(0.45, 1, split);
    all.set(times(head, joint(ROOT, 0.12 * sin(time * 9) + 0.06 * sin(time * 23), 0.28 * sin(time * 6.1), 0.2 * sin(time * 4.3), max(long, 0.001))), TONGUE * 16);
    return all;
}
