/* Real materials and real light, for the rooms of the house (house.js) and for the nurse. What a surface looks like comes from photos of real
   ones (resources/maze/house.pack). Three lights: your flashlight, one warm bulb, and the moon through the window. Each throws shadows. */

import { STRIDE } from './models.js';

/* The pictures in the pack, in the order they lie in on the graphics chip */
export const LAYERS = ['decrepit_wallpaper', 'old_wooden_floor_01', 'broken_brick_wall', 'worn_cracked_plaster', 'weathered_planks', 'wood_peeling_paint_weathered', 'rough_linen', 'dirty_carpet',
    'bed', 'nightstand', 'cupboard', 'bookshelf', 'wheelchair', 'chair', 'television', 'frame', 'socket', 'bulb', 'candlestick', 'trashbag', 'art', 'pistol', 'kit', 'paper', 'hand'];
/* Surfaces that are more than one picture. Below 32 a number is a picture. */
export const H = { wall: 40, ceiling: 41, board: 42, timber: 43, trim: 44, cloth: 45, glass: 46, bulb: 47, flame: 48, rug: 49, curl: 50, wax: 51, rust: 52, china: 53, sheet: 54, wire: 55, rubble: 56, bottle: 57, slat: 58, art: 59, screen: 60, shot: 61 };

/* What every real surface shares: its picture, and the three lights */
/* The flashlight of the other player (friend.js). It is a little warmer than yours, so you see whose light it is. */
export const MATE = `
    uniform highp sampler2DShadow mateDark; uniform mat4 mateSun; uniform vec3 mateAt, mateWay; uniform float mate;
    float mateCone(vec3 p, out vec3 to, out float far) { to = mateAt - p; far = length(to); to /= far; float c = dot(-to, mateWay); return mate * (smoothstep(.815, .95, c) * .55 + smoothstep(.94, .995, c) * .75) / (.5 + far * far * .1); }
    float mateOpen(vec3 p, float wide) { vec4 s = mateSun * vec4(p, 1); vec3 q = s.xyz / s.w * .5 + .5; if (s.w < 0. || any(lessThan(q.xy, vec2(0))) || any(greaterThan(q.xy, vec2(1)))) return 1.;
        q.z -= .0002; float sum = 0.; for (int i = 0; i < 4; i++) sum += textureLod(mateDark, vec3(q.xy + (vec2(i & 1, i >> 1) - .5) * wide, q.z), 0.); return sum / 4.; }`;
export const LIGHT = `
    precision highp sampler2DArray; precision highp sampler2DShadow; ${MATE}
    uniform sampler2D noise; uniform sampler2DArray looks, feels; uniform vec3 eye, hue; uniform float time, fear, base, texel;
    uniform sampler2DShadow bulbDark, moonDark; uniform mat4 bulbView, moonView; uniform vec3 bulbAt, bulbHue, moonWay, moonHue, roomLow, roomHigh; uniform vec4 flash; // flash: where the gun is, and how bright its shot
    struct Look { vec3 paint; float rough, metal; vec2 tilt; };
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float speck() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + fract(time * 7.31)); } // another one in every picture, so it looks like the grain of a film
    vec2 swirl(int i, int n, float turn) { float r = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.39996 + turn * 6.2832; return r * vec2(cos(a), sin(a)); }
    vec3 lampWay = vec3(0); float lead = -1.; // lampWay: where the light of the lamps comes from, as long as it is strong. lead: how much of the nearest bulb gets here
    bool inside(vec3 p) { return all(greaterThan(p, roomLow)) && all(lessThan(p, roomHigh)); }
    float torchOpen(vec3 p, float wide) {
        vec4 s = sun * vec4(p, 1); vec3 q = s.xyz / s.w * .5 + .5; if (s.w < 0. || any(lessThan(q.xy, vec2(0))) || any(greaterThan(q.xy, vec2(1)))) return 1.;
        q.z -= .00012; float sum = 0., turn = speck(); for (int i = 0; i < 6; i++) sum += textureLod(shadows, vec3(q.xy + swirl(i, 6, turn) * wide, q.z), 0.); return sum / 6.; }
    float bulbOpen(vec3 p, vec3 n) {
        p += n * .02; p.y = min(p.y, bulbAt.y - length(p.xz - bulbAt.xz) * .19); /* higher up its picture ends: walls stand up straight, so look at their foot */ vec4 s = bulbView * vec4(p, 1); vec3 q = s.xyz / s.w * .5 + .5; if (s.w < .13) return 1.;
        q.z -= .0004; float sum = 0., turn = speck(); for (int i = 0; i < 4; i++) sum += textureLod(bulbDark, vec3(q.xy + swirl(i, 4, turn) * .0035, q.z), 0.); return sum / 4.; }
    float moonOpen(vec3 p, vec3 n) {
        vec3 q = (moonView * vec4(p + n * .012, 1)).xyz; if (q.z < -1. || q.z > 1. || max(abs(q.x), abs(q.y)) > 1.) return 0.; float edge = smoothstep(1., .93, max(abs(q.x), abs(q.y)));
        q = q * .5 + .5; float wide = .002 + .014 * q.z, sum = 0., turn = speck(); q.z -= .003; for (int i = 0; i < 4; i++) sum += textureLod(moonDark, vec3(q.xy + swirl(i, 4, turn) * wide, q.z), 0.); return edge * sum / 4.; }
    void shineOn(vec3 n, vec3 see, vec3 to, vec3 power, vec3 f0, float rough, inout vec3 soft, inout vec3 gleam) {
        float nl = dot(n, to); if (nl <= 0.) return; vec3 h = normalize(see + to); float nv = max(dot(n, see), .06), nh = max(dot(n, h), 0.), a = max(rough * rough, .012), a2 = a * a, d = nh * nh * (a2 - 1.) + 1., k = a * .5;
        vec3 f = f0 + (1. - f0) * pow(1. - max(dot(see, h), 0.), 5.); soft += power * nl * (1. - f); gleam += power * nl * min(a2 / (d * d), 90.) * .25 / (mix(nl, 1., k) * mix(nv, 1., k)) * f; }
    /* thin: light that comes through from the back, as with a curtain */
    vec3 lights(vec3 P, vec3 n, vec3 flat_, vec3 see, float away, Look s, float shade, float lamp, vec3 thin) {
        vec3 soft = vec3(0), gleam = vec3(0), f0 = mix(vec3(.04), s.paint, s.metal), to; float far, beam = cone(P, to, far);
        if (beam > .002 && (dot(n, to) > 0. || thin.r > 0.)) { beam *= torchOpen(P + flat_ * (.004 + far * .0025), texel * 1.7); vec3 cool = vec3(.93, .97, 1.) * beam; shineOn(n, see, to, cool * 2.1, f0, s.rough, soft, gleam); soft += cool * (.03 * shade + thin * max(-dot(n, to), 0.)); }
        if (mate > .01) { float shine = mateCone(P, to, far); if (shine > .002 && (dot(n, to) > 0. || thin.r > 0.)) { shine *= mateOpen(P + flat_ * (.006 + far * .003), .004); vec3 warm = vec3(1., .93, .8) * shine; shineOn(n, see, to, warm * 2.1, f0, s.rough, soft, gleam); soft += warm * (.03 * shade + thin * max(-dot(n, to), 0.)); } }
        vec3 air = vec3(0);
        if (bulbHue.r > .001) { vec3 d = bulbAt - P; float r2 = dot(d, d); d *= inversesqrt(r2); if (r2 < 60. && (dot(n, d) > 0. || thin.r > 0.)) { float open_ = bulbOpen(P, flat_); vec3 power = bulbHue / (.12 + r2); shineOn(n, see, d, power * open_ * (.35 + .65 * shade), f0, s.rough, soft, gleam); soft += power * open_ * thin * max(-dot(n, d), 0.); air += bulbHue * .0085 * (lead < 0. ? smoothstep(5.5, 2., sqrt(r2)) : lead) * (1. + .5 * n.y * sign(1.2 - P.y)); } }
        float all = length(lampWay); if (all > .002) { vec3 d = lampWay / all; shineOn(n, see, d, hue * all * (.35 + .65 * shade), f0, s.rough, soft, gleam); soft += hue * all * (.07 * shade + thin * max(-dot(n, d), 0.)); }
        if (moonHue.b > .001) { float open_ = dot(n, moonWay) < 0. || thin.r > 0. ? moonOpen(P, flat_) : 0.; if (open_ > 0.) { shineOn(n, see, -moonWay, moonHue * open_, f0, s.rough, soft, gleam); soft += moonHue * open_ * thin * max(dot(n, moonWay), 0.); } if (inside(P)) air += moonHue * .0035; }
        if (flash.w > .001) { vec3 d = flash.xyz - P; float r2 = dot(d, d); vec3 power = vec3(1., .74, .42) * flash.w / (.8 + r2); shineOn(n, see, d * inversesqrt(r2), power, f0, s.rough, soft, gleam); soft += power * .05 * shade; }
        soft += (air + hue * lamp * .55 + base * vec3(.45, .6, .7) + .022 * max(dot(n, see), 0.) / (.6 + away * away)) * shade;
        float up = max(reflect(-see, n).y, 0.); gleam += (hue * lamp * pow(up, 8.) * .3 + air * 2.) * f0 * (1. - s.rough) * shade * 6.;
        return s.paint * (1. - s.metal) * soft + gleam; }
    vec3 mist(vec3 seen, float away) { return mix(vec3(.0022, .0026, .0028), seen, exp(-away * (.045 + .03 * fear) * smoothstep(0., 7., away))); }`;

