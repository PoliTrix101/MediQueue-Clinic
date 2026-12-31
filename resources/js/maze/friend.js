/* The other player: a body that walks, crouches and looks around, and a flashlight that shines. What it does comes over the line (link.js), about twenty
   times a second, and here it becomes smooth again. x: to their left, y: up, z: to the front, in metres. The clothes are those of corpse.js, in another colour. */

import { M, Shape } from './models.js';
import { breathe, dig, egg, rod, soft } from './nurse.js';
import { clamp, HEAD, joint, on, say, step, times, unit } from './petals.js';
import { former, pack } from './corpse.js';
import { aimed, place } from './engine.js';

const { abs, acos, cos, exp, hypot, max, min, PI, sin, sqrt } = Math;
const LATE = 120; // milliseconds: so far behind you see the other one, and so there is always a next place to walk to. On a bad line it gets more.
const LATEST = 700; // but not more than this
const JUMP = 3; // metres in one message: nobody walks that fast, so they are simply there
const STEP = { walk: 0.78, run: 1.25, low: 0.62 }; // metres, like in player.js

/* The bones, and where the joints are while the body stands straight with its arms down */
const [BODY, ARM, HAND, LEG, SHIN, SHOE, LAMP, SHINE] = [0, [2, 5], [3, 6], [7, 9], [8, 10], [12, 13], 11, 14]; // 4 is free, as in kids.js
const [HIP, KNEE, ANKLE, SHOULDER, ELBOW, WRIST] = [[0.095, 0.92, 0], [0.095, 0.49, 0], [0.095, 0.09, 0], [0.19, 1.385, -0.005], [0.19, 1.1, -0.005], [0.19, 0.845, -0.005]];
const [PELVIS, NECK, MIDDLE] = [[0, 0.92, 0], [0, 1.45, -0.012], [0, 1.6, 0.012]];
const SIDES = [1, -1]; // left, right. The left hand has the flashlight.
const at = ([x, y, z], s) => [x * s, y, z];
const [TOP, LEGS, SKIN, HAIR] = [0x524227, 0x222936, 0x8f6f58, 0x2a1b12];


/* The body ------------------------------------------------------------------------------------------------------ */

const folds = (x, y, z) => 0.004 * sin(y * 46 + 7 * sin(x * 15 + 1)) * sin(x * 19 + z * 15 + y * 5) + 0.0025 * sin(y * 88 + x * 50 + z * 60);
const head = (x, y, z) => {
    const w = abs(x);
    let d = soft(egg(x, y - 0.018, z + 0.012, 0.0745, 0.092, 0.094), egg(x, y + 0.05, z - 0.018, 0.053, 0.06, 0.062), 0.05);
    d = soft(d, rod(x, y, z, 0, 0.004, 0.081, 0, -0.03, 0.095, 0.006, 0.0105), 0.016); // the nose
    d = soft(d, rod(w, y, z, 0.012, 0.03, 0.078, 0.042, 0.027, 0.064, 0.006, 0.006), 0.016); // brows
    d = dig(d, egg(w - 0.03, y - 0.009, z - 0.089, 0.0165, 0.0105, 0.017), 0.012);
    d = soft(d, egg(x, y + 0.0575, z - 0.077, 0.019, 0.0075, 0.009), 0.01); // lips, and the line between them
    d = dig(d, egg(x, y + 0.0575, z - 0.091, 0.021, 0.0014, 0.012), 0.003);
    return soft(d, egg(w - 0.0755, y + 0.004, z + 0.006, 0.0075, 0.027, 0.016), 0.008);
};
const hair = (x, y, z) => max(egg(x, y - 0.03, z + 0.02, 0.085, 0.098, 0.1) - 0.003 * sin(x * 170 + 5 * sin(z * 50)) * sin(z * 120 + y * 60), z - 0.006 - 0.09 * step(0.045, 0.085, y - 0.012 * sin(x * 60)), -0.062 - y);
const fist = (x, y, z) => { // under the wrist, with the fingers to the front
    let d = soft(egg(x, y + 0.048, z + 0.002, 0.024, 0.047, 0.036), rod(x, y, z, 0, 0.03, 0, 0, -0.02, 0, 0.027, 0.025), 0.02);
    for (let i = 0; i < 4; i++) { const k = -0.034 - i * 0.0185; d = soft(d, min(rod(x, y, z, 0.004, k, 0.022, -0.004, k, 0.05, 0.0102, 0.0098), rod(x, y, z, -0.004, k, 0.05, -0.026, k, 0.03, 0.0098, 0.0088)), 0.005); }
    return soft(d, rod(x, y, z, -0.008, -0.03, 0.012, -0.03, -0.024, 0.045, 0.0115, 0.0095), 0.008);
};

