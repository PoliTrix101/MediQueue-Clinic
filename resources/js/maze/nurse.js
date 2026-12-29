/* The body of the nurse: how she looks, and how she crawls. Her shape is a formula (how far is every spot from her skin?), and "net" makes
   faces from it. She crawls on her back: belly up, head first, knees and elbows high, with her head hanging down and looking at you.
   Her hands and feet really stand on the floor, and take a step when her body has moved too far away from them.
   She does the same on walls and on the ceiling: everything is worked out as if she was on the floor, and then turned around the way she goes. */

import { Shape, M, STRIDE } from './models.js';
import { HEAD } from './engine.js';
import { bendMaw, makeMaw } from './maw.js';
import { CELL, HIGH, THIN } from './maze.js';

const [min, max, abs, hypot] = [Math.min, Math.max, Math.abs, Math.hypot];
export const soft = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }; // joins two shapes smoothly
export const dig = (a, b, k) => -soft(-a, b, k); // takes the second one away
export function rod(x, y, z, ax, ay, az, bx, by, bz, r, end = r) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const px = x - ax, py = y - ay, pz = z - az;
    const t = min(max((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0), 1);
    const u = px - dx * t, v = py - dy * t, w = pz - dz * t;
    return Math.sqrt(u * u + v * v + w * w) - r - (end - r) * t;
}
export const egg = (x, y, z, a, b, c) => { const u = x / a, v = y / b, w = z / c; return (Math.sqrt(u * u + v * v + w * w) - 1) * min(a, b, c); };

/* Her bones while she stands: from where to where, in metres. She has x to her left. */
const L = [[0.155, 1.395, 0], [0.225, 1.125, 0], [0.265, 0.86, 0.01], [0.275, 0.7, 0.015]];
const G = [[0.085, 0.91, 0], [0.095, 0.49, 0], [0.095, 0.085, -0.01], [0.1, 0.02, 0.13]];
const flip = (list) => list.map(([x, y, z]) => [-x, y, z]);
const chain = (list) => [[list[0], list[1]], [list[1], list[2]], [list[2], list[3]]];
const BONES = [[[0, 0.93, 0], [0, 1.08, 0]], [[0, 1.08, 0], [0, 1.25, 0]], [[0, 1.25, 0], [0, 1.44, 0]], [[0, 1.44, 0], [0, 1.54, 0]], [[0, 1.54, 0], [0, 1.74, 0]], ...chain(L), ...chain(flip(L)), ...chain(G), ...chain(flip(G))];
const [UPPER, FORE] = [hypot(0.07, 0.27), hypot(0.04, 0.265, 0.01)];
const [THIGH, SHIN] = [hypot(0.01, 0.42), hypot(0.405, 0.01)];

