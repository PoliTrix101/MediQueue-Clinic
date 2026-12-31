/* How things look close up: concrete, plaster, brick, metal, asphalt and wood that the graphics card draws once when the clinic loads, rooms behind
   the windows, haze, live shadows, what shiny things reflect, puddles, and the soft glow of bright things. walk.js loads this file.
   No picture comes from outside: every material is made from noise. Metres: x goes right, y goes into the clinic and z goes up. */

/* How much of all this a computer has to do. share: how many cars and people. fine: how sharp the picture may be. */
export const LEVELS = {
    low: { shadow: 0, puddle: 0, around: 420, glow: false, cones: false, grass: 0.45, leaves: 0.62, share: 0.5, far: 0.62, fine: 1, small: 24 },
    medium: { shadow: 1024, puddle: 0.33, around: 90, glow: true, cones: true, grass: 0.8, leaves: 0.85, share: 0.8, far: 0.85, fine: 1.5, small: 45 },
    high: { shadow: 2048, puddle: 0.6, around: 0, glow: true, cones: true, grass: 1, leaves: 1, share: 1, far: 1, fine: 2, small: 95 },
};

/* For every shader: the haze that lies over things far away. It has the colour of the sky behind them, and glows towards the sun. */
export const HAZE = `
    uniform vec4 thick; uniform vec3 toSun; // thick: how much for a metre, how much more near the ground, how strong it glows, and how long the evening is there, in seconds (below 0 by day)
    vec3 mist(vec3 seen, vec3 at) {
        vec3 way = at - eye; float far_ = length(way); way /= max(far_, .001);
        float much = 1. - exp(-max(far_ - 6., 0.) * thick.x * (1. + thick.y * exp(-max(at.z, 0.) * .28)));
        vec3 air = sky(normalize(vec3(way.xy, .10 + max(way.z, 0.)))) + pow(max(dot(way, toSun), 0.), 7.) * thick.z * vec3(.42, .34, .20);
        return mix(seen, air, much);
    }
    #define hazed(seen) mist(seen, at)`;

/* What shiny things outside mirror: the place around you, as it is now. It is a picture already, so it does not get the colours of the renders again. */
export const ENV = `
    uniform samplerCube surround; uniform vec3 stood; // where it was taken
    vec3 env(vec3 at, vec3 way, float rough) { return textureLod(surround, way + clamp((at - stood) / 22., -.6, .6) * vec3(1, 1, .3), rough * 6.).rgb; }
    #define tone_(seen) (seen)`;

/* The shadows of what moves. Everything else has its shadow in the light from Blender. */
export const SHADE = `
    precision highp sampler2DShadow; uniform sampler2DShadow shades; uniform mat4 toShade; uniform float shaded;
    float shadow(vec3 at, vec3 n) {
        if (shaded < .5) return 0.;
        vec4 p = toShade * vec4(at + n * .025, 1); vec3 q = p.xyz * .5 + .5; vec2 away = abs(q.xy - .5);
        if (max(away.x, away.y) > .495 || q.z > 1.) return 0.;
        float sum = 0., step_ = 1. / float(textureSize(shades, 0).x), turn = texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).a * 1.57;
        vec2 a = vec2(cos(turn), sin(turn)) * step_ * 1.35, b = vec2(-a.y, a.x);
        sum += texture(shades, vec3(q.xy + a, q.z)) + texture(shades, vec3(q.xy - a, q.z)) + texture(shades, vec3(q.xy + b, q.z)) + texture(shades, vec3(q.xy - b, q.z)) + texture(shades, vec3(q.xy, q.z)) * 2.;
        return (1. - sum / 6.) * smoothstep(.495, .42, max(away.x, away.y));
    }`;