/* dress: of child.js, for real materials. Without it the shape is one for the old shaders. grain: 1 is fine. A coarse one is for shadows and from far away. */
export async function buildFriend(dress, grain = 1) {
    const shape = new Shape();
    const make = former(shape);
    const form = (what, box, fine, look) => make(what, box, fine * grain, look);
    const wool = dress ? M.wool : M.cloth;
    const cloth = (colour) => () => [wool, colour, 0, 0];
    const skin = dress ? M.skin : M.child; // this skin is alive, so it is not that of the children

    shape.cell = BODY;
    form((x, y, z) => {
        let d = soft(egg(x, y - 1.24, z + 0.004, 0.172, 0.24, 0.116), egg(x, y - 1.02, z, 0.152, 0.2, 0.11), 0.09);
        d = soft(d, rod(x, y, z, -0.14, 1.395, -0.012, 0.14, 1.395, -0.012, 0.06), 0.06);
        d = soft(d, rod(x, y, z, 0, 1.4, -0.014, 0, 1.475, -0.012, 0.075, 0.066), 0.03);
        d = soft(d, egg(x, y - 1.43, z + 0.088, 0.1, 0.062, 0.05), 0.03); // the hood
        return max(d + folds(x, y, z), 0.885 + 0.006 * sin(x * 40 + z * 30) - y, egg(x, y - 1.51, z - 0.004, 0.056, 0.07, 0.058) * -1);
    }, [-0.24, 0.86, -0.18, 0.24, 1.53, 0.16], 0.017, cloth(TOP));
    await breathe();
    form((x, y, z) => egg(x, y - 0.9, z, 0.147, 0.115, 0.106) + folds(x, y, z) * 0.7, [-0.18, 0.76, -0.14, 0.18, 1.04, 0.14], 0.021, cloth(LEGS));

    for (const [k, s] of SIDES.entries()) {
        // Every vertex near an elbow or a knee goes with both of its bones
        const bend = (a, b, from, to) => { const first = shape.points.length / 13; return () => { for (let i = first; i < shape.points.length / 13; i++) { const share = Math.round(step(from, to, shape.points[i * 13 + 1]) * 255); shape.cells[i] = [a, b, share, 255 - share]; } }; };
        const [a, b, c] = [SHOULDER, ELBOW, WRIST].map((p) => at(p, s));
        let done = bend(ARM[k], HAND[k], ELBOW[1] - 0.05, ELBOW[1] + 0.05);
        form((x, y, z) => soft(rod(x, y, z, ...a, ...b, 0.057, 0.047), rod(x, y, z, ...b, a[0], WRIST[1] + 0.03, c[2], 0.047, 0.039), 0.02) + folds(x, y, z), [a[0] - 0.08, 0.8, -0.09, a[0] + 0.08, 1.47, 0.08], 0.015, cloth(TOP));
        done();
        shape.cell = HAND[k];
        form((x, y, z) => fist((x - c[0]) * s, y - c[1], z - c[2]), [c[0] - 0.055, c[1] - 0.125, -0.055, c[0] + 0.055, c[1] + 0.05, 0.08], 0.0072, () => [skin, SKIN, 0, 0]);
        await breathe();
        const [h, n, f] = [HIP, KNEE, ANKLE].map((p) => at(p, s));
        done = bend(LEG[k], SHIN[k], KNEE[1] - 0.06, KNEE[1] + 0.06);
        form((x, y, z) => max(soft(rod(x, y, z, ...h, ...n, 0.083, 0.059), rod(x, y, z, ...n, f[0], f[1] - 0.02, f[2], 0.059, 0.05), 0.03) + folds(x, y, z), 0.055 - y), [h[0] - 0.11, 0.04, -0.11, h[0] + 0.11, 1.02, 0.11], 0.0185, cloth(LEGS));
        done();
        shape.cell = SHOE[k];
        form((x, y, z) => max(soft(egg(x - f[0], y - 0.032, z - 0.052, 0.045, 0.047, 0.138), rod(x - f[0], y, z, 0, 0.11, -0.004, 0, 0.05, -0.012, 0.044, 0.046), 0.035), 0.002 - y), [f[0] - 0.07, -0.004, -0.11, f[0] + 0.07, 0.15, 0.21], 0.014, cloth(0x1a1512));
        await breathe();
    }

    shape.cell = HEAD;
    const [, my, mz] = MIDDLE;
    form((x, y, z) => soft(head(x, y - my, z - mz), rod(x, y, z, 0, 1.4, -0.018, 0, 1.54, -0.004, 0.053, 0.049), 0.03), [-0.095, 1.38, -0.11, 0.095, 1.73, 0.13], 0.0064, (x, y, z) => {
        const lips = hypot(x / 0.021, (y - my + 0.0575) / 0.0085) < 1 && z > 0.06;
        return [skin, lips ? 0x74473d : SKIN, 0, 0];
    });
    await breathe();
    form((x, y, z) => hair(x, y - my, z - mz), [-0.1, 1.52, -0.13, 0.1, 1.745, 0.12], 0.0085, (x, y, z) => [M.plush, HAIR, x * 1.6 + z, y]);
    for (const s of SIDES) {
        shape.look(M.enamel, 0xa9a297).ball(0.03 * s, my + 0.0085, mz + 0.0705, 0.0125, 0.0118, 0.0118, 12);
        shape.look(M.black, 0).ball(0.03 * s, my + 0.0085, mz + 0.0785, 0.0052, 0.0052, 0.0046, 10);
        for (let i = 0; i < 5; i++) shape.look(M.plush, HAIR).ball((0.0155 + i * 0.0072) * s, my + 0.0285 - 0.0009 * (i - 2) ** 2, mz + 0.0815 - 0.0011 * i * i, 0.0055, 0.0026, 0.0035, 6);
    }

    // The flashlight: it points to the front, and its middle is where the hand holds it
    shape.cell = LAMP;
    shape.look(dress ? M.steel : M.metal, 0x55554f).tube([0, 0, -0.075], [0, 0, 0.075], 0.0165, 0.0165, 12).tube([0, 0, 0.075], [0, 0, 0.115], 0.0165, 0.029, 14);
    shape.look(M.black, 0).ball(0, 0, 0.113, 0.026, 0.026, 0.004, 12).ball(0, 0, -0.075, 0.0165, 0.0165, 0.004, 10);
    shape.cell = SHINE;
    shape.look(M.spark, 0xfff2d8).ball(0, 0, 0.1155, 0.0265, 0.0265, 0.006, 14);
    return pack(shape, dress ?? ((plain) => plain));
}


