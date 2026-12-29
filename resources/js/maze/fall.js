/* Your death, in the maze and in the library. There are four, and they take turns (KILLS):
   sever: she bites your head off, and you see through it while it rolls away. Then your body drops.
   eat:   the mouth closes around you and swallows. Your body still stands for a moment.
   knife: you are stabbed, you fall, and it goes on in your back.
   ribs:  you fall on your back, and two hands open your chest.
   Everything ends with you from above, while the blood spreads. The shapes are in corpse.js. */

import * as sound from './audio.js';
import { aim, aimed, place } from './engine.js';
import { BEATS, BODY, CLAWS, CUT, DROPS, COLLAR, FEET, FIST, HEAD, HEART, HINGE, JAWS, LAMP, NAPE, NECK, POOL, RIBS, SKULL, SPLASH, THROAT, TORCH, TRAIL } from './corpse.js';
import { joint, on, times } from './petals.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, PI, sin } = Math;
const clamp = (v) => min(max(v, 0), 1);
const ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const minus = (a, b) => a.map((v, i) => v - b[i]);
const unit = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const roll = (i) => { const v = sin(i * 71.3) * 4375.5; return v - floor(v); };
const frame = (o, x, y, z) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1]);
const NOTHING = new Float32Array(16);
const [UP, DOWN] = [[0, 1, 0], 0.44]; // seconds that a fall takes

/* When she bites, stabs, or breaks something, in seconds from the start of that scene */
const [BITES, CHEWS, STABS, AGAIN, BREAKS] = [[0.34, 0.72, 1.16], [0.36, 0.82, 1.22, 1.58, 1.9], [0.4, 0.78, 1.14], [0.45, 0.86, 1.22, 1.66], [0.3, 0.78, 1.2]];

/* Who comes next: every death once, and then again. Never the same one twice. */
let [bag, last] = [[], ''];
function next(names) {
    if (!bag.length) {
        bag = [...names];
        for (let i = bag.length - 1; i > 0; i--) { const k = floor(Math.random() * (i + 1)); [bag[i], bag[k]] = [bag[k], bag[i]]; }
        if (bag.at(-1) === last) bag.reverse();
    }
    return (last = bag.pop());
}
export const KILLS = ['sever', 'eat', 'knife', 'ribs'];

