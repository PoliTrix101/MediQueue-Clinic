/* The nurse up close: skin that light goes into, wet eyes, stained teeth, linen, and hair that has not been washed for years. Her shape and her
   pictures come from the pack (resources/maze/README.md), and nurse.js moves her bones. The light is the same as in the house (real.js). */

import { LIGHT } from './real.js';

const SIZE = 44; // bytes for one point of her: where, which way, where in the picture, what it is, four bones and how strongly they pull, and how it moves when she screams

const VERTEX = (jaw) => `#version 300 es
    precision highp float; precision highp int;
    layout(location = 0) in vec3 at; layout(location = 1) in vec4 way; layout(location = 2) in vec2 uv_; layout(location = 3) in uvec4 what; layout(location = 4) in uvec4 bone; layout(location = 5) in vec4 pull; layout(location = 6) in vec3 howl;
    uniform mat4 clip, bones[17]; uniform float jaw;
    out vec3 P, N, Q, R; out vec2 uv; out float shade, low; flat out int kind;
    void main() {
        const vec3 hinge = vec3(${jaw}); low = float(what.y) / 255.; float turn = min(jaw * .4, .6) * low; vec3 p = at + howl * .03 * smoothstep(.25, 1.3, jaw), q = p - hinge;
        p = hinge + vec3(q.x, q.y * cos(turn) - q.z * sin(turn), q.y * sin(turn) + q.z * cos(turn)); p.y -= max(jaw - 1.4, 0.) * .02 * low; // further than a jaw can go
        mat4 move = bones[bone.x] * pull.x + bones[bone.y] * pull.y + bones[bone.z] * pull.z + bones[bone.w] * pull.w;
        P = (move * vec4(p, 1)).xyz; N = mat3(move) * way.xyz; Q = at; R = way.xyz; uv = uv_; shade = way.w; kind = int(what.x); gl_Position = clip * vec4(P, 1); }`;

/* Every spot looks at the three shadow pictures only once. lights() and flesh() take what it saw there. */
const once = (code) => ['torchOpen', 'bulbOpen', 'moonOpen'].reduce((all, name, i) => all.replace(new RegExp(`(= |, |\\* |\\? )${name}\\((?:[^()]|\\([^()]*\\))*\\)`, 'g'), `$1opens.${'xyz'[i]}`), code);
export const ONCE = `vec3 opens; ${once(LIGHT)}`;
export const GLOW = once(`
    /* Light goes into skin and comes out next to where it went in, the red the furthest. So its shadows have soft, red edges. */
    void glow(vec3 n, vec3 flat_, vec3 see, vec3 to, vec3 power, float open_, float rough, float oil, inout vec3 soft, inout vec3 gleam) {
        const vec3 wide = vec3(.36, .13, .07); vec3 round_ = normalize(mix(n, flat_, .65)), no = vec3(0), wet = vec3(0); float a = dot(round_, to), b = dot(n, to); vec3 nl = max((vec3(a, mix(a, b, .6), b) + wide) / (1. + wide), 0.); nl *= mix(vec3(1), nl, wide * 1.4);
        soft += power * nl * mix(vec3(open_), vec3(sqrt(open_)), vec3(.5, .15, .08)); shineOn(n, see, to, power * open_, vec3(.03), rough, no, gleam); shineOn(normalize(mix(n, flat_, .35)), see, to, power * open_, vec3(.03), .2, no, wet); gleam += wet * oil; }
    vec3 flesh(vec3 n, vec3 flat_, vec3 see, float away, vec3 paint, float rough, float oil, float dim) {
        vec3 soft = vec3(0), gleam = vec3(0), air = vec3(0), to; float far, beam = cone(P, to, far);
        beam *= mix(.42, 1., smoothstep(.25, 1.6, far)); // so close, an eye gets used to the light
        if (beam > .002) { glow(n, flat_, see, to, vec3(.93, .97, 1.) * beam * 2.1, torchOpen(P + flat_ * (.005 + far * .0025), texel * 2.2), rough, oil, soft, gleam); soft += beam * .03 * dim; }
        if (bulbHue.r > .001) { vec3 d = bulbAt - P; float r2 = dot(d, d); d *= inversesqrt(r2); if (r2 < 60.) glow(n, flat_, see, d, bulbHue / (.12 + r2), bulbOpen(P, flat_), rough, oil, soft, gleam); air += bulbHue * .0085 * smoothstep(5.5, 2., sqrt(r2)); }
        if (moonHue.b > .001) { float open_ = moonOpen(P, flat_); if (open_ > 0.) glow(n, flat_, see, -moonWay, moonHue, open_, rough, oil, soft, gleam); if (inside(P)) air += moonHue * .0035; }
        if (flash.w > .001) { vec3 d = flash.xyz - P; float r2 = dot(d, d); glow(n, flat_, see, d * inversesqrt(r2), vec3(1., .74, .42) * flash.w / (.8 + r2), 1., rough, oil, soft, gleam); }
        soft += (air + hue * own.x * .55 + base * vec3(.45, .6, .7) + .022 * max(dot(n, see), 0.) / (.6 + away * away)) * dim; return paint * soft + gleam * dim; }`);

