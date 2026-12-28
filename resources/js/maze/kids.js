/* The three children: how they look, and how they move. What they want is in visit.js.
   Each one has two faces: the one of a child, and what is inside of it. When they get you, the first one opens in plates (petals.js), and the other comes out.
   x: to their left, y: up, z: to the front, in metres. They are built like the nurse: a formula for the skin, and "net" makes faces from it. */

import { Shape, M } from './models.js';
import { net, rod, egg, soft, dig, breathe } from './nurse.js';
import { aimed, place } from './engine.js';
import { BACK, clamp, cutUp, DARK, EYES, grips, HEAD, joint, LOOK, MIDDLE, on, opens, plateOf, say, step, times, tongues, unit } from './petals.js';

const { abs, min, max, hypot, sin, cos, sqrt, PI } = Math;
const ball = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
const rgb = (a, b, t) => [16, 8, 0].reduce((sum, s) => sum | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * clamp(t)) << s), 0);

/* Their bones. 4 is free: the shader moves the jaw of the nurse with it. */
const [BODY, ARM, HAND, LEG, FOOT, BALLOON, BEAR] = [0, [2, 5], [3, 6], [7, 9], [8, 10], 11, 12];
const NECK = [0, 0.955, 0]; // where the head turns
const [HIP, KNEE] = [[0.055, 0.46, 0], [0.055, 0.292, 0.004]];


/* The head of a child of about seven, from its middle: a big forehead, round cheeks, a small nose and chin ------ */

const skull = (x, y, z) => {
    const w = abs(x);
    let d = egg(x, y - 0.028, z + 0.012, 0.0725, 0.078, 0.083);
    d = soft(d, egg(x, y + 0.03, z - 0.012, 0.055, 0.06, 0.059), 0.045);
    d = soft(d, egg(w - 0.031, y + 0.031, z - 0.043, 0.023, 0.021, 0.022), 0.026);
    return soft(d, egg(x, y + 0.077, z - 0.044, 0.017, 0.0125, 0.017), 0.032);
};
/* A smile that goes on where it should stop */
const line = (w) => -0.0532 + 10.45 * w * w;
const grin = (x, y, z) => { const w = abs(x); const thick = 0.0082 * sqrt(max(1 - (w / 0.054) ** 2, 0)) + 0.0004; return w > 0.054 || z < 0.012 ? 0.02 : max(abs(y - line(w)) - thick, 0.012 - z, -skull(x, y, z) - 0.014); };
const face = (smiles) => (x, y, z) => {
    const w = abs(x);
    let d = skull(x, y, z);
    d = dig(d, egg(w - EYES[0], y - EYES[1], z - 0.081, smiles ? 0.022 : 0.02, smiles ? 0.0185 : 0.0155, 0.021), 0.016);
    if (smiles) d = dig(d, egg(w - 0.052, y + 0.047, z - 0.034, 0.012, 0.02, 0.02), 0.03); // thin cheeks
    d = soft(d, rod(x, y, z, 0, 0.006, 0.0655, 0, -0.018, 0.0755, 0.0036, 0.005), 0.014);
    d = soft(d, egg(x, y + 0.0225, z - 0.0765, 0.0078, 0.0068, 0.0088), 0.01);
    d = soft(d, ball(w - 0.0068, y + 0.025, z - 0.0715, 0.0042), 0.006);
    d = dig(d, ball(w - 0.0038, y + 0.0295, z - 0.0795, 0.0022), 0.0025);
    if (!smiles) {
        d = soft(d, ball(w - EYES[0], y - EYES[1], z - EYES[2], 0.0172), 0.006); // eyelids
        d = dig(d, egg(w - EYES[0], y - EYES[1] + 0.0005, z - 0.083, 0.0142, 0.0082, 0.03), 0.002);
        d = soft(d, egg(x, y + 0.0462, z - 0.0675, 0.0145, 0.0042, 0.0075), 0.007); // lips
        d = soft(d, egg(x, y + 0.0545, z - 0.0655, 0.0118, 0.0048, 0.0078), 0.007);
        d = dig(d, egg(x, y + 0.0502, z - 0.078, 0.0165, 0.0011, 0.018), 0.003);
    } else d = max(d, -grin(x, y, z));
    d = soft(d, egg(w - 0.073, y + 0.006, z + 0.008, 0.0075, 0.021, 0.0135), 0.009);
    return dig(d, egg(w - 0.0815, y + 0.004, z + 0.004, 0.006, 0.0135, 0.0075), 0.006);
};

/* What is inside of the face. You only see it when they get you: the eyes and the teeth of grown people, dead skin, and a mouth that is torn too far open.
   bone: the head. hole: half as wide, half as high, how far back. eyes: middle, size, where the iris is, its colour, and how small it is.
   mouth: middle, the opening (half as wide, up, down), how square, how it bends. rips: where the skin is gone: x, y, how far, how much. */
const pulled = (down, side) => (x, y, z) => { const k = max(-0.018 - y, 0); return skull(x + k * side, y + k * down, z); }; // the jaw hangs too low, and to one side
const INSIDE = {
    girl: {
        who: 'girl', bone: pulled(0.52, 0.05), hole: [0.0235, 0.022, 0.03], mouth: { at: [-0.004, -0.052], open: [0.0265, 0.0165, 0.1], square: 2.5, bend: () => 0 },
        eyes: [{ at: [-0.03, 0, 0.031], r: 0.0182, gaze: [0.05, 0.92], iris: 0x9fb2b6, small: 1.2 }, { at: [0.031, -0.004, 0.031], r: 0.0198, gaze: [-0.05, 0.86], iris: 0xa3b6bc, small: 1.2 }],
        rips: [[0.03, -0.06, 0.03, 1], [-0.036, -0.06, 0.03, 1], [-0.04, 0.045, 0.028, 1], [0.05, -0.02, 0.025, 1], [0.012, 0.062, 0.03, 0.9]],
    },
    boy: {
        who: 'boy', bone: pulled(0.42, 0), hole: [0.0225, 0.022, 0.038], mouth: { at: [0.001, -0.05], open: [0.0665, 0.0335, 0.048], square: 1.9, bend: (x) => 8.4 * x * x + 0.05 * x },
        eyes: [{ at: [-0.0325, 0.0165, 0.0425], r: 0.0192, gaze: [0.05, 0], iris: 0x8a6a48, small: 2.6 }, { at: [0.0335, 0.0145, 0.0415], r: 0.0208, gaze: [-0.09, 0.03], iris: 0x8a6a48, small: 2.9 }],
        rips: [[-0.056, -0.02, 0.03, 1], [0.06, -0.014, 0.03, 1], [0.0, 0.055, 0.035, 0.95], [-0.012, -0.12, 0.03, 0.9], [0.0, -0.01, 0.018, 0.8]],
    },
    doll: {
        who: 'doll', bone: pulled(0.4, 0), hole: [0.0215, 0.02, 0.041], mouth: { at: [0, -0.05], open: [0.041, 0.015, 0.058], square: 2.8, bend: (x) => 7 * x * x },
        eyes: [{ at: [-0.0292, 0.001, 0.0425], r: 0.0186, gaze: [0.03, 0], iris: 0x71906f, small: 1.9 }, { at: [0.0302, 0.001, 0.0425], r: 0.0186, gaze: [-0.02, 0], iris: 0x71906f, small: 1.9 }],
        more: [[0.004, 0.046, 0.0125, 0x7c3a22], [-0.031, 0.05, 0.0092, 0x5f7f86], [0.0385, 0.046, 0.0105, 0x6b4a2c], [-0.052, 0.022, 0.0078, 0x7c3a22], [0.0125, 0.0715, 0.0072, 0x5f7f86], [0.0555, 0.0185, 0.0066, 0x71906f], [-0.0125, 0.0255, 0.0062, 0x6b4a2c], [-0.049, -0.026, 0.0074, 0x5f7f86], [0.0515, -0.0225, 0.0088, 0x7c3a22]],
        rips: [],
    },
};
/* Below zero in the opening of the mouth, and how high it is there */
const high = ({ at, open, square }, x, side = 1) => open[side > 0 ? 1 : 2] * max(1 - abs((x - at[0]) / open[0]) ** square, 0) ** (1 / square);
const gap = (mouth, x, y) => { const v = y - mouth.at[1] - mouth.bend(x); return abs(x - mouth.at[0]) < mouth.open[0] ? abs(v) - high(mouth, x, v) : hypot(abs(x - mouth.at[0]) - mouth.open[0], v); };
/* The same for an eye */
const wink = ({ at, r, lids }, x, y) => { const a = x - at[0]; if (!lids) return hypot(a, y - at[1]) - r * 0.96; const [wide, up, down, slant] = lids; const b = y - at[1] - a * slant, k = 1 - (a / wide) ** 2; return k > 0 ? max(b - up * k, -down * k - b) : hypot(a, b) - wide + 0.0004; };
/* From the front to the skin */
const touch = (form, x, y) => { let z = 0.1; for (let i = 0; i < 60 && z > -0.03; i++) { const d = form(x, y, z); if (d < 0.0002) break; z -= max(d * 0.7, 0.0003); } return z; };