/* Materials. kind is a number from walk_finish.py (SURFACE there). 32 more: an edge, where the paint wears off. */
export const KINDS = { concrete: 1, plaster: 2, brick: 3, metal: 4, roof: 5, wood: 6, window: 7, lit: 8, stone: 9 };
export const SKIN = `
    precision highp sampler2DArray; uniform sampler2DArray skins, reliefs; // skins: its colour (half is unchanged) and how high it is. reliefs: how it leans, how rough it is, and how much light comes into it.
    uniform vec3 above;
    const vec3 SCALES[10] = vec3[10](vec3(1), vec3(.42, .42, 0), vec3(.55, .55, 1), vec3(1.087, 1.667, 2), vec3(1.3, 1.3, 1), vec3(1., .5, 3), vec3(.8, .8, 7), vec3(1), vec3(1), vec3(1.1, 1.1, 0));
    const float DEEP[10] = float[10](0., 1.1, .8, 1.5, .25, 1.2, .9, 0., 0., 1.5);
    float dice(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.547); }
    float foot = .01; // how many metres one pixel covers there. The small copies of the pictures are chosen with it, so that far walls cost almost nothing.
    void feet(vec3 at) { vec3 a = dFdx(at), b = dFdy(at); foot = max(sqrt(length(a) * length(b)), 1e-4); }
    vec4 cloud(vec2 p, float many) { return textureLod(grain, p * many, log2(foot * many * 256.)); }
    /* Returns by how much the light on a thing changes. border: metres to the next edge of its face, and how far below its top it is. */
    vec3 skin(int kind, vec3 at, inout vec3 n, inout vec2 gloss, vec2 border) {
        bool worn = kind > 31; int one = min(kind & 31, 9); if (one < 1 || one == 7 || one == 8) return vec3(1);
        vec3 a = abs(n); bool level = a.z > .62, side = a.x > a.y; vec3 much = SCALES[one];
        vec2 uv = level ? at.xy : side ? at.yz : at.xz;
        if (level && one == 5) uv = a.x > .1 && side ? at.yx : at.xy; // the waves of a roof run down
        float lod = log2(foot * max(much.x, much.y) * 512.);
        vec3 paint = textureLod(skins, vec3(uv * much.xy, much.z), lod).rgb * 2.;
        float slow = cloud(uv + float(one) * 2.8, .061).r, cloudy = cloud(uv + 1.7, .23).g;
        // Turbulence: large clouds of dirt, streaks where the rain runs down, and splashes from the ground
        paint *= mix(vec3(1.04), vec3(.88, .86, .82), smoothstep(.42, .75, slow * .6 + cloudy * .4) * .75);
        if (!level) {
            float run = textureLod(grain, vec2(uv.x * .9, at.z * .028 + uv.x * .02), log2(foot * 230.)).g * .65 + textureLod(grain, vec2(uv.x * 2.7, at.z * .07), log2(foot * 690.)).r * .35;
            float below = border.y < 90. ? exp(-border.y * .85) : .25;
            paint = mix(paint, paint * vec3(.66, .63, .58), smoothstep(.52, .74, run) * below * .62);
            paint = mix(paint, paint * vec3(.74, .67, .56), smoothstep(.65, -.05, at.z + (cloudy - .5) * .7) * .5);
        }
        float close_ = smoothstep(.055, .025, foot);
        if (close_ > 0.) { // near you: bumps, a second and larger look at it so that nobody sees it repeat, and worn edges
            vec4 relief = textureLod(reliefs, vec3(uv * much.xy, much.z), lod);
            vec3 t = level || !side ? vec3(1, 0, 0) : vec3(0, 1, 0), b = level ? vec3(0, 1, 0) : vec3(0, 0, 1);
            vec2 lean = (relief.rg - .5) * 2. * DEEP[one] * close_;
            vec3 bent = normalize(n - t * lean.x - b * lean.y), key = normalize(toSun * .8 + vec3(-.25, -.35, .9));
            if (one != 3) paint *= mix(vec3(1), textureLod(skins, vec3(uv.yx * much.xy * .37 + .31, much.z), lod - 1.4).rgb * 2., .5 * close_);
            paint *= mix(1., clamp(1. + 1.1 * (dot(bent, key) - dot(n, key)), .45, 1.7) * mix(1., relief.a, .75), close_);
            float wear = (worn ? .34 : smoothstep(.06, .0, border.x) * .16) * close_;
            if (one != 3 && wear > .01) { // paint is gone at the edges, and what is below looks out
                float chips = cloud(uv, 1.9).r * .55 + cloud(uv, 5.3).g * .45, bare = smoothstep(.72 - wear * .62, .80 - wear * .62, chips);
                vec3 under_ = one == 4 || one == 5 ? mix(vec3(.62, .34, .20), vec3(1.25, 1.2, 1.15), step(.55, cloudy)) : one == 6 ? vec3(1.35, 1.2, 1.) : vec3(.74, .72, .69);
                paint = mix(paint, under_ * (.8 + .4 * chips), bare * .7); gloss.y = mix(gloss.y, .8, bare);
            }
            if (one < 3) { // hair cracks, here and there
                float where_ = smoothstep(.58, .68, cloud(uv + 9.3, .045).g), thin = foot * .8 + .0022;
                float line_ = smoothstep(thin, thin * .3, abs(cloud(uv + 3.1, .11).r - .5) * 1.9 / .11 * .25) * where_;
                paint *= 1. - .42 * line_ * close_;
            }
            gloss.y = clamp(gloss.y * (.55 + relief.b * .9), .06, 1.); n = bent;
        }
        return paint;
    }
    /* A window: a room behind the glass, with curtains, a board and lamps, and in the glass what lies before it. on: where on the pane. which: 0 when nobody knows. */
    vec3 window(vec3 at, vec3 n, vec2 on, int which, bool likely) {
        vec3 way = normalize(at - eye); if (dot(way, n) > 0.) n = -n;
        vec3 side = normalize(cross(vec3(0, 0, 1), n)); float along = dot(at, side), up = at.z;
        if (which == 0) { which = int(mod(floor(along / 2.6) + floor((up + .2) / 3.35) * 17. + 400., 250.)) + 1; on = fract(vec2(along / 2.6, (up + .2) / 3.35)); }
        float id = float(which), r = dice(id), s = dice(id + 71.), u = dice(id + 191.);
        vec3 local = vec3(dot(way, side), way.z, max(-dot(way, n), .02)), p = vec3(on.x * 2.2, .9 + on.y * 1.5, 0);
        vec3 k = (mix(vec3(-.9 - s, .0, 0), vec3(3.1 + r, 2.9, 4.2), step(0., local)) - p) / (local + vec3(1e-5)); float far_ = min(k.x, min(k.y, k.z)); vec3 hit = p + local * far_;
        vec3 wall = r < .4 ? vec3(.70, .62, .46) : r < .7 ? vec3(.46, .60, .56) : vec3(.62, .60, .58), paint = wall * (.75 + .25 * smoothstep(0., 2.6, hit.y));
        if (far_ == k.z) { // the wall at the back: a board, or a cupboard
            paint = mix(paint, u < .6 ? vec3(.045, .15, .10) : vec3(.34, .22, .12), step(abs(hit.x - 1.1 - (r - .5)), u < .6 ? 1.2 : .6) * step(abs(hit.y - (u < .6 ? 1.6 : .9)), u < .6 ? .5 : .9));
        } else if (far_ == k.y) paint = local.y > 0. ? vec3(.78) : vec3(.30, .26, .22);
        if (hit.y < 1.0 && far_ == k.y) paint *= .6 + .4 * step(.35, fract(hit.z * 1.1)) * step(.3, fract(hit.x * 1.2)); // rows of desks
        float on_ = thick.w < 0. ? 0. : step(r, likely ? .94 : .30) * smoothstep(0., .25, thick.w - 1. - s * s * 38.) * step(.10, fract(u + thick.w / (120. + 160. * s)));
        float lamps = step(abs(fract(hit.z * .5) - .5), .09) * step(abs(hit.x - 1.1), .55) * step(2.85, hit.y);
        vec3 lampLight = mix(vec3(1.25, .82, .42), vec3(.95, 1.02, 1.), step(.62, u));
        vec3 light = above * (.20 + .55 * exp(-hit.z * .8)) + lampLight * on_ * (.95 - .10 * hit.z);
        vec3 seen = paint * light + lamps * on_ * lampLight * 4.;
        float cloth_ = s < .62 ? .10 + .34 * u : 0., open = min(on.x, 1. - on.x), fold = .72 + .28 * sin(on.x * 95. + sin(on.y * 5.) * 1.2); // curtains
        if (s > .86) { cloth_ = step(1. - on.y, .15 + .7 * u) ; open = 0.; fold = .80 + .20 * step(.35, fract(on.y * 26.)); } // or blinds
        if (open < cloth_) { vec3 dye = r < .33 ? vec3(.78, .74, .62) : r < .66 ? vec3(.40, .56, .62) : vec3(.72, .47, .36); seen = dye * fold * (above * .55 + lampLight * on_ * .42); }
        vec3 tilt = normalize(n + (vec3(dice(id + 5.), dice(id + 9.), dice(id + 13.)) - .5) * .035 + side * .004 * sin(on.y * 9. + id)), over = reflect(way, tilt);
        if (over.z < -.02) over.z *= .6;
        float edge = .055 + .95 * pow(1. - abs(dot(way, tilt)), 5.);
        vec3 glass = env(at, over, .02); glass += pow(max(dot(over, toSun), 0.), 260.) * thick.z * vec3(1., .9, .7);
        return mix(tone(seen), glass, clamp(edge * 1.25 + .10 * (1. - on_), 0., 1.));
    }`;