/* Q: where a spot is while she stands, so that every stain stays where it is */
const SKIN = (torch, eyes) => `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N, Q, R; in vec2 uv; in float shade, low; flat in int kind; uniform vec4 own; uniform float jaw; out vec4 colour; ${torch} ${ONCE}
    uniform sampler2DArray skinLooks, skinFeels, partLooks, partFeels;
    vec4 cloud(vec2 at, float size) { return textureLod(noise, at * size, max(log2(max(length(dFdx(P)), length(dFdy(P))) * 256. * size), 0.)); }
    ${GLOW}
    void main() {
        vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N), px = dFdx(P), py = dFdy(P); vec2 X = dFdx(uv), Y = dFdy(uv); vec3 qx = dFdx(Q), qy = dFdy(Q); bool back = !gl_FrontFacing; if (back) n = -n; vec3 flat_ = n; vec3 paint = vec3(0), thin = vec3(0); float rough = .5, metal = 0., dim = 1., oil = 0.; bool soft = false;
        if (own.w > 0.) { float edge = textureLod(noise, (P.xy + P.z * .77) * 1.3, 0.).r * .75 + textureLod(noise, P.yz * 9., 0.).b * .25 - own.w * 1.15 + .12; if (edge < 0.) discard; }
        float side = Q.x < 0. ? -1. : 1.; vec3 from = vec3(Q.x - side * ${eyes[0]}, Q.y - ${eyes[1]}, Q.z - ${eyes[2]}); vec2 tilt = vec2(0); float h = 0.;
        if (kind == 0) {
            vec4 a = textureGrad(skinLooks, vec3(uv, 0), X, Y), b = textureGrad(skinFeels, vec3(uv, 0), X, Y); paint = a.rgb * a.rgb; rough = a.a; float pit = b.b; tilt = (b.rg * 2. - 1.) * 1.15;
            vec4 c = cloud(Q.xy + Q.z * .7, 2.3), d = cloud(Q.xy * vec2(1, 1) - Q.z * .8, 9.), e = cloud(Q.yz + Q.x, 31.); float grey = dot(paint, vec3(.3, .5, .2));
            paint = mix(paint, grey * vec3(1., 1.02, .93), .72) * .66; paint *= mix(vec3(1), vec3(.86, .6, .56), smoothstep(.42, .7, d.r * .6 + c.g * .4) * .6); paint *= mix(vec3(1), vec3(.62, .66, .58), smoothstep(.45, .7, c.r) * .7); // grey, blotched, and green where the blood no longer runs
            float vein = smoothstep(.022, .0, abs(c.g * .55 + d.g * .45 - .5)) * smoothstep(.4, .6, c.a); paint *= mix(vec3(1), vec3(.62, .62, .8), vein * .5);
            bool head = Q.y > 1.5 && abs(Q.x) < .1;
            if (head) {
                float hole = exp(-dot(from.xy * vec2(1., 1.25), from.xy * vec2(1., 1.25)) / .00042) * step(0., Q.z), bag = exp(-dot((from.xy + vec2(0, .014)) * vec2(.8, 1.6), (from.xy + vec2(0, .014)) * vec2(.8, 1.6)) / .00022) * step(0., Q.z); paint *= mix(vec3(1), vec3(.4, .22, .24), clamp(hole * .85 + bag * .35, 0., 1.)); // sunken, and red from no sleep
                float lid = exp(-dot(from.xy, from.xy) / .00016) * step(0., Q.z); paint = mix(paint, paint * vec3(1.5, .62, .55), lid * .6);
                vec2 m = vec2(Q.x, Q.y - 1.566); float lips = exp(-(m.x * m.x / .00055 + m.y * m.y / .00007)) * smoothstep(.06, .08, Q.z); paint *= mix(vec3(1), vec3(.62, .4, .42), lips * .7); h += lips * smoothstep(.55, .75, cloud(vec2(Q.x * 5., Q.y * .6), 9.).r) * -.0006;
                float run = smoothstep(.43, .53, cloud(vec2(Q.x * 1.0 + .13, Q.y * .11), 14.).r * .7 + d.r * .3 - m.y * -.9) * smoothstep(.034, .016, abs(m.x)) * smoothstep(.006, -.006, m.y) * smoothstep(.045, .07, Q.z), smear = smoothstep(.6, .66, d.g * .62 + c.r * .3 + exp(-dot(m - vec2(.007, -.013), m - vec2(.007, -.013)) / .0008) * .27 - .16 * smoothstep(-.004, .006, m.y)) * smoothstep(.05, .07, Q.z); float blood = max(run, smear); paint = mix(paint, vec3(.05, .0055, .0035) * (.6 + .8 * e.r), blood * .92); rough = mix(rough, .3, blood);
                float top = Q.y - mix(1.565, 1.708, smoothstep(-.02, .075, Q.z)) + (d.r - .5) * .016, scalp = smoothstep(-.004, .012, top) * smoothstep(.0835, .078, abs(Q.x)); float hairs = cloud(vec2(atan(Q.x, Q.y - 1.6) * 2.2, Q.z * .5), 6.).b; paint = mix(paint, vec3(.014, .012, .011) * (.5 + hairs), scalp * .93); rough = mix(rough, .42, scalp); tilt *= 1. - .6 * scalp;
                float brow = smoothstep(1.655, 1.685, Q.y) * smoothstep(.05, .085, Q.z), nose = smoothstep(.02, .006, abs(Q.x)) * smoothstep(.095, .11, Q.z), under = bag; oil = clamp(brow * .8 + nose + under * .8 + .22, 0., 1.) * (1. - scalp) * (.45 + .9 * smoothstep(.35, .65, c.r * .5 + d.r * .5));
                float drop = smoothstep(.66, .74, cloud(Q.xy + Q.z * .4, 23.).r) * (brow + under) * (1. - scalp); h += drop * .0007; rough = mix(rough, .12, drop); // sweat
                if (shade < .9 && Q.y < 1.61) { float in_ = smoothstep(.9, .45, shade); paint = mix(paint, vec3(.16, .022, .018) * (.35 + .8 * d.r), in_); rough = mix(rough, .22, in_); tilt *= 1. - in_; oil += in_; }
            } else { // arms and legs: bruises, dirt, and what sticks to her hands
                float bruise = smoothstep(.5, .66, c.r * .6 + c.a * .4); paint *= mix(vec3(1), vec3(.5, .4, .52), bruise * .65); float end = max(smoothstep(.84, .72, Q.y) * step(.17, abs(Q.x)), smoothstep(.16, .0, Q.y)), dirt = smoothstep(.35, .7, d.r * .5 + c.g * .3 + end * .42); paint = mix(paint, vec3(.03, .022, .015), dirt * .8 * max(end, .35)); rough = mix(rough, .8, dirt);
                float hand = step(.17, abs(Q.x)), blood = smoothstep(.56, .64, d.g * .45 + c.b * .05 + c.r * .28 + smoothstep(.95, .72, Q.y) * .3) * hand; paint = mix(paint, vec3(.042, .005, .0035) * (.6 + .8 * e.r), blood * .9); rough = mix(rough, .34, blood); oil = .12; }
            paint *= 1. - .55 * pit; dim = 1. - .5 * pit; rough = clamp(rough * 1.02, .2, 1.);
            { vec3 a_ = cross(py, n), b_ = cross(n, px), t = a_ * X.x + b_ * Y.x, q = a_ * X.y + b_ * Y.y; float k = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-14)); n = normalize(t * k * tilt.x - q * k * tilt.y + n * sqrt(max(1. - dot(tilt, tilt) * .8, .1))); }
            if (away < 4.) { vec3 r = cross(py, flat_), q = cross(flat_, px); float d_ = dot(px, r); n = normalize(abs(d_) * n - sign(d_) * (dFdx(h) * r + dFdy(h) * q)); }
            dim *= mix(1., smoothstep(.2, .9, shade), .8); soft = true;
        } else if (kind == 1) { // a ball with an iris behind a clear, wet window. One of the two has gone blind.
            vec2 u = uv; float r = length(u); vec3 tint = vec3(.3, .265, .2); vec4 v = cloud(u * .5 + side * .3, .9), w = cloud(vec2(atan(u.y, u.x) * .8, r * .25), 1.3); bool blind = side < 0.;
            float red = smoothstep(.035, .0, abs(v.r * .6 + cloud(u, 1.7).g * .4 - .5)) * smoothstep(.45, .85, r) + smoothstep(.6, 1., r) * .55; tint = mix(tint, vec3(.36, .055, .04), clamp(red, 0., 1.) * .8); float iris = smoothstep(.5, .465, r), pupil = smoothstep(.245, .215, r);
            vec3 inner = mix(vec3(.11, .135, .13), vec3(.035, .05, .055), w.r) * (.35 + 1.2 * smoothstep(.18, .42, r)) * smoothstep(.52, .42, r); inner = mix(inner, vec3(.13, .09, .04), smoothstep(.27, .15, r) * .6); inner *= 1. - pupil; if (blind) inner = mix(inner, vec3(.17, .185, .175) * (.5 + .6 * v.r), .7); inner *= 1. - .75 * smoothstep(.4, .47, r); tint = mix(tint, inner, iris);
            float lid = smoothstep(.0098, .001, from.y) * smoothstep(-.0125, -.004, from.y); paint = tint * mix(.18, .95, lid); rough = .07; n = normalize(flat_ + .02 * vec3(v.r - .5, v.g - .5, 0)); dim = lid * min(shade * 1.5, 1.);
        } else if (kind == 2) { vec4 a = textureGrad(partLooks, vec3(uv, 0), X, Y); vec4 c = cloud(Q.xy + Q.z, 21.), d = cloud(Q.xy, 60.); bool tongue = uv.x > .5; paint = a.rgb * a.rgb; float lit = shade * smoothstep(.05, .9, jaw + .3);
            if (tongue) paint = paint * vec3(.42, .24, .24) * (.5 + .7 * c.r); else { float gum = smoothstep(.02, .12, paint.r - paint.g); paint *= mix(vec3(.62, .47, .24), vec3(.4, .16, .15), gum); paint *= mix(vec3(1), vec3(.2, .11, .05), smoothstep(.42, .66, c.r * .7 + d.g * .3) * .85); }
            rough = tongue ? .26 : .2 + .3 * c.r; paint *= mix(.45, 1., lit); dim = lit; thin = vec3(.12);
        } else if (kind == 3) { vec4 a = textureGrad(partFeels, vec3(uv, 0), X, Y); if (a.b < mix(.36, .16 + .4 * speck(), smoothstep(.4, 1.6, away))) discard; paint = vec3(.018, .015, .013); dim = .8;
        } else { // linen that was white once
            vec3 r = abs(R); bool flat1 = r.z + (speck() - .5) * .25 > r.x; vec2 u = (kind == 5 ? uv : flat1 ? Q.xy : Q.zy) * vec2(1, -1), ux = (kind == 5 ? X : flat1 ? qx.xy : qx.zy) * vec2(1, -1), uy = (kind == 5 ? Y : flat1 ? qy.xy : qy.zy) * vec2(1, -1); const float fine = 4.2;
            vec4 a = textureGrad(looks, vec3(u * fine, 6), ux * fine, uy * fine), b = textureGrad(feels, vec3(u * fine, 6), ux * fine, uy * fine), c = cloud(Q.xy + Q.z * .9, 1.3), d = cloud(Q.xy - Q.z * .8, 4.1), e = cloud(Q.yx + Q.z, 17.); tilt = (b.rg * 2. - 1.) * 1.3; bool belt = kind == 6 && Q.y < 1.08, button = kind == 6 && !belt;
            if (kind == 4) { float edge = Q.y - (.452 + .05 * d.r + .025 * e.r) , arm_ = 1.; if (edge < 0. && Q.y < .6) { float thread = cloud(vec2(atan(Q.x, Q.z) * 1.1, .3), 19.).b; if (thread < .55 - edge * -9. * .5 + .3 || edge < -.045) discard; } float rip = c.a * .5 + d.g * .35 + e.g * .15; if (Q.y < .78 && rip > .655 - .05 * smoothstep(.78, .5, Q.y)) discard; } // torn, and threads hang out of it
            float weave = dot(a.rgb * a.rgb, vec3(.33)) * 2.4, front_ = smoothstep(-.01, .02, Q.z), wide = Q.y > 1.05 ? .07 + .03 * smoothstep(1.3, 1.05, Q.y) : .1 + .16 * (1.05 - Q.y), bib = Q.y > 1.05 ? min(wide - abs(Q.x), 1.315 - Q.y) : min(wide - abs(Q.x), Q.y - .53), strap = min(.014 - abs(abs(Q.x) - .062), Q.y - 1.3), collar = min(.078 + .012 * smoothstep(.0, .07, Q.z) - length(vec2(Q.x * .92, Q.z + .008)), Q.y - 1.35);
            float apron = kind == 4 ? max(max(bib, strap) * front_ - (1. - front_), collar) : kind == 5 ? 1. : -1., white = smoothstep(-.0008, .0008, apron), seam = smoothstep(.0011, .0003, abs(apron - .006)) * step(0., apron); paint = mix(vec3(.05, .066, .074), vec3(.165, .168, .15), white) * weave * (.6 + .55 * c.r); rough = .95; paint *= 1. - .6 * smoothstep(.006, .0, -apron) * step(apron, 0.) * float(kind == 4); paint *= 1. - .45 * seam; h += white * .0012; if (belt) paint = vec3(.018, .014, .011) * (.6 + e.r);
            if (kind == 4 && white < .5 && abs(Q.x) < .02 && Q.z > 0. && Q.y > 1.05) paint *= 1. - .5 * smoothstep(.0016, .0004, abs(abs(Q.x) - .013)); if (kind == 5) paint *= 1.5 * mix(vec3(1), vec3(.16, .1, .1), smoothstep(.003, .001, abs(abs(uv.y - .03) - .008)) * step(uv.y, .09));
            float old = smoothstep(.42, .64, c.g * .6 + d.r * .4), ring = smoothstep(.03, .0, abs(c.g * .6 + d.r * .4 - .46)), arm = smoothstep(.09, .03, length(vec2(abs(Q.x) - .15, Q.y - 1.3))); paint *= mix(vec3(1), vec3(.55, .4, .2), clamp(old * .8 + ring * .35 + arm * .6, 0., 1.)); paint *= mix(1., .32, smoothstep(.5, .72, d.g * .6 + e.r * .25 + smoothstep(.9, .45, Q.y) * .28));
            float front = smoothstep(-.02, .05, Q.z), pour = exp(-pow((Q.x + .02) / .06, 2.)) * smoothstep(1.02, 1.38, Q.y) * .34 + exp(-dot(vec2(Q.x - .03, (Q.y - .88) * .7), vec2(Q.x - .03, (Q.y - .88) * .7)) / .012) * .36, blood = smoothstep(.6, .66, (c.r * .38 + d.a * .26 + e.r * .1) + pour * front + (kind == 5 ? .0 : .02)); paint = mix(paint, vec3(.034, .0045, .003) * (.55 + .9 * e.r) * (.6 + a.g), blood * .94); rough = mix(rough, .55, blood * smoothstep(.45, .6, d.r));
            if (kind == 4 && !back) { float cut = smoothstep(.735, .75, cloud(vec2(Q.x, Q.y * .22) + Q.z, 8.).r * .6 + d.a * .4); paint *= 1. - .85 * cut; h -= cut * .002; } if (button) { paint = vec3(.2, .185, .15) * (.5 + .7 * e.r); rough = .3; tilt = vec2(0); }
            if (back) paint *= .35; h += e.r * .0008; dim = shade * (back ? .4 : 1.); { vec3 a_ = cross(py, n), b_ = cross(n, px), t = a_ * ux.x + b_ * uy.x, q = a_ * ux.y + b_ * uy.y; float k = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-14)); n = normalize(t * k * tilt.x - q * k * tilt.y * -1. + n * sqrt(max(1. - dot(tilt, tilt) * .7, .15))); }
            if (away < 6.) { vec3 r_ = cross(py, flat_), q = cross(flat_, px); float d_ = dot(px, r_); n = normalize(abs(d_) * n - sign(d_) * (dFdx(h) * r_ + dFdy(h) * q)); }
            thin = vec3(.05); }
        vec3 to_; float far_; opens = vec3(0); if (cone(P, to_, far_) > .002) opens.x = torchOpen(P + flat_ * (.005 + far_ * .0025), texel * 2.); if (bulbHue.r > .001 && dot(flat_, normalize(bulbAt - P)) > -.36) opens.y = bulbOpen(P, flat_); if (moonHue.b > .001 && dot(flat_, moonWay) < .36) opens.z = moonOpen(P, flat_);
        vec3 seen = soft ? flesh(n, flat_, see, away, paint, rough, oil, dim) : lights(P, n, flat_, see, away, Look(paint, rough, metal, vec2(0)), dim, own.x, thin);
        colour = vec4(mist(seen, away), 1); }`;

