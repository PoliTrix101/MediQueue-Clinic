/* The three children up close, made like the nurse (flesh.js): a drowned girl, a boy who has not slept for years, and a doll of porcelain. Their
   shapes come from the pack (resources/maze/README.md). kids.js moves them, and petals.js opens their faces. What is under a face is still built
   by those two, and gets its new materials here. */

import { M, Shape } from './models.js';
import { EYES, MIDDLE } from './petals.js';

const [SIZE, OLD] = [44, 32]; // bytes for one point here, and in models.js
export const WHO = ['girl', 'boy', 'doll'];

const VERTEX = `#version 300 es
    precision highp float; precision highp int;
    layout(location = 0) in vec3 at; layout(location = 1) in vec4 way; layout(location = 2) in vec2 uv_; layout(location = 3) in uvec4 what; layout(location = 4) in uvec4 bone; layout(location = 5) in vec4 pull;
    uniform mat4 clip, bones[17];
    out vec3 P, N, Q, R, tint; out vec2 uv; out float shade; flat out int kind;
    void main() { mat4 move = bones[bone.x] * pull.x + bones[bone.y] * pull.y + bones[bone.z] * pull.z + bones[bone.w] * pull.w;
        P = (move * vec4(at, 1)).xyz; N = mat3(move) * way.xyz; Q = at; R = way.xyz; uv = uv_; shade = way.w; kind = int(what.x); tint = vec3(what.yzw) / 255.; gl_Position = clip * vec4(P, 1); }`;