const BULB = '2.2'; // how high they hang (house.js)
/* Walls, floors and ceilings are painted once, when the game loads: 8 pieces of wall next to each other (24 metres, and then the first one fits again), and
   2 by 2 pieces of floor and of ceiling. So a wall in a corridor only costs two pictures, however much there is to see on it. */
export const TILES = { wall: 8, floor: 4, ceiling: 4 };
const BAKE = `#version 300 es
    precision highp float; precision highp sampler2DArray; in vec2 here; uniform sampler2D noise; uniform sampler2DArray looks, feels; uniform int made; uniform float dot_; // dot_: metres from one dot to the next
    layout(location = 0) out vec4 look; layout(location = 1) out vec4 feel;
    struct Look { vec3 paint; float rough, metal; vec2 tilt; };
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    Look get(int layer, vec2 at, float size) { vec2 dx = vec2(dot_ * size, 0), dy = vec2(0, dot_ * size); vec4 a = textureGrad(looks, vec3(at, layer), dx, dy), b = textureGrad(feels, vec3(at, layer), dx, dy); return Look(a.rgb * a.rgb, a.a, b.b, b.rg * 2. - 1.); }
    Look between(Look a, Look b, float t) { return Look(mix(a.paint, b.paint, t), mix(a.rough, b.rough, t), mix(a.metal, b.metal, t), mix(a.tilt, b.tilt, t)); }
    vec4 cloud(vec2 at, float size) { return textureLod(noise, at * size, max(log2(256. * dot_ * size), 0.)); }
    float spot(vec2 p, vec2 c, float r) { return smoothstep(r * 1.35, r * .3, length((p - c) * vec2(1, .8))); }
    const vec2 down = vec2(1, -1);
    void main() {
        Look s; float h = 0., dark = 1., more = 0., bump = 1.; bool flipped = false; // h: how far it stands out, in metres. more: how wet or stained
        if (made < 8) { // a wall. Its noise fits together after 24 metres
            vec2 uv = vec2(float(made) + here.x, here.y) * vec2(3., 2.75); vec4 a = cloud(uv, .125), b = cloud(uv + 3.7, .458333), c = cloud(uv, 1.916667), d = cloud(uv, 7.);
            vec3 hurt = vec3(.1 + .3 * cloud(vec2(uv.x, 3.1), .125).g, 0, 0); float top = exp(-(2.75 - uv.y) / .2);
            for (int i = -1; i < 2; i++) { float k = floor(uv.x / 1.5) + float(i), m = mod(k, 16.); if (hash(vec2(m, 1.)) < .62) hurt.r += (.3 + .35 * hash(vec2(m, 2.))) * spot(uv, vec2((k + .2 + .6 * hash(vec2(m, 3.))) * 1.5, .9 + 1.9 * hash(vec2(m, 4.))), .35 + .7 * hash(vec2(m, 5.)));
                k = floor(uv.x / 3.) + float(i); m = mod(k, 8.); vec2 at = vec2((k + .2 + .6 * hash(vec2(m, 6.))) * 3., 1.3 + 1. * hash(vec2(m, 7.))); if (hash(vec2(m, 8.)) < .42) { float r = .36 + .3 * hash(vec2(m, 9.)); hurt.g += spot(uv, at, r) + .7 * spot(uv, at + vec2(r, .4), r * .65); }
                if (hash(vec2(m, 10.)) < .6) hurt.b += (.5 + .4 * hash(vec2(m, 11.))) * spot(uv, vec2((k + hash(vec2(m, 12.))) * 3., 2.6), .5 + .8 * hash(vec2(m, 13.))); }
            hurt.r += .25 * top; hurt.b += .26 * exp(-(2.75 - uv.y) / .3);
            float loose = hurt.r * .95 + (a.r - .5) * 1.25 + (b.g - .5) * .55 + (c.r - .5) * .22 + (d.r - .5) * .06, bare = smoothstep(.60, .612, loose), rim = smoothstep(.565, .60, loose) * (1. - bare);
            float broken = hurt.g + (b.r - .5) * .5 + (c.g - .5) * .3 + (d.g - .5) * .1, open_ = smoothstep(.62, .64, broken), lip = smoothstep(.55, .62, broken) * (1. - open_);
            flipped = true; s = get(0, uv * down / 1.6, .625);
            Look under = get(3, uv * down / 1.2 + .3, .83); under.paint = mix(vec3(.155, .14, .115), under.paint, .55) * (.75 + .4 * b.b); under.rough = .92;
            Look brick = get(2, uv * down / 2., .5); brick.paint *= .55; brick.tilt *= 1.4; under.paint *= 1. - .35 * lip; under = between(under, brick, open_); s = between(s, under, max(bare, open_));
            s.paint = mix(s.paint, vec3(.23, .2, .15), rim * .55 * (1. - open_)); h = -max(bare * .0011, open_ * .014) + rim * .0016;
            s.paint *= 1. - .5 * smoothstep(.004, 0., abs(loose - .614)) - .35 * smoothstep(.02, 0., abs(broken - .645)); // the shadow under an edge
            float run = smoothstep(.5, .72, cloud(vec2(uv.x, uv.y * .07 + .4), 1.083333).r * .75 + cloud(vec2(uv.x, uv.y * .05), 5.).g * .25 + hurt.b * .28 - .05) * smoothstep(0., 2.2, uv.y + hurt.b), ring = smoothstep(.03, 0., abs(a.g * .6 + b.b * .4 - .52)) * smoothstep(1.2, 2.4, uv.y + hurt.b * 1.2);
            s.paint *= mix(vec3(1), vec3(.42, .3, .17), min(run * .85 + ring * .4, 1.)); s.rough = mix(s.rough, .3, run * smoothstep(.45, .6, b.r) * (.4 + hurt.b));
            float mould = smoothstep(.52, .7, hurt.b * .46 + a.b * .06 + b.g * .3 + c.r * .2) * smoothstep(.34, .6, cloud(uv.yx, 1.375).r * .45 + cloud(uv.yx, 5.291667).g * .4 + hurt.b * .18); s.paint = mix(s.paint, vec3(.008, .0085, .007), mould * .92); s.rough = mix(s.rough, .97, mould);
            s.paint *= mix(.42, 1., smoothstep(-.1, .9, uv.y - (b.r - .5) * .7)) * (.72 + .45 * a.a); h += c.r * .0012; more = a.b * .3 + b.g * .4 + c.r * .3;
            if (uv.y < .94) { // boards up to the rail, with a groove between every two. Some are gone.
                float n = floor(uv.x / .12), t = uv.x - n * .12, e = min(t, .12 - t), m = mod(n, 200.), here_ = step(.045, hash(vec2(m, 21.))), foot = hash(vec2(m, 23.)) < .08 ? .3 * hash(vec2(m, 24.)) : 0.; if (uv.y < .165 + foot && foot > 0.) here_ = 0.;
                float groove = 1. - smoothstep(.002, .008, e); Look wood = get(5, vec2(uv.y * .84 + hash(vec2(m, 22.)) * 5., -t * 1.3) / 1.1, .91); wood.tilt = vec2(-wood.tilt.y, wood.tilt.x);
                float q = cloud(uv, 1.291667).r, w = cloud(uv, 6.).g, gone = smoothstep(.03, .11, wood.paint.r - wood.paint.b); wood.paint = mix(vec3(.19, .175, .135) * (.55 + wood.paint.g * 5.), vec3(.085, .055, .034) * (.4 + wood.paint.r * 5.), gone) * (.45 + .8 * q) * mix(1., .6, smoothstep(.5, .7, w)) * (.82 + .3 * hash(vec2(m, 25.)));
                wood.rough = mix(mix(.5, .93, gone), .97, groove); wood.paint *= mix(.45, 1., smoothstep(0., .5, uv.y)) * (1. - .9 * groove) * mix(vec3(1), vec3(.5, .38, .24), run * .7); s.paint *= mix(1., .3, here_ < .5 ? smoothstep(.03, 0., e) : 0.) * .6;
                if (here_ > .5) { s = wood; h = .013 * (1. - groove) + .002 * hash(vec2(m, 26.)); more = 0.; } dark = mix(1., .55, smoothstep(.86, .93, uv.y)); }
            else dark = 1. - .35 * smoothstep(1.03, .97, uv.y); dark *= 1. - .4 * smoothstep(2.55, 2.66, uv.y); dark *= 1. - .35 * smoothstep(.24, .16, uv.y);
        } else if (made < 12) { // a floor of boards that run along x. It fits together after 6 metres
            int k = made - 8; vec2 at = (vec2(k & 1, k >> 1) + here) * 3.; float n = floor(at.y / .2), t = at.y - n * .2, base = hash(vec2(n, 31.)) * 6., best = 9., seg = 0.; // the board begins at the nearest joint before it
            for (int i = 0; i < 3; i++) { float j = mod(base + float(i) * 2. + (hash(vec2(n, 32. + float(i))) - .5) * 1.1, 6.), to = mod(at.x - j, 6.); if (to < best) { best = to; seg = float(i); } }
            float next = 9.; for (int i = 0; i < 3; i++) { float j = mod(base + float(i) * 2. + (hash(vec2(n, 32. + float(i))) - .5) * 1.1, 6.), to = mod(j - at.x, 6.); next = min(next, to); }
            vec2 who = vec2(n, seg + 40.); float x = clamp((t - .003) / .194, 0., 1.), light = .25 + .6 * hash(who), e = min(min(t, .2 - t), min(best, next)), gap = 1. - smoothstep(.0015, .0055, e);
            s = get(4, vec2(.0665 + (floor(hash(who + 3.) * 9.) + x * .93) / 9., best / 2. + hash(who + 5.) * 4.), .5); s.tilt = vec2(s.tilt.y, s.tilt.x);
            vec4 a = cloud(at, .166667), b = cloud(at, .833333), c = cloud(at, 5.), d = cloud(vec2(x, best / 2. + light), 2.7); s.paint = mix(s.paint, vec3(dot(s.paint, vec3(.33))), .25) * (.55 + .75 * light) * vec3(1.12, 1., .86);
            float worn = smoothstep(.42, .7, b.r * .6 + d.g * .4); s.paint = mix(s.paint, s.paint * 1.9 + .012, worn * .55); s.rough = mix(s.rough * .8, .58, worn); // where people walked
            float scratch = smoothstep(.75, .95, cloud(vec2(x * 3., best * .18 + light), 3.).b) * smoothstep(.5, .7, b.g); s.paint += scratch * .035; h -= scratch * .0006;
            float nail = smoothstep(.0065, .003, length(vec2(min(best, next) - .03, min(t, .2 - t) - .035))); s.paint = mix(s.paint, vec3(.012, .009, .007), nail * .9); h -= nail * .001;
            float dust = smoothstep(.5, .7, a.b * .6 + b.b * .4) * .4; s.paint = mix(s.paint, vec3(.105, .095, .08) * (.6 + .6 * c.r), dust * .75); s.rough = mix(s.rough, .96, dust);
            h += (hash(who + 9.) - .5) * .003 + (t / .2 - .5) * (hash(who + 11.) - .5) * .008 + abs(t / .2 - .5) * .006 - gap * .007 + c.g * .0004; s.paint *= 1. - .93 * gap; dark = 1. - .3 * smoothstep(.02, .0, e);
            more = clamp((a.r * .62 + b.g * .3 + (c.r - .5) * .05 - gap * .02 - .2) * 1.6, 0., 1.);
        } else { // a ceiling
            int k = made - 12; vec2 at = (vec2(k & 1, k >> 1) + here) * 3.; vec4 a = cloud(at, .166667), b = cloud(at, .666667), d = cloud(at, 4.); float hurt = 0.;
            for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = floor(at / 3.) + vec2(i, j), m = mod(c, 2.); if (hash(m + 51.) < .75) hurt += .8 * spot(at, (c + .2 + .6 * vec2(hash(m + 52.), hash(m + 53.))) * 3., .3 + .45 * hash(m + 54.)); }
            float broken = hurt + (a.r - .5) * .9 + (b.r - .5) * .5 + (d.r - .5) * .1, open_ = smoothstep(.61, .625, broken), lip = smoothstep(.54, .61, broken) * (1. - open_), crack = smoothstep(.006, .001, abs(b.a - .5 + (d.g - .5) * .05)) * smoothstep(.45, .6, a.b);
            s = get(3, at / 1.5, .667); s.paint = mix(vec3(.17, .155, .13), s.paint, .6) * .8; Look wood = get(4, at / 1.5, .667); wood.paint *= .4 * mix(.2, 1., smoothstep(0., .05, abs(fract(at.x / .05) - .5) * .05)); s = between(s, wood, open_); h = -open_ * .02 + lip * .003 - crack * .002; s.paint *= 1. - .6 * crack * (1. - open_);
            float q = a.g * .65 + b.g * .35, stain = smoothstep(.46, .62, q), ring = smoothstep(.022, 0., abs(q - .47)); s.paint *= mix(vec3(1), vec3(.5, .34, .18), max(stain * .8, ring)); s.paint = mix(s.paint, vec3(.01), smoothstep(.56, .74, b.b * .4 + d.g * .3 + hurt * .2) * .85); s.rough = .93; more = q;
        }
        vec2 lean = vec2(-dFdx(h), dFdy(h)) / dot_, tilt = vec2(s.tilt.x, flipped ? -s.tilt.y : s.tilt.y) * bump + clamp(lean, -.75, .75); float long_ = length(tilt); tilt *= min(1., .95 / max(long_, 1e-4));
        look = vec4(sqrt(max(s.paint * dark, 0.)), clamp(s.rough, 0., 1.)); feel = vec4(tilt * .5 + .5, dark, more); }`;