/* Moving -------------------------------------------------------------------------------------------------------- */

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const less = (a, b) => a.map((v, i) => v - b[i]);
const toward = (v) => Math.atan2(sin(v), cos(v));
/* Moves a bone that hangs straight down from "rest", so that it goes from one place to another. front: where its front looks. */
function limb(rest, from, to, front) {
    const y = unit(less(from, to));
    const k = dot(front, y);
    const z = unit(front.map((v, i) => v - y[i] * k));
    const x = cross(y, z);
    const home = [0, 1, 2].map((i) => from[i] - x[i] * rest[0] - y[i] * rest[1] - z[i] * rest[2]);
    return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...home, 1]);
}
/* Where an elbow or a knee is, when both ends are known. a, b: how long the bones are. way: to where it bends. Gives back it, and the end that can be reached. */
export function bends(from, to, a, b, way) {
    const line = less(to, from);
    const far = min(max(hypot(...line), abs(a - b) + 0.01), a + b - 0.002);
    const go = unit(line);
    const k = dot(way, go);
    const out = unit(way.map((v, i) => v - go[i] * k));
    const along = cos(acos(clamp((a * a + far * far - b * b) / (2 * a * far)))) * a;
    const high = sqrt(max(a * a - along * along, 0));
    return [from.map((v, i) => v + go[i] * along + out[i] * high), from.map((v, i) => v + go[i] * far)];
}
const [THIGH, CALF, UPPER, LOWER] = [HIP[1] - KNEE[1], KNEE[1] - ANKLE[1], SHOULDER[1] - ELBOW[1], ELBOW[1] - WRIST[1]];