const inside = ({ who, bone, eyes, mouth, hole }) => {
    const [girl, boy, doll] = ['girl', 'boy', 'doll'].map((one) => one === who);
    return (x, y, z) => {
        const w = abs(x);
        const near = z > 0 ? gap(mouth, x, y) : 0.05;
        let d = bone(x, y, z);
        if (d > 0.036) return d - 0.018; // far from the skin: nothing of all this matters
        if (d < -0.042) return d + 0.018;
        if (!doll) d = dig(d, egg(w - 0.052, y + (girl ? 0.052 : 0.075), z - 0.03, 0.013, girl ? 0.034 : 0.02, 0.026), 0.026); // no flesh in the cheeks
        {
            d = soft(d, rod(w, y, z, 0.006, 0.013, 0.061, 0.046, 0.021, 0.041, 0.006, 0.0065), 0.012); // the bone over the eyes
            d = soft(d, rod(w, y, z, 0.036, -0.026, 0.052, 0.062, -0.012, 0.016, 0.0062, 0.0055), 0.013); // and under them
        }
        for (const { at } of eyes) d = dig(d, egg(x - at[0], y - at[1], z - hole[2] - 0.024, hole[0], hole[1], 0.026), 0.009);
        if (!girl) { d = dig(d, egg(w - 0.0055, y + 0.021, z - 0.071, 0.0048, 0.0105, 0.017), 0.003); } // the nose is gone
        else {
            d = soft(d, rod(x, y, z, 0, 0.006, 0.0645, -0.0015, -0.018, 0.0745, 0.0032, 0.0044), 0.012);
            d = soft(d, egg(x, y + 0.0225, z - 0.0755, 0.0072, 0.0062, 0.0085), 0.009);
            d = soft(d, ball(w - 0.0066, y + 0.025, z - 0.0705, 0.004), 0.005);
            d = dig(d, egg(w - 0.0039, y + 0.0298, z - 0.077, 0.0027, 0.0036, 0.005), 0.002);
        }
        if (near < 0.03) { // the skin around it is pulled into folds
            const fold = step(0.028, 0.004, near) * step(0, 0.003, near);
            if (!doll) d += fold * (0.0011 * sin(near * 980 + 2 * sin(x * 90)) + 0.0007 * sin(near * 2100 + x * 160));
        }
        if (!doll) d += step(0.02, 0.034, y) * step(0.074, 0.062, y) * step(0.055, 0.03, w) * step(0.02, 0.04, z) * 0.0012 * sin(y * 560 + 3 * sin(w * 60) + 40 * x * x); // the forehead of somebody old
        if (doll) d += 0.0011 * sin(Math.atan2(y - 0.005, w - 0.03) * 26 + hypot(w - 0.03, y) * 180) * step(0.02, 0.05, z); // muscles
        if (z > 0) d = max(d, -max(near + 0.0007 * sin(x * 700 + y * 300), 0.008 - z, -bone(x, y, z) - 0.017));
        d = soft(d, egg(w - 0.073, y + 0.006, z + 0.008, 0.0075, 0.021, 0.0135), 0.009);
        return dig(d, egg(w - 0.0815, y + 0.004, z + 0.004, 0.006, 0.0135, 0.0075), 0.006);
    };
};


/* Hands, feet and clothes ------------------------------------------------------------------------------------- */

const fist = (x, y, z, at, way, side) => { // side: where the thumb is
    const p = [x - at[0], y - at[1], z - at[2]];
    const up = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
    const [a, b, c] = [way, side, up].map((v) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2]);
    let d = soft(rod(a, b, c, 0, 0, 0, 0.018, 0, 0, 0.0125, 0.0125), egg(a - 0.034, b, c, 0.024, 0.0215, 0.0098), 0.012);
    for (let i = 0; i < 4; i++) { const f = (i - 1.5) * 0.0102; const long = [0.036, 0.044, 0.041, 0.031][3 - i]; d = soft(d, min(rod(a, b, c, 0.05, f, 0, 0.05 + long * 0.55, f * 1.25, -0.002, 0.0056, 0.005), rod(a, b, c, 0.05 + long * 0.55, f * 1.25, -0.002, 0.05 + long, f * 1.35, -0.009, 0.005, 0.0037)), 0.005); }
    return soft(d, min(rod(a, b, c, 0.018, 0.014, 0, 0.037, 0.03, -0.004, 0.0072, 0.006), rod(a, b, c, 0.037, 0.03, -0.004, 0.056, 0.035, -0.008, 0.0058, 0.0042)), 0.008);
};
const between = (x, y, z, a, b, r, s) => rod(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r, s);
const foot = (x, y, z) => {
    const w = abs(x) - 0.056 - z * 0.12;
    let d = soft(rod(w, y, z, 0, 0.09, -0.012, 0, 0.035, -0.012, 0.0185, 0.021), rod(w, y, z, 0, 0.022, -0.02, 0, 0.017, 0.055, 0.0205, 0.0165), 0.025);
    d = soft(d, egg(w, y - 0.014, z - 0.062, 0.027, 0.013, 0.026), 0.015);
    for (let i = 0; i < 5; i++) d = soft(d, ball(w + 0.021 - i * 0.0105, y - 0.0105, z - 0.09 + i * 0.0052, 0.0084 - i * 0.0007), 0.005);
    return max(d, 0.001 - y);
};
const gown = (hem, wide, folds) => (x, y, z) => {
    const [w, s, turn] = [abs(x), z / 0.8, Math.atan2(z, x)];
    let d = soft(rod(x, y, s, -0.045, 0.835, 0, 0.045, 0.835, 0, 0.066), rod(x, y, s, 0, 0.78, 0, 0, 0.66, 0, 0.082, 0.084), 0.05);
    d = soft(d, rod(w, y, s, 0.02, 0.89, 0, 0.098, 0.872, 0, 0.026, 0.033), 0.035);
    d = soft(d, rod(x, y, s, 0, 0.68, 0, 0, hem - 0.05, 0, 0.082, wide), 0.05);
    const low = clamp((0.72 - y) * 2.6);
    d += low * (folds * sin(turn * 8 + y * 4 + sin(turn * 3) * 1.4) + folds * 0.35 * sin(turn * 19 - y * 11)) + 0.0018 * sin(y * 90 + x * 50 + 2 * sin(x * 33));
    return max(d, hem + 0.012 * sin(turn * 7) * sin(turn * 3 + 1) + 0.006 * sin(turn * 29) - y);
};
const legs = (x, y, z) => { const w = abs(x); let d = rod(w, y, z, 0.054, 0.42, 0, 0.055, 0.3, 0.004, 0.036, 0.028); d = soft(d, ball(w - 0.055, y - 0.292, z - 0.01, 0.027), 0.014); return soft(d, rod(w, y, z, 0.056, 0.27, -0.004, 0.056, 0.08, -0.012, 0.027, 0.0175), 0.02); };
const throat = (x, y, z) => soft(rod(x, y, z, 0, 0.87, -0.006, 0, 0.99, 0, 0.0275, 0.0265), rod(abs(x), y, z, 0.01, 0.885, 0.02, 0.07, 0.888, 0.012, 0.006, 0.007), 0.016);