/* maze, you: of this run. body(): what makeCorpse gave, or nothing while it is not ready. calm(): less shaking and no flashes. gentle(): you only sink down, without blood. */
export function makeFall({ maze, you }, { body, calm, gentle = () => false }) {
    const fall = { on: false, time: 0, kill: '', black: 0, gore: 0, hurt: 0, tear: 0, zoom: 1, torch: null, flash: null, things: [] };
    const rooms = Object.fromEntries(['prone', 'supine', 'jaws', 'arms'].map((name) => [name, new Float32Array(17 * 16)])); // for their bones
    let [from, home, turn, spot, lift, mild, quiet, parts, doll] = [null, null, 0, [0, 0], 0, false, false, null, false];
    let [scenes, part, clock, kick, bled, rest, shown] = [[], 0, 0, 0, null, 1.7, []];

    /* From where you lie to the world: a spot, and a direction */
    const at = ([x, y, z]) => [spot[0] + x * cos(turn) + z * sin(turn), y + lift, spot[1] - x * sin(turn) + z * cos(turn)];
    const way = ([x, y, z]) => [x * cos(turn) + z * sin(turn), y, z * cos(turn) - x * sin(turn)];
    const safe = (p) => { const [a, y, c] = at(p); const [x, z] = maze.push(a, c, 0.18); return [x, y, z]; }; // not in a wall
    const look = (eye, to, tip = 0) => Object.assign(you, { eye, ahead: unit(minus(to, eye)), roll: tip });
    const see = (eye, ahead, up) => { // for when you look straight down, or are upside down
        let a = unit(ahead);
        if (abs(a[1]) > 0.9995) a = unit([a[0] + 0.03, a[1], a[2]]);
        const [r, u] = aim(a);
        Object.assign(you, { eye, ahead: a, roll: atan2(-dot(up, r), dot(up, u)) });
    };
    const shaken = (k = 1) => (quiet ? [0, 0, 0] : [0, 1, 2].map(() => (Math.random() - 0.5) * 0.07 * kick * k));
    const lens = () => { // what is in front of your eyes: x to your left, y up, z ahead
        const [r, u] = aim(you.ahead);
        const [c, s] = [cos(you.roll), sin(you.roll)];
        const right = r.map((v, i) => v * c + u[i] * s);
        return frame(you.eye, right.map((v) => -v), u.map((v, i) => v * c - r[i] * s), you.ahead);
    };
    const blow = (k, gore = 0.3) => { // it hits you
        kick = k;
        Object.assign(fall, { gore: min(1, fall.gore + gore), hurt: quiet ? 0.25 : 0.9 * k, tear: quiet ? 0 : 0.7 * k });
    };

    /* There must be room for you on the floor. Best is where you look, or away from it when you fall on your back. A body does not go through a wall. */
    function lands(back) {
        let best = -Infinity;
        const base = you.turn + (back ? PI : 0);
        const free = (x, z, size) => { const [p, q] = maze.push(x, z, size); return hypot(p - x, q - z) < 0.03 && maze.sees(you.x, you.z, x, z); };
        for (let i = 0; i < 24; i++) for (const off of [1.05, 0.7, 0.35, 0, -0.4]) { // your feet stay where they are, if they can
            const side = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * PI / 12;
            const [sn, cs] = [sin(base + side), cos(base + side)];
            const [x, z] = [you.x + sn * off, you.z + cs * off];
            let good = -abs(side) * 0.22 - (1.05 - off) * 0.6;
            for (let far = -1.15; far < 1.9; far += 0.22) if (free(x + sn * far, z + cs * far, 0.24)) good += far < 1.25 ? 1 : 0.45;
            if (good > best) [best, turn, spot] = [good, base + side, [x, z]];
        }
        const rug = (maze.rugs ?? []).some(([x, z]) => hypot(x - spot[0], z - spot[1]) < 2.1); // the blood lies on top of it
        lift = rug ? 0.028 : 0;
        home = place(spot[0], lift, spot[1], turn);
        rest = 0.75;
        while (rest < 1.7) { const [x, , z] = at([0.28, 0, rest + 0.08]); if (!free(x, z, 0.15)) break; rest += 0.05; } // where your head stops
    }

    /* Your body. up: 0 it lies, 1 it stands. head: true, or where it is. whole: your neck was not cut. The blood that is on the floor comes with it. */
    function lies(name, { up = 0, head = null, whole = head === true, trail = 0, spurts = 0 } = {}) {
        const shape = parts?.[name];
        if (!shape) return;
        const all = rooms[name];
        const angle = up * PI / 2;
        const [c, s] = [cos(angle), sin(angle)];
        const mine = up ? times(home, frame([0, -FEET * s, FEET * (1 - c)], [1, 0, 0], [0, c, -s], [0, s, c])) : home;
        for (let k = 0; k < 17; k++) all.set(NOTHING, k * 16);
        const put = (bone, matrix) => all.set(matrix, bone * 16);
        put(BODY, mine);
        put(LAMP, home);
        if (head) put(HEAD, head === true ? mine : head);
        if (name === 'prone') { if (whole) put(COLLAR, mine); else { put(NECK, mine); if (head) put(NAPE, head); } }
        if (bled !== null) {
            const [grows, middle] = [1 - exp(-bled * 0.42), name === 'prone' ? [0.05, 0, 0.55] : [0, 0, 0.3]];
            const big = (size) => { const m = place(0, 0, 0, turn, size); m.set([0, 1, 0], 4); m.set(plus(at(middle), [0, 0.004, 0]), 12); return m; };
            put(POOL, big(0.42 + 1.8 * grows));
            put(SPLASH, big(0.55 + 0.45 * min(bled / 0.09, 1)));
        }
        if (name === 'prone' && trail) {
            const [a, b] = [at([0.05, 0, 0.5]), at([0.28, 0, 0.5 + (rest - 0.5) * trail])];
            const line = minus(b, a);
            const m = place(0, 0, 0, atan2(line[0], line[2]));
            for (let i = 8; i < 11; i++) m[i] *= hypot(...line);
            m.set(plus(a, [0, 0.004, 0]), 12);
            put(TRAIL, m);
        }
        if (name === 'prone' && spurts > 0.02) DROPS.forEach((bone, i) => { // out of your neck, with every beat
            const [time, long] = [fall.time + i * 0.085, 0.51];
            const t = time % long;
            const n = floor(time / long) + i * 31;
            const out = unit([mine[8], mine[9], mine[10]]);
            const speed = plus(out.map((v) => v * (1.5 + 1.3 * roll(n)) * spurts), [(roll(n + 5) - 0.5) * 1.1 * spurts, 0.35 * spurts, (roll(n + 9) - 0.5) * 1.1 * spurts]);
            const p = plus(plus(on(mine, CUT), speed, t), [0, -4.9 * t * t, 0]);
            if (p[1] > 0.01) put(bone, frame(p, ...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => v.map((q) => q * (0.5 + 2.6 * t)))));
        });
        shown.push({ shape, bones: all, jaw: 0, gone: 0 });
        return (bone, matrix) => put(bone, times(mine, matrix)); // for what moves in it
    }
    const headAt = () => times(times(home, place(0.28, 0, rest, PI / 2 + 0.25)), place(-SKULL[0], 0, -SKULL[2])); // it looks back at the rest of you

    /* The mouth. gap: 1 is wide open, 0 is shut. deep: how far you are in it. tip: she holds her head to a side. */
    function mouth(gap, deep = 0, tip = 0) {
        const shape = parts?.jaws;
        if (!shape) return;
        const eye = times(lens(), joint([0, 0, 0], 0, 0, tip));
        for (let k = 0; k < 17; k++) rooms.jaws.set(NOTHING, k * 16);
        rooms.jaws.set(times(eye, place(0, 0, -deep)), THROAT * 16);
        JAWS.forEach((bone, i) => { const s = i ? -1 : 1; rooms.jaws.set(times(times(eye, place(s * gap * 0.3, 0, 0)), joint([s * 0.5, 0, 0.1], 0, -s * gap * 0.35)), bone * 16); });
        shown.push({ shape, bones: rooms.jaws, jaw: 0, gone: 0, light: 0.35 });
    }
    /* Her arms. fist: [where, where the blade points, where the arm comes from]. claws: two of [where the tips are, where they press, where the arm comes from] */
    function arms({ fist = null, claws = [] }) {
        const shape = doll ? parts?.toy : parts?.arms;
        const all = rooms.arms;
        for (let k = 0; k < 17; k++) all.set(NOTHING, k * 16);
        const hold = (bone, [where, down, arm]) => { const y = unit(down.map((v) => -v)); const z = unit(minus(y.map((v) => v * dot(arm, y)), arm)); all.set(frame(where, cross(y, z), y, z), bone * 16); };
        if (fist) hold(FIST, fist);
        claws.forEach((one, i) => one && hold(CLAWS[i], one));
        if (shape) shown.push({ shape, bones: all, jaw: 0, gone: 0 });
    }
    const knife = (where, blade, close = false) => fall.things.push({ what: 'knife', home: aimed(where, blade, 1.1), close }); // close: your eyes are on it
    /* 0: the arm is raised, 1: it is in. For the stab that is next, or was last. */
    const strikes = (t, list) => max(0, ...list.map((hit) => (t < hit ? ease((t - hit + 0.11) / 0.11) : 1 - ease((t - hit - 0.09) / 0.2))));

    const beam = (to, power = 0.62) => { const lamp = at([TORCH[0], 0.06, TORCH[2]]); return { at: lamp, way: unit(minus(at(to), lamp)), power }; };
    const held = (power = 0.55) => ({ at: plus(you.eye, [0, -0.12, 0]), way: you.ahead, power });
    const glint = ([x, y, z], [a, c], power) => { const k = (y - 0.2) / (2 * y - 0.25); return [...at([x + (a - x) / k, y + 0.15, z + (c - z) / k]), power]; }; // a light whose reflection lies on you, and not in the blood next to you

    /* How your head flies, rolls and stops. Gives back how far it rolled. */
    function rolls(t, long, hits) {
        const [flies, q] = [0.5, clamp((t - 0.5) / (long - 0.5))];
        const land = at([0.1, 0.11, 0.35]);
        const end = at([0.28, 0.105, rest]);
        const s = 1 - (1 - q) ** 2.3;
        const k = min(t / flies, 1);
        const eye = q ? mix(land, end, s) : mix(from.eye, land, k);
        if (!q) { const high = from.eye[1]; eye[1] = high + 0.8 * k - (high + 0.8 - land[1]) * k * k; } else eye[1] += 0.2 * abs(sin(q * PI * 2.6)) * (1 - q) ** 2;
        const turns = quiet ? 0.5 * ease(t / long) : 1.2 * k + 2.3 * s; // it stops upside down, and looks back
        const angle = turns * PI * 2;
        const start = atan2(from.ahead[0], from.ahead[2]);
        const off = atan2(sin(turn - start), cos(turn - start));
        const goes = start + off * ease(t / 0.4);
        const d = [sin(goes), 0, cos(goes)];
        const settles = ease((q - 0.72) / 0.28);
        const wobble = quiet ? 0 : 0.3 * sin(t * 7) * (1 - settles) * min(t * 3, 1);
        let [ahead, up] = [plus(d.map((v) => v * cos(angle)), UP, -sin(angle)), plus(UP.map((v) => v * cos(angle)), d, sin(angle))];
        up = plus(up, cross(ahead, up), wobble);
        const back = unit(minus(at([0, 0.6, -0.8]), eye)); // there you still stand
        see(plus(eye, shaken()), mix(ahead, back, settles), mix(up, way([1, 0.14, 0]), settles));
        if (hits(flies)) { sound.rolls(1.4); kick = 0.7; }
        [0.17, 0.36, 0.58, 0.8].forEach((when, i) => { if (hits(flies + when * (long - flies))) sound.rolls(0.9 - 0.18 * i); });
        return s * (q > 0 ? 1 : 0);
    }
    /* From above, slowly away from you. aims: the middle of the picture. */
    function above(t, long, aims, high = [1.1, 1.05]) {
        const y = high[0] + high[1] * ease(t / (long + 0.6));
        const swing = 0.5 - 0.16 * t;
        const [x, z] = [aims[0] + 0.42 * sin(swing), aims[1] - 0.08 - 0.42 * cos(swing)];
        look(plus(at([x, y, z]), shaken(0.6)), at([aims[0], 0.05, aims[1]]), 0.16 - 0.05 * t);
        Object.assign(fall, { torch: beam([0.05, 0.09, 0.42]), flash: glint([x, y, z], [0, 0.3], 0.62 + 0.2 * t), gore: 0, black: max(1 - t / 0.16, ease((t - long + 0.8) / 0.8)) });
    }
    const dark = { long: 0.18, play: () => { fall.black = 1; fall.gore = 0; } };
    const topples = (t, when) => 1 - clamp((t - when) / 0.62) ** 2.3; // from standing to lying
    const shuts = (t, long) => ease((t - long + 0.35) / 0.3); // your eyes

    /* The deaths, scene after scene. t: seconds in it, hits(when): true once, when it is that late. */
    const PLAYS = {
        sever: () => [
            { long: 1.3, play(t, long, hits) {
                look(plus(from.eye, shaken()), plus(from.eye, from.ahead), from.roll + (quiet ? 0 : 0.1 * kick * sin(t * 40)));
                BITES.forEach((when, i) => { if (hits(when)) { sound.chomp(0.8 + 0.25 * i); blow(0.8 + 0.2 * i, 0.32); } });
                if (hits(BITES[2] + 0.06)) sound.rips();
                const shut = max(...BITES.map((when) => (t < when ? ease((t - when + 0.2) / 0.17) : 1 - 0.75 * ease((t - when - 0.12) / 0.14))));
                mouth(1 - shut, 0.02, 0.24 * sin(t * 5));
                Object.assign(fall, { torch: held(), flash: [...on(lens(), [0, 0.12, 0.02]), 0.1], zoom: 1 - (quiet ? 0 : 0.1 * kick), black: t > BITES[2] + 0.04 ? 1 : 0 });
            } },
            { long: 2.3, play(t, long, hits) {
                const s = rolls(t, long, hits);
                lies('prone', { up: 1, trail: s, spurts: 1 });
                Object.assign(fall, { torch: beam([0, 0.95, -1.1], 0.5), flash: [...at([0.1, 1.2, 0.6]), 0.2], gore: max(0.3, 1 - t * 0.5), black: 1 - ease(t / 0.12) });
            } },
            { long: 2.3, play(t, long, hits) {
                const up = topples(t, 0.35);
                if (hits(0.97)) { sound.slam(false); bled = 0; blow(0.8, 0); }
                const eye = at([0.28, 0.105, rest]);
                see(plus(eye, shaken(0.7)), minus(at(mix([0, 0.16, 0.35], [0, 0.6, -0.8], up)), eye), way([1, 0.14 - 0.1 * ease(t / long), 0]));
                lies('prone', { up, trail: 1, spurts: up > 0 ? 0.9 : 0.55 * exp(-(t - 0.97)) });
                Object.assign(fall, { torch: beam(mix([0.05, 0.09, 0.42], [0, 0.95, -1.1], up), 0.5), flash: [...at([0.1, 0.9, 0.9]), 0.2], gore: 0.24, black: shuts(t, long) });
            } },
            dark,
            { long: 3.2, play(t, long) { above(t, long, [0.14, 0.35 + 0.32 * rest], [1.1 + 0.36 * rest, 0.8]); lies('prone', { head: headAt(), trail: 1, spurts: 0.25 * exp(-t) }); } },
        ],
        eat: () => [
            { long: 2.5, play(t, long, hits) {
                const down = ease((t - 0.5) / 2); // your head goes back, and further in
                look(plus(from.eye, shaken(1.2)), plus(plus(from.eye, from.ahead), [0, 0.25 * down, 0]), from.roll + (quiet ? 0.1 * down : 0.12 * kick * sin(t * 37) + 0.3 * down));
                CHEWS.forEach((when, i) => { if (hits(when)) { sound.chomp(0.75 + 0.12 * i); blow(0.85, 0.24); } });
                if (hits(1.35)) sound.rips();
                if (hits(2.06)) sound.gulp();
                const shut = max(...CHEWS.map((when) => (t < when ? ease((t - when + 0.19) / 0.15) : 1 - (0.75 - 0.35 * down) * ease((t - when - 0.08) / 0.13))));
                mouth(1 - shut, 0.1 + 0.34 * down, 0.2 * sin(t * 4));
                Object.assign(fall, { torch: held(0.55 * (1 - 0.6 * down)), flash: [...on(lens(), [0, 0.12, 0.02]), 0.12 * (1 - 0.5 * down)], zoom: 1 - (quiet ? 0 : 0.12 * kick), black: ease((t - 1.95) / 0.4) });
            } },
            { long: 0.45, play(t, long, hits) { Object.assign(fall, { black: 1, gore: 0 }); if (hits(0.05)) sound.chomp(0.5); } },
            { long: 2.7, play(t, long, hits) { // from the floor in front of you
                const up = topples(t, 0.85);
                if (hits(1.47)) { sound.slam(false); bled = 0; blow(0.9, 0.35); }
                look(plus(safe([0.42, 0.3, rest + 0.1]), shaken()), at(mix([0.04, 0.14, 0.5], [0, 0.95, -1.05], up)), 0.06);
                lies('prone', { up, spurts: up > 0 ? 1 : 0.6 * exp(1.47 - t) });
                Object.assign(fall, { torch: beam(mix([0.05, 0.09, 0.42], [0, 1.1, -1.1], up), 0.55), flash: [...at([0.5, 1.3, 0.9]), 0.32], gore: t < 1.47 ? 0 : max(0, 0.45 - (t - 1.47) * 0.35), black: max(1 - ease(t / 0.2), shuts(t, long)) });
            } },
            dark,
            { long: 3, play(t, long) { above(t, long, [0.04, 0.3], [1, 1.1]); lies('prone', { spurts: 0.35 * exp(-t * 0.8) }); } },
        ],
        knife: () => [
            { long: 1.45, play(t, long, hits) {
                const down = ease((t - 0.35) / 1.1);
                look(plus(from.eye, plus(shaken(), [0, -0.22 * down, 0])), plus(plus(from.eye, from.ahead), [0, -0.12 - 0.3 * down, 0]), from.roll + 0.1 * down + (quiet ? 0 : 0.14 * kick * sin(t * 31)));
                STABS.forEach((when) => { if (hits(when)) { sound.stab(); blow(1, 0.26); } });
                const [k, eye] = [strikes(t, STABS), lens()];
                const spin = (v) => minus(on(eye, v), on(eye, [0, 0, 0]));
                const [where, blade] = [on(eye, mix([-0.17, 0.17, 0.62], [-0.05, -0.12, 0.36], k)), spin(mix([0.12, -0.45, -0.9], [0.06, -0.72, -0.66], k))];
                arms({ fist: [where, blade, spin([-0.95, 0.5, 0.3])] });
                knife(where, blade, true);
                Object.assign(fall, { torch: held(0.6), flash: [...on(eye, [0.1, 0.2, 0]), 0.14] });
            } },
            { long: DOWN, play(t) {
                const k = t / DOWN;
                const eye = mix(from.eye, at([0.15, 0.1, 0.62]), k);
                eye[1] = from.eye[1] - 0.22 + (0.1 + lift - from.eye[1] + 0.22) * k * k;
                look(eye, mix(plus(from.eye, from.ahead), at([0.1, 0, 1.5]), ease(k * 1.3)), 0.1 - 1.3 * k * k);
                fall.torch = held(0.6);
            } },
            { long: 1.5, play(t, long, hits) { // your head hits the floor, and once more. In front of you is your own hand.
                if (hits(0)) { sound.slam(); bled = 0; blow(1, 0.3); }
                const hard = exp(-t * 7);
                look(plus(at([0.15, 0.1 + 0.07 * hard * abs(sin(t * 15)), 0.62]), shaken()), at([0.27, 0.05, 0.99]), -1.32 + (quiet ? 0.05 : 0.2) * hard * sin(t * 26) - 0.05 * t);
                lies('prone', { whole: true });
                Object.assign(fall, { torch: beam([0.05, 0.09, 0.42]), flash: [...at([-0.12, 0.62, 0.95]), 0.34], gore: max(0.2, 0.85 - t * 0.6), black: max(quiet || t > 0.05 ? 0 : 0.85, 1 - abs(t - 0.85) / 0.12, shuts(t, long)), zoom: 1 + (quiet ? 0 : 0.12 * hard * sin(t * 30)) });
            } },
            dark,
            { long: 4.4, play(t, long, hits) {
                const late = t - AGAIN.at(-1);
                AGAIN.forEach((when) => { if (hits(when)) { sound.stab(); kick = 0.8; } });
                above(t, long, [0.04, 0.22], [1.15, 1.05]);
                lies('prone', { head: true });
                const now = max(0, AGAIN.findIndex((when) => t < when + 0.16));
                const one = late > 0 ? AGAIN.length - 1 : now;
                const goal = [[-0.05, 0.27, 0.36], [0.07, 0.27, 0.26], [-0.02, 0.265, 0.17], [0.03, 0.275, 0.31]];
                const k = late > 0 ? 1 : strikes(t, AGAIN); // the last time it stays in you
                const where = at(mix(plus(goal[one], [-0.12, 0.42, -0.06]), goal[one], k));
                const blade = way(mix([0.35, -1, 0.1], [0.08, -1, 0.05], k));
                knife(where, blade);
                const off = ease((late - 0.35) / 0.5);
                if (off < 1) arms({ fist: [plus(where, way([-1.5, 0.5, -0.7]), off), blade, way([-0.88, 0, -0.35])] });
            } },
        ],
        ribs: () => [
            { long: 0.5, play(t, long) {
                const k = t / long;
                const eye = mix(from.eye, at([0, 0.17, 0.68]), k);
                eye[1] = from.eye[1] + (0.17 + lift - from.eye[1]) * k * k;
                see(eye, mix(from.ahead, way([0, 0.75, -0.66]), ease(k)), UP);
                fall.torch = held(0.6);
            } },
            { long: 2.1, play(t, long, hits) { // you see your own chest, and the hands
                if (hits(0)) { sound.slam(); blow(1, 0.35); }
                const eye = plus(at([0, 0.215 + 0.05 * exp(-t * 6) * abs(sin(t * 14)), 0.7]), shaken(0.8));
                see(eye, way([0.03 * sin(t * 3), 0.13 + 0.2 * exp(-t * 5), -1]), UP);
                if (hits(0.62)) { sound.stab(); blow(0.7, 0.3); bled = 0; }
                if (hits(1.3)) { sound.ribs(1); blow(1, 0.35); }
                if (hits(1.72)) { sound.ribs(1.2); blow(1, 0.35); }
                const [comes, pulls] = [ease(t / 0.6), 0.35 * ease((t - 1.24) / 0.12) + 0.3 * ease((t - 1.68) / 0.1)];
                opens([pulls * 0.8, pulls * 0.5, pulls * 0.25], t, 1);
                arms({ claws: [1, -1].map((s) => [at([s * (0.03 + 0.16 * pulls + 0.2 * (1 - comes)), 0.2 + 0.5 * (1 - comes) + 0.09 * pulls, 0.27 - 0.25 * (1 - comes)]), way([s * 0.35 * pulls, -1, -0.3]), way([s * 0.3, 0, -0.95])]) });
                Object.assign(fall, { torch: { at: at([0.1, 0.5, 0.95]), way: unit(way([-0.05, -0.2, -1])), power: 0.7 }, flash: [...at([0, 0.75, 0.6]), 0.34], black: max(quiet || t > 0.05 ? 0 : 0.85, shuts(t, long)), gore: max(0.15, fall.gore) });
            } },
            dark,
            { long: 4.6, play(t, long, hits) {
                BREAKS.forEach((when, i) => { if (hits(when)) { sound.ribs(1 + 0.15 * i); kick = 0.7; } });
                const near = ease(t / 3.2);
                const eye = safe([0.62 - 0.3 * near, 0.95 - 0.14 * near, -0.32 + 0.24 * near]);
                look(plus(eye, shaken(0.6)), at([0.01, 0.12, 0.3]), 0.1);
                const wide = BREAKS.map((when) => { const k = clamp((t - when) / 0.17); return k ? 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 : 0; });
                opens(wide.map((k, i) => 0.52 * [0.55, 0.35, 0.2][i] + (1 - 0.52 * [0.55, 0.35, 0.2][i]) * k), t, max(0, 1 - max(0, t - 1.2) / 2.2));
                const [all, off] = [(wide[0] + wide[1] + wide[2]) / 3, ease((t - 1.55) / 0.7)];
                if (off < 1) arms({ claws: [1, -1].map((s) => [at([s * (0.1 + 0.15 * all + 0.1 * off), 0.24 + 0.03 * all + 0.7 * off, 0.29 + 0.8 * off]), way([s * 0.5, -1, 0.1]), way([s * 0.3 - 0.4, 0, 0.85])]) }); // she is behind your head, where the camera is not
                Object.assign(fall, { torch: beam([0.02, 0.16, 0.3], 0.5), flash: [...plus(eye, [0, 0.3, 0]), 0.5 + 0.06 * t], gore: 0, black: max(1 - t / 0.16, ease((t - long + 0.8) / 0.8)) });
            } },
        ],
    };
    /* Your chest. wide: how far the ribs are open, from the top down. beats: how strong your heart still is. */
    function opens(wide, t, beats) {
        const put = lies('supine', { head: part > 2 });
        if (!put) return;
        RIBS.forEach((bones, side) => bones.forEach((bone, g) => put(bone, joint([(side ? -1 : 1) * HINGE[0], HINGE[1], 0], 0, 0, (side ? 1 : -1) * wide[2 - g] * (1.75 + 0.12 * sin(g * 5 + side))))));
        const pulse = (t * (0.9 + 0.9 * beats)) % 1;
        const size = 1 + 0.13 * beats * (exp(-(((pulse - 0.12) / 0.07) ** 2)) + 0.6 * exp(-(((pulse - 0.36) / 0.08) ** 2)));
        put(HEART, joint(BEATS, 0, 0, 0, size));
    }

    /* who: who got you, if it matters. The doll has a knife. */
    fall.begin = (who = '') => {
        [mild, quiet, parts, doll] = [Boolean(gentle()), Boolean(calm()), body(), who === 'doll'];
        fall.kill = KILLS.includes(who) ? who : who === 'doll' ? 'knife' : parts ? next(KILLS) : 'sever';
        lands(fall.kill === 'ribs' && !mild);
        from = { eye: [...you.eye], ahead: [...you.ahead], roll: you.roll };
        [scenes, part, clock, kick, bled, shown] = [parts ? PLAYS[fall.kill]() : PLAYS.sever().slice(0, 2), 0, 0, 0, null, []]; // without the pack there is nothing to see of you
        Object.assign(fall, { on: true, time: 0, black: 0, gore: 0, hurt: 0, tear: 0, zoom: 1, flash: null, things: [], torch: { at: [...you.eye], way: [...you.ahead], power: 0.5 } });
        Object.assign(you, { frozen: true, forced: null, speed: [0, 0], sink: null, tilt: 0, shake: 0 });
    };
    fall.end = () => { Object.assign(fall, { on: false, black: 0, gore: 0, hurt: 0, tear: 0, zoom: 1, torch: null, flash: null, things: [] }); Object.assign(you, { frozen: false, roll: 0 }); };

    /* Every frame, after movePlayer. Returns true when it is over. */
    fall.live = (s) => {
        const t = fall.time += s;
        if (mild) { // your legs give way, and it gets dark
            const k = ease(t / 1.5);
            look(mix(from.eye, [from.eye[0], 0.5, from.eye[2]], k), mix(from.eye, at([0, 0, 0.9]), 0.5 + 0.5 * k), from.roll - 0.25 * k);
            Object.assign(fall, { black: ease((t - 0.5) / 1.1), torch: { at: you.eye, way: you.ahead, power: 0.4 } });
            return t > 1.9;
        }
        let before = clock || -1;
        clock += s;
        while (clock >= scenes[part].long) {
            clock -= scenes[part].long;
            before = -1;
            if (++part === scenes.length) return true;
        }
        kick *= exp(-s * 8);
        if (bled !== null) bled += s;
        shown = [];
        Object.assign(fall, { gore: max(0, fall.gore - s * 0.22), hurt: fall.hurt * exp(-s * 5), tear: fall.tear < 0.02 ? 0 : fall.tear * exp(-s * 6), black: 0, zoom: 1, flash: null, things: [] });
        scenes[part].play(clock, scenes[part].long, (when) => before < when && clock >= when);
        return false;
    };

    /* What engine.js draws: all of this has the light of the place where you are, but not in a mouth */
    fall.drawn = (light) => (fall.on && !mild ? shown.map((one) => ({ light, ...one })) : []);
    return fall;
}