/* And how such a piece looks in the game. red: nothing yet. blue: how wet it is there. shade: how dark a corner. */
const TILE = (torch) => `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N, lit; in vec2 uv; in vec3 tint; flat in int made; in float shade, first; uniform vec4 own; out vec4 colour; ${torch} ${LIGHT} uniform sampler2DArray tileLooks, tileFeels;
    void main() {
        vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N), flat_ = n, px = dFdx(P), py = dFdy(P); vec2 X = dFdx(uv), Y = dFdy(uv);
        vec3 at = vec3(uv * .999 + .0005, made); vec4 a = texture(tileLooks, at), b = texture(tileFeels, at); vec2 q = made < 8 ? vec2(P.x + P.z, P.y) : P.xz; vec4 c = texture(noise, q * .137), d = texture(noise, q * 5.3);
        Look s = Look(a.rgb * a.rgb, a.a, 0., b.rg * 2. - 1.); float close = smoothstep(2.6, .5, away), more = b.a; s.paint *= (.66 + .68 * c.r) * mix(1., .72 + .56 * d.r, close); s.rough = clamp(s.rough + (d.g - .5) * .2 * close, .05, 1.);
        if (made < 8) { float wet = tint.b, mould = smoothstep(.5, .74, more + wet * .42 - .12) * smoothstep(.1, .5, wet); s.paint = mix(s.paint * mix(vec3(1), vec3(.5, .38, .25), smoothstep(.15, .7, wet + (c.g - .5) * .5) * .8), vec3(.008, .0085, .007), mould * .85); s.rough = mix(s.rough, .34, smoothstep(.45, .8, wet) * (1. - mould) * .7); }
        else if (made < 12) { // dust in the corners, and water
            float dust = smoothstep(.95, .45, shade) * .5; s.paint = mix(s.paint, vec3(.105, .095, .08) * (.6 + .6 * d.r), dust * .6); s.rough = mix(s.rough, .96, dust);
            float pool = more / 1.6 + .2 + (.35 + .65 * tint.b - .5) * .55, damp = smoothstep(.5, .62, pool), wet = smoothstep(.6, .635, pool); s.paint *= mix(vec3(1), vec3(.34, .3, .26), damp); s.rough = mix(mix(s.rough, .36, damp), .045, wet); s.tilt *= 1. - .95 * wet; }
        else { float wet = tint.b; s.paint *= mix(vec3(1), vec3(.45, .3, .16), smoothstep(.3, .75, wet + (more - .5)) * .8); s.rough = mix(s.rough, .45, wet * .7); }
        vec3 g = cross(py, n), f = cross(n, px), t = g * X.x + f * Y.x, r = g * X.y + f * Y.y; float k = inversesqrt(max(max(dot(t, t), dot(r, r)), 1e-12)); n = normalize(t * k * s.tilt.x - r * k * s.tilt.y + n * sqrt(max(1. - dot(s.tilt, s.tilt) * .8, .1)));
        lampWay = lit; lead = first; vec3 seen = lights(P, n, flat_, see, away, s, shade * b.b, 0., vec3(0)); colour = vec4(mist(min(seen, 5.), away), 1); }`;