/* Hair is thin, so its shadows need fewer looks at the shadow pictures */
const QUICK = LIGHT.replace('i < 6; i++) sum += textureLod(shadows, vec3(q.xy + swirl(i, 6, turn)', 'i < 2; i++) sum += textureLod(shadows, vec3(q.xy + swirl(i, 2, turn)').replace('return sum / 6.;', 'return sum / 2.;')
    .replaceAll('i < 4; i++) sum', 'i < 2; i++) sum').replaceAll('swirl(i, 4, turn)', 'swirl(i, 2, turn)').replaceAll('sum / 4.', 'sum / 2.');

/* A lock is many hairs next to each other. They shine across their length and not in one spot. */
const HAIR = (torch) => `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N; in vec2 uv; in vec3 tint; flat in int made; in float shade; uniform vec4 own; uniform float who; out vec4 colour; ${torch} ${QUICK}
    float band(vec3 t, vec3 to, vec3 see, float hard) { float d = dot(t, normalize(to + see)); return pow(max(1. - d * d, 0.), hard) * smoothstep(-1., 0., d); }
    void main() {
        vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N); if (dot(n, see) < 0.) n = -n; float lock_ = floor(uv.x * .5), across = uv.x - lock_ * 2., edge = abs(across * 2. - 1.), lod = max(log2(length(vec2(dFdx(uv.x), dFdy(uv.x))) * 31.), 0.);
        if (own.w > 0. && textureLod(noise, (P.xy + P.z * .77) * 1.3, 0.).r - own.w * 1.1 + .05 < 0.) discard;
        vec4 one = textureLod(noise, vec2(across * .12 + lock_ * .173, uv.y * .009 + lock_ * .31), lod), big = textureLod(noise, vec2(across * .02 + lock_ * .37, uv.y * .06), 0.); float hairs = mix(one.b, .5, min(lod * .3, .8)); hairs = mix(hairs, textureLod(noise, vec2(across * .41 + lock_ * .29, uv.y * .013), 0.).b, .45 * smoothstep(1., 0., lod));
        if (hairs < (.24 + .72 * uv.y * uv.y * uv.y + .62 * edge * edge) * smoothstep(9., 2.5, away) + (big.r - .5) * .6 * smoothstep(.05, .4, uv.y)) discard;
        vec3 px = dFdx(P), py = dFdy(P); float a = dFdx(uv.y), b = dFdy(uv.y); vec3 t = normalize(px * a + py * b + vec3(0, -1e-7, 0)); { vec3 r = cross(py, n), q = cross(n, px); t = normalize(r * a + q * b + vec3(0, 1e-9, 0)) * sign(dot(px, r) + 1e-12); } float odd = fract(lock_ * .618), rare = fract(lock_ * .377); t = normalize(t + n * ((hairs - .5) * .35 + (odd - .5) * .42)); /* no two locks lie the same way */
        float grey = smoothstep(.72, .8, fract(lock_ * .618 + floor(across * 7.) * .37)); vec3 paint = (who < -.5 ? mix(vec3(.011, .0085, .007), vec3(.075, .07, .06), grey * .5) : who < .5 ? vec3(.0085, .0085, .0095) : who < 1.5 ? vec3(.034, .021, .012) * (.7 + .6 * big.g) : vec3(.05, .021, .009) * (.6 + .8 * big.g)) * (.4 + 1.2 * hairs), seen, soft = vec3(0), gleam = vec3(0), to, air = vec3(0); float far, beam = cone(P, to, far), dim = mix(.4, 1., smoothstep(.0, .25, uv.y)) * (.55 + .45 * (1. - edge));
        beam *= mix(.42, 1., smoothstep(.25, 1.6, far));
        if (beam > .002) { vec3 power = vec3(.93, .97, 1.) * beam * 2.1 * mix(.35, 1., torchOpen(P + n * (.012 + far * .0025), texel * 2.)); soft += power * sqrt(max(1. - pow(dot(t, to), 2.), 0.)) * (.4 + .6 * max(dot(n, to), 0.)); gleam += power * (band(t, to, see, 90.) * .055 + band(normalize(t + n * .12), to, see, 18.) * .02) * hairs; }
        if (bulbHue.r > .001) { vec3 d = bulbAt - P; float r2 = dot(d, d); d *= inversesqrt(r2); vec3 power = bulbHue / (.12 + r2) * mix(.2, 1., bulbOpen(P, n)); soft += power * (.35 + .65 * max(dot(n, d), 0.)); gleam += power * band(t, d, see, 60.) * .05 * hairs; air += bulbHue * .0085 * smoothstep(5.5, 2., sqrt(r2)); }
        if (moonHue.b > .001) { float open_ = moonOpen(P, n); soft += moonHue * open_; gleam += moonHue * open_ * band(t, -moonWay, see, 60.) * .05 * hairs; if (inside(P)) air += moonHue * .0035; }
        if (flash.w > .001) { vec3 d = flash.xyz - P; float r2 = dot(d, d); d *= inversesqrt(r2); vec3 power = vec3(1., .74, .42) * flash.w / (.8 + r2); soft += power * (.35 + .65 * max(dot(n, d), 0.)); gleam += power * band(t, d, see, 60.) * .05 * hairs; }
        soft += air + hue * own.x * .55 + base * vec3(.45, .6, .7) + .02 / (.6 + away * away); seen = (paint * (.6 + .8 * rare) * soft + gleam * (.15 + 1.3 * rare * rare)) * dim; colour = vec4(mist(seen, away), 1); }`;

