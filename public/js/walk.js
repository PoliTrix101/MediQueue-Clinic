/* The clinic as a place to walk through. pov.js loads this file after the first picture is there.
   Blender made the shapes and calculated their light (design/login-scene/walk.py), and WebGL draws them live.
   The medicines in the storage room come from store.js. Metres: x goes right, y goes into the clinic and z goes up. */

let [HAZE, ENV, SHADE, SKIN, LIGHT] = ['', '', '', '', '']; // pieces of shaders from shine.js and town.js

const CHAIR = '5.05, 2.12'; // where the chair of the nurse stands at first, as in things.js
const SEEN = 118; // the picture of the sky goes from the top to this many degrees below it
const RAD = Math.PI / 180;

/* What all shaders share: the picture of the sky, what shiny things reflect, noise, and the colours of the renders */
const HEAD = () => `#version 300 es
    precision highp float; precision highp sampler3D;
    uniform sampler2D far, map, mirrors, grain; uniform sampler3D tones;
    uniform vec3 eye, inner; uniform float time, top;
    out vec4 colour;

    vec2 around(vec3 way) { return vec2(atan(way.x, way.y) / 6.28318531 + .5, acos(clamp(way.z, -1., 1.)) / 3.14159265); }
    vec3 sky(vec3 way) { vec2 at = around(way); return textureLod(far, vec2(at.x, min(at.y * 180. / ${SEEN}., .998)), 0.).rgb; }
    vec3 tone(vec3 light) {
        vec3 at = clamp((log2(max(light, 1e-4)) + 10.) / 16., 0., 1.);
        return textureLod(tones, at * (31. / 32.) + .5 / 32., 0.).rgb + (texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).a - .5) / 255.;
    }
    bool within(vec3 at) { return at.x > -.1 && at.x < 12.6 && at.y > -.2 && at.y < 3.1; }
    vec3 stored(vec3 at, vec3 way, float rough) { // the storage room is small and simple: two lamps, the ceiling, the shelves and the floor
        vec3 wall = (mix(vec3(9.5, .06, 0), vec3(12.44, 3.02, 2.7), step(0., way)) - at) / way;
        float far_ = max(min(min(wall.x, wall.y), wall.z), 0.), soft = .02 + rough * (.1 + far_ * .4);
        vec3 hit = at + way * far_;
        vec3 seen = inner * mix(vec3(.62, .70, .92), vec3(.80, .86, 1.), smoothstep(.0, 2.6, hit.z));
        float lamp = max(min(abs(hit.x - 10.45), abs(hit.x - 11.5)) - .15, abs(hit.y - 1.55) - .6);
        return seen + inner * vec3(6.4, 6., 5.3) * smoothstep(soft, -soft, lamp) * smoothstep(2.6, 2.69, hit.z);
    }
    vec3 mirror(vec3 at, vec3 way, float rough) {
        if (at.x > 9.46 && within(at)) return stored(at, way, rough);
        bool room = within(at);
        if (room && way.y > -.2) { // the walls are near, so the place counts too
            vec3 wall = (mix(vec3(0, -3, 0), vec3(9.4, 3.03, 2.7), step(0., way)) - at) / way;
            way = at + way * max(min(min(wall.x, wall.y), wall.z), 0.) - vec3(2, 1.75, 1.35);
        }
        vec2 spot = around(normalize(way));
        vec3 seen = textureLod(mirrors, vec2(spot.x, (clamp(spot.y, .03, .97) + (room ? 0. : 1.)) * .5), rough * 6.).rgb;
        return (exp2(seen * 9.0028) - 1.) / 32.;
    }
    vec3 shiny(vec3 light, vec3 at, vec3 normal, vec2 shine, float open) { // open: how much light comes here
        vec3 way = normalize(at - eye);
        if (dot(way, normal) > 0.) normal = -normal;
        float flat_ = shine.x * .6375, edge = pow(1. + dot(way, normal), 5.);
        float part = flat_ + (max(1. - shine.y, flat_) - flat_) * edge * step(.001, shine.x);
        return light + mirror(at, reflect(way, normal), shine.y) * part * clamp(open, 0., 1.);
    }${HAZE}`;
const TOOLS = `
    vec3 facing(vec2 way) {
        way = way * 2.0078431 - 1.0039216;
        vec3 n = vec3(way, 1. - abs(way.x) - abs(way.y));
        if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.);
        return normalize(n);
    }
    vec3 bright(vec4 light) { return light.rgb * exp2(floor(light.a * 255. + .5) - 128.); }`;

/* The wind, the same as WIND.at in pov.js. waves: the gusts. wind: where they blow, and how many seconds they need for a metre. */
const GUST = `
    uniform vec3 waves[4], wind; uniform float blows;
    float gust(vec2 spot) {
        float sum = 0., when = time - dot(spot, wind.xy) * wind.z;
        for (int i = 0; i < 4; i++) sum += waves[i].x * sin(waves[i].y * when + waves[i].z);
        return pow(max(.5 + .43 * sum, 0.), 1.6) * blows;
    }`;
const SOLID = `#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec2 way; layout(location = 2) in vec2 gloss; layout(location = 3) in uvec2 bone; layout(location = 4) in vec4 lit; layout(location = 5) in vec2 cloth;
        uniform mat4 clip, home, bones[11]; uniform vec3 low, size, now[6], then[6]; uniform float people, moves, time;
        uniform vec3 extra; // how much more light comes to something that you moved
        uniform vec4 sway; uniform vec3 hub; uniform ivec2 leaf; uniform float flowers; // the plant: how far it bends at its top, how tall it is, and its kind (0 hedge, 1 tree, 2 palm). leaf: how many points a leaf has, and all leaves. The first ones can be flowers.
        out vec3 light, at, normal, iris; out vec2 shine, weave, pane; out vec4 card; flat out ivec2 made; // made: what it is made of, and which window it is. pane: where on its glass. // where on a leaf: across, along, a number of its own, and 0 twig, 1 flower, 2 palm
        const int PARENT[11] = int[11](0, 0, 1, 1, 0, 0, 5, 6, 0, 8, 9);
        ${TOOLS}
        ${GUST}
        void blow() { // the trunk bends, the branches swing on it, and every leaf flutters on its own
            vec3 root = home[3].xyz, q = at - root, way = vec3(wind.xy, 0);
            float big = length(home[0].xyz), force = gust(at.xy), some = fract(root.x * .37 + root.y * .73) * 6.28, tall = sway.z;
            vec3 go = vec3(0); float leafy = .1;
            if (sway.w < .5) { // a hedge is stiff, so only its top moves. The next one goes on where it ends, so the place counts.
                float loose = smoothstep(.35, 1.1, q.z);
                go = (way * force * .05 + (.004 + .014 * force) * vec3(sin(time * 5.3 + at.x * 2.1), sin(time * 4.7 + at.x * 1.7 + 2.), 0)) * loose;
            } else if (sway.w < 1.5) {
                float loose = smoothstep(.12, 1., length(vec3(q.xy, max(q.z - tall * .62, 0.))) / (tall * .5));
                vec3 swing = vec3(sin(time * 5.1 + dot(q, vec3(1.7, .9, 1.1)) + some), sin(time * 4.3 + dot(q, vec3(-.8, 1.6, 1.3)) + some * 2.), .7 * sin(time * 5.9 + dot(q, vec3(1.2, -1.5, .9)) + some * 3.));
                go = (way * force * .2 + swing * (.006 + .055 * force)) * loose * big;
                leafy = .24 * big;
            } else {
                vec3 d = at - hub; float deep = clamp(-d.z / tall, 0., 1.);
                vec2 off = d.xy - (root - hub).xy * deep; // from the trunk
                float loose = pow(clamp((length(off) - .14 * big) / (1.05 * big), 0., 1.3), 1.5), a = atan(d.y, d.x);
                vec2 out_ = off / max(length(off), .001);
                float down = sin(time * 3.7 + a * 2. + some) + .4 * sin(time * 6.1 + a * 5. + some * 2.), aside = sin(time * 3.1 + a * 3. + some * 2.);
                go = way * force * .42 + vec3(0, 0, (.03 + .13 * force) * down + .16 * force * dot(out_, wind.xy)) + vec3(-out_.y, out_.x, 0) * aside * (.02 + .10 * force);
                go *= loose * big;
                leafy = .22 * big;
            }
            float high = clamp(q.z / tall, 0., 1.2);
            vec2 bend = sway.xy * pow(high, 1.7);
            go += vec3(bend, -.6 * dot(bend, bend) / max(q.z, 1.));
            if (gl_VertexID < leaf.y) {
                int one = gl_VertexID / leaf.x, corner = gl_VertexID % leaf.x;
                float r = fract(float(one) * .61803399), s = fract(float(one) * .75487767);
                float flap = sin(time * (8. + 6. * r) + s * 6.28) + .5 * sin(time * (15. + 7. * s) + r * 6.28), roll = sin(time * (10. + 5. * s) + r * 6.28);
                float tip = leaf.x == 4 ? (corner == 1 || corner == 2 ? 1. : 0.) : corner < 2 ? 0. : corner < 4 ? .45 : 1.;
                float edge = leaf.x == 4 ? (corner < 2 ? .5 : -.5) : 0., much = .06 * blows + force;
                go += (normal * (flap * tip * .32 + roll * edge * .34) * much + way * force * tip * .35) * leafy;
                card = leaf.x == 4 ? vec4(edge + .5, tip, r, float(one) < flowers ? 1. : 0.) : vec4(corner == 4 ? .5 : float(corner & 1), tip, r, 2);
                normal = normalize(normal + way * (flap * .35 + roll * .2) * much);
                light *= 1. + .26 * roll * much; // it turns to the light and away from it, so you see a gust run through the leaves
            }
            at += go;
        }
        vec3 six(vec3 cube[6], vec3 n) { vec3 s = n * n; return cube[n.x > 0. ? 0 : 1] * s.x + cube[n.y > 0. ? 2 : 3] * s.y + cube[n.z > 0. ? 4 : 5] * s.z; }
        void main() {
            vec3 p = low + size * point, n = facing(way);
            card = vec4(0);
            iris = vec3(0); light = bright(lit) * extra; shine = gloss; weave = vec2(cloth.x, (cloth.y * 2. - 1.) / .019); pane = cloth; made = people == 0. ? ivec2(bone) : ivec2(0);
            if (made.x == 10) { card = vec4(p - vec3(-1.62, 1.15, -.08), 1); made = ivec2(0); } // the palm at the clinic (clinic.py) gets its bark too
            if (people == 0. && (made.x & 31) > 6 && (made.x & 31) < 9) weave = vec2(0);
            if (people > 0.) {
                int one = int(bone.x); float share = float(bone.y) / 255.;
                if (one == 2 || one == 3) iris = n;
                vec3 before = n;
                p = mix((bones[PARENT[one]] * vec4(p, 1)).xyz, (bones[one] * vec4(p, 1)).xyz, share);
                n = normalize(mix(mat3(bones[PARENT[one]]) * n, mat3(bones[one]) * n, share));
                if (moves > 0.) light *= clamp(six(now, mat3(home) * n) / max(six(then, before), .001), .25, 3.);
            }
            at = (home * vec4(p, 1)).xyz;
            normal = normalize(mat3(home) * n);
            if (people < 0.) {
                light *= 1.35; // leaves let light through on both sides
                if (gl_VertexID >= leaf.y) { // wood. card is here where on the plant it is, as if there was no wind, and 1 for the trunk of a palm or -1 for a tree.
                    float big = length(home[0].xyz);
                    vec3 q = (at - home[3].xyz) / big, crown = (hub - home[3].xyz) / big;
                    card = vec4(q, sway.w < .5 ? 0. : sway.w < 1.5 ? -1. : q.z < crown.z - .17 && length(q.xy - crown.xy * q.z / crown.z) < .32 ? 1. : 0.);
                }
                blow();
            }
            gl_Position = clip * vec4(at, 1);
        }`;

/* The sky, with the same numbers as dome.py: its colours from the horizon up, by height in degrees (at sunset the side of the sun has its own),
   where the sun or the moon is, and the light around it (how wide, how strong, and its colour). */
const DAY = [[0, 0xeaf8ff], [5, 0xbfe3ff], [14, 0x84c3ff], [32, 0x4a8df3], [60, 0x2261dd], [90, 0x1440b0]];
const NIGHT = [[0, 0x4a70cc], [7, 0x2f53b2], [20, 0x1c3787], [48, 0x101f5c], [90, 0x060b2b], [91, 0x060b2b]];
const SKIES = {
    day: { stops: [DAY, DAY], light: [-145.8, 36], rings: [[26, 0.40, 1, 0.97, 0.86], [9, 0.55, 1, 0.97, 0.84], [4.2, 0.8, 1, 0.98, 0.88]], stars: 0 },
    dusk: { stops: [[[0, 0xffc27a], [5, 0xff9c74], [13, 0xf0648c], [28, 0x8f459c], [50, 0x3b3196], [90, 0x171c5e]], [[0, 0xcf7aa0], [7, 0xa3559c], [20, 0x66409a], [42, 0x3b3196], [90, 0x171c5e], [91, 0x171c5e]]],
        light: [142, 38], rings: [[20, 0.10, 0.72, 0.82, 1], [6.5, 0.17, 0.72, 0.82, 1], [1, 0, 1, 1, 1]], stars: 16 },
    night: { stops: [NIGHT, NIGHT], light: [-103.8, 33.3], rings: [[20, 0.20, 0.72, 0.82, 1], [6.5, 0.34, 0.72, 0.82, 1], [1, 0, 1, 1, 1]], stars: 4 },
};
/* The clouds: direction in degrees (0 is the sea, 90 is right), height, how wide, which picture, and -1 for mirrored. The last one is the plane. */
const CLOUDS = [[-104, 13, 30, 1, 1], [-133, 24, 38, 0, -1], [-171, 13, 30, 1, -1], [163, 27, 44, 0, 1], [127, 12, 27, 1, 1], [96, 23, 34, 0, -1], [-76, 25, 32, 0, 1],
    [-40, 11, 20, 1, -1], [-14, 13, 22, 0, 1], [14, 10, 18, 1, 1], [49, 12, 24, 0, -1], [-150, 45, 40, 1, 1], [110, 46, 44, 1, -1], [-62, 17, 7, 2, 1]];
const SHAPES = [291 / 560, 250 / 480, 118 / 256]; // how high each picture is when it is 1 wide

/* The ground of the college, drawn on its lawn: roads of asphalt with their lines, concrete, the field, the track, and where grass, earth and
   gravel meet. The numbers come from campus.py and street.py. */