/* cut: how far down the sleeves go. arms: shoulder, elbow, wrist. hands: where the fingers point, and the thumb. */
const straight = (hands) => hands.map(([w, s]) => { w = unit(w); const k = w[0] * s[0] + w[1] * s[1] + w[2] * s[2]; return [w, unit(s.map((v, i) => v - w[i] * k))]; });
const dirt = (y, low, high) => step(high, low, y);
const trousers = (x, y, z) => { const [w, s, turn] = [abs(x), z / 0.8, Math.atan2(z, x)]; return max(rod(w, y, s, 0.05, 0.56, 0, 0.057, 0.06, -0.004, 0.056, 0.05) + 0.004 * sin(y * 46 + sin(turn * 2) * 2) * clamp((0.32 - y) * 5) + 0.002 * sin(turn * 6 + y * 20), 0.03 - y); };
const [jacket, dress] = [gown(0.5, 0.098, 0.0028), gown(0.36, 0.165, 0.0085)];
const LOOKS = {
    girl: {
        pale: 0x83848a, cold: 0x4e4a59, cut: 0.62, wide: 0.008, dress: gown(0.2, 0.128, 0.0065), cloth: (y) => [M.gown, rgb(0x8b877d, 0x40382f, dirt(y, 0.2, 0.62))],
        arms: [[[0.112, 0.868, 0], [0.152, 0.7, -0.012], [0.165, 0.545, 0.012]], [[-0.112, 0.868, 0], [-0.15, 0.7, -0.012], [-0.158, 0.54, 0.02]]], hands: straight([[[0.05, -0.99, 0.1], [0, 0.1, 1]], [[0.03, -0.99, 0.1], [0, 0.1, 1]]]),
    },
    boy: {
        pale: 0x86857f, cold: 0x4c4754, cut: 0.97, wide: 0.008, dress: (x, y, z) => min(jacket(x, y, z), trousers(x, y, z)), cloth: (y) => [M.stripes, rgb(0x7f878d, 0x484340, dirt(y, 0.03, 0.4))],
        arms: [[[0.112, 0.868, 0], [0.15, 0.7, -0.012], [0.158, 0.545, 0.018]], [[-0.112, 0.868, 0], [-0.168, 0.72, 0.03], [-0.15, 0.79, 0.165]]], hands: straight([[[0.02, -0.99, 0.12], [0, 0.12, 1]], [[0.12, 0.93, 0.34], [0.95, -0.2, 0.2]]]),
    },
    doll: { // with a belt and a round collar
        pale: 0x9a948b, cold: 0x8f887e, cut: 0.4, wide: 0.014, cloth: (y, r = 1) => [M.gown, y > 0.875 && r < 0.074 ? 0x8f897c : abs(y - 0.665) < 0.0115 ? 0x1d1213 : rgb(0x6a1b1e, 0x2a0d0e, dirt(y, 0.36, 0.7))],
        dress: (x, y, z) => min(dress(x, y, z), hypot(hypot(x, z / 0.8) - 0.079, y - 0.665) - 0.0085, rod(abs(x), y, z / 0.8, 0.02, 0.905, 0.01, 0.052, 0.898, 0.03, 0.02, 0.017) + 0.0015 * sin(Math.atan2(z, x) * 26)),
        arms: [[[0.112, 0.868, 0], [0.165, 0.715, -0.006], [0.205, 0.575, 0.03]], [[-0.112, 0.868, 0], [-0.165, 0.715, -0.006], [-0.205, 0.575, 0.03]]], hands: straight([[[0.35, -0.9, 0.2], [0.05, 0.2, 0.97]], [[-0.35, -0.9, 0.2], [-0.05, 0.2, 0.97]]]),
    },
};
const KNOT = [-0.2, 1.42, 0.13]; // of the balloon
const GRIP = [-0.142, 0.862, 0.19]; // and where he holds it


/* Builds one of them: { body, face, flesh, arms, under, hair }. who: girl, boy or doll. coarse: a lighter one, for shadows and from far away.
   real: the children of child.js, when their pack is there. Then only what is under the face is built here. */