/* What goes over the line about you. ms: the clock of this window. */
export const tell = (you, ms) => ({ kind: 'at', ms, x: you.x, z: you.z, turn: you.turn, height: you.height, low: you.low, torch: you.torch && you.battery > 0, hidden: Boolean(you.hidden) });

/* Is it really that? It can come from anybody on the internet. */
export const sane = ({ ms, x, z, turn, height }) => [ms, x, z, turn, height].every(Number.isFinite) && abs(x) < 999 && abs(z) < 999 && abs(turn) < 1e5 && abs(height) < 1.6;

export class Friend {
    bones = new Float32Array(17 * 16);
    news = []; // what came over the line: the last places
    ahead = Infinity; // how far their clock is behind ours, at least
    late = LATE; // how far behind you see them now
    needs = LATE; // and how far it should be, for how unsteady the line is
    gone = 1; // 0: there. 1: not there
    x = -50;
    z = -50;
    body = 0; // where the feet point. The head turns first.
    gait = 0;
    low = 0;
    lies = 0; // 1: dead, on the floor
    falls = 0; // which way they fall
    aim = 0; // how high the flashlight is held
    move = 0;
    speed = [0, 0];
    here = place(-50, 0, -50);

    constructor(shape) { this.shape = shape; }

    /* A message. now: our clock. */
    hear(what, now) {
        this.ahead = min(this.ahead, now - what.ms);
        this.needs = clamp(max(now - what.ms - this.ahead + 80, this.needs - 1), LATE, LATEST);
        if (what.ms <= (this.news.at(-1)?.ms ?? -Infinity)) return;
        this.news.push(what);
        if (this.news.length > 40) this.news.shift();
    }
    /* The line was broken and is there again: it can be faster or slower now */
    again() { this.ahead = Infinity; }

