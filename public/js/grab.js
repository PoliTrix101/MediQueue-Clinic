/* What waits behind the front door of the school. When you step into the light before it, the door goes black, eyes and mouths open in there, and the
   arms of the nurse come out, hold you, and pull you into her open face. After that comes the horror game.
   pov.js loads this file on the way there, and walk.js draws it. Her arm, her head and her mouth are the ones of the game (design/login-scene/grab.mjs).
   Metres as in walk.js: x goes right, y goes into the clinic and z goes up. You come from +y, so the door looks to +y. s: seconds since you stepped into the light. */

const { abs, cos, exp, floor, hypot, max, min, PI, sin } = Math;
const DOOR = { x: 5.5, y: -161.5, half: 1.56, low: -0.12, high: 2.5 };
const LIGHT = { middle: [5.5, -154.9], half: [3.4, 1.5] }; // the light on the ground: where it is, and half as wide and as long as it is
export const inLight = ([x, y]) => abs(x - LIGHT.middle[0]) < LIGHT.half[0] && abs(y - LIGHT.middle[1]) < LIGHT.half[1];
const [BURST, HELD, FACE, END] = [1.25, 1.62, 2.5, 3.75]; // the arms come, they have you, her face opens, and it is dark
export const LONG = END;
const TUBE = 90 * 14 * 6; // the corners of the long part of an arm, which come last in grab.bin

