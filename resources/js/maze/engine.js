/* Draws the maze with WebGL, without a library. First the shadows that your flashlight throws, then everything in the maze, and last the
   picture that your eyes make of it: light in the dust, grain, and what fear does to you. */

import { STRIDE, M } from './models.js';

const GRAPHICS = {
    low: { scale: 0.62, shadow: 512, steps: 4, smooth: 0 },
    medium: { scale: 0.85, shadow: 1024, steps: 6, smooth: 0 },
    high: { scale: 1, shadow: 2048, steps: 14, smooth: 4 },
};
const [NEAR, FAR] = [0.05, 60];
const SEEN = 30; // metres until it is too dark to see anything
export const HEAD = [0, 1.625, 0.015]; // the middle of the head of the nurse, before she moves (nurse.js)

const VERTEX = `#version 300 es
    precision highp float; precision highp int;
    layout(location = 0) in vec3 at; layout(location = 1) in vec4 way; layout(location = 2) in vec2 uv_; layout(location = 3) in vec4 tint_; layout(location = 4) in uvec4 extra;
    uniform mat4 clip, home; uniform vec4 lamps[63]; uniform vec4 own;
    out vec3 P, N; out vec2 uv; out vec3 tint; flat out int made; out float shade, lamp;
    #ifdef SKIN
    uniform mat4 bones[17]; uniform float jaw;
    #endif
    float power(uint k) { return lamps[k / 4u][k % 4u]; }
    void main() {
        vec3 p = at;
        #ifdef SKIN
        if (extra.x == 4u) { // her jaw. Her lips part along one line, and her cheeks stretch.
            vec3 q = at - vec3(${HEAD}); float cheek = smoothstep(.018, .05, abs(q.x));
            float low = extra.y == 0u ? 1. : extra.y == 1u ? 0. : smoothstep(mix(-.059, -.03, cheek), mix(-.079, -.112, cheek), q.y) * smoothstep(-.02, .035, q.z);
            p += low * jaw * vec3(.008, -.045, -.004); }
        mat4 move = bones[extra.x] * (float(extra.z) / 255.) + bones[extra.y] * (float(extra.w) / 255.);
        lamp = own.x;
        #else
        mat4 move = home;
        lamp = own.y > 0. ? own.x : power(extra.x) * float(extra.z) / 255. + power(extra.y) * float(extra.w) / 255.;
        #endif
        P = (move * vec4(p, 1)).xyz; N = mat3(move) * way.xyz;
        uv = uv_; tint = tint_.rgb * tint_.rgb; made = int(tint_.a * 255. + .5); shade = way.w;
        gl_Position = clip * vec4(P, 1);
    }`;

const TORCH = `
    uniform highp sampler2DShadow shadows; uniform mat4 sun; uniform vec3 torchAt, torchWay; uniform float torch;
    float cone(vec3 p, out vec3 to, out float far) {
        to = torchAt - p; far = length(to); to /= far;
        float c = dot(-to, torchWay);
        return torch * (smoothstep(.815, .95, c) * .55 + smoothstep(.94, .995, c) * .75) / (.5 + far * far * .1);
    }
    float open(vec3 p, float soft) {
        vec4 s = sun * vec4(p, 1); vec3 q = s.xyz / s.w * .5 + .5;
        if (s.w < 0. || any(lessThan(q.xy, vec2(0))) || any(greaterThan(q.xy, vec2(1)))) return 1.;
        q.z -= .00025;
        if (soft == 0.) return textureLod(shadows, q, 0.);
        float sum = 0.;
        for (int i = 0; i < 4; i++) sum += textureLod(shadows, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * soft, q.z), 0.);
        return sum / 4.;
    }`;