/* Draws the materials. which: 0 the colour and the height, 1 how it leans, how rough it is and how open. All of them go on at every side. */
const MAKE = [`#version 300 es
    layout(location = 0) in vec2 corner; out vec2 here;
    void main() { here = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`, `#version 300 es
    precision highp float; in vec2 here; out vec4 colour; uniform int one, which;
    vec2 dice(vec2 c) { vec3 q = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float soft(vec2 p, vec2 many) {
        p *= many; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        #define AT(right, up) dice(mod(i + vec2(right, up), many) + many * 1.7).x
        return mix(mix(AT(0, 0), AT(1, 0), f.x), mix(AT(0, 1), AT(1, 1), f.x), f.y);
    }
    float fbm(vec2 p, vec2 many) { float sum = 0., share = .5; for (int i = 0; i < 6; i++) { sum += soft(p, many) * share; many *= 2.; share *= .52; } return sum; }
    vec4 cells(vec2 p, vec2 many) { // how far to the middle and to the next border of a stone, and two numbers of its own
        p *= many; vec2 i = floor(p), f = fract(p), own; float first = 9., second = 9.;
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = vec2(x, y), r = dice(mod(i + c, many) + 7.), d = c + .15 + .7 * r - f; float far = length(d); if (far < first) { second = first; first = far; own = r; } else second = min(second, far); }
        return vec4(first, second - first, own);
    }
    float height; vec3 paint; float rough;
    void look(vec2 p) {
        if (one == 0) { // concrete: clouds, small holes from bubbles, and fine cracks
            float cloud = fbm(p, vec2(4)), fine = fbm(p + .3, vec2(24)); vec4 hole = cells(p, vec2(22)); float pit = smoothstep(.13, .05, hole.x) * step(.93, hole.z);
            vec4 slab = cells(p + .06 * (fbm(p, vec2(7)) - .5), vec2(3)); float crack = smoothstep(.018, .0, slab.y) * smoothstep(.62, .82, soft(p, vec2(5)));
            height = .55 + .20 * fine + .14 * cloud - .22 * pit - .34 * crack; paint = vec3(.41 + .13 * cloud + .10 * fine) * vec3(1.02, 1., .97) - .035 * pit - .11 * crack; rough = .75 + .2 * fine;
        } else if (one == 1) { // plaster: what the brush left. Its cracks come from skin(), so that they never repeat.
            float a = fbm(p, vec2(9, 9)), b = fbm(p + .2, vec2(40, 34)), wave = fbm(p, vec2(3));
            height = .5 + .24 * a + .22 * b ; paint = vec3(.44 + .06 * wave + .06 * b); rough = .8 + .1 * a;
        } else if (one == 2) { // brick: 4 along and 8 up, each a little different
            vec2 q = p * vec2(4, 8); q.x += .5 * mod(floor(q.y), 2.); vec2 cell = mod(floor(q), vec2(4, 8)), f = fract(q), own = dice(cell + 3.); float n = fbm(p, vec2(26));
            vec2 d = min(f, 1. - f) * vec2(.23, .075); float in_ = smoothstep(.0035, .0085, min(d.x, d.y) - .003 * n);
            height = mix(.18 + .1 * n, .62 + .16 * n + .12 * own.x, in_); paint = mix(vec3(.60, .57, .52) * (.7 + .3 * n), vec3(.50, .47, .45) * (.62 + .55 * own.x + .28 * n) * mix(vec3(1.05, .95, .9), vec3(.92, 1., 1.05), own.y), in_); rough = .85;
        } else if (one == 3) { // metal in waves, with rust that runs from its screws
            float wave = .5 + .5 * cos(p.x * 6.2831853 * 8.), n = fbm(p, vec2(10)), fine = fbm(p, vec2(60, 8)); vec2 s = fract(p * vec2(4, 2)) - .5; float screw = smoothstep(.030, .018, length(s * vec2(1, 2)));
            float rust = smoothstep(.50, .74, n) * .6 + smoothstep(.05, .0, abs(s.x)) * smoothstep(.0, -.4, s.y) * step(.0, -s.y) * .28 * soft(p, vec2(4, 2));
            height = .25 + .5 * wave + .2 * screw; paint = mix(vec3(.47 + .06 * fine), vec3(.42, .27, .18), clamp(rust, 0., .8)); rough = .35 + .5 * rust + .15 * fine;
        } else if (one == 4) { // asphalt: small stones in tar
            vec4 a = cells(p, vec2(58)), b = cells(p + .5, vec2(97)); float n = fbm(p, vec2(6)), stone = smoothstep(.55, .15, a.x) * step(.25, a.z), small = smoothstep(.5, .15, b.x) * step(.4, b.z);
            height = .30 + .42 * stone + .22 * small + .1 * n; paint = vec3(.30 + .20 * n + .30 * stone * a.w + .12 * small * b.w); rough = .7 + .2 * n;
        } else if (one == 5) { // gravel
            vec4 a = cells(p, vec2(15)), b = cells(p + .37, vec2(31)); float up = sqrt(max(1. - a.x * 1.35, 0.)) * smoothstep(.0, .12, a.y), low = sqrt(max(1. - b.x * 1.4, 0.)) * smoothstep(.0, .14, b.y); bool big = a.z > .35;
            height = big ? .30 + .7 * up : .45 * low; paint = (big ? mix(vec3(.42, .41, .40), vec3(.62, .57, .49), a.w) * (.45 + .65 * up) : mix(vec3(.38, .36, .33), vec3(.55, .50, .43), b.w) * (.35 + .6 * low)); rough = .9;
        } else if (one == 6) { // dry earth: crumbs, pebbles, and cracks
            float n = fbm(p, vec2(7)), fine = fbm(p, vec2(38)); vec4 peb = cells(p, vec2(26)), net = cells(p + .1 * (n - .5), vec2(9)); float stone = smoothstep(.07 + .17 * peb.w, .02 + .10 * peb.w, peb.x) * step(.88, peb.z), crack = smoothstep(.05, .0, net.y) * smoothstep(.45, .65, n);
            height = .4 + .25 * n + .25 * fine + .3 * stone - .3 * crack; paint = vec3(.52, .47, .40) * (.72 + .34 * n + .30 * fine) + .10 * stone - .12 * crack; rough = .95;
        } else { // wood: planks along the first side
            float row = floor(p.y * 6.), f = fract(p.y * 6.); vec2 own = dice(vec2(row, 5)); vec2 q = vec2(fract(p.x + own.x), p.y); float grainy = fbm(q, vec2(3, 72)), ring = .5 + .5 * sin((p.y * 6. + .6 * soft(q, vec2(3, 12))) * 26.);
            float gap = smoothstep(.0, .05, min(f, 1. - f)); height = gap * (.5 + .25 * grainy + .12 * ring); paint = vec3(.50, .47, .44) * (.62 + .36 * own.y + .30 * grainy + .10 * ring) * mix(.35, 1., gap); rough = .6 + .3 * grainy;
        }
    }
    void main() {
        look(here); float h = height; vec3 c = paint; float r = rough;
        if (which == 0) { colour = vec4(clamp(c, 0., 1.), clamp(h, 0., 1.)); return; }
        vec2 e = vec2(1.5 / 512., 0), lean; float open = 0.;
        look(here + e.xy); lean.x = height; look(here - e.xy); lean.x -= height; look(here + e.yx); lean.y = height; look(here - e.yx); lean.y -= height;
        for (int i = 0; i < 8; i++) { float a = float(i) * .785; look(here + vec2(cos(a), sin(a)) * .012); open += clamp((height - h) * 1.6, 0., 1.); }
        colour = vec4(clamp(.5 + lean * .85, 0., 1.), clamp(r, 0., 1.), clamp(1. - open / 8. * 1.3, .25, 1.));
    }`];