    /* Every frame. now: our clock in milliseconds. steps(x, z, how) for every foot that comes down. */
    live(s, now, steps = () => {}) {
        const { news } = this;
        if (!news.length) return;
        this.late += clamp(this.needs - this.late, -60 * s, 250 * s); // slowly, or they would jump
        const when = now - this.ahead - this.late;
        while (news.length > 1 && news[1].ms <= when) news.shift();
        const [a, b = a] = news;
        const t = b === a ? 0 : clamp((when - a.ms) / (b.ms - a.ms));
        this.now = [a, b, t]; // pair.js takes the nurse and the children out of the same two messages
        const jump = hypot(b.x - a.x, b.z - a.z) > JUMP;
        const between = (name) => (jump ? b[name] : a[name] + (b[name] - a[name]) * t);
        const [x, z] = [between('x'), between('z')];
        const first = this.x < -40;
        const went = first || jump ? [0, 0] : [x - this.x, z - this.z];
        Object.assign(this, { x, z, turn: a.turn + (jump ? b.turn - a.turn : (b.turn - a.turn) * t), height: between('height') });
        if (first) this.body = this.turn;
        const last = t < 0.5 ? a : b;
        this.torch = last.torch && !last.hidden;
        this.hidden = last.hidden;
        this.gone = clamp(this.gone + (last.hidden ? 5 : -2.5) * s);
        this.lies = clamp(this.lies + (last.dead ? 1.9 : -9) * s * (0.25 + this.lies)); // who is dead falls, slowly at first
        this.low += ((last.low ? 1 : 0) - this.low) * (1 - exp(-s * 8));
        this.aim += ((last.torch ? 1 : 0.35) - this.aim) * (1 - exp(-s * 9));
        this.speed = this.speed.map((v, i) => v + (went[i] / max(s, 0.001) - v) * (1 - exp(-s * 12)));

        const fast = hypot(...this.speed);
        this.how = last.low ? 'low' : fast > 2.9 ? 'run' : 'walk';
        const turned = toward(this.turn - this.body);
        // Who walks looks where they go. Who stands turns the head first, and the feet follow when it gets uncomfortable.
        const wish = fast > 0.4 ? turned : abs(turned) > 0.5 || this.turning ? turned : 0;
        this.turning = fast <= 0.4 && abs(turned) > (this.turning ? 0.08 : 0.5);
        const by = wish * (1 - exp(-s * (fast > 0.4 ? 9 : 5)));
        this.body += by;
        this.move += (clamp(fast / 1.1) - this.move) * (1 - exp(-s * 10));
        this.steps = this.turning ? 1 : max(0, (this.steps ?? 0) - s * 5); // the feet go up while they turn
        const before = Math.floor(this.gait);
        this.gait += hypot(...went) / STEP[this.how] + (this.turning ? s * 2.6 : 0);
        if (Math.floor(this.gait) !== before && fast > 0.4 && !this.hidden) steps(x, z, this.how);
        this.pose();
    }