/* The uniform: filthy, stiff and torn open over her ribs */
const rip = (x, y, z) => egg(x - 0.045 + 0.012 * Math.sin(y * 70), y - 1.135, z - 0.085, 0.05 + 0.012 * Math.sin(y * 113), 0.088 + 0.012 * Math.sin(x * 160), 0.06);
const cloth = (x, y, z) => {
    const [w, s, turn] = [abs(x), z / 0.74, Math.atan2(z, x)];
    let d = soft(rod(x, y, s, -0.066, 1.335, 0, 0.066, 1.335, 0, 0.082), rod(x, y, s, 0, 1.22, 0, 0, 1.03, 0, 0.068, 0.07), 0.06);
    d = soft(d, rod(w, y, s, 0.03, 1.415, 0, 0.142, 1.396, 0, 0.036, 0.042), 0.04); // bony shoulders
    d = soft(d, rod(x, y, s, -0.045, 0.94, 0, 0.045, 0.94, 0, 0.086), 0.05);
    d = soft(d, rod(w, y, z, 0.062, 0.9, 0, 0.09, 0.5, 0, 0.082, 0.108), 0.08);
    const low = min(max((1.0 - y) * 3, 0), 1);
    d += low * (0.009 * Math.sin(turn * 9 + y * 5) + 0.004 * Math.sin(turn * 17 - y * 14)) + (1 - low) * 0.0025 * Math.sin(y * 95 + x * 40 + 2 * Math.sin(x * 31)); // folds
    d = max(d, 0.55 + 0.045 * Math.sin(turn * 5 + 1) * Math.sin(turn * 3) + 0.02 * Math.sin(turn * 23) - y); // the hem is in shreds
    return max(d, -rip(x, y, z));
};
const legs = (x, y, z) => {
    const w = abs(x);
    let d = rod(w, y, z, 0.09, 0.64, 0, 0.095, 0.5, 0.004, 0.038, 0.03);
    d = soft(d, hypot(w - 0.095, (y - 0.487) * 0.8, z - 0.012) - 0.035, 0.012); // knees
    d = soft(d, rod(w, y, z, 0.095, 0.45, -0.008, 0.095, 0.3, -0.018, 0.027, 0.033), 0.02);
    return soft(d, rod(w, y, z, 0.095, 0.3, -0.016, 0.095, 0.07, -0.01, 0.031, 0.018), 0.02);
};
const foot = (x, y, z) => {
    let d = soft(rod(x, y, z, 0.095, 0.12, -0.012, 0.095, 0.05, -0.02, 0.019, 0.024), hypot(abs(x - 0.095) - 0.02, y - 0.078, z + 0.012) - 0.009, 0.012);
    d = soft(d, rod(x, y, z, 0.095, 0.03, -0.04, 0.095, 0.028, 0.0, 0.024, 0.022), 0.02);
    d = soft(d, rod(x, y, z, 0.095, 0.045, 0.0, 0.1, 0.02, 0.1, 0.022, 0.016), 0.03);
    for (let i = 0; i < 5; i++) d = soft(d, rod(x, y, z, 0.078 + i * 0.0115, 0.019, 0.085, 0.07 + i * 0.0155, 0.011, 0.142 - i * 0.007, 0.0085, 0.0062 - i * 0.0005), 0.008);
    return d;
};
/* What you see through the rip: skin over ribs, and a belly that has not eaten for years */
const ribs = (x, y, z) => {
    const w = abs(x);
    let d = soft(egg(x, y - 1.27, z, 0.112, 0.17, 0.066), rod(x, y, z * 1.3, 0, 1.12, 0, 0, 0.98, 0, 0.056, 0.066), 0.05);
    d = dig(d, egg(x, y - 1.085, z - 0.085, 0.075, 0.075, 0.045), 0.03);
    return d - 0.0052 * Math.sin((y + w * 0.55) * 230) * min(max((y - 1.09 - w * 0.2) * 22, 0), 1);
};
const neck = (x, y, z) => {
    const w = abs(x);
    let d = rod(x, y, z, 0, 1.36, -0.012, 0, 1.6, -0.014, 0.034, 0.031);
    d = soft(d, rod(x, y, z, 0, 1.4, 0.02, 0, 1.52, 0.012, 0.012, 0.012), 0.012); // windpipe
    d = soft(d, rod(w, y, z, 0.012, 1.415, 0.035, 0.046, 1.56, 0.004, 0.0075, 0.008), 0.01); // strings on both sides
    return soft(d, rod(w, y, z, 0.012, 1.412, 0.034, 0.13, 1.424, 0.012, 0.0085, 0.009), 0.012); // collarbones
};
const sleeve = (x, y, z) => max(rod(x, y, z, 0.148, 1.4, 0, 0.198, 1.2, 0, 0.046, 0.058) + 0.003 * Math.sin(y * 80 + z * 60), 1.24 + 0.022 * Math.sin(Math.atan2(z, x - 0.19) * 4) - y);
const arm = (x, y, z) => {
    let d = rod(x, y, z, 0.155, 1.395, 0, 0.222, 1.145, 0, 0.027, 0.019);
    d = soft(d, hypot(x - 0.226, y - 1.124, z + 0.006) - 0.0265, 0.012); // elbow
    d = soft(d, rod(x, y, z, 0.219, 1.1, 0.0, 0.257, 0.875, 0.012, 0.0185, 0.012), 0.012); // the two bones of her forearm
    d = soft(d, rod(x, y, z, 0.234, 1.1, -0.004, 0.27, 0.875, 0.0, 0.0185, 0.0115), 0.01);
    return soft(d, hypot(x - 0.274, y - 0.868, z - 0.0) - 0.0135, 0.01);
};
const FINGERS = [0.86, 1, 0.97, 0.8].map((k, i) => { // too long, with a knot at every joint
    const f = (i - 1.5) * 0.0185;
    return [[0.272, 0.797, 0.006 + f], [0.281, 0.797 - 0.074 * k, 0.006 + f * 1.55], [0.274, 0.797 - 0.132 * k, 0.006 + f * 1.85], [0.258, 0.797 - 0.192 * k, 0.006 + f * 2]];
});
const knot = (x, y, z, q, r) => { const u = x - q[0], v = y - q[1], w = z - q[2]; return Math.sqrt(u * u + v * v + w * w) - r; };
const bone = (x, y, z, a, b, r, end) => rod(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r, end);
const hand = (x, y, z) => {
    let d = soft(rod(x, y, z, 0.266, 0.875, 0.002, 0.271, 0.79, -0.02, 0.0145, 0.0105), rod(x, y, z, 0.266, 0.875, 0.014, 0.271, 0.79, 0.032, 0.0145, 0.0105), 0.026);
    for (let i = 0; i < 4; i++) {
        const [a, b, c, e] = FINGERS[i];
        let one = min(bone(x, y, z, a, b, 0.0072, 0.006), bone(x, y, z, b, c, 0.006, 0.0052), bone(x, y, z, c, e, 0.0054, 0.0014));
        one = soft(soft(soft(one, knot(x, y, z, a, 0.0095), 0.006), knot(x, y, z, b, 0.0082), 0.006), knot(x, y, z, c, 0.0068), 0.006);
        d = soft(d, one, 0.006);
    }
    return soft(d, min(rod(x, y, z, 0.266, 0.85, 0.028, 0.262, 0.79, 0.06, 0.0105, 0.0075), rod(x, y, z, 0.262, 0.79, 0.06, 0.25, 0.722, 0.071, 0.0072, 0.0014)), 0.01);
};
/* Her head, from its middle: the face of a real woman who has not eaten for years. It has no holes here. The openings of her eyes and her
   mouth, the torn cheeks, the folds and the pores are cut and painted for every pixel in engine.js (M.face), so they stay sharp from close by.
   engine.js also pulls her jaw down, much further than a jaw can go. */
