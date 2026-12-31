/* What fall.js shows when you die: you, on your face with a head that comes off, or on your back with ribs that open. And what does it to you:
   a mouth that closes around you, and two arms. All of it is built here, like the old nurse in nurse.js, and has the materials of child.js. */

import { M, Shape } from './models.js';
import { breathe, dig, egg, net, rod, soft } from './nurse.js';
import { fang, say } from './petals.js';
import { sheet } from './maw.js';

const { abs, cos, hypot, max, min, PI, sin } = Math;
const clamp = (v) => min(max(v, 0), 1);
const roll = (i) => { const v = sin(i * 71.3) * 4375.5; return v - Math.floor(v); };

/* Which bone moves what */
export const [BODY, POOL, SPLASH, HEAD, TRAIL, LAMP, DROPS, HEART, RIBS] = [0, 1, 2, 3, 4, 5, [6, 7, 8, 9, 10, 11], 4, [[6, 7, 8], [9, 10, 11]]];
export const [NECK, NAPE, COLLAR] = [12, 13, 14]; // what hangs out of the body and out of the head when they are apart, and what is around your neck when they are not
export const [THROAT, JAWS] = [0, [1, 2]];
export const [FIST, CLAWS] = [0, [1, 2]];
/* You lie along z, with your head to the front. Where the middle of your head is, where your neck was cut, your feet, your heart, and where a side of your ribs turns */
export const [SKULL, CUT, FEET, BEATS, HINGE] = [[0.02, 0.098, 0.665], [0.004, 0.108, 0.55], -1.13, [0.012, 0.14, 0.265], [0.128, 0.13]];
export const TORCH = [-0.2, 0.03, 1.24]; // your flashlight

const [BLOOD, BONE] = [0x5c0a07, 0xcdbf9c];
const skin = (rip = 0.12) => (x, y, z) => [M.wax, say(1, 0, rip), x, z]; // without bruises: nobody would see it in the dark
const cloth = (colour, [cx, cz], more = 0) => (x, y, z) => [M.wool, colour, clamp(1.05 - hypot(x - cx, (z - cz) * 0.72) * (2.6 - more)) + 0.5 * clamp(1 - y / 0.05) * clamp(1.3 - hypot(x, z - 0.35) * 1.4), 0];
const folds = (x, y, z) => 0.0045 * sin(z * 52 + 9 * sin(x * 13 + 1)) * sin(x * 21 + z * 9) + 0.003 * sin(z * 95 + x * 60);
export const former = (shape) => (what, box, fine, look) => net(what, box, fine, (x, y, z, ...way) => { const [material, colour, u, v] = look(x, y, z); return shape.look(material, colour).vert(x, y, z, ...way, u, v, clamp(0.35 + y * 9)); }, shape.faces);
/* Where two materials meet, a triangle has only one of them, or the colour of one would be read as something else by the other */
function part(shape) {
    const { points, faces, cells } = shape;
    for (let i = 0; i < faces.length; i += 3) for (const j of [i, i + 1]) {
        const [mine, last] = [faces[j] * 13, faces[i + 2] * 13];
        if (points[mine + 11] === points[last + 11]) continue;
        const cell = cells[faces[j]];
        faces[j] = points.length / 13;
        points.push(...points.slice(mine, mine + 6), ...points.slice(last + 6, last + 12), points[mine + 12]);
        cells.push(cell);
    }
    return shape;
}
export const pack = (shape, dress, who = 'boy') => dress(part(shape).pack((p, from, cell) => (Array.isArray(cell) ? cell : [max(cell, 0), max(cell, 0), 255, 0])), who);