/* who: 0 the girl, 1 the boy, 2 the doll. Q: where a spot is while they stand, so that every stain stays where it is. */
const FRAGMENT = (torch, light, glow, mouths) => `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N, Q, R, tint; in vec2 uv; in float shade; flat in int kind; uniform vec4 own; uniform float who; out vec4 colour; ${torch} ${light}
    uniform sampler2DArray skinLooks, skinFeels, partLooks, partFeels;
    const vec3 middle = vec3(${MIDDLE.map((v) => v.toFixed(4))});
    vec4 cloud(vec2 at, float size) { return textureLod(noise, at * size, max(log2(max(length(dFdx(P)), length(dFdy(P))) * 256. * size), 0.)); }
    ${glow}
    vec2 spot(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
    float cracks(vec2 p) { vec2 c = floor(p), f = p - c; float a = 9., b = 9.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(i, j), d = g + spot(c + g) - f; float l = dot(d, d); if (l < a) { b = a; a = l; } else if (l < b) b = l; } return sqrt(b) - sqrt(a); } /* 0 on the line between two pieces */
    void main() {
        vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N), px = dFdx(P), py = dFdy(P); vec2 X = dFdx(uv), Y = dFdy(uv); vec3 qx = dFdx(Q), qy = dFdy(Q); bool back = !gl_FrontFacing, girl = who < .5, doll = who > 1.5, boy = !girl && !doll; if (back) n = -n; vec3 flat_ = n, own_ = vec3(0); vec3 paint = vec3(0), thin = vec3(0); float rough = .5, metal = 0., dim = 1., oil = 0.; bool soft = false;
        if (own.w > 0.) { float edge = textureLod(noise, (P.xy + P.z * .77) * 1.3, 0.).r * .75 + textureLod(noise, P.yz * 9., 0.).b * .25 - own.w * 1.15 + .12; if (edge < 0.) discard; }
        vec3 H = Q - middle; float side = H.x < 0. ? -1. : 1.; vec3 from = vec3(H.x - side * ${EYES[0]}, H.y - (${EYES[1]}), H.z - ${EYES[2]}); bool head = Q.y > .94; vec2 tilt = vec2(0); float h = 0.;
        vec4 a = cloud(Q.xy + Q.z * .7, 2.9), b = cloud(Q.xy - Q.z * .8, 10.), c = cloud(Q.yz + Q.x, 34.);
        if (kind == 0) {
            vec4 s = textureGrad(skinLooks, vec3(uv, 1), X, Y), t = textureGrad(skinFeels, vec3(uv, 1), X, Y); paint = s.rgb * s.rgb; rough = s.a; vec3 eyes_ = vec3(from.xy * vec2(1., 1.2), 0); float pit = t.b, front = step(.01, H.z); tilt = (t.rg * 2. - 1.) * .95; float grey = dot(paint, vec3(.3, .5, .2)), red = smoothstep(.05, .12, paint.r - paint.g * 1.25);
            vec3 mouth = ${mouths}; vec2 m = Q.xy - mouth.xy; float around = exp(-(m.x * m.x / .0011 + m.y * m.y / .0002)) * step(.03, H.z), lips = around * red, ring = exp(-dot(eyes_.xy, eyes_.xy) / .00019) * front, bag = exp(-dot((from.xy + vec2(0, .011)) * vec2(.8, 1.5), (from.xy + vec2(0, .011)) * vec2(.8, 1.5)) / .00012) * front;
            float hairs = cloud(vec2(atan(H.x, H.y) * .16, H.z * .05), 60.).b, top = H.y - mix(-.045, .071, smoothstep(-.028, .062, H.z)) + abs(H.x) * .2 * step(0., H.z) + (b.r - .5) * .014, scalp = head ? smoothstep(-.003, .008, top) * smoothstep(.0765, .0735, abs(H.x) - .02 * smoothstep(.0, .03, H.y)) : 0.;
            float ends = head ? 0. : max(smoothstep(.62, .5, Q.y) * step(.13, abs(Q.x)), smoothstep(.17, .01, Q.y)); /* hands and feet */
            if (doll) { /* glazed, painted, and dropped once */
                vec2 p = head ? vec2(atan(H.x, H.z) * .085, H.y) : vec2(Q.x + Q.z, Q.y); float big = cracks(p * 19. + (b.rg - .5) * .5 + 3.), fine = cracks(p * 130.), where = smoothstep(.44, .58, a.g * .7 + b.r * .3), line = smoothstep(.03, .008, big) * where, thin = smoothstep(.07, .015, fine) * smoothstep(.5, .64, a.r * .6 + b.b * .4) * smoothstep(1.6, .5, away);
                float hole = length(vec3(H.x - .047, (H.y - .043) * .92, (H.z - .05) * .7)) - .0235 + (b.r - .5) * .016 + (c.r - .5) * .004; if (head && hole < 0.) discard; float edge = head ? smoothstep(.0032, .0022, hole) : 0.;
                paint = vec3(.33, .298, .25) * (.84 + .3 * a.r) * (.92 + .16 * c.r); paint = mix(paint, vec3(.36, .1, .075), .62 * exp(-dot(vec2(abs(H.x) - .039, H.y + .033), vec2(abs(H.x) - .039, H.y + .033)) / .00022) * front); paint = mix(paint, vec3(.13, .012, .012), smoothstep(.3, .55, exp(-(m.x * m.x / .00034 + m.y * m.y / .00009)) * step(.03, H.z) * smoothstep(.15, .6, red + .2))); paint = mix(paint, vec3(.045, .026, .024), smoothstep(.42, .75, exp(-dot(eyes_.xy, eyes_.xy) / .00016)) * front);
                paint *= mix(vec3(1), vec3(.55, .44, .3), smoothstep(.46, .7, b.g * .6 + a.a * .4) * .7); paint *= 1. - .93 * line - .5 * thin; paint = mix(paint, vec3(.27, .235, .185) * (.7 + .5 * c.r), edge); rough = mix(mix(.17, .42, smoothstep(.45, .7, b.r)), .9, max(edge, line)); tilt *= .08; h = -line * .0008 - edge * .0012 - thin * .00008; pit = 0.; oil = .1;
                paint = mix(paint, vec3(.016, .008, .005), scalp);
            } else {
                vec3 dead = girl ? vec3(.93, 1., 1.02) : vec3(1.02, 1., .86); paint = mix(paint, grey * dead, girl ? .86 : .74) * (girl ? .47 : .5); paint *= mix(vec3(1), girl ? vec3(.6, .62, .68) : vec3(.72, .6, .56), smoothstep(.42, .7, b.r * .6 + a.g * .4) * .7); paint *= mix(vec3(1), vec3(.6, .68, .6), smoothstep(.45, .7, a.r) * .55);
                float vein = (smoothstep(.02, .0, abs(a.g * .55 + b.g * .45 - .5)) * smoothstep(.42, .6, a.a) + .7 * smoothstep(.016, .0, abs(b.a * .6 + a.r * .4 - .5)) * smoothstep(.0011, .0004, dot(from, from))) * (girl ? 1. : .55); paint *= mix(vec3(1), vec3(.34, .36, .56), min(vein, 1.) * .8);
                paint *= mix(vec3(1), girl ? vec3(.2, .17, .24) : vec3(.12, .075, .1), clamp(ring * 1.05 + bag * .5, 0., 1.)); paint = mix(paint, girl ? vec3(.055, .05, .085) : vec3(.1, .036, .034), clamp(lips * 1.5, 0., 1.) * (girl ? .85 : .6)); h -= lips * smoothstep(.52, .7, cloud(vec2(Q.x * 5., Q.y * .6), 12.).r) * .0005;
                if (boy) { float corner = exp(-dot(vec2(abs(m.x) - .027, m.y - .006), vec2(abs(m.x) - .027, m.y - .006)) / .00007); paint = mix(paint, vec3(.045, .008, .006), smoothstep(.35, .75, corner + b.r * .3 - .12) * .85); } /* it cracked where it had to smile */
                float dirt = smoothstep(.38, .68, b.r * .45 + a.g * .3 + ends * .46 + (girl ? .02 : .0)); paint = mix(paint, girl ? vec3(.022, .021, .015) : vec3(.03, .022, .015), dirt * .85 * max(ends, .3)); rough = mix(rough, girl ? .5 : .8, dirt);
                paint = mix(paint, (girl ? vec3(.0085, .0085, .009) : vec3(.02, .0135, .009)) * (.4 + 1.2 * hairs), scalp * .97); rough = mix(rough, .45, scalp); tilt *= 1. - .7 * scalp; float brow = smoothstep(.022, .045, H.y) * smoothstep(.04, .075, H.z), nose = smoothstep(.014, .004, abs(H.x)) * smoothstep(.086, .096, H.z);
                oil = clamp(brow * .7 + nose + bag * .7 + (girl ? .5 : .12), 0., 1.) * (1. - scalp) * (.4 + .9 * smoothstep(.35, .65, a.r * .5 + b.r * .5)); if (girl) { float drop = smoothstep(.63, .72, cloud(vec2(Q.x + Q.z * .4, Q.y * .55), 30.).r) * (1. - scalp); h += drop * .0006; rough = mix(rough * .82, .1, drop); } /* she never got dry */
                if (shade < .9) { float in_ = smoothstep(.9, .45, shade); paint = mix(paint, vec3(.1, .014, .012) * (.35 + .8 * b.r), in_); rough = mix(rough, .22, in_); tilt *= 1. - in_; oil += in_; } paint *= 1. - .5 * pit; dim = 1. - .5 * pit; }
            if (back) { paint = vec3(.006, .0045, .004); oil = 0.; rough = .9; tilt = vec2(0); }
            { vec3 a_ = cross(py, n), b_ = cross(n, px), t = a_ * X.x + b_ * Y.x, q = a_ * X.y + b_ * Y.y; float k = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-14)); n = normalize(t * k * tilt.x - q * k * tilt.y + n * sqrt(max(1. - dot(tilt, tilt) * .8, .1))); }
            if (away < 4.) { vec3 r = cross(py, flat_), q = cross(flat_, px); float d_ = dot(px, r); n = normalize(abs(d_) * n - sign(d_) * (dFdx(h) * r + dFdy(h) * q)); }
            dim *= mix(1., smoothstep(.2, .9, shade), .8); rough = clamp(rough, doll ? .1 : .16, 1.); soft = !doll;
        } else if (kind == 1) { /* hers have gone white, his are black all through, and hers of glass have a light in them */
            float r = length(uv); vec4 v = cloud(uv * .5 + side * .3, .9), w = cloud(vec2(atan(uv.y, uv.x) * .8, r * .25), 1.3); float lid = smoothstep(.0085, .001, from.y) * smoothstep(-.0115, -.004, from.y);
            if (girl) { float red = smoothstep(.04, .0, abs(v.r * .6 + cloud(uv, 1.7).g * .4 - .5)) * smoothstep(.4, .85, r) + smoothstep(.65, 1., r) * .5; paint = mix(vec3(.2, .195, .17), vec3(.12, .035, .035), clamp(red, 0., 1.) * .7); paint = mix(paint, vec3(.14, .16, .165) * (.6 + .6 * w.r), smoothstep(.5, .44, r)); paint *= 1. - .5 * smoothstep(.05, .0, abs(r - .47)); paint = mix(paint, vec3(.1, .115, .12), smoothstep(.2, .13, r) * .7); }
            else if (doll) { paint = vec3(.007, .005, .005); float iris = smoothstep(.5, .47, r); paint = mix(paint, vec3(.09, .008, .005) * (.3 + 1.4 * w.r) * smoothstep(.16, .34, r), iris); own_ = vec3(.7, .05, .02) * (smoothstep(.16, .05, length(uv - vec2(.02, .03))) + .05 * iris) * .55; }
            else { paint = vec3(.0035, .003, .004); own_ = vec3(.75, .72, .64) * smoothstep(.1, .035, length(uv - vec2(0., .02))) * .45; }
            n = normalize(flat_ + .02 * vec3(v.rg - .5, 0)); paint *= mix(.2, 1., lid); rough = doll ? .05 : .075; dim = lid * min(shade * 1.5, 1.);
        } else if (kind == 2) { vec4 s = textureGrad(partLooks, vec3(uv, 0), X, Y); bool tongue = uv.x > .5; paint = s.rgb * s.rgb; vec4 d = cloud(Q.xy, 60.);
            if (tongue) paint *= vec3(.34, .16, .18) * (.5 + .7 * b.r); else { float gum = smoothstep(.02, .12, paint.r - paint.g); paint *= mix(boy ? vec3(.7, .56, .33) : vec3(.6, .52, .38), vec3(.36, .1, .11), gum); paint *= mix(vec3(1), vec3(.16, .085, .045), smoothstep(.45, .68, c.r * .7 + d.g * .3) * .8); }
            rough = tongue ? .26 : .17 + .3 * c.r; dim = shade; thin = vec3(.1);
        } else if (kind == 3) { vec4 s = textureGrad(partFeels, vec3(uv, 0), X, Y); if (s.b < mix(.36, .16 + .4 * speck(), smoothstep(.4, 1.6, away))) discard; paint = vec3(.016, .013, .012); rough = doll ? .3 : .5; dim = .8;
        } else if (kind == 4 || kind == 5 || kind == 7) { /* a nightgown that was in the water, striped pyjamas, a red dress; stockings; collars */
            vec3 r = abs(R); bool flat1 = r.z + (speck() - .5) * .25 > r.x; vec2 u = (flat1 ? Q.xy : Q.zy) * vec2(1, -1), ux = (flat1 ? qx.xy : qx.zy) * vec2(1, -1), uy = (flat1 ? qy.xy : qy.zy) * vec2(1, -1); const float fine = 5.4;
            vec4 s = textureGrad(looks, vec3(u * fine, 6), ux * fine, uy * fine), t = textureGrad(feels, vec3(u * fine, 6), ux * fine, uy * fine), d = cloud(Q.xy + Q.z * .9, 1.6), e = cloud(Q.xy - Q.z * .8, 5.); tilt = (t.rg * 2. - 1.) * 1.2; float weave = dot(s.rgb * s.rgb, vec3(.33)) * 2.4, hem = girl ? .17 : boy ? .045 : .235; rough = .95;
            if (kind == 4) { float edge = Q.y - hem - .008 - .016 * e.r - .01 * c.r; if (edge < 0.) { float thread = cloud(vec2(atan(Q.x, Q.z) * .5, .3), 23.).b; if (thread < .55 - edge * -14. * .5 + .22 || edge < -.022) discard; } }
            if (kind == 5) { paint = vec3(.2, .188, .16) * weave; float rib = sin(atan(abs(Q.x) - .056, Q.z) * 26.); paint *= .86 + .14 * rib; h += rib * .0003; }
            else if (kind == 7) { paint = girl ? vec3(.105, .108, .103) : vec3(.15, .14, .115); paint *= weave * (.7 + .5 * d.r); if (doll) { vec2 g = fract(u * 210.) - .5; paint *= 1. - .3 * smoothstep(.22, .12, length(g)) * smoothstep(1.4, .4, away); } }
            else if (girl) { paint = vec3(.098, .103, .099) * weave; vec2 g = vec2(uv.x * 26., uv.y * 34.), cell = floor(g), q = g - cell - .3 - .4 * spot(cell); float bloom = length(q) - .1 - .035 * cos(atan(q.y, q.x) * 5.); if (tint.r > .1) paint = mix(paint, vec3(.055, .05, .075) * weave, smoothstep(.03, -.02, bloom) * .55 * step(.35, spot(cell + 7.).x) * smoothstep(2.5, .8, away)); }
            else if (boy) { float w = uv.x * floor(tint.r * 255. + .5), k = fract(w), soft = clamp(fwidth(w) * 1.2, .02, 1.), band = smoothstep(.5 + soft, .5 - soft * .2, abs(k - .5) * 2.), pin = smoothstep(.06 + soft, .02, abs(abs(k - .5) * 2. - .8)) * (1. - min(soft * 2., 1.)); paint = mix(vec3(.12, .118, .1), vec3(.026, .039, .057), mix(band, .5, smoothstep(.5, 1., soft))); paint = mix(paint, vec3(.07, .085, .1), pin * .7) * weave; }
            else { paint = vec3(.105, .0085, .0105) * weave * 1.15; float trim = smoothstep(.004, .002, abs(Q.y - .262)) + smoothstep(.004, .002, abs(Q.y - .275)); paint = mix(paint, vec3(.03, .004, .005), min(trim, 1.)); }
            paint *= .62 + .55 * d.r; float stain = smoothstep(.42, .64, d.g * .6 + e.r * .4), ring = smoothstep(.03, .0, abs(d.g * .6 + e.r * .4 - .46)), low = smoothstep(girl ? .62 : .5, hem, Q.y); paint *= mix(vec3(1), girl ? vec3(.42, .4, .3) : vec3(.58, .45, .3), clamp(stain * .7 + ring * .3, 0., 1.)); float mud = smoothstep(.5, .74, e.g * .5 + c.r * .2 + low * .42); paint = mix(paint, girl ? vec3(.016, .0155, .01) : vec3(.026, .019, .013), mud * .86);
            if (girl) { float wet = smoothstep(.42, .62, d.a * .4 + low * .45 + e.b * .2); paint *= mix(1., .52, wet); rough = mix(.9, .42, wet); tilt *= 1. - .4 * wet; } if (boy) { float front = smoothstep(-.01, .04, Q.z) * exp(-pow(Q.x / .035, 2.)) * smoothstep(.72, .93, Q.y); paint = mix(paint, vec3(.036, .009, .006), smoothstep(.55, .66, e.r * .5 + c.r * .1 + front * .33) * .85); } /* he bit his tongue */
            if (kind == 4 && !back) { float cut = smoothstep(.74, .755, cloud(vec2(Q.x, Q.y * .22) + Q.z, 9.).r * .6 + e.a * .4); paint *= 1. - .8 * cut; h -= cut * .0016; } if (back) paint *= .3; h += c.r * .0006; dim = clamp(shade, 0., 1.) * (back ? .35 : 1.);
            { vec3 a_ = cross(py, n), b_ = cross(n, px), t = a_ * ux.x + b_ * uy.x, q = a_ * ux.y + b_ * uy.y; float k = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-14)); n = normalize(t * k * tilt.x + q * k * tilt.y + n * sqrt(max(1. - dot(tilt, tilt) * .7, .15))); }
            if (away < 6.) { vec3 r_ = cross(py, flat_), q = cross(flat_, px); float d_ = dot(px, r_); n = normalize(abs(d_) * n - sign(d_) * (dFdx(h) * r_ + dFdy(h) * q)); }
            thin = vec3(.04);
        } else { /* what they carry, and what is under their faces. tint: a colour, or how much of three things. uv: metres */
            vec4 d = cloud(uv, 6.), e = cloud(uv, 19.), f = cloud(uv, 62.); paint = tint * tint; vec3 root = sqrt(tint); dim = shade;
            if (kind == 6) { paint = vec3(.013, .0095, .009) * (.6 + a.r); float worn = smoothstep(.54, .68, b.r * .6 + c.g * .4); paint = mix(paint, vec3(.06, .045, .034), worn * .6); rough = mix(.3, .8, worn); h = c.r * .0004; }
            else if (kind == 8) { paint = vec3(.22, .2, .16) * (.6 + .7 * c.r); rough = .22; }
            else if (kind == 10) { vec4 g = cloud(uv * vec2(1., .5), 58.); float bald = smoothstep(.56, .68, d.r * .6 + e.g * .4); paint = mix(mix(paint, vec3(dot(paint, vec3(.33))), .45) * 1.1 * (.3 + 1.3 * g.b), vec3(.075, .058, .04) * (.6 + .6 * f.r), bald); rough = 1.; h = g.b * .0022 * (1. - bald); thin = paint * .3; }
            else if (kind == 11) { paint *= .5; rough = .14; thin = tint * tint * .28; h = d.r * .0003; }
            else if (kind == 12) rough = .55; else if (kind == 13) { paint = vec3(.006, .004, .004) + paint * .6; rough = .3; } else if (kind == 14) { own_ = paint * 1.6; paint = vec3(0); }
            else if (kind == 20) { float pale = root.r, sore = root.g, rip = root.b; vec3 skin = girl ? vec3(.2, .225, .245) : vec3(.27, .245, .185); vec4 g = cloud(uv, 4.4), i = cloud(uv, 13.), j = cloud(uv + .37, 1.9), w = cloud(uv * vec2(1., .3), 21.); float old = smoothstep(.4, .64, j.r); paint = skin * pale * (.5 + .9 * g.r) * (.78 + .44 * f.r); paint = mix(paint, skin * pale * vec3(.42, .46, .3), old * .75); paint = mix(paint, vec3(.055, .026, .05), smoothstep(.47, .66, g.g) * .7); float vein = smoothstep(.024, .002, abs(g.a - .5)) * .8 + smoothstep(.03, 0., abs(i.a - .5)) * .4 * old; paint = mix(paint, vec3(.028, .016, .042), vein * .85); paint *= 1. - .5 * smoothstep(.52, .7, w.g);
                float s = sore + (g.r - .5) * .55 + (i.g - .5) * .3; paint = mix(paint, mix(vec3(.09, .015, .018), vec3(.004, .002, .003), smoothstep(.42, .85, s)), smoothstep(.1, .5, s) * step(.02, sore)); float t = g.r * .42 + i.r * .42 + f.r * .16 + rip * .32 - .69, raw = smoothstep(0., .018, t), rim = smoothstep(-.045, 0., t) * (1. - raw); paint = mix(paint, vec3(.016, .008, .009), rim * .85); paint = mix(paint, mix(vec3(.17, .016, .012), vec3(.03, .003, .004), smoothstep(.36, .62, i.g)) * (.6 + .8 * f.r), raw);
                h = f.r * .0003 + i.r * .0008 + w.r * .001 + rim * .0007 - raw * .0018 - vein * .0003; rough = mix(mix(girl ? .42 : .55, .3, min(sore, 1.)), .16, raw); oil = girl ? .7 : .35; soft = true; }
            else if (kind == 21 || (kind == 25 && tint.r > .7)) { float film = kind == 21 ? root.r : .4, old = kind == 21 ? root.g : .3, fat = kind == 21 ? root.b : 0.; vec4 t = cloud(uv * vec2(1., .13), 36.); float cord = smoothstep(.34, .66, t.r); paint = mix(vec3(.036, .004, .005), vec3(.15, .021, .017), cord) * (.5 + d.r); paint = mix(paint, vec3(.25, .13, .105) * (.7 + .6 * f.r), smoothstep(.5, .66, t.g * .55 + e.r * .45 + film * .2 - .12) * (.3 + .55 * film)); float vein = min(smoothstep(.024, .003, abs(d.a - .5)) + .6 * smoothstep(.03, 0., abs(e.a - .5)), 1.); paint = mix(paint, vec3(.018, .004, .026), vein * .85); paint = mix(paint, vec3(.007, .0012, .0018), smoothstep(.5, .64, e.g * .5 + d.g * .5 + old * .16 - .07) * .92); paint = mix(paint, mix(vec3(.3, .23, .11), vec3(.17, .028, .02), smoothstep(.44, .6, e.b)) * (.6 + .7 * f.r), fat * .9);
                h = cord * .0006 + e.r * .0005 + vein * .0004 + fat * f.g * .0004; rough = .26 + .22 * e.b; oil = .6; soft = true; }
            else if (kind == 22) { paint = mix(vec3(.34, .32, .27), vec3(.19, .15, .1), smoothstep(.3, .9, uv.y)) * tint * (.5 + .85 * cloud(uv, .3).r); vec4 g = cloud(uv * vec2(1., .16), .9); paint = mix(paint, vec3(.035, .02, .01), smoothstep(.5, .64, g.g) * .85); paint = mix(paint, vec3(.1, .009, .007), smoothstep(.62, 1.05, uv.y + (g.r - .5) * .9) * .9); rough = .18 + .2 * g.b; }
            else if (kind == 23) { float now = floor(time * 1.9 + tint.g * 90.); vec2 g = uv + (spot(vec2(now, tint.r * 9.)) - .5) * .13; float r = length(g), out_ = length(uv); vec4 i = cloud(uv, .16), j = cloud(uv, .42); paint = mix(vec3(.29, .265, .215), vec3(.15, .035, .03), smoothstep(.5, 1., out_ + (i.r - .5) * .5) * .85); paint = mix(paint, vec3(.18, .02, .016), (smoothstep(.06, 0., abs(i.a - .5)) * .9 + smoothstep(.045, 0., abs(j.a - .5)) * .5) * smoothstep(.38, .75, r)); float thread = cloud(g / max(r, .01) * .5 + r * .04, 1.3).r; vec3 iris = tint * (.3 + 1.8 * thread) * mix(1.7, .8, smoothstep(.14, .3, r)) * (1. - .88 * smoothstep(.3, .385, r)); paint = mix(paint, iris, smoothstep(.405, .38, r)); paint = mix(paint, vec3(.0012), smoothstep(.118, .1, r)); paint *= .18 + .82 * smoothstep(.6, .1, uv.y); rough = .06; }
            else if (kind == 24) { float rust = smoothstep(.46, .64, cloud(uv, 9.).r * .6 + cloud(uv, 50.).r * .4); paint = mix(paint * 3. + .05, vec3(.075, .028, .012), rust); metal = 1. - rust; rough = mix(.3, .92, rust); h = rust * f.r * .0005; }
            else if (kind == 30) { /* blood on the floor. uv: from its middle to its edge. It runs along the boards. */
                vec4 g = cloud(P.xz * vec2(.8, 1.5), 1.7), i = cloud(P.xz, 7.); float edge = 1. - length(uv) * (1. + 1.25 * g.r + .3 * i.r); if (edge < 0.) discard; float deep = smoothstep(0., .16, edge); float calm = textureLod(noise, P.xz * vec2(1.4, 2.6), 4.5).r; paint = mix(vec3(.12, .0045, .003), vec3(.034, .001, .0008), deep) * (.6 + .8 * calm); rough = mix(.3, .055, deep); h = smoothstep(0., .09, edge) * .003 + calm * .004; dim = 1.; } /* it is wet: smooth, also from close by */
            else if (kind == 31) { /* your clothes. uv.x: how much blood is in them */
                vec4 g = cloud(Q.xz * vec2(1., .5), 47.), i = cloud(Q.xz, 3.1); paint *= (.55 + .7 * g.b) * (.7 + .6 * i.r); h = (g.b - .5) * .0008 + b.r * .0012; rough = .93; float wet = smoothstep(.42, .58, uv.x * .75 + (i.r - .5) * .7 + (b.g - .5) * .35), cut = 9.;
                if (Q.y > .1) for (int k = 0; k < 4; k++) { float along = (Q.z - .3) / .17, x = Q.x + .085 - float(k) * .052 + (Q.z - .3) * .55 + (b.r - .5) * .016; cut = min(cut, abs(x) / max(.0085 * (1. - along * along), 1e-4)); } /* where she went through them */
                float open_ = smoothstep(1.15, .8, cut); wet = max(wet, smoothstep(3.4, 1.4, cut)); paint = mix(paint, vec3(.045, .004, .003) * (.45 + .9 * b.r), wet * .93); rough = mix(rough, .3, wet); paint = mix(paint, vec3(.17, .016, .012) * (.4 + .9 * c.r), open_); rough = mix(rough, .16, open_); h -= open_ * .004; }
            else if (kind == 25) { float deep = smoothstep(.05, .75, uv.y); vec4 g = cloud(uv, .9); paint = mix(vec3(.08, .011, .01), vec3(.004, .0005, .0005), deep) * (.5 + g.r); h = g.r * .008; rough = mix(.18, .6, deep); dim *= 1. - deep * .7; }
            if (away < 4.) { vec3 r_ = cross(py, flat_), q = cross(flat_, px); float d_ = dot(px, r_); n = normalize(abs(d_) * n - sign(d_) * (dFdx(h) * r_ + dFdy(h) * q)); }
        }
        vec3 to_; float far_; opens = vec3(0); if (cone(P, to_, far_) > .002) opens.x = torchOpen(P + flat_ * (.005 + far_ * .0025), texel * 2.); if (bulbHue.r > .001 && dot(flat_, normalize(bulbAt - P)) > -.36) opens.y = bulbOpen(P, flat_); if (moonHue.b > .001 && dot(flat_, moonWay) < .36) opens.z = moonOpen(P, flat_);
        vec3 seen = soft ? flesh(n, flat_, see, away, paint, rough, oil, dim) : lights(P, n, flat_, see, away, Look(paint, rough, metal, vec2(0)), dim, own.x, thin);
        colour = vec4(mist(seen + own_, away), 1); }`;