const FRAGMENT = `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N; in vec2 uv; in vec3 tint; flat in int made; in float shade, lamp;
    uniform sampler2D noise, marks; uniform vec3 eye, hue; uniform vec4 own; uniform float time, fear, base, texel;
    out vec4 colour;
    ${TORCH}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // How blurred the noise must be here. Said by hand, or every pixel would work out all materials and not only its own.
    float level; vec4 cloud(vec2 at, float size) { return textureLod(noise, at * size, level + log2(size)); }
    vec3 bump(vec3 n, float h) {
        vec3 a = dFdx(P), b = dFdy(P); float x = dFdx(h), y = dFdy(h);
        vec3 r = cross(b, n), s = cross(n, a); float d = dot(a, r);
        return normalize(abs(d) * n - sign(d) * (x * r + y * s));
    }
    void main() {
        vec3 n = normalize(N); vec3 see = eye - P; float away = length(see); see /= away;
        vec2 dx = dFdx(uv) * 256., dy = dFdy(uv) * 256.; level = .25 * (log2(dot(dx, dx) + 1e-6) + log2(dot(dy, dy) + 1e-6)) + .2;
        vec3 paint = tint, shine = vec3(0); float gloss = .06, hard = 24., alpha = 1., h = 0., flesh = 0.;
        vec2 on = uv;
        #ifdef WALLS
        if (made == ${M.wall}) on.x += dot(floor(n + .5), vec3(3.7, 0, 9.13)); // two walls in a corner are not each other's mirror
        #endif
        vec4 big = cloud(on, .11), mid = cloud(on, .7), fine = cloud(on, 4.3);
        #ifndef WALLS
        if (own.w > 0.) { // she comes and goes
            float edge = cloud(P.xy + P.z * .77, 1.3).r * .75 + fine.b * .25 - own.w * 1.15 + .12;
            if (edge < 0.) discard;
            shine += vec3(.5, .02, .01) * smoothstep(.07, 0., edge);
        }
        #endif
        #if defined MARKS
        {
            vec4 seen = texture(marks, uv); alpha = seen.a; if (alpha < .03) discard;
            paint = seen.rgb * seen.rgb / max(alpha * alpha, .01) * alpha; paint *= .6 + .6 * mid.r; gloss = seen.r > seen.g * 3. ? .9 : .1; hard = 90.;
            if (uv.x > .75 && uv.y > .75) shine += paint * lamp * 1.4;
        }
        #elif defined SKIN
        float crease = smoothstep(0., .75, shade);
        if (made == ${M.face}) { // uv: metres from the middle of her head. blue: how far to the front
            vec2 q = uv; float z = sqrt(tint.b) * .24 - .12, ax = abs(q.x), half_ = sign(q.x);
            vec4 a = cloud(q + z * .4, 5.), b = cloud(q, 17.), c = cloud(q + z * .4, 1.9), f = cloud(q, 60.);
            // Her eyes are too wide open. rim, lip and tear: metres to the edge of the opening, above zero inside of it.
            vec2 e = vec2(ax - .0315, q.y - .008); e.y -= e.x * .1; float k = 1. - e.x * e.x / .000225, up = .0088 * k, down = -.0079 * k, rim = min(up - e.y, e.y - down);
            float wide = .0255, dy = abs(q.y + .069), hh = .0085 * pow(max(1. - ax * ax / (wide * wide), 0.), .6), lip = (hh > 0. && dy < hh ? hh - dy : -length(vec2(max(ax - wide, 0.), max(dy - hh, 0.)))) + (b.r - .5) * .0022;
            float past = ax - wide * .78, tear = .0062 * smoothstep(0., .007, past) * smoothstep(half_ > 0. ? .03 : .021, .012, past) * (.35 + 1.3 * b.g) - abs(q.y + .069 - past * .34), string = cloud(vec2(q.x, q.y * .1 + half_ * .3), 22.).r;
            if (z > .02 && (rim > 0. || lip > 0. || (tear > 0. && string < .58))) discard;
            paint = vec3(.215, .186, .152) * (.7 + .6 * a.r) * (.88 + .24 * f.r);
            paint = mix(paint, vec3(.145, .145, .158), smoothstep(.4, .64, c.r) * .75); // cold spots
            float warm = smoothstep(.016, .004, length(q - vec2(0, -.03))) + smoothstep(.55, .7, a.g) * .5; paint = mix(paint, vec3(.19, .085, .075), min(warm, 1.) * .5);
            paint = mix(paint, vec3(.085, .085, .125), smoothstep(.03, 0., abs(a.a - .5)) * .32 + smoothstep(.03, 0., abs(b.a - .5)) * .12);
            float bruise = smoothstep(.042, .012, length((e + vec2(-.002, .003)) * vec2(.85, 1.15)) + (a.r - .5) * .022); paint = mix(paint, vec3(.042, .014, .022), bruise * .93);
            // Folds: over and under her eyes, beside her nose, on her forehead
            float fold = .0011 * smoothstep(.0013, 0., abs(e.y - up - .0036)) * step(0., k + .3) + .0009 * smoothstep(.0012, 0., abs(e.y - down * 1.35 + .003)) * step(-.2, k) + .0007 * smoothstep(.0014, 0., abs(e.y - down * 1.5 + .0085 + a.r * .003)) * step(-.3, k);
            fold += .0013 * smoothstep(.0024, 0., abs(ax - .0125 + (q.y + .034) * .62)) * smoothstep(-.074, -.06, q.y) * smoothstep(-.03, -.036, q.y) + .0006 * smoothstep(.0022, 0., abs(q.x - .0045 * half_ + (a.r - .5) * .008)) * smoothstep(.016, .026, q.y) * smoothstep(.046, .036, q.y);
            fold += .0004 * smoothstep(.3, 1., sin(q.y * 610. + a.r * 16. + b.r * 5. + ax * 40.)) * smoothstep(.3, .6, a.g) * smoothstep(.042, .05, q.y) * smoothstep(.08, .07, q.y);
            paint *= 1. - min(fold * 480., .6); h = -fold + f.r * .00042 + b.r * .0007 + a.r * .0014;
            float brow = smoothstep(.0036, .0008, abs(q.y - .0225 - min(ax - .01, .044 - ax * .72) * .3 + (b.r - .5) * .002)) * smoothstep(.009, .014, ax) * smoothstep(.05, .04, ax) * smoothstep(.44, .56, cloud(vec2(ax + q.y * 1.4, q.y * .2), 34.).b); paint = mix(paint, vec3(.012, .009, .008), brow * .8);
            // Lips: dry, split and nearly black
            float lips = smoothstep(.0088, .0052, -lip), split = cloud(vec2(q.x, q.y * .12), 32.).r; paint = mix(paint, vec3(.095, .034, .036) * (.5 + split), lips * .86); h += lips * (.0011 * smoothstep(.0, .006, -lip) + .0006 * split);
            // Blood: from her eyes, out of her mouth, and where her cheeks tore
            float gore = 0.; for (float s = -1.; s < 2.; s++) { float n_ = cloud(vec2(s * .37 + half_ * .21, q.y), 2.3).r - .5, w = .0007 + .0026 * cloud(vec2(q.y, s * .3 + half_), 7.).g, end = -.115 + .05 * fract(s * .73 + .3 * half_);
                gore = max(gore, smoothstep(w, w * .35, abs(e.x - s * .0072 + .002 - n_ * .03)) * smoothstep(-.004, -.0075, e.y) * smoothstep(end, end + .03, q.y)); }
            float raw = max(smoothstep(-.005, -.0005, tear) * step(0., past), smoothstep(-.0022, 0., rim)); paint = mix(paint, vec3(.12, .012, .01), raw * .9);
            gore = max(gore, smoothstep(.53, .6, cloud(vec2(q.x, q.y * .07), 12.).r + .1 * smoothstep(-.09, -.075, q.y) - ax * 1.6) * smoothstep(-.066, -.074, q.y) * step(0., z)); gore = max(gore, smoothstep(.6, .66, a.r * .35 + b.g * .65 + .06 * smoothstep(-.02, -.08, q.y)) * .9);
            paint = mix(paint, vec3(.062, .0022, .0018), gore * .94); gloss = .1 + .1 * f.r + max(gore, raw) * .75 + lips * .12 + smoothstep(-.003, -.0004, rim) * .8; hard = mix(20., 70., max(gore, raw)); flesh = 1. - gore;
            float grow = cloud(vec2(q.x + z * .6, q.y * .16), 26.).b, scalp = max(smoothstep(-.002, .005, q.y - .087 + ax * ax * 7. + (grow - .5) * .022), smoothstep(.022, .008, z + (grow - .5) * .02) * step(-.075, q.y)); if (scalp > .5) { paint = vec3(.0075, .0066, .0062) * (.4 + 1.2 * grow); gloss = .04; flesh = 0.; }
        } else if (made == ${M.mouth}) { // uv.y: how deep. bright red: her gums and her tongue
            vec4 a = cloud(uv, .9), b = cloud(uv, 13.); bool gum = tint.r > .5; float deep = gum ? 0. : smoothstep(.05, .75, uv.y);
            paint = gum ? mix(vec3(.13, .035, .034), vec3(.05, .006, .006), smoothstep(.42, .6, b.g)) : mix(vec3(.085, .011, .01), vec3(.004, .0005, .0005), deep) * (.5 + a.r);
            h = (gum ? b.r * .0012 : a.r * .012) ; gloss = gum ? .45 : .3 * (1. - deep); hard = 44.; crease = 1. - deep * .7;
        } else if (made == ${M.skin}) {
            vec4 a = cloud(uv, 2.6), b = cloud(uv, 9.), c = cloud(uv, .9), f = cloud(uv, 42.);
            paint = vec3(.215, .186, .152) * (.7 + .56 * a.r) * (.9 + .2 * f.r); paint = mix(paint, vec3(.14, .14, .155), smoothstep(.4, .62, c.r) * .8);
            paint = mix(paint, vec3(.10, .045, .065), smoothstep(.5, .64, a.g) * .7); paint = mix(paint, vec3(.06, .06, .10), smoothstep(.035, 0., abs(a.a - .5)) * .5 + smoothstep(.03, 0., abs(b.a - .5)) * .15);
            float gore = smoothstep(.53, .6, b.r * .45 + c.g * .55); paint = mix(paint, vec3(.062, .0022, .0018), gore * .9) * tint; gloss = .1 + .08 * f.r + gore * .7; hard = mix(20., 60., gore); h = f.r * .0005 + b.r * .0014 + a.r * .002; flesh = 1. - gore;
        } else if (made == ${M.dress}) { // uv: metres as she stands
            vec4 a = cloud(uv, 1.7), b = cloud(uv, 7.), c = cloud(uv, .6); float front = smoothstep(.68, .8, tint.b);
            paint = vec3(.235, .23, .195) * (.5 + .7 * a.r) * (.86 + .28 * cloud(uv, 38.).b);
            paint = mix(paint, vec3(.13, .10, .055), smoothstep(.45, .66, c.g * .6 + b.g * .4) * .85); // old stains
            paint = mix(paint, vec3(.045, .038, .03), smoothstep(1., .56, uv.y + (a.r - .5) * .6) * .92);
            float down = 1.44 - uv.y, blood = 0.;
            if (front > 0.) { // out of her mouth and down over the front
                float drops = cloud(vec2(uv.x, uv.y * .07), 11.).r;
                blood = smoothstep(.02, -.03, abs(uv.x + .01) - .1 + down * .1 + (a.g - .5) * .16) * smoothstep(.5, .1, down);
                blood = max(blood, smoothstep(.52, .6, drops + .2 * smoothstep(.55, .0, down) - abs(uv.x) * .9) * smoothstep(.85, .4, down));
                float seam = abs(uv.x); vec2 button = vec2(uv.x, mod(uv.y, .075) - .037);
                paint *= 1. - .7 * smoothstep(.0035, .001, abs(seam - .012)) * step(.98, uv.y);
                blood *= front;
                if (tint.b > .95 && uv.y > 1. && length(button) < .0065) { paint = vec3(.16, .15, .12); gloss = .5; }
            }
            blood = max(blood, smoothstep(.56, .63, b.r * .4 + c.r * .6) * .9); blood = max(blood, 1. - smoothstep(.2, .7, tint.g));
            paint = mix(paint, mix(vec3(.075, .003, .002), vec3(.04, .008, .005), a.g), min(blood, 1.) * .96);
            h = cloud(uv * vec2(1., .24), 3.4).r * .02 + b.r * .0022; gloss = .02 + min(blood, 1.) * .16; hard = 26.;
        } else if (made == ${M.eye}) { // uv: from the middle of her eye
            vec2 g = uv - (vec2(hash(vec2(floor(time * 2.7), 1.)), hash(vec2(floor(time * 2.7), 2.))) - .5) * .09; float r = length(g), turn = atan(g.y, g.x); vec4 a = cloud(uv, .16), b = cloud(uv, .42);
            float red = smoothstep(.5, 1., r) * .8 + smoothstep(.46, .62, a.g) * .55 + smoothstep(-.25, -.55, uv.y) * .8; paint = mix(vec3(.2, .14, .11), vec3(.085, .004, .003), min(red, 1.));
            paint = mix(paint, vec3(.15, .006, .005), (smoothstep(.07, 0., abs(a.a - .5)) + smoothstep(.055, 0., abs(b.a - .5)) * .8) * smoothstep(.3, .75, r)); // burst veins
            float iris = smoothstep(.47, .43, r), thread = cloud(vec2(turn * .35, r * .12), 1.3).r; paint = mix(paint, mix(vec3(.115, .006, .003), vec3(.17, .025, .008), smoothstep(.3, .14, r)) * (.25 + 1.5 * thread), iris);
            paint *= 1. - .85 * smoothstep(.36, .46, r) * iris - .5 * smoothstep(.56, .46, r) * (1. - iris); paint = mix(paint, vec3(0), smoothstep(.145, .115, r));
            shine += (vec3(.42, .012, .005) * iris * smoothstep(.1, .2, r) + vec3(.03, .0006, .0004)) * mix(.16, 1., smoothstep(.8, 3.5, away)); // from far away they burn
            paint *= smoothstep(.62, .12, uv.y); gloss = 2.6; hard = 300.; crease = 1.;
        } else if (made == ${M.teeth}) { paint = vec3(.27, .225, .15) * tint * (.55 + .7 * cloud(uv, .4).r); paint = mix(paint, vec3(.07, .006, .004), smoothstep(.42, .62, cloud(uv + P.x, .7).g) * .8); gloss = .6; hard = 70.;
        } else if (made == ${M.cap}) { // uv: metres
            vec4 a = cloud(uv, 3.), b = cloud(uv, 12.); vec2 q = abs(uv - vec2(0, .029)); paint = vec3(.31, .295, .24) * (.6 + .6 * a.r);
            if (min(q.x, q.y) < .0046 && max(q.x, q.y) < .0145) paint = vec3(.17, .006, .005);
            paint = mix(paint, vec3(.12, .09, .05), smoothstep(.48, .62, a.g) * .7); float gore = smoothstep(.5, .57, b.r * .3 + a.r * .5 + uv.x * 2. + .06); paint = mix(paint, vec3(.065, .003, .002), gore * .95); gloss = .03 + .5 * gore; h = b.r * .0016;
        } else if (made == ${M.child}) { // pale, cold, with thin veins
            vec4 a = cloud(uv, 3.2), b = cloud(uv, 11.), f = cloud(uv, 46.); paint = tint * (.8 + .34 * a.r) * (.92 + .16 * f.r);
            paint = mix(paint, paint * vec3(.5, .55, .78), smoothstep(.026, 0., abs(a.a - .5)) * .5 + smoothstep(.02, 0., abs(b.a - .5)) * .16); paint = mix(paint, paint * vec3(.52, .46, .52), smoothstep(.5, .68, a.g) * .5);
            h = f.r * .0002 + b.r * .0005; gloss = .11 + .06 * f.r; hard = 22.; flesh = .75;
        } else if (made == ${M.gown} || made == ${M.stripes}) {
            vec4 a = cloud(uv, 1.7), b = cloud(uv, 7.); paint = tint * (.55 + .62 * a.r) * (.84 + .32 * cloud(uv, 40.).b);
            if (made == ${M.stripes}) paint = mix(paint, paint * vec3(.2, .26, .42), smoothstep(.27, .21, abs(fract(uv.x * 26.) - .5)));
            paint = mix(paint, paint * vec3(.5, .39, .27), smoothstep(.44, .66, b.g * .5 + a.g * .5) * .85); h = cloud(uv * vec2(1., .3), 4.).r * .009 + b.r * .001; gloss = .02; hard = 20.;
        } else if (made == ${M.china}) {
            vec4 a = cloud(uv, 2.4), b = cloud(uv, 8.); float crack = smoothstep(.009, .002, abs(a.a - .5)) * smoothstep(.42, .56, a.g) + smoothstep(.012, .003, abs(b.a - .5)) * smoothstep(.54, .66, a.r) * .8;
            paint = tint * (.86 + .2 * a.r); paint = mix(paint, paint * vec3(.62, .52, .4), smoothstep(.5, .7, b.g) * .45); paint *= 1. - .92 * min(crack, 1.); h = -crack * .0008; gloss = .85 * (1. - crack); hard = 90.;
        } else if (made == ${M.rot} || made == ${M.wax}) { // the faces of the children. uv: metres. tint is no colour here: how pale, how sore, and how torn
            float pale = sqrt(tint.r), sore = sqrt(tint.g), rip = sqrt(tint.b); bool wet = made == ${M.rot}; vec3 skin = wet ? vec3(.225, .245, .262) : vec3(.29, .262, .2);
            vec4 a = cloud(uv, 4.4), b = cloud(uv, 13.), c = cloud(uv + .37, 1.9), f = cloud(uv, 52.), w = cloud(uv * vec2(1., .3), 21.);
            float old = smoothstep(.4, .64, c.r); paint = skin * pale * (.5 + .92 * a.r) * (.78 + .44 * f.r);
            paint = mix(paint, skin * pale * vec3(.42, .46, .3), old * .75); paint = mix(paint, vec3(.06, .026, .05), smoothstep(.47, .66, a.g) * .7);
            float vein = smoothstep(.024, .002, abs(a.a - .5)) * .8 + smoothstep(.03, 0., abs(b.a - .5)) * .4 * old; paint = mix(paint, vec3(.03, .016, .042), vein * .85);
            paint *= 1. - .5 * smoothstep(.52, .7, w.g);
            float s = sore + (a.r - .5) * .55 + (b.g - .5) * .3; paint = mix(paint, mix(vec3(.1, .016, .02), vec3(.004, .002, .003), smoothstep(.42, .85, s)), smoothstep(.1, .5, s) * step(.02, sore));
            float t = a.r * .42 + b.r * .42 + f.r * .16 + rip * .32 - .69, raw = smoothstep(0., .018, t), rim = smoothstep(-.045, 0., t) * (1. - raw);
            paint = mix(paint, vec3(.016, .008, .009), rim * .85); paint = mix(paint, mix(vec3(.2, .017, .012), vec3(.03, .003, .004), smoothstep(.36, .62, b.g)) * (.6 + .8 * f.r), raw);
            h = f.r * .0004 + b.r * .001 + w.r * .0013 + rim * .0008 - raw * .0022 - vein * .0003; gloss = (wet ? .24 : .13) + .14 * f.r + raw * .8 + .3 * min(sore, 1.); hard = mix(26., 80., raw); flesh = .5 * (1. - raw);
        } else if (made == ${M.dead}) {
            float r = length(uv), turn = atan(uv.y, uv.x); vec4 a = cloud(uv, .16); paint = mix(vec3(.27, .255, .235), vec3(.16, .05, .045), smoothstep(.45, 1., r) * .8 + smoothstep(.06, 0., abs(a.a - .5)) * smoothstep(.35, .8, r) * .7) * tint;
            float iris = smoothstep(.5, .45, r); paint = mix(paint, mix(vec3(.2, .23, .24), vec3(.1, .12, .13), smoothstep(.2, .45, r)) * (.6 + .8 * cloud(vec2(turn * .35, r * .12), 1.3).r) * tint, iris); paint = mix(paint, vec3(.001), smoothstep(.13, .1, r)); paint *= smoothstep(.62, .1, uv.y); gloss = 2.2; hard = 260.; crease = 1.;
        } else if (made == ${M.human}) { // a real eye in a child. uv: from the middle of the iris. tint: its colour. No two eyes move together.
            float now = floor(time * 1.9 + tint.g * 90.); vec2 g = uv + (vec2(hash(vec2(now, tint.r * 9.)), hash(vec2(now, tint.b * 9. + 3.))) - .5) * .13; float r = length(g), out_ = length(uv); vec4 a = cloud(uv, .16), b = cloud(uv, .42);
            paint = mix(vec3(.31, .285, .235), vec3(.15, .035, .03), smoothstep(.5, 1., out_ + (a.r - .5) * .5) * .85); paint = mix(paint, vec3(.2, .02, .016), (smoothstep(.06, 0., abs(a.a - .5)) * .9 + smoothstep(.045, 0., abs(b.a - .5)) * .5) * smoothstep(.38, .75, r));
            float thread = cloud(g / max(r, .01) * .5 + r * .04, 1.3).r; vec3 ring = tint * (.3 + 1.8 * thread) * mix(1.7, .8, smoothstep(.14, .3, r)) * (1. - .88 * smoothstep(.3, .385, r));
            paint = mix(paint, ring, smoothstep(.405, .38, r)); paint = mix(paint, vec3(.0012), smoothstep(.118, .1, r)); paint *= (.18 + .82 * smoothstep(.6, .1, uv.y)) * shade; gloss = .8; hard = 320.; crease = 1.;
        } else if (made == ${M.enamel}) { // uv.y: from the edge of the tooth to the gum
            paint = mix(vec3(.34, .32, .27), vec3(.19, .15, .1), smoothstep(.3, .9, uv.y)) * tint * (.5 + .85 * cloud(uv, .3).r); vec4 a = cloud(uv * vec2(1., .16), .9);
            paint = mix(paint, vec3(.035, .02, .01), smoothstep(.5, .64, a.g) * .85); paint = mix(paint, vec3(.12, .009, .007), smoothstep(.62, 1.05, uv.y + (a.r - .5) * .9) * .9); gloss = .9; hard = 110.;
        } else if (made == ${M.meat}) { // what is under a face. uv: metres, with the fibres along y. No colour: how much film is on it, how old its blood is, and how much fat a cut shows
            float film = sqrt(tint.r), old = sqrt(tint.g), fat = sqrt(tint.b); vec4 a = cloud(uv, 6.), b = cloud(uv, 19.), t = cloud(uv * vec2(1., .13), 36.), f = cloud(uv, 64.); float cord = smoothstep(.34, .66, t.r);
            paint = mix(vec3(.06, .004, .005), vec3(.3, .03, .022), cord) * (.5 + 1. * a.r); paint = mix(paint, vec3(.29, .15, .12) * (.7 + .6 * f.r), smoothstep(.5, .66, t.g * .55 + b.r * .45 + film * .2 - .12) * (.3 + .55 * film));
            float vein = min(smoothstep(.024, .003, abs(a.a - .5)) + .6 * smoothstep(.03, 0., abs(b.a - .5)), 1.); paint = mix(paint, vec3(.018, .004, .026), vein * .85);
            paint = mix(paint, vec3(.007, .0012, .0018), smoothstep(.5, .64, b.g * .5 + a.g * .5 + old * .16 - .07) * .92); paint = mix(paint, mix(vec3(.36, .27, .12), vec3(.2, .03, .02), smoothstep(.44, .6, b.b)) * (.6 + .7 * f.r), fat * .9);
            h = cord * .0007 + b.r * .0006 + vein * .0005 + fat * f.g * .0004; gloss = .34 + .3 * b.b; hard = 46.; flesh = .55; paint *= shade;
        } else if (made == ${M.steel}) { vec4 a = cloud(uv, 9.), f = cloud(uv, 50.); float rust = smoothstep(.46, .64, a.r * .6 + f.r * .4); paint = mix(tint * (.5 + .3 * f.g), vec3(.085, .03, .012), rust * .9); paint = mix(paint, vec3(.05, .002, .002), smoothstep(.54, .62, a.g) * .9); h = rust * f.r * .0006; gloss = mix(1.1, .1, rust); hard = 60.;
        } else if (made == ${M.black}) { paint = tint; gloss = tint.r < .0009 ? 1.2 : .05; hard = 220.;
        } else if (made == ${M.plush}) { vec4 b = cloud(uv, 16.); paint = tint * (.35 + 1.1 * b.r) * (.7 + .6 * cloud(uv, 3.).r); h = b.r * .004; gloss = .02;
        } else if (made == ${M.spark}) { shine += tint * 1.6;
        } else if (made == ${M.rubber}) { paint = tint * (.7 + .5 * (1. - max(dot(n, see), 0.))); gloss = 1.5; hard = 130.; flesh = .6;
        } else { paint = vec3(.006, .0055, .0055); gloss = .12; } // her scalp
        paint *= mix(.18, 1., crease); gloss *= crease;
        #else
        #ifdef WALLS
        if (made == ${M.wall}) {
            float low = smoothstep(1.262, 1.25, uv.y), line = smoothstep(.034, .028, abs(uv.y - 1.27));
            paint = mix(mix(vec3(.50, .47, .38), tint, .35), tint * vec3(.5, .62, .55), low);
            float peel = smoothstep(.545, .565, big.r * .55 + mid.r * .45 + (fine.r - .5) * .12);
            float crack = smoothstep(.028, .0, abs(mid.a - .5) * (.4 + big.g)) * smoothstep(.45, .6, big.g);
            float wet = cloud(vec2(on.x, uv.y * .04 + .23), 1.3).g;
            paint = mix(paint, vec3(.12, .1, .08), line * .8);
            paint = mix(paint, vec3(.33, .30, .25) * (.7 + .6 * mid.g), peel);
            paint *= mix(1., .45, smoothstep(.5, .7, wet) * smoothstep(.3, 2.6, uv.y));
            paint *= (1. - .75 * crack) * mix(.42 + .5 * mid.r, 1., smoothstep(0., .55, uv.y)) * (.75 + .5 * fine.r);
            h = -peel * .0035 - crack * .003 + mid.r * .004 + fine.r * .0012; gloss = low * (1. - peel) * .28; hard = 30.;
        } else if (made == ${M.floor}) {
            vec2 tile = uv * 2., in_ = abs(fract(tile) - .5), id = floor(tile);
            float gap = smoothstep(.485, .5, max(in_.x, in_.y)), some = hash(id);
            paint = mix(tint * .85, vec3(.14, .17, .15), mod(id.x + id.y, 2.)) * (.65 + .5 * some);
            float gone = step(.93, some), puddle = smoothstep(.52, .6, big.g * .7 + mid.g * .3);
            paint = mix(paint, vec3(.16, .14, .12), gone); paint = mix(paint, vec3(.03), gap * .8);
            paint *= mix(1., .35, smoothstep(.45, .75, mid.r)) * (.7 + .6 * fine.r); paint *= 1. - .55 * puddle;
            h = (-gap * .004 - gone * .006 + fine.r * .0014 + some * .0008) * (1. - puddle); gloss = mix(.2 * (1. - gone), 1.6, puddle); hard = mix(26., 160., puddle);
        } else if (made == ${M.ceiling}) {
            vec2 tile = uv / .6, in_ = abs(fract(tile) - .5); float some = hash(floor(tile) + 7.), gap = smoothstep(.47, .485, max(in_.x, in_.y));
            float stain = smoothstep(.5, .64, big.g * .6 + mid.r * .4);
            paint = mix(tint * .7, vec3(.24, .16, .08), stain * .8) * (.8 + .3 * fine.r);
            paint = mix(paint, vec3(.006), step(.9, some) * (1. - gap)); paint = mix(paint, vec3(.12), gap); h = -gap * .003 + fine.b * .001;
        } else
        #endif
        if (made == ${M.metal}) {
            vec2 q = uv + P.xz * .37 + P.y * .21; float rust = smoothstep(.5, .62, cloud(q, .9).r * .6 + cloud(q, 5.).r * .4);
            paint = mix(tint * .8, vec3(.17, .07, .03), rust * .85); gloss = mix(.75, .05, rust); hard = 60.; h = rust * .0012;
        } else if (made == ${M.cloth} || made == ${M.wood} || made == ${M.book}) {
            vec2 q = uv + P.xz * .31; float s = cloud(q, .8).r;
            paint = tint * (.45 + .8 * cloud(q * vec2(made == ${M.wood} ? .1 : .5, 1.), 6.).r); paint = mix(paint, vec3(.13, .045, .025), smoothstep(.54, .66, s) * .7);
            h = cloud(q, 7.).r * .002; gloss = made == ${M.book} ? .4 : .05;
            if (made == ${M.book}) shine += tint * .1 * (1. + .6 * sin(time * 2.1));
        } else if (made == ${M.lamp}) {
            shine += (hue * lamp * 2.6 + .015) * (.92 + .08 * sin(uv.y * 30.)); paint = vec3(.4);
        } else if (made == ${M.glow}) {
            shine += tint * (.55 + .1 * sin(time * 3.)); gloss = .3;
        } else if (made == ${M.hair}) { // one lock is many hairs with gaps in between
            float lock_ = floor(uv.x * .5), across = uv.x - lock_ * 2., edge = abs(across * 2. - 1.);
            float hairs = textureLod(noise, vec2(across * .052 + lock_ * .173, uv.y * .016 + lock_ * .31), 0.).b;
            if (hairs < (.27 + .3 * uv.y + .36 * edge * edge) * smoothstep(9., 2.5, away)) discard;
            paint = vec3(.0078, .0066, .006) * (.2 + 1.5 * hairs) * (.6 + .8 * hash(vec2(lock_, 3.))); gloss = .01 + .075 * hairs * hairs; hard = 40.;
        } else if (made == ${M.eye}) {
            float r = length(uv); shine += mix(vec3(1.5, .05, .02), vec3(.35, 0, 0), smoothstep(.3, 1., r)) * smoothstep(.26, .34, r); paint = vec3(.02); gloss = 2.; hard = 140.;
        }
        #endif

        if (h != 0. && away < 14.) n = bump(n, h);
        vec3 light = hue * lamp * shade * 1.15 + base * vec3(.75, .9, 1.) * shade + .035 * max(dot(n, see), 0.) / (.6 + away * away);
        vec3 to; float far, beam = cone(P, to, far), spec = 0.;
        if (beam > .002) {
            beam *= open(P + n * (.012 + far * .002), texel * 1.5);
            vec3 half_ = normalize(to + see); spec = beam * pow(max(dot(n, half_), 0.), hard) * gloss;
            #ifdef SKIN
            light += beam * flesh * vec3(.55, .12, .07) * smoothstep(-.4, .2, dot(n, to)) * (1. - max(dot(n, to), 0.)) * shade; // light goes a little into skin
            #endif
            light += beam * (max(dot(n, to), 0.) * 1.9 + .05) * mix(1., shade, .4) * vec3(1., .93, .78);
        }
        vec3 back = reflect(-see, n); spec += lamp * gloss * .5 * pow(max(back.y, 0.), 8.) * shade;
        vec3 seen = paint * light + spec * vec3(1., .95, .85) + shine;
        seen = mix(vec3(.0035, .004, .0042) + hue * .004, seen, exp(-away * (.055 + .03 * fear) * smoothstep(0., 7., away)));
        colour = vec4(seen * alpha, alpha);
    }`;