const VERTEX = `#version 300 es
    precision highp float; precision highp int;
    layout(location = 0) in vec3 at; layout(location = 1) in vec4 way; layout(location = 2) in vec2 uv_; layout(location = 3) in vec4 tint_;
    uniform mat4 clip, home; uniform float time;
    out vec3 P, N; out vec2 uv; out vec3 tint; flat out int made; out float shade;
    #ifdef HOUSE
    layout(location = 4) in uvec4 extra; uniform vec4 lamps[63], lampAt[126], own; uniform vec3 litBy; uniform int leads; out vec3 lit; out float first; // litBy: for what moves or stands on its own
    vec3 lamp(uint k, uint strong, vec3 p) { vec3 to = vec3(lampAt[k / 2u][(k % 2u) * 2u], ${BULB}, lampAt[k / 2u][(k % 2u) * 2u + 1u]) - p; float s = float(strong) / 255.; if (int(k) == leads) first = max(first, min(s * 3., 1.)); return normalize(to) * lamps[k / 4u][k % 4u] * s * s * 3.; }
    #endif
    void main() { made = int(tint_.a * 255. + .5); vec3 p = at; if (made == ${H.flame}) p.x += (sin(time * 9.) * .4 + sin(time * 23.) * .25) * .006 * uv_.y;
        P = (home * vec4(p, 1)).xyz; N = mat3(home) * way.xyz; uv = uv_; tint = tint_.rgb; shade = way.w; gl_Position = clip * vec4(P, 1);
        #ifdef HOUSE
        first = 0.; if (made == ${H.bulb}) { lit = vec3(0); first = lamps[extra.x / 4u][extra.x % 4u]; if (int(extra.x) == leads) first = max(first, own.z); } else if (own.y > .5) { lit = litBy; first = own.z; } else lit = lamp(extra.x, extra.z, P) + lamp(extra.y, extra.w, P);
        #endif
    }`; // must be as exact as in engine.js, or the depth of the two would not be the same