export async function buildKid(who, coarse = false, real = null) {
    const grain = coarse ? 1.75 : 1;
    const { pale, cold, cut, wide, arms, hands, dress: clothes, cloth } = LOOKS[who];
    const [girl, boy, doll] = ['girl', 'boy', 'doll'].map((one) => one === who);
    const [ox, oy, oz] = MIDDLE;
    const holds = [];
    /* hold(x, y, z): [bone, the other bone, how much of the first] */
    const skin = (shape, form, box, size, look, hold) => net(form, box, size * grain, (x, y, z, nx, ny, nz) => {
        const [material, colour, u = x + z * 0.7, v = y] = look(x, y, z);
        const [a, b = a, share = 1] = hold(x, y, z);
        holds.push([a, b, Math.round(share * 255), 255 - Math.round(share * 255)]);
        shape.cell = -holds.length;
        shape.look(material, colour);
        const open = min(max((form(x + nx * 0.008, y + ny * 0.008, z + nz * 0.008) / 0.008 + form(x + nx * 0.028, y + ny * 0.028, z + nz * 0.028) / 0.028) / 1.7, 0.1), 1);
        return shape.vert(x, y, z, nx, ny, nz, u, v, open);
    }, shape.faces);
    const pack = (shape) => shape.pack((p, from, cell) => (cell < 0 ? holds[-cell - 1] : [cell, cell, 255, 0]));
    const side = (x) => (x > 0 ? 0 : 1);
    const leg = (x, y) => [LEG[side(x)], FOOT[side(x)], step(0.255, 0.325, y)];
    const whole = (one) => one.pack((p, from, cell) => (cell.length ? cell : [cell, cell, 255, 0]));
    const head = (shape, form, box, size, look) => skin(shape, (x, y, z) => form(x - ox, y - oy, z - oz), box.map((v, i) => v + MIDDLE[i % 3]), size, (x, y, z) => look(x - ox, y - oy, z - oz), () => [HEAD]);
    if (real) {
        const under = await uncanny(INSIDE[who], head, coarse);
        tongues(under, who, coarse);
        await breathe();
        if (coarse) return { under: real.dress(pack(under), who) };
        const { body, face, hair } = real.kids[who];
        return { body, face, hair, flesh: real.dress(whole(cutUp(real.shell(who), [], false, who).flesh), who), arms: real.dress(whole(grips(who)), who), under: real.dress(pack(under), who) };
    }

    // The body
    const body = new Shape();
    skin(body, clothes, [-0.23, boy ? 0.02 : 0.15, -0.2, 0.23, 0.95, 0.2], 0.0115, (x, y, z) => [...cloth(y, hypot(x, z * 1.15)), boy ? (y > 0.5 ? x : abs(x) + 0.245) : Math.atan2(z, x) * 0.11, y],
        (x, y, z) => (!boy ? [BODY, LEG[side(x)], 1 - 0.62 * step(0.6, 0.3, y) * step(0, 0.06, abs(x))] : y > 0.5 ? [BODY] : y > 0.4 ? [BODY, LEG[side(x)], step(0.4, 0.5, y)] : leg(x, y)));
    await breathe();
    arms.forEach(([a, b, c], k) => {
        const end = cut < 0.5 ? a.map((v, i) => v + (b[i] - v) * cut * 2) : b.map((v, i) => v + (c[i] - v) * (cut - 0.5) * 2);
        const [w, s] = hands[k];
        const bare = (x, y, z) => soft(soft(between(x, y, z, a, b, 0.0235, 0.0195), between(x, y, z, b, c, 0.0195, 0.0128), 0.012), fist(x, y, z, c, w, s), 0.01);
        const sleeve = (x, y, z) => (cut < 0.5 ? between(x, y, z, a, end, doll ? 0.04 : 0.03, 0.03 + wide) : soft(between(x, y, z, a, b, 0.031, 0.0295), between(x, y, z, b, end, 0.0295, 0.026 + wide), 0.015)) + 0.0022 * sin(y * 85 + x * 60 + z * 70);
        const all = [a, b, c, c.map((v, i) => v + w[i] * 0.11)];
        const box = [0, 1, 2].map((i) => min(...all.map((p) => p[i])) - 0.05).concat([0, 1, 2].map((i) => max(...all.map((p) => p[i])) + 0.05));
        const past = unit(unit(b.map((v, i) => v - a[i])).map((v, i) => v + unit(c.map((q, n) => q - b[n]))[i])); // the way along the arm, at the elbow
        const hold = (x, y, z) => [ARM[k], HAND[k], step(0.03, -0.03, (x - b[0]) * past[0] + (y - b[1]) * past[1] + (z - b[2]) * past[2])];
        skin(body, sleeve, box, 0.0092, (x, y, z) => (hypot(x - end[0], y - end[1], z - end[2]) < 0.019 ? [M.black, 0] : [...(doll ? [M.gown, 0x6a1b1e] : cloth(0.85)), boy ? (x - a[0]) * 0.8 + z * 0.5 : x + z, y]), hold);
        skin(body, bare, box, 0.0056, (x, y, z) => [doll ? M.china : M.child, rgb(cold, pale, step(0.01, 0.12, hypot(x - c[0] - w[0] * 0.09, y - c[1] - w[1] * 0.09, z - c[2] - w[2] * 0.09)))], hold);
    });
    await breathe();
    if (boy) skin(body, foot, [-0.13, -0.002, -0.06, 0.13, 0.09, 0.13], 0.0068, (x, y) => [M.child, rgb(0x4d4644, pale, step(0, 0.07, y))], leg);
    else skin(body, (x, y, z) => soft(legs(x, y, z), foot(x, y, z), 0.012), [-0.13, -0.002, -0.06, 0.13, girl ? 0.28 : 0.44, 0.13], 0.0075, (x, y) => (doll ? (y < 0.17 ? [M.black, y < 0.012 ? 0x080808 : 0x181414] : [M.gown, rgb(0x938d80, 0x6f6759, step(0.3, 0.17, y))]) : [M.child, rgb(0x463f42, pale, step(0.02, 0.24, y))]), leg);
    skin(body, (x, y, z) => max(throat(x, y, z), 0.862 - y), [-0.11, 0.855, -0.05, 0.11, 1.0, 0.06], 0.0072, () => [doll ? M.china : M.child, rgb(cold, pale, 0.65)], (x, y) => [HEAD, BODY, step(0.895, 0.97, y)]);
    if (girl) bear(body, skin);
    if (boy) balloon(body, holds);
    await breathe();

    // The face of a child
    const round = (x, y, k = 1) => hypot((abs(x) - EYES[0]) * 0.9, (y - EYES[1]) * k);
    const eyes = (shape, material, colour, r, forward = 0) => { shape.cell = HEAD; for (const s of [-1, 1]) mark(LOOK[s > 0 ? 0 : 1], () => shape.look(material, colour).ball(ox + s * EYES[0], oy + EYES[1], oz + EYES[2] + forward, r, r, r, 20, true)); };
    const spark = (shape, colour, forward, r = 0.0018) => { shape.cell = HEAD; for (const s of [-1, 1]) mark(LOOK[s > 0 ? 0 : 1], () => shape.look(M.spark, colour).ball(ox + s * EYES[0], oy + EYES[1], oz + EYES[2] + forward, r, r, r * 0.6, 8)); };
    const BOX = [-0.09, -0.105, -0.105, 0.09, 0.115, 0.1];
    const scalp = (x, y, z) => (z < 0.02 && y > -0.01 && abs(x) < 0.071 && skull(x, y, z) < 0.004) || y > 0.067 - abs(x) * 0.23;
    const child = new Shape();
    const marks = []; // what does not belong to the skin, and where it goes when the face opens
    const mark = (bone, make) => { const from = child.points.length / 13; make(); marks.push([from, child.points.length / 13, bone]); };
    if (!doll) head(child, face(boy), BOX, 0.0031, (x, y, z) => {
        if (scalp(x, y, z)) return [M.black, 0x0c0b0b];
        if (boy && z > 0.012 && grin(x, y, z) < 0.0016) return [M.black, grin(x, y, z) < 0.0004 ? 0x0a0304 : 0x2a1216];
        let colour = rgb(cold, pale, step(0.012, boy ? 0.034 : 0.028, round(x, y, 1.1) + (boy ? 0 : 0.001)));
        if (boy && z > 0.03 && round(x, y, 1.15) < 0.0172) colour = 0x100c10;
        if (girl && z > 0.05 && hypot(x * 0.55, y + 0.0505) < 0.0082) colour = 0x4d3a45; // blue lips
        return [M.child, rgb(colour, 0x6d5a60, 0.35 * step(0.02, 0.004, hypot(x, y + 0.024)))];
    });
    else { // porcelain: smooth, with cracks, and a piece of it is gone
        const chip = (x, y, z) => egg(x - 0.05 + 0.005 * sin(y * 260), y - 0.04 + 0.006 * sin(x * 230 + z * 90), z - 0.045, 0.031, 0.034, 0.05) + 0.0022 * sin(y * 420 + x * 300);
        const plain = face(false);
        head(child, (x, y, z) => { const c = chip(x, y, z); return max(plain(x, y, z), -c, c < 0.012 ? -skull(x, y, z) - 0.0075 : -1); }, BOX, 0.0029, (x, y, z) => {
            if (chip(x, y, z) < 0.0012 && skull(x, y, z) < -0.0012) return [M.china, 0x4e463c];
            if (skull(x, y, z) < -0.006 && chip(x, y, z) < 0.012) return [M.black, 0];
            if (scalp(x, y, z)) return [M.black, 0x0c0a0a];
            let colour = rgb(pale, 0x8a5650, 0.55 * step(0.022, 0.004, hypot(abs(x) - 0.037, y + 0.031))); // painted cheeks
            if (z > 0.05 && hypot(x * 0.62, y + 0.0505) < 0.0068) colour = 0x6d1512;
            if (z > 0.04 && hypot((abs(x) - EYES[0]) * 0.82, y - EYES[1]) < 0.0135) colour = 0x241a1a;
            if (z > 0.05 && abs(y - 0.0245 + (abs(x) - 0.03) ** 2 * 9) < 0.0016 && abs(abs(x) - 0.029) < 0.0145) colour = 0x2a1c18; // thin brows
            return [M.china, colour];
        });
        mark(DARK, () => skin(child, (x, y, z) => skull(x - ox, y - oy, z - oz) + 0.017, [ox - 0.02, oy - 0.02, oz - 0.05, ox + 0.08, oy + 0.09, oz + 0.09], 0.01, () => [M.black, 0], () => [HEAD]));
        eyes(child, M.black, 0x060505, 0.016);
        spark(child, 0x8f1410, 0.0156);
    }
    if (girl) eyes(child, M.dead, 0xffffff, 0.0158);
    if (boy) {
        eyes(child, M.black, 0x030303, 0.0165, 0.0035);
        spark(child, 0xe8e6da, 0.0195, 0.0016);
        for (let i = 0; i < 22; i++) for (const up of [1, -1]) { // too many small teeth
            const x = (i - 10.5) * 0.0045;
            const w = abs(x);
            const thick = 0.0072 * sqrt(max(1 - (w / 0.052) ** 2, 0));
            let z = 0.09;
            while (z > 0.01 && skull(x, line(w), z) > -0.0045) z -= 0.0008;
            mark(plateOf(x, line(w), z), () => child.look(M.teeth, [0xd8cfb8, 0xc4b795, 0xe0d8c4][(i * 7 + (up > 0 ? 1 : 0)) % 3]).ball(ox + x, oy + line(w) + up * thick * 0.52, oz + z, 0.00205, max(thick * 0.5, 0.0012), 0.0018, 7));
        }
    }
    await breathe();
    const under = await uncanny(INSIDE[who], head, coarse);
    tongues(under, who, coarse);
    await breathe();
    if (doll) mark(BACK, () => bows(child));
    const { plates, flesh } = cutUp(child, marks, coarse, who);
    if (coarse) return { body: pack(body), face: whole(plates), under: pack(under) };
    const hair = locks(who, clothes);
    return { body: pack(body), face: whole(plates), flesh: whole(flesh), arms: whole(grips(who)), under: pack(under), hair: hair.pack() };
}