const step = (a, b, v) => { const t = min(max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const add = (...all) => all[0].map((_, i) => all.reduce((sum, v) => sum + v[i], 0));
const by = (a, k) => a.map((v) => v * k);
const unit = (a) => by(a, 1 / (hypot(...a) || 1));
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const roll = (i) => { const v = sin(i * 127.1 + 3.7) * 43758.5453; return v - floor(v); };

/* How you are pulled. share: how much of the way to the door is gone. low: how far you are down on the ground. tilt: your head, over to one side. shake: 0 to 1. */
export function pull(s) {
    const hits = [[HELD, 1], [2.05, 0.9], [2.62, 0.8]].reduce((sum, [at, much]) => sum + (s > at ? much * exp((at - s) * 6) : 0), 0);
    const last = min(max((s - 2.6) / 0.9, 0), 1);
    return {
        share: 0.13 * step(HELD, 1.8, s) - 0.035 * step(1.84, 2.03, s) + 0.27 * step(2.05, 2.28, s) - 0.035 * step(2.32, 2.6, s) + 0.67 * last ** 2.2, // you hold against it, and it does not help
        low: 0.12 * step(HELD, 1.75, s) + 0.62 * step(2.07, 2.36, s) - 0.42 * step(2.75, 3.4, s),
        tilt: 0.1 * step(HELD, 1.72, s) - 0.27 * step(2.05, 2.25, s) + 0.34 * step(2.62, 3.1, s) + (s > HELD ? 0.025 * sin(s * 19) : 0),
        shake: min(1, hits + 0.35 * last + 0.12 * step(BURST, HELD, s)),
    };
}

/* How you come out again when you turn around in there (Turn around and leave in maze.blade.php). Her arms hold you in the door, throw you out backwards, you roll over
   the road, a last hand comes after you, you scramble away from it, and get up. t: the seconds. The numbers are pairs of a second and a value. */
export const UP = 6.3;
const follow = (t, list) => {
    const i = list.findLastIndex(([at]) => at <= t);
    if (i < 0 || i === list.length - 1) return list.at(i < 0 ? 0 : -1)[1];
    const [[a, from], [b, to, how]] = [list[i], list[i + 1]];
    const k = (t - a) / (b - a);
    return from + (to - from) * (how === 'flat' ? k : how === 'falls' ? k * k : how === 'slows' ? 1 - (1 - k) ** 2 : k * k * (3 - 2 * k));
};
const BACK = 2 * PI; // once around, backwards
export function thrown(t) {
    const hits = [[0.45, 0.6], [1.02, 1], [1.62, 0.8], [2.1, 0.6], [2.5, 0.5], [4.02, 0.5]].reduce((sum, [at, much]) => sum + (t > at ? much * exp((at - t) * 7) : 0), 0);
    const far = follow(t, [[0, 0.45], [0.45, 0.35], [1.02, 5.6, 'flat'], [2.55, 9.1, 'slows'], [3.3, 9.1], [3.48, 9.5, 'slows'], [3.68, 9.5], [3.86, 10, 'slows'], [4.02, 10], [4.24, 10.7, 'slows'], [4.7, 10.7], [5.9, 11.2]]);
    const chase = follow(t, [[2.7, 3.5], [2.9, 5.4], [3, 5.4], [3.18, 7.4], [3.26, 7.4], [3.4, 8.8], [3.62, 8.8], [3.78, 9.2], [4.02, 9.25], [4.12, 9], [4.75, 0.2, 'falls']]);
    return {
        spot: [DOOR.x + follow(t, [[1, 0], [2.5, 0.35], [4.3, 0.1], [5.9, 0]]), DOOR.y + far],
        high: follow(t, [[0, 1.5], [0.45, 1.42], [0.72, 1.85, 'slows'], [1.02, 0.3, 'falls'], [1.3, 0.85, 'slows'], [1.62, 0.26, 'falls'], [1.86, 0.62, 'slows'], [2.1, 0.22, 'falls'], [2.3, 0.36, 'slows'], [2.5, 0.17, 'falls'], [3.28, 0.17], [3.42, 0.52], [3.62, 0.36], [3.8, 0.62], [3.98, 0.46], [4.2, 0.74], [4.45, 0.55], [4.9, 0.85], [5.45, 1.5], [5.65, 1.4], [6.1, 1.6]]),
        height: follow(t, [[0.42, -0.02], [0.72, 0.4], [1.02, 1.35], [1.66, BACK - 0.35, 'flat'], [2.1, BACK + 0.25], [2.5, BACK + 0.06], [3.28, BACK + 0.02], [3.42, BACK - 0.3], [3.66, BACK - 0.34], [3.8, BACK - 0.44], [4.02, BACK - 0.42], [4.2, BACK - 0.3], [4.55, BACK - 0.72], [4.9, BACK - 0.5], [5.45, BACK + 0.12], [6.2, BACK]]) % BACK,
        turn: follow(t, [[1, 0], [1.4, -0.3], [2, 0.5], [2.5, 0.1], [3.3, 0.06], [3.5, -0.14], [3.86, 0.16], [4.24, -0.12], [4.6, 0.35], [5.1, 0.45], [5.6, -0.12], [6.2, 0]]),
        tilt: follow(t, [[0.45, 0], [1.02, 0.35], [1.5, 0.5], [2.5, BACK + 1.2, 'slows'], [3.28, BACK + 1.15], [3.45, BACK + 0.3], [3.68, BACK - 0.32], [3.9, BACK + 0.28], [4.24, BACK - 0.24], [4.6, BACK + 0.2], [5.1, BACK - 0.13], [5.6, BACK + 0.07], [6.1, BACK]]) % BACK,
        shake: min(1, hits + 0.25 * step(0.05, 0.4, t) * step(0.6, 0.45, t)),
        arms: follow(t, [[0, 2.2], [0.45, 2.3], [0.78, 1.62], [1.25, 1.2], [1.6, 1.12], [4.3, 1.12], [5.5, 0, 'flat']]), // the second in the story of the door
        gone: follow(t, [[0, 1], [0.1, 1], [0.24, 0], [2.46, 0], [2.56, 0.96], [2.72, 0.96], [2.92, 0.1], [2.98, 0.75], [3.1, 0]]), // everything is black for a moment when your head hits the road
        chase: t > 2.7 && t < 4.75 ? { far: chase, lift: 0.16 * max(0, sin((t - 2.7) * 13)) * step(3.5, 3.3, t), curl: follow(t, [[3.3, 0.1], [3.45, 0.9], [3.6, 0.2], [3.78, 1.1], [4.1, 0.5]]) } : null, // it closes on nothing, twice
    };
}

/* The arms that take you. at: where the wrist ends up, on the screen from -1 to 1, and how far in front of you. to: where the fingers point then, to the right,
   up and ahead. from: where it comes out of the dark. gift: 1 has an eye in its palm, and 2 a mouth. */
const HOLDS = [
    { at: [-0.98, 0.12, 0.5], to: [1, 0.22, -0.1], from: [-0.9, 1.3], start: 0, big: 1.2, side: 1 },
    { at: [1.0, -0.12, 0.52], to: [-1, 0.3, -0.12], from: [1.0, 1.6], start: 0.05, big: 1.22, side: -1, gift: 1 },
    { at: [-0.36, 1.12, 0.5], to: [0.28, -1, -0.1], from: [-0.3, 2.2], start: 0.11, big: 1.12, side: -1, gift: 2 },
    { at: [0.5, 1.12, 0.56], to: [-0.22, -1, -0.05], from: [0.6, 2.1], start: 0.04, big: 1.15, side: 1 },
    { at: [-0.62, -1.08, 0.5], to: [0.42, 1, -0.1], from: [-0.7, 0.4], start: 0.09, big: 1.16, side: 1, gift: 1 },
    { at: [0.42, -1.12, 0.54], to: [-0.18, 1, -0.05], from: [0.5, 0.3], start: 0.15, big: 1.15, side: -1 },
    { at: [0.06, -0.34, 1.0], to: [0.05, 1, -0.45], from: [0.1, 1.0], start: -0.06, big: 1.2, side: 1, gift: 1 },
    { at: [-0.5, 0.5, 1.5], to: [0.5, 0.2, -0.85], from: [-1.2, 1.9], start: 0.2, big: 1.15, side: 1 },
    { at: [0.62, 0.42, 1.7], to: [-0.4, 0.1, -0.9], from: [1.25, 0.9], start: 0.24, big: 1.15, side: -1, gift: 2 },
];
/* Hands that hold the frame of the door first, from inside, and hands that crawl over the ground */
const EDGES = [
    { at: [-1.5, 1.72], to: [-1, 0.25], start: 0.42, side: 1 }, { at: [1.5, 1.32], to: [1, 0.12], start: 0.58, side: -1 }, { at: [-1.5, 0.62], to: [-1, -0.1], start: 0.74, side: 1 },
    { at: [0.72, 2.44], to: [0.2, 1], start: 0.66, side: 1 }, { at: [-0.5, 2.44], to: [-0.25, 1], start: 0.86, side: -1 }, { at: [1.5, 0.5], to: [1, -0.2], start: 0.92, side: -1 },
];
const CRAWLS = [
    { at: [-1.05, 3.6], from: [-0.9, 0.15], start: 0.92, side: 1 }, { at: [0.95, 2.9], from: [0.8, 0.15], start: 0.78, side: -1 }, { at: [-0.1, 4.7], from: [0, 0.15], start: 1.1, side: -1 },
];
/* Her faces in the dark. The first one is the one that eats you. at: to the side, how high, and how deep in the dark. */
const FACES = [
    { at: [0, 1.62, 0.55], big: 1.5, lean: 0.05, start: 0.95 }, { at: [-1.0, 0.95, 0.75], big: 1.25, lean: 0.75, start: 1.05 }, { at: [0.98, 1.98, 0.7], big: 1.2, lean: -2.5, start: 1.15 },
    { at: [1.02, 0.6, 0.95], big: 1.15, lean: -0.5, start: 1.3 },
];
/* Eyes and mouths in the dark: where, how large, which of both, and when they open */
const OPEN = Array.from({ length: 46 }, (_, i) => {
    const mouth = i % 6 === 4;
    return [DOOR.x + (roll(i) * 2 - 1) * 1.42, DOOR.low + 0.22 + roll(i + 50) * 2.25, 0.35 + 1.3 * roll(i + 90), mouth ? 0.17 + 0.12 * roll(i + 7) : 0.05 + 0.075 * roll(i + 20) ** 2, mouth ? 1 : 0, 0.25 + 0.95 * roll(i + 33), (roll(i + 60) - 0.5) * (mouth ? 1.4 : 0.7)];
});


/* Shaders ------------------------------------------------------------------------------------------------- */

/* The door is shut in the clinic, and what comes out of it stands behind that. So everything in there gets the depth of the door. */
const PLACE = `
    uniform mat4 clip; uniform vec3 eye;
    const float WALL = ${DOOR.y.toFixed(3)};
    vec4 place(vec3 p) {
        vec4 c = clip * vec4(p, 1);
        if (p.y < WALL && eye.y > WALL + .02) { vec4 q = clip * vec4(mix(eye, p, (WALL - eye.y) / (p.y - eye.y)), 1); c.z = (q.z / q.w - 4e-4 / (1. + WALL - p.y)) * c.w; }
        return c; }`;
const HEAD = `#version 300 es
    precision highp float; precision highp int; out vec4 colour; uniform sampler2D noise; uniform vec3 eye, lamp; uniform float time;
    const float WALL = ${DOOR.y.toFixed(3)};
    vec4 cloud(vec2 at, float size, float blur) { return textureLod(noise, at * size, max(log2(blur * 256. * size), 0.)); }
    void inDoor(vec3 p) { if (p.y > WALL || eye.y < WALL + .02) return; vec3 q = mix(eye, p, (WALL - eye.y) / (p.y - eye.y)); if (abs(q.x - ${DOOR.x.toFixed(2)}) > ${DOOR.half.toFixed(2)} || q.z > ${DOOR.high.toFixed(2)} || q.z < ${DOOR.low.toFixed(2)}) discard; }
    vec3 film(vec3 x) { return pow(clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
    /* An eye without a face. p: from -1 to 1. open: 0 is shut. a: how much of it is there. */
    vec4 eyeball(vec2 p, float open, vec2 gaze, float id) {
        vec4 n = textureLod(noise, p * .11 + id * .37, 0.), m = textureLod(noise, p * .33 + id * .71, 0.);
        float x = clamp(abs(p.x) / .86, 0., 1.), lid = open * .56 * pow(1. - x * x, .75), up = p.y - lid * 1.05 - .02 * (n.r - .5), down = -p.y - lid * .8 - .02 * (n.g - .5), cut = max(up, down);
        vec2 q = p - gaze * .2; float r = length(q), a = atan(q.y, q.x), round_ = sqrt(max(1. - dot(p, p) * .75, 0.));
        vec3 white = mix(vec3(.62, .55, .42), vec3(.5, .1, .06), smoothstep(.35, .95, length(p) + (m.r - .5) * .7)); white *= 1. - .85 * smoothstep(.05, .0, abs(m.a * .6 + n.g * .4 - .5)) * smoothstep(.25, .7, length(p));
        vec3 iris = mix(vec3(.5, .07, .02), vec3(.09, .008, .004), smoothstep(.17, .33, r)) * (.55 + .9 * textureLod(noise, vec2(a * .9, r * .4 + id), 0.).b); iris += vec3(1.1, .28, .05) * exp(-pow((r - .13) / .035, 2.));
        vec3 c = mix(iris, white, smoothstep(.315, .345, r)) * mix(vec3(1), vec3(.0), smoothstep(.085, .065, r)); c *= round_ * (.35 + .65 * smoothstep(-.0, -.2, up)); c += vec3(.9, .85, .75) * smoothstep(.075, .045, length(p - vec2(-.16, .19)));
        vec3 skin = vec3(.075, .05, .042) * (.4 + 1.1 * m.g) * (.7 + .6 * n.r); skin = mix(skin, vec3(.16, .012, .008), smoothstep(.09, .0, cut)); skin += .16 * smoothstep(.035, .012, abs(cut - .02)) * vec3(.5, .2, .17);
        return vec4(mix(c, skin, smoothstep(-.012, .012, cut)), smoothstep(1., .55, length(p * vec2(.95, 1.25)) + (m.r - .5) * .3)); }
    /* And a mouth */
    vec4 mouth(vec2 p, float open, float id) {
        vec4 n = textureLod(noise, p * .13 + id * .31, 0.), m = textureLod(noise, p * .4 + id * .77, 0.);
        float x = clamp(abs(p.x) / .9, 0., 1.), gap = open * .52 * pow(1. - x * x, .6), cut = max(p.y - gap, -p.y - gap) + (n.r - .5) * .09, deep = smoothstep(.0, -.4, cut);
        vec3 c = mix(vec3(.2, .017, .012) * (.3 + 1.3 * m.r), vec3(.004, .0008, .0008), deep);
        for (int row = 0; row < 2; row++) for (int s = -1; s < 2; s += 2) {
            float many = row == 0 ? 8.5 : 6., k = p.x * many + float(s) * .25 + float(row) * .5, i = floor(k), f = abs(fract(k) - .5) * 2., v = textureLod(noise, vec2(i * .137 + id, float(s) * .21 + float(row) * .4), 0.).b, from_ = gap * (row == 0 ? 1. : .72) - (row == 0 ? -.03 : .02), long_ = (.13 + .2 * v) * smoothstep(1., .5, x) * (.35 + .65 * open) * (row == 0 ? 1. : .8), d = float(s) * p.y - from_ + long_ * (1. - pow(f, 1.4));
            if (d > 0. && float(s) * p.y < from_ + .05) c = vec3(.5, .4, .24) * (row == 0 ? 1. : .4) * (1. - .75 * f * f) * mix(.35, 1., smoothstep(.0, .06, d)) * mix(vec3(1), vec3(.45, .06, .04), smoothstep(.6, 1.05, (float(s) * p.y) / max(from_, .01) + (m.g - .5) * .7)); }
        vec3 skin = mix(vec3(.055, .034, .03) * (.4 + 1.2 * m.g), vec3(.2, .015, .01) * (.4 + 1.2 * m.r), smoothstep(.16, .0, cut)); skin += .1 * smoothstep(.03, .01, abs(cut - .03)) * vec3(.7, .25, .2);
        return vec4(mix(c, skin, smoothstep(-.015, .015, cut)), smoothstep(1., .6, length(p * vec2(.92, 1.25)) + (m.r - .5) * .35)); }
    /* The lamp before the school, a little light from behind you, and the red out of the dark */
    vec3 shine(vec3 P, vec3 n, vec3 see, vec3 paint, float rough, float wet, float dim, vec3 thin) {
        vec3 d = vec3(5.5, -156.4, 4.2) - P, to = normalize(d), half_ = normalize(to + see), back = normalize(eye + vec3(.6, 1.2, 1.3) - P); float close_ = 1. / (1. + dot(d, d) * .07), power = mix(8., 260., (1. - rough) * (1. - rough));
        vec3 wrap = max((vec3(dot(n, to)) + vec3(.4, .16, .1)) / vec3(1.4, 1.16, 1.1), 0.), light = lamp * close_ * wrap * 3.2 + vec3(.34, .42, .56) * .5 * max(dot(n, back) * .75 + .25, 0.) + vec3(.03, .034, .045);
        float rim = pow(1. - max(dot(n, see), 0.), 3.); vec3 red = vec3(.6, .035, .02) * (.15 + .85 * max(-n.y * .6 - n.z * .5, 0.)) * .55;
        vec3 seen = paint * (light + red) + thin * rim * .5 + (lamp * close_ * 2.6 * pow(max(dot(n, half_), 0.), power) * (power + 8.) * .02 + vec3(.5, .6, .75) * pow(max(dot(n, normalize(back + see)), 0.), power) * (power + 8.) * .006) * mix(.03, .32, wet);
        return seen * dim * (P.y < WALL ? exp((P.y - WALL) * .95) : 1.); }`;

const ATTRIBUTES = 'layout(location = 0) in vec3 point; layout(location = 1) in uvec2 what; layout(location = 2) in vec4 way; layout(location = 3) in vec2 uv_; layout(location = 4) in vec2 more; uniform vec3 low, size;';
const ARM = (list) => [`#version 300 es
    precision highp float; precision highp int; ${ATTRIBUTES} ${PLACE}
    uniform vec3 A, B, C, D, across, kink; uniform vec4 cut; uniform float far, curl, big, side, seed, time, twitch, joints;
    out vec3 P, N, Q; out vec2 uv; out float shade; flat out int kind;
    vec3 line(float t) { float u = 1. - t; return u * u * u * A + 3. * u * u * t * B + 3. * u * t * t * C + t * t * t * D + kink * (abs(fract(t * joints + seed) - .5) * 4. - 1.) * smoothstep(.0, .2, t) * smoothstep(1., .82, t); }
    void main() {
        vec3 p = low + size * point, n = way.xyz; kind = int(what.x); float t = 1.; Q = p; uv = uv_ * 4.; shade = way.w;
        const float knuckle = .082, fingers = ${(list.long - 0.082).toFixed(3)};
        if (kind == 8) { t = p.z * (1. + ${list.from.toFixed(3)} * big / far); float k = abs(fract(t * joints * 2. + seed * 2. + .5) - .5) * 2., knob = exp(-pow((1. - k) * far / joints * 2.2, 2.)), thick = mix(.72 + .5 * knob + .1 * sin(t * far * 9. + p.x), 1., smoothstep(.955, 1., p.z)); Q = vec3(p.xy * cut.zw * thick + cut.xy, (t - 1.) * far / big); p = Q; }
        else if (p.z < 0.) t = 1. + p.z * big / far;
        else { float bend = curl + twitch * sin(p.x * 46. + time * 13. + seed * 9.), a = bend * max(p.z - knuckle, 0.) / fingers, r = fingers / (abs(bend) < .02 ? .02 : bend); // the fingers bend to the palm
            if (p.z > knuckle) { a = (p.z - knuckle) / r; p = vec3(p.x, r - (r - p.y) * cos(a), knuckle + (r - p.y) * sin(a)); n = vec3(n.x, n.z * sin(a) + n.y * cos(a), n.z * cos(a) - n.y * sin(a)); } }
        vec3 z = normalize(t > .995 ? D - C : line(min(t + .012, 1.)) - line(max(t - .012, 0.))), x = normalize(across - z * dot(across, z)), y = cross(z, x), at = t >= 1. ? D + z * p.z * big : line(t);
        p.x *= side; n.x *= side; P = at + (x * p.x + y * p.y) * big; N = x * n.x + y * n.y + z * n.z; gl_Position = place(P); }`, `${HEAD}
    in vec3 P, N, Q; in vec2 uv; in float shade; flat in int kind; uniform sampler2D colours, depths; uniform float seed, gift, open_; uniform vec2 gaze;
    void main() {
        inDoor(P); vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N); if (dot(n, see) < 0.) n = -n; vec3 px = dFdx(P), py = dFdy(P), flat_ = n; float blur = max(length(dFdx(Q)), length(dFdy(Q)));
        vec4 c = cloud(Q.xz + Q.y * .7 + seed, 2.3, blur), d = cloud(Q.xz * vec2(1, .8) - Q.y * .8 + seed, 9., blur), e = cloud(Q.yz + Q.x + seed, 31., blur);
        float real = smoothstep(${(list.from + 0.015).toFixed(3)}, ${(list.from + 0.1).toFixed(3)}, Q.z), h = 0., deep = 0.; vec3 paint = vec3(.4, .29, .235) * (.75 + .5 * d.r);
        if (kind == 0) { vec3 a = texture(colours, uv).rgb; deep = texture(depths, uv).r; paint = mix(paint, a * a, real); h -= deep * .0011 * real; }
        float grey = dot(paint, vec3(.3, .5, .2)); paint = mix(paint, grey * vec3(1., 1.02, .93), .74) * .8;
        paint *= mix(vec3(1), vec3(.86, .6, .56), smoothstep(.42, .7, d.r * .6 + c.g * .4) * .6) * mix(vec3(1), vec3(.55, .6, .52), smoothstep(.45, .7, c.r) * .75); // grey, blotched, and green where the blood no longer runs
        float vein = smoothstep(.026, .0, abs(c.g * .55 + d.g * .45 - .5)) * smoothstep(.35, .55, c.a); paint *= mix(vec3(1), vec3(.5, .5, .72), vein * .7); h += vein * .0008;
        float hand = smoothstep(-.3, .1, Q.z), tips = smoothstep(.13, .2, Q.z), dirt = smoothstep(.35, .7, d.r * .5 + c.g * .3 + .32 * hand), blood = smoothstep(.55, .63, d.g * .45 + c.r * .33 + .16 * hand + .2 * tips), rough = .52;
        paint = mix(paint, vec3(.03, .022, .015), dirt * .75 * max(hand, .4)); rough = mix(rough, .8, dirt); paint = mix(paint, vec3(.085, .006, .004) * (.5 + .9 * e.r), blood * .92); rough = mix(rough, .24, blood); h += blood * d.b * .0002;
        float scar = smoothstep(.735, .75, cloud(vec2(Q.x + Q.y, Q.z * .25) + seed, 7., blur).r * .6 + d.a * .4); paint = mix(paint, vec3(.12, .006, .004), scar); h -= scar * .0016; h += e.r * .0004; paint *= 1. - .6 * deep * real; float wet = max(blood, .25); vec3 glow = vec3(0);
        if (gift > 0. && Q.y > -.004 && Q.z > .0 && Q.z < .1) { vec2 p = vec2(Q.x, Q.z - .047) / (gift < 1.5 ? .034 : .04); if (gift < 1.5) p = p.yx * vec2(1, -1); // in the middle of her palm
            vec4 one = gift < 1.5 ? eyeball(p, open_, gaze, seed) : mouth(p, open_, seed); float in_ = smoothstep(.25, .75, one.a); paint = mix(paint, one.rgb * .8, in_); glow = one.rgb * in_ * .55; rough = mix(rough, .12, in_); wet = max(wet, in_); h *= 1. - in_; }
        if (away < 5.) { vec3 r = cross(py, flat_), q = cross(flat_, px); float k = dot(px, r); n = normalize(abs(k) * n - sign(k) * (dFdx(h) * r + dFdy(h) * q)); }
        colour = vec4(film(shine(P, n, see, paint, rough, wet, mix(1., smoothstep(.1, .9, shade), .7), vec3(.1, .02, .015)) + glow), 1); }`];

const number = (v) => (Number.isInteger(v) ? `${v}.` : String(v));
const FLESH = ({ jaw, held, eye }) => [`#version 300 es
    precision highp float; precision highp int; ${ATTRIBUTES} ${PLACE}
    uniform mat3 turned; uniform vec3 at; uniform float big, jaw, split, time;
    out vec3 P, N, Q; out vec2 uv; out float shade, half_; flat out int kind;
    const float HINGE = .066, WIDE = .44;
    void swing(inout vec3 p, inout vec3 n, float s, float share) { float a = s * split * WIDE, c = cos(a), w = sin(a); vec3 o = vec3(s * HINGE, 0, 0), d = p - o; p = mix(p, o + vec3(d.x * c + d.z * w, d.y, d.z * c - d.x * w), share); n = mix(n, vec3(n.x * c + n.z * w, n.y, n.z * c - n.x * w), share); }
    void main() {
        vec3 p = low + size * point, n = way.xyz; Q = p; uv = uv_ * 4.; shade = way.w; kind = int(what.x); half_ = p.x < -1e-5 ? -1. : 1.; uint part = what.y;
        if (part >= 16u) { uint first = part & 3u; float share = more.y; // the long mouth behind her face, as in maw.js of the game
            if (first == 3u) { const vec3 root = vec3(0, 1.575, -.005); vec3 d = (p - root) * max(smoothstep(.45, 1., split), .001); float a = .28 * sin(time * 6.1), b = .12 * sin(time * 9.), c = cos(a), s = sin(a); p = root + vec3(d.x * c + d.z * s, d.y + d.z * b, d.z * c - d.x * s); }
            else { uint other = (part >> 2) & 3u; vec3 q = p, m = n; if (first > 0u) swing(p, n, first == 1u ? 1. : -1., 1.); if (other > 0u) swing(q, m, other == 1u ? 1. : -1., 1.); p = mix(q, p, share); n = mix(m, n, share); } }
        else {
            const vec3 hinge = vec3(${jaw.map(number)}); float turn = min(jaw * .4, .6) * more.x; vec3 q = p - hinge; p = hinge + vec3(q.x, q.y * cos(turn) - q.z * sin(turn), q.y * sin(turn) + q.z * cos(turn));
            if (split > 0. && p.y > ${held[0]} && kind < 3) swing(p, n, half_, smoothstep(${held[0]}, ${held[1]}, Q.y) * smoothstep(${held[3]}, ${held[2]}, Q.y) * smoothstep(-.015, .03, Q.z));
            if (kind == 3) { float free = shade * shade; p += vec3(sin(time * 3. + uv.x * 40.), 0, cos(time * 2.3 + uv.x * 31.)) * .014 * free; if (split > 0.) p.x += sign(p.x) * .05 * split * smoothstep(-.02, .06, p.z); } }
        P = at + turned * ((p - vec3(0, 1.5, 0)) * big); N = turned * n; gl_Position = place(P); }`, `${HEAD}
    in vec3 P, N, Q; in vec2 uv; in float shade, half_; flat in int kind; uniform sampler2D colours, depths, parts; uniform float jaw, split, seed;
    void main() {
        inDoor(P); vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N); bool back = dot(n, see) < 0.; if (back) n = -n; vec3 px = dFdx(P), py = dFdy(P), flat_ = n, paint = vec3(0), glow = vec3(0), thin = vec3(.1, .02, .015); float blur = max(length(dFdx(Q)), length(dFdy(Q))), rough = .5, wet = .2, dim = 1., h = 0.;
        vec4 c = cloud(Q.xy + Q.z * .7, 2.3, blur), d = cloud(Q.xy - Q.z * .8, 9., blur), e = cloud(Q.yz + Q.x, 31., blur); float cut = 1.;
        if (split > 0. && kind < 3 && Q.y > ${held[0]} && Q.z > 0.) { float down = mix(1.75, ${held[0]}, min(split * 8., 1.)), torn = (textureLod(noise, vec2(Q.y * 5., .3), 0.).r - .5) * .012; if (Q.y > down) { cut = abs(Q.x - torn * min(split * 3., 1.)); if (abs(half_) < .99 || cut < .0009) discard; } }
        if (kind == 0) {
            vec3 a = texture(colours, uv).rgb; float deep = texture(depths, uv).r, ax = abs(Q.x), front = smoothstep(.02, .06, Q.z), ragged = d.r * .6 + c.g * .4 - .5; vec2 m = vec2(Q.x, Q.y - 1.566); vec4 f = cloud(Q.xy * vec2(1., .8) + Q.z * .5, 5.3, blur); h -= deep * .0011;
            paint = vec3(dot(a * a, vec3(.3, .5, .2))) * vec3(1.03, 1., .95) * .95; paint *= mix(1., .32, smoothstep(.46, .7, f.r * .55 + d.g * .3 + e.r * .15)) * mix(1., .55, smoothstep(.5, .66, e.r * .6 + d.b * .4));
            float go = clamp((ax - .017) / .05, 0., 1.), crooked = (f.g - .5) * .022 * go + (d.r - .5) * .01 * go, gap = (.0036 + .0075 * go) * (1. - go * go * go * go) * (1. + .45 * min(jaw, 2.)), edge = abs(m.y - .013 * go * go - crooked) - gap + ((e.r - .5) * .7 + (d.g - .5) * 1.4) * .009 * smoothstep(.0, .3, go) + max(ax - .066, 0.);
            if (go > 0. && edge < 0. && Q.z > .0 && !back) discard; // her mouth is torn open up to her cheekbones
            float near_ = exp(-max(edge, 0.) / .013), rot = smoothstep(.47, .6, f.b * .22 + d.g * .28 + e.r * .2 + .46 * near_) * front, raw = smoothstep(.44, .56, e.g * .5 + d.b * .3 + .32 * exp(-max(edge, 0.) / .006)) * rot * smoothstep(.02, .004, edge), lips = smoothstep(.013, .004, abs(m.y)) * smoothstep(.036, .02, ax) * front;
            paint = mix(paint * mix(1., .5, near_ * front), vec3(.012, .007, .006) * (.4 + 1.3 * e.r), max(rot * .95, lips * .94)); paint = mix(paint, vec3(.16, .014, .01) * (.2 + 1.3 * e.b), raw * .9); rough = mix(rough, .3, max(raw, lips * .5)); h += rot * (.0004 + .0012 * e.r) - raw * .0012;
            vec2 from = vec2(ax - ${eye[0]}, Q.y - ${eye[1]}), o = from * vec2(.8, from.y > 0. ? .84 : 1.02); float hole = smoothstep(1.05, .22, length(o) / .031 + ragged * 1.1) * front, tear = smoothstep(.47, .57, cloud(vec2(Q.x * 1.3 + .37, Q.y * .05), 17., blur).r * .8 + e.b * .2) * smoothstep(.024, .012, abs(from.x)) * smoothstep(-.004, -.014, from.y) * smoothstep(-.1, -.03, from.y - ragged * .06) * front;
            paint = mix(paint, vec3(.006, .004, .004), hole * .97); paint = mix(paint, vec3(.02, .005, .004), tear * .88); rough = mix(rough, .25, tear); // where her eyes were it runs down
            float run = smoothstep(.41, .51, cloud(vec2(Q.x + .13, Q.y * .11), 14., blur).r * .7 + d.r * .3 + m.y * .9) * smoothstep(.042, .024, ax) * smoothstep(.006, -.006, m.y) * front, dots = smoothstep(.62, .68, cloud(Q.xy + Q.z * .6, 37., blur).r * .8 + .2 * c.a + .06 * near_) * front, blood = max(run, dots * .85); paint = mix(paint, vec3(.085, .006, .004) * (.35 + 1.1 * e.r), blood * .9); rough = mix(rough, .26, blood); wet = max(blood, raw) * .8 + .2;
            float top = Q.y - mix(1.565, 1.708, smoothstep(-.02, .075, Q.z)) + (d.r - .5) * .016, scalp = smoothstep(-.004, .012, top) * smoothstep(.0835, .078, ax); paint = mix(paint, vec3(.014, .012, .011), scalp * .93);
            if (split > 0. && Q.y > 1.47) { vec3 in_ = (Q - vec3(0, 1.585, .0)) / vec3(.062, .125, .07); float open = back ? 1. : max(smoothstep(.014, .002, cut + (d.r * .6 + c.g * .4 - .5) * .022), smoothstep(1.05, .95, length(in_))), cord = smoothstep(.3, .7, cloud(Q.xy * vec2(1., .15), 34., blur).r); open *= min(split * 9., 1.); paint = mix(paint, mix(vec3(.05, .003, .003), vec3(.33, .026, .018), cord) * (.35 + e.r), open); rough = mix(rough, .2, open); wet = max(wet, open); h += open * cord * .0007; } // raw along the cut
            paint *= 1. - .55 * deep; dim = mix(1., smoothstep(.2, .9, shade), .8);
        } else if (kind == 1) { float r = length(uv - vec2(.05, .06)); paint = vec3(.02, .004, .003); glow = vec3(1.5, .2, .06) * smoothstep(.3, .06, r) + vec3(.35, .02, .01) * smoothstep(.8, .2, r); rough = .06; wet = 1.;
        } else if (kind == 2) { vec3 a = texture(parts, uv).rgb; bool tongue = uv.x > .5; paint = a * a; float gum = smoothstep(.02, .12, paint.r - paint.g); paint *= tongue ? vec3(.42, .2, .2) : mix(vec3(.36, .27, .17), vec3(.2, .04, .035), gum); paint = mix(paint, vec3(.06, .005, .004), smoothstep(.4, .58, c.r * .7 + d.g * .3) * .8); rough = .2; wet = .8; dim = shade * mix(.45, 1., smoothstep(.05, .9, jaw + .3));
        } else if (kind == 3) { float across = uv.y, lock_ = uv.x * 97.; vec4 one = textureLod(noise, vec2(across * .12 + lock_ * .173, shade * .009 + lock_ * .31), 0.); if (one.b < .2 + .75 * shade * shade * shade + .55 * pow(abs(across * 2. - 1.), 2.)) discard; paint = vec3(.012, .01, .009) * (.5 + 1.4 * one.g); rough = .42; wet = .5; thin = vec3(.02); dim = .4 + .6 * shade;
        } else if (kind == 4) { float cord = smoothstep(.3, .7, cloud(Q.xy * vec2(1., .2), 26., blur).r), hole = smoothstep(.055, -.03, Q.z); paint = mix(vec3(.1, .006, .005), vec3(.42, .035, .024), cord) * (.4 + .9 * d.r) * mix(1., .12, hole); rough = .16; wet = 1.; h += cord * .0009; dim = shade; glow = vec3(.05, .002, .001) * (1. - hole);
        } else if (kind == 5) { float line_ = smoothstep(.003, .001, abs(abs(uv.y - .03) - .008)), old = smoothstep(.4, .65, c.g * .6 + d.r * .4), blood = smoothstep(.56, .62, c.r * .5 + d.a * .35 + e.r * .15), red = step(max(min(abs(Q.x - .02), abs(Q.y - 1.757)) * 3., max(abs(Q.x - .02), abs(Q.y - 1.757))), .0125) * step(.02, Q.z); paint = vec3(.52, .5, .43) * mix(vec3(1), vec3(.6, .45, .26), old * .8) * (1. - .7 * line_); paint = mix(paint, vec3(.42, .02, .015), red); paint = mix(paint, vec3(.1, .007, .005) * (.5 + e.r), blood * .95); rough = .85; dim = back ? .4 : 1.;
        } else if (kind == 6) { paint = vec3(.5, .4, .23) * (.55 + .7 * d.r); paint = mix(paint, vec3(.16, .012, .008), smoothstep(.45, .65, c.r * .4 + e.r * .6)); rough = .16; wet = .9; dim = mix(.35, 1., smoothstep(-.02, .06, Q.z));
        } else { paint = vec3(.2, .02, .016) * (.5 + .9 * d.r); rough = .12; wet = 1.; h += e.r * .0004; }
        if (away < 5.) { vec3 r = cross(py, flat_), q = cross(flat_, px); float k = dot(px, r); n = normalize(abs(k) * n - sign(k) * (dFdx(h) * r + dFdy(h) * q)); }
        colour = vec4(film(shine(P, n, see, paint, rough, wet, dim, thin) + glow), 1); }`];

const EYES = [`#version 300 es
    precision highp float; ${PLACE} layout(location = 0) in vec4 where; layout(location = 1) in vec3 how; uniform vec3 right, up; out vec2 p; out vec3 P; flat out vec3 one;
    void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float c = cos(how.z), s = sin(how.z); vec2 q = mat2(c, s, -s, c) * p * where.w; P = vec3(where.x, WALL - where.z, where.y) + right * q.x + up * q.y; one = vec3(how.xy, where.x * 7.31 + where.y); gl_Position = place(P); }`, `${HEAD}
    in vec2 p; in vec3 P; flat in vec3 one; uniform float s_;
    void main() {
        inDoor(P); float id = fract(one.z), t = s_ - one.y, open = smoothstep(.0, .16, t), wait = 1.1 + id * 1.7, blink = fract((time + id * 3.) / wait) * wait; if (t <= 0.) discard;
        open *= 1. - smoothstep(.1, .0, abs(blink - .1)) * step(.4, t); vec2 gaze = vec2(sin(floor(time * 5. + id * 9.) * 3.1 + id), cos(floor(time * 4. + id * 5.) * 2.3)) * .22;
        vec4 c = one.x < .5 ? eyeball(p, open, gaze, id) : mouth(p, open * (.62 + .38 * sin(time * (7. + id * 6.) + id * 20.)), id);
        colour = vec4(film(c.rgb * (one.x < .5 ? 1.15 : .8) * exp((P.y - WALL) * .55)), c.a * smoothstep(.0, .12, t)); }`];

const DARK = [`#version 300 es
    precision highp float; ${PLACE} out vec2 q; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); q = mix(vec2(${(DOOR.x - 3.4).toFixed(2)}, ${DOOR.low.toFixed(2)}), vec2(${(DOOR.x + 3.4).toFixed(2)}, 4.6), p); gl_Position = clip * vec4(q.x, WALL + .01, q.y, 1); }`, `${HEAD}
    in vec2 q; uniform float grows;
    void main() { vec2 d = abs(q - vec2(${DOOR.x.toFixed(2)}, ${((DOOR.high + DOOR.low) / 2).toFixed(3)})) - vec2(${DOOR.half.toFixed(2)}, ${((DOOR.high - DOOR.low) / 2).toFixed(3)}); float away = length(max(d, 0.)) + min(max(d.x, d.y), 0.); vec4 n = textureLod(noise, q * .21, 0.), m = textureLod(noise, q * .77 + time * .013, 0.);
        float creep = grows * 1.5 * (n.r * .55 + m.r * .45 - .22) - away; colour = vec4(0, 0, 0, max(away < 0. ? smoothstep(.0, .35, grows - m.r * .2) : 0., smoothstep(.0, .13, creep) * .93)); }`];

/* Over all of it. First the world gets dark (dims), and at the end you do not see anything any more (gone). */
const VEIL = ['#version 300 es\nout vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0, 1); }', `#version 300 es
    precision highp float; in vec2 p; out vec4 colour; uniform float dims, gone, hurt; uniform bool first;
    void main() { float r = dot(p, p); if (first) { colour = vec4(vec3(dims) * mix(vec3(1), vec3(1., .86, .8), 1. - dims) * mix(1., smoothstep(2.4, .1, r), .75 * (1. - dims)), 1); return; }
        float edge = smoothstep(.55, 2.1, r) * hurt; colour = vec4(vec3(.11, .002, .001) * edge * (1. - gone), max(edge * .8, gone)); }`];


/* ---------------------------------------------------------------------------------------------------------- */

/* The same noise as in the game (engine.js): soft, soft, sharp, and one for cracks and veins */
function makeNoise() {
    const n = 256;
    let seed = 2024;
    const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const layer = (cells) => { const list = Float32Array.from({ length: cells * cells }, dice); return (x, y) => {
        const [u, v] = [(x / n) * cells, (y / n) * cells];
        const [i, j] = [floor(u), floor(v)];
        const [s, t] = [u - i, v - j].map((k) => k * k * (3 - 2 * k));
        const value = (a, b) => list[((j + b) % cells) * cells + ((i + a) % cells)];
        return (value(0, 0) * (1 - s) + value(1, 0) * s) * (1 - t) + (value(0, 1) * (1 - s) + value(1, 1) * s) * t;
    }; };
    const cloud = () => { const all = [4, 8, 16, 32, 64].map(layer); return (x, y) => all.reduce((sum, one, k) => sum + one(x, y) * [0.42, 0.26, 0.16, 0.1, 0.06][k], 0); };
    const [a, b, c] = [cloud(), cloud(), cloud()];
    const out = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out.set([a(x, y) * 255, b(x, y) * 255, dice() * 255, c(x, y) * 255], (y * n + x) * 4);
    return out;
}

/* Gets everything ready. file: grab.bin */
export async function load(gl, blob) {
    const bytes = await blob.arrayBuffer();
    const long = new DataView(bytes).getUint32(0, true);
    const list = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long)));
    const file = (name) => new Uint8Array(bytes, 4 + long + list.files[name][0], list.files[name][1]);
    const [all, ...pictures] = await Promise.all([
        new Response(new Blob([file('shapes')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
        ...['colour', 'deep', 'parts'].map((name) => createImageBitmap(new Blob([file(name)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
    ]);

    // The programs. First start all of them and ask later, so that you can walk on while the graphics chip works.
    const programs = Object.entries({ arm: ARM(list), flesh: FLESH(list), eyes: EYES, dark: DARK, veil: VEIL }).map(([name, codes]) => {
        const program = gl.createProgram();
        const shaders = codes.map((code, i) => { const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader); return shader; });
        gl.linkProgram(program);
        return { name, program, shaders, at: new Proxy({}, { get: (known, key) => (known[key] ??= gl.getUniformLocation(program, key)) }) };
    });
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    if (parallel) while (!gl.isContextLost() && programs.some(({ program }) => !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) await new Promise((go) => { setTimeout(go, 60); });
    for (const { name, program, shaders } of programs) if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(program)} ${shaders.map((shader) => gl.getShaderInfoLog(shader)).join(' ')}`);
    const known = Object.fromEntries(programs.map((one) => [one.name, one]));

    const before = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE14);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const texture = (fill, wrap) => {
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, made);
        for (const [key, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', wrap], ['WRAP_T', wrap]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], value);
        if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        fill();
        gl.generateMipmap(gl.TEXTURE_2D);
        return made;
    };
    const [colours, depths, parts] = pictures.map((picture) => texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture), gl.CLAMP_TO_EDGE));
    const noise = texture(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, makeNoise()), gl.REPEAT);
    gl.activeTexture(before);
    pictures.forEach((picture) => picture.close());

    const shapes = Object.fromEntries(Object.entries(list.shapes).map(([name, { from, points, faces, lo, hi }]) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(all, from, points * 20), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(all, from + points * 20, faces * 2), gl.STATIC_DRAW);
        for (const [spot, wide, kind, at] of [[0, 3, gl.UNSIGNED_SHORT, 0], [2, 4, gl.BYTE, 8], [3, 2, gl.SHORT, 12], [4, 2, gl.UNSIGNED_BYTE, 16]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribPointer(spot, wide, kind, true, 20, at); }
        gl.enableVertexAttribArray(1);
        gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 20, 6);
        return [name, { vao, faces, low: lo, size: hi.map((v, i) => v - lo[i]) }];
    }));
    const eyes = gl.createVertexArray();
    gl.bindVertexArray(eyes);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(OPEN.slice().sort((a, b) => b[2] - a[2]).flat()), gl.STATIC_DRAW); // the deepest first
    for (const [spot, wide, at] of [[0, 4, 0], [1, 3, 16]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribPointer(spot, wide, gl.FLOAT, false, 28, at); gl.vertexAttribDivisor(spot, 1); }
    const empty = gl.createVertexArray();
    gl.bindVertexArray(null);

    const LAMPS = { day: [1.25, 1.1, 0.9], dusk: [1.05, 0.8, 0.6], night: [1, 0.76, 0.5] };

    /* clip and view: what you see, from camera() and pov.js. sky: day, dusk or night. When she throws you out, s goes back, and then beat are the real seconds,
       gone says how black it is, and chase where the last hand is. */
    function draw(s, { clip, view, sky, beat = s, gone = step(3.38, 3.56, s), chase }) {
        const { eye, ahead, right, up, wide, high } = view;
        const use = (name) => {
            const { program, at } = known[name];
            gl.useProgram(program);
            [noise, colours, depths, parts].forEach((one, i) => { gl.activeTexture(gl.TEXTURE0 + 27 + i); gl.bindTexture(gl.TEXTURE_2D, one); });
            ['noise', 'colours', 'depths', 'parts'].forEach((one, i) => { if (at[one]) gl.uniform1i(at[one], 27 + i); });
            gl.uniformMatrix4fv(at.clip, false, clip);
            gl.uniform3fv(at.eye, eye);
            gl.uniform3fv(at.lamp, LAMPS[sky].map((v) => v * flicker));
            gl.uniform1f(at.time, beat);
            return at;
        };
        const flash = s < 0.7 ? [0.08, 0.13, 0.3, 0.34, 0.52].filter((t) => s > t).length % 2 : 0; // the lamp goes on and off before it stays low
        const flicker = (flash ? 0.25 : 1) * (0.86 + 0.14 * sin(beat * 31) * sin(beat * 13));
        const seen = (x, y, deep) => add(eye, by(right, x * wide * deep), by(up, y * high * deep), by(ahead, deep)); // a spot on your screen
        const turned = ([x, y, z]) => add(by(right, x), by(up, y), by(ahead, z));

        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.bindVertexArray(empty);
        let at = use('veil');
        gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
        gl.uniform1i(at.first, 1);
        gl.uniform1f(at.dims, (1 - (sky === 'day' ? 0.8 : sky === 'dusk' ? 0.68 : 0.5) * step(0, 0.75, s)) * (flash ? 0.45 : 1));
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.enable(gl.DEPTH_TEST);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        at = use('dark');
        gl.uniform1f(at.grows, step(0.05, 0.9, s) + 0.5 * step(1, 3, s));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        at = use('eyes');
        gl.uniform1f(at.s_, s);
        gl.uniform3fv(at.right, right);
        gl.uniform3fv(at.up, up);
        gl.bindVertexArray(eyes);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, OPEN.length);

        gl.disable(gl.BLEND);
        gl.depthMask(true);
        const arm = use('arm');
        gl.bindVertexArray(shapes.arm.vao);
        gl.uniform3fv(arm.low, shapes.arm.low);
        gl.uniform3fv(arm.size, shapes.arm.size);
        gl.uniform4fv(arm.cut, list.cut);
        /* from: in the dark. at: the wrist. to: where the fingers point. palm: where the palm looks. bow: how far the arm goes up on its way. */
        const reach = ({ from, at: wrist, to, palm, curl, big = 1.15, side = 1, gift = 0, seed, bow = 0.2, near = 0.3, kink = 0.1, twitch = 0.12, open = 1, neck = false, joints }) => {
            const far = hypot(...add(wrist, by(from, -1)));
            const C = add(wrist, by(to, -min(near, far * 0.4)));
            const B = add(from, [(wrist[0] - from[0]) * 0.15, far * 0.35, bow * min(far * 0.4, 1)]);
            for (const [name, value] of Object.entries({ A: from, B, C, D: wrist, across: cross(palm, to), kink: by([cos(seed * 5) * 0.7, 0, 0.8], kink * min(1, far * 0.3)) })) gl.uniform3fv(arm[name], value);
            for (const [name, value] of Object.entries({ far: max(far * 1.06, 0.4), curl, big, side, seed, gift, twitch, joints: joints ?? max(1, floor(far / 1.7)), open_: open })) gl.uniform1f(arm[name], value);
            gl.uniform2f(arm.gaze, 0.3 * sin(floor(beat * 6 + seed) * 2.7), 0.3 * cos(floor(beat * 5 + seed) * 1.9));
            const from_ = neck ? shapes.arm.faces - TUBE : 0; // a neck has no hand
            gl.drawElements(gl.TRIANGLES, shapes.arm.faces - from_, gl.UNSIGNED_SHORT, from_ * 2);
        };

        // Fingers come around the frame of the door, one hand after the other
        EDGES.forEach(({ at: [x, z], to: [a, b], start, side }, i) => {
            const k = step(start, start + 0.22, s);
            if (!k) return;
            const to = unit([a, 0.25 * (1 - k), b]);
            reach({ from: [DOOR.x + x * 0.35, DOOR.y - 1.5, z * 0.8], at: [DOOR.x + x - a * (0.1 + 0.3 * (1 - k)), DOOR.y + 0.07, z - b * (0.12 + 0.3 * (1 - k))], to, palm: [0, -1, 0], curl: -0.25 + 1.0 * step(start + 0.12, start + 0.4, s), big: 1.55, side, seed: i * 1.7 + 0.3, near: 0.25, kink: 0.03, twitch: 0.16, bow: 0 });
        });
        // Hands crawl over the ground to you. When you are pulled, they let you pass.
        CRAWLS.forEach(({ at: [x, y], from: [a, b], start, side }, i) => {
            const t = s - start;
            if (t < 0) return;
            const hops = min(4, t / 0.17); // it comes in jerks
            const far = y * (floor(hops) + step(0, 0.6, hops % 1)) / 4;
            const lift = hops < 4 ? sin(min(1, (hops % 1) / 0.6) * PI) * 0.12 : 0;
            reach({ from: [DOOR.x + a, DOOR.y - 1.2, b], at: [DOOR.x + a + (x - a) * far / y, DOOR.y + far - 0.1, DOOR.low + 0.075 + lift], to: unit([0.15 * side, 1, -0.12 + lift]), palm: [0, 0, -1], curl: lift ? 0.15 : 0.75, big: 1.25, side, seed: i * 2.3 + 1.1, bow: 0.12, kink: 0.12 });
        });
        if (chase) reach({ from: [DOOR.x + 0.1, DOOR.y - 1.2, 0.15], at: [DOOR.x + 0.05 * chase.far, DOOR.y + chase.far - 0.1, DOOR.low + 0.075 + chase.lift], to: unit([-0.06, 1, -0.12 + chase.lift]), palm: [0, 0, -1], curl: chase.curl, big: 1.35, side: 1, seed: 9.1, bow: 0.12, kink: 0.14, twitch: 0.3, joints: 5 });
        // And these take you
        HOLDS.forEach(({ at: [x, y, deep], to, from: [a, b], start, big, side, gift }, i) => {
            const t = (s - BURST - start) / 0.34;
            if (t < 0) return;
            const k = 1 - (1 - min(t, 1)) ** 2.4;
            const grip = step(0.86, 1.25, t);
            const from = [DOOR.x + a, DOOR.y - 1.6, b];
            const shaky = 0.012 * (1 - 0.6 * grip);
            const goal = seen(x + shaky * sin(beat * 27 + i * 2), y + shaky * sin(beat * 31 + i * 5), deep * (1 - 0.1 * step(HELD, 2.4, s)));
            const bow = by(add(by(right, x > 0 ? 0.5 : -0.5), [0, 0, 0.35 * (y + 0.4)]), sin(k * PI) * 0.8);
            const wrist = add(mix(from, goal, k), bow);
            const flies = unit(add(goal, by(from, -1)));
            const turn = step(0.62, 1, k);
            const last = unit(turned(to));
            const way = unit(mix(flies, last, turn));
            // The palm looks down on its way, and at you when it is there
            const palm = unit(mix([0, 0.25, -1], by(ahead, -1), turn));
            reach({ from, at: wrist, to: way, palm, curl: -0.35 + (0.95 + 0.25 * sin(i * 3)) * grip + 0.12 * grip * sin(beat * 9 + i), big, side, gift, seed: i * 1.31 + 0.7, near: 0.12 + 0.28 * turn, bow: 0.5 * roll(i) - 0.1, kink: 0.13 * (1 - 0.4 * grip), twitch: 0.1 + 0.14 * grip, open: step(1.0, 1.35, t) * (gift === 2 ? 0.7 + 0.3 * sin(beat * 11 + i) : (beat * 1.3 + i * 0.37) % 1 > 0.07 ? 1 : 0.1) });
        });

        // Her necks, and then her faces
        const faces = FACES.map(({ at: [x, z, deep], big, lean, start }, i) => {
            const k = step(start, start + 0.5, s);
            if (!k) return null;
            const comes = i ? 0 : step(FACE - 0.1, 3.42, s);
            const rest = [DOOR.x + x + 0.03 * sin(beat * 2.1 + i), DOOR.y - deep - 0.9 * (1 - k) + (i ? 0.35 : 0.2) * step(HELD, 2.4, s), z + 0.03 * sin(beat * 2.7 + i * 2)];
            const spot = mix(rest, add(eye, by(ahead, 0.36), by(up, -0.08)), comes ** 1.6);
            const split = i ? 0 : s < FACE ? 0 : s < FACE + 0.24 ? 0.11 * Math.ceil((s - FACE) / 0.08) / 3 : 0.11 + 0.89 * (1 + 2.7 * (min((s - FACE - 0.24) / 0.2, 1) - 1) ** 3 + 1.7 * (min((s - FACE - 0.24) / 0.2, 1) - 1) ** 2) + 0.05 * sin(s * 23);
            // She looks at you. In her own shape x is to her left, y goes up and z comes out of her face.
            const out = unit(add(eye, by(spot, -1)));
            const twist = (lean + (i ? 0.12 * sin(beat * 13 + i) * (roll(floor(beat * 7) + i) > 0.6) : 0)) * (1 - comes);
            const left = unit(cross([0, 0, 1], out));
            const top = cross(out, left);
            const [X, Y] = [add(by(left, cos(twist)), by(top, sin(twist))), add(by(top, cos(twist)), by(left, -sin(twist)))];
            return { i, spot, big: big * (1 + 0.35 * comes), split, turned: [...X, ...Y, ...out], top: Y, out, jaw: i ? 0.5 + 1.3 * step(HELD - 0.3, HELD, s) + 0.3 * sin(beat * 17 + i * 3) : (0.35 + 1.6 * step(BURST - 0.05, BURST + 0.12, s)) * (1 - 0.9 * min(split * 1.4, 1)) };
        }).filter(Boolean);
        for (const { i, spot, big, top, out } of faces) {
            const to = unit(add(by(top, 0.8), by(out, 0.35)));
            reach({ from: [DOOR.x + FACES[i].at[0] * 0.5, DOOR.y - 2.6, 0.5], at: add(spot, by(to, 0.3 * big), by(out, -0.02 * big)), to, palm: out, curl: 0, big: big * 1.75, seed: i + 4.2, near: 0.6, kink: 0.06, bow: 0.3, neck: true });
        }
        at = use('flesh');
        gl.bindVertexArray(shapes.head.vao);
        gl.uniform3fv(at.low, shapes.head.low);
        gl.uniform3fv(at.size, shapes.head.size);
        for (const one of faces) {
            gl.uniformMatrix3fv(at.turned, false, one.turned);
            gl.uniform3fv(at.at, one.spot);
            for (const name of ['big', 'jaw', 'split']) gl.uniform1f(at[name], one[name]);
            gl.uniform1f(at.seed, one.i);
            gl.drawElements(gl.TRIANGLES, shapes.head.faces, gl.UNSIGNED_SHORT, 0);
        }

        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(empty);
        at = use('veil');
        gl.uniform1i(at.first, 0);
        gl.uniform1f(at.hurt, step(BURST, HELD, s) * (0.75 + 0.25 * sin(beat * 12)));
        gl.uniform1f(at.gone, gone);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.activeTexture(gl.TEXTURE0);
    }
    return { draw };
}