/* Her shape on the graphics chip: one for close by, and a rough one for far away and for shadows */
export async function makeFlesh(engine, pack, { program, torch, small, stack, hair }) {
    const { gl } = engine;
    const { jaw, eyes: [eye], lods, roots } = pack.nurse;
    const all = pack.file('nurse');
    const shapes = lods.map(({ from, points, faces }) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, all.subarray(from, from + points * SIZE), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all.subarray(from + points * SIZE, from + points * SIZE + faces * 4), gl.STATIC_DRAW);
        for (const [spot, size, type, normal, at] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [5, 4, gl.UNSIGNED_BYTE, true, 32], [6, 3, gl.SHORT, true, 36]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribPointer(spot, size, type, normal, SIZE, at); }
        for (const [spot, at] of [[3, 24], [4, 28]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribIPointer(spot, 4, gl.UNSIGNED_BYTE, SIZE, at); }
        gl.bindVertexArray(null);
        return { vao, count: faces };
    });
    const [skin, parts] = [await stack(pack.kids ? ['nurse_skin', 'kids_skin'] : ['nurse_skin'], small ? 1024 : 2048), await stack(['nurse_parts'], small ? 512 : 1024)];
    const number = (v) => (Number.isInteger(v) ? v + '.' : String(v));
    const vertex = VERTEX(jaw.map(number).join());
    return {
        shape: Object.assign(shapes[0], { rough: shapes[1], flesh: 'flesh', roots }),
        pictures: [...skin, ...parts],
        skin: program(vertex, SKIN(torch, eye.map(number))),
        hair: program(hair, HAIR(torch)),
        dark: program(vertex, '#version 300 es\nprecision mediump float; void main() {}'),
    };
}