const DUST = { vertex: `#version 300 es
    precision highp float; layout(location = 0) in vec3 at; uniform mat4 clip; uniform vec3 eye; uniform float time, dots; flat out vec3 spot;
    void main() {
        vec3 p = at * 7. + vec3(sin(time * .21 + at.y * 40.), sin(time * .16 + at.x * 50.) * .6, cos(time * .18 + at.z * 45.)) * .4;
        p = eye + mod(p - eye, 7.) - 3.5; spot = p;
        gl_Position = clip * vec4(p, 1); gl_PointSize = clamp(dots / gl_Position.w, 1., 7.); }`, fragment: `#version 300 es
    precision highp float; flat in vec3 spot; uniform vec3 eye; out vec4 colour; ${TORCH}
    void main() { // the shadow is looked up here and not above: Direct3D cannot do that for points
        vec3 to; float far, near = distance(spot, eye), lit = cone(spot, to, far) * open(spot, 0.) * smoothstep(3.5, 2., near) * smoothstep(.25, .6, near); float r = length(gl_PointCoord - .5); colour = vec4(vec3(1., .9, .75) * lit * .5 * smoothstep(.5, .1, r), 0); }` };

const POST = { vertex: `#version 300 es
    layout(location = 0) in vec2 at; out vec2 here; void main() { here = at; gl_Position = vec4(at, 0, 1); }`, fragment: `#version 300 es
    precision highp float; in vec2 here; out vec4 colour;
    uniform sampler2D scene, deep, noise; uniform vec3 eye, ahead, right, up; uniform float time, fear, hurt, dark, light, calm, beat, tear, gore, tape, snow; uniform int steps; ${TORCH}
    float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float far_(vec2 at) { float z = texture(deep, at).r * 2. - 1.; return 2. * ${NEAR} * ${FAR}. / (${FAR}. + ${NEAR} - z * (${FAR}. - ${NEAR})); }
    vec3 tone(vec3 x) { x *= light; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main() {
        vec2 at = here * .5 + .5, p = here; float r2 = dot(p, p), strong = fear * fear * calm;
        at += strong * .010 * vec2(sin(at.y * 9. + time * 1.7) + sin(at.y * 23. - time * 2.3) * .4, cos(at.x * 8. + time * 1.3));
        at = (at - .5) * (1. - strong * .05 * (1. + .5 * sin(time * .9)) * r2 - .016 * beat * calm) + .5;
        if (tear > 0.) { float row = floor(at.y * 26. + time * 9.); float some = fract(sin(row * 91.7 + floor(time * 17.)) * 4375.5); at.x += (some > 1. - tear * .5 ? some - .6 : 0.) * .16 * tear; }
        // An old video tape. band: where the head loses the track. It wanders up through the picture. foot: the torn lines at the lower edge.
        float row = floor(gl_FragCoord.y / 2.), frame = floor(time * 25.), band = 0., foot = 0.;
        if (tape > 0.) {
            band = smoothstep(.085, 0., abs(fract(here.y * .5 - time * .37) - .5)) + smoothstep(.02, 0., abs(fract(here.y * .5 + time * .83) - .5)) * .7; foot = smoothstep(.06, .015, at.y);
            float jump = step(.93, dice(vec2(frame, 3.))) * tape; at.y = fract(at.y + jump * (dice(vec2(frame, 7.)) - .5) * .12);
            at.x += tape * ((dice(vec2(row, frame)) - .5) * .0034 + sin(at.y * 6. + time * 2.3) * .0018 + band * (dice(vec2(floor(row / 3.), frame)) - .32) * .075 + foot * (.05 + .06 * dice(vec2(row, frame + 9.))));
        }
        float apart = (.0009 + .0065 * strong + .012 * tear + .004 * hurt) * (.3 + r2); vec2 off = p * apart;
        vec3 seen = vec3(texture(scene, at + off).r, texture(scene, at).g, texture(scene, at - off).b);
        vec3 soft = vec3(0); for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; soft += max(texture(scene, at + vec2(cos(a), sin(a) * 1.7) * .012).rgb - .5, 0.); }
        seen += soft * .11;
        vec2 view = at * 2. - 1.; vec3 ray = ahead + right * view.x + up * view.y; float size = length(ray), stop = min(far_(at) * size, 11.); ray /= size;
        float grain = textureLod(noise, gl_FragCoord.xy / 256. + fract(time * vec2(7.13, 3.71)), 0.).b, fog = 0.;
        if (torch > .01 && steps > 0) {
            for (int i = 0; i < steps; i++) { float t = stop * (float(i) + grain) / float(steps); vec3 q = eye + ray * t, to; float far; float c = cone(q, to, far); if (c > .004) fog += c * open(q, 0.) * (.55 + .9 * textureLod(noise, q.xz * .22 + vec2(time * .012, q.y * .3), 0.).r); }
            seen += fog * stop / float(steps) * .009 * vec3(1., .94, .82);
        }
        seen = tone(seen);
        float grey = dot(seen, vec3(.3, .6, .1)); seen = mix(seen, vec3(grey), .12 + .45 * strong); seen = mix(seen, seen * vec3(1.06, 1., .93), .6);
        seen = mix(seen, vec3(grey * 1.25, grey * .12, grey * .1), .55 * hurt);
        seen *= 1. - smoothstep(.35, 2.1 - .75 * strong - .35 * beat * fear, r2) * (.72 + .24 * strong);
        seen += vec3(.32, 0, 0) * hurt * smoothstep(.5, 1.9, r2);
        if (gore > .01) { // your blood on your eyes: more at the edges, and it runs down
            vec2 q = vec2(here.x * 1.6, here.y + (1. - gore) * .22);
            float spots = textureLod(noise, q * .19 + .37, 0.).r * .6 + textureLod(noise, q * .53 + .11, 0.).r * .4;
            float runs = textureLod(noise, vec2(q.x * .42 + .6, q.y * .035), 0.).r;
            float wet = spots * .8 + runs * .5 + r2 * .24 + gore * .42 - 1.36;
            float shine = textureLod(noise, q * .8 + wet * .4, 0.).r;
            seen = mix(seen, vec3(.075, .0015, .0015) * (1.25 - 1.05 * smoothstep(.0, .13, wet) + .8 * smoothstep(.62, .8, shine)), smoothstep(0., .03, wet) * .95);
        }
        if (tape > 0.) { // its colours are blurred and run to the right, and every edge has a ghost
            vec3 run = vec3(0); for (int i = 0; i < 6; i++) run += tone(texture(scene, at - vec2(.0025 + float(i) * .0034, 0)).rgb) / 6.;
            const vec3 grey_ = vec3(.3, .59, .11); float edge = dot(seen - tone(texture(scene, at - vec2(.005, 0)).rgb), grey_);
            seen = mix(seen, max(vec3(dot(seen, grey_)) + (run - dot(run, grey_)) * vec3(1.5, 1.2, 1.35) + edge * .3, 0.), tape);
        }
        seen = pow(max(seen, 0.), vec3(.4545)); seen += (grain - .5) * (.05 + .07 * strong);
        seen *= 1. - dark;
        if (tape + snow > 0.) {
            vec2 dots = vec2(floor(gl_FragCoord.x / 2.), row); float n = dice(dots + frame * 1.7), long_ = dice(vec2(floor(gl_FragCoord.x / 70. + dice(vec2(row, frame)) * 9.), row + frame * 3.));
            seen = mix(seen, seen * .84 + vec3(.05, .055, .066), tape * .8); seen *= 1. - tape * .2 * mod(row, 2.);
            seen += tape * (n - .5) * .1; seen = mix(seen, vec3(.78, .8, .84) * n, min(tape * (band * .55 * step(.38, long_) + foot * .75), 1.));
            seen = mix(seen, vec3(.86), tape * step(.9965 - .012 * band, long_) * (.5 + .5 * n)); // lines where the tape has lost its skin
            seen = mix(seen, vec3(.72, .75, .8) * (n * .75 + .35 * long_) * (.75 + .25 * sin(here.y * 5. - time * 31.)), snow);
        }
        colour = vec4(seen, 1);
    }` };