const KIND = { [M.plush]: 10, [M.rubber]: 11, [M.black]: 13, [M.spark]: 14, [M.rot]: 20, [M.wax]: 20, [M.meat]: 21, [M.enamel]: 22, [M.teeth]: 22, [M.human]: 23, [M.steel]: 24, [M.mouth]: 25, [M.pool]: 30, [M.wool]: 31 };

/* Their shapes on the graphics chip. Their pictures are in the same stacks as those of the nurse. */
export async function makeChild(engine, pack, { program, torch, glow, light }) {
    const { gl } = engine;
    const all = new Uint8Array(await new Response(new Blob([pack.file('kids')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const upload = (bytes, faces, who) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
        for (const [spot, size, type, normal, at] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [5, 4, gl.UNSIGNED_BYTE, true, 32]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribPointer(spot, size, type, normal, SIZE, at); }
        for (const [spot, at] of [[3, 24], [4, 28]]) { gl.enableVertexAttribArray(spot); gl.vertexAttribIPointer(spot, 4, gl.UNSIGNED_BYTE, SIZE, at); }
        gl.bindVertexArray(null);
        return { vao, count: faces.byteLength / 4, flesh: 'child', who: WHO.indexOf(who) };
    };
    const lod = ({ from, points, faces }, who) => upload(all.subarray(from, from + points * SIZE), all.subarray(from + points * SIZE, from + points * SIZE + faces * 4), who);
    const kids = {};
    for (const who of WHO) {
        const { body, face, hair, shell } = pack.kids[who];
        const [whole, head] = [body, face].map(([near, far]) => Object.assign(lod(near, who), { rough: lod(far, who), near: 2 }));
        const locks = engine.upload({ bytes: all.subarray(hair.from, hair.from + hair.points * OLD), faces: all.subarray(hair.from + hair.points * OLD, hair.from + hair.points * OLD + hair.faces * 4), count: hair.faces });
        kids[who] = { body: whole, face: head, hair: locks, shell };
    }
    return {
        kids,
        /* The skin of a face once more, for petals.js: it makes the raw side of the plates out of it */
        shell(who) {
            const { from, points, faces } = kids[who].shell;
            const [spots, ways] = [new Float32Array(all.buffer, from, points * 3), new Float32Array(all.buffer, from + points * 12, points * 3)];
            const shape = new Shape();
            for (let i = 0; i < points * 3; i += 3) shape.vert(spots[i], spots[i + 1], spots[i + 2], ways[i], ways[i + 1], ways[i + 2], 0, 0);
            shape.faces = Array.from(new Uint32Array(all.buffer, from + points * 24, faces));
            return shape;
        },
        /* A shape of models.js with the materials from here */
        dress({ bytes, faces }, who) {
            const old = new Uint8Array(bytes);
            const count = old.length / OLD;
            const made = new Uint8Array(count * SIZE);
            for (let i = 0; i < count; i++) {
                const [a, b] = [i * OLD, i * SIZE];
                made.set(old.subarray(a, a + 24), b);
                made[b + 24] = KIND[old[a + 27]] ?? 12;
                made.set(old.subarray(a + 24, a + 27), b + 25);
                made.set(old.subarray(a + 28, a + 30), b + 28);
                made.set(old.subarray(a + 30, a + 32), b + 32);
            }
            return upload(made, faces, who);
        },
        skin: program(VERTEX, FRAGMENT(torch, light, glow, (([girl, boy, doll]) => `girl ? ${girl} : boy ? ${boy} : ${doll}`)(WHO.map((who) => `vec3(${pack.kids[who].mouth.map((v) => v.toFixed(4))})`)))),
        dark: program(VERTEX, '#version 300 es\nprecision mediump float; void main() {}'),
    };
}