/* Builds a face: skin, eyes, teeth, and what runs out of it */
async function uncanny(spec, head, coarse) {
    const { who, bone, eyes, mouth, rips } = spec;
    const shape = new Shape();
    const [girl, boy, doll] = ['girl', 'boy', 'doll'].map((one) => one === who);
    const [ox, oy, oz] = MIDDLE;
    const plain = inside(spec);
    const low = girl ? -0.175 : -0.142;
    const scalp = (x, y, z) => (z < 0.02 && y > -0.01 && abs(x) < 0.071 && skull(x, y, z) < 0.004) || y > 0.067 - abs(x) * 0.23;
    const lid = (x, y) => min(...eyes.map((one) => wink(one, x, y))); // 0: the edge of an eye
    head(shape, plain, [-0.09, low, -0.105, 0.09, 0.118, 0.1], 0.0027, (x, y, z) => {
        if (scalp(x, y, z)) return doll ? [M.black, 0x0c0b0b] : [girl ? M.rot : M.wax, 0x140000];
        const deep = -bone(x, y, z);
        const near = lid(x, y);
        const by = z > 0.005 ? gap(mouth, x, y) : 0.05;
        if (by < 0.0006 && deep > 0.0026) return [M.mouth, 0x808080, x, clamp(deep * (girl ? 85 : 60) - 0.1)];
        if (doll) return near < 0.0012 && z > 0.02 ? [M.mouth, 0x808080, x, 0.35] : [M.mouth, 0xff8080, x * 1.4, y * 1.4]; // no skin at all
        let sore = z > 0.01 ? step(0.0125, -0.001, near) : 0;
        if (z > 0.01) for (const { at } of eyes) sore = max(sore, 0.85 * step(0.0105, 0.002, abs(x - at[0] * 0.97) + 0.003 * sin(y * 300 + x * 150)) * step(at[1], at[1] - 0.01, y) * step(-0.12, -0.03, y)); // what ran out of them
        sore = max(sore, step(0.013, 0.0005, by) * 0.95);
        if (girl) sore = max(sore, 0.9 * step(0.022, 0.006, abs(x + 0.006) + 0.004 * sin(y * 260)) * step(mouth.at[1] - mouth.open[2] * 0.8, mouth.at[1] - mouth.open[2], y)); // and out of her mouth
        let rip = 0;
        for (const [a, b, far, much] of rips) rip = max(rip, much * step(far * 1.25, far * 0.2, hypot(x - a, y - b)));
        return [girl ? M.rot : M.wax, say(0.98 - 0.35 * step(-0.02, 0.09, abs(x) * 1.2 - z * 0.2), sore, z > -0.01 ? rip : 0.3), x + (x > 0 ? 1 : -1) * (0.06 - z) * 0.6, y];
    });

    await breathe();
    shape.cell = HEAD;
    const line = (points, r, material, colour, end = r) => { shape.look(material, colour); const n = points.length - 1; points.slice(1).forEach((to, i) => shape.tube(points[i], to, r + (end - r) * i / n, r + (end - r) * (i + 1) / n, 5)); };
    const on = (what, x, y, out = 0) => [ox + x, oy + y, oz + touch(what, x, y) + out];
    const many = (n, go) => Array.from({ length: n + 1 }, (_, i) => go(i / n));
    const roll = (i) => { const v = sin(i * 71.3) * 4375.5; return v - Math.floor(v); };
    const eye = ({ at, r, gaze, iris, small = 1.3 }, shade = 1) => { // the iris is not in the middle
        const from = shape.points.length;
        shape.look(M.human, iris).ball(ox + at[0], oy + at[1], oz + at[2], r, r, r, 24, true);
        for (let i = from; i < shape.points.length; i += 13) { const p = shape.points; const back = p[i + 5] < 0 ? 2 : 1; p[i + 6] = (p[i + 6] * back - gaze[0]) * small; p[i + 7] = (p[i + 7] * back - gaze[1]) * small; p[i + 12] = shade; }
    };
    for (const one of eyes) {
        const { at, r } = one;
        eye(one, 0.85);
        line(many(26, (t) => { const a = t * PI * 2; const k = r * (0.93 + 0.05 * sin(a * 3 + at[0] * 90)); return [ox + at[0] + k * cos(a), oy + at[1] + k * sin(a), oz + at[2] + r * 0.36]; }), 0.0024, M.mouth, 0xff8080); // no lids: only what they were fixed to
    }

    // Gums and teeth
    await breathe();
    const top = (x, side) => mouth.at[1] + mouth.bend(x) + side * high(mouth, x, side);
    const tooth = ([x, y, z], [w, h, d], turn, up, colour, lean) => { // up: 1 when its root is at the top
        const from = shape.points.length;
        const [c, s] = [cos(turn), sin(turn)];
        const square = (v) => Math.sign(v) * abs(v) ** 0.4;
        shape.look(M.enamel, colour).ball(0, 0, 0, 1, 1, 1, coarse ? 6 : 10);
        for (let i = from; i < shape.points.length; i += 13) {
            const p = shape.points;
            const [a, b, e] = [p[i], p[i + 1], p[i + 2]].map(square);
            const thin = 1 - 0.24 * max(b * up, 0) ** 1.5; // the root is smaller, and one can see it
            const [n, m] = [p[i] / w, p[i + 2] / d];
            const l = hypot(n, p[i + 1] / h, m) || 1;
            p[i + 7] = 0.5 + 0.5 * b * up; p[i + 6] = a * 0.4 + x * 90; p[i + 12] = 0.3 + 0.7 * clamp(1 - abs(a) ** 5) * clamp(1.5 - p[i + 7]);
            const [X, Z] = [a * w * thin + b * h * lean, e * d];
            const [N, H] = [(n * c + m * s) / l, p[i + 1] / h / l];
            p[i] = ox + x + X * c + Z * s; p[i + 1] = oy + y + b * h; p[i + 2] = oz + z - X * s + Z * c;
            p[i + 3] = N; p[i + 4] = H; p[i + 5] = (-n * s + m * c) / l;
        }
    };
    /* A row of them, from the middle to both sides. side: 1 for the upper ones. gum, bite: how high they are there. lost: how many are missing. */
    const TONES = girl ? [0xa39880, 0x7d705a, 0xb8ae98] : boy ? [0xdcd6c4, 0xb9ae94, 0xcdc4ac] : [0xeee6d6, 0xd2c6ac, 0xe2d8c2];
    const row = (side, gum, bite, sizes, end, deep, odd, lost = 0) => {
        for (const s of [-1, 1]) {
            let x = mouth.at[0];
            for (const [i, size] of sizes.entries()) {
                const y = () => (gum(x) + bite(x)) / 2;
                const walk = (far) => { for (let k = 0; k < 4; k++) { const e = 0.001; const slope = max(-3, (touch(bone, x + s * e, y()) - touch(bone, x, y())) / e); x += s * far / 4 / hypot(1, slope); } };
                walk(size / 2);
                if (abs(x - mouth.at[0]) > end) break;
                const r = roll(i + (s + 1) * 9 + side * 31 + deep * 900);
                const tall = abs(gum(x) - bite(x)) * (1 + (r - 0.5) * 0.3 * odd);
                const [z, e] = [touch(bone, x, y()), 0.002];
                const turn = Math.atan2(touch(bone, x - e, y()) - touch(bone, x + e, y()), 2 * e);
                if (tall > 0.0022 && roll(i * 7 + s + side * 3) >= lost) tooth([x - deep * sin(turn), gum(x) - side * tall * 0.5, z - deep * cos(turn)], [size * (0.485 - 0.05 * odd * r), tall * 0.54, 0.0029], turn + (r - 0.5) * 0.5 * odd, side, TONES[Math.floor(r * 2.99)], (roll(i + side * 5 + s) - 0.5) * 0.35 * odd);
                walk(size / 2);
            }
        }
    };
    const gums = (from, high_) => head(shape, (x, y, z) => { const b = bone(x, y, z); const v = y - mouth.at[1] - mouth.bend(x); return max(b + 0.0044 + 0.0007 * cos(x * 820), -b - 0.013, gap(mouth, x, y) - 0.002, (from - abs(v) / max(high(mouth, x, v), 0.001)) * high_, 0.01 - z); }, [-0.07, low, 0.005, 0.07, 0.03, 0.085], 0.0021, (x, y) => [M.mouth, 0xff8080, x, y]);
    /* Skin that did not tear, from the upper side to the lower one */
    const strings = (list) => list.forEach(([x, r], i) => { const [a, b] = [on(bone, x, top(x, 1) + 0.001, -0.002), on(bone, x + 0.003 * sin(i * 2), top(x, -1) - 0.001, -0.002)]; line(many(8, (t) => a.map((v, k) => v + (b[k] - v) * t + (k === 2 ? -0.003 : 0.0012 * sin(i * 3)) * sin(t * PI))), r, M.mouth, 0xff8080); });
    const run = (what, x, y, far, r, colour, material = M.black, end = r * 0.45) => line(many(18, (t) => on(what, x + 0.0005 * sin(t * 6 + x * 700) - 0.05 * x * t, y - far * t, -0.0001)), r, material, colour, end); // something that runs down
    if (girl) {
        const long = mouth.open[2];
        shape.look(M.black, 0x0b0707).ball(ox + mouth.at[0], oy + mouth.at[1] - long * 0.45, oz + 0.02, 0.036, long * 0.95, 0.02, 12);
        row(1, (x) => top(x, 1) + 0.0025, (x) => top(x, 1) - (0.0085), [0.0074, 0.0058, 0.0062], mouth.open[0] - 0.003, 0.0062, 1.5, 0.12);
        row(-1, (x) => top(x, -1) - 0.0025, (x) => top(x, -1) + (0.0075), [0.005, 0.0052, 0.0058], mouth.open[0] - 0.004, 0.007, 1.8, 0.2);
        const e = mouth.open[0];
        strings([[mouth.at[0] - e * 0.9, 0.0011], [mouth.at[0] - e * 0.78, 0.0007], [mouth.at[0] + e * 0.86, 0.0012], [mouth.at[0] + e * 0.95, 0.0008], [mouth.at[0] + e * 0.7, 0.0005]]);
        for (const [x, far, r] of [[-0.012, 0.026, 0.0014], [-0.006, 0.034, 0.0018], [0.001, 0.022, 0.0011], [0.0055, 0.03, 0.0013]]) run(plain, x, top(x, -1) + 0.0005, min(far, 0.02), r, 0x060304);
        for (const { at, r } of eyes) for (let i = 0; i < 3; i++) run(plain, at[0] + (i - 1) * 0.0058, at[1] - r * 0.9, [0.055, 0.085, 0.04][i], 0.0011, 0x060304);
        { // and somebody looks out of it
            const at = [mouth.at[0], mouth.at[1] - long * 0.4, 0.03];
            eye({ at, r: 0.0205, gaze: [0, 0.02], iris: 0x8f2a1a, small: 1.5 });
            const lids = { at, r: 0.0205, lids: [0.0192, 0.0122, 0.0112, 0.08] };
            head(shape, (x, y, z) => { const [u, v] = [x - at[0], y - at[1]]; const near = wink(lids, x, y); return max(soft(egg(u, v, z - 0.024, 0.034, 0.036, 0.016), ball(u, v, z - at[2], 0.0222), 0.012) + 0.0012 * sin(max(near, 0) * 1300 + 3 * sin(u * 200)), -near); }, [-0.05, at[1] - 0.045, 0, 0.045, at[1] + 0.045, 0.06], 0.0027, (x, y) => [M.mouth, 0xff8080, x * 1.5, y * 1.5]);
        }
    }
    if (boy) { // every tooth of a grown man, down to the root
        const bite = (x) => mouth.at[1] + mouth.bend(x) - 0.1 * high(mouth, x);
        const ajar = 0.42; // how far it is open
        const far = mouth.open[0];
        const above = [0.0092, 0.0072, 0.008, 0.0075, 0.0074, 0.0092, 0.009, 0.0085, 0.008], below = [0.006, 0.0063, 0.0073, 0.0074, 0.0075, 0.0096, 0.0092, 0.0085, 0.008];
        row(1, (x) => top(x, 0.93), (x) => bite(x) + ajar * high(mouth, x), above, far - 0.0018, 0.0036, 0.55, 0.04);
        row(-1, (x) => top(x, -0.95), (x) => bite(x) - ajar * high(mouth, x, -1), below, far - 0.0025, 0.0046, 0.8, 0.06);
        { // and behind them a second mouth
            row(1, (x) => top(x, 0.78), (x) => bite(x) + 0.14 * high(mouth, x), above, far - 0.012, 0.0125, 1.2, 0.05);
            row(-1, (x) => top(x, -0.8), (x) => bite(x) - 0.16 * high(mouth, x, -1), below, far - 0.012, 0.0135, 1.4, 0.05);
        }
        shape.look(M.black, 0x0b0707).ball(ox, oy + mouth.at[1] - 0.006, oz + 0.016, 0.05, 0.05, 0.026, 12);
        gums(0.84, 0.012);
        strings([[-far * 0.93, 0.0013], [-far * 0.86, 0.0008], [far * 0.9, 0.0013], [far * 0.96, 0.001], [far * 0.82, 0.0006]]);
        for (const [x, l] of [[-0.036, 0.02], [-0.02, 0.026], [0.004, 0.03], [0.017, 0.018], [0.041, 0.024]]) run(plain, x, top(x, -1) + 0.0005, l * 0.7, 0.0015, 0x250202, M.rubber);
        for (const { at, r } of eyes) for (const i of [-1, 0.6]) run(plain, at[0] + i * 0.007, at[1] - r * 0.95, 0.02, 0.0011, 0x250202, M.rubber);
    }
    if (doll) {
        const far = mouth.open[0];
        row(1, (x) => top(x, 1) + 0.0022, (x) => top(x, 1) - (0.0125), [0.0086, 0.0068, 0.0076, 0.0072, 0.0072, 0.0088], far - 0.0012, 0.0052, 0.8);
        row(-1, (x) => top(x, -1) - 0.0022, (x) => top(x, -1) + (0.0125), [0.0058, 0.0062, 0.0072, 0.0072, 0.0074, 0.009], far - 0.002, 0.006, 1.3);
        shape.look(M.black, 0x0b0707).ball(ox, oy + mouth.at[1] - 0.012, oz + 0.022, 0.034, 0.056, 0.018, 12);
            for (const [i, [x, y, r, iris]] of spec.more.entries()) { // too many of them
                const z = touch(plain, x, y) - r * 0.5;
                eye({ at: [x, y, z], r, gaze: [x * 4 + (roll(i) - 0.5) * 0.5, (roll(i + 9) - 0.5) * 0.5], iris, small: 1.5 });
                line(many(20, (t) => { const a = t * PI * 2; return [ox + x + r * 0.95 * cos(a), oy + y + r * 0.9 * sin(a), oz + z + r * 0.42 - x * cos(a) * r * 6]; }), r * 0.17, M.mouth, 0xff8080);
            }
            for (let i = 0; i < 11; i++) run(plain, -0.05 + i * 0.01, 0.03 - 0.03 * roll(i), 0.03 + 0.04 * roll(i + 4), 0.0011, 0x250202, M.rubber);
    }
    return shape;
}