const TARRED = [0, 2, 3, 4, 5]; // which roads are asphalt. The others are concrete.
const campusGround = ({ roads, paved, field, manholes = [], puddles = [], crossing = [-60, 3.2], oval: [cx, cy, long, outer, lanes, lane] }) => {
    const f = (value) => Number(value).toFixed(3);
    const list = (rows, from, to) => rows.map((row) => `vec${to - from}(${row.slice(from, to).map(f)})`);
    return `
        const vec4 ROADS[${roads.length}] = vec4[](${list(roads, 0, 4)});
        const vec2 KINDS[${roads.length}] = vec2[](${roads.map((row, i) => `vec2(${f(row[4])}, ${TARRED.includes(i) ? '1.' : '0.'})`)}); // half as wide as it is, and whether it is asphalt
        const vec4 PAVED = vec4(${paved.map(f)}), FIELD = vec4(${field.map(f)});
        const vec2 HOLES[${Math.max(manholes.length, 1)}] = vec2[](${manholes.length ? list(manholes, 0, 2) : 'vec2(999)'});
        const vec3 POOLS[${Math.max(puddles.length, 1)}] = vec3[](${puddles.length ? list(puddles, 0, 3) : 'vec3(999)'});
        uniform sampler2D splat; uniform vec4 spread; // how much earth, gravel and trodden grass lies there, from above
        float block(vec2 p, vec4 b, float r) { vec2 d = abs(p - (b.xy + b.zw) * .5) - (b.zw - b.xy) * .5 + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
        /* One material seen from above: its colour (1 is unchanged) with the light on its bumps, and how high it is. Near you there is a second look at it, larger, so that it does not repeat. */
        vec2 gx, gy;
        vec4 layer(vec2 p, float many, float which, float deep, float close_, inout float rough) {
            vec4 look = textureGrad(skins, vec3(p * many, which), gx * many, gy * many); vec3 paint = look.rgb * 2.; rough = .75;
            if (close_ > .01) {
                vec4 relief = textureGrad(reliefs, vec3(p * many, which), gx * many, gy * many); vec2 lean = (relief.rg - .5) * 2. * deep;
                vec3 key = normalize(toSun * .8 + vec3(-.25, -.35, .9)), bent = normalize(vec3(-lean, 1)); rough = mix(rough, relief.b, close_);
                paint *= mix(vec3(1), mix(vec3(1), textureLod(skins, vec3(p.yx * many * .23 + .37, which), log2(foot * many * 118.)).rgb * 2., .4) * clamp(1. + 1.2 * (dot(bent, key) - key.z), .45, 1.7) * mix(1., relief.a, .7), close_);
            }
            return vec4(paint, look.a);
        }
        vec3 campus(vec2 p, vec3 grass, float stain, float fine, inout float lawn, inout vec2 gloss, inout float wet) {
            gx = dFdx(p); gy = dFdy(p);
            float soft = abs(gx.x) + abs(gy.x) + abs(gx.y) + abs(gy.y) + .004, tar = 1e3, stone_ = block(p, PAVED, .3), first = 1e3, second = 1e3; vec3 on_ = vec3(0); // tar, stone_: how far it is to asphalt and to concrete
            for (int i = 0; i < ${roads.length}; i++) {
                vec2 a = p - ROADS[i].xy, b = ROADS[i].zw - ROADS[i].xy; float long_ = length(b), t = clamp(dot(a, b) / (long_ * long_), 0., 1.);
                float one = length(a - b * t) - KINDS[i].x;
                if (KINDS[i].y > .5) {
                    float h = max(2.4 - abs(tar - one), 0.); tar = min(tar, one) - h * h / 9.6; // corners are round
                    if (one < first) { second = first; first = one; on_ = vec3(t * long_, (a.x * b.y - a.y * b.x) / long_, KINDS[i].x); } else second = min(second, one);
                } else { float h = max(1.6 - abs(stone_ - one), 0.); stone_ = min(stone_, one) - h * h / 6.4; }
            }
            vec2 q = p - vec2(${f(cx)}, ${f(cy)}); // the track
            float r = length(vec2(q.x, max(abs(q.y) - ${f(long)}, 0.))), in_ = ${f(outer - lanes * lane)}, t = r - in_;
            float rough = cloud(p, .31).r, slow = cloud(p + 15.4, .013).g, r_, close_ = smoothstep(.075, .03, foot);
            float on = smoothstep(soft, -soft, stone_), gutter_ = smoothstep(soft, -soft, tar - .26), black = smoothstep(soft, -soft, tar);
            bool track = r < ${f(outer)} + soft, soil = track ? t < -.2 : max(on, gutter_) < .999, solid_ = !track && black < .999 && max(on, gutter_) > 0.;
            vec3 paint = grass, earth = vec3(0); vec4 dust = vec4(1, 1, 1, .5); lawn = 1.;

            // Grass, earth and gravel: the picture says how much of each, and whoever is higher there wins, so their borders are never straight
            if (soil) {
                dust = layer(p, .42, 6., 1.1, close_, r_);
                earth = mix(hex(0x9a8560), hex(0xc9b78c), .25 + .4 * fine + .5 * (stain - .5)) * dust.rgb;
                if (!track) {
                    vec4 how = textureLod(splat, (p - spread.xy) / spread.zw, max(log2(foot * 6.8), 0.));
                    float open = smoothstep(.5, -1.3, block(p, FIELD, 3.) + (rough - .5) * 2.4) * smoothstep(.62, .40, slow * .62 + rough * .38);
                    float bare_ = smoothstep(.30, .72, max(how.r, open * .92) + (dust.a - .5) * .40 + (rough - .5) * .30 + (fine - .5) * .25);
                    paint = mix(grass * mix(vec3(1), vec3(1.16, 1.02, .68), how.b), earth, bare_); lawn = 1. - bare_;
                    if (how.g > .15) {
                        vec4 pebbles = layer(p, .62, 5., 1.6, close_, r_); float rocky = smoothstep(.40, .62, how.g + (pebbles.a - .5) * .55);
                        paint = mix(paint, hex(0xb0aa9c) * pebbles.rgb, rocky); lawn *= 1. - rocky;
                    }
                }
            }

            // Concrete in large slabs, with a lighter kerb, and the gutters of the roads
            if (solid_) {
                vec2 slab = abs(fract(p / 4.5) - .5) * 4.5; float joint = smoothstep(2.225 - soft, 2.235, max(slab.x, slab.y)) * min(1., .05 / soft), r1;
                vec4 cast_ = layer(p, .30, 0., .9, close_, r1);
                vec3 stone = mix(hex(0xa9a598), hex(0xc9c5b8), .5 + .9 * (stain - .5)) * cast_.rgb * mix(.88, 1.08, texelFetch(grain, ivec2(floor(p / 4.5)) & 255, 0).a) * mix(1., .6, joint);
                stone = mix(stone, hex(0xdedbd0) * mix(vec3(1), cast_.rgb, .5), smoothstep(-.2 - soft, -.2 + soft, stone_) * step(.5, on));
                paint = mix(paint, stone, on); gloss = mix(gloss, vec2(.03, .75), on);
                paint = mix(paint, hex(0xbdb9ac) * cast_.rgb * mix(1., .6, smoothstep(.03, .0, abs(fract(on_.x / 1.5) - .5) * 1.5)), gutter_);
            }
            lawn *= 1. - smoothstep(.12, .0, min(stone_, tar - .28));

            if (black > 0. && !track) { // asphalt
                float r2; vec4 tarry = layer(p, .55, 4., .9, close_, r2); float worn = smoothstep(.40, .62, cloud(p, .37).g * .6 + tarry.a * .5), side = abs(on_.y);
                vec3 road = mix(hex(0x7d7c7b), hex(0x98948c), smoothstep(.35, .7, slow * .6 + rough * .4)) * mix(vec3(.85), tarry.rgb, .8);
                road *= mix(1., .90, smoothstep(.55, .2, abs(side - on_.z * .5) - .42)); // where the wheels run
                vec2 cell = floor(p / 7.), d = abs(fract(p / 7.) - .5) * 7.; float chance_ = texelFetch(grain, ivec2(cell) & 255, 0).a; vec2 half_ = vec2(.7 + 1.6 * fract(chance_ * 7.), .5 + 1.3 * fract(chance_ * 13.)); // somebody repaired it there
                road *= mix(1., .80, step(.84, chance_) * smoothstep(.03, -.03, max(d.x - half_.x, d.y - half_.y)));
                if (close_ > .01) { float crack = smoothstep(.0065, .002, abs(cloud(p, .047).r - .5)) + smoothstep(.005, .001, abs(cloud(p.yx + 3.6, .083).g - .47)); road *= 1. - .45 * min(crack, 1.) * close_ * smoothstep(.45, .6, slow + rough * .2); }
                road *= 1. - .26 * smoothstep(.62, .78, cloud(p + 2.9, .21).r) * smoothstep(1.4, .4, abs(side - on_.z * .5)); // oil

                float free = smoothstep(.5, .9, second), line = 0., thin = min(1., .10 / soft), z = p.y - ${f(crossing[0])}; bool main_ = abs(p.x - 5.5) < 3.4 && p.y < -14. && p.y > -148.; // no lines where roads meet
                bool walks = main_ && abs(z) < 4.6;
                if (!walks) line = max(smoothstep(.06 + soft, .06, side) * step(fract(on_.x / 5.), .46), smoothstep(.05 + soft, .05, abs(side - on_.z + .38))) * thin * free;
                else if (abs(z) < ${f(crossing[1] / 2)}) line = smoothstep(.25 + soft, .25, abs(fract(p.x - 5.5 + .25) - .5)) * step(abs(p.x - 5.5), 3.25);
                else line = smoothstep(.17 + soft, .17, abs(z - (p.x < 5.5 ? 2.75 : -2.75))) * step(.12, abs(p.x - 5.5)) * step(abs(p.x - 5.5), 3.2);
                road = mix(road, hex(0xe9e6da) * mix(.75, 1.05, tarry.a), line * mix(.95, .30, worn));
                gloss = mix(gloss, vec2(.035, .45 + .5 * r2), black);
                paint = mix(paint, road, black);
            }
            if (${manholes.length ? 'black > .5' : 'false'}) {
                vec2 hole = vec2(9); for (int i = 0; i < ${Math.max(manholes.length, 1)}; i++) { vec2 one = p - HOLES[i]; if (dot(one, one) < dot(hole, hole)) hole = one; }
                float far_ = length(hole);
                if (far_ < .6) {
                    float bars = smoothstep(.25, .35, abs(fract(hole.x * 7.) - .5)) * smoothstep(.25, .35, abs(fract(hole.y * 7.) - .5));
                    vec3 iron = mix(hex(0x3b3a38), hex(0x6b655c), bars) * mix(1., .35, smoothstep(.014, .0, abs(far_ - .31)));
                    paint = mix(mix(paint, hex(0x8b887f), smoothstep(.46 + soft, .46, far_)), iron, smoothstep(.36 + soft, .36, far_)); gloss = mix(gloss, vec2(.25, .5), smoothstep(.36, .35, far_));
                }
            }

            if (track) { // the track with its lanes, and the bare ground inside
                float r3; vec3 crumbs = layer(p, 1.3, 4., .7, close_, r3).rgb;
                vec3 red = mix(hex(0xa84434), hex(0xc05a45), fine * .5 + stain * .5) * mix(vec3(1), crumbs, .6);
                float each = abs(fract(t / ${f(lane)} + .5) - .5) * ${f(lane)}, line = smoothstep(.035 + soft, .035, each) * min(1., .1 / soft);
                float start = smoothstep(.05 + soft, .05, abs(abs(q.y) - ${f(long)})) * step(0., q.x); // where the runners start
                red = mix(red, hex(0xf3efe6), max(line, start * min(1., .1 / soft)) * .9);
                paint = red; lawn = 0.; gloss = vec2(.02, .85);
                vec3 gutter = hex(0x8f9290) * mix(1., .45, step(.5, fract((abs(q.y) < ${f(long)} ? q.y : atan(q.x, abs(q.y) - ${f(long)}) * in_) * 5.)) * smoothstep(.12, .04, soft));
                paint = mix(paint, gutter, smoothstep(soft, 0., t + .03));
                float bare = smoothstep(.33, .52, slow * .45 + rough * .55 + (dust.a - .5) * .15), ground_ = smoothstep(-.34, -.34 - soft, t);
                paint = mix(paint, mix(grass, earth * 1.06, bare), ground_);
                lawn = ground_ * (1. - bare); gloss = mix(gloss, vec2(0, 1), ground_);
            }

            // Water that stays where the road is a little lower. Around it the ground is still dark.
            if (${puddles.length ? '!track' : 'false'}) {
                vec3 pool = vec3(9, 9, 0); for (int i = 0; i < ${Math.max(puddles.length, 1)}; i++) { vec2 one = p - POOLS[i].xy; if (dot(one, one) < dot(pool.xy, pool.xy)) pool = vec3(one, POOLS[i].z); }
                if (abs(pool.x) < 3.4 && abs(pool.y) < 3.8) {
                    float deep = pool.z - length(pool.xy * vec2(1.25, .8)) + (cloud(p, .16).r - .5) * 1.9 + (rough - .5) * .5;
                    paint *= mix(1., .55, smoothstep(-.45, .05, deep)); gloss = mix(gloss, vec2(.06, .30), smoothstep(-.4, .0, deep));
                    wet = smoothstep(.02, .14, deep);
                }
            }
            return paint;
        }`;
};

/* Where earth and gravel show through the grass: along roads and walls, under trees, and where people take a short way. Drawn once, from above. */
const splatOf = ({ roads, paved, buildings = [] }, trees) => {
    const f = (value) => Number(value).toFixed(3);
    const vec = (rows, wide) => (rows.length ? rows.map((row) => `vec${wide}(${row.slice(0, wide).map(f)})`) : [`vec${wide}(999)`]);
    return [`#version 300 es
        layout(location = 0) in vec2 corner; out vec2 here;
        void main() { here = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D grain; uniform vec4 spread;
        const vec4 ROADS[${roads.length}] = vec4[](${vec(roads, 4)}); const float HALVES[${roads.length}] = float[](${roads.map((row) => f(row[4]))});
        const vec4 WALLS[${Math.max(buildings.length, 1)}] = vec4[](${vec(buildings, 4)}); const vec3 TREES[${Math.max(trees.length, 1)}] = vec3[](${vec(trees, 3)});
        const vec4 SHORT[5] = vec4[](vec4(-1., -46.5, -14., -20.), vec4(11., -57.5, 20., -76.), vec4(-59., -80., -75., -96.), vec4(-1., -70., -9., -77.), vec4(-62., -47., -71., -25.)); // short ways over the grass
        float block(vec2 p, vec4 b) { vec2 d = abs(p - (b.xy + b.zw) * .5) - (b.zw - b.xy) * .5; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
        void main() {
            vec2 p = spread.xy + here * spread.zw; float road = block(p, vec4(${paved.map(f)})), wall = 1e3, path = 1e3, shade = 0.;
            for (int i = 0; i < ${roads.length}; i++) { vec2 a = p - ROADS[i].xy, b = ROADS[i].zw - ROADS[i].xy; road = min(road, length(a - b * clamp(dot(a, b) / dot(b, b), 0., 1.)) - HALVES[i]); }
            for (int i = 0; i < ${Math.max(buildings.length, 1)}; i++) wall = min(wall, block(p, WALLS[i]));
            for (int i = 0; i < 5; i++) { vec2 a = p - SHORT[i].xy, b = SHORT[i].zw - SHORT[i].xy; float t = clamp(dot(a, b) / dot(b, b), 0., 1.); path = min(path, length(a - b * t + vec2(sin(t * 9.), cos(t * 7.)) * .5)); }
            for (int i = 0; i < ${Math.max(trees.length, 1)}; i++) shade = max(shade, smoothstep(2.1, .3, length(p - TREES[i].xy) / TREES[i].z));
            vec4 a = texture(grain, p * .045), b = texture(grain, p * .17); float n = a.r * .6 + b.g * .4, m = a.g * .55 + b.r * .45;
            float earth = max(max(smoothstep(1.5, .0, road) * .62, smoothstep(.75, .15, path) * .95), shade * .80) + (n - .5) * .9 + smoothstep(.62, .78, m) * .5;
            float gravel = smoothstep(1.25, .55, wall) * step(0., wall) * .85 + smoothstep(.75, .25, road) * smoothstep(.45, .62, m) * .8 + (m - .5) * .35;
            colour = vec4(clamp(earth, 0., 1.), clamp(gravel, 0., 1.), clamp(max(smoothstep(3.2, .2, road), smoothstep(2.4, .3, path)) * .8 + (n - .5) * 1.2, 0., 1.), 1);
        }`];
};