/* Glow: a small copy of the picture, its bright parts made soft, and rays from the sun past everything that stands before it */
const FLAT = `#version 300 es
    layout(location = 0) in vec2 corner; out vec2 here;
    void main() { here = corner * .5 + .5; gl_Position = vec4(corner, 0, 1); }`;
const GLOW = {
    bright: [FLAT, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D seen; uniform vec3 sunAt; uniform float wideness; uniform vec2 dot_;
        void main() {
            vec3 sum = vec3(0); for (int x = -1; x < 2; x += 2) for (int y = -1; y < 2; y += 2) sum += texture(seen, here + vec2(x, y) * dot_).rgb * .25;
            float strong = max(sum.r, max(sum.g, sum.b)), grey = dot(sum, vec3(.3, .55, .15)), far = length((here - sunAt.xy) * vec2(wideness, 1));
            colour = vec4(sum * smoothstep(.80, 1., strong), sunAt.z * smoothstep(.55, .85, grey) * exp(-far * far * 5.));
        }`],
    soften: [FLAT, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D seen; uniform vec2 way;
        void main() { vec4 sum = texture(seen, here) * .20; for (int i = 1; i < 5; i++) { float share = .16 - .03 * float(i - 1) * 1.1; sum += (texture(seen, here + way * float(i) * 1.45) + texture(seen, here - way * float(i) * 1.45)) * share; } colour = sum; }`],
    rays: [FLAT, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D raw, grain; uniform vec3 sunAt; // it only makes alpha
        void main() {
            float ray = 0., share = 1., all_ = 0.; vec2 step_ = (sunAt.xy - here) / 20., at = here + step_ * texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).a;
            for (int i = 0; i < 20; i++) { ray += textureLod(raw, at, 0.).a * share; all_ += share; at += step_; share *= .955; }
            colour = vec4(textureLod(raw, here, 0.).rgb, ray / all_);
        }`],
    add: [FLAT, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D seen; uniform vec3 tint; uniform float much;
        void main() { vec4 soft = textureLod(seen, here, 0.); colour = vec4(soft.rgb * much + tint * soft.a * .62, 1); }`],
    fade: [FLAT, `#version 300 es
        precision highp float; in vec2 here; out vec4 colour; uniform sampler2D seen; uniform float left; void main() { colour = vec4(texture(seen, here).rgb, left); }`],
};