const FRAGMENT = (torch) => `#version 300 es
    precision highp float; precision highp int;
    in vec3 P, N, lit; in vec2 uv; in vec3 tint; flat in int made; in float shade, first; uniform vec4 own, bounce; out vec4 colour; ${torch} ${LIGHT} // bounce: for your hands, what comes back from where your flashlight shines. own.x: how much something gives light by itself
    const vec3 NIGHT = vec3(.62, .86, 1.3); vec2 X, Y; float fuzz; // how fast the picture runs over the screen
    Look get(int layer, vec2 at, float size) { vec2 dx = X * size, dy = Y * size; vec4 a = textureGrad(looks, vec3(at, layer), dx, dy), b = textureGrad(feels, vec3(at, layer), dx, dy); return Look(a.rgb * a.rgb, a.a, b.b, b.rg * 2. - 1.); }
    Look between(Look a, Look b, float t) { return Look(mix(a.paint, b.paint, t), mix(a.rough, b.rough, t), mix(a.metal, b.metal, t), mix(a.tilt, b.tilt, t)); }
    vec4 cloud(vec2 at, float size) { return textureLod(noise, at * size, max(fuzz + log2(size), 0.)); }
    void main() {
        vec3 see = eye - P; float away = length(see); see /= away; vec3 n = normalize(N); if (!gl_FrontFacing) n = -n; vec3 flat_ = n, shine = vec3(0), thin = vec3(0);
        vec3 px = dFdx(P), py = dFdy(P); X = dFdx(uv); Y = dFdy(uv); fuzz = log2(max(length(X), length(Y)) * 256. + 1e-5) + .3;
        vec2 down = vec2(1, -1), ground = P.xz; Look s; float bump = 1., h = 0.; bool flipped = true; // flipped: the picture stands on its feet, so its sides run the other way
        if (own.w > 0.) { float edge = cloud(P.xy + P.z * .77, 1.3).r - own.w * 1.1 + .05; if (edge < 0.) discard; }
        if (made >= 21 && made < 32) { s = get(made, uv, 1.); flipped = false; shine = s.paint * own.x * (.3 + .7 * shade); if (made < 24) s.paint *= mix(.5, .85, s.metal); else if (uv.y < .652) thin = vec3(.09, .016, .008); // what you can take, and your hands: they bring their own dirt
        } else if (made < 32) { s = get(made, uv, 1.); flipped = false;
            float dirt = cloud(P.xz + P.y * .7, .9).r * .6 + cloud(P.xy + P.z, 3.1).g * .4; s.paint *= mix(vec3(1), vec3(.62, .55, .45), smoothstep(.35, .7, dirt)); float dust = smoothstep(.6, .95, n.y) * smoothstep(.3, .6, cloud(ground, 2.3).r); s.paint = mix(s.paint, vec3(.12, .11, .095), dust * .45); s.rough = mix(s.rough, .95, dust * .7);
            if (made == 9 || made == 10) s.paint *= vec3(.62, .56, .47); // painted things that are no longer white
            if (made == 13) { float worn = smoothstep(.35, .62, cloud(P.xz * .7 + P.y, 1.7).r * .6 + cloud(P.xy + P.z * .6, 5.3).g * .4); s.paint *= mix(vec3(.4, .36, .29), vec3(.13, .085, .05), worn); s.rough = mix(s.rough, .9, worn); } // the paint of the chairs is nearly gone
        } else if (made == ${H.wall}) { // paper, and under it plaster, and under that brick. red: how loose the paper is. green: how broken the plaster. blue: how wet.
            vec4 a = cloud(uv, .13), b = cloud(uv + 3.7, .47), c = cloud(uv, 1.9), d = cloud(uv, 7.);
            float loose = tint.r * .95 + (a.r - .5) * 1.25 + (b.g - .5) * .55 + (c.r - .5) * .22 + (d.r - .5) * .06, bare = smoothstep(.60, .612, loose), rim = smoothstep(.565, .60, loose) * (1. - bare);
            float broken = tint.g + (b.r - .5) * .5 + (c.g - .5) * .3 + (d.g - .5) * .1, open_ = smoothstep(.62, .64, broken), lip = smoothstep(.55, .62, broken) * (1. - open_);
            s = get(0, uv * down / 1.6, .625);
            if (bare > 0. || open_ > 0.) { Look under = get(3, uv * down / 1.3 + .3, .77); under.paint = mix(vec3(.155, .14, .115), under.paint, .55) * (.75 + .4 * b.b); under.rough = .92; if (open_ + lip > 0.) { Look brick = get(2, uv * down / 1.9, .526); brick.paint *= .55; brick.tilt *= 1.4; under.paint *= 1. - .35 * lip; under = between(under, brick, open_); } s = between(s, under, max(bare, open_)); }
            s.paint = mix(s.paint, vec3(.23, .2, .15), rim * .55 * (1. - open_)); h = -max(bare * .0011, open_ * .014) + rim * .0016;
            s.paint *= 1. - .5 * smoothstep(.004, 0., abs(loose - .614)) - .35 * smoothstep(.02, 0., abs(broken - .645)); // the shadow under an edge
            float run = smoothstep(.5, .72, cloud(vec2(uv.x, uv.y * .07 + .4), 1.1).r * .75 + cloud(vec2(uv.x, uv.y * .05), 5.).g * .25 + tint.b * .28 - .05) * smoothstep(0., 2.2, uv.y + tint.b), ring = smoothstep(.03, 0., abs(a.g * .6 + b.b * .4 - .52)) * smoothstep(1.2, 2.4, uv.y + tint.b * 1.2);
            s.paint *= mix(vec3(1), vec3(.42, .3, .17), min(run * .85 + ring * .4, 1.)); s.rough = mix(s.rough, .3, run * smoothstep(.45, .6, b.r) * (.4 + tint.b));
            vec2 turned = vec2(uv.x * .8 + uv.y * .6, uv.y * .8 - uv.x * .6); float mould = smoothstep(.52, .7, tint.b * .46 + a.b * .06 + b.g * .3 + c.r * .2) * smoothstep(.34, .6, cloud(turned, 1.37).r * .45 + cloud(turned.yx, 5.3).g * .4 + tint.b * .18); s.paint = mix(s.paint, vec3(.008, .0085, .007), mould * .92); s.rough = mix(s.rough, .97, mould);
            s.paint *= mix(.42, 1., smoothstep(-.1, .9, uv.y - (b.r - .5) * .7)) * (.72 + .45 * a.a); h += c.r * .0012;
        } else if (made == ${H.ceiling}) {
            vec4 a = cloud(uv, .12), b = cloud(uv, .6), d = cloud(uv, 4.); float broken = tint.g + (a.r - .5) * .9 + (b.r - .5) * .5 + (d.r - .5) * .1, open_ = smoothstep(.61, .625, broken), lip = smoothstep(.54, .61, broken) * (1. - open_);
            s = get(3, uv / 1.5, .667); s.paint = mix(vec3(.17, .155, .13), s.paint, .6) * .8; if (open_ > 0.) { Look wood = get(4, uv / 1.7, .59); wood.paint *= .4; s = between(s, wood, open_); } h = -open_ * .02 + lip * .003;
            float stain = smoothstep(.46, .62, a.g * .65 + b.g * .35 + tint.b * .2), ring = smoothstep(.022, 0., abs(a.g * .65 + b.g * .35 + tint.b * .2 - .47)); s.paint *= mix(vec3(1), vec3(.5, .34, .18), max(stain * .8, ring)); s.paint = mix(s.paint, vec3(.01), smoothstep(.56, .74, tint.b * .4 + b.b * .4 + d.g * .3) * .85); s.rough = mix(.95, .45, stain * tint.b);
        } else if (made == ${H.board}) { // green: a board of its own. blue: how wet.
            s = get(4, uv, 1.); vec4 a = cloud(ground, .21), b = cloud(ground, .9), c = cloud(ground, 5.), d = cloud(vec2(uv.x * 9., uv.y), 2.7); s.paint = mix(s.paint, vec3(dot(s.paint, vec3(.33))), .25) * (.55 + .75 * tint.g) * vec3(1.12, 1., .86);
            float worn = smoothstep(.42, .7, b.r * .6 + d.g * .4); s.paint = mix(s.paint, s.paint * 1.9 + .012, worn * .55); s.rough = mix(s.rough * .8, .58, worn); // where people walked
            float scratch = smoothstep(.75, .95, cloud(vec2(uv.x * 26., uv.y * .35 + tint.g), 3.).b) * smoothstep(.5, .7, b.g); s.paint += scratch * .035; h -= scratch * .0006;
            float dust = smoothstep(.95, .5, shade) * .55 + smoothstep(.5, .7, a.b * .6 + b.b * .4) * .4; s.paint = mix(s.paint, vec3(.105, .095, .08) * (.6 + .6 * c.r), dust * .75); s.rough = mix(s.rough, .96, dust);
            float pool = a.r * .62 + b.g * .3 + (c.r - .5) * .05 + (tint.b - .5) * .55, damp = smoothstep(.5, .62, pool), wet = smoothstep(.6, .635, pool); s.paint *= mix(vec3(1), vec3(.34, .3, .26), damp); s.rough = mix(mix(s.rough, .36, damp), .045, wet); bump = 1. - .93 * wet; h *= 1. - wet; h += c.g * .0004 * (1. - wet);
        } else if (made == ${H.timber}) { s = get(4, uv, 1.); s.paint *= (.5 + .6 * tint.g) * vec3(1.05, .95, .84); s.rough = min(s.rough + .05, 1.); float d = cloud(P.xz + P.y, 1.7).r; s.paint *= .65 + .6 * d;
        } else if (made == ${H.trim}) { s = get(5, uv * down / 1.1, .91); float d = cloud(P.xz * .8 + P.y * 1.3, 1.3).r, e = cloud(P.xz + P.y, 6.).g; vec3 bare = vec3(.085, .055, .034); float gone = smoothstep(.03, .11, s.paint.r - s.paint.b); s.paint = mix(vec3(.19, .175, .135) * (.55 + s.paint.g * 5.), bare * (.4 + s.paint.r * 5.), gone) * (.45 + .8 * d) * mix(1., .6, smoothstep(.5, .7, e)); s.rough = mix(.5, .93, gone); s.paint *= mix(.45, 1., smoothstep(0., .5, P.y)) * (1. - .88 * tint.b); s.rough = mix(s.rough, .97, tint.b); /* blue: a groove, full of dirt */
        } else if (made == ${H.cloth} || made == ${H.sheet}) { // a woven one. sheet: thick, so no light comes through
            s = get(6, uv * down / .55, 1.82); float weave = dot(s.paint, vec3(.33)) * 2.3; vec4 a = cloud(uv, .6), b = cloud(uv + .4, 2.3), c = cloud(uv, 11.); s.paint = tint * tint * weave * (.62 + .5 * a.r); s.rough = .94; bump = 1.5;
            float old = smoothstep(.42, .66, a.g * .65 + b.r * .35), ring = smoothstep(.028, 0., abs(a.g * .65 + b.r * .35 - .47)); s.paint *= mix(vec3(1), vec3(.52, .36, .17), max(old * .75, ring * .3)); s.paint *= mix(1., .38, smoothstep(.5, .74, b.g * .7 + c.r * .3));
            if (made == ${H.sheet}) { float blood = smoothstep(.62, .67, a.a * .3 + cloud(uv + 9., .8).r * .55 + b.b * .1 + c.r * .1); s.paint = mix(s.paint, vec3(.045, .006, .004) * (.7 + .5 * c.r), blood * .93); s.rough = mix(s.rough, .62, blood); } else thin = s.paint * 0. + .4;
        } else if (made == ${H.rug}) { s = get(7, uv * down / .9, 1.11); vec2 q = uv; float edge = min(min(q.x, 2.3 - q.x), min(q.y, 1.5 - q.y)); float band = smoothstep(.008, 0., abs(edge - .17)) + smoothstep(.03, .02, abs(edge - .1)), fig = smoothstep(.02, -.02, abs(fract(q.x / .32) - .5) + abs(fract(q.y / .36) - .5) - .34) * step(.2, edge);
            vec3 dye = mix(vec3(.075, .016, .012), vec3(.11, .085, .045), clamp(band + fig * .7, 0., 1.)); s.paint = dye * (.35 + dot(s.paint, vec3(9.))) * (.45 + .9 * cloud(q, .8).r); s.paint *= mix(vec3(1), vec3(.3, .26, .2), smoothstep(.48, .66, cloud(q, .5).g)); s.rough = 1.; bump = 1.6;
        } else if (made == ${H.curl}) { s = get(0, uv * down / 1.6, .625); if (!gl_FrontFacing) { s.paint = vec3(.2, .175, .13) * (.6 + .6 * cloud(uv, 3.).r); s.tilt *= -.5; } thin = vec3(.12);
        } else if (made == ${H.rust}) { vec4 a = cloud(P.xz + P.y * .8, 3.), b = cloud(P.xy - P.z, 15.); float r = smoothstep(.38, .58, a.r * .6 + b.r * .4); s = Look(mix(vec3(.2, .19, .17), mix(vec3(.13, .045, .018), vec3(.05, .02, .012), b.g), r), mix(.34, .93, r), 1. - r, vec2(0)); h = r * .0005 + b.r * .0004;
        } else if (made == ${H.china}) { vec4 a = cloud(P.xz * 2., 3.), b = cloud(P.xz, 13.); float dirt = smoothstep(.36, .6, a.r * .6 + b.r * .4 + .12 * (1. - shade)); s = Look(mix(vec3(.42, .4, .34), vec3(.07, .042, .02) * (.5 + b.g), dirt), mix(.12, .8, dirt), 0., vec2(0)); h = dirt * .0012 * b.r;
        } else if (made == ${H.rubble}) { s = get(3, uv * 2., 2.); s.paint = mix(vec3(.2, .185, .155), s.paint, .5) * tint; s.rough = .97; h = cloud(uv, 9.).r * .003;
        } else if (made == ${H.wire}) { s = Look(tint * tint * (.5 + .7 * cloud(P.xz + P.y, 5.).r), .55, 0., vec2(0));
        } else if (made == ${H.wax}) { s = Look(vec3(.42, .36, .24) * (.6 + .5 * cloud(P.xy, 6.).r), .42, 0., vec2(0)); h = cloud(vec2(uv.x * 3., uv.y * .3), 3.).r * .003;
        } else if (made == ${H.slat}) { vec4 a = cloud(P.xz + P.y * 3., 1.7), b = cloud(uv, 9.); s = Look(mix(vec3(.24, .22, .17), vec3(.09, .06, .035), smoothstep(.4, .7, a.r * .6 + b.r * .4)), .52, 0., vec2(0)); s.paint = mix(s.paint, vec3(.1, .09, .075), smoothstep(.3, .9, n.y) * .6); thin = vec3(.05);
        } else if (made == ${H.bottle}) { float rim = pow(1. - abs(dot(n, see)), 2.); s = Look(tint * tint * (.12 + .5 * rim), .08 + .6 * smoothstep(.5, .7, cloud(P.xz + P.y, 4.).r), 0., vec2(0)); thin = tint * .3;
        } else if (made == ${H.art}) { s = get(20, uv, 1.); s.rough = .5; flipped = false; bump = 0.;
        } else if (made == ${H.screen}) { s = Look(vec3(.012, .014, .013), .16, 0., vec2(0));
        } else if (made == ${H.glass}) { // the night behind the dirty panes. uv: over the whole window
            vec4 a = cloud(uv, .8), b = cloud(uv, 3.7), c = cloud(vec2(uv.x * 2.2 + sin(uv.y * 5.) * .06, uv.y * .22), .9); float tree = smoothstep(.5, .56, c.r * .72 + b.r * .28 + (.45 - uv.y) * .35), dirt = smoothstep(.3, .75, a.g * .5 + b.g * .5) + smoothstep(.3, .0, uv.y) * .5;
            s = Look(vec3(.02) + dirt * .03, .12 + .6 * min(dirt, 1.), 0., vec2(0)); shine = NIGHT * mix(.06 + .05 * uv.y + .05 * a.r, .012, tree * .9) * (1. - .65 * min(dirt, 1.));
        } else if (made == ${H.bulb}) { float mid = max(dot(n, see), 0.); s = Look(vec3(.03), .06, 0., vec2(0)); shine = hue * first * (.35 + 5. * pow(mid, 3.)) / (.35 + .65 * max(first, .2));
        } else if (made == ${H.shot}) { // fire out of the gun, another one every time
            float r = length(uv), a = atan(uv.y, uv.x), n_ = textureLod(noise, vec2(a * .16 + fract(time * 3.7), r * .35 - time * 2.), 0.).r + .5 * textureLod(noise, uv * .4 + fract(time * 5.3), 0.).b, heat = (1. - r) * 1.5 - .9 + n_ * .9; if (heat < .12) discard; s = Look(vec3(0), 1., 0., vec2(0)); shine = mix(vec3(2.2, .55, .08), vec3(6., 4.6, 2.6), smoothstep(.15, .7, heat));
        } else { s = Look(vec3(0), 1., 0., vec2(0)); shine = mix(vec3(.35, .55, 1.6), vec3(3.6, 1.7, .5), smoothstep(.05, .35, uv.y)) * smoothstep(1.05, .4, uv.y) * (.85 + .15 * sin(time * 17.)); }
        // The small bumps of the picture, and the big ones that were worked out here
        if (dot(s.tilt, s.tilt) > 1e-5 && bump > 0.) { vec2 fx = flipped ? X * down : X, fy = flipped ? Y * down : Y; vec3 a = cross(py, n), b = cross(n, px), t = a * fx.x + b * fy.x, q = a * fx.y + b * fy.y; float k = inversesqrt(max(max(dot(t, t), dot(q, q)), 1e-12)); s.tilt *= bump; n = normalize(t * k * s.tilt.x - q * k * s.tilt.y + n * sqrt(max(1. - dot(s.tilt, s.tilt) * .8, .1))); }
        if (h != 0. && away < 9.) { vec3 r = cross(py, flat_), q = cross(flat_, px); float d = dot(px, r); n = normalize(abs(d) * n - sign(d) * (dFdx(h) * r + dFdy(h) * q)); }
        s.rough = clamp(s.rough, .045, 1.); lampWay = lit; lead = made == ${H.bulb} ? 0. : first;
        s.rough = max(s.rough, s.metal * .8 * smoothstep(1.5, 7., away)); // thin metal far away must not sparkle
        vec3 seen = min(lights(P, n, flat_, see, away, s, shade, 0., thin), 5. - 4.3 * smoothstep(3., 9., away)) + shine; // no single dots that burn
        if (bounce.w > 0.) { vec3 f0 = mix(vec3(.04), s.paint, s.metal), a = vec3(0), b = vec3(0), r = reflect(-see, n); shineOn(n, see, bounce.xyz, vec3(.95, .97, 1.) * bounce.w, f0, max(s.rough, .3), a, b); a += bounce.w * (.16 + .16 * n.y); b += f0 * bounce.w * (.12 + .9 * smoothstep(-.1, .9, dot(r, bounce.xyz)) * (1.1 - s.rough)); seen += (s.paint * (1. - s.metal) * a + b) * shade; }
        if (moonHue.b > .001 && s.rough < .3) { vec3 r = reflect(-see, n); vec4 a = moonView * vec4(P, 1), b = moonView * vec4(r, 0); float t = (-1. - a.z) / b.z; vec3 q = P + r * t; vec2 w = (moonView * vec4(q, 1)).xy; if (t > 0. && max(abs(w.x), abs(w.y)) < 1.) seen += moonHue * .07 * (.04 + .96 * pow(1. - max(dot(n, see), 0.), 5.)) * smoothstep(.3, .05, s.rough) * (.5 + .5 * sin(w.y * 48.)) * 2.; } // the window in a puddle
        colour = vec4(mist(seen, away), 1); }`;