/* A hand on the floor: its wrist is at a, c. way: 1 to the front, -1 to the back */
function hand(x, y, z, a, c, way) {
    const [u, w] = [x - a, (z - c) * way];
    let d = soft(egg(u, y - 0.028, w - 0.052, 0.039, 0.016, 0.05), rod(u, y, w, 0.01, 0.04, -0.03, 0, 0.032, 0.03, 0.026, 0.022), 0.02);
    for (let i = 0; i < 4; i++) { // knuckle, middle, tip
        const f = i - 1.5;
        const long = 0.094 - 0.014 * abs(f - 0.3);
        const [mx, my, mz, tx, tz] = [f * 0.027, 0.036 + 0.012 * roll(i + 2), 0.092 + long * 0.46, f * 0.034 + 0.006 * (roll(i) - 0.5), 0.092 + long];
        d = soft(d, min(rod(u, y, w, f * 0.0185, 0.03, 0.088, mx, my, mz, 0.0088, 0.0074), rod(u, y, w, mx, my, mz, tx, 0.0105, tz, 0.0074, 0.0058)), 0.0045);
    }
    return soft(d, min(rod(u, y, w, -0.028, 0.026, 0.028, -0.057, 0.02, 0.066, 0.0112, 0.0086), rod(u, y, w, -0.057, 0.02, 0.066, -0.066, 0.011, 0.097, 0.0086, 0.0066)), 0.008);
}
function shoes(x, y, z, [a, b], up) { // up: the toes point to the ceiling
    const one = ([p, q, turn]) => {
        const [u, w] = [(x - p) * cos(turn) - (z - q) * sin(turn), (x - p) * sin(turn) + (z - q) * cos(turn)];
        return up ? max(egg(u, y - 0.1, w, 0.045, 0.125, 0.06), -w - 0.042) : max(egg(u, y - 0.058, w, 0.047, 0.06, 0.125), y - 0.1) + 0.0012 * sin(w * 260);
    };
    return min(one(a), one(b));
}

/* The flashlight still shines. The pool grows, and flows over what splashed. */
function floor(shape) {
    const [x, y, z] = TORCH;
    shape.cell = LAMP;
    shape.look(M.steel, 0x4a4a48).tube([x - 0.05, y, z + 0.17], [x - 0.012, y, z + 0.05], 0.0165, 0.0165, 14).tube([x - 0.012, y, z + 0.05], [x, y, z + 0.012], 0.0165, 0.029, 14);
    shape.look(M.spark, 0xfff2d8).ball(x, y, z + 0.014, 0.026, 0.026, 0.006, 14);
    const disc = (a, b, wide, long, turn, sides, height) => {
        const first = shape.points.length / 13;
        const [c, s] = [cos(turn), sin(turn)];
        shape.look(M.pool, 0xffffff).vert(a, height, b, 0, 1, 0, 0, 0);
        for (let i = 0; i <= sides; i++) { const g = i / sides * PI * 2; const [u, w] = [cos(g), sin(g)]; shape.vert(a + u * wide * c + w * long * s, height, b - u * wide * s + w * long * c, 0, 1, 0, u, w); if (i) shape.faces.push(first, first + i + 1, first + i); }
    };
    shape.cell = POOL;
    disc(0, 0, 1, 1, 0, 40, 0.0015);
    shape.cell = SPLASH;
    for (let i = 0; i < 95; i++) { // it went everywhere when you hit the floor
        const [a, far, size] = [i * 2.4 + roll(i), 0.3 + 1.15 * roll(i * 3) ** 1.5, 0.006 + 0.03 * roll(i * 7) ** 3];
        disc(sin(a) * far, cos(a) * far, size * 1.5, size * (1.7 + 3.4 * roll(i * 5) * far), a, 9, 0);
    }
    return disc;
}