const EYE = [0.0315, 0.008, 0.0605];
const ball = (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r;
const head = (x, y, z) => {
    const w = abs(x);
    let d = egg(x, y - 0.036, z + 0.018, 0.0735, 0.094, 0.095);
    d = soft(d, egg(x, y + 0.032, z - 0.018, 0.0565, 0.088, 0.061), 0.035);
    d = soft(d, rod(w, y, z, 0.006, 0.034, 0.0765, 0.046, 0.031, 0.059, 0.0082, 0.008), 0.02); // brow
    d = soft(d, rod(w, y, z, 0.036, -0.024, 0.0665, 0.061, -0.01, 0.028, 0.0095, 0.009), 0.022); // cheekbones
    d = dig(d, egg(w - 0.075, y - 0.02, z - 0.045, 0.016, 0.03, 0.03), 0.025); // temples
    d = dig(d, egg(w - 0.063, y + 0.063, z - 0.05, 0.02, 0.029, 0.036), 0.03); // hollow cheeks
    d = dig(d, egg(w - EYE[0], y - EYE[1], z - 0.0945, 0.0215, 0.0165, 0.025), 0.014); // around her eyes
    d = soft(d, ball(w - EYE[0], y - EYE[1], z - EYE[2], 0.0153), 0.006); // eyelids
    d = soft(d, rod(x, y, z, 0, 0.014, 0.0795, 0.0006, -0.026, 0.0985, 0.005, 0.0068), 0.013); // nose
    d = soft(d, ball(w - 0.0096, y + 0.0315, z - 0.0875, 0.0062), 0.007);
    d = dig(d, ball(w - 0.0054, y + 0.0388, z - 0.0915, 0.0036), 0.003);
    d = soft(d, egg(x, y + 0.066, z - 0.055, 0.032, 0.026, 0.03), 0.02); // around her mouth
    d = soft(d, min(rod(w, y, z, 0.053, -0.05, 0.004, 0.0425, -0.098, 0.026, 0.0105, 0.0105), rod(w, y, z, 0.0425, -0.098, 0.026, 0.012, -0.116, 0.065, 0.0105, 0.0125)), 0.024); // jaw
    d = soft(d, ball(w - 0.006, y + 0.112, z - 0.069, 0.0125), 0.014); // chin
    return soft(d, rod(x, y, z, 0, -0.04, -0.024, 0, -0.13, -0.022, 0.038, 0.034), 0.03);
};
const tongue = (x, y, z) => min(rod(x * 0.6, y, z, 0, -0.083, 0.02, 0, -0.0835, 0.05, 0.009, 0.0085), rod(x * 0.6, y, z, 0, -0.0835, 0.05, 0.002, -0.0815, 0.071, 0.0085, 0.006));

/* Faces around everything that is below zero. One point in every small cube that the skin goes through. This runs in the browser of the
   player, so it is written to be fast: it only looks at the blocks of cubes that the skin can be in. */
const PAIRS = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [1, 2, 4].filter((bit) => !(c & bit)).map((bit) => [c, bit])).flat();
const B = 5;
export function net(form, [x0, y0, z0, x1, y1, z1], s, put, faces) {
    const nx = Math.ceil((x1 - x0) / s) + 1, ny = Math.ceil((y1 - y0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1;
    const values = new Float32Array(nx * ny * nz);
    const number = new Int32Array(values.length).fill(-1);
    const blocks = [];
    for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
        const mid = form(x0 + (I + 2) * s, y0 + (J + 2) * s, z0 + (K + 2) * s);
        const empty = abs(mid) > s * 5.2 + 0.008;
        if (!empty) blocks.push(I, J, K);
        for (let k = K; k < min(K + B, nz); k++) for (let j = J; j < min(J + B, ny); j++) for (let i = I, at = I + (j + k * ny) * nx; i < min(I + B, nx); i++) values[at++] = empty ? mid : form(x0 + i * s, y0 + j * s, z0 + k * s);
    }
    const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * nx * ny);
    const each = (from, go) => {
        for (let q = 0; q < blocks.length; q += 3) {
            const [I, J, K] = [blocks[q], blocks[q + 1], blocks[q + 2]];
            for (let k = max(K, from); k < min(K + B, nz - 1); k++) for (let j = max(J, from); j < min(J + B, ny - 1); j++) for (let i = max(I, from); i < min(I + B, nx - 1); i++) go(i, j, k, i + (j + k * ny) * nx);
        }
    };
    const e = s * 0.4;
    each(0, (i, j, k, at) => {
        let below = 0;
        for (let c = 0; c < 8; c++) if (values[at + corner[c]] < 0) below++;
        if (!below || below === 8) return;
        let many = 0, x = 0, y = 0, z = 0;
        for (let n = 0; n < 24; n += 2) {
            const a = PAIRS[n], bit = PAIRS[n + 1];
            const p = values[at + corner[a]], q = values[at + corner[a + bit]];
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            x += (a & 1) + (bit === 1 ? t : 0); y += ((a >> 1) & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0);
            many++;
        }
        x = x0 + (i + x / many) * s; y = y0 + (j + y / many) * s; z = z0 + (k + z / many) * s;
        const a = form(x + e, y - e, z - e), b = form(x - e, y - e, z + e), c = form(x - e, y + e, z - e), d = form(x + e, y + e, z + e);
        const nx_ = a - b - c + d, ny_ = c + d - a - b, nz_ = b + d - a - c;
        const long = Math.sqrt(nx_ * nx_ + ny_ * ny_ + nz_ * nz_) || 1;
        number[at] = put(x, y, z, nx_ / long, ny_ / long, nz_ / long);
    });
    const steps = [1, nx, nx * ny];
    each(1, (i, j, k, at) => {
        const inside = values[at] < 0;
        for (let n = 0; n < 3; n++) {
            if (inside === values[at + steps[n]] < 0) continue;
            const u = steps[(n + 1) % 3], v = steps[(n + 2) % 3];
            const a = number[at - u - v], b = number[at - v], c = number[at], d = number[at - u];
            if (a < 0 || b < 0 || c < 0 || d < 0) continue;
            if (inside) faces.push(a, b, c, a, c, d); else faces.push(a, c, b, a, d, c);
        }
    });
}

export const breathe = () => new Promise((go) => { setTimeout(go); }); // so that the page does not stand still