/* An old bear. She holds it by one paw. */
function bear(shape, skin) {
    const [px, py, pz] = [0.172, 0.452, 0.03];
    const home = new Shape().at(px, py, pz, 0.35, 0.15, 0.3).move;
    const local = (x, y, z) => { const [a, b, c] = [x - px, y - py, z - pz]; return [home[0] * a + home[4] * b + home[8] * c + 0.05, home[1] * a + home[5] * b + home[9] * c + 0.118, home[2] * a + home[6] * b + home[10] * c]; };
    const form = (x, y, z) => {
        const [a, b, c] = local(x, y, z);
        const v = abs(a);
        let d = egg(a, b + 0.03, c, 0.05, 0.062, 0.043);
        d = soft(d, egg(a, b - 0.056, c, 0.043, 0.039, 0.039), 0.012);
        d = soft(d, egg(a, b - 0.049, c - 0.036, 0.018, 0.014, 0.016), 0.008);
        d = soft(d, egg(v - 0.034, b - 0.09, c, 0.0155, 0.0155, 0.009), 0.006);
        d = soft(d, min(rod(a, b, c, 0.034, 0.01, 0, 0.05, 0.118, 0, 0.017, 0.0145), rod(a, b, c, -0.035, 0.005, 0, -0.075, -0.045, 0.01, 0.017, 0.0145)), 0.01);
        d = soft(d, rod(v, b, c, 0.026, -0.075, 0.002, 0.042, -0.135, 0.022, 0.019, 0.0165), 0.01);
        return d + 0.0012 * sin(a * 300) * sin(b * 280 + c * 260);
    };
    skin(shape, form, [px - 0.19, py - 0.32, pz - 0.12, px + 0.12, py + 0.07, pz + 0.12], 0.0072, (x, y, z) => { const [a, b, c] = local(x, y, z); return [M.plush, c > 0.03 && hypot(a, b - 0.049) < 0.019 ? 0x8a7458 : rgb(0x5f4530, 0x2c1f17, step(-0.05, -0.17, b)), a, b]; }, () => [BEAR]);
    shape.cell = BEAR;
    shape.at(px, py, pz, 0.35, 0.15, 0.3);
    const at = (a, b, z) => [a - 0.05, b - 0.118, z];
    shape.look(M.black, 0x050505).ball(...at(-0.0155, 0.066, 0.0345), 0.0052, 0.0052, 0.004, 9).ball(...at(0, 0.0555, 0.052), 0.0055, 0.004, 0.0035, 9);
    shape.look(M.gown, 0x8f8a80).tube(at(0.0155, 0.066, 0.036), at(0.017, 0.049, 0.046), 0.0006, 0.0006, 4).ball(...at(0.0175, 0.0465, 0.0465), 0.0048, 0.0048, 0.0036, 9); // one eye hangs by a thread
    shape.look(M.gown, 0x6d1713).tube(at(-0.03, 0.018, 0.027), at(0.03, 0.018, 0.027), 0.006, 0.006, 6);
    shape.move = null;
}