/* On your face. The head is on its own, and under it is what the teeth left. */
async function prone(dress) {
    const shape = new Shape();
    const form = former(shape);
    shape.cell = BODY;
    form((x, y, z) => {
        let d = soft(egg(x, y - 0.112, z - 0.26, 0.192, 0.112, 0.25), egg(x, y - 0.1, z + 0.03, 0.166, 0.1, 0.2), 0.08);
        d = soft(d, rod(x, y, z, -0.15, 0.112, 0.42, 0.15, 0.112, 0.42, 0.07), 0.06);
        d = soft(d, rod(x, y, z, -0.17, 0.1, 0.41, -0.34, 0.062, 0.19, 0.058, 0.05), 0.04); // this arm lies next to you
        d = soft(d, rod(x, y, z, -0.34, 0.062, 0.19, -0.31, 0.05, -0.07, 0.05, 0.042), 0.03);
        d = soft(d, rod(x, y, z, 0.17, 0.1, 0.43, 0.385, 0.066, 0.6, 0.058, 0.05), 0.04); // and this one wanted to hold on to something
        d = soft(d, rod(x, y, z, 0.385, 0.066, 0.6, 0.3, 0.046, 0.84, 0.05, 0.041), 0.03);
        d = soft(d, rod(x, y, z, -0.075, 0.165, 0.47, 0.075, 0.165, 0.47, 0.04), 0.03); // the hood
        d = soft(d, egg(x, y - 0.178, z - 0.39, 0.092, 0.036, 0.085), 0.025);
        return d + folds(x, y, z);
    }, [-0.44, -0.035, -0.28, 0.48, 0.24, 0.92], 0.0125, cloth(0x3b4148, [0.02, 0.34]));
    await breathe();
    form((x, y, z) => {
        let d = egg(x, y - 0.1, z + 0.15, 0.158, 0.098, 0.15);
        d = soft(d, rod(x, y, z, -0.083, 0.092, -0.2, -0.12, 0.07, -0.62, 0.085, 0.062), 0.04);
        d = soft(d, rod(x, y, z, -0.12, 0.07, -0.62, -0.15, 0.062, -1.03, 0.06, 0.05), 0.02);
        d = soft(d, rod(x, y, z, 0.083, 0.092, -0.2, 0.31, 0.07, -0.5, 0.085, 0.062), 0.04);
        d = soft(d, rod(x, y, z, 0.31, 0.07, -0.5, 0.17, 0.06, -0.89, 0.06, 0.05), 0.02);
        return d + folds(z * 0.6, y, x * 1.3) * 0.9;
    }, [-0.24, -0.035, -1.1, 0.4, 0.22, 0.02], 0.0135, cloth(0x27303f, [0.02, 0.34]));
    await breathe();
    form((x, y, z) => shoes(x, y, z, [[-0.17, -1.13, 0.2], [0.12, -1, -0.35]]), [-0.26, -0.01, -1.28, 0.22, 0.13, -0.86], 0.011, () => [M.wool, 0x15120f, 0.1, 0]);
    form((x, y, z) => hand(x, y, z, 0.285, 0.855, 1), [0.18, -0.004, 0.8, 0.37, 0.09, 1.07], 0.0036, skin());
    form((x, y, z) => hand(x, y, z, -0.31, -0.085, -1), [-0.42, -0.004, -0.31, -0.22, 0.09, -0.03], 0.005, skin());
    await breathe();

    // Both ends of your neck: what hangs out of it, the bone, and the hole that you breathed through
    const torn = (x, y) => 0.55 + 0.012 * sin(x * 190 + y * 70) + 0.008 * sin(y * 240 - x * 60);
    const inside = (x, y) => { const far = hypot(x - 0.004, y - 0.108); return far < 0.013 ? [M.enamel, BONE] : hypot(x - 0.004, y - 0.079) < 0.0105 ? [M.black, 0] : [M.meat, say(0.4, 0.3, 0.2 + 0.6 * roll(Math.round(x * 90) + 7 * Math.round(y * 90)))]; };
    const raw = (x, y, z, near) => (near > -0.007 ? [...inside(x, y), x * 1.6, y * 1.6] : [M.wax, say(1, 0, clamp(1 + near * 14)), x, z]);
    form((x, y, z) => max(rod(x, y, z, 0, 0.114, 0.42, 0.004, 0.106, 0.62, 0.057, 0.051), z - torn(x, y)), [-0.07, 0.03, 0.42, 0.08, 0.18, 0.575], 0.0052, (x, y, z) => raw(x, y, z, z - torn(x, y)));
    const strings = (to) => {
        for (let i = 0; i < 9; i++) {
            const [a, r, long] = [i * 0.7 + roll(i), 0.018 + 0.026 * roll(i * 3), 0.03 + 0.06 * roll(i * 5)];
            const [x, y] = [0.004 + sin(a) * r, 0.108 + cos(a) * r];
            const line = [0, 1, 2, 3, 4].map((j) => [x + sin(a) * 0.05 * (j / 4) ** 2, max(0.006, y - 0.1 * (j / 4) ** 2 * roll(i * 7)), torn(x, y) - to * 0.004 + to * long * j / 4]);
            shape.look(i % 3 ? M.rubber : M.meat, i % 3 ? BLOOD : say(0.6, 0.3, 0.5));
            for (let j = 1; j < 5; j++) shape.tube(line[j - 1], line[j], 0.0052 - 0.001 * j, 0.0042 - 0.001 * j, 6);
        }
        shape.look(M.enamel, BONE).ball(0.004, 0.108, torn(0.004, 0.108) + to * 0.006, 0.0125, 0.0125, 0.011, 9);
    };
    shape.cell = NECK;
    strings(1);
    shape.cell = COLLAR; // of your sweater. Under it is the cut, for when your head is still on.
    form((x, y, z) => max(rod(x, y, z, 0, 0.113, 0.44, 0.006, 0.105, 0.62, 0.071, 0.064) + 0.0016 * sin(z * 210 + 5 * sin(x * 40)), z - 0.59 - 0.004 * sin(x * 70)), [-0.09, 0.015, 0.43, 0.1, 0.2, 0.605], 0.0065, (x, y, z) => [M.wool, 0x3b4148, 0.5 + 0.3 * clamp((z - 0.5) * 10), 0]);
    shape.cell = HEAD;
    const face = (x, y, z) => x > 0.052 && z < 0.735 && y < 0.142;
    form((x, y, z) => {
        let d = soft(egg(x - 0.02, y - 0.098, z - 0.665, 0.076, 0.088, 0.104), rod(x, y, z, 0.003, 0.108, 0.5, 0.012, 0.1, 0.6, 0.053, 0.05), 0.03);
        d = soft(d, rod(x, y, z, 0.092, 0.092, 0.7, 0.112, 0.088, 0.668, 0.007, 0.012), 0.014); // the nose
        d = dig(d, egg(x - 0.096, y - 0.092, z - 0.632, 0.02, 0.02, 0.011), 0.008); // the mouth is open
        d = dig(d, egg(x - 0.098, y - 0.124, z - 0.698, 0.012, 0.01, 0.0085), 0.006);
        d = max(d, torn(x, y) + 0.001 - z);
        return face(x, y, z) || z < 0.6 ? d : d - 0.007 - 0.005 * sin(z * 130 + 7 * sin(x * 44)) * sin(x * 150 + y * 90);
    }, [-0.09, -0.004, 0.52, 0.14, 0.215, 0.79], 0.0062, (x, y, z) => {
        const near = torn(x, y) + 0.001 - z;
        if (near > -0.007) return raw(x, y, z, near);
        if (hypot((x - 0.096) / 0.02, (y - 0.092) / 0.02, (z - 0.632) / 0.011) < 1.12) return [M.meat, say(0.2, 0.7, 0), x, y];
        return face(x, y, z) || z < 0.6 ? [M.wax, say(1, 0, clamp(1 - (z - 0.55) * 16) + (z < 0.66 ? 0.45 : 0.1)), z, y] : [M.plush, 0x2c1d14, x * 1.6, z * 0.5];
    });
    shape.look(M.enamel, 0xd8d2c2).ball(0.0825, 0.123, 0.698, 0.0088, 0.0088, 0.0088, 10).look(M.black, 0).ball(0.0898, 0.122, 0.698, 0.0024, 0.0036, 0.0036, 8);
    shape.cell = NAPE;
    strings(-1);

    const disc = floor(shape);
    shape.cell = TRAIL; // from your neck to where your head stopped
    disc(0, 0.5, 0.12, 0.62, 0, 28, 0.0008);
    for (const cell of DROPS) {
        shape.cell = cell;
        shape.look(M.rubber, BLOOD);
        for (let i = 0; i < 11; i++) { const r = 0.003 + 0.0085 * roll(i + cell * 13) ** 2; shape.ball((roll(i * 3 + cell) - 0.5) * 0.08, (roll(i * 5 + cell) - 0.5) * 0.08, (roll(i * 7 + cell) - 0.5) * 0.1, r, r * 1.5, r, 6); }
    }
    return pack(shape, dress);
}