/* The pack: a list of what is in it, and then everything in one piece */
export async function openPack(url) {
    const answer = await fetch(url, { credentials: 'same-origin' });
    if (!answer.ok) throw new Error(`The pack answered ${answer.status}`);
    const bytes = await answer.arrayBuffer();
    const long = new DataView(bytes).getUint32(0, true);
    const { files, ...rest } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, long)));
    const start = 4 + long + ((4 - (long % 4)) % 4);
    return { ...rest, file: (name) => { const one = files[name]; if (!one) throw new Error(`Not in the pack: ${name}`); return new Uint8Array(bytes, start + one[0], one[1]); } };
}

/* A shape from the pack, as models.js packs its own. From makes the box that its small numbers stand for. */
function unpack(pack, name) {
    const { lo, hi, uv: [ulo, uhi], lods, file = 'models' } = pack.models[name];
    return lods.map(({ from, points, faces, looks = [[name, points]] }) => { // looks: its pictures, and up to which point each of them is used
        const all = pack.file(file);
        const view = new DataView(all.buffer, all.byteOffset + from);
        const bytes = new ArrayBuffer(points * STRIDE);
        const [floats, small, large] = [new Float32Array(bytes), new Int8Array(bytes), new Uint8Array(bytes)];
        for (let i = 0, k = 0; i < points; i++) {
            const at = i * 14;
            while (i >= looks[k][1]) k++;
            for (let r = 0; r < 3; r++) { floats[i * 8 + r] = lo[r] + (view.getUint16(at + r * 2, true) / 65535) * (hi[r] - lo[r]); small[i * STRIDE + 12 + r] = view.getInt8(at + 6 + r); }
            small[i * STRIDE + 15] = view.getUint8(at + 9) || 127; // how much light gets there
            for (let r = 0; r < 2; r++) floats[i * 8 + 4 + r] = ulo + (view.getUint16(at + 10 + r * 2, true) / 65535) * (uhi - ulo);
            large.set([255, 255, 255, LAYERS.indexOf(looks[k][0])], i * STRIDE + 24);
        }
        const start = points * 14 + ((points * 14) % 4);
        return { bytes, faces: Uint32Array.from({ length: faces }, (_, i) => view.getUint16(start + i * 2, true)), count: faces };
    });
}