/* The only red thing in the maze. Its string is in his hand at one end, and at the balloon at the other. */
function balloon(shape, holds) {
    const points = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return GRIP.map((v, k) => v + (KNOT[k] - v) * t + [0.012 * sin(t * 7), 0, 0.01 * sin(t * 5)][k]); });
    points.slice(1).forEach((to, i) => { const share = Math.round(255 * (1 - (i + 0.5) / 8)); holds.push([HAND[1], BALLOON, share, 255 - share]); shape.cell = -holds.length; shape.look(M.gown, 0x8f8a80).tube(points[i], to, 0.0011, 0.0011, 4); });
    shape.cell = BALLOON;
    const from = shape.points.length / 13;
    shape.look(M.rubber, 0xb0120e).ball(KNOT[0], KNOT[1] + 0.15, KNOT[2], 0.118, 0.142, 0.118, 30);
    for (let i = from; i < shape.points.length / 13; i++) { const v = shape.points[i * 13 + 1] - KNOT[1] - 0.15; if (v < 0) { const k = 1 - 0.32 * (v / 0.142) ** 2; shape.points[i * 13] = KNOT[0] + (shape.points[i * 13] - KNOT[0]) * k; shape.points[i * 13 + 2] = KNOT[2] + (shape.points[i * 13 + 2] - KNOT[2]) * k; } }
    shape.look(M.rubber, 0x8a0d0a).tube([KNOT[0], KNOT[1] - 0.004, KNOT[2]], [KNOT[0], KNOT[1] + 0.012, KNOT[2]], 0.012, 0.005, 8);
}

/* Hair: locks that lie on the head first, and then fall over the shoulders */
function locks(who, clothes) {
    const hair = new Shape();
    const plain = face(false);
    const body = (x, y, z) => min(plain(x - MIDDLE[0], y - MIDDLE[1], z - MIDDLE[2]), clothes(x, y, z), throat(x, y, z));
    const slope = (x, y, z) => { const e = 0.002; return unit([body(x + e, y, z) - body(x - e, y, z), body(x, y + e, z) - body(x, y - e, z), body(x, y, z + e) - body(x, y, z - e)]); };
    let lock = 0;
    /* way(where it is, from 0 to 1): { go, lie }. lie: it lies on the head there. dense: how full it is at its end. */
    const strand = (from, way, long, wide, points, dense, facing) => {
        const size = long / (points - 1);
        let p = from.map((v, i) => v + MIDDLE[i]);
        const all = [];
        for (let j = 0; j < points; j++) {
            const { go, lie } = way(p.map((v, i) => v - MIDDLE[i]), j / points);
            for (let k = 0; k < 2; k++) { const d = body(...p); if (d < 0.0055 || lie) { const n = slope(...p); const to = 0.0062 + 0.004 * ((lock * 0.618) % 1); p = p.map((v, i) => v + n[i] * (to - d)); } }
            all.push([p, facing ?? slope(...p)]);
            const l = hypot(...go) || 1;
            p = p.map((v, i) => v + go[i] / l * min(size, lie ? l : size));
        }
        const first = hair.points.length / 13;
        all.forEach(([q, n], j) => {
            const w = all[min(j + 1, points - 1)][0].map((v, i) => v - all[max(j - 1, 0)][0][i]);
            const s = unit([w[1] * n[2] - w[2] * n[1], w[2] * n[0] - w[0] * n[2], w[0] * n[1] - w[1] * n[0]]);
            const half = wide * (1 - 0.5 * j / points);
            for (const k of [-1, 1]) hair.look(M.hair, 0xffffff).vert(...q.map((v, i) => v + s[i] * half * k), ...n.map((v, i) => v * 0.8 + s[i] * k * 0.6), lock * 2 + (k + 1) / 2, j / (points - 1) * dense, 1);
            if (j) { const at = first + j * 2; hair.faces.push(at - 2, at - 1, at, at - 1, at + 1, at); }
        });
        lock++;
    };
    const root = (a, b) => [sin(b) * sin(a) * 0.074, 0.028 + cos(b) * 0.081, -0.012 + sin(b) * cos(a) * 0.085]; // a: around, from the front. b: from the top down
    const some = (i, k) => (i * k) % 1;
    if (who === 'girl') for (let i = 0; i < 380; i++) { // long, wet, from a line in the middle
        const t = some(i, 0.618);
        const side = i % 2 ? 1 : -1;
        const back = i < 210;
        const start = back ? root(side * (1.15 + 1.95 * t), 0.35 + 1.1 * some(i, 0.377)) : [side * (0.002 + 0.006 * some(i, 0.23)), 0, 0.058 - 0.1 * t];
        if (!back) start[1] = 0.028 + 0.081 * sqrt(max(1 - (start[2] / 0.09) ** 2, 0.05));
        const over = !back && side < 0 && t < 0.42 ? 0.018 + 0.05 * some(i, 0.41) : !back && i % 19 === 0 ? 0.03 : 0.0665; // how far to the side before it falls: a part of it hangs over one eye
        strand(start, (q) => { const lie = !back && abs(q[0]) < over && q[1] > -0.02; return { lie, go: lie ? [side, -0.25, 0.12] : [0.05 * sin(i), -1, 0.05 * cos(i * 3)] }; }, 0.4 + 0.13 * some(i, 0.37), 0.0084, 16, 0.8);
    }
    if (who === 'boy') for (let i = 0; i < 380; i++) { // cut by somebody in a hurry
        const [a, b] = [i * 2.39996, 0.03 + 1.5 * sqrt(some(i, 0.618))];
        const front = cos(a) > 0.35;
        strand(root(a, front ? min(b, 0.98) : b), (q) => ({ lie: q[1] > -0.03, go: [sin(a) * 0.8 + 0.25 * sin(i * 5), -0.55, cos(a) * 0.8 + 0.2 * cos(i * 3)] }), (front ? 0.042 : 0.055) + 0.02 * some(i, 0.37), 0.0078, 7, 0.9);
    }
    if (who === 'doll') {
        for (let i = 0; i < 300; i++) { // combed to both sides
            const side = i % 2 ? 1 : -1;
            const t = some(i, 0.618);
            const z = 0.066 - 0.15 * t;
            const goal = [side * 0.076, 0.02 + 0.03 * sin(i * 7) * (1 - t), -0.02 + 0.016 * sin(i * 3)];
            strand([side * 0.0015, 0.028 + 0.081 * sqrt(max(1 - ((z + 0.012) / 0.087) ** 2, 0.04)), z], (q) => ({ lie: true, go: goal.map((v, k) => v - q[k]) }), 0.165, 0.009, 10, 0.5);
        }
        for (const side of [-1, 1]) {
            for (let i = 0; i < 100; i++) { // the tails
                const a = i * 2.4;
                const r = 0.0135 * sqrt(some(i, 0.618));
                strand([side * (0.09 + 0.006 * sin(a)), 0.02 + r * sin(a), -0.021 + r * cos(a)], (_, t) => ({ lie: false, go: [side * (t < 0.17 ? 1.1 : 0.16 * sin(t * 8 + i * 0.1) - 0.05) + 0.16 * sin(a) * (t < 0.5 ? 1 : -0.7), t < 0.1 ? -0.3 : -1, 0.16 * cos(a) * (t < 0.5 ? 1 : -0.7) + 0.1 * sin(t * 7)] }), 0.2 + 0.05 * some(i, 0.37), 0.009, 11, 0.55, [sin(i * 1.7) * 0.8, 0.1, cos(i * 1.7)]);
            }
        }
    }
    return hair;
}
function bows(head) {
    const [x, y, z] = MIDDLE;
    head.cell = HEAD;
    head.look(M.gown, 0x7a1512);
    for (const side of [-1, 1]) {
        for (const k of [-1, 1]) head.ball(x + side * 0.089, y + 0.024 + k * 0.015, z - 0.018, 0.008, 0.0155, 0.0135, 12);
        head.ball(x + side * 0.092, y + 0.022, z - 0.018, 0.0085, 0.0075, 0.0075, 8);
    }
}


/* Moving ------------------------------------------------------------------------------------------------------ */

const toward = (v) => Math.atan2(sin(v), cos(v));

/* One of them. x, z, turn: where. lift: metres over the floor. gone: from 0 (there) to 1. evil: how far the face is open, from 0 to 1.
   knife: how high it is raised. lies: from 0 to 1. pop: the balloon is gone. shiver: how much it shakes. twitch: how badly it twitches. */
export class Kid {
    bones = new Float32Array(17 * 16);
    plates = new Float32Array(17 * 16); // of the face
    core = new Float32Array(17 * 16); // of what is in it
    rig = new Float32Array(17 * 16); // and of the arms that hold the plates
    gait = 0;
    time = 0;
    head = [0, 0];