/* Matrices are lists of 16, column after column */
export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const place = (x, y, z, turn = 0, size = 1) => { const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size]; return new Float32Array([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1]); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function camera(eye, ahead, right, up, wide, high, near, far) {
    const [z, w, m] = [(far + near) / (far - near), (-2 * far * near) / (far - near), new Float32Array(16)];
    for (let i = 0; i < 3; i++) m.set([right[i] / wide, up[i] / high, ahead[i] * z, ahead[i]], i * 4);
    m.set([-dot(eye, right) / wide, -dot(eye, up) / high, -dot(eye, ahead) * z + w, -dot(eye, ahead)], 12);
    return m;
}
/* Something that points somewhere */
export const aimed = (at, to, size = 1) => { const w = to.map((v) => v / Math.hypot(...to)); const [r, u] = aim(w); return new Float32Array([...r.map((v) => -v * size), 0, ...u.map((v) => v * size), 0, ...w.map((v) => v * size), 0, ...at, 1]); };
/* Right and up for a direction */
export function aim(ahead) {
    const long = Math.hypot(ahead[0], ahead[2]) || 1;
    const right = [-ahead[2] / long, 0, ahead[0] / long];
    return [right, [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]]];
}

/* Clouds of noise that fit together at their edges: soft, soft, sharp, and one for cracks and veins */
function makeNoise() {
    const n = 256;
    const out = new Uint8Array(n * n * 4);
    const layer = (cells) => { const list = Float32Array.from({ length: cells * cells }, Math.random); return (x, y) => {
        const [u, v] = [(x / n) * cells, (y / n) * cells];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [s, t] = [u - i, v - j].map((k) => k * k * (3 - 2 * k));
        const value = (a, b) => list[((j + b) % cells) * cells + ((i + a) % cells)];
        return (value(0, 0) * (1 - s) + value(1, 0) * s) * (1 - t) + (value(0, 1) * (1 - s) + value(1, 1) * s) * t;
    }; };
    const cloud = () => { const all = [4, 8, 16, 32, 64].map(layer); return (x, y) => all.reduce((sum, one, k) => sum + one(x, y) * [0.42, 0.26, 0.16, 0.1, 0.06][k], 0); };
    const [a, b, c] = [cloud(), cloud(), cloud()];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out.set([a(x, y) * 255, b(x, y) * 255, Math.random() * 255, c(x, y) * 255], (y * n + x) * 4);
    return out;
}