/* gl and what walk.js lends. draw(view, to): draws the world once more, simpler. */
export function polish(gl, { compile, screen, grain, programs }) {
    compile({ makeSkin: MAKE, ...Object.fromEntries(Object.entries(GLOW).map(([name, codes]) => [`glow_${name}`, codes])) });
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const plain = (kind, wrap, filter, min = filter) => { for (const [name, value] of [['MIN_FILTER', min], ['MAG_FILTER', filter], ['WRAP_S', wrap], ['WRAP_T', wrap]]) gl.texParameteri(kind, gl[`TEXTURE_${name}`], value); };
    const LAYERS = 8;
    const size = 512;

    const [skins, reliefs] = [0, 1].map((which) => {
        const made = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, made);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, size, size, LAYERS);
        plain(gl.TEXTURE_2D_ARRAY, gl.REPEAT, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
        if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 6);
        const [frame, before, { program, at }] = [gl.createFramebuffer(), gl.getParameter(gl.FRAMEBUFFER_BINDING), programs.makeSkin];
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, size, size);
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(program);
        gl.uniform1i(at.which, which);
        gl.bindVertexArray(screen);
        for (let one = 0; one < LAYERS; one++) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, made, 0, one);
            gl.uniform1i(at.one, one);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        gl.deleteFramebuffer(frame);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        return made;
    });
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

    /* The place around you, on the six sides of a cube. Every picture draws one of them again. */
    const SIDE = 128;
    const cube = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 8, gl.RGBA8, SIDE, SIDE);
    plain(gl.TEXTURE_CUBE_MAP, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR);
    const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
    const cubeDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, cubeDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, SIDE, SIDE);
    const cubeFrame = gl.createFramebuffer();
    let [turnOf, stood, wasThere, lastSide] = [0, [0, 0, 1.5], '', 0];

    /* Makes something to draw on. What was drawn on before stays chosen, and only the free place 22 changes its picture. */
    function aside(make) {
        const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
        gl.activeTexture(gl.TEXTURE22);
        const made = make();
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, before);
        return made;
    }
    function canvasOf(wide, high, depth) {
        const picture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, wide, high);
        plain(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
        let deep = null;
        if (depth) {
            deep = gl.createRenderbuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, wide, high);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
        }
        return { picture, frame, wide, high, free() { gl.deleteTexture(picture); gl.deleteFramebuffer(frame); if (deep) gl.deleteRenderbuffer(deep); } };
    }
    const kept = {}; // canvases by name. They are made again when the window changes.
    function canvasFor(name, wide, high, depth) {
        const now = kept[name];
        if (now?.wide === wide && now?.high === high) return now;
        now?.free();
        return (kept[name] = aside(() => canvasOf(wide, high, depth)));
    }

    /* The shadows: a picture from the sun of everything that moves near you, with only how far it is */
    let shade = null;
    const toShade = new Float32Array(16);
    function shadeMap(many) {
        if (shade) { gl.deleteTexture(shade.picture); gl.deleteFramebuffer(shade.frame); }
        const picture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, many, many);
        plain(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        const frame = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, picture, 0);
        gl.drawBuffers([gl.NONE]);
        gl.readBuffer(gl.NONE);
        return (shade = { picture, frame, many });
    }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

    const flatPicture = (code, picture, unit, at) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, picture); gl.uniform1i(at[code], unit); };
    let [old, oldLeft] = [null, 0]; // the last picture of the sky before
    let asked = null; // somebody waits for that picture

    const self = {
        level: LEVELS.medium, cube, skins, reliefs, toShade,
        get stood() { return stood; }, get puddle() { return kept.puddle?.picture ?? null; }, get shade() { return shade?.picture ?? null; }, shaded: false, mirrored: false,

        /* Binds what the materials need, once for every picture */
        bind() {
            [[gl.TEXTURE17, gl.TEXTURE_2D_ARRAY, skins], [gl.TEXTURE18, gl.TEXTURE_2D_ARRAY, reliefs], [gl.TEXTURE19, gl.TEXTURE_CUBE_MAP, cube], [gl.TEXTURE20, gl.TEXTURE_2D, self.puddle], [gl.TEXTURE21, gl.TEXTURE_2D, self.shade]].forEach(([unit, kind, one]) => { gl.activeTexture(unit); gl.bindTexture(kind, one); });
        },

        /* Draws the next side of the cube. where: which sky it is, so that a new one is drawn at once. */
        surround(eye, sky, time, draw) {
            const all = wasThere !== sky || Math.hypot(eye[0] - stood[0], eye[1] - stood[1]) > 25;
            if (!all && time - lastSide < self.level.around) return;
            lastSide = time;
            const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
            gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFrame);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, cubeDepth);
            gl.viewport(0, 0, SIDE, SIDE);
            if (all || turnOf === 0) stood = [eye[0], eye[1], Math.max(eye[2], 1.4)];
            wasThere = sky;
            for (const side of all ? [0, 1, 2, 3, 4, 5] : [turnOf]) {
                const [ahead, right, up] = FACES[side];
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + side, cube, 0);
                gl.activeTexture(gl.TEXTURE19);
                gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); // nothing may read what is drawn now
                draw({ eye: stood, ahead, right, up, wide: 1, high: 1 }, {});
            }
            turnOf = (turnOf + 1) % 6;
            gl.bindFramebuffer(gl.FRAMEBUFFER, before);
            gl.activeTexture(gl.TEXTURE19);
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
            if (all || turnOf === 0) gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        },

        /* What flat water mirrors: the world from below the water. level: how high the water is. */
        mirror(view, level, draw) {
            self.mirrored = false;
            if (!self.level.puddle || level === null) return;
            const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight].map((value) => Math.max(2, Math.round(value * self.level.puddle)));
            const { frame } = canvasFor('puddle', wide, high, true);
            const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
            gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
            gl.activeTexture(gl.TEXTURE20);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.viewport(0, 0, wide, high);
            const over = ([x, y, z]) => [x, y, -z];
            draw({ ...view, eye: [view.eye[0], view.eye[1], 2 * level - view.eye[2]], ahead: over(view.ahead), right: over(view.right), up: over(view.up) }, { above: level });
            gl.bindFramebuffer(gl.FRAMEBUFFER, before);
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            self.mirrored = true;
        },

        /* cast({ clip, near }) draws everything that moves. Its picture stays still while you walk, because its middle jumps from dot to dot. */
        shadows(eye, sun, cast) {
            const many = self.level.shadow;
            self.shaded = Boolean(many);
            if (!many) return;
            const { frame } = shade?.many === many ? shade : aside(() => shadeMap(many));
            const HALF = 30;
            const right = [sun[1], -sun[0], 0].map((value) => value / Math.hypot(sun[0], sun[1]));
            const up = [sun[1] * right[2] - sun[2] * right[1], sun[2] * right[0] - sun[0] * right[2], sun[0] * right[1] - sun[1] * right[0]];
            const each = (HALF * 2) / many;
            const [u, v] = [right, up].map((way) => Math.round(dot(way, [eye[0], eye[1], 0]) / each) * each);
            const w = dot(sun, [eye[0], eye[1], 0]);
            const DEEP = 60;
            for (let i = 0; i < 3; i++) toShade.set([right[i] / HALF, up[i] / HALF, -sun[i] / DEEP, 0], i * 4);
            toShade.set([-u / HALF, -v / HALF, w / DEEP, 1], 12);
            const before = gl.getParameter(gl.FRAMEBUFFER_BINDING);
            gl.activeTexture(gl.TEXTURE21);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
            gl.viewport(0, 0, many, many);
            gl.enable(gl.DEPTH_TEST);
            gl.depthMask(true);
            gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(1.6, 3);
            cast({ clip: toShade, near: (x, y, reach) => Math.hypot(x - eye[0], y - eye[1]) < HALF * 1.2 + reach });
            gl.disable(gl.POLYGON_OFFSET_FILL);
            gl.bindFramebuffer(gl.FRAMEBUFFER, before);
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        },

        /* Keeps the next picture that is drawn, and lets it fade away slowly, while the next sky is there already. Wait for it before you
           change the sky: a browser forgets a picture as soon as it shows it, so this has to happen right after the drawing. */
        keep: () => new Promise((done) => { asked = done; setTimeout(done, 400); }),
        copy() {
            const { picture, wide, high } = canvasFor('old', gl.drawingBufferWidth, gl.drawingBufferHeight, false);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.activeTexture(gl.TEXTURE22);
            gl.bindTexture(gl.TEXTURE_2D, picture);
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, wide, high);
            [old, oldLeft] = [picture, 1];
            asked();
            asked = null;
        },

        /* The last thing: rays and glow are added to the finished picture */
        finish(view, sun, ms) {
            self.glow(view, sun, ms);
            if (asked) self.copy();
        },
        glow(view, { sun, strong, tint, much }, ms) {
            const use = (name) => { const { program, at } = programs[`glow_${name}`]; gl.useProgram(program); return at; };
            const triangle = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.disable(gl.DEPTH_TEST);
            gl.bindVertexArray(screen);
            const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
            if (old) {
                const at = use('fade');
                flatPicture('seen', old, 22, at);
                gl.uniform1f(at.left, oldLeft * oldLeft * (3 - 2 * oldLeft));
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                triangle();
                oldLeft -= ms / 2600;
                if (oldLeft <= 0) { old = null; kept.old?.free(); delete kept.old; }
            }
            if (!self.level.glow) return;
            const whole = canvasFor('whole', wide, high, false);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.activeTexture(gl.TEXTURE22);
            gl.bindTexture(gl.TEXTURE_2D, whole.picture);
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, wide, high);
            const [w, h] = [Math.max(2, wide >> 2), Math.max(2, high >> 2)];
            const [a, b, c] = ['a', 'b', 'c'].map((name) => canvasFor(name, w, h, false));
            gl.disable(gl.BLEND);
            gl.colorMask(true, true, true, true);
            gl.viewport(0, 0, w, h);
            const deep = dot(sun, view.ahead);
            const sunAt = [0.5 + (0.5 * dot(sun, view.right)) / Math.max(deep, 0.05) / view.wide, 0.5 + (0.5 * dot(sun, view.up)) / Math.max(deep, 0.05) / view.high, strong * Math.min(Math.max((deep - 0.25) * 2.2, 0), 1)];
            let at = use('bright');
            gl.bindFramebuffer(gl.FRAMEBUFFER, a.frame);
            flatPicture('seen', whole.picture, 22, at);
            gl.uniform3fv(at.sunAt, sunAt);
            gl.uniform1f(at.wideness, wide / high);
            gl.uniform2f(at.dot_, 1 / wide, 1 / high);
            triangle();
            let source = a;
            if (sunAt[2] > 0.01) {
                source = canvasFor('d', w, h, false);
                at = use('rays');
                gl.bindFramebuffer(gl.FRAMEBUFFER, source.frame);
                flatPicture('raw', a.picture, 22, at);
                flatPicture('grain', grain, 6, at);
                gl.uniform3fv(at.sunAt, sunAt);
                triangle();
            }
            at = use('soften');
            for (const [from, to, way] of [[source, b, [1.6 / w, 0]], [b, c, [0, 1.6 / h]]]) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
                flatPicture('seen', from.picture, 23, at);
                gl.uniform2f(at.way, ...way);
                triangle();
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, wide, high);
            gl.colorMask(true, true, true, false);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); // it gets lighter, but never too bright
            at = use('add');
            flatPicture('seen', c.picture, 23, at);
            gl.uniform3fv(at.tint, sunAt[2] > 0.01 ? tint : [0, 0, 0]);
            gl.uniform1f(at.much, much);
            triangle();
            gl.disable(gl.BLEND);
        },
    };
    return self;
}