    constructor(who, shapes) { Object.assign(this, { who, ...shapes }); this.put(-50, -50); }
    put(x, z, turn = 0) { Object.assign(this, { x, z, turn, lift: 0, gone: 1, evil: 0, speed: 0, knife: 0, lies: 0, pop: false, shiver: 0, twitch: 0, look: null, reach: 0, big: 1, state: 'away' }); this.here = place(x, 0, z, turn); }

    pose(s) {
        this.time += s;
        const { who, bones } = this;
        const { arms } = LOOKS[who];
        this.gait += this.speed * s / 0.62;
        // She moves like something that is moved by hand: eleven pictures a second
        const doll = who === 'doll';
        if (doll && !this.smooth) { this.wait = (this.wait ?? 0) - s; if (this.wait > 0 && this.stiff) { this.home(); return; } this.wait = 0.085; }
        const t = this.time;
        const run = min(1, this.speed / 1.6);
        const g = this.gait * PI;
        const shake = () => (Math.random() - 0.5) * this.shiver;
        // Where it looks
        let [side, up] = [0, 0];
        if (this.look) { const [dx, dy, dz] = this.look.map((v, i) => v - [this.x, 1.04 + this.lift, this.z][i]); side = min(max(toward(Math.atan2(dx, dz) - this.turn), -1.2), 1.2); up = min(max(Math.atan2(dy, hypot(dx, dz)), -0.6), 0.8); }
        const quick = doll ? 0.6 : 1 - Math.exp(-s * 6);
        this.head = [this.head[0] + (side - this.head[0]) * quick, this.head[1] + (up - this.head[1]) * quick];
        const tilt = { girl: 0.17, boy: -0.5, doll: -0.13 }[who] + 0.05 * sin(t * 0.9) * (1 - run);

        const at = [];
        const [jy, jx, jz, lean, twist, ...limbs] = this.twitches(s);
        at[BODY] = times(joint([0, 0.45, 0], 0.24 * run + 0.02 * sin(t * 1.3) + lean, 0.09 * run * sin(g) + twist, 0.02 * sin(t * 0.8) + lean * 0.6 + shake()), this.raise(0.016 * run * abs(sin(g)) + (who === 'girl' ? 0.003 * abs(sin(t * 5)) : 0)));
        at[HEAD] = times(at[BODY], joint(NECK, -this.head[1] - 0.2 * run + jx + shake() * 2, this.head[0] + jy + shake() * 3, tilt * (1 - 0.4 * this.evil) + jz + shake() * 2, this.big, 1 + 0.35 * (this.big - 1)));
        arms.forEach(([a, b], k) => {
            const sign = k ? -1 : 1;
            let [swing, out, bend] = [0.75 * run * sin(g) * sign + 0.03 * sin(t * 1.1 + k), 0.12 * run * sign, -0.7 * run];
            if (who === 'girl' && !k) [swing, bend] = [swing * 0.4, bend * 0.2]; // the arm with the bear
            if (who === 'boy' && k) [swing, bend] = [0.05 * sin(t * 1.6) - 0.2 * run, 0]; // and the one with the balloon
            if (doll && k && this.knife) [swing, out, bend] = [swing * (1 - this.knife) - 2.5 * this.knife + 0.25 * sin(g * 2) * run, -0.3 * this.knife, bend * (1 - this.knife) - 0.5 * this.knife];
            else if (this.reach) [swing, out, bend] = [swing + (-1.45 - swing) * this.reach, out - 0.15 * sign * this.reach, bend + (-0.25 - bend) * this.reach];
            at[ARM[k]] = times(at[BODY], joint(a, swing + limbs[k] + shake(), 0, out + limbs[1 - k] * 0.4));
            at[HAND[k]] = times(at[ARM[k]], joint(b, bend - abs(limbs[2 + k]) + shake()));
        });
        for (const k of [0, 1]) {
            const [phase, sign] = [g + k * PI, k ? -1 : 1];
            const hip = [HIP[0] * sign, HIP[1], HIP[2]];
            at[LEG[k]] = times(at[BODY], joint(hip, -0.72 * run * sin(phase) - 0.24 * run));
            at[FOOT[k]] = times(at[LEG[k]], joint([KNEE[0] * sign, KNEE[1], KNEE[2]], run * (0.35 + 0.75 * max(0, cos(phase)))));
        }
        at[BEAR] = times(at[HAND[0]], joint([0.172, 0.46, 0.03], -0.25 * run * sin(g) + 0.06 * sin(t * 1.7), 0, 0.05 * sin(t * 1.2)));
        const [bx, by, bz] = [0.03 * sin(t * 0.7), 0.012 * sin(t * 1.4), -0.3 * run + 0.02 * sin(t * 0.9)];
        at[BALLOON] = times(at[BODY], this.pop ? joint(GRIP, 0, 0, 0, 0.0001) : new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, bx, by, bz, 1]));
        this.stiff = at;
        this.home();
    }
    /* Its body does not obey it: it snaps from one wrong pose into the next, stops there, and shudders. twitch: how badly, from 0 to 1.
       Returns the head (to the side, up, over), the body (forward, around), the shoulders and elbows, and then the eight plates of the face. */
    twitches(s) {
        const { twitch } = this;
        const jerk = this.jerk ??= { now: new Float32Array(17), to: new Float32Array(17), wait: 0, buzz: 0, hits: 0 };
        if (!twitch) { jerk.now.fill(0); jerk.to.fill(0); jerk.wait = 0; return jerk.now; }
        const any = (far) => (Math.random() * 2 - 1) * far * twitch;
        jerk.wait -= s;
        jerk.buzz -= s;
        if (jerk.wait <= 0) {
            const back = Math.random() < 0.2; // for a moment it looks at you, quite still
            jerk.to.forEach((_, i) => { jerk.to[i] = back ? 0 : i > 8 ? (Math.random() < 0.45 ? any(0.75) : 0) : any([0.5, 0.4, 0.95, 0.14, 0.26, 0.34, 0.34, 0.9, 0.9][i]); });
            jerk.wait = (0.42 - 0.33 * twitch) * (0.35 + 1.3 * Math.random());
            if (Math.random() < 0.35) jerk.buzz = 0.1 + 0.16 * Math.random();
            if (!back) jerk.hits++; // scare.js lets a bone crack
        }
        const quick = 1 - Math.exp(-s * 52);
        const buzz = jerk.buzz > 0 ? twitch * (jerk.odd = -(jerk.odd ?? 1)) : 0;
        jerk.now.forEach((v, i) => { jerk.now[i] = v + (jerk.to[i] - v) * quick + buzz * [0.05, 0.035, 0.07, 0.01, 0.02, 0.09, 0.09, 0.1, 0.1][i < 9 ? i : 0]; });
        return jerk.now;
    }
    raise(high) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, high, 0, 1]); }

    /* Everything goes to its place in the maze */
    home() {
        const { bones, stiff } = this;
        this.here = times(place(this.x, this.lift + 0.06 * this.lies, this.z, this.turn), joint([0, 0.03, -0.05], -1.5 * this.lies));
        for (let k = 0; k < 17; k++) bones.set(stiff[k] ? times(this.here, stiff[k]) : this.here, k * 16);
        const bone = (k) => bones.subarray(k * 16, k * 16 + 16);
        this.headAt = on(bone(HEAD), MIDDLE);
        this.hipsAt = on(bone(BODY), [0, 0.6, 0]);
        this.balloonAt = on(bone(BALLOON), [KNOT[0], KNOT[1] + 0.15, KNOT[2]]);
        this.hairHome = bone(HEAD).slice();
        opens(this, bone(HEAD));
        if (this.who === 'doll') { // the knife is in her right hand, and points down out of it
            const { arms, hands } = LOOKS.doll;
            const [w, s] = hands[1];
            this.knifeAt = times(bone(HAND[1]), aimed(arms[1][2].map((v, i) => v + w[i] * 0.04), s.map((v) => -v), 1.05));
        }
    }

    /* What engine.js draws. light: how bright the lamps are here. */
    drawn(light) {
        const { bones, gone, evil } = this;
        const all = [{ shape: this.body, bones, jaw: 0, hair: this.hair, hairHome: this.hairHome, light, gone }];
        all.push({ shape: this.face, bones: this.plates, jaw: 0, light, gone });
        if (evil > 0) all.push({ shape: this.flesh, bones: this.plates, jaw: 0, light, gone }, { shape: this.arms, bones: this.rig, jaw: 0, light, gone });
        if (evil > 0.02) all.push({ shape: this.under, bones: this.core, jaw: 0, light, gone });
        return all.map((one) => ({ ...one, gone: one.gone < 0.03 ? 0 : one.gone }));
    }
}