export function makeEngine(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw Object.assign(new Error('No WebGL 2'), { words: window.WebGL2RenderingContext ? 'Your browser has switched off its 3D graphics. Close all its windows, open it again and come back.' : 'This browser cannot draw the maze. Try a newer Chrome, Edge or Firefox.' });
    const floats = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');

    const waiting = []; // asking how it went makes the browser wait, so first start them all and ask later
    const check = () => { for (const made of waiting.splice(0)) if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(made).map((one) => gl.getShaderInfoLog(one)).join('\n') + gl.getProgramInfoLog(made)); };
    function program(vertex, fragment, define = '') {
        const made = gl.createProgram();
        for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(kind);
            gl.shaderSource(shader, code.replace('#version 300 es', `#version 300 es\n${define}`));
            gl.compileShader(shader);
            gl.attachShader(made, shader);
        }
        gl.linkProgram(made);
        waiting.push(made);
        return { made, at: new Proxy({}, { get: (known, name) => (name in known ? known[name] : (known[name] = gl.getUniformLocation(made, name))) }) };
    }
    const NOTHING = '#version 300 es\nprecision mediump float; void main() {}';
    const programs = {
        maze: program(VERTEX, FRAGMENT, '#define WALLS'), thing: program(VERTEX, FRAGMENT), marks: program(VERTEX, FRAGMENT, '#define MARKS'), nurse: program(VERTEX, FRAGMENT, '#define SKIN'), dust: program(DUST.vertex, DUST.fragment), post: program(POST.vertex, POST.fragment),
        mazeDark: program(VERTEX, NOTHING), thingDark: program(VERTEX, NOTHING), nurseDark: program(VERTEX, NOTHING, '#define SKIN'),
    };

    function texture(kind, filter, wrap) {
        const made = gl.createTexture();
        gl.bindTexture(kind, made);
        for (const [name, value] of [['MIN_FILTER', filter], ['MAG_FILTER', filter === gl.LINEAR_MIPMAP_LINEAR ? gl.LINEAR : filter], ['WRAP_S', wrap], ['WRAP_T', wrap]]) gl.texParameteri(kind, gl[`TEXTURE_${name}`], value);
        return made;
    }
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const noise = texture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, makeNoise());
    gl.generateMipmap(gl.TEXTURE_2D);
    const marks = texture(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);

    /* A shape on the graphics chip */
    function upload({ bytes, faces, count }, use = gl.STATIC_DRAW) {
        const [vao, points, corners] = [gl.createVertexArray(), gl.createBuffer(), gl.createBuffer()];
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, points);
        gl.bufferData(gl.ARRAY_BUFFER, bytes, use);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
        [[3, gl.FLOAT, false, 0], [4, gl.BYTE, true, 12], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_BYTE, true, 24]].forEach(([size, type, normal, from], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, normal, STRIDE, from); });
        gl.enableVertexAttribArray(4);
        gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, STRIDE, 28);
        gl.bindVertexArray(null);
        return { vao, points, corners, count };
    }
    const drop = (one) => { gl.deleteVertexArray(one.vao); gl.deleteBuffer(one.points); gl.deleteBuffer(one.corners); };
    function plain(list, size) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        return vao;
    }
    const screen = plain([-1, -1, 3, -1, -1, 3], 2);
    const dust = plain(Array.from({ length: 1200 }, Math.random), 3);

    let parts = [];
    let how = GRAPHICS.medium;
    let level = 'medium';
    let fine = 1; // goes down on a slow computer until it is smooth
    let target, shadow;

    function shadows() {
        if (shadow) { gl.deleteTexture(shadow.map); gl.deleteFramebuffer(shadow.frame); }
        const map = texture(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, how.shadow, how.shadow);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
        shadow = { map, frame, size: how.shadow };
    }
    function resize(tape) {
        const scale = Math.min(Math.min(devicePixelRatio, 1.5) * how.scale * fine, tape ? 500 / canvas.clientHeight : 9); // a video has few lines. That also leaves the time for a face this close.
        const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((pixels) => Math.max(2, Math.round(pixels * scale)));
        if (target?.w === w && target.h === h && target.level === level && target.tape === tape) return;
        if (target) { [target.colour, target.depth].forEach((one) => gl.deleteTexture(one)); [target.frame, target.many].forEach((one) => one && gl.deleteFramebuffer(one)); target.buffers.forEach((one) => gl.deleteRenderbuffer(one)); }
        [canvas.width, canvas.height] = [w, h];
        const format = floats ? gl.RGBA16F : gl.RGBA8;
        const colour = texture(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
        const depth = texture(gl.TEXTURE_2D, gl.NEAREST, gl.CLAMP_TO_EDGE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        const most = how.smooth && !tape ? Math.min(how.smooth, gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)[0] ?? 0) : 0;
        const buffers = [];
        let many = null;
        if (most > 1) {
            many = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, many);
            for (const [kind, spot] of [[format, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
                const one = gl.createRenderbuffer();
                gl.bindRenderbuffer(gl.RENDERBUFFER, one);
                gl.renderbufferStorageMultisample(gl.RENDERBUFFER, most, kind, w, h);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, one);
                buffers.push(one);
            }
        }
        target = { w, h, level, tape, colour, depth, frame, many, buffers };
    }
    shadows();

    return {
        gl, upload, drop,
        /* A new maze */
        load(made, sheet) {
            for (const { solid, marks: other } of parts) { drop(solid); drop(other); }
            parts = made.map(({ box: [x, z, size], solid, marks: other }) => ({ x: x + size / 2, z: z + size / 2, reach: size * 0.78, solid: upload(solid), marks: upload(other) }));
            gl.bindTexture(gl.TEXTURE_2D, marks);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.generateMipmap(gl.TEXTURE_2D);
        },
        get graphics() { return level; },
        set graphics(next) { if (next === level) return; level = next; how = GRAPHICS[next]; fine = 1; shadows(); },
        slower() { if (fine > 0.5) fine *= 0.85; },
        sharp() { fine = 1; },
        check, // throws when this computer cannot draw it
        lens: () => { const shape = canvas.clientWidth / canvas.clientHeight; const high = shape > 1 ? 0.72 : 0.95; return [high * shape, high]; },

        /* world: eye, ahead, torch { at, way, power }, lamps, hue, things [{ shape, home, light, gone }], nurses [{ shape, bones, jaw, hair, hairHome, light, gone }],
           fear, hurt, dark, light, calm, beat, tear, gore, tape, snow, base, zoom, roll */
        draw(world, time) {
            resize(world.tape > 0 || world.snow > 0);
            const { eye, ahead, torch } = world;
            const lens = this.lens().map((v) => v * (world.zoom ?? 1));
            let [right, up] = aim(ahead);
            if (world.roll) { const [c, s] = [Math.cos(world.roll), Math.sin(world.roll)]; [right, up] = [right.map((v, i) => v * c + up[i] * s), up.map((v, i) => v * c - right[i] * s)]; }
            const clip = camera(eye, ahead, right, up, ...lens, NEAR, FAR);
            const side = aim(torch.way);
            const sun = camera(torch.at, torch.way, ...side, 0.72, 0.72, 0.12, 24);
            const inView = (from, way, [r, u], [w, h], far) => ({ x, z, reach }) => {
                const to = [x - from[0], 1.3 - from[1], z - from[2]];
                const deep = dot(to, way);
                return deep > -reach && deep < far + reach && Math.abs(dot(to, r)) < Math.max(deep, 0) * w + reach * Math.hypot(1, w) && Math.abs(dot(to, u)) < Math.max(deep, 0) * h + reach * Math.hypot(1, h);
            };
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            gl.depthFunc(gl.LEQUAL);
            gl.disable(gl.BLEND);
            gl.enable(gl.CULL_FACE);

            const shapes = (use, seen, from, near = 0) => { // what throws a shadow. The nearest first: what is behind it is then not worked out.
                let { at } = use('maze');
                gl.uniformMatrix4fv(at.home, false, IDENTITY);
                gl.uniform4f(at.own, 0, 0, 0, 0);
                const far = (part) => Math.hypot(part.x - from[0], part.z - from[2]);
                for (const part of parts.filter(seen).sort((a, b) => far(a) - far(b))) { gl.bindVertexArray(part.solid.vao); gl.drawElements(gl.TRIANGLES, part.solid.count, gl.UNSIGNED_INT, 0); }
                ({ at } = use('thing'));
                for (const { shape, home, light, gone = 0 } of world.things) {
                    gl.uniformMatrix4fv(at.home, false, home);
                    gl.uniform4f(at.own, light, 1, 0, gone);
                    gl.bindVertexArray(shape.vao);
                    gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_INT, 0);
                }
                gl.disable(gl.CULL_FACE);
                for (const { hair, hairHome = IDENTITY, light, gone = 0 } of world.nurses) if (hair) {
                    gl.uniformMatrix4fv(at.home, false, hairHome);
                    gl.uniform4f(at.own, light, 1, 0, gone);
                    gl.bindVertexArray(hair.vao);
                    gl.drawElements(gl.TRIANGLES, hair.count, gl.UNSIGNED_INT, 0);
                }
                if (world.nurses.length) ({ at } = use('nurse'));
                for (const { shape, bones, jaw, light, gone = 0 } of world.nurses) {
                    if (!near && gone > 0.5) continue; // too thin for a shadow
                    gl.uniform4f(at.own, light, 1, 0, gone);
                    gl.uniformMatrix4fv(at.bones, false, bones);
                    gl.uniform1f(at.jaw, jaw);
                    const head = [0, 1, 2].map((r) => bones[64 + r] * HEAD[0] + bones[68 + r] * HEAD[1] + bones[72 + r] * HEAD[2] + bones[76 + r] - from[r]);
                    const body = shape.rough && Math.hypot(...head) > Math.min(near, shape.near ?? near) ? shape.rough : shape;
                    gl.bindVertexArray(body.vao);
                    gl.drawElements(gl.TRIANGLES, body.count, gl.UNSIGNED_INT, 0);
                }
                gl.enable(gl.CULL_FACE);
            };

            if (torch.power > 0.01) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.frame);
                gl.viewport(0, 0, shadow.size, shadow.size);
                gl.clear(gl.DEPTH_BUFFER_BIT);
                gl.enable(gl.POLYGON_OFFSET_FILL);
                gl.polygonOffset(1.5, 3);
                shapes((name) => { const one = programs[`${name}Dark`]; gl.useProgram(one.made); gl.uniformMatrix4fv(one.at.clip, false, sun); return one; }, inView(torch.at, torch.way, side, [0.72, 0.72], 13), torch.at);
                gl.disable(gl.POLYGON_OFFSET_FILL);
            }

            const pictures = [[gl.TEXTURE0, noise], [gl.TEXTURE1, marks], [gl.TEXTURE2, shadow.map]];
            for (const [unit, one] of pictures) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, one); }
            gl.activeTexture(gl.TEXTURE0);
            const beam = (at) => {
                gl.uniform1i(at.noise, 0);
                gl.uniform1i(at.shadows, 2);
                gl.uniformMatrix4fv(at.sun, false, sun);
                gl.uniform3fv(at.torchAt, torch.at);
                gl.uniform3fv(at.torchWay, torch.way);
                gl.uniform1f(at.torch, torch.power);
                gl.uniform3fv(at.eye, eye);
                gl.uniform1f(at.time, time);
            };
            const use = (name) => {
                const one = programs[name];
                const { at } = one;
                gl.useProgram(one.made);
                beam(at);
                gl.uniform1i(at.marks, 1);
                gl.uniformMatrix4fv(at.clip, false, clip);
                gl.uniform4fv(at.lamps, world.lamps);
                gl.uniform3fv(at.hue, world.hue);
                gl.uniform1f(at.fear, world.fear);
                gl.uniform1f(at.base, world.base);
                gl.uniform1f(at.texel, 1 / shadow.size);
                return one;
            };
            gl.bindFramebuffer(gl.FRAMEBUFFER, target.many ?? target.frame);
            gl.viewport(0, 0, target.w, target.h);
            gl.clearColor(0.0035, 0.004, 0.0042, 1);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            const seen = inView(eye, ahead, [right, up], lens, SEEN);
            shapes(use, seen, eye, 3.6);

            // Blood and signs lie on the walls, and dust floats in the light
            const { at } = use('marks');
            gl.uniformMatrix4fv(at.home, false, IDENTITY);
            gl.uniform4f(at.own, 0, 0, 0, 0);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(-1, -2);
            for (const part of parts) if (part.marks.count && seen(part)) { gl.bindVertexArray(part.marks.vao); gl.drawElements(gl.TRIANGLES, part.marks.count, gl.UNSIGNED_INT, 0); }
            gl.disable(gl.POLYGON_OFFSET_FILL);
            if (torch.power > 0.01) {
                gl.useProgram(programs.dust.made);
                beam(programs.dust.at);
                gl.uniformMatrix4fv(programs.dust.at.clip, false, clip);
                gl.uniform1f(programs.dust.at.dots, target.h * 0.006);
                gl.bindVertexArray(dust);
                gl.drawArrays(gl.POINTS, 0, 400);
            }
            gl.disable(gl.BLEND);
            gl.disable(gl.DEPTH_TEST);
            gl.disable(gl.CULL_FACE);
            if (target.many) {
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.many);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.frame);
                gl.blitFramebuffer(0, 0, target.w, target.h, 0, 0, target.w, target.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
            }

            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, target.w, target.h);
            const post = programs.post.at;
            gl.useProgram(programs.post.made);
            beam(post);
            [target.colour, target.depth].forEach((one, i) => { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, one); });
            gl.uniform1i(post.scene, 3);
            gl.uniform1i(post.deep, 4);
            gl.uniform1i(post.steps, how.steps);
            gl.uniform3fv(post.ahead, ahead);
            gl.uniform3fv(post.right, right.map((v) => v * lens[0]));
            gl.uniform3fv(post.up, up.map((v) => v * lens[1]));
            for (const name of ['fear', 'hurt', 'dark', 'light', 'calm', 'beat', 'tear', 'gore', 'tape', 'snow']) gl.uniform1f(post[name], world[name] ?? 0);
            gl.bindVertexArray(screen);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            for (const unit of [gl.TEXTURE3, gl.TEXTURE4]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, null); }
            gl.activeTexture(gl.TEXTURE0);
            gl.bindVertexArray(null);
        },
    };
}