/* On your back. Your ribs are six pieces, three on each side, and under them is all that a person has there. */
async function supine(dress) {
    const shape = new Shape();
    const form = former(shape);
    const hole = (x, y, z, k = 1) => egg(x, y - 0.205, z - 0.28, 0.116 * k, 0.112 * k, 0.165 * k);
    shape.cell = BODY;
    form((x, y, z) => {
        let d = soft(egg(x, y - 0.112, z - 0.26, 0.192, 0.112, 0.25), egg(x, y - 0.1, z + 0.03, 0.166, 0.1, 0.2), 0.08);
        d = soft(d, rod(x, y, z, -0.15, 0.1, 0.42, 0.15, 0.1, 0.42, 0.07), 0.06);
        d = soft(d, rod(x, y, z, 0.17, 0.09, 0.41, 0.41, 0.058, 0.45, 0.058, 0.05), 0.04);
        d = soft(d, rod(x, y, z, 0.41, 0.058, 0.45, 0.47, 0.046, 0.7, 0.05, 0.041), 0.03);
        d = soft(d, rod(x, y, z, -0.17, 0.09, 0.41, -0.37, 0.058, 0.23, 0.058, 0.05), 0.04);
        d = soft(d, rod(x, y, z, -0.37, 0.058, 0.23, -0.44, 0.046, -0.02, 0.05, 0.042), 0.03);
        return dig(d + folds(x, y, z), hole(x, y, z) + 0.006 * sin(z * 90 + x * 40) * sin(x * 70), 0.008);
    }, [-0.56, -0.01, -0.28, 0.56, 0.24, 0.78], 0.0118, (x, y, z) => (hole(x, y, z, 1.09) < 0 ? [M.meat, say(0.02, 0.45, 0), x * 1.4, z * 1.4] : cloth(0x3b4148, [0, 0.28], 0.9)(x, y, z)));
    await breathe();
    form((x, y, z) => {
        let d = egg(x, y - 0.1, z + 0.15, 0.158, 0.098, 0.15);
        d = soft(d, rod(x, y, z, -0.083, 0.092, -0.2, -0.17, 0.075, -0.6, 0.085, 0.062), 0.04);
        d = soft(d, rod(x, y, z, -0.17, 0.075, -0.6, -0.21, 0.062, -1, 0.06, 0.05), 0.02);
        d = soft(d, rod(x, y, z, 0.083, 0.092, -0.2, 0.2, 0.16, -0.53, 0.085, 0.064), 0.04); // this knee is up a little
        d = soft(d, rod(x, y, z, 0.2, 0.16, -0.53, 0.16, 0.062, -0.92, 0.062, 0.05), 0.02);
        return d + folds(z * 0.6, y, x * 1.3) * 0.9;
    }, [-0.3, -0.01, -1.08, 0.32, 0.26, 0.02], 0.0135, cloth(0x27303f, [0, 0.28]));
    await breathe();
    form((x, y, z) => shoes(x, y, z, [[-0.23, -1.05, 0.25], [0.17, -0.97, -0.3]], true), [-0.32, -0.01, -1.16, 0.26, 0.24, -0.86], 0.011, () => [M.wool, 0x15120f, 0.1, 0]);
    for (const [a, c, way] of [[0.47, 0.72, 1], [-0.44, -0.04, -1]]) form((x, y, z) => hand(x, 0.056 - y, z, a, c, way), way > 0 ? [0.36, -0.004, 0.66, 0.58, 0.066, 0.94] : [-0.56, -0.004, -0.27, -0.33, 0.066, 0.02], 0.005, skin()); // the palms are up
    await breathe();
    // In there: your spine, two lungs, and your heart
    for (let i = 0; i < 8; i++) shape.look(M.enamel, BONE).ball(0, 0.099 + 0.03 * abs(i / 3.5 - 1) ** 2, 0.15 + i * 0.037, 0.013, 0.01, 0.0135, 8);
    for (const s of [1, -1]) form((x, y, z) => egg(x - s * 0.058, y - 0.122, z - 0.29, 0.034, 0.03, 0.098) + 0.003 * sin(z * 120 + x * 50) * sin(x * 130), [s * 0.058 - 0.045, 0.08, 0.18, s * 0.058 + 0.045, 0.165, 0.4], 0.0065, (x, y, z) => [M.meat, say(0.16, 0.06, 0.02), x * 2, z * 2]);
    shape.cell = HEART;
    const [hx, hy, hz] = BEATS;
    form((x, y, z) => soft(egg(x - hx, y - hy, z - hz, 0.031, 0.027, 0.04), egg(x - hx + 0.014, y - hy - 0.004, z - hz - 0.022, 0.022, 0.02, 0.022), 0.014) + 0.0012 * sin(z * 210 + x * 170), [hx - 0.05, hy - 0.04, hz - 0.055, hx + 0.045, hy + 0.04, hz + 0.06], 0.0045, () => [M.rubber, 0xa01c14, 0, 0]);
    for (const [a, b, c, r] of [[-0.012, 0.014, 0.075, 0.009], [0.01, 0.006, 0.07, 0.007], [0.026, -0.004, 0.055, 0.006]]) shape.look(M.rubber, 0x6e1210).path([[hx + a * 0.5, hy + b, hz + 0.02], [hx + a, hy + b + 0.012, hz + c * 0.7], [hx + a * 1.8, hy + b - 0.004, hz + c * 1.25]], r);
    [1, -1].forEach((s, side) => {
        const arc = (t, r = 1) => { const g = 0.12 + 1.37 * t; return [s * 0.139 * cos(g), 0.112 + 0.106 * r * sin(g)]; };
        for (let i = 0; i < 6; i++) {
            shape.cell = RIBS[side][i >> 1];
            const z = 0.152 + i * 0.05;
            const end = 0.9 + 0.1 * roll(i + side * 9);
            shape.look(M.enamel, [BONE, 0xb9a985][i % 2]).path(Array.from({ length: 9 }, (_, k) => { const [x, y] = arc(end * k / 8); return [x, y, z - 0.022 * sin(k / 8 * PI) + 0.012 * k / 8]; }), 0.0066);
            shape.look(M.meat, say(0.1, 0.25, 0.03)).ball(...arc(end), z + 0.012, 0.0085, 0.0085, 0.01, 7); // where it broke
        }
        for (let g = 0; g < 3; g++) { // the flesh between them, and what is left of your clothes on it
            shape.cell = RIBS[side][g];
            const [low, high] = [0.128 + g * 0.1, 0.228 + g * 0.1];
            const at = (r) => (u, v) => { const t = (0.8 + 0.17 * sin(u * 17 + g * 3 + side) * sin(u * 41 + g)) * (s > 0 ? v : 1 - v); const [x, y] = arc(t, r); return [x, y, low + (high - low) * u - 0.022 * sin(t * PI) + 0.012 * t]; };
            shape.look(M.meat, say(0.05, 0.25, 0.02));
            sheet(shape, 12, 14, at(0.94), (u, v, p) => [p[0] * 2, p[2] * 2]);
            shape.look(M.wool, 0x3b4148);
            sheet(shape, 12, 14, (u, v) => at(1.09)(u, s > 0 ? v * 0.72 : 0.28 + v * 0.72), () => [1, 0]);
        }
    });
    await breathe();
    shape.cell = HEAD; // it looks at the ceiling
    form((x, y, z) => {
        let d = soft(egg(x, y - 0.1, z - 0.665, 0.076, 0.098, 0.104), rod(x, y, z, 0, 0.1, 0.46, 0, 0.1, 0.6, 0.056, 0.051), 0.03);
        d = soft(d, rod(x, y, z, 0, 0.19, 0.69, 0, 0.206, 0.655, 0.007, 0.0115), 0.014);
        for (const s of [1, -1]) d = dig(d, egg(x - s * 0.029, y - 0.191, z - 0.692, 0.0135, 0.0105, 0.0064), 0.004);
        return dig(d, egg(x, y - 0.188, z - 0.612, 0.021, 0.022, 0.0145), 0.008) - (z > 0.735 || y < 0.11 ? 0.007 : 0);
    }, [-0.1, -0.004, 0.44, 0.1, 0.225, 0.79], 0.0052, (x, y, z) => (hypot(x / 0.021, (y - 0.188) / 0.022, (z - 0.612) / 0.0145) < 1.12 ? [M.meat, say(0.1, 0.8, 0), x, z] : z > 0.735 || (y < 0.11 && z > 0.58) ? [M.plush, 0x2c1d14, x * 1.6, z * 0.5] : [M.wax, say(1, 0, abs(x) < 0.05 && z < 0.63 ? 0.62 : 0.14), x, z]));
    for (const s of [1, -1]) shape.look(M.enamel, 0xe4ded0).ball(s * 0.029, 0.1755, 0.692, 0.0108, 0.0108, 0.0108, 10).look(M.black, 0).ball(s * 0.029, 0.1852, 0.693, 0.0042, 0.0018, 0.0042, 8);
    floor(shape);
    return pack(shape, dress);
}