const shaders = (HEAD) => ({
    /* The picture of the sky has clouds that stand still. This takes them out, once for every sky, and puts the sky there that is behind them.
       alpha is 0 where the land is, because the clouds that move go behind it. */
    clean: [`#version 300 es
        layout(location = 0) in vec2 corner; out vec2 here;
        void main() { here = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`, `#version 300 es
        precision highp float; precision highp sampler2DArray; in vec2 here; out vec4 colour;
        uniform sampler2D raw; uniform sampler2DArray puffs; uniform vec4 stops[12], rings[3], puff[14]; uniform vec3 tints[3], shapes; uniform vec2 light; uniform float stars;
        vec3 rise(int from, float up) {
            vec3 c = stops[from].rgb;
            for (int i = from + 1; i < from + 6; i++) c = mix(c, stops[i].rgb, clamp((up - stops[i - 1].w) / (stops[i].w - stops[i - 1].w), 0., 1.));
            return c;
        }
        vec2 dice(vec2 c) { vec3 q = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
        void main() {
            float up = 90. - here.y * ${SEEN}., turn = here.x * 360. - 180., mask = 0.;
            vec4 was = texture(raw, here);
            vec3 sky = mix(rise(6, max(up, 0.)), rise(0, max(up, 0.)), exp(-pow(abs(turn + 3.) / 62., 2.)));
            float a = radians(up), b = radians(light.y);
            float far = degrees(acos(clamp(sin(a) * sin(b) + cos(a) * cos(b) * cos(radians(turn - light.x)), -1., 1.)));
            for (int i = 0; i < 3; i++) sky = mix(sky, tints[i], exp(-pow(far / rings[i].x, 2.)) * rings[i].y);
            if (stars == 0.) sky = mix(sky, vec3(1, 1, .97), clamp((2.3 - far) / .5, 0., 1.));
            else { // new stars where a cloud was
                vec2 p = vec2(turn * cos(a), up), cell = floor(p), r = dice(cell + 300.), s = dice(cell + 700.);
                if (s.x < .13) sky += (1. - sky) * exp(-pow(distance(p - cell, .15 + .7 * r) / .075, 2.)) * (.3 + .7 * s.y * s.y * s.y) * clamp((up - stars) / 22., 0., 1.);
            }
            for (int i = 0; i < 14; i++) {
                float away = mod(turn - puff[i].x + 540., 360.) - 180.;
                int kind = int(abs(puff[i].w) - .5);
                vec2 spot = vec2(away * cos(radians(puff[i].y)) / puff[i].z * sign(puff[i].w), (puff[i].y - up) / puff[i].z / shapes[kind]) + .5;
                if (abs(spot.x - .5) < .5 && abs(spot.y - .5) < .5) mask = max(mask, smoothstep(.0, .05, textureLod(puffs, vec3(spot, kind), 2.5).a));
            }
            mask *= smoothstep(5.6, 6.6, up);
            vec3 off = abs(was.rgb - sky);
            float land = up > 9. ? 0. : (1. - mask) * smoothstep(.03, .08, max(off.r, max(off.g, off.b)));
            colour = vec4(mix(was.rgb, sky, mask), up < 0. ? 0. : 1. - land);
        }`],

    /* The clouds and the plane that move. They hang far away all around you, and their edges change slowly. */
    puffs: [`#version 300 es
        layout(location = 0) in vec2 corner; uniform mat4 clip; uniform vec3 eye, shapes; uniform vec4 puff[14];
        out vec2 spot; out vec3 way; flat out float kind;
        void main() {
            vec4 one = puff[gl_InstanceID]; kind = abs(one.w) - 1.;
            vec2 a = radians(one.xy); float half_ = tan(radians(one.z * .5));
            vec3 ahead = vec3(sin(a.x) * cos(a.y), cos(a.x) * cos(a.y), sin(a.y)), right = vec3(cos(a.x), -sin(a.x), 0), up = cross(right, ahead);
            way = ahead + half_ * (right * corner.x + up * corner.y * shapes[int(kind + .5)]);
            spot = vec2(corner.x * sign(one.w), -corner.y) * .5 + .5;
            gl_Position = (clip * vec4(eye + way * 100., 1)).xyww;
        }`, `${HEAD}
        precision highp sampler2DArray; uniform sampler2DArray puffs; uniform float moves;
        in vec2 spot; in vec3 way; flat in float kind;
        void main() {
            vec2 p = spot;
            if (kind < 1.5) p += moves * ((texture(grain, spot * vec2(.35, .2) + kind * .37 + time * vec2(.0021, .0013)).rg - .5) * .07 + (texture(grain, spot * vec2(1.1, .6) - time * .0032).rg - .5) * .022);
            vec2 at = around(normalize(way));
            float up = 90. - at.y * 180.;
            colour = texture(puffs, vec3(p, kind)) * texture(far, vec2(at.x, at.y * 180. / ${SEEN}.)).a * smoothstep(2., 7., up);
        }`],

    /* Everything that has its light in its points. People have bones, and plants stand in many places. */
    solid: [SOLID, `${HEAD}
        in vec3 light, at, normal, iris; in vec2 shine, weave, pane; in vec4 card; flat in ivec2 made;
        ${ENV} ${SKIN}
        uniform sampler2DArray bark; // to which side it leans in red and green, how high it is, and how light
        const vec3 KEY = vec3(-.55, -.4, .73); // most light comes from here
        const vec3 TONES[4] = vec3[4](vec3(0.060, 0.391, 0.156), vec3(0.981, 0.651, 0.029), vec3(0.861, 0.285, 0.093), vec3(0.237, 0.190, 0.821)); // divided by the cream of the cloth, which is in the light already
        /* Real bark on the smooth wood from Blender: its light stays, and its brown goes. p: where on the plant. */
        vec3 wood(vec3 light, vec3 n, vec3 p, bool palm) {
            float slow = texture(grain, p.xz * .31 + p.y * .17).r;
            vec3 lean;
            vec4 look;
            if (palm) { // around the trunk, and up
                float a = atan(n.y, n.x) / 6.2831853, b = fract(a);
                look = texture(bark, vec3((fwidth(a) < fwidth(b) + 1e-5 ? a : b) * 3., p.z * 2. + .06 * slow, 1));
                lean = vec3(vec2(-n.y, n.x) / max(length(n.xy), .01) * (look.r - .5), look.g - .5);
            } else { // from two sides, because branches go everywhere
                vec2 part = pow(abs(n.xy) + .02, vec2(4)); part /= part.x + part.y;
                vec4 one = texture(bark, vec3(p.yz * vec2(2.4, 1.1), 0)), two = texture(bark, vec3(p.xz * vec2(2.4, 1.1) + .37, 0));
                look = one * part.x + two * part.y;
                lean = vec3((two.r - .5) * part.y, (one.r - .5) * part.x, look.g - .5);
            }
            vec3 paint = palm ? mix(vec3(.085, .060, .040), vec3(.40, .325, .235), look.b) : mix(vec3(.020, .014, .011), vec3(.225, .168, .125), look.b);
            paint *= mix(.72, 1.3, look.a) * mix(.8, 1.2, slow);
            float turned = dot(normalize(n + lean * 2.2), KEY) - dot(n, KEY);
            return light / (palm ? vec3(.296, .165, .078) : vec3(.147, .082, .051)) * paint * clamp(1. + 1.25 * turned, .3, 2.);
        }
        void main() {
            vec3 seen = light, n = normalize(normal); vec2 gloss = shine; bool outside = at.y < -7.;
            feet(at);
            if ((made.x & 31) == 7 || (made.x & 31) == 8) { colour = vec4(hazed(window(at, n, pane, made.y, (made.x & 31) == 8)), 1); return; }
            if (made.x > 0) seen *= skin(made.x, at, n, gloss, vec2(9, 99));
            if (abs(card.w) > .001) { seen = mix(seen, wood(light, n, card.xyz, card.w > 0.), abs(card.w)); gloss = vec2(0, 1); }
            float over = weave.x - abs(fract(weave.y) * 2. - 1.) * .55 - .03, soft = fwidth(weave.x) + fwidth(weave.y) * .55 + 1e-4;
            if (weave.x > .001) seen *= mix(vec3(1), TONES[int(floor(weave.y)) & 3], smoothstep(-soft, soft, over) * smoothstep(1.2, .5, fwidth(weave.y))); // the trim of the uniform
            if (dot(iris, iris) > .3) {
                float a = acos(clamp(-normalize(iris).y, -1., 1.)) / 1.2;
                vec3 ring = mix(vec3(.0015), mix(vec3(.07, .024, .008), vec3(.2, .07, .02), smoothstep(.34, .51, a)), smoothstep(.29, .34, a));
                seen *= mix(.5, 1., smoothstep(.72, .3, normalize(iris).z)); // under the eyelid it is darker
                seen *= mix(mix(ring, vec3(.017, .006, .004), smoothstep(.51, .57, a)), vec3(1.05), smoothstep(.575, .62, a));
                seen += smoothstep(.19, .15, acos(clamp(dot(normalize(iris), normalize(vec3(.24, -.9, .36))), -1., 1.))) * .9;
                gloss = vec2(.13, .08);
            }
            if (outside && made.x > 0) { // out there it mirrors what is around it now
                vec3 way = normalize(at - eye), over = reflect(way, dot(way, n) > 0. ? -n : n); float edge = pow(1. - abs(dot(way, n)), 5.), part = gloss.x * .6375 + (1. - gloss.y) * edge * .6;
                colour = vec4(hazed(mix(tone(seen), env(at, over, gloss.y), clamp(part, 0., .8))), 1); return;
            }
            colour = vec4(hazed(tone(shiny(seen, at, n, gloss, dot(light, vec3(1.2)) + .4))), 1);
        }`],

    /* The buildings and streets of the college: only what they need, because there are so many of them */
    solidWall: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec2 way; layout(location = 2) in vec2 gloss; layout(location = 3) in uvec2 bone; layout(location = 4) in vec4 lit; layout(location = 5) in vec2 cloth;
        uniform mat4 clip; uniform vec3 low, size; out vec3 light, at, normal; out vec2 shine, pane; flat out ivec2 made;
        ${TOOLS}
        void main() { light = bright(lit); at = low + size * point; normal = facing(way); shine = gloss; pane = cloth; made = ivec2(bone); gl_Position = clip * vec4(at, 1); }`, `${HEAD}
        in vec3 light, at, normal; in vec2 shine, pane; flat in ivec2 made;
        ${ENV} ${SKIN}
        void main() {
            vec3 seen = light, n = normalize(normal), way = normalize(at - eye); vec2 gloss = shine; feet(at);
            int one = made.x & 31;
            if (one == 7 || one == 8) { colour = vec4(hazed(window(at, n, pane, made.y, one == 8)), 1); return; }
            if (made.x > 0) seen *= skin(made.x, at, n, gloss, vec2(9, 99));
            float edge = pow(1. - abs(dot(way, n)), 5.), part = gloss.x * .6375 + (1. - gloss.y) * edge * .6; // out there it mirrors what is around it now
            vec3 done = tone(seen); if (part > .02) done = mix(done, env(at, reflect(way, dot(way, n) > 0. ? -n : n), gloss.y), clamp(part, 0., .8));
            colour = vec4(hazed(done), 1);
        }`],

    /* The same things as mirrors and puddles show them: only their colour. under: nothing below this is there. */
    solidPlain: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 3) in uvec2 bone; layout(location = 4) in vec4 lit;
        uniform mat4 clip, home; uniform vec3 low, size; uniform float people; out vec3 light, at; flat out ivec2 made;
        void main() {
            light = lit.rgb * exp2(floor(lit.a * 255. + .5) - 128.) * (people < 0. ? 1.35 : 1.); made = people == 0. ? ivec2(bone) : ivec2(0);
            at = (home * vec4(low + size * point, 1)).xyz; gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 light, at; flat in ivec2 made; uniform vec3 above; uniform float under;
        void main() {
            if (at.z < under) discard;
            vec3 seen = light; int one = made.x & 31;
            if (one == 7 || one == 8) seen = above * .22 + vec3(1.1, .75, .4) * step(fract(sin(float(made.y) * 127.1 + 3.7) * 43758.547), one == 8 ? .94 : .30) * step(1., thick.w);
            colour = vec4(hazed(tone(seen)), 1);
        }`],
    flatPlain: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 3) in vec2 spot; layout(location = 4) in vec4 paint;
        uniform mat4 clip; uniform vec3 low, size; uniform vec2 sheet; out vec3 at, tint; out vec2 on; flat out int kind;
        void main() { at = low + size * point; on = spot * 65535. / 16. / sheet; tint = pow(paint.rgb, vec3(2.2)); kind = int(paint.a * 255. + .5); gl_Position = clip * vec4(at, 1); }`, `${HEAD}
        in vec3 at, tint; in vec2 on; flat in int kind; uniform sampler2D field; uniform vec4 spread; uniform float under;
        const vec3 PLAIN[5] = vec3[5](vec3(1), vec3(.58, .69, .90), vec3(.36, .45, .72), vec3(.05, .20, .05), vec3(.70, .52, .29));
        void main() {
            if (at.z < under) discard;
            vec3 seen = (exp2((kind == 3 ? textureLod(field, (at.xy - spread.xy) / spread.zw, 1.) : textureLod(map, on, 1.)).rgb * log2(1. + top * 32.)) - 1.) / 32.;
            colour = vec4(hazed(tone(kind == 3 ? seen : seen * (kind < 5 ? PLAIN[kind] : tint))), 1);
        }`],
    /* Only how far the flat faces are. It is drawn first, so that nothing behind a wall gets painted. */
    flatDeep: [`#version 300 es
        layout(location = 0) in vec3 point; uniform mat4 clip, home; uniform vec3 low, size; invariant gl_Position;
        void main() { vec3 at = (home * vec4(low + size * point, 1)).xyz; gl_Position = clip * vec4(at, 1); }`, `#version 300 es
        precision mediump float; out vec4 colour; void main() { colour = vec4(0); }`],

    /* Leaves. A tree does not have a face for each leaf, but for each twig: the picture of it (twigs) says where its leaves are. */
    leaves: [SOLID, `${HEAD}
        uniform sampler2D twigs; uniform float smooth_, under; // smooth_: whether the browser smooths edges
        in vec3 light, at, normal; in vec2 shine; in vec4 card;
        void main() {
            vec3 seen = light, n = normalize(normal); float cover = 1., own = fract(card.z * 7.31);
            if (at.z < under) discard;
            vec2 spot = vec2((card.x + step(.5, card.w)) * .5, card.y), wide = fwidth(spot) * vec2(512, 256);
            vec4 look = texture(twigs, spot);
            float whole = look.a * (1. + max(log2(max(wide.x, wide.y)), 0.) * .3), soft = max(fwidth(whole), .001); // or far trees would lose their leaves
            if (card.w < 1.5) {
                cover = (whole - .5) / soft + .5;
                if (cover < mix(.5, .05, smooth_)) discard;
                seen *= .22 + look.r * 1.5;
                if (card.w < .5) seen *= mix(vec3(.84, .95, 1.1), vec3(1.22, 1.06, .62), clamp(look.g * .75 + own * .35, 0., 1.)); // young leaves are lighter and more yellow
                n = normalize(n + (look.b - .5) * 1.1 * normalize(cross(n, vec3(.3, .2, 1))));
            } else {
                float rib = abs(card.x - .5) * 2.;
                seen *= mix(1.5, .78, smoothstep(.0, .5, rib)) * mix(.72, 1.18, card.y) * mix(vec3(.9, .97, 1.05), vec3(1.15, 1.03, .7), own * .7 + card.y * .3);
            }
            // A leaf is thin. When the sun is behind it, its light comes through, and turns yellow and green.
            vec3 to = normalize(at - eye); float behind = pow(max(dot(to, toSun), 0.), 3.) * (.35 + .65 * abs(dot(n, toSun)));
            seen *= 1. + vec3(1.5, 1.7, .35) * behind * min(thick.z * 2.5, 1.);
            if (distance(at, eye) < 6.) seen = shiny(seen, at, n, shine, (dot(light, vec3(1.2)) + .1) * smoothstep(.1, .45, abs(dot(normalize(at - eye), n)))); // from the side a leaf would be a white line
            colour = vec4(hazed(tone(seen)), clamp(cover, 0., 1.));
        }`],

    /* Draws the bark once, when the clinic loads: 0 is a tree with deep cracks, and 1 a palm with the rings of its old leaves. It goes on at every side. */
    bark: [`#version 300 es
        layout(location = 0) in vec2 corner; out vec2 here;
        void main() { here = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform float palm;
        vec2 dice(vec2 c) { vec3 q = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
        float soft(vec2 p, vec2 many) {
            p *= many; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
            #define AT(right, up) dice(mod(i + vec2(right, up), many) + many * 1.7).x
            return mix(mix(AT(0, 0), AT(1, 0), f.x), mix(AT(0, 1), AT(1, 1), f.x), f.y);
        }
        vec3 plates(vec2 p, vec2 many) { // how far it is to the next crack, and two numbers of this plate
            p *= many; vec2 i = floor(p), f = fract(p), own; float first = 9., second = 9.;
            for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
                vec2 c = vec2(x, y), r = dice(mod(i + c, many) + 7.), d = c + r - f; float far = length(d);
                if (far < first) { second = first; first = far; own = r; } else second = min(second, far);
            }
            return vec3(second - first, own);
        }
        vec2 bark(vec2 p) { // how high, and how light
            float fibre = soft(p, vec2(80, 9)) * .6 + soft(p, vec2(150, 24)) * .4;
            if (palm > .5) {
                float ring = p.y * 6. + .34 * soft(p, vec2(5, 6)) + .10 * soft(p, vec2(19, 6)), f = fract(ring), which = mod(floor(ring), 6.);
                float ledge = smoothstep(0., .10, f) * (1. - .42 * smoothstep(.12, 1., f)); // every old leaf left a small step
                float split = smoothstep(.62, .78, soft(p + vec2(0, which * .31), vec2(34, 8))) * smoothstep(.12, .3, f);
                return vec2(clamp(ledge * (.66 + .5 * fibre) - .5 * split, 0., 1.), .35 * soft(p, vec2(7, 5)) + .3 * dice(vec2(which, 3)).x + .35 * fibre);
            }
            vec2 bent = p + vec2(.045 * (soft(p, vec2(6, 7)) - .5) + .018 * (soft(p, vec2(17, 20)) - .5), .03 * soft(p, vec2(9, 5)));
            vec3 big = plates(bent, vec2(9, 4)), small = plates(bent + .013 * soft(p, vec2(30, 30)), vec2(21, 13));
            float high = smoothstep(.02, .42, big.x) * (.62 + .38 * smoothstep(.0, .3, small.x)) * (.7 + .45 * fibre);
            return vec2(clamp(high, 0., 1.), .5 * big.y + .3 * small.y + .2 * fibre);
        }
        void main() {
            vec2 it = bark(here), step_ = vec2(1. / 512., 0);
            vec2 lean = it.x - vec2(bark(here + step_.xy).x, bark(here + step_.yx).x);
            colour = vec4(clamp(.5 + lean * vec2(2.2, 2.6), 0., 1.), it);
        }`],

    /* The papers on the desk, one on the other. On the top one is what you wrote (ink), and lit is the light that falls on it. */
    paper: [`#version 300 es
        layout(location = 0) in vec2 corner; uniform mat4 clip; uniform vec4 lies; uniform vec2 half_; out vec2 spot; flat out float sheet; // lies: its middle, and how it is turned
        void main() {
            sheet = float(gl_InstanceID); spot = corner;
            float a = lies.w - radians(3. * (4. - sheet)); vec2 p = corner * half_;
            gl_Position = clip * vec4(lies.xy + vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y), lies.z + .0007 * sheet, 1);
        }`, `${HEAD}
        in vec2 spot; flat in float sheet; uniform sampler2D ink; uniform float inked; uniform vec3 lit;
        void main() {
            vec3 paint = vec3(.97, .965, .945) * (sheet > 3.5 ? 1. : .80 + .03 * sheet) * (.975 + .05 * texture(grain, spot * vec2(.9, 1.3)).r);
            if (sheet > 3.5 && inked > 0.) { vec4 over = texture(ink, vec2(.5, -.5) * spot + .5); paint *= pow(1. - over.a + over.rgb, vec3(2.2)); }
            colour = vec4(tone(paint * lit), 1);
        }`],

    /* Grass: blades around you on every lawn. field: the colour and the light of the ground from above, and where it is a lawn.
       A square has as many tufts as it needs: further away there are fewer, and each is wider. */
    grass: [`#version 300 es
        layout(location = 0) in vec3 blade; // across, up, and which one of the tuft
        uniform mat4 clip; uniform vec3 eye; uniform vec2 corner; uniform vec4 area; uniform float time, top, dense, near, far_; uniform sampler2D field;
        out vec3 light, at;
        ${GUST}
        vec4 chance(vec2 p) { vec4 q = fract(vec4(p.xyx, p.x + p.y) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
        void main() {
            float id = float(gl_InstanceID);
            vec2 tuft = corner + 2.5 * fract(vec2(.75487767, .56984029) * (id + 1.) + chance(corner * 3.7 + 500.).xy);
            vec4 r = chance(tuft * 91.7 + blade.z * 17.3 + 700.);
            float far = distance(eye.xy, tuft), keep = dense * min(1., near * near / max(far * far, .01));
            vec2 root = tuft + (r.xy - .5) * .17 * max(1., far / near);
            vec4 ground = textureLod(field, (root - area.xy) / area.zw, 0.);
            float grow = clamp((keep - id) / (.25 * keep), 0., 1.) * smoothstep(far_, far_ * .7, far) * smoothstep(.55, .95, ground.a);
            light = at = vec3(0);
            gl_Position = vec4(2, 2, 2, 1); // nothing to see
            if (grow < .03) return;
            float clump = .5 + .5 * sin(root.x * 1.3 + 2. * sin(root.y * .9)) * sin(root.y * 1.7 + 1.5 * sin(root.x * .7));
            float high = mix(.05, .115, r.z) * (.75 + .6 * clump) * grow, force = gust(root), turn = r.w * 6.283;
            vec2 there = (root - eye.xy) / max(far, .01), side = normalize(vec2(cos(turn), sin(turn)) * .8 + vec2(-there.y, there.x) * (dot(vec2(cos(turn), sin(turn)), vec2(-there.y, there.x)) < 0. ? -1. : 1.));
            float shake = sin(time * (5. + 3. * r.x) + r.y * 6.28 + root.x * 1.5) * (.04 * blows + .22 * force);
            vec2 lean = vec2(cos(turn * 3. + 1.), sin(turn * 3. + 1.)) * (.2 + .5 * r.x) + wind.xy * (force * 1.15 + shake);
            float up = blade.y, whole = 1. / sqrt(1. + dot(lean, lean) * up); // a blade that bends does not get longer
            at = vec3(root, root.y > -.05 ? -.05 : -.122) + vec3(lean * up * up, up) * high * whole;
            at.xy += side * blade.x * mix(.0034, .0052, r.y) * max(1., far / near * 1.25);
            vec3 seen = (exp2(ground.rgb * log2(1. + top * 32.)) - 1.) / 32.;
            light = seen * mix(.5, 1.75, up) * mix(vec3(.82, .95, .9), vec3(1.32, 1.12, .72), r.z * .7 + .3 * clump) * (.88 + .5 * force * up);
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 light, at; ${SHADE}
        uniform vec3 above;
        void main() { float behind = pow(max(dot(normalize(at - eye), toSun), 0.), 4.); colour = vec4(hazed(tone(light * (1. - .62 * shadow(at, vec3(0, 0, 1)) * min(thick.z * 3., 1.)) * (1. + vec3(.7, .8, .1) * behind * min(thick.z * 2., 1.)))), 1); }`],

    /* Flat faces: their light is on the light map. Floors, grass and sand get their pattern here. */
    flat: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec2 way; layout(location = 2) in vec2 gloss; layout(location = 3) in vec2 spot; layout(location = 4) in vec4 paint; layout(location = 5) in vec4 border;
        uniform mat4 clip, home; uniform vec3 low, size; uniform vec2 sheet;
        out vec3 at, normal, tint; out vec2 shine, on; out vec4 edges; flat out int kind; invariant gl_Position;
        ${TOOLS}
        void main() {
            at = (home * vec4(low + size * point, 1)).xyz; normal = mat3(home) * facing(way); shine = gloss; on = spot * 65535. / 16. / sheet; edges = border * 65535. / 200.;
            tint = pow(paint.rgb, vec3(2.2)); kind = int(paint.a * 255. + .5);
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 at, normal, tint; in vec2 shine, on; in vec4 edges; flat in int kind; uniform float plan, mirrored; // plan: it is drawn from above: 1 for the grass, and 2 only the light that lies there
        ${ENV} ${SKIN} ${SHADE}
        uniform sampler2D puddle; uniform vec3 sunlight; uniform vec2 window_;
        uniform vec3 extra; uniform vec4 chair, root; // chair: where it is, and how far it has turned. root: where in the picture of the light it stood at first, and how much of the picture is a metre.
        const vec2 STOOD = vec2(${CHAIR});
        vec3 lamp(vec2 spot) { return textureLod(map, root.xy + spot * root.zw, 0.).rgb; } // spot: from where the chair stood
        vec3 healed(vec2 spot) { // the light on the floor there, without the shadow of the chair: from all around it
            vec3 sum = vec3(0); float all_ = 0.;
            for (int i = 0; i < 12; i++) { vec2 p = .85 * vec2(cos(float(i) * .5236), sin(float(i) * .5236)), d = p - spot; float share = 1. / (.0004 + dot(d, d)); sum += lamp(p) * share; all_ += share; }
            return sum / all_;
        }
        vec3 power(vec3 seen) { return (exp2(seen * log2(1. + top * 32.)) - 1.) / 32.; }
        vec3 hex(int v) { return pow(vec3(v >> 16 & 255, v >> 8 & 255, v & 255) / 255., vec3(2.2)); }
        vec3 tiles(vec2 p, float wide, float gap, vec3 a, vec3 b, vec3 joint, float stain) {
            vec2 cell = p / wide, away = abs(fract(cell) - .5), soft = fwidth(cell) + .001;
            vec2 line = smoothstep(vec2(.5 - gap) - soft, vec2(.5 - gap) + soft, away) * min(vec2(1), gap * 2.5 / soft + .1);
            vec3 stone = mix(a, b, texelFetch(grain, ivec2(floor(cell)) & 255, 0).a);
            return mix(stone, joint, max(line.x, line.y)) * mix(vec3(1), mix(hex(0x8d97b5), vec3(1), smoothstep(.3, .7, stain)), .35);
        }
        /*CAMPUS*/
        void main() {
            vec3 light = power(texture(map, on).rgb) * extra, paint = tint, n = normalize(normal); vec2 gloss = shine; float lawn = 0., wet = 0.;
            feet(at);
            float stain = cloud(at.xy, .043).r, fine = cloud(at.xy, .9).g;
            if (kind == 1) {
                vec2 from = at.xy - STOOD, d = at.xy - chair.xy; float far_ = length(from), near = length(d);
                if (far_ < .85) light = mix(light, power(healed(from)), smoothstep(.85, .6, far_)); // the shadow goes where the chair goes
                if (near < .8) { d = vec2(chair.z * d.x + chair.w * d.y, chair.z * d.y - chair.w * d.x); light *= mix(vec3(1), clamp(power(lamp(d)) / max(power(healed(d)), 1e-4), .1, 1.), smoothstep(.8, .6, near)); }
                paint = tiles(at.xy, .6, .007, hex(0xcddaf6), hex(0xc0cff0), hex(0x93a7d6), stain); gloss = vec2(.063, mix(.10, .22, smoothstep(.38, .62, stain))); }
            else if (kind == 2) { paint = tiles(at.xy, .92, .0085, hex(0xa9b9de), hex(0x9aabd5), hex(0x6d7fb0), stain); gloss = vec2(.063, mix(.16, .42, smoothstep(.38, .62, stain))); }
            else if (kind == 3) {
                float patch_ = smoothstep(.3, .7, cloud(at.xy, .021).r), dry = smoothstep(.56, .8, cloud(at.yx + 10.8, .037).g);
                paint = mix(mix(hex(0x2f7a3c), hex(0x5a9a45), patch_), hex(0x8f9a4e), dry * .45);
                lawn = 1.; gloss = vec2(0, 1);
                if (at.y < -7.) paint = campus(at.xy, paint, stain, fine, lawn, gloss, wet);
                if (plan < .5 && lawn > .01) { float blades = textureLod(grain, at.xy * vec2(2.3, 1.1), log2(foot * 410.)).r * .6 + textureLod(grain, at.yx * vec2(5.1, 2.7), log2(foot * 950.)).g * .4; paint *= mix(1., .45 + 1.1 * smoothstep(.25, .75, blades), .8 * lawn) * mix(1., mix(.5, 1., smoothstep(5., 17., distance(at, eye))), lawn); } // between the blades near you it is darker
            }
            else if (kind == 4) {
                float sandy = smoothstep(3., 3.5, at.y + (texture(grain, at.xy * .034).r - .5) * 2.6);
                paint = mix(mix(hex(0x1f6b43), hex(0x3f9a58), texture(grain, at.xy * .24).r), mix(hex(0xc9a877), hex(0xf0d9ae), .3 + .7 * fine), sandy);
                paint *= mix(1., .55, smoothstep(-.70, -.84, at.z)); // wet sand
                gloss = vec2(0, 1); lawn = 1. - smoothstep(.1, .5, sandy);
            }
            if (plan > .5) { colour = vec4(log2(1. + (plan > 1.5 ? light : paint * light) * 32.) / log2(1. + top * 32.), lawn); return; }
            if (kind > 9) paint *= skin(kind - 10, at, n, gloss, vec2(min(min(edges.x, edges.y), min(edges.z, edges.w)), edges.w));
            float dark = at.y < 0. ? shadow(at, normal) : 0.; // what moves takes the light of the sun away, but not the light of the sky
            if (dark > 0.) light = max(light - sunlight * max(dot(normalize(normal), toSun), 0.) * dark, min(light, above * .62));
            vec3 seen = paint * light;
            if (at.y > -7.) { colour = vec4(hazed(tone(shiny(seen, at, normalize(normal), gloss, dot(light, vec3(.8)) + .1))), 1); return; }
            vec3 way = normalize(at - eye), over = reflect(way, dot(way, n) > 0. ? -n : n); float edge = pow(1. - abs(dot(way, n)), 5.), part = gloss.x * .6375 + (1. - gloss.y) * edge * .6;
            vec3 done = tone(seen); if (part > .004) done = mix(done, env(at, over, gloss.y), clamp(part, 0., .8));
            if (wet > 0.) { // flat water shows the world upside down
                vec2 wave = (textureLod(grain, at.xy * .9 + time * .021, log2(foot * 230.)).rg + textureLod(grain, at.yx * 1.7 - time * .027, log2(foot * 435.)).gr - 1.) * .5;
                vec3 up_ = normalize(vec3(wave * .035, 1)); vec3 glass_ = mirrored > .5 ? textureLod(puddle, gl_FragCoord.xy / window_ + wave * .012, 0.).rgb : env(at, reflect(way, up_), .03);
                done = mix(done * mix(1., .8, wet), glass_, wet * clamp(.10 + .95 * pow(1. - abs(way.z), 3.5), 0., .92));
            }
            colour = vec4(hazed(done), 1);
        }`],

    /* The screen of the monitor at the desk: white, with an opening for the login page that lies behind the canvas (pov.js) */
    monitor: [`#version 300 es
        layout(location = 0) in vec2 point; uniform mat4 clip; uniform vec3 middle, right, up; uniform vec2 half_; out vec2 spot;
        void main() { spot = point * half_; gl_Position = clip * vec4(middle + right * spot.x + up * spot.y, 1); }`, `#version 300 es
        precision highp float; in vec2 spot; out vec4 colour; uniform vec2 page; uniform float lit;
        void main() { colour = vec4(all(lessThanEqual(abs(spot), page)) ? 1. - lit : 1.); }`],

    /* The hands of the clock on the wall */
    clock: [`#version 300 es
        layout(location = 0) in vec2 point; uniform mat4 clip; out vec2 wall;
        void main() { wall = point * .13; gl_Position = clip * vec4(3.83 + wall.x, 2.949, 2.335 + wall.y, 1); }`, `#version 300 es
        precision highp float; in vec2 wall; out vec4 colour; uniform vec4 hands;
        float hand(vec2 way, float from, float to, float half_) {
            float soft = fwidth(wall.x) + 1e-4;
            return 1. - smoothstep(-soft, soft, distance(wall, way * clamp(dot(wall, way), from, to)) - half_);
        }
        void main() {
            float dot_ = hand(vec2(1, 0), 0., 0., .013);
            colour = vec4(mix(vec3(.133, .192, .373), vec3(.898, .22, .29), dot_), max(dot_, max(hand(hands.xy, -.016, .07, .0085), hand(hands.zw, -.016, .115, .0055))));
        }`],

    sky: [`#version 300 es
        layout(location = 0) in vec2 point; uniform vec3 ahead, right, up; out vec3 way;
        void main() { way = ahead + right * point.x + up * point.y; gl_Position = vec4(point, 1, 1); }`, `${HEAD}
        in vec3 way; void main() { colour = vec4(sky(normalize(way)), 1); }`],

    /* The sea lies flat, and has the colours of the picture at the place where you see it. Waves move them a little. */
    sea: [`#version 300 es
        layout(location = 0) in vec2 point; uniform mat4 clip; out vec3 at;
        void main() { at = vec3(point.x * 160., 77. + point.y * 69., -.85); gl_Position = clip * vec4(at, 1); }`, `${HEAD}
        in vec3 at; uniform sampler2D flows;
        void main() {
            float shore = 10.1 + .55 * sin(at.x * .31 + .6) + .28 * sin(at.x * .83) + .1 * sin(at.x * 2.1);
            float lap = .28 * sin(time * .7 + at.x * .21) + .12 * sin(time * 1.1 - at.x * .5), out_ = at.y - shore + lap;
            // The flow map says where the water runs. Two copies of the waves take turns, so that they never stretch too far.
            vec3 runs = texture(flows, (at.xy - vec2(-60, 7)) / vec2(100, 26)).rgb; vec2 run = runs.rg * 2. - 1.;
            float beat = time * .17, turns = abs(fract(beat) * 2. - 1.), away = distance(at.xy, eye.xy);
            vec2 lie = at.xy + 1.6 * vec2(sin(at.y * .23 + at.x * .07), sin(at.x * .17 - at.y * .05)), a = lie - run * fract(beat) * 2.4, b = lie - run * fract(beat + .5) * 2.4 + 3.7; // bent a little, so that you don't see the picture repeat
            vec2 wave = mix(texture(grain, a * vec2(.05, .11)).rg + texture(grain, a * vec2(.13, .31)).gr, texture(grain, b * vec2(.05, .11)).rg + texture(grain, b * vec2(.13, .31)).gr, turns) - 1.; wave *= mix(1., .12, smoothstep(22., 75., away)); // far away the waves are too small to see
            float ripple = mix(texture(grain, a * vec2(.7, 1.1)).r, texture(grain, b * vec2(.7, 1.1)).r, turns) - .5;
            vec3 seen = sky(normalize(at - eye + vec3(wave * clamp(out_, 0., 9.) * .55, 0))); // from where you are, so that the light of the sun comes straight to you, and the bridge and the city are right over their own light
            vec3 way = normalize(at - eye), up_ = normalize(vec3(wave * .22 + ripple * .10 * smoothstep(40., 6., away), 1)), over = reflect(way, up_); over.z = abs(over.z);
            seen = mix(seen, sky(over), (.10 + .6 * pow(1. - abs(way.z), 5.)) * smoothstep(70., 8., away));
            seen = mix(seen, seen * vec3(.62, 1.06, 1.02) + vec3(0, .05, .05) * dot(seen, vec3(.33)), smoothstep(5., .5, out_) * .6); // near the beach it is shallow and green
            seen += pow(max(dot(over, toSun), 0.), 180.) * thick.z * vec3(1.1, .85, .6) * smoothstep(.45, .7, ripple + .5) * smoothstep(70., 25., away); // the sun glitters on it
            float bubbles = texture(grain, a * vec2(.33, .6)).r * (1. - turns) + texture(grain, b * vec2(.33, .6)).r * turns, roll = sin(out_ * 1.15 + time * .75 + 1.4 * wave.x + .6 * sin(at.x * .23));
            float foam = smoothstep(.9, .0, abs(out_ - .35)) * smoothstep(.38, .60, bubbles + .12 * wave.x) + smoothstep(.80, 1., roll) * smoothstep(7., 1.2, out_) * smoothstep(.2, 1., out_) * smoothstep(.44, .62, bubbles) * .85;
            foam = min(foam, 1.);
            colour = vec4(mix(seen, mix(seen, vec3(1), .75), foam), smoothstep(0., 1.5, out_) * .92 + foam * .5) * vec4(1, 1, 1, smoothstep(140., 90., at.y));
        }`],

    glass: [`#version 300 es
        layout(location = 0) in vec3 point; uniform mat4 clip; out vec3 at;
        void main() { at = point; gl_Position = clip * vec4(point, 1); }`, `${HEAD}
        in vec3 at;
        void main() {
            vec3 way = normalize(at - eye), normal = at.x < .02 ? vec3(1, 0, 0) : vec3(0, 1, 0);
            float edge = pow(1. - abs(dot(way, normal)), 5.), slant = fract((at.x + at.y * .8 + at.z * .62) / 2.36);
            float bands = smoothstep(.30, .34, slant) * (1. - smoothstep(.52, .56, slant)) + .7 * smoothstep(.60, .62, slant) * (1. - smoothstep(.68, .70, slant));
            vec3 over = reflect(way, normal);
            bool room = within(eye);
            colour = vec4(room ? tone(mirror(at, over, .05)) : sky(over), .05 + .6 * edge) + vec4(.86, .92, 1, 1) * vec4(vec3(1), bands * .06);
        }`],

    /* The soft light around lamps */
    glow: [`#version 300 es
        layout(location = 0) in vec2 point; layout(location = 1) in vec4 lamp; uniform mat4 clip; uniform vec3 right, up, eye; out vec2 here;
        void main() {
            vec3 at = lamp.xyz + normalize(eye - lamp.xyz) * .22; here = point;
            gl_Position = clip * vec4(at + (normalize(right) * point.x + normalize(up) * point.y) * lamp.w, 1);
        }`, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform float power;
        void main() { float far = 1. - min(length(here), 1.); colour = vec4(vec3(1, .86, .62) * far * far * far * power, 1); }`],
});


/* What hangs on the walls: a photo in its frame, and a round sign with the logo. They are pictures already, so they do not get the colours of the renders.
   kind: 0 the shadow of the photo, 1 the shadow of the sign, 2 the sides of the frame, 3 the edge of the sign, 4 the photo, 5 the logo,
   6 the crest on the gate and on EDUC, and 7 its shadow */
const ROUND_SIGN = 0.98;
const hanging = (framed) => [`#version 300 es
    layout(location = 0) in vec3 point; layout(location = 1) in vec2 spot; layout(location = 2) in vec2 look; uniform mat4 clip; out vec2 p; out float bright; flat out int kind;
    void main() { p = spot; kind = int(look.x + .5); bright = look.y; gl_Position = clip * vec4(point, 1); }`, `#version 300 es
    precision highp float; in vec2 p; in float bright; flat in int kind; out vec4 colour;
    uniform sampler2D photo, logo, crest; uniform vec3 tints[3]; uniform float halo;
    ${framed}
    void main() {
        vec2 wide = fwidth(p); float size = max(wide.x, wide.y) * .75 + 1e-5, r = length(p), R = float(${ROUND_SIGN});
        if (kind == 0) colour = vec4(0, 0, 0, shadow(p));
        else if (kind == 1) {
            float dark = .4 * (1. - smoothstep(R - .03, R + .1, length(p + vec2(0, .04)))), far = max(r - R, 0.);
            colour = vec4(vec3(.45, .68, 1.) * halo * exp(-far * 9.) * (1. - smoothstep(.2, .32, far)), dark * (1. - halo));
        }
        else if (kind == 2) colour = vec4(vec3(.42, .235, .12) * bright * tints[0], 1);
        else if (kind == 3) colour = vec4(vec3(.05, .11, .27) * bright * tints[1], 1);
        else if (kind == 4) colour = framed(photo, p, size, tints[0]);
        else if (kind == 6) { vec4 seen = texture(crest, vec2(p.x, -p.y) * .5 + .5); colour = vec4(seen.rgb * tints[2], 1) * seen.a; }
        else if (kind == 7) colour = vec4(0, 0, 0, .5 * (1. - halo) * textureLod(crest, vec2(p.x, -p.y) * .5 + .5, 3.).a);
        else {
            vec4 seen = texture(logo, vec2(p.x, -p.y) / R * .494 + .5);
            float cover = 1. - smoothstep(R - size, R + size, r), edge = smoothstep(.955, .985, r / R);
            colour = vec4(mix(vec3(.02, .05, .13), seen.rgb, seen.a) * (1. + edge * .9 * p.y / R) * tints[1] * cover, cover);
        }
    }`];

function hangingShapes(wall, crests) {
    const [points, spots, looks] = [[], [], []];
    const corner = ([x, y, z], [px, py], kind, bright = 1) => { points.push(x, y, z); spots.push(px, py); looks.push(kind, bright); };
    const face = (a, b, c, d) => [a, b, c, a, c, d].forEach((one) => corner(...one));
    const flat = ([mx, , mz], y, w, h, kind) => face(...[[-w, -h], [w, -h], [w, h], [-w, h]].map(([px, py]) => [[mx + px, y, mz + py], [px, py], kind]));
    const { photo: { middle: a }, logo: { middle: b } } = wall;
    const [w, h, r] = [0.457, 0.582, ROUND_SIGN];
    flat(a, 2.993, w + 0.09, h + 0.1, 0);
    flat(b, -0.033, r + 0.33, r + 0.33, 1);
    [[-w, -h, w, -h, 0.6], [w, -h, w, h, 0.75], [w, h, -w, h, 1.3], [-w, h, -w, -h, 1.05]].forEach(([x, z, x2, z2, bright]) => {
        face(...[[x, a[1], z], [x2, a[1], z2], [x2, 3.0, z2], [x, 3.0, z]].map(([px, y, pz]) => [[a[0] + px, y, a[2] + pz], [px, pz], 2, bright]));
    });
    for (let i = 0; i < 72; i++) {
        const [s, t] = [i, i + 1].map((k) => (k / 72) * 2 * Math.PI);
        face(...[[s, b[1]], [t, b[1]], [t, -0.03], [s, -0.03]].map(([angle, y]) => [[b[0] + r * Math.cos(angle), y, b[2] + r * Math.sin(angle)], [0, 0], 3, 1.1 + 0.8 * Math.sin(angle)]));
    }
    flat(a, a[1], w, h, 4);
    flat(b, b[1], r, r, 5);
    for (const [x, y, z, size] of crests) for (const [kind, out, by] of [[7, 0, 0.05], [6, 0.05, 0]]) { // they look to the clinic, so their right side is where x gets smaller
        face(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([px, py]) => [[x - (px + by) * size, y + out, z + (py - by) * size], [px, py], kind]));
    }
    return { columns: [[new Float32Array(points), 3], [new Float32Array(spots), 2], [new Float32Array(looks), 2]], count: points.length / 3 };
}


/* Loading ------------------------------------------------------------------------------------------------ */

/* Undoes what Pack in walk_finish.py did */
async function unpack(blob) {
    const bytes = new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const long = new DataView(bytes.buffer).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + long)));
    let at = 4 + long;
    for (const [name, [size, wide, count]] of Object.entries(head.lists)) {
        const values = new { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }[size](count * wide);
        for (let column = 0; column < wide; column++, at += size * count) {
            for (let i = 0, value = 0; i < count; i++) {
                let step = 0;
                for (let byte = 0; byte < size; byte++) step |= bytes[at + byte * count + i] << (8 * byte);
                value += size < 4 ? step : step & 1 ? -(step + 1) / 2 : step / 2;
                values[i * wide + column] = value;
            }
        }
        head.lists[name] = values;
    }
    return head;
}

/* The picture of a twig with its leaves, and next to it of a flower. Red says how bright it is, green how yellow, blue to which side a leaf is
   turned, and alpha where there is something. The stem begins at the top. */
function drawTwigs() {
    const [look, cut] = [0, 1].map(() => new OffscreenCanvas(512, 256).getContext('2d', { willReadFrequently: true }));
    look.fillStyle = 'rgb(105 110 128)';
    look.fillRect(0, 0, 512, 256);
    let seed = 7;
    const any = (low, high) => { seed = (seed * 16807) % 2147483647; return low + (seed / 2147483647) * (high - low); };
    const both = (work) => [look, cut].forEach((pen) => { pen.save(); work(pen, pen === look); pen.restore(); });

    function leaf(x, y, angle, long, wide, light) {
        const yellow = any(20, 235);
        const half = (pen, side) => {
            pen.beginPath();
            pen.moveTo(0, 0);
            pen.bezierCurveTo(long * 0.12, side * wide * 0.95, long * 0.55, side * wide * 1.1, long, 0);
            pen.closePath();
        };
        both((pen, paints) => {
            pen.translate(x, y);
            pen.rotate(angle);
            for (const side of [-1, 1]) {
                half(pen, side);
                if (paints) {
                    const shade = pen.createLinearGradient(0, 0, long, 0);
                    const tone = light * (side < 0 ? 1.1 : 0.86);
                    [[0, 0.62], [0.35, 1], [1, 1.16]].forEach(([at, much]) => shade.addColorStop(at, `rgb(${Math.min(255, tone * much)} ${yellow} ${side < 0 ? 215 : 40})`));
                    pen.fillStyle = shade;
                    pen.strokeStyle = `rgb(${tone * 0.42} ${yellow} 128)`; // a thin dark edge parts it from the leaf behind it
                    pen.lineWidth = 2.6;
                    pen.stroke();
                } else pen.fillStyle = pen.strokeStyle = '#fff';
                pen.fill();
                if (!paints) { pen.lineWidth = 0.6; pen.stroke(); }
            }
            if (!paints) return;
            pen.strokeStyle = `rgb(${Math.min(255, light * 1.45)} ${yellow} 128)`;
            pen.lineWidth = 1.7;
            pen.beginPath();
            pen.moveTo(0, 0);
            pen.lineTo(long * 0.94, 0);
            pen.stroke();
            pen.globalAlpha = 0.4;
            pen.lineWidth = 0.9;
            for (let i = 1; i < 6; i++) for (const side of [-1, 1]) {
                pen.beginPath();
                pen.moveTo(long * i * 0.14, 0);
                pen.lineTo(long * (i * 0.14 + 0.13), side * wide * 0.62 * Math.sin((i + 0.6) * 0.5));
                pen.stroke();
            }
        });
    }

    both((pen, paints) => {
        pen.strokeStyle = paints ? 'rgb(70 200 128)' : '#fff';
        pen.lineWidth = 4;
        pen.beginPath();
        pen.moveTo(128, 0);
        pen.quadraticCurveTo(116, 110, 130, 205);
        pen.stroke();
    });
    for (let i = 0; i < 13; i++) { // the lower ones first, so that the young ones at the end lie on top
        const t = i / 12;
        const side = i % 2 ? 1 : -1;
        const long = any(78, 102) * (1 - 0.3 * t);
        leaf(128 - 24 * t * (1 - t), 12 + 186 * t, Math.PI / 2 - side * (1.22 - 0.72 * t + any(-0.16, 0.16)), long, long * any(0.19, 0.24), any(100, 156) + 34 * t);
    }
    leaf(130, 194, Math.PI / 2 + 0.06, 60, 13, 178);

    for (let i = 0; i < 6; i++) { // the flower: five petals and more behind them
        const turn = (i / 6) * Math.PI * 2;
        both((pen, paints) => {
            pen.translate(384, 128);
            pen.rotate(turn);
            pen.beginPath();
            pen.ellipse(58, 0, 58, 40, 0, 0, Math.PI * 2);
            if (paints) {
                const shade = pen.createRadialGradient(0, 0, 8, 0, 0, 118);
                shade.addColorStop(0, 'rgb(90 128 128)');
                shade.addColorStop(1, `rgb(${i % 2 ? 205 : 175} 128 ${i % 2 ? 170 : 90})`);
                pen.fillStyle = shade;
            } else pen.fillStyle = '#fff';
            pen.fill();
        });
    }
    const [seen, shape] = [look, cut].map((pen) => pen.getImageData(0, 0, 512, 256).data);
    for (let i = 3; i < seen.length; i += 4) seen[i] = shape[i] ? shape[i - 3] : 0;
    return new Uint8Array(seen.buffer);
}

/* Makes a square for the picture of a twig out of every leaf from Blender: in the same place, turned the same way, and larger */
function cards(points, box, leaves) {
    const out = new Float32Array(points.length);
    for (let i = 0; i < points.length; i++) out[i] = box[i % 3] + (points[i] / 65535) * box[(i % 3) + 3];
    for (let i = 0; i < leaves; i += 4) {
        const p = [0, 1, 2, 3].map((c) => out.slice((i + c) * 3, (i + c) * 3 + 3));
        const middle = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4);
        const along = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
        const long = Math.hypot(...along) || 1e-6;
        let across = [0, 1, 2].map((k) => p[1][k] - p[3][k]);
        const part = across.reduce((sum, value, k) => sum + value * along[k], 0) / long ** 2;
        across = across.map((value, k) => value - along[k] * part);
        const wide = Math.hypot(...across) || 1e-6;
        const [u, v] = [along.map((value) => value * 0.8), across.map((value) => (value / wide) * long * 0.72)];
        [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([a, b], c) => out.set(middle.map((value, k) => value + a * u[k] + b * v[k]), (i + c) * 3));
    }
    return out;
}

/* wall: what hangs on the walls, framed: how the photo looks, and wind: all three from pov.js. The last ones come from things.js and sign.js. */
export async function load(gl, get, small, wall, framed, wind, paper, { cut, free, furnish, block, raise, polish, settle, LEVELS, SUNS, ...codes }) {
    ({ HAZE, ENV, SHADE, SKIN, LIGHT } = codes);
    const head = HEAD();
    const shapes = await get('walk.bin').then(unpack);
    const { lists, parts, flats, plants, grid, lamps, campus } = shapes;
    const loose = cut(shapes); // the things that you can use (things.js)
    free(lists.walls, grid);
    block(lists.walls, grid);

    const programs = {};
    function compile(shaders) {
        for (const [name, codes] of Object.entries(shaders)) {
            const program = gl.createProgram();
            codes.forEach((code, i) => {
                const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
                gl.shaderSource(shader, code);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            });
            gl.linkProgram(program);
            programs[name] = { program, at: new Proxy({}, { get: (known, key) => (known[key] ??= gl.getUniformLocation(program, key)) }) };
        }
        for (const name of Object.keys(shaders)) { // only now, because asking for the first one would wait for it
            const { program } = programs[name];
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(program)} ${gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join(' ')}`);
        }
    }
    const all = shaders(head);
    const rooted = plants.flatMap(({ moves, box: [, , , , , h] }) => (h > 3 ? moves.map((move) => [move[12], move[13], Math.hypot(move[0], move[1], move[2])]) : [])).filter(([, y]) => y < -7);
    compile({ ...all, flat: all.flat.map((code) => code.replace('/*CAMPUS*/', () => campusGround(campus))), splat: splatOf(campus, rooted), wall: hanging(framed) });

    function buffer(values, kind = gl.ARRAY_BUFFER) {
        const made = gl.createBuffer();
        gl.bindBuffer(kind, made);
        gl.bufferData(kind, values, gl.STATIC_DRAW);
        return made;
    }

    /* columns: values, how many for each point, and whether they stay whole numbers */
    function bundle(columns, faces) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        columns.forEach(([values, wide, whole], i) => {
            if (!wide) return; // the light has its own buffer for every sky
            buffer(values);
            gl.enableVertexAttribArray(i);
            const kind = values instanceof Uint16Array ? gl.UNSIGNED_SHORT : values instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT;
            if (whole) gl.vertexAttribIPointer(i, wide, kind, 0, 0);
            else gl.vertexAttribPointer(i, wide, kind, kind !== gl.FLOAT, 0, 0);
        });
        if (faces) buffer(faces, gl.ELEMENT_ARRAY_BUFFER);
        gl.bindVertexArray(null);
        return vao;
    }

    /* Three numbers of two bytes each need padding to be fast */
    const padded = (values) => { const out = new Uint16Array(values.length / 3 * 4); for (let i = 0; i < values.length / 3; i++) out.set(values.subarray(i * 3, i * 3 + 3), i * 4); return out; };
    const solids = bundle([[padded(lists.points), 4], [lists.normals, 2], [lists.shine, 2], [lists.bones, 2, true], [new Uint8Array(1), 0], [lists.cloth, 2]], lists.faces);
    const flat = bundle([[padded(lists['flat.points']), 4], [lists['flat.normals'], 2], [lists['flat.shine'], 2], [lists['flat.uv'], 2], [lists['flat.tint'], 4], [lists['flat.border'], 4]], lists['flat.faces']);
    /* Where the floor is in the picture of its light, and how many dots of it are a metre. The storage room has a piece of its own. */
    const charts = [];
    for (let i = 0; i < flats[0].count; i += 6) {
        const { box: b } = flats[0];
        const corners = [0, 1, 2, 3, 4, 5].map((k) => lists['flat.faces'][flats[0].first + i + k]).map((k) => [...[0, 1, 2].map((c) => b[c] + (lists['flat.points'][k * 3 + c] / 65535) * b[c + 3]), lists['flat.uv'][k * 2] / 16, lists['flat.uv'][k * 2 + 1] / 16]);
        if (corners.some(([, , z]) => Math.abs(z) > 0.004) || lists['flat.tint'][lists['flat.faces'][flats[0].first + i] * 4 + 3] !== 1) continue;
        const [low, high] = [Math.min, Math.max].map((most) => [0, 1, 3, 4].map((c) => most(...corners.map((corner) => corner[c]))));
        if (high[0] - low[0] < 2 || high[1] - low[1] < 2) continue;
        charts.push({ box: [low[0], low[1], high[0], high[1]], left: Math.round(low[2]), up: Math.round(low[3]), wide: Math.round(high[2] - low[2]), high: Math.round(high[3] - low[3]), each: [(high[2] - low[2]) / (high[0] - low[0]), (high[3] - low[3]) / (high[1] - low[1])], start: [low[2], low[3]] });
    }
    plants.forEach((plant, i) => {
        const list = (name) => lists[`plant${i}.${name}`];
        const leafy = plant.leaves[0][1] === 4;
        plant.vao = bundle([leafy ? [cards(list('points'), plant.box, plant.leaves.reduce((sum, [count]) => sum + count * 4, 0)), 3] : [padded(list('points')), 4], [list('normals'), 2], [list('shine'), 2]], list('faces'));
        plant.frame = leafy ? [0, 0, 0, 1, 1, 1] : plant.box; // the box that its points count from
        plant.flowers = plant.leaves.length === 2 ? plant.leaves[0][0] : 0;
        plant.points = list('points').length / 3;
        const [near, far] = plant.far;
        plant.corners = list('faces').length - near - far; // all of its wood and its leaves
        plant.wooden = [[0, plant.woodCorners], [plant.corners, near], [plant.corners + near, far]]; // its wood for near, less near and far away: where it begins, and how many
        const [x, y, z, w, d, h] = plant.box;
        plant.reach = Math.hypot(w, d, h) / 2;
        plant.middle = [x + w / 2, y + d / 2, z + h / 2, 1];
        plant.leaf = [plant.leaves[0][1], plant.leaves.reduce((sum, [count, each]) => sum + count * each, 0)];
        plant.kind = plant.leaf[0] === 5 ? 2 : h > 3 ? 1 : 0; // a palm, a tree or a hedge
        // All leaves of a palm begin in one place, at the top of its trunk
        const starts = [];
        for (let i = 0, at = 0; plant.kind === 2 && i < plant.leaves.length; at += plant.leaves[i][0] * plant.leaves[i][1], i++) starts.push([0, 1, 2].map((c) => plant.box[c] + (list('points')[at * 3 + c] / 65535) * plant.box[c + 3]));
        plant.top = [0, 1, 2].map((c) => starts.reduce((sum, start) => sum + start[c] / starts.length, 0));
        plant.trees = plant.moves.map((move) => {
            const size = Math.hypot(move[0], move[1], move[2]);
            const root = [move[12], move[13]];
            const hub = [0, 1, 2].map((r) => starts.reduce((sum, start) => sum + (start[0] * move[r] + start[1] * move[4 + r] + start[2] * move[8 + r]) / starts.length, move[12 + r]));
            const tall = plant.kind === 2 ? hub[2] - move[14] : h * size;
            // beat: how fast it swings back. A tall tree is slower. far: how far a strong wind bends it, in metres.
            return { root, hub, tall, size, beat: (plant.kind === 2 ? 2.5 : 2.9) / Math.sqrt(size), far: tall * (plant.kind === 2 ? 0.085 : 0.045), some: root[0] * 1.7 + root[1] * 2.3, lean: null, speed: [0, 0] };
        });
    });
    // A tuft of grass: five blades, each with a joint in the middle. After those the same blades without it, for tufts further away.
    const TUFT = 5;
    const turf = bundle([[new Float32Array(Array.from({ length: TUFT }, (_, i) => [[-1, 0], [1, 0], [-0.8, 0.5], [0.8, 0.5], [0, 1]].flatMap((spot) => [...spot, i])).flat()), 3]], new Uint16Array(Array.from({ length: TUFT }, (_, i) => [0, 1, 2, 2, 1, 3, 2, 3, 4].map((corner) => i * 5 + corner)).concat(Array.from({ length: TUFT }, (_, i) => [0, 1, 4].map((corner) => i * 5 + corner))).flat()));
    const screen = bundle([[new Float32Array([-1, -1, 3, -1, -1, 3]), 2]]);
    const square = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    const panes = bundle([[new Float32Array([[0, 0.07, 0.92], [0, 2.99, 0.92], [0, 2.99, 2.63], [0, 0.07, 0.92], [0, 2.99, 2.63], [0, 0.07, 2.63], [0.04, 3.03, 0.92], [3.48, 3.03, 0.92], [3.48, 3.03, 2.63], [0.04, 3.03, 0.92], [3.48, 3.03, 2.63], [0.04, 3.03, 2.63]].flat()), 3]]);
    const hangs = hangingShapes(wall, shapes.campus.crests);
    hangs.vao = bundle(hangs.columns);
    const glows = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2], [new Float32Array(lamps.flat()), 4]]);
    gl.bindVertexArray(glows);
    gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    function texture(kind, wrap, mips) {
        const made = gl.createTexture();
        gl.bindTexture(kind, made);
        for (const [name, value] of [['MIN_FILTER', mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', wrap], ['WRAP_T', wrap === gl.REPEAT && mips === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE], ['WRAP_R', gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, gl[`TEXTURE_${name}`], value);
        return made;
    }

    /* Soft noise in red and green, and hard noise in alpha */
    const grain = texture(gl.TEXTURE_2D, gl.REPEAT, 2);
    const noise = new Uint8Array(256 * 256 * 4);
    const soft = [0, 1].map(() => {
        const sum = new Float32Array(65536);
        for (let size = 8, weight = 1; size <= 128; size *= 2, weight *= 0.6) {
            const dots = Float32Array.from({ length: size * size }, () => Math.random() - 0.5);
            const ease = (t) => t * t * (3 - 2 * t);
            for (let i = 0; i < 65536; i++) {
                const [x, y] = [((i & 255) / 256) * size, ((i >> 8) / 256) * size];
                const [a, b, u, v] = [x | 0, y | 0, ease(x % 1), ease(y % 1)];
                const dot = (dx, dy) => dots[((b + dy) % size) * size + ((a + dx) % size)];
                sum[i] += weight * ((dot(0, 0) * (1 - u) + dot(1, 0) * u) * (1 - v) + (dot(0, 1) * (1 - u) + dot(1, 1) * u) * v);
            }
        }
        return sum;
    });
    for (let i = 0; i < 65536; i++) noise.set([Math.min(255, Math.max(0, 128 + soft[0][i] * 190)), Math.min(255, Math.max(0, 128 + soft[1][i] * 190)), 0, Math.random() * 256], i * 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
    gl.generateMipmap(gl.TEXTURE_2D);

    const twigs = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, drawTwigs());
    gl.generateMipmap(gl.TEXTURE_2D);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); // the ground stays clear when you see it from the side
    gl.bindTexture(gl.TEXTURE_2D, grain);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 2);

    const bark = texture(gl.TEXTURE_2D_ARRAY, gl.REPEAT, 2);
    {
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, 2);
        const [frame, before, { program, at }] = [gl.createFramebuffer(), gl.getParameter(gl.FRAMEBUFFER_BINDING), programs.bark];
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, 512, 512);
        gl.disable(gl.BLEND);
        gl.useProgram(program);
        gl.bindVertexArray(screen);
        for (const layer of [0, 1]) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, bark, 0, layer);
            gl.uniform1f(at.palm, layer);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        gl.deleteFramebuffer(frame);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }

    /* The light on a trunk still has the stripes of the bark from Blender in it. So every point takes the light of the wood around it, on its
       own side of the trunk. Returns for each point of the wood its neighbours, and how much they count. */
    function around(plant, i) {
        const [points, normals] = ['points', 'normals'].map((name) => lists[`plant${i}.${name}`]);
        const first = plant.leaf[1];
        const top = plant.kind === 2 && plant.top;
        const wood = Array.from({ length: plant.wood }, (_, k) => {
            const p = [0, 1, 2].map((c) => plant.box[c] + (points[(first + k) * 3 + c] / 65535) * plant.box[c + 3]);
            const [a, b] = [0, 1].map((c) => normals[(first + k) * 2 + c] / 127.5 - 1);
            let n = [a, b, 1 - Math.abs(a) - Math.abs(b)];
            if (n[2] < 0) n = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1), n[2]];
            const size = Math.hypot(...n);
            return { k, p, n: n.map((value) => value / size), on: !top || (p[2] < top[2] - 0.17 && Math.hypot(p[0] - top[0] * p[2] / top[2], p[1] - top[1] * p[2] / top[2]) < 0.32) };
        }).filter(({ on }) => on);
        return wood.map(({ k, p, n }) => {
            const near = [];
            for (const other of wood) {
                const far = Math.hypot(p[0] - other.p[0], p[1] - other.p[1], p[2] - other.p[2]);
                const same = n[0] * other.n[0] + n[1] * other.n[1] + n[2] * other.n[2];
                if (far < 0.5 && same > 0.2) near.push(first + other.k, Math.exp(-((far / 0.19) ** 2)) * same ** 3);
            }
            return [first + k, new Float32Array(near)];
        });
    }
    plants.forEach((plant, i) => { plant.around = plant.kind ? around(plant, i) : []; });

    /* Which points are the top of the papers on the desk: the paper that you write on takes its light from there */
    const papers = new Set();
    for (const part of parts) {
        if (part.person || !part.name.startsWith('clinic')) continue;
        for (let i = part.first; i < part.first + part.counts[0]; i++) {
            const [x, y, z] = [0, 1, 2].map((c) => part.box[c] + (lists.points[lists.faces[i] * 3 + c] / 65535) * part.box[c + 3]);
            if (z > paper.middle[2] - 0.006 && z < paper.middle[2] + 0.004 && Math.hypot(x - paper.middle[0], y - paper.middle[1]) < 0.2) papers.add(lists.faces[i]);
        }
    }

    let light; // of the sky that you see now

    /* Gets the light and the pictures of a sky. Returns what puts them in place. */
    /* Takes the clouds out of the picture of the sky. Returns the new picture. */
    function clean(raw, puffs, sky, wide, high) {
        const { program, at } = programs.clean;
        const { stops, light: spot, rings, stars } = SKIES[sky];
        const made = texture(gl.TEXTURE_2D, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const [frame, before] = [gl.createFramebuffer(), gl.getParameter(gl.FRAMEBUFFER_BINDING)];
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
        gl.viewport(0, 0, wide, high);
        gl.disable(gl.BLEND);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE11);
        gl.bindTexture(gl.TEXTURE_2D, raw);
        gl.uniform1i(at.raw, 11);
        gl.activeTexture(gl.TEXTURE14);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, puffs);
        gl.uniform1i(at.puffs, 14);
        gl.uniform4fv(at.stops, stops.flat().flatMap(([up, colour]) => [colour >> 16, (colour >> 8) & 255, colour & 255].map((value) => value / 255).concat(up)));
        gl.uniform4fv(at.rings, rings.flatMap(([size, strong]) => [size, strong, 0, 0]));
        gl.uniform3fv(at.tints, rings.flatMap((ring) => ring.slice(2)));
        gl.uniform4fv(at.puff, CLOUDS.flatMap(([turn, up, size, kind, side]) => [turn, up, size, (kind + 1) * side]));
        gl.uniform3fv(at.shapes, SHAPES);
        gl.uniform2fv(at.light, spot);
        gl.uniform1f(at.stars, stars);
        gl.bindVertexArray(screen);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        gl.deleteFramebuffer(frame);
        gl.deleteTexture(raw);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        return made;
    }

    async function prepare(sky) {
        const bitmap = (name) => get(name).then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
        const puff = (name) => get(`${name}-${sky}.webp`).then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'premultiply', resizeWidth: 512, resizeHeight: 256, resizeQuality: 'high' }));
        const [puffs, points, far, map, mirrors, tones] = await Promise.all([Promise.all(['cloud1', 'cloud2', 'plane'].map(puff)), get(`walk-${sky}.bin`).then(unpack), bitmap(`walk-${sky}-far${small ? '-small' : ''}.webp`), bitmap(`walk-${sky}-map.webp`), bitmap(`walk-${sky}-mirror.webp`), bitmap(`walk-${sky}-tone.png`)]);
        return () => {
            const made = { sky, top: points.top, textures: [], buffers: [], floor: things.lightOf(map, points.top, charts) };
            const picture = (image, wrap, mips) => {
                made.textures.push(texture(gl.TEXTURE_2D, wrap, mips));
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
                if (mips) gl.generateMipmap(gl.TEXTURE_2D);
            };
            picture(far, gl.REPEAT);
            made.puffs = texture(gl.TEXTURE_2D_ARRAY, gl.CLAMP_TO_EDGE, 1);
            gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, 512, 256, 3);
            puffs.forEach((image, i) => {
                gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
                image.close();
            });
            gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
            made.textures[0] = clean(made.textures[0], made.puffs, sky, far.width, far.height);
            picture(map, gl.CLAMP_TO_EDGE);
            picture(mirrors, gl.REPEAT, 1);
            const sheet = new OffscreenCanvas(1024, 32).getContext('2d');
            sheet.drawImage(tones, 0, 0);
            const flatTones = sheet.getImageData(0, 0, 1024, 32).data;
            const cube = new Uint8Array(32 * 32 * 32 * 4);
            for (let b = 0; b < 32; b++) for (let g = 0; g < 32; g++) cube.set(flatTones.subarray((g * 1024 + b * 32) * 4, (g * 1024 + b * 32 + 32) * 4), (b * 1024 + g * 32) * 4);
            made.textures.push(texture(gl.TEXTURE_3D, gl.CLAMP_TO_EDGE));
            gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, cube);
            [far, map, mirrors, tones].forEach((image) => image.close());

            made.solid = buffer(points.lists.solid);
            made.plants = plants.map((plant, i) => { // one colour for each leaf, and here one for each of its corners
                const from = points.lists[`plant${i}`];
                const colours = new Uint32Array(from.buffer, 0, from.length / 4);
                const out = new Uint32Array(plant.points * plant.moves.length);
                for (let at = 0, read = 0; at < out.length;) {
                    for (const [count, each] of plant.leaves) for (let leaf = 0; leaf < count; leaf++, at += each) out.fill(colours[read++], at, at + each);
                    out.set(colours.subarray(read, read += plant.wood), at);
                    at += plant.wood;
                }
                const bytes = new Uint8Array(out.buffer);
                for (let one = 0; one < plant.moves.length && plant.around.length; one++) {
                    const start = one * plant.points * 4;
                    const smooth = plant.around.map(([, near]) => {
                        const sum = [0, 0, 0, 0];
                        for (let k = 0; k < near.length; k += 2) {
                            const spot = start + near[k] * 4;
                            const strong = (near[k + 1] * 2 ** (bytes[spot + 3] - 128)) / 255;
                            for (let c = 0; c < 3; c++) sum[c] += bytes[spot + c] * strong;
                            sum[3] += near[k + 1];
                        }
                        return sum.slice(0, 3).map((value) => value / sum[3]);
                    });
                    plant.around.forEach(([point], k) => {
                        const power = Math.ceil(Math.log2(Math.max(...smooth[k], 1e-6)));
                        bytes.set([...smooth[k].map((value) => Math.round((value / 2 ** power) * 255)), power + 128], start + point * 4);
                    });
                }
                return buffer(out);
            });
            const onPaper = [...papers].map((point) => { const [r, g, b, e] = points.lists.solid.subarray(point * 4, point * 4 + 4); return [r, g, b].map((v) => (v / 255) * 2 ** (e - 128)); }).sort((a, b) => b[1] - a[1]);
            const best = onPaper.slice(0, Math.ceil(onPaper.length / 2)); // the others are on the sides, where it is dark
            made.paper = [0, 1, 2].map((c) => best.reduce((sum, one) => sum + one[c], 0) / Math.max(best.length, 1));
            const colours = (list) => Array.from({ length: list.length / 4 }, (_, i) => { const [r, g, b, e] = list.subarray(i * 4, i * 4 + 4); return [r, g, b].map((v) => (v / 255) * 2 ** (e - 128)); });
            made.air = colours(points.lists.air);
            made.store = colours(points.lists.store); // six for every place on the shelves, and at the end six for the middle of the room
            made.inner = [0, 1, 2].map((i) => made.store.slice(-6).reduce((sum, side) => sum + side[i] / 6, 0));
            const old = light;
            light = made;
            old?.textures.forEach((one) => gl.deleteTexture(one));
            if (old) gl.deleteTexture(old.puffs);
            if (old?.field) [old.field.picture, old.field.lying].forEach((one) => gl.deleteTexture(one));
            [old?.solid, ...(old?.plants ?? [])].forEach((one) => one && gl.deleteBuffer(one));
        };
    }


    /* Walls: how far every spot is from the next one ---------------------------------------------------------- */

    const [X0, Y0, CELL, WIDE, HIGH] = grid;
    function room(x, y) {
        const wall = Math.min(fixed(x, y), around_ ? Math.max(0, Math.hypot(x - things.chair.place[0], y - things.chair.place[1]) - 0.3) : 9);
        if (x < END - 1 || x > END + 1.5) return wall;
        const [[ax, ay], [bx, by]] = leaf; // the door of the storage room is a wall that moves
        const part = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (4 * HALF * HALF), 0), 1);
        return Math.min(wall, Math.max(0, Math.hypot(x - ax - part * (bx - ax), y - ay - part * (by - ay)) - 0.03));
    }
    function fixed(x, y) {
        const [u, v] = [Math.min(Math.max((x - X0) / CELL - 0.5, 0), WIDE - 1.001), Math.min(Math.max((y - Y0) / CELL - 0.5, 0), HIGH - 1.001)];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const value = (a, b) => lists.walls[(j + b) * WIDE + i + a];
        const [s, t] = [u - i, v - j];
        return ((value(0, 0) * (1 - s) + value(1, 0) * s) * (1 - t) + (value(0, 1) * (1 - s) + value(1, 1) * s) * t) * 0.02;
    }
    let around_ = false; // whether the chair is a wall too. It is when you look for a way, but when you walk against it, it rolls.
    const BODY = 0.27; // half as wide as you
    const body = (x, y) => (x > 4.3 && x < 5.8 && y > 1.2 && y < 2 ? 0.17 : BODY); // between the desk and the chair of the nurse you go sideways


    /* The storage room: its door turns into it, until it rests against the wall */
    const [END, DOOR, HALF] = shapes.store.door;
    const [WEST, SOUTH, EAST, NORTH] = shapes.store.room;
    const door = { open: false, share: 0, home: new Float32Array(16) };
    const stores = (x, y) => x > WEST - 0.05 && x < EAST && y > SOUTH && y < NORTH; // is that in the storage room?
    let leaf; // from the hinge to the handle

    function swing(ms) {
        door.share = Math.min(Math.max(door.share + (door.open ? ms / 1000 : -ms / 720), 0), 1);
        const angle = -168 * RAD * (door.open ? 1 - (1 - door.share) ** 2.6 : door.share ** 1.5);
        const [[hx, hy], c, s] = [shapes.store.hinge, Math.cos(angle), Math.sin(angle)];
        const [mx, my] = [hx - c * hx + s * hy, hy - s * hx - c * hy];
        door.home.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, mx, my, 0, 1]);
        leaf = [[END, DOOR - HALF], [END, DOOR + HALF]].map(([x, y]) => [c * x - s * y + mx, s * x + c * y + my]);
    }
    Object.assign(door, { open: true, share: 1 });
    swing(0);
    const OPEN = leaf;
    Object.assign(door, { open: false, share: 0 });
    swing(0);

    /* You see the ground on the other side of that wall only through the open door */
    function through(eye, [x, y]) {
        if (stores(...eye) === stores(x, y)) return true;
        const part = (END - eye[0]) / (x - eye[0]);
        return door.share > 0.6 && part > 0 && part < 1 && Math.abs(eye[1] + (y - eye[1]) * part - DOOR) < HALF && eye[2] * (1 - part) < 2.05;
    }

    /* Where you are after a step. Along a wall you slide. */
    function walk([x, y], [dx, dy]) {
        const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.08));
        const start = [x, y];
        for (let i = 0; i < pieces; i++) {
            [x, y] = [x + dx / pieces, y + dy / pieces];
            for (let again = 0; again < 4; again++) {
                const away = body(x, y) - room(x, y);
                if (away <= 0) break;
                const [gx, gy] = [room(x + 0.06, y) - room(x - 0.06, y), room(x, y + 0.06) - room(x, y - 0.06)];
                const long = Math.hypot(gx, gy) || 1;
                [x, y] = [x + (gx / long) * away, y + (gy / long) * away];
            }
            [x, y] = things.bump([x, y], [dx / pieces, dy / pieces]);
            const [ax, ay] = [x - doctor.place[0], y - doctor.place[1]];
            const near = Math.hypot(ax, ay);
            if (near < 0.6) [x, y] = [x + (ax / (near || 1)) * (0.6 - near), y + (ay / (near || 1)) * (0.6 - near)];
        }
        return room(x, y) > body(x, y) * 0.6 ? [x, y] : start;
    }

    /* Whether somebody walks on the concrete or the track of the college, and not on its lawn */
    function paved(x, y) {
        const { roads, paved: [x0, y0, x1, y1], walks = [] } = campus;
        if (walks.some(([a, b, c, d]) => x > a && x < c && y > b && y < d)) return true;
        if (x > x0 && x < x1 && y > y0 && y < y1) return true;
        return roads.some(([ax, ay, bx, by, half]) => {
            const part = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0), 1);
            return Math.hypot(x - ax - part * (bx - ax), y - ay - part * (by - ay)) < half;
        });
    }

    /* How high the ground is */
    function ground(x, y) {
        if (x > -0.07 && x < 12.55 && y > -0.05 && y < 3.12) return 0;
        if (y < -7 && (campus.walks ?? []).some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) return -0.122 + campus.kerb; // a sidewalk
        return y < 0 ? -0.105 : -0.045 - (Math.min(Math.max((y - 3.4) / 5.5, 0), 1) ** 1.4) * 0.75;
    }

    /* The way from one spot to another around everything that stands there, as a list of corners. It may go through the door, which opens for you. */
    function route(from, to) {
        const now = leaf;
        leaf = OPEN;
        around_ = Math.hypot(from[0] - things.chair.place[0], from[1] - things.chair.place[1]) > 0.62 && !things.chair.held;
        let found = search(from, to);
        if (around_ && !found.length) { // the chair is in the way, so you push it
            around_ = false;
            found = search(from, to);
        }
        around_ = false;
        leaf = now;
        return found;
    }

    function search(from, to) {
        const step = 0.2;
        const [x0, y0] = [X0 + 0.1, Y0 + 0.1]; // so that the middle of the door and of the narrow gap are on the way
        const wide = Math.floor((WIDE * CELL) / step);
        const cell = ([x, y]) => Math.round((y - y0) / step) * wide + Math.round((x - x0) / step);
        const spot = (c) => [x0 + (c % wide) * step, y0 + Math.floor(c / wide) * step];
        const [begin, goal] = [cell(from), cell(to)];
        const [gx, gy] = spot(goal);
        const came = new Map([[begin, -1]]);
        const cost = new Map([[begin, 0]]);
        const lists_ = []; // open cells, sorted by how long the whole way would be
        const put = (c, value) => { (lists_[Math.floor(value * 5)] ??= []).push(c); };
        put(begin, 0);
        for (let level = 0; level < lists_.length; level++) {
            for (const c of lists_[level] ?? []) {
                if (c === goal) {
                    const all = [to];
                    for (let at_ = came.get(goal); at_ !== -1; at_ = came.get(at_)) all.unshift(spot(at_));
                    const short = [from]; // leaves out corners that are not needed
                    const free = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1); for (let i = 1; i < n; i++) { const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]; if (room(...p) < body(...p) + 0.02) return false; } return true; };
                    for (let i = 1; i < all.length; i++) if (i === all.length - 1 || !free(short.at(-1), all[i + 1])) short.push(all[i]);
                    return short.slice(1);
                }
                const [x, y] = spot(c);
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                    const next = c + dy * wide + dx;
                    const [nx, ny] = [x + dx * step, y + dy * step];
                    const space = room(nx, ny);
                    if (space < body(nx, ny) + 0.03) continue;
                    const total = cost.get(c) + Math.hypot(dx, dy) * step * (space < 0.5 ? 1.4 : 1);
                    if (total >= (cost.get(next) ?? Infinity)) continue;
                    cost.set(next, total);
                    came.set(next, c);
                    put(next, Math.max(total + Math.hypot(gx - nx, gy - ny), level / 5));
                }
            }
        }
        return [];
    }

    /* The spot on the ground that you point at, if you can stand there */
    function pointed(eye, way) {
        let height = -0.1;
        let spot;
        for (let i = 0; i < 4; i++) {
            const long = (height - eye[2]) / way[2];
            if (long <= 0 || long > 32) return null;
            spot = [eye[0] + way[0] * long, eye[1] + way[1] * long];
            height = ground(...spot);
        }
        if (!through(eye, spot)) return null;
        for (let i = 0; i < 6 && room(...spot) < BODY + 0.05; i++) {
            const [gx, gy] = [room(spot[0] + 0.1, spot[1]) - room(spot[0] - 0.1, spot[1]), room(spot[0], spot[1] + 0.1) - room(spot[0], spot[1] - 0.1)];
            const size = Math.hypot(gx, gy);
            if (!size) return null;
            spot = [spot[0] + (gx / size) * 0.12, spot[1] + (gy / size) * 0.12];
        }
        return room(...spot) < BODY + 0.05 ? null : spot;
    }


    /* People -------------------------------------------------------------------------------------------------- */

    const people = Object.fromEntries(parts.filter((part) => part.person).map((part) => [part.person, {
        part, place: [...part.place], turn: part.turn * RAD, head: [0, 0], blink: 2000 + Math.random() * 3000, low: 0,
        bones: new Float32Array(176), home: new Float32Array(16),
    }]));
    const doctor = Object.assign(people.doctor, { phase: 0, pace: 0, goal: 0, wait: 2500, first: people.doctor.part.place, firstTurn: people.doctor.turn });
    const ROUND = [[6.2, -1.9], [-2.2, -2.4], [-9.5, -4.2], [2.2, -4.9], [12.6, -3.0]]; // where the doctor walks
    const REST = { hip: [0.004, 0.86], knee: [-0.006, 0.47], foot: [0.017, 0.092] }; // his legs when he stands: how far back, and how high

    /* One leg of a walk, like in people.py: where the ankle is, how high, and the angle of the foot */
    function stride(phase) {
        const [reach, stand] = [0.92 * 0.58, 0.58];
        if (phase < stand) {
            const t = phase / stand;
            const [land, push] = [Math.max(0, 1 - t / 0.16), Math.max(0, (t - 0.6) / 0.4) ** 1.5];
            return [reach * (0.5 - t) + 0.03 * push, 0.082 + 0.125 * Math.sin(40 * push * RAD) + 0.012 * land, 17 * land - 40 * push];
        }
        const t = (phase - stand) / (1 - stand);
        const ease = t * t * (3 - 2 * t);
        return [reach * (ease - 0.5) + 0.03 * (1 - t), 0.082 + 0.125 * Math.sin(40 * RAD) * (1 - t) ** 2 + 0.06 * Math.sin(Math.PI * t) + 0.012 * t ** 3, -40 * (1 - t) ** 1.6 + 17 * t ** 2];
    }

    /* Turns a bone around a point: x first and then z, in radians. to: where the point goes. */
    function bone(person, number, [px, py, pz], x, z = 0, y = 0, [tx, ty, tz] = [px, py, pz]) {
        const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
        const m = [[cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx], [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx], [-sy, cy * sx, cy * cx]];
        const move = [tx, ty, tz].map((t, i) => t - m[i][0] * px - m[i][1] * py - m[i][2] * pz);
        person.bones.set([m[0][0], m[1][0], m[2][0], 0, m[0][1], m[1][1], m[2][1], 0, m[0][2], m[1][2], m[2][2], 0, ...move, 1], number * 16);
    }

    /* A bone that sits on another one */
    function follow(person, number, parent) {
        const [a, b] = [person.bones.slice(parent * 16, parent * 16 + 16), person.bones.slice(number * 16, number * 16 + 16)];
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) person.bones[number * 16 + c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }

    function legs(person) {
        const { scale } = person.part;
        const { phase, pace } = person;
        person.low = pace * (0.844 - 0.016 * Math.cos(4 * Math.PI * phase) - 0.86);
        [0, 1].forEach((side) => {
            const [ahead, high, angle] = stride((phase + side * 0.5) % 1);
            const foot = [REST.foot[0] * (1 - pace) + (REST.hip[0] - ahead) * pace, REST.foot[1] * (1 - pace) + (high + 0.01 - (person.low / (pace || 1))) * pace];
            const [thigh, shin] = [0.402, 0.388];
            const [dy, dz] = [foot[0] - REST.hip[0], foot[1] - REST.hip[1]];
            const long = Math.min(Math.hypot(dy, dz), thigh + shin - 0.002);
            const way = Math.atan2(-dy, -dz) + Math.acos((thigh ** 2 + long ** 2 - shin ** 2) / (2 * thigh * long));
            const bent = [REST.hip[0] - thigh * Math.sin(way), REST.hip[1] - thigh * Math.cos(way)];
            const knee = [0, 1].map((i) => REST.knee[i] * (1 - pace) + bent[i] * pace);
            const x = (side ? 1 : -1) * 0.09 * scale;
            const at = ([y, z]) => [x, y * scale, z * scale];
            const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
            bone(person, 5 + side * 3, at(REST.hip), angleOf(REST.hip, knee) - angleOf(REST.hip, REST.knee));
            bone(person, 6 + side * 3, at(REST.knee), angleOf(knee, foot) - angleOf(REST.knee, REST.foot), 0, 0, at(knee));
            bone(person, 7 + side * 3, at(REST.foot), angle * RAD * pace, 0, 0, at(foot));
        });
    }

    const nearer = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // the shortest way from one direction to another

    /* The doctor walks up and down the path. When you stand close to him he stops and turns to you. */
    function round(ms, eye) {
        const near = Math.hypot(eye[0] - doctor.place[0], eye[1] - doctor.place[1]);
        const goal = ROUND[doctor.goal];
        const [dx, dy] = [goal[0] - doctor.place[0], goal[1] - doctor.place[1]];
        let way = Math.atan2(dx, -dy);
        let speed = 0;
        if (near < 2) {
            way = Math.atan2(eye[0] - doctor.place[0], doctor.place[1] - eye[1]);
            doctor.wait = 1200;
        } else if (doctor.wait > 0) {
            doctor.wait -= ms;
            way = doctor.turn;
        } else if (Math.hypot(dx, dy) < 0.25) {
            doctor.goal = (doctor.goal + 1) % ROUND.length;
            doctor.wait = doctor.goal === 1 ? 6000 : 1500;
        } else speed = Math.max(0, Math.cos(nearer(doctor.turn, way)));
        doctor.turn += nearer(doctor.turn, way) * (1 - Math.exp(-ms / 260));
        doctor.pace += (speed - doctor.pace) * (1 - Math.exp(-ms / 180));
        if (doctor.pace < 0.01 && !speed) doctor.pace = 0;
        const step = (doctor.pace * ms) / 1000;
        doctor.phase = (doctor.phase + step / (0.92 * doctor.part.scale)) % 1;
        doctor.place[0] += Math.sin(doctor.turn) * step;
        doctor.place[1] -= Math.cos(doctor.turn) * step;
    }

    const LOOKS = { nurse: [2.9, 0.92, 1.6], student: [3.98, 1.5, 1.7] }; // at whom they look when you are far away

    let heard = null; // what town.js says about the next car
    function live(ms, time, eye, calm, honk) {
        bend(ms, (time / 1000) % 10000, calm);
        if (!calm) round(ms, eye);
        swing(calm ? 2000 : ms);
        for (const [who, person] of Object.entries(people)) {
            const { pivots, scale } = person.part;
            const [x, y, z] = person.place;
            const [c, s] = [Math.cos(person.turn), Math.sin(person.turn)];
            const near = Math.hypot(eye[0] - x, eye[1] - y);
            const at = near < 6 ? eye : LOOKS[who];
            let goal = who === 'waiting' ? [0, 20 * RAD] : [0, 0]; // he reads on his phone
            if (at) {
                const [wx, wy, wz] = [at[0] - x, at[1] - y, at[2] - z];
                const [lx, ly, lz] = [wx * c + wy * s - pivots.head[0], -wx * s + wy * c - pivots.head[1], wz - pivots.head[2]];
                const turn = Math.atan2(lx, -ly);
                if (Math.abs(turn) < 1.9) goal = [Math.min(Math.max(turn, -1.35), 1.35), Math.min(Math.max(Math.atan2(-lz, Math.hypot(lx, ly)), -0.6), 0.6)];
            }
            const share = 1 - Math.exp(-ms / 240);
            person.head = person.head.map((angle, i) => angle + (goal[i] - angle) * share);
            person.bones.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
            bone(person, 1, pivots.head, person.head[1] * 0.65, person.head[0] * 0.7);
            for (const [i, name] of [[2, 'eye 0'], [3, 'eye 1']]) {
                bone(person, i, pivots[name], person.head[1] * 0.35, person.head[0] * 0.3);
                follow(person, i, 1);
            }
            if (pivots.arm) { // she waves when you come close, and then every 9 seconds
                const since = time % 9000;
                bone(person, 4, pivots.arm, 0, 0, calm || since > 1920 || near > 7 ? 0 : 13 * RAD * Math.sin((since / 640) * Math.PI * 2));
            }
            if (who === 'doctor') legs(person);
            if (time > person.blink + 140) person.blink = time + 2400 + Math.random() * 3600;
            person.shut = !calm && time > person.blink;
            const breath = calm ? 0 : 0.0025 * Math.sin(time / 900 + x);
            person.home.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z + person.low * scale + breath, 1]);
        }
        heard = town.live(ms, eye, { wind, trees: woods, sky: light?.sky ?? 'day', calm, honk, waits: Boolean(grab) });
    }

    /* The wind bends every tree. It swings back like a spring, too far at first, and comes to rest slowly. */
    let blows = 1;
    let drifted = 0; // for how many seconds the clouds have moved
    const FLIGHT = { every: 78, long: 40, from: -125, to: -10 }; // in seconds and degrees

    /* Where the plane is, or null. number: how many came before. loud: whether you hear it. */
    function plane() {
        const [number, share] = [Math.floor((drifted + 66) / FLIGHT.every), ((drifted + 66) % FLIGHT.every) / FLIGHT.long];
        return share < 1 ? { number, share, turn: FLIGHT.from + (FLIGHT.to - FLIGHT.from) * share, loud: share > 0.25 && share < 0.5 } : null;
    }
    const woods = plants.filter(({ kind }) => kind).flatMap(({ trees }) => trees);
    function bend(ms, now, calm) {
        blows = calm ? 0 : 1;
        drifted += (blows * ms) / 1000;
        for (const tree of woods) {
            const { root: [x, y], beat, far, some } = tree;
            const strong = wind.at(x, y, now) * blows;
            const ahead = far * strong * (1 + 0.16 * Math.sin(now * beat * 1.03 + some));
            const aside = far * strong * 0.3 * Math.sin(now * beat * 0.9 + some * 2);
            const goal = [wind.way[0] * ahead - wind.way[1] * aside, wind.way[1] * ahead + wind.way[0] * aside];
            tree.lean ??= goal;
            for (let left = ms / 1000; left > 0; left -= 0.02) {
                const t = Math.min(left, 0.02);
                tree.speed = tree.speed.map((value, i) => value + (beat * beat * (goal[i] - tree.lean[i]) - 0.3 * beat * value) * t);
                tree.lean = tree.lean.map((value, i) => value + tree.speed[i] * t);
            }
        }
    }

    /* How loud you hear the leaves, and from which side: the trees near you, when a gust is in them */
    function rustle(eye, turn, now) {
        let [loud, side] = [0, 0];
        for (const { root: [x, y], size } of woods) {
            const [dx, dy] = [x - eye[0], y - eye[1]];
            const part = (size * wind.at(x, y, now)) / (1 + (dx * dx + dy * dy) / 30);
            loud += part;
            side += part * Math.sin(Math.atan2(dx, dy) - turn);
        }
        return [Math.min(loud * 0.5, 1.2), (side / (loud || 1)) * 0.7];
    }

    const things = furnish(gl, loose, { compile, bundle, HEAD: head, GUST, fixed, stores, people, box: (at, [x, y, z, a, b, c]) => { gl.uniform3f(at.low, x, y, z); gl.uniform3f(at.size, a, b, c); } });

    const sign = raise(gl, { compile, bundle, HEAD: head, small }); // the carnival sign on the way to the school
    const shine = polish(gl, { compile, screen, grain, programs });
    const town = settle(gl, { compile, bundle, HEAD: head, ENV, small, room: fixed, campus });
    let level = LEVELS.medium;
    const since = () => (SUNS[light.sky].lamps ? town.evening() : -1); // for how long the evening is there

    /* Where earth and gravel lie, and where the water of the sea runs: two pictures that are made once */
    const splat = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, 1);
    {
        const [wide, high] = [1024, 1228];
        gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, wide, high);
        const [frame, before, { program, at }] = [gl.createFramebuffer(), gl.getParameter(gl.FRAMEBUFFER_BINDING), programs.splat];
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, splat, 0);
        gl.viewport(0, 0, wide, high);
        gl.disable(gl.BLEND);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, grain);
        gl.uniform1i(at.grain, 6);
        gl.uniform4f(at.spread, -108, -165, 150, 180);
        gl.bindVertexArray(screen);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        gl.deleteFramebuffer(frame);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.activeTexture(gl.TEXTURE24);
        gl.bindTexture(gl.TEXTURE_2D, splat);
        gl.generateMipmap(gl.TEXTURE_2D);
    }
    const flows = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE);
    {
        const [wide, high] = [256, 64];
        const values = new Uint8Array(wide * high * 4);
        const shore = (x) => 10.1 + 0.55 * Math.sin(x * 0.31 + 0.6) + 0.28 * Math.sin(x * 0.83) + 0.1 * Math.sin(x * 2.1); // like in inside.py
        for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
            const [x, y] = [-60 + ((i + 0.5) / wide) * 100, 7 + ((j + 0.5) / high) * 26];
            const [out, slope] = [Math.max(y - shore(x), 0), (shore(x + 0.2) - shore(x - 0.2)) / 0.4];
            const calm = Math.exp(-out / 5); // near the beach the water runs along it, and far away to the land
            const along = [1, slope].map((value) => value / Math.hypot(1, slope));
            const swirl = 0.45 * Math.sin(x * 0.17 + y * 0.31) * (1 - calm);
            const way = [along[0] * (0.25 + 0.55 * calm) + swirl, along[1] * 0.8 * calm - 0.75 * (1 - calm * 0.7)];
            values.set([128 + way[0] * 120, 128 + way[1] * 120, 255 * calm, 255], (j * wide + i) * 4);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, values);
    }

    /* The light in the air at a place, from six sides */
    function air([x, y]) {
        const [xs, ys] = [17, [-5.2, -3.4, -1.6]];
        const u = Math.min(Math.max((x + 14) / 2, 0), xs - 1.001);
        const v = Math.min(Math.max((y - ys[0]) / 1.8, 0), 1.999);
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const out = [];
        for (let side = 0; side < 6; side++) for (let c = 0; c < 3; c++) {
            const value = (a, b) => light.air[((j + b) * xs + i + a) * 6 + side][c];
            out.push((value(0, 0) * (1 - u + i) + value(1, 0) * (u - i)) * (1 - v + j) + (value(0, 1) * (1 - u + i) + value(1, 1) * (u - i)) * (v - j));
        }
        return out;
    }

    /* The same light as somebody feels it who stands turned */
    function turned(sides, turn) {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const at = (x, y) => [0, 1, 2].map((i) => sides[(x > 0 ? 0 : 1) * 3 + i] * x * x + sides[(y > 0 ? 2 : 3) * 3 + i] * y * y);
        return [...at(c, s), ...at(-c, -s), ...at(-s, c), ...at(s, -c), ...sides.slice(12)];
    }


    /* Drawing ------------------------------------------------------------------------------------------------- */

    const NEAR = 0.07;
    const FAR = 420;
    const MANY = [[0.54, 0.4, 0.27, 0.18], [0.62, 0.5, 0.36, 0.26], [1, 1, 0.7, 0.45]]; // how many of its leaves a hedge, a tree and a palm need: near you, and further and further away. A twig has many leaves, so not all of them.
    const samples = gl.getParameter(gl.SAMPLES) > 0; // whether the browser smooths edges
    const LAWN = { area: [-108, -165, 150, 180], size: small ? [1024, 1229] : [1706, 2048], square: 2.5, dense: small ? 340 : 600, near: small ? 3 : 4.2, far: small ? 11 : 18 };

    /* Draws the ground from above, once for every sky: the grass takes its colour and its light from there, and grows only where the lawn is open. */
    function survey(use, box) {
        const { picture, squares } = above(use, box, 1, ...LAWN.size);
        return { picture, squares, lying: above(use, box, 2, LAWN.size[0] >> 1, LAWN.size[1] >> 1).picture };
    }
    /* plan: 1 for the colour of the ground, and 2 for only the light on it (town.js) */
    function above(use, box, plan, wide, high) {
        const [x, y, w, d] = LAWN.area;
        gl.activeTexture(gl.TEXTURE11);
        const picture = texture(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const [frame, depth] = [gl.createFramebuffer(), gl.createRenderbuffer()];
        const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, wide, high);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        gl.viewport(0, 0, wide, high);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.colorMask(true, true, true, true);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const [low, top] = [-2, 0.35]; // what is higher than this stands on the lawn, and you see through it
        const down = new Float32Array([2 / w, 0, 0, 0, 0, 2 / d, 0, 0, 0, 0, -2 / (top - low), 0, (-2 * x) / w - 1, (-2 * y) / d - 1, (top + low) / (top - low), 1]);

        let at = use('solid');
        gl.uniformMatrix4fv(at.clip, false, down);
        gl.colorMask(false, false, false, false);
        gl.bindVertexArray(solids);
        gl.disableVertexAttribArray(4);
        gl.uniform1f(at.people, 0);
        gl.uniform1f(at.moves, 0);
        gl.uniformMatrix4fv(at.home, false, IDENTITY);
        for (const part of parts) {
            if (people[part.person] || part.name === 'door 0') continue;
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.counts[0], gl.UNSIGNED_INT, part.first * 4);
        }
        gl.colorMask(true, true, true, true);
        at = use('flat');
        gl.uniformMatrix4fv(at.clip, false, down);
        gl.uniform1f(at.plan, plan);
        gl.bindVertexArray(flat);
        gl.uniform2fv(at.sheet, shapes.map);
        for (const part of flats) {
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4);
        }
        gl.uniform1f(at.plan, 0);

        const squares = [];
        const seen = plan === 1 && new Uint8Array(wide * high * 4);
        if (seen) {
        gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, seen);
        for (let i = 0; i < w / LAWN.square; i++) for (let j = 0; j < d / LAWN.square; j++) {
            const spot = (k, from, long, many) => Math.min(many - 1, Math.floor(((k * LAWN.square) / long) * many));
            let open = false;
            for (let a = 0; a <= 8 && !open; a++) for (let b = 0; b <= 8; b++) open ||= seen[(spot(j + b / 8, y, d, high) * wide + spot(i + a / 8, x, w, wide)) * 4 + 3] > 140;
            if (open) squares.push([x + i * LAWN.square, y + j * LAWN.square]);
        }
        town.grow((a, b) => a > x + 1 && b > y + 1 && b < -8 && seen[(Math.floor(((b - y) / d) * high) * wide + Math.floor(((a - x) / w) * wide)) * 4 + 3] > 190 && fixed(a, b) > 0.45);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        gl.deleteFramebuffer(frame);
        gl.deleteRenderbuffer(depth);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        return { picture, squares };
    }
    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    let shelves; // the medicines, from store.js
    let grab = null; // what comes out of the door of the school, from grab.js, and at which second it is

    /* What a camera sees, and the numbers that its programs need. how: simple for reflections, and under: below that height nothing is drawn. */
    function camera(view, time, { simple = 0, under = -99 } = {}) {
        const { eye, ahead, right, up, wide, high } = view;
        const SUN = SUNS[light.sky];
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const [z, w] = [(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR)];
        const clip = new Float32Array(16);
        for (let i = 0; i < 3; i++) clip.set([right[i] / wide, up[i] / high, ahead[i] * z, ahead[i]], i * 4);
        clip.set([-dot(eye, right) / wide, -dot(eye, up) / high, -dot(eye, ahead) * z + w, -dot(eye, ahead)], 12);
        const seen = (middle, reach) => {
            const way = middle.map((value, i) => value - eye[i]);
            const deep = dot(way, ahead);
            return deep > -reach && Math.abs(dot(way, right)) < Math.max(deep, 0) * wide + reach * Math.hypot(1, wide) && Math.abs(dot(way, up)) < Math.max(deep, 0) * high + reach * Math.hypot(1, high);
        };
        const boxSeen = ([x, y, z_, a, b, c]) => seen([x + a / 2, y + b / 2, z_ + c / 2], Math.hypot(a, b, c) / 2);

        const use = (name) => {
            const { program, at } = programs[name];
            gl.useProgram(program);
            ['far', 'map', 'mirrors', 'tones', 'grain'].forEach((one, i) => gl.uniform1i(at[one], i + 2));
            Object.entries(UNITS).forEach(([one, unit]) => { if (at[one]) gl.uniform1i(at[one], unit); });
            if (name === 'flatPlain') { gl.uniform1i(at.field, 11); gl.uniform4f(at.spread, ...LAWN.area); }
            if (/^solid|^flat|^leaves/.test(name)) {
                gl.uniform3f(at.extra, 1, 1, 1);
                gl.uniformMatrix4fv(at.home, false, IDENTITY);
            }
            if (name === 'flat') {
                const [{ place, turn }, { box: b, each, start }] = [things.chair, charts[0]];
                const [turned_, [x, y]] = [turn - things.stoodTurn, things.stood];
                gl.uniform4f(at.chair, ...place, Math.cos(turned_), Math.sin(turned_));
                gl.uniform4f(at.root, (start[0] + (x - b[0]) * each[0]) / shapes.map[0], (start[1] + (y - b[1]) * each[1]) / shapes.map[1], each[0] / shapes.map[0], each[1] / shapes.map[1]);
            }
            gl.uniform3fv(at.eye, eye);
            gl.uniform3fv(at.inner, light.inner);
            gl.uniform1f(at.time, (time / 1000) % 10000);
            gl.uniform1f(at.top, light.top);
            gl.uniform4f(at.thick, SUN.thick, SUN.low, SUN.glows, since());
            gl.uniform3fv(at.toSun, SUN.way);
            gl.uniform3fv(at.above, SUN.above);
            gl.uniform3fv(at.sunlight, SUN.light);
            gl.uniform3fv(at.stood, shine.stood);
            gl.uniform1f(at.under, under);
            if (name === 'flat') {
                gl.uniform4f(at.spread, ...LAWN.area);
                gl.uniform1f(at.mirrored, Number(shine.mirrored && !simple));
                gl.uniform2f(at.window_, gl.drawingBufferWidth, gl.drawingBufferHeight);
            }
            gl.uniform1f(at.shaded, Number(shine.shaded && !simple));
            gl.uniformMatrix4fv(at.toShade, false, shine.toShade);
            gl.uniformMatrix4fv(at.clip, false, clip);
            return at;
        };
        const lights = (at) => { // the same light as LIGHT in town.js
            gl.uniform3fv(at.sun, SUN.way);
            gl.uniform3fv(at.sunlight, SUN.light);
            gl.uniform3fv(at.above, SUN.above);
            gl.uniform3fv(at.side_, SUN.side);
            gl.uniform3fv(at.below, SUN.below);
            gl.uniform4f(at.area, ...LAWN.area);
            gl.uniform1f(at.topped, light.top);
        };
        const box = (at, [x, y, z_, a, b, c]) => { gl.uniform3f(at.low, x, y, z_); gl.uniform3f(at.size, a, b, c); };

        const windy = (at) => {
            gl.uniform1f(at.blows, blows);
            gl.uniform3fv(at.waves, wind.waves.flat());
            gl.uniform3f(at.wind, ...wind.way, 1 / wind.pace);
        };
        return { clip, seen, boxSeen, use, lights, windy, box };
    }
    const UNITS = { bark: 12, skins: 17, reliefs: 18, surround: 19, puddle: 20, shades: 21, splat: 24, ground: 25, flows: 26 };

    /* The pictures that all programs share, each at its own place */
    function hang() {
        [[2, gl.TEXTURE_2D, light.textures[0]], [3, gl.TEXTURE_2D, light.textures[1]], [4, gl.TEXTURE_2D, light.textures[2]], [5, gl.TEXTURE_3D, light.textures[3]], [6, gl.TEXTURE_2D, grain],
            [12, gl.TEXTURE_2D_ARRAY, bark], [24, gl.TEXTURE_2D, splat], [25, gl.TEXTURE_2D, light.field?.lying ?? null], [26, gl.TEXTURE_2D, flows]].forEach(([unit, kind, one]) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, one); });
        shine.bind();
    }

    const drawSky = (use, { ahead, right, up, wide, high }) => {
        const at = use('sky');
        gl.bindVertexArray(screen);
        gl.uniform3fv(at.ahead, ahead);
        gl.uniform3fv(at.right, right.map((value) => value * wide));
        gl.uniform3fv(at.up, up.map((value) => value * high));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    /* Which plants a camera sees, the near ones first */
    const growing = (eye, seen) => plants.map((plant) => plant.moves.map((move, one) => {
        const middle = [0, 1, 2].map((r) => plant.middle.reduce((sum, value, c) => sum + value * move[c * 4 + r], 0));
        const reach = plant.reach * Math.hypot(move[0], move[1], move[2]);
        return seen(middle, reach + 0.5) && { move, one, away: Math.hypot(middle[0] - eye[0], middle[1] - eye[1]) - reach }; // and what the wind adds
    }).filter(Boolean).sort((a, b) => a.away - b.away)); // the near ones hide the others

    /* few: how many of the leaves are drawn */
    function drawPlants({ use, windy, box }, standing, few) {
        for (const leaves of [false, true]) {
            const at = use(leaves ? 'leaves' : few === undefined ? 'solid' : 'solidPlain');
            gl.uniform1f(at.people, -1);
            windy(at);
            if (leaves) {
                gl.activeTexture(gl.TEXTURE10);
                gl.bindTexture(gl.TEXTURE_2D, twigs);
                gl.uniform1i(at.twigs, 10);
                gl.uniform1f(at.smooth_, Number(samples && few === undefined));
                gl.colorMask(true, true, true, false);
                if (samples && few === undefined) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); // soft edges without sorting them
            }
            plants.forEach((plant, i) => {
                const each = plant.leaf[0] === 4 ? 6 : 9; // corners of the faces of one leaf
                gl.uniform2i(at.leaf, ...plant.leaf);
                gl.uniform1f(at.flowers, plant.flowers);
                gl.bindVertexArray(plant.vao);
                gl.vertexAttribI4ui(3, 0, 0, 0, 0);
                gl.bindBuffer(gl.ARRAY_BUFFER, light.plants[i]);
                gl.enableVertexAttribArray(4);
                box(at, plant.frame);
                for (const { move, one, away } of standing[i]) {
                    const share = few ?? MANY[plant.kind][away < 7 ? 0 : away < 16 ? 1 : away < 30 ? 2 : 3] * level.leaves;
                    const [first, count] = leaves ? [plant.woodCorners, Math.floor(((plant.corners - plant.woodCorners) * share) / each) * each] : plant.wooden[few || away > 38 ? 2 : away > 13 ? 1 : 0];
                    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, one * plant.points * 4);
                    gl.uniformMatrix4fv(at.home, false, move);
                    const { lean, tall, hub } = plant.trees[one];
                    gl.uniform4f(at.sway, ...(lean ?? [0, 0]), tall, plant.kind);
                    gl.uniform3fv(at.hub, hub);
                    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
                }
            });
        }
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }

    const begin = () => {
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.colorMask(true, true, true, true);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    };

    const farFrom = (eye, [x, y, z, a, b, c]) => Math.hypot(Math.max(x - eye[0], 0, eye[0] - x - a), Math.max(y - eye[1], 0, eye[1] - y - b), Math.max(z - eye[2], 0, eye[2] - z - c)); // how far it is to a box

    /* The world once more and simpler, for what mirrors it. above: only what is higher than that. */
    function glimpse(view, time, { above: over } = {}) {
        const look = camera(view, time, { simple: 1, under: over === undefined ? -99 : over + 0.02 });
        const { use, lights, seen, boxSeen, box } = look;
        begin();
        gl.activeTexture(gl.TEXTURE11);
        gl.bindTexture(gl.TEXTURE_2D, light.field.picture);
        let at = use('flatPlain');
        gl.bindVertexArray(flat);
        gl.uniform2fv(at.sheet, shapes.map);
        for (const part of flats) if (boxSeen(part.box)) { box(at, part.box); gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4); }
        at = use('solidPlain');
        gl.bindVertexArray(solids);
        gl.bindBuffer(gl.ARRAY_BUFFER, light.solid);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        gl.uniform1f(at.people, 0);
        for (const part of parts) if (!part.person && !part.small && part.name !== 'door 0' && farFrom(view.eye, part.box) < 110 && boxSeen(part.box)) {
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.counts[0], gl.UNSIGNED_INT, part.first * 4);
        }
        const [ex, ey] = view.eye;
        drawPlants(look, growing(view.eye, seen).map((ones) => ones.filter(({ away }) => away < 55)), 0.3);
        if (over !== undefined) town.draw({ use, lights, seen: (middle, reach) => Math.hypot(middle[0] - ex, middle[1] - ey) < 45 && seen(middle, reach), eye: view.eye, wind, plain: true });
        drawSky(use, view);
    }
    const dark = (clip, time) => (name) => { // for the shadows
        const { program, at } = programs[name];
        gl.useProgram(program);
        gl.uniformMatrix4fv(at.clip, false, clip);
        gl.uniform1f(at.time, (time / 1000) % 10000);
        return at;
    };

    /* hidden: who you are, because you do not see yourself. monitor: its place, and how much it shows of the login page. */
    function draw(view, time, hidden, monitor, pictures) {
        const { eye, ahead, right, up, wide, high } = view;
        hang();
        const look = camera(view, time);
        const { seen, boxSeen, use, lights, windy, box } = look;
        if (!light.field) { light.field = survey(use, box); hang(); }
        const indoors = eye[0] > -0.1 && eye[0] < 12.6 && eye[1] > -0.2 && eye[1] < 3.1 && !seen([4, -30, 2], 60); // you stand in the clinic and do not look out
        shine.level = level;
        if (!indoors) {
            shine.surround(eye, light.sky, time, (side, how) => glimpse(side, time, how));
            shine.shadows(eye, SUNS[light.sky].way, ({ clip, near }) => town.cast({ use: dark(clip, time), near, wind }));
            const pool = eye[1] < 4 && (campus.puddles ?? []).some(([x, y, r]) => Math.hypot(x - eye[0], y - eye[1]) < 48 && seen([x, y, -0.12], r));
            shine.mirror(view, pool ? -0.122 : null, (over, how) => glimpse(over, time, how));
            hang();
        }

        begin();
        gl.colorMask(true, true, true, false); // only the monitor makes an opening

        const inStore = door.share > 0 || stores(...eye); // with the door shut nobody sees what is in there
        gl.colorMask(false, false, false, false);
        let at = use('flatDeep');
        gl.bindVertexArray(flat);
        for (const part of flats) if (boxSeen(part.box)) { box(at, part.box); gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4); }
        gl.colorMask(true, true, true, false);
        at = use('solid');
        gl.bindVertexArray(solids);
        gl.bindBuffer(gl.ARRAY_BUFFER, light.solid);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        for (const part of parts) part.away = farFrom(eye, part.box);
        const sorted = parts.slice().sort((a, b) => a.away - b.away); // the near ones hide the others
        at = use('solidWall');
        for (const part of sorted) if (part.small !== undefined && !(part.small && part.away > level.small) && boxSeen(part.box)) { // the small ones are thinner than a pixel from there
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.counts[0], gl.UNSIGNED_INT, part.first * 4);
        }
        at = use('solid');
        for (const part of sorted) {
            if (part.small !== undefined || (part.person && part.away > 45)) continue;
            const person = people[part.person];
            if (person ? part.person === hidden || !seen([person.place[0], person.place[1], person.place[2] + 0.9], 1.2) : part.name === 'door 0' ? !seen([END, DOOR, 1], 1.9) : !boxSeen(part.box)) continue;
            box(at, part.box);
            gl.uniform1f(at.people, person ? 1 : 0);
            gl.uniform1f(at.moves, part.person === 'doctor' ? 1 : 0);
            gl.uniformMatrix4fv(at.home, false, person ? person.home : part.name === 'door 0' ? door.home : IDENTITY);
            const [all, open] = part.counts;
            if (!person) {
                gl.drawElements(gl.TRIANGLES, all, gl.UNSIGNED_INT, part.first * 4);
                continue;
            }
            gl.uniformMatrix4fv(at.bones, false, person.bones);
            if (part.person === 'doctor') {
                gl.uniform3fv(at.now, air(person.place));
                gl.uniform3fv(at.then, turned(air(person.first), person.firstTurn));
            }
            gl.drawElements(gl.TRIANGLES, all, gl.UNSIGNED_INT, part.first * 4);
            gl.drawElements(gl.TRIANGLES, person.shut ? part.counts[2] : open, gl.UNSIGNED_INT, (part.first + all + (person.shut ? open : 0)) * 4);
        }

        gl.uniform1f(at.people, 0);
        gl.uniform1f(at.moves, 0);
        things.drawPieces(at, false, light, seen);

        // Plants: first the wood of all of them, then their leaves
        drawPlants(look, growing(eye, seen));
        if (!inStore) town.draw({ use, lights, seen, eye, wind });
        gl.colorMask(true, true, true, false);

        if (!inStore) {
            at = use('grass');
            windy(at);
            gl.activeTexture(gl.TEXTURE11);
            gl.bindTexture(gl.TEXTURE_2D, light.field.picture);
            gl.uniform1i(at.field, 11);
            gl.uniform4fv(at.area, LAWN.area);
            const far = LAWN.far * level.far;
            const dense = LAWN.dense * level.grass;
            gl.uniform1f(at.dense, dense);
            gl.uniform1f(at.near, LAWN.near);
            gl.uniform1f(at.far_, far);
            gl.bindVertexArray(turf);
            const half = LAWN.square / 2;
            for (const [x, y] of light.field.squares) {
                const away = Math.max(Math.hypot(x + half - eye[0], y + half - eye[1]) - half * 1.42, 0.01);
                if (away > far || !seen([x + half, y + half, -0.05], half * 1.5)) continue;
                gl.uniform2f(at.corner, x, y);
                const plain = away > 4.5;
                gl.drawElementsInstanced(gl.TRIANGLES, TUFT * (plain ? 3 : 9), gl.UNSIGNED_SHORT, plain ? TUFT * 18 : 0, Math.ceil(dense * Math.min(1, (LAWN.near / away) ** 2)));
            }
        }

        at = use('flat');
        gl.bindVertexArray(flat);
        gl.uniform2fv(at.sheet, shapes.map);
        for (const part of flats) {
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4);
        }
        things.drawPieces(at, true, light, seen);
        things.drawCraft({ use, light, seen, windy });
        shelves?.drawDrawers({ use, light, seen });
        if (!inStore) sign.draw({ use, light, seen, moves: blows });

        if (inStore) shelves?.draw({ use, light, eye, seen });
        else if (seen(paper.middle, 0.3)) {
            at = use('paper');
            gl.activeTexture(gl.TEXTURE13);
            gl.bindTexture(gl.TEXTURE_2D, pictures.ink ?? null);
            gl.uniform1i(at.ink, 13);
            gl.uniform1f(at.inked, Number(Boolean(pictures.ink)));
            gl.uniform4f(at.lies, ...paper.middle, paper.turn);
            gl.uniform2fv(at.half_, paper.half);
            gl.uniform3fv(at.lit, light.paper);
            gl.bindVertexArray(square);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 5);
        }

        if (pictures.photo && pictures.logo && pictures.crest) {
            at = use('wall');
            ['photo', 'logo', 'crest'].forEach((name, i) => {
                const unit = i < 2 ? 8 + i : 15;
                gl.activeTexture(gl.TEXTURE0 + unit);
                gl.bindTexture(gl.TEXTURE_2D, pictures[name]);
                gl.uniform1i(at[name], unit);
            });
            gl.uniform3fv(at.tints, [...wall.photo.light[light.sky], ...wall.logo.light[light.sky], ...wall.crest.light[light.sky]]);
            gl.uniform1f(at.halo, wall.logo.halo[light.sky]);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.bindVertexArray(hangs.vao);
            gl.drawArrays(gl.TRIANGLES, 0, hangs.count);
            gl.disable(gl.BLEND);
        }

        at = use('monitor');
        gl.bindVertexArray(square);
        for (const name of ['middle', 'right', 'up']) gl.uniform3fv(at[name], monitor[name]);
        gl.uniform2fv(at.half_, monitor.half);
        gl.uniform2fv(at.page, monitor.page);
        gl.uniform1f(at.lit, monitor.lit);
        gl.colorMask(true, true, true, true);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.colorMask(true, true, true, false);

        drawSky(use, view);

        at = use('puffs');
        gl.activeTexture(gl.TEXTURE14);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, light.puffs);
        gl.uniform1i(at.puffs, 14);
        gl.uniform3fv(at.shapes, SHAPES);
        gl.uniform1f(at.moves, blows);
        const flies = plane();
        gl.uniform4fv(at.puff, CLOUDS.flatMap(([turn, up_, size, kind, side], i) => (kind < 2
            ? [turn + drifted * (0.34 + 0.006 * up_ + 0.05 * (i % 3)), up_, size, (kind + 1) * side] // the high ones are faster
            : flies ? [flies.turn, 9 + 17 * flies.share, 7 - 2 * flies.share, 3] : [0, -80, 0.01, 3])));
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(square);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, CLOUDS.length);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        use('sea');
        gl.bindVertexArray(square);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        at = use('clock');
        const date = new Date();
        const minute = (date.getMinutes() + date.getSeconds() / 60) * 6 * RAD;
        const hour = (date.getHours() % 12) * 30 * RAD + minute / 12;
        gl.uniform4f(at.hands, Math.sin(hour), Math.cos(hour), Math.sin(minute), Math.cos(minute));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        use('glass');
        gl.bindVertexArray(panes);
        gl.drawArrays(gl.TRIANGLES, 0, 12);
        at = use('glow');
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform3fv(at.right, right);
        gl.uniform3fv(at.up, up);
        gl.uniform1f(at.power, { day: 0.05, dusk: 0.3, night: 0.42 }[light.sky]);
        gl.bindVertexArray(glows);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lamps.length);
        if (!inStore) {
            sign.shine({ use, light, seen, right, up, moves: blows });
            town.shine({ use, lights, seen, eye, right, up, sky: light.sky, cones: level.cones });
        }

        gl.depthMask(true);
        shelves?.drawHeld({ use, light, view, square });

        if (grab) {
            const { made, s, tries } = grab;
            if (tries) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); } // only one point: then the graphics chip knows all of it, and does not stop you later
            made.draw(s, { ...grab, clip: look.clip, view, sky: light.sky });
            if (tries) { gl.disable(gl.SCISSOR_TEST); grab = null; }
        }

        const { way, rays, tint, bloom } = SUNS[light.sky];
        shine.finish(view, { sun: way, strong: indoors || inStore ? 0 : rays, tint, much: bloom }, view.ms ?? 16);

        // Everything back to how pov.js likes it
        gl.disable(gl.BLEND);
        gl.colorMask(true, true, true, true);
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(null);
    }

    return {
        prepare, draw, live, rustle, plane, things, walk, route, pointed, ground, paved, room, people, door, stores, store: shapes.store, get sky() { return light?.sky; }, get heard() { return heard; }, keep: () => shine.keep(), LEVELS,
        /* How much the computer has to do: low, medium or high */
        set level(name) { level = LEVELS[name]; town.share = level.share; }, get level() { return Object.keys(LEVELS).find((name) => LEVELS[name] === level); },
        tools: { compile, bundle, HEAD: head }, fill: (things) => { shelves = things; },
        set grab(now) { grab = now; },
    };
}