/* rough: with fewer faces, for her shadow and for when she is far away */
export async function buildNurse(rough = false) {
    const shape = new Shape();
    const holds = []; // which two bones move a point, and how much
    const far = BONES.map(([a, b]) => (x, y, z) => rod(x, y, z, ...a, ...b, 0));
    const skin = (fine, box, step, bones, look, mirror = false, form = rough ? (x, y, z) => fine(x, y, z) - 0.0025 : fine) => net(form, box, rough ? step * 1.75 : step, (x, y, z, nx, ny, nz) => {
        const [material, colour, u, v] = look(x, y, z);
        const near = bones.map(([k, r = 0]) => [k, 1 / (max(far[k](x, y, z) - r, 0) + 0.012) ** 5]).sort((a, b) => b[1] - a[1]);
        const [[a, p], [b, q]] = near.length > 1 ? near : [near[0], [near[0][0], 0]];
        const other = (k) => (mirror ? k + 3 : k);
        const share = Math.round((255 * p) / (p + q));
        holds.push([other(a), other(b), share, 255 - share]);
        shape.cell = -holds.length;
        shape.look(material, colour);
        const open = min(max((form(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01) / 0.01 + form(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03) / 0.03) / 1.7, 0.12), 1); // dark where the light does not come
        return shape.vert(mirror ? -x : x, y, z, mirror ? -nx : nx, ny, nz, u, v, open);
    }, shape.faces);

    const [DEAD, BACK, SLEEVE] = [0xffffff, 0xffffe8, 0xffffd0]; // of her uniform: only the front has buttons, and the sleeves have no blood from her mouth
    skin((x, y, z) => min(cloth(x, y, z), legs(x, y, z)), [-0.24, 0.05, -0.16, 0.24, 1.49, 0.17], 0.0175, [[0, 0.05], [1, 0.05], [2, 0.05], [11, 0.02], [12], [14, 0.02], [15]],
        (x, y, z) => (cloth(x, y, z) < legs(x, y, z) ? [M.dress, rip(x, y, z) < 0.012 ? 0x8d6a5c : z > 0 ? DEAD : BACK, x, y] : [M.skin, y < 0.3 ? 0xc4b0b0 : DEAD, x + z, y]));
    await breathe();
    skin((x, y, z) => max(ribs(x, y, z), rip(x, y, z) - 0.02), [-0.05, 0.99, 0.0, 0.14, 1.27, 0.1], 0.0072, [[0, 0.05], [1, 0.05], [2, 0.05]], (x, y) => [M.skin, 0xd8c4c4, x, y]);
    skin((x, y, z) => max(neck(x, y, z), 1.355 - y), [-0.15, 1.345, -0.06, 0.15, 1.6, 0.06], 0.0085, [[2], [3], [4]], (x, y, z) => [M.skin, z > 0.01 ? 0xc9a4a0 : DEAD, x + z, y]);
    for (const mirror of [false, true]) {
        await breathe();
        skin((x, y, z) => min(sleeve(x, y, z), arm(x, y, z)), [0.08, 0.84, -0.075, 0.3, 1.46, 0.075], 0.0122, [[5], [6]], (x, y, z) => (sleeve(x, y, z) < arm(x, y, z) ? [M.dress, SLEEVE, x + z, y] : [M.skin, y < 0.98 ? 0xb39a9c : DEAD, x + z, y]), mirror);
        skin(hand, [0.235, 0.59, -0.05, 0.3, 0.9, 0.09], 0.0057, [[7]], (x, y, z) => [M.skin, y < 0.655 ? 0x2a1416 : y < 0.72 ? 0x5f3f42 : y < 0.8 ? 0x8f7274 : 0xb39a9c, z * 1.5, y * 1.5], mirror);
        skin(foot, [0.05, -0.004, -0.075, 0.155, 0.13, 0.155], 0.0088, [[12], [13]], (x, y, z) => [M.skin, z > 0.09 ? 0x6a4a4c : 0x9a8080, x + z, y + z], mirror);
    }
    // Her head, with what is on it and in it
    await breathe();
    const [hx, hy, hz] = HEAD;
    skin((x, y, z) => head(x - hx, y - hy, z - hz), [-0.084, hy - 0.142, hz - 0.12, 0.084, hy + 0.138, hz + 0.115], 0.0052, [[4]], (x, y, z) => [M.face, Math.round(255 * min(max((z - hz + 0.12) / 0.24, 0), 1)), x - hx, y - hy]); // blue: how far to the front
    // What moves with her jaw, and what does not. engine.js knows it by the zero and the one.
    const [JAW, SKULL] = [[4, 0, 255, 0], [4, 1, 255, 0]];
    const low = (go, part = JAW) => { const from = shape.cells.length; go(); for (let i = from; i < shape.cells.length; i++) { holds.push(part); shape.cells[i] = -holds.length; } };
    low(() => skin((x, y, z) => tongue(x - hx, y - hy, z - hz), [-0.03, hy - 0.1, hz, 0.03, hy - 0.066, hz + 0.084], 0.0056, [[4]], (x, y, z) => [M.mouth, 0xff8080, x - hx, z - hz]));
    shape.cell = 4;
    shape.move = null;
    // The inside of her mouth: a bag from behind her lips and cheeks to her throat
    const bag = shape.points.length / 13;
    for (let j = 0; j < 7; j++) for (let i = 0; i <= 24; i++) {
        const [t, a] = [j / 6, (i / 24) * 2 * Math.PI];
        const [wide, high] = [0.05 * (1 - t * t), (0.0175 + 0.004 * Math.sin(t * 3)) * (j < 6 ? 1 - 0.4 * t : 0)];
        const [x, y] = [Math.cos(a) * wide, Math.sin(a) * high];
        shape.look(M.mouth, 0x808080).vert(hx + x, hy - 0.069 + y, hz + (0.077 - 13 * x * x) * (1 - t) + 0.034 * t, -Math.cos(a), -Math.sin(a), 0.25, i / 24, t, 1);
        if (i && j) { const at = bag + j * 25 + i; shape.faces.push(at - 26, at - 1, at - 25, at - 1, at, at - 25); }
    }
    for (const x of [-1, 1]) {
        const first = shape.points.length / 13;
        shape.look(M.eye, 0xffffff).ball(hx + x * EYE[0], hy + EYE[1], hz + EYE[2], 0.0139, 0.0139, 0.0139, rough ? 10 : 20, true);
        for (let i = first; i < shape.points.length / 13; i++) [shape.points[i * 13 + 6], shape.points[i * 13 + 7]] = shape.points[i * 13 + 5] > 0 ? [shape.points[i * 13 + 3], shape.points[i * 13 + 4]] : [1, 1];
    }
    // The teeth of a person who did not look after them: none is straight, and two are gone
    const roll = [0.3, 0.8, 0.1, 0.55, 0.95, 0.4, 0.7, 0.2, 0.62, 0.88, 0.15, 0.47];
    const teeth = (up) => {
        const arch = (a, r = 1) => [hx + Math.sin(a) * 0.0245 * r, hz + (up ? 0.051 : 0.048) + Math.cos(a) * 0.0275 * r];
        for (let i = 0; i < 12; i++) {
            const [a, r] = [((i - 5.5) / 5.5) * 1.22, roll[up ? i : 11 - i]];
            const [x, z] = arch(a, 1 + (r - 0.5) * 0.09);
            const wide = (up && (i === 5 || i === 6) ? 0.0042 : 0.0033) * (up ? 1 : 0.86);
            if (i === (up ? 8 : 3)) continue;
            shape.at(x, hy + (up ? -0.0605 - 0.0012 * r : -0.0772 + 0.0016 * r), z, a, 0, (r - 0.5) * 0.28).look(M.teeth, [0xe8dcc4, 0xcbb890, 0x9c8458][Math.floor(r * 2.99)]).ball(0, 0, 0, wide, 0.0056 + 0.001 * r, 0.0026, rough ? 5 : 8);
        }
        shape.move = null;
        shape.look(M.mouth, 0xff8080); // gums
        for (let i = 0; i < 8; i++) { const [p, q] = [arch(-1.35 + i * 0.3375, 0.99), arch(-1.35 + (i + 1) * 0.3375, 0.99)]; shape.tube([p[0], hy + (up ? -0.0555 : -0.083), p[1]], [q[0], hy + (up ? -0.0555 : -0.083), q[1]], 0.0042, 0.0042, 6); }
    };
    low(() => teeth(true), SKULL);
    low(() => teeth(false));
    // The cap of a nurse, bent around her head, and it was white once
    const cap = shape.points.length / 13;
    shape.look(M.cap, 0xffffff);
    for (let i = 0; i <= 28; i++) for (let j = 0; j < 4; j++) {
        const [k, t] = [i / 14 - 1, j / 3];
        const a = k * 1.35;
        const high = 0.05 * (1 - 0.4 * k * k) + 0.002 * Math.sin(i * 1.1);
        const wide = 0.0785 + 0.016 * t * t;
        const [nx, nz] = [Math.sin(a), Math.cos(a)];
        shape.vert(hx + nx * wide + 0.014 * t * t, hy + 0.092 + t * high - 0.03 * (1 - nz) * (1 - t) - 0.02 * (1 - nz) + nx * 0.011, hz - 0.03 + nz * (wide + 0.01), nx, 0.2, nz, a * 0.085, t * 0.056, 0.45 + 0.55 * t);
        if (i && j) { const at = cap + i * 4 + j; shape.faces.push(at - 5, at - 1, at - 4, at - 1, at, at - 4); }
    }
    return shape.pack((p, from, cell) => (cell < 0 ? holds[-cell - 1] : [cell, cell, 255, 0]));
}