/* A mouth around your eyes: x is to your left, y up, and z is where you look. The halves close from the sides. */
async function jaws(dress) {
    const shape = new Shape();
    shape.cell = THROAT;
    shape.look(M.meat, say(0.3, 0.4, 0));
    const tube = (u, v) => { const a = u * PI * 2; const r = (0.4 - 0.3 * v ** 0.7) * (1 + 0.05 * sin(v * 40 + 2 * sin(a * 3))); return [sin(a) * r * 0.8, cos(a) * r, 0.36 + 0.62 * v]; };
    sheet(shape, 40, 26, tube, (u, v) => [u * 0.9, v * 0.5, clamp(0.75 - v * 0.95)]);
    for (const [deep, many, long] of [[0.1, 26, 0.062], [0.3, 20, 0.045], [0.52, 14, 0.03]]) for (let i = 0; i < many; i++) {
        const [x, y, z] = tube((i + 0.5 * roll(i + many)) / many, deep);
        fang(shape, [x, y, z], [-x * 3, -y * 3, 0.35], long * (0.6 + 0.7 * roll(i * 5 + many)), long * 0.13, [0xb3a37e, 0x8d7b58, 0xc7bb9c][i % 3], 7);
    }
    const end = shape.points.length;
    shape.look(M.mouth, 0).ball(0, 0, 1.04, 0.13, 0.15, 0.05, 12);
    for (let i = end; i < shape.points.length; i += 13) { // black, and your flashlight does not shine on it: it faces to the sides, and is as deep as it goes
        const [x, y] = [shape.points[i], shape.points[i + 1]];
        const far = hypot(x, y);
        shape.points.splice(i + 3, 5, far ? x / far : 1, far ? y / far : 0, 0, 0, 1);
    }
    [1, -1].forEach((s, side) => {
        shape.cell = JAWS[side];
        const lip = (y) => [s * (0.012 + 0.62 * y * y), 0.37 - 0.75 * y * y];
        const cheek = (u, v) => { const y = (u - 0.5) * 0.8; const w = s > 0 ? v : 1 - v; const [x, z] = lip(y); return [x + s * (0.62 * w + 0.006 * sin(u * 90) * w), y, z + 0.035 * sin(w * PI * 0.9) - 0.42 * w ** 1.7]; };
        shape.look(M.meat, say(0.04, 0.3, 0));
        sheet(shape, 48, 14, cheek, (u, v) => [u * 1.1, v * 0.7, 0.95]);
        for (const [row, many, long] of [[0.015, 21, 0.115], [0.075, 17, 0.07]]) for (let i = 0; i < many; i++) {
            const y = 0.72 * ((i + (s > 0 ? 0 : 0.5) + 0.3 * roll(i + s)) / many - 0.5);
            const [x, , z] = cheek(y / 0.8 + 0.5, s > 0 ? row : 1 - row);
            fang(shape, [x + s * 0.012, y, z + row * 0.5], [-s, 0.35 * (roll(i * 11 + row + s) - 0.5), 0.12 - row], long * (0.6 + 0.65 * roll(i * 5 + s * 3)), 0.0125 - row * 0.05, [0xcabd9b, 0xa08e69, 0xd9cfb4][(i + side) % 3], 8);
        }
    });
    for (let i = 0; i < 14; i++) { // threads of spit and blood between them
        const [y, thick] = [0.6 * ((i + roll(i)) / 14 - 0.5), 0.0022 + 0.004 * roll(i * 13)];
        const first = shape.points.length / 13;
        shape.look(M.rubber, [0x3a0806, 0x5c0a07][i % 2]);
        for (let j = 0; j <= 10; j++) for (let e = 0; e <= 5; e++) {
            const [t, a] = [j / 10, e / 5 * PI * 2];
            const size = 0.0006 + thick * abs(2 * t - 1) ** 2;
            const share = Math.round((1 - t) * 255);
            shape.cell = [JAWS[0], JAWS[1], share, 255 - share];
            shape.vert(0.02 * (1 - 2 * t), y - 0.05 * roll(i * 17) * sin(PI * t) + cos(a) * size, 0.375 - 0.75 * y * y + sin(a) * size, 0, cos(a), sin(a), a * 0.01, t * 0.05);
            if (j && e) { const v = first + j * 6 + e; shape.faces.push(v - 7, v - 6, v - 1, v - 6, v, v - 1); }
        }
    }
    return pack(shape, dress);
}