export async function makeReal(engine, pack, { program, torch, noise, small = false }) {
    const { gl } = engine;
    const size = small ? 512 : 1024;
    const anis = gl.getExtension('EXT_texture_filter_anisotropic');
    const store = (layers, wide) => {
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, made);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(wide) + 1, gl.RGBA8, wide, wide, layers);
        for (const [name, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.REPEAT], ['WRAP_T', gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${name}`], value);
        if (anis) gl.texParameteri(gl.TEXTURE_2D_ARRAY, anis.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 4);
        return made;
    };
    // The chip itself puts the pictures together: colour and roughness, and the bumps and the metal
    const join = program(`#version 300 es
        layout(location = 0) in vec2 at; out vec2 here; void main() { here = at * .5 + .5; gl_Position = vec4(at, 0, 1); }`, `#version 300 es
        precision highp float; in vec2 here; uniform sampler2D a, d; uniform int what; out vec4 colour;
        float part(vec2 from) { return textureLod(d, (clamp(here, .001, .999) + from) * .5, 0.).r; }
        void main() { colour = what == 0 ? vec4(textureLod(a, here, 0.).rgb, part(vec2(0, 1))) : vec4(part(vec2(0)), part(vec2(1, 0)), part(vec2(1)), 1); }`);
    engine.check();
    const corner = gl.createVertexArray();
    gl.bindVertexArray(corner);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    const frame = gl.createFramebuffer();
    /* names: what lies in which layer. Gives back the two stacks of pictures. */
    async function stack(names, wide) {
        const [looks, feels] = [store(names.length, wide), store(names.length, wide)];
        const picture = (name) => createImageBitmap(new Blob([pack.file(name)], { type: 'image/webp' }));
        await Promise.all(names.map(async (name, layer) => {
            const pair = await Promise.all([picture(`${name}.a`), picture(`${name}.d`)]);
            const made = pair.map((one) => {
                const t = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, t);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, one);
                gl.generateMipmap(gl.TEXTURE_2D);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
                for (const side of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${side}`], gl.CLAMP_TO_EDGE);
                one.close();
                return t;
            });
            gl.useProgram(join.made);
            gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
            gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
            gl.viewport(0, 0, wide, wide);
            gl.bindVertexArray(corner);
            made.forEach((one, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, one); });
            gl.uniform1i(join.at.a, 0); gl.uniform1i(join.at.d, 1);
            [looks, feels].forEach((to, i) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, to, 0, layer); gl.uniform1i(join.at.what, i); gl.drawArrays(gl.TRIANGLES, 0, 3); });
            gl.bindVertexArray(null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.activeTexture(gl.TEXTURE0);
            made.forEach((one) => gl.deleteTexture(one));
        }));
        for (const one of [looks, feels]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, one); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
        return [looks, feels];
    }
    const [looks, feels] = await stack(LAYERS, size);
    const props = Object.fromEntries(Object.keys(pack.models).map((name) => { const [near, far] = unpack(pack, name).map((one) => engine.upload(one)); return [name, Object.assign(near, { real: true, rough: far, box: pack.models[name] })]; }));

    const dark = (wide) => {
        const map = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, map);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, wide, wide);
        for (const [name, value] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
        const to = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, to);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { map, frame: to, size: wide };
    };
    /* noise: the clouds of the engine. Everything is painted now, so that nothing has to be worked out while you walk. */
    const tiles = (noise) => {
        const paint = program(`#version 300 es
            layout(location = 0) in vec2 at; out vec2 here; void main() { here = at * .5 + .5; gl_Position = vec4(at, 0, 1); }`, BAKE);
        engine.check();
        const many = TILES.wall + TILES.floor + TILES.ceiling;
        const [a, b] = [store(many, size), store(many, size)];
        for (const one of [a, b]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, one); for (const side of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_WRAP_${side}`], gl.CLAMP_TO_EDGE); }
        gl.useProgram(paint.made);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, looks);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, feels);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noise);
        ['noise', 'looks', 'feels'].forEach((name, i) => gl.uniform1i(paint.at[name], i));
        gl.uniform1f(paint.at.dot_, 3 / size);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, size, size);
        gl.bindVertexArray(corner);
        for (let k = 0; k < many; k++) {
            [a, b].forEach((one, i) => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, one, 0, k));
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
            gl.uniform1i(paint.at.made, k);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, null, 0, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        for (const unit of [gl.TEXTURE1, gl.TEXTURE2]) { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); }
        gl.activeTexture(gl.TEXTURE0);
        for (const one of [a, b]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, one); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
        gl.deleteProgram(paint.made);
        return [a, b];
    };
    return { pack, looks, feels, props, stack, tiles: tiles(noise), vertex: VERTEX, room: program(VERTEX, FRAGMENT(torch), '#define HOUSE'), tile: program(VERTEX, TILE(torch), '#define HOUSE'), bulb: dark(small ? 512 : 1024), moon: dark(small ? 512 : 1024) };
}