/* Moving ------------------------------------------------------------------------------------------------------- */

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const long = hypot(...a) || 1; return a.map((v) => v / long); };
const spin = (v, k, a) => { const [c, s, d, x] = [Math.cos(a), Math.sin(a), dot(k, v), cross(k, v)]; return v.map((e, i) => e * c + x[i] * s + k[i] * d * (1 - c)); };
const frame = (way, toward) => { const y = unit(way); const z = unit(add(toward, y, -dot(toward, y))); return [cross(y, z), y, z]; };
const REST = BONES.map(([a, b], k) => frame(add(b, a, -1), k % 3 === 1 && k > 12 ? [0, 1, 0] : [0, 0, 1])); // 13 and 16 are the feet
const UP = [0, 1, 0];
const [STRANDS, KNOTS] = [116, 10]; // every one is a lock of about twelve hairs (M.hair in engine.js)
const ORDER = [[0, 3], [1, 2]]; // which hand and foot move together

export class Nurse {
    constructor(engine, shape) {
        this.engine = engine;
        this.shape = shape;
        this.bones = new Float32Array(17 * 16);
        if (shape.outline && engine.real.child) { // what is behind her face, once for all of her bodies
            shape.maw ??= engine.real.child.dress(makeMaw(shape.outline), 'girl');
            this.halves = new Float32Array(17 * 16);
        }
        this.limbs = [0, 1, 2, 3].map(() => ({ spot: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], step: 1 }));
        Object.assign(this, { x: 0, z: 0, turn: 0, speed: 0, rear: 0, jaw: 0.2, wide: 0.2, gone: 1, light: 0, roll: 0, rollTo: 0, twist: 0, twistTo: 0, look: [0, 1, 0], face: [0, 0, 1], life: Math.random() * 99, next: 0, reach: 0, spread: 0, lift: 0, cling: 0, climb: 0, hang: 0, fly: 0, low: 0, limp: 0, split: 0 }); // cling: where she wants to be. 0 the floor, 1 the wall to her left, -1 the one to her right, 2 the ceiling. climb: how far she is.
        // spread: her arms go around you and not at you. fly: metres in the air. split: 1 when her face is open. low: 1 when she is about to leap. limp: 1 when a dart put her down.
        this.makeHair();
    }

    /* She is somewhere else at once */
    put(x, z, turn = this.turn) {
        Object.assign(this, { x, z, turn, speed: 0, fresh: true, climb: this.cling, fly: 0, split: 0 });
    }

    /* Turns what was worked out on the floor to the wall or to the ceiling: [three axes, and a spot] */
    surface(f, side) {
        const a = this.climb * Math.PI / 2; // she turns around the way she goes
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const wall = CELL / 2 - THIN; // from the middle of the corridor to its wall
        const away = hypot(c * HIGH / 2, s * wall); // from the middle of the corridor to what she is on
        const up = [side[0] * -s, c, side[2] * -s];
        const left = [side[0] * c, s, side[2] * c];
        const turn = (v) => { const [l, u, w] = [dot(v, side), v[1], dot(v, f)]; return [left[0] * l + up[0] * u + f[0] * w, left[1] * l + up[1] * u, left[2] * l + up[2] * u + f[2] * w]; };
        const from = [this.x - up[0] * away, HIGH / 2 - up[1] * away, this.z - up[2] * away];
        return {
            turn,
            out: (p) => add(turn([p[0] - this.x, p[1], p[2] - this.z]), from),
            in: (p) => { const d = add(p, from, -1); const [l, u, w] = [dot(d, left), dot(d, up), dot(d, f)]; return [side[0] * l + f[0] * w + this.x, u, side[2] * l + f[2] * w + this.z]; },
        };
    }

    /* ms: since the last picture. calls step(x, z, fast) when a hand or a foot lands, and crack() when a joint does. */
    pose(ms, eye, sounds = {}) {
        const s = min(ms, 60) / 1000;
        this.life += s;
        const { life, rear } = this;
        const f = [Math.sin(this.turn), 0, Math.cos(this.turn)];
        const side = cross(f, UP);
        const fast = min(this.speed / 3.5, 1.3);
        let rest = ((this.cling - this.climb + 10) % 4) - 2; // the short way around
        if (rest === -2) rest *= -(this.via || -1); // both ways are as long: along the wall that is there
        const most = s * (this.cling ? 2.6 : 2.6 + 1.5 * this.speed + 5 * this.limp); // down is faster: she falls
        this.climb = this.fresh ? this.cling : ((this.climb + min(max(rest, -most), most) + 10) % 4) - 2;
        const on = abs(this.climb) > 0.001 ? this.surface(f, side) : null;
        const real = eye;
        let aim = on ? on.in(this.look) : this.look;
        if (on) eye = on.in(eye);
        const { fly, low, limp } = this;
        if (fly) [aim, eye] = [add(aim, UP, -fly), add(eye, UP, -fly)]; // all of her is lifted at the end

        // Suddenly a part of her turns, as no body should
        if (life > this.next) {
            this.next = life + 0.5 + Math.random() * (2.6 - fast);
            if (Math.random() < 0.5) this.rollTo = [0, 0, Math.PI, 0.7, -0.8, -Math.PI][Math.floor(Math.random() * 6)];
            this.twistTo = (Math.random() - 0.5) * 1.1;
            sounds.crack?.();
        }
        const snap = 1 - Math.exp(-s * 16);
        this.roll += (this.rollTo * (1 - rear) + (rear > 0.4 ? Math.PI + 0.25 * Math.sin(life * 31) * this.jaw * 0.2 : 0) - this.roll) * snap;
        this.twist += (this.twistTo - this.twist) * snap;
        this.wide += (this.jaw - this.wide) * snap;

        // Feet and hands first: where they stand, and where they should
        this.limbs.forEach((limb, k) => {
            const sign = k % 2 ? -1 : 1;
            const [ahead, out] = k < 2 ? [0.36 + 0.1 * limp - 0.1 * low, 0.23 + 0.3 * limp] : [-0.52 + 0.42 * rear - 0.12 * limp + 0.12 * low - (fly > 0.05 ? 0.55 : 0), 0.19 - 0.06 * rear + 0.24 * limp]; // in the air her legs hang behind her
            const home = [this.x + f[0] * (ahead + this.speed * 0.09) + side[0] * out * sign, 0, this.z + f[2] * (ahead + this.speed * 0.09) + side[2] * out * sign];
            if (this.fresh || this.fly > 0.05) Object.assign(limb, { spot: home, from: home, to: home, step: 1 }); // nothing to stand on
            const away = hypot(home[0] - limb.spot[0], home[2] - limb.spot[2]);
            const others = ORDER.find((pair) => !pair.includes(k)).some((o) => this.limbs[o].step < 0.6);
            if (limb.step >= 1 && away > 0.13 + 0.17 * fast && !others) Object.assign(limb, { from: limb.spot, step: 0 });
            if (limb.step < 1) {
                limb.step = min(1, limb.step + s / (0.24 - 0.14 * min(fast, 1)));
                limb.to = home;
                const t = limb.step * limb.step * (3 - 2 * limb.step);
                limb.spot = mix(limb.from, limb.to, t);
                limb.spot[1] = Math.sin(Math.PI * limb.step) * (k < 2 ? 0.17 : 0.12);
                if (limb.step === 1) { limb.spot[1] = 0; const [x, y, z] = on ? on.out(limb.spot) : limb.spot; sounds.step?.(x, z, fast, k < 2, y); }
            }
        });
        const lean = this.limbs.map(({ spot }) => spot[1]);

        // Her body between them
        const tip = rear * 1.42;
        const F = add(f.map((v) => v * Math.cos(tip)), UP, Math.sin(tip)); // from her hips to her head
        const B = add(UP.map((v) => v * Math.cos(tip)), f, -Math.sin(tip)); // where her belly is
        const sway = (lean[0] - lean[1]) * 0.35;
        const bob = 0.012 * Math.sin(life * 2.3) + (lean[0] + lean[1]) * 0.12;
        const hips = add([this.x - f[0] * 0.26 * (1 - rear), (0.43 + 0.46 * rear) * (1 - 0.42 * low - 0.68 * limp) + bob * 0.6 + (lean[2] + lean[3]) * 0.1 + this.lift, this.z - f[2] * 0.26 * (1 - rear)], side, -sway * 0.3);
        const bend = [0.36, 0.1, -0.26]; // she is arched like a bridge
        const spine = [hips];
        [0.15, 0.17, 0.19].forEach((long, i) => spine.push(add(spine[i], unit(add(add(F, B, bend[i] * (1 - rear * 1.5) * (1 - 0.8 * limp)), side, sway * (i - 1))), long)));
        const bellies = [0, 0.4, 1].map((k) => spin(B, F, this.twist * k + sway));
        for (let i = 0; i < 3; i++) this.set(i, spine[i], add(spine[i + 1], spine[i], -1), bellies[i]);
        const across = unit(cross(unit(add(spine[3], spine[2], -1)), bellies[2])); // to her left

        // Her head looks where she wants, but not through her own back
        const neck = add(spine[3], unit(add(add(F, B, (-0.62 + 0.75 * limp) * (1 - rear)), side, 0.2 * Math.sin(life * 0.9))), 0.1);
        this.set(3, spine[3], add(neck, spine[3], -1), bellies[2]);
        let want = unit(add(aim, neck, -1));
        const ahead = dot(want, f);
        if (ahead < 0.15 && !rear) want = unit(add(want, f, 0.35 - ahead));
        this.face = unit(mix(this.face, want, this.fresh ? 1 : 1 - Math.exp(-s * 9)));
        const crown = spin(unit(add(UP.map((v) => -v), this.face, this.face[1])), this.face, this.roll + 0.1 * Math.sin(life * 1.7) + (fast > 0.6 ? 0.16 * Math.sin(life * 23) : 0));
        this.set(4, neck, crown, this.face);
        this.headAt = add(neck, crown, 0.085);

        // Arms and legs reach for their spots. hands: where a hand must be, whatever it was doing.
        for (let k = 0; k < 4; k++) {
            const sign = k % 2 ? -1 : 1;
            const { spot } = this.limbs[k];
            if (k < 2) {
                const root = add(add(spine[3], F, -0.045), across, 0.152 * sign);
                const claw = add(add(add(root, unit(add(eye, root, -1)), 0.46), UP, -0.04 - 0.1 * this.spread + 0.05 * Math.sin(life * 27 + k * 2)), side, (0.34 * this.spread - 0.05) * sign);
                const goal = this.hands?.[k] ?? mix(add(spot, UP, 0.034), claw, this.reach);
                const elbow = this.limb(5 + k * 3, root, goal, UPPER, FORE, add(add(UP.map((v) => v * (1 - 0.8 * limp)), side, (0.75 + limp) * sign), f, 0.45), 1);
                const flat = unit(mix(add(f, side, 0.5 * sign), unit(add(eye, root, -1)), this.reach));
                const way = unit(add(flat, UP, -spot[1] * 2.2));
                this.set(7 + k * 3, elbow.end, way, cross(k ? UP : [0, -1, 0], way));
                if (k) this.palm = add(elbow.end, unit(way), 0.075);
            } else {
                const root = add(hips, across, 0.085 * sign);
                const ankle = this.limb(11 + (k - 2) * 3, root, add(spot, UP, 0.075), THIGH, SHIN, add(add(UP.map((v) => v * (1 - rear) * (1 - 0.8 * limp)), side, (0.42 + limp) * sign), B, 0.8 * rear), -1);
                this.set(13 + (k - 2) * 3, ankle.end, add(add(f.map((v) => -v), UP, -0.3 - spot[1] * 3), side, 0.25 * sign), UP);
            }
        }
        if (on) {
            const m = this.bones;
            for (let k = 0; k < BONES.length; k++) {
                for (let c = 0; c < 3; c++) m.set(on.turn([m[k * 16 + c * 4], m[k * 16 + c * 4 + 1], m[k * 16 + c * 4 + 2]]), k * 16 + c * 4);
                m.set(on.out([m[k * 16 + 12], m[k * 16 + 13], m[k * 16 + 14]]), k * 16 + 12);
            }
            this.headAt = on.out(this.headAt);
        }
        this.hipsAt = on ? on.out(hips) : hips;
        if (fly) { // in the air
            for (let k = 0; k < BONES.length; k++) this.bones[k * 16 + 13] += fly;
            for (const at of ['headAt', 'hipsAt']) this[at] = add(this[at], UP, fly);
        }
        this.moveHair(s, real);
        this.fresh = false;
    }

    /* What engine.js draws of her. While her face is open, her own mouth is shut. */
    drawn(light) {
        if (this.gone > 0.98) return [];
        const gone = this.gone < 0.03 ? 0 : this.gone;
        const split = this.halves ? max(this.split, 0) : 0;
        const all = [{ shape: this.shape, bones: this.bones, jaw: this.wide * (1 - 0.92 * min(split * 1.4, 1)), split, hair: this.hair, light, gone }];
        if (split > 0.02) all.push({ shape: this.shape.maw, bones: bendMaw(this.halves, this.bones, split, this.life), jaw: 0, light, gone });
        return all;
    }

    /* Two bones from a root to a goal, bent towards pole */
    limb(k, root, goal, one, two, pole, front) {
        const way = add(goal, root, -1);
        const far = min(hypot(...way), (one + two) * 0.998);
        const w = unit(way);
        const out = unit(add(pole, w, -dot(pole, w)));
        const along = (one * one - two * two + far * far) / (2 * far);
        const joint = add(add(root, w, along), out, Math.sqrt(max(one * one - along * along, 0)));
        const end = add(root, w, far);
        const ref = out.map((v) => v * -front);
        this.set(k, root, add(joint, root, -1), ref);
        this.set(k + 1, joint, add(end, joint, -1), ref);
        return { joint, end };
    }

    /* Moves a bone so that it starts at a point, goes one way, and its front looks another way */
    set(k, from, way, toward) {
        const [now, rest] = [frame(way, toward), REST[k]];
        const m = this.bones;
        const at = BONES[k][0];
        for (let c = 0; c < 3; c++) {
            for (let r = 0; r < 3; r++) m[k * 16 + c * 4 + r] = now[0][r] * rest[0][c] + now[1][r] * rest[1][c] + now[2][r] * rest[2][c];
        }
        for (let r = 0; r < 3; r++) m[k * 16 + 12 + r] = from[r] - m[k * 16 + r] * at[0] - m[k * 16 + 4 + r] * at[1] - m[k * 16 + 8 + r] * at[2];
        m[k * 16 + 15] = 1;
    }

    /* Long hair that hangs from her head to the floor and follows her */
    makeHair() {
        const { roots } = this.shape; // spots on her real scalp
        this.roots = roots ? roots.map((at, i) => ({ across: i % 11 === 0, at, long: (0.36 + 0.34 * ((i * 0.37) % 1)) / (KNOTS - 1), wide: 0.012 + 0.011 * ((i * 0.71) % 1) })) : Array.from({ length: STRANDS }, (_, i) => {
            const [a, b] = [i * 2.4, 0.15 + 1.45 * ((i * 0.618) % 1)]; // around her head, and from the top down
            const [x, y, z] = [Math.sin(b) * Math.sin(a) * 0.079, 0.022 + Math.cos(b) * 0.107, Math.sin(b) * Math.cos(a) * 0.098 - 0.012];
            const front = z > 0.03 && y < 0.1;
            return { across: i % 13 === 0, at: [HEAD[0] + (front ? Math.sign(x || 1) * (0.05 + 0.02 * ((i * 0.29) % 1)) : x), HEAD[1] + (front ? 0.085 - 0.05 * ((i * 0.53) % 1) : y), HEAD[2] + (front ? 0.02 : z)], long: (0.42 + 0.34 * ((i * 0.37) % 1)) / (KNOTS - 1), wide: 0.008 + 0.007 * ((i * 0.71) % 1) };
        });
        const many = this.roots.length;
        this.fine = roots ? 3 : 2; // so many pieces between two knots
        const points = (KNOTS - 1) * this.fine + 1;
        this.skull = roots ? [0.083, 0.128, 0.11, 0.008] : [0.086, 0.118, 0.108, 0.01];
        this.knots = new Float32Array(many * KNOTS * 3);
        this.before = new Float32Array(many * KNOTS * 3);
        const bytes = new ArrayBuffer(many * points * 2 * STRIDE);
        this.hairFloats = new Float32Array(bytes);
        this.hairSmall = new Int8Array(bytes);
        const large = new Uint8Array(bytes);
        const faces = [];
        for (let i = 0; i < many; i++) for (let j = 0; j < points; j++) {
            const v = (i * points + j) * 2;
            for (const k of [v, v + 1]) { large.set([255, 255, 255, M.hair], k * STRIDE + 24); this.hairFloats.set([i * 2 + (k - v), j / (points - 1)], k * 8 + 4); this.hairSmall[k * STRIDE + 15] = 127; }
            if (j) faces.push(v - 2, v - 1, v, v - 1, v + 1, v);
        }
        this.hair = this.engine.upload({ bytes, faces: new Uint32Array(faces), count: faces.length }, this.engine.gl.DYNAMIC_DRAW);
    }

    moveHair(s, eye) {
        const { knots: p, before: o, bones: m, hairFloats: out, hairSmall: small } = this;
        const [hx, hy, hz] = this.headAt;
        const drop = 9.8 * s * s;
        const [wide_, high_, deep_, back_] = this.skull;
        const { roots } = this.shape;
        const { fine } = this;
        const points = (KNOTS - 1) * fine + 1;
        const free = 0.07 + 0.1 * this.split; // so far to the left and to the right there is no hair over her face
        for (let i = 0; i < this.roots.length; i++) {
            const { at, long, wide, across } = this.roots[i];
            for (let j = 0; j < KNOTS; j++) {
                const k = (i * KNOTS + j) * 3;
                if (!j || this.fresh) {
                    for (let r = 0; r < 3; r++) p[k + r] = m[64 + r] * at[0] + m[68 + r] * at[1] + m[72 + r] * at[2] + m[76 + r] - (r === 1 ? j * long : 0);
                    o.set(p.subarray(k, k + 3), k);
                    if (!j) continue;
                }
                for (let r = 0; r < 3; r++) { const v = p[k + r]; p[k + r] += min(max((v - o[k + r]) * (roots ? 0.8 : 0.88), r === 1 ? -0.05 : -0.02), 0.02) - (r === 1 ? drop : 0); o[k + r] = v; } // wet hair does not fly up
                let [dx, dy, dz] = [p[k] - hx, p[k + 1] - hy, p[k + 2] - hz]; // not through her head
                const [lx, ly, lz] = [64, 68, 72].map((c) => dx * m[c] + dy * m[c + 1] + dz * m[c + 2]); // seen from her head
                const in_ = hypot(lx / wide_, ly / high_, (lz + back_) / deep_);
                if (in_ < 1) { const out_ = 1 / max(in_, 0.2) - 1; for (const q of [p, o]) { q[k] += dx * out_; q[k + 1] += dy * out_; q[k + 2] += dz * out_; } }
                if ((!across || this.split > 0.1) && lz > 0 && ly > -0.26 && ly < 0.08 && abs(lx) < free) { const out_ = ((lx < 0 ? -free : free) - lx) * 0.5; for (let r = 0; r < 3; r++) { p[k + r] += m[64 + r] * out_; o[k + r] += m[64 + r] * out_; } } // you must see her face
                [dx, dy, dz] = [p[k] - p[k - 3], p[k + 1] - p[k - 2], p[k + 2] - p[k - 1]];
                const far = hypot(dx, dy, dz) || 1;
                p[k] = p[k - 3] + (dx / far) * long; p[k + 1] = max(p[k - 2] + (dy / far) * long, 0.012); p[k + 2] = p[k - 1] + (dz / far) * long;
            }
            const [first, last] = [i * KNOTS * 3, (i * KNOTS + KNOTS - 1) * 3];
            for (let j = 0; j < points; j++) {
                const t = (j % fine) / fine;
                const k = first + ((j - (j % fine)) / fine) * 3;
                const [b, c, d] = [max(k - 3, first), min(k + 3, last), min(k + 6, last)];
                const at_ = (r) => { const [u, v, w, x] = [p[b + r], p[k + r], p[c + r], p[d + r]]; return v + 0.5 * t * (w - u + t * (2 * u - 5 * v + 4 * w - x + t * (3 * (v - w) + x - u))); }; // round through all knots
                const n_ = (j * 2) / fine;
                const curl = 0.007 * Math.sin(n_ * (0.5 + (i % 7) * 0.09) + i * 1.7) * min(n_ / 5, 1);
                const [x, y, z] = [at_(0) + curl, max(at_(1), 0.01), at_(2) + 0.7 * curl * ((i % 3) - 1)];
                const from = t ? k : b;
                const [wx, wy, wz, ex, ey, ez] = [p[c] - p[from], p[c + 1] - p[from + 1], p[c + 2] - p[from + 2], eye[0] - x, eye[1] - y, eye[2] - z];
                const [fx, fy, fz] = [wy * ez - wz * ey, wz * ex - wx * ez, wx * ey - wy * ex];
                const half = (wide * (1 - 0.45 * (j / points))) / (hypot(fx, fy, fz) || 1);
                const [l, o_] = [hypot(ex, ey, ez) || 1, 3];
                const [nx, ny, nz] = [ex / l + (x - hx) * o_, ey / l + (y - hy) * o_, ez / l + (z - hz) * o_];
                const n = 127 / (hypot(nx, ny, nz) || 1);
                for (let e = 0; e < 2; e++) {
                    const v = (i * points + j) * 2 + e;
                    const s_ = e ? half : -half;
                    out[v * 8] = x + fx * s_; out[v * 8 + 1] = y + fy * s_; out[v * 8 + 2] = z + fz * s_;
                    const [tx, ty, tz] = [nx * n + fx * s_ * 60 / wide, ny * n + fy * s_ * 60 / wide, nz * n + fz * s_ * 60 / wide]; // round, not flat
                    const t_ = 127 / (hypot(tx, ty, tz) || 1);
                    small[v * STRIDE + 12] = tx * t_; small[v * STRIDE + 13] = ty * t_; small[v * STRIDE + 14] = tz * t_;
                }
            }
        }
        const { gl } = this.engine;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.hair.points);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
    }
}