    pose() {
        const { gait, low, move, how, speed, bones, aim, height } = this;
        const run = how === 'run' ? move : 0;
        const [sn, cs] = [sin(this.body), cos(this.body)];
        const fast = hypot(...speed) || 1;
        const go = [(speed[0] * cs - speed[1] * sn) / fast, (speed[0] * sn + speed[1] * cs) / fast]; // to their left, and to the front
        const yaw = min(max(toward(this.turn - this.body), -1.1), 1.1);
        const all = [];

        // The hips go up and down with every step, and the shoulders turn against them
        const g = gait * PI;
        const high = 0.905 - 0.37 * low - move * (0.03 + 0.045 * run) + move * (0.014 + 0.02 * run) * -cos(2 * g);
        const lean = 0.03 + 0.05 * move * go[1] + 0.14 * run + 0.62 * low;
        const twist = 0.1 * move * cos(g) * go[1];
        const sway = 0.014 * move * sin(g);
        all[BODY] = times(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, sway, high - PELVIS[1], -0.06 * low, 1]), joint(PELVIS, lean, twist, 0.02 * move * sin(g)));
        all[HEAD] = times(all[BODY], joint(NECK, -lean * 0.95 - height * 0.8, yaw - twist, 0));

        // The feet: on the floor they stay where they are, and the body goes over them
        const part = how === 'run' ? 0.36 : 0.56; // of the time that a foot is on the floor
        const long = 2 * STEP[how ?? 'walk'] * part * move;
        for (const [k, s] of SIDES.entries()) {
            const p = (((gait / 2 + k / 2) % 1) + 1) % 1;
            const down = p < part;
            const u = down ? p / part : (p - part) / (1 - part);
            const lifts = max(move, this.steps ?? 0);
            const along = down ? long * (0.5 - u) : long * (u * u * (3 - 2 * u) - 0.5);
            const up = down ? 0 : sin(u * PI) * lifts * (0.07 + 0.13 * run);
            const roll = move * abs(go[1]) * (down ? -0.24 * step(0.18, 0, u) + 0.62 * step(0.55, 1, u) : 0.62 * step(0.6, 0, u) - 0.24 * step(0.6, 1, u)) * (go[1] < -0.3 ? 0.4 : 1) * (1 - 0.6 * low);
            const hip = [HIP[0] * s + sway, high, -0.06 * low];
            const foot = [(0.1 + 0.03 * low) * s + go[0] * along, ANKLE[1] + up + max(roll, 0) * 0.11, go[1] * along + low * (k ? -0.2 : 0.1) * (1 - move) - 0.01];
            const front = unit([0.1 * s, 0, 1]);
            const [knee, ankle] = bends(hip, foot, THIGH, CALF, front);
            all[LEG[k]] = limb(at(HIP, s), hip, knee, front);
            all[SHIN[k]] = limb(at(KNEE, s), knee, ankle, front);
            all[SHOE[k]] = times(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...less(ankle, at(ANKLE, s)), 1]), joint(at(ANKLE, s), roll + (low && k ? 0.5 * low * (1 - move) : 0), 0.1 * s));
        }

        // The left arm holds the flashlight to where they look, the right one swings
        const look = [sin(yaw) * cos(height), sin(height), cos(yaw) * cos(height)];
        for (const [k, s] of SIDES.entries()) {
            const shoulder = on(all[BODY], at(SHOULDER, s));
            const swing = cos(g) * move * go[1];
            const goal = k === 0 ? [shoulder[0] - 0.05 + look[0] * 0.3, shoulder[1] - 0.3 + 0.13 * aim + look[1] * 0.28 * aim, shoulder[2] + 0.12 + look[2] * (0.1 + 0.16 * aim) + 0.012 * sin(2 * g) * move]
                : [shoulder[0] + 0.035 * s - 0.05 * run * s, shoulder[1] - 0.515 + 0.03 * low + 0.24 * run + 0.05 * abs(swing), shoulder[2] + 0.05 + 0.1 * low + (0.2 + 0.12 * run) * swing + 0.12 * run];
            const back = unit([0.45 * s, -0.55, -0.9]);
            const [elbow, wrist] = bends(shoulder, goal, UPPER, LOWER, back);
            all[ARM[k]] = limb(at(SHOULDER, s), shoulder, elbow, back.map((v) => -v));
            all[HAND[k]] = limb(at(ELBOW, s), elbow, wrist, k === 0 ? unit([-0.5, 0.75, 0.2]) : back.map((v) => -v));
            if (k === 0) this.holds = on(all[HAND[0]], [WRIST[0] - 0.006, WRIST[1] - 0.06, WRIST[2] + 0.034]);
        }
        const way = unit([look[0], look[1] * aim - (1 - aim) * 0.9, look[2]]);
        all[LAMP] = aimed(this.holds, way);
        all[SHINE] = this.torch ? all[LAMP] : aimed(this.holds, way, 0.0001);

        this.here = place(this.x, 0, this.z, this.body);
        if (this.lies) this.here = times(place(this.x, 0.12 * this.lies, this.z, this.falls), joint([0, 0, 0], -1.52 * this.lies));
        for (let k = 0; k < 17; k++) bones.set(all[k] ? times(this.here, all[k]) : this.here, k * 16);
        this.lens = on(this.here, this.holds.map((v, i) => v + way[i] * 0.125));
        this.way = [way[0] * cs + way[2] * sn, way[1], way[2] * cs - way[0] * sn];
        this.headAt = on(bones.subarray(HEAD * 16, HEAD * 16 + 16), MIDDLE);
    }

    /* Their flashlight, for engine.js */
    beam() { return this.torch && this.gone < 0.5 && this.lens ? { at: this.lens, way: this.way, power: 0.72 } : null; }

    /* What engine.js draws. light: how bright the lamps are here. eye: yours. Too close there is nobody, or you would look into a head. */
    drawn(light, eye) {
        const gone = this.lies > 0.5 ? this.gone : max(this.gone, 1 - step(0.3, 0.55, hypot(this.x - eye[0], this.z - eye[2])));
        return gone > 0.97 ? [] : [{ shape: this.shape, bones: this.bones, jaw: 0, light, gone: gone < 0.03 ? 0 : gone }];
    }
}