/* The arms that hold you. A fist around a handle (up is y, and the arm goes to the back), and two hands with claws: their tips are at zero, and they press down.
   They are long, and end where you cannot see it: up, and 1.2 metres back. That is why fall.js never lets one come from where the camera is. */
async function arms(dress, doll = false) { // the doll has only the fist, with the sleeve of her red dress
    const shape = new Shape();
    const form = former(shape);
    const pale = (x, y, z) => [M.wax, doll ? say(1, 0, clamp(0.5 + z * 3)) : say(0.95, z > -0.1 ? 0.12 : 0.04, clamp(0.55 + z * 1.6)), x + y, z];
    const forearm = (x, y, z, [a, b, c], [d, e, f], [g, h, i]) => soft(rod(x, y, z, a, b, c, d, e, f, 0.024, 0.038), rod(x, y, z, d, e, f, g, h, i, 0.038, 0.046), 0.02);
    const sleeve = (x, y, z, ...line) => { let d = 9; for (let i = 0; i < line.length - 1; i++) d = soft(d, rod(x, y, z, ...line[i], ...line[i + 1], 0.054 + 0.007 * i, 0.061 + 0.007 * i), 0.03); return d + 0.004 * sin(z * 70 + 6 * sin(x * 30 + y * 22)) + 0.003 * sin(y * 90 + x * 50); };
    const linen = (x, y, z) => [M.wool, doll ? 0x6e1c1e : 0x767d7b, clamp(0.62 + (z + 0.42) * 2.4), 0]; // of her uniform. The cuff was in it too.
    shape.cell = FIST;
    form((x, y, z) => {
        let d = soft(egg(x - 0.03, y, z + 0.012, 0.02, 0.046, 0.042), forearm(x, y, z, [0.032, 0, -0.05], [0.045, 0.02, -0.42], [0.05, 0.13, -0.56]), 0.03);
        for (let i = 0; i < 4; i++) { const h = 0.034 - 0.0225 * i; d = soft(d, min(rod(x, y, z, 0.03, h, 0.02, 0.002, h, 0.034, 0.0108, 0.0104), rod(x, y, z, 0.002, h, 0.034, -0.024, h, 0.019, 0.0104, 0.0094), rod(x, y, z, -0.024, h, 0.019, -0.021, h, -0.008, 0.0094, 0.0078)), 0.004); }
        return soft(d, min(rod(x, y, z, 0.024, 0.036, -0.012, -0.008, 0.055, 0.012, 0.0125, 0.0105), rod(x, y, z, -0.008, 0.055, 0.012, -0.03, 0.044, 0.02, 0.0105, 0.0078)), 0.008);
    }, [-0.05, -0.07, -0.54, 0.11, 0.19, 0.05], 0.0056, pale);
    form((x, y, z) => sleeve(x, y, z, [0.045, 0.016, -0.38], [0.047, 0.05, -0.48], [0.055, 0.4, -0.86], [0.06, 0.95, -1.2]), [-0.05, -0.07, -1.32, 0.16, 1.08, -0.3], 0.0125, linen);
    await breathe();
    if (!doll) [1, -1].forEach((s, side) => {
        shape.cell = CLAWS[side];
        const finger = (i) => { const f = i - 1.5; return [[f * 0.021, 0.076, 0.022], [f * 0.031, 0.078, 0.07 - 0.006 * abs(f)], [f * 0.035, 0.03, 0.096 - 0.007 * abs(f)]]; };
        form((x_, y, z) => {
            const x = x_ * s;
            let d = soft(egg(x, y - 0.074, z + 0.018, 0.041, 0.017, 0.048), forearm(x, y, z, [0, 0.08, -0.055], [0, 0.2, -0.4], [0, 0.32, -0.52]), 0.03);
            for (let i = 0; i < 4; i++) { const [a, b, c] = finger(i); d = soft(d, min(rod(x, y, z, ...a, ...b, 0.0102, 0.0084), rod(x, y, z, ...b, ...c, 0.0084, 0.006)), 0.005); }
            return soft(d, min(rod(x, y, z, -0.03, 0.072, -0.015, -0.068, 0.062, 0.02, 0.0125, 0.0095), rod(x, y, z, -0.068, 0.062, 0.02, -0.068, 0.025, 0.045, 0.0095, 0.0066)), 0.009);
        }, [-0.1, 0.005, -0.5, 0.1, 0.38, 0.12], 0.0062, pale);
        form((x, y, z) => sleeve(x, y, z, [0, 0.188, -0.36], [0, 0.23, -0.45], [0, 0.66, -0.8], [0, 1.3, -1.12]), [-0.1, 0.1, -1.24, 0.1, 1.42, -0.28], 0.0125, linen);
        for (const [x, y, z] of [0, 1, 2, 3].map((i) => finger(i)[2]).concat([[-0.068, 0.025, 0.045]])) fang(shape, [x * s, y + 0.004, z], [0.1 * x * s, -1, -0.18], 0.046, 0.0056, 0x3a2c1e, 7);
    });
    return pack(shape, dress, doll ? 'doll' : 'girl'); // as pale as she is
}

/* dress: of child.js. Gives back all of it. */
export async function makeCorpse(dress) {
    const made = {};
    for (const [name, make] of Object.entries({ prone, supine, jaws, arms, toy: (how) => arms(how, true) })) { made[name] = await make(dress); await breathe(); }
    return made;
}
