/* The clinic as a place to walk through. pov.js loads this file after the first picture is there.
   Blender made the shapes and calculated their light (design/login-scene/walk.py), and WebGL draws them live.
   The medicines in the storage room come from store.js. Metres: x goes right, y goes into the clinic and z goes up. */

const SEEN = 118; // the picture of the sky goes from the top to this many degrees below it
const RAD = Math.PI / 180;

/* What all shaders share: the picture of the sky, what shiny things reflect, noise, and the colours of the renders */
const HEAD = `#version 300 es
    precision highp float; precision highp sampler3D;
    uniform sampler2D far, map, mirrors, grain; uniform sampler3D tones;
    uniform vec3 eye, inner; uniform float time, top;
    out vec4 colour;

    vec2 around(vec3 way) { return vec2(atan(way.x, way.y) / 6.28318531 + .5, acos(clamp(way.z, -1., 1.)) / 3.14159265); }
    vec3 sky(vec3 way) { vec2 at = around(way); return textureLod(far, vec2(at.x, min(at.y * 180. / ${SEEN}., .998)), 0.).rgb; }
    vec3 tone(vec3 light) {
        vec3 at = clamp((log2(max(light, 1e-4)) + 10.) / 16., 0., 1.);
        return texture(tones, at * (31. / 32.) + .5 / 32.).rgb + (texelFetch(grain, ivec2(gl_FragCoord.xy) & 255, 0).a - .5) / 255.;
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
    }`;
const TOOLS = `
    vec3 facing(vec2 way) {
        way = way * 2.0078431 - 1.0039216;
        vec3 n = vec3(way, 1. - abs(way.x) - abs(way.y));
        if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.);
        return normalize(n);
    }
    vec3 bright(vec4 light) { return light.rgb * exp2(floor(light.a * 255. + .5) - 128.); }`;

const SHADERS = {
    /* Everything that has its light in its points. People have bones, and plants stand in many places. */
    solid: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec2 way; layout(location = 2) in vec2 gloss; layout(location = 3) in uvec2 bone; layout(location = 4) in vec4 lit; layout(location = 5) in vec2 cloth;
        uniform mat4 clip, home, bones[11]; uniform vec3 low, size, now[6], then[6]; uniform float people, moves, time;
        out vec3 light, at, normal, iris; out vec2 shine, weave;
        const int PARENT[11] = int[11](0, 0, 1, 1, 0, 0, 5, 6, 0, 8, 9);
        ${TOOLS}
        vec3 six(vec3 cube[6], vec3 n) { vec3 s = n * n; return cube[n.x > 0. ? 0 : 1] * s.x + cube[n.y > 0. ? 2 : 3] * s.y + cube[n.z > 0. ? 4 : 5] * s.z; }
        void main() {
            vec3 p = low + size * point, n = facing(way);
            iris = vec3(0); light = bright(lit); shine = gloss; weave = vec2(cloth.x, (cloth.y * 2. - 1.) / .019);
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
            if (people < 0.) light *= 1.35; // leaves let light through on both sides
            if (people < 0.) at.xy += sin(time * vec2(1.1, .9) + at.yx * .7 + at.z * .5) * .012 * max(at.z - .5, 0.);
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 light, at, normal, iris; in vec2 shine, weave;
        const vec3 TONES[4] = vec3[4](vec3(0.060, 0.391, 0.156), vec3(0.981, 0.651, 0.029), vec3(0.861, 0.285, 0.093), vec3(0.237, 0.190, 0.821)); // divided by the cream of the cloth, which is in the light already
        void main() {
            vec3 seen = light, n = normalize(normal); vec2 gloss = shine;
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
            colour = vec4(tone(shiny(seen, at, n, gloss, dot(light, vec3(1.2)) + .4)), 1);
        }`],

    /* Flat faces: their light is on the light map. Floors, grass and sand get their pattern here. */
    flat: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec2 way; layout(location = 2) in vec2 gloss; layout(location = 3) in vec2 spot; layout(location = 4) in vec4 paint;
        uniform mat4 clip; uniform vec3 low, size; uniform vec2 sheet;
        out vec3 at, normal, tint; out vec2 shine, on; flat out int kind;
        ${TOOLS}
        void main() {
            at = low + size * point; normal = facing(way); shine = gloss; on = spot * 65535. / 16. / sheet;
            tint = pow(paint.rgb, vec3(2.2)); kind = int(paint.a * 255. + .5);
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 at, normal, tint; in vec2 shine, on; flat in int kind;
        vec3 hex(int v) { return pow(vec3(v >> 16 & 255, v >> 8 & 255, v & 255) / 255., vec3(2.2)); }
        vec3 tiles(vec2 p, float wide, float gap, vec3 a, vec3 b, vec3 joint, float stain) {
            vec2 cell = p / wide, away = abs(fract(cell) - .5), soft = fwidth(cell) + .001;
            vec2 line = smoothstep(vec2(.5 - gap) - soft, vec2(.5 - gap) + soft, away) * min(vec2(1), gap * 2.5 / soft + .1);
            vec3 stone = mix(a, b, texelFetch(grain, ivec2(floor(cell)) & 255, 0).a);
            return mix(stone, joint, max(line.x, line.y)) * mix(vec3(1), mix(hex(0x8d97b5), vec3(1), smoothstep(.3, .7, stain)), .35);
        }
        void main() {
            vec3 light = (exp2(texture(map, on).rgb * log2(1. + top * 32.)) - 1.) / 32., paint = tint; vec2 gloss = shine;
            float stain = texture(grain, at.xy * .043).r, fine = texture(grain, at.xy * .9).g;
            if (kind == 1) { paint = tiles(at.xy, .6, .007, hex(0xcddaf6), hex(0xc0cff0), hex(0x93a7d6), stain); gloss = vec2(.063, mix(.10, .22, smoothstep(.38, .62, stain))); }
            else if (kind == 2) { paint = tiles(at.xy, .92, .0085, hex(0xa9b9de), hex(0x9aabd5), hex(0x6d7fb0), stain); gloss = vec2(.063, mix(.16, .42, smoothstep(.38, .62, stain))); }
            else if (kind == 3) { paint = mix(mix(hex(0x2f8a4a), hex(0x5fb158), smoothstep(.35, .65, texture(grain, at.xy * .012).r)), hex(0x1c5a35), .15 + .7 * smoothstep(.3, .75, fine)); gloss = vec2(0, 1); }
            else if (kind == 4) {
                float sandy = smoothstep(3., 3.5, at.y + (texture(grain, at.xy * .034).r - .5) * 2.6);
                paint = mix(mix(hex(0x1f6b43), hex(0x3f9a58), texture(grain, at.xy * .24).r), mix(hex(0xc9a877), hex(0xf0d9ae), .3 + .7 * fine), sandy);
                paint *= mix(1., .55, smoothstep(-.70, -.84, at.z)); // wet sand
                gloss = vec2(0, 1);
            }
            colour = vec4(tone(shiny(paint * light, at, normalize(normal), gloss, dot(light, vec3(.8)) + .1)), 1);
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
        in vec3 at;
        void main() {
            float shore = 10.1 + .55 * sin(at.x * .31 + .6) + .28 * sin(at.x * .83) + .1 * sin(at.x * 2.1);
            float lap = .28 * sin(time * .7 + at.x * .21) + .12 * sin(time * 1.1 - at.x * .5), out_ = at.y - shore + lap;
            vec2 wave = texture(grain, at.xy * vec2(.05, .11) + time * vec2(.006, .011)).rg + texture(grain, at.xy * vec2(.13, .31) - time * vec2(.012, .017)).gr - 1.;
            vec3 seen = sky(normalize(at - vec3(3, .5, 1.5) + vec3(wave * clamp(out_, 0., 9.) * .55, 0)));
            vec3 way = normalize(at - eye), over = reflect(way, normalize(vec3(wave * .22, 1)));
            seen = mix(seen, sky(over), (.08 + .5 * pow(1. - abs(way.z), 5.)) * smoothstep(50., 8., distance(at.xy, eye.xy)));
            float foam = smoothstep(.9, .0, abs(out_ - .35)) * smoothstep(.42, .62, texture(grain, at.xy * vec2(.16, .3) + time * .01).r + .12 * wave.x);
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
};


/* What hangs on the walls: a photo in its frame, and a round sign with the logo. They are pictures already, so they do not get the colours of the renders.
   kind: 0 the shadow of the photo, 1 the shadow of the sign, 2 the sides of the frame, 3 the edge of the sign, 4 the photo, 5 the logo */
const ROUND_SIGN = 0.98;
const hanging = (framed) => [`#version 300 es
    layout(location = 0) in vec3 point; layout(location = 1) in vec2 spot; layout(location = 2) in vec2 look; uniform mat4 clip; out vec2 p; out float bright; flat out int kind;
    void main() { p = spot; kind = int(look.x + .5); bright = look.y; gl_Position = clip * vec4(point, 1); }`, `#version 300 es
    precision highp float; in vec2 p; in float bright; flat in int kind; out vec4 colour;
    uniform sampler2D photo, logo; uniform vec3 shades[2]; uniform float halo;
    ${framed}
    void main() {
        vec2 wide = fwidth(p); float size = max(wide.x, wide.y) * .75 + 1e-5, r = length(p), R = float(${ROUND_SIGN});
        if (kind == 0) colour = vec4(0, 0, 0, shadow(p));
        else if (kind == 1) {
            float dark = .4 * (1. - smoothstep(R - .03, R + .1, length(p + vec2(0, .04)))), far = max(r - R, 0.);
            colour = vec4(vec3(.45, .68, 1.) * halo * exp(-far * 9.) * (1. - smoothstep(.2, .32, far)), dark * (1. - halo));
        }
        else if (kind == 2) colour = vec4(vec3(.42, .235, .12) * bright * shades[0], 1);
        else if (kind == 3) colour = vec4(vec3(.05, .11, .27) * bright * shades[1], 1);
        else if (kind == 4) colour = framed(photo, p, size, shades[0]);
        else {
            vec4 seen = texture(logo, vec2(p.x, -p.y) / R * .494 + .5);
            float cover = 1. - smoothstep(R - size, R + size, r), edge = smoothstep(.955, .985, r / R);
            colour = vec4(mix(vec3(.02, .05, .13), seen.rgb, seen.a) * (1. + edge * .9 * p.y / R) * shades[1] * cover, cover);
        }
    }`];

function hangingShapes(wall) {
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

/* wall: what hangs on the walls, and framed: how the photo looks, both from pov.js */
export async function load(gl, get, small, wall, framed) {
    const shapes = await get('walk.bin').then(unpack);
    const { lists, parts, flats, plants, grid, lamps } = shapes;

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
    compile({ ...SHADERS, wall: hanging(framed) });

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
    const flat = bundle([[padded(lists['flat.points']), 4], [lists['flat.normals'], 2], [lists['flat.shine'], 2], [lists['flat.uv'], 2], [lists['flat.tint'], 4]], lists['flat.faces']);
    plants.forEach((plant, i) => {
        const list = (name) => lists[`plant${i}.${name}`];
        plant.vao = bundle([[padded(list('points')), 4], [list('normals'), 2], [list('shine'), 2]], list('faces'));
        plant.points = list('points').length / 3;
        plant.corners = list('faces').length;
        const [x, y, z, w, d, h] = plant.box;
        plant.reach = Math.hypot(w, d, h) / 2;
        plant.middle = [x + w / 2, y + d / 2, z + h / 2, 1];
    });
    const screen = bundle([[new Float32Array([-1, -1, 3, -1, -1, 3]), 2]]);
    const square = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    const panes = bundle([[new Float32Array([[0, 0.07, 0.92], [0, 2.99, 0.92], [0, 2.99, 2.63], [0, 0.07, 0.92], [0, 2.99, 2.63], [0, 0.07, 2.63], [0.04, 3.03, 0.92], [3.48, 3.03, 0.92], [3.48, 3.03, 2.63], [0.04, 3.03, 0.92], [3.48, 3.03, 2.63], [0.04, 3.03, 2.63]].flat()), 3]]);
    const hangs = hangingShapes(wall);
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

    let light; // of the sky that you see now

    /* Gets the light and the pictures of a sky. Returns what puts them in place. */
    async function prepare(sky) {
        const bitmap = (name) => get(name).then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
        const [points, far, map, mirrors, tones] = await Promise.all([get(`walk-${sky}.bin`).then(unpack), bitmap(`walk-${sky}-far${small ? '-small' : ''}.webp`), bitmap(`walk-${sky}-map.webp`), bitmap(`walk-${sky}-mirror.webp`), bitmap(`walk-${sky}-tone.png`)]);
        return () => {
            const made = { sky, top: points.top, textures: [], buffers: [] };
            const picture = (image, wrap, mips) => {
                made.textures.push(texture(gl.TEXTURE_2D, wrap, mips));
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
                if (mips) gl.generateMipmap(gl.TEXTURE_2D);
            };
            picture(far, gl.REPEAT);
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
                return buffer(out);
            });
            const colours = (list) => Array.from({ length: list.length / 4 }, (_, i) => { const [r, g, b, e] = list.subarray(i * 4, i * 4 + 4); return [r, g, b].map((v) => (v / 255) * 2 ** (e - 128)); });
            made.air = colours(points.lists.air);
            made.store = colours(points.lists.store); // six for every place on the shelves, and at the end six for the middle of the room
            made.inner = [0, 1, 2].map((i) => made.store.slice(-6).reduce((sum, side) => sum + side[i] / 6, 0));
            const old = light;
            light = made;
            old?.textures.forEach((one) => gl.deleteTexture(one));
            [old?.solid, ...(old?.plants ?? [])].forEach((one) => one && gl.deleteBuffer(one));
        };
    }


    /* Walls: how far every spot is from the next one ---------------------------------------------------------- */

    const [X0, Y0, CELL, WIDE, HIGH] = grid;
    function room(x, y) {
        const wall = fixed(x, y);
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
            const [ax, ay] = [x - doctor.place[0], y - doctor.place[1]];
            const near = Math.hypot(ax, ay);
            if (near < 0.6) [x, y] = [x + (ax / (near || 1)) * (0.6 - near), y + (ay / (near || 1)) * (0.6 - near)];
        }
        return room(x, y) > body(x, y) * 0.6 ? [x, y] : start;
    }

    /* How high the ground is */
    function ground(x, y) {
        if (x > -0.07 && x < 12.55 && y > -0.05 && y < 3.12) return 0;
        return y < 0 ? -0.105 : -0.045 - (Math.min(Math.max((y - 3.4) / 5.5, 0), 1) ** 1.4) * 0.75;
    }

    /* The way from one spot to another around everything that stands there, as a list of corners. It may go through the door, which opens for you. */
    function route(from, to) {
        const now = leaf;
        leaf = OPEN;
        const found = search(from, to);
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

    function live(ms, time, eye, calm) {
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
    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    let shelves; // the medicines, from store.js

    /* hidden: who you are, because you do not see yourself. monitor: its place, and how much it shows of the login page. */
    function draw(view, time, hidden, monitor, pictures) {
        const { eye, ahead, right, up, wide, high } = view;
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

        [[gl.TEXTURE_2D, light.textures[0]], [gl.TEXTURE_2D, light.textures[1]], [gl.TEXTURE_2D, light.textures[2]], [gl.TEXTURE_3D, light.textures[3]], [gl.TEXTURE_2D, grain]].forEach(([kind, one], i) => {
            gl.activeTexture(gl.TEXTURE2 + i);
            gl.bindTexture(kind, one);
        });
        const use = (name) => {
            const { program, at } = programs[name];
            gl.useProgram(program);
            ['far', 'map', 'mirrors', 'tones', 'grain'].forEach((one, i) => gl.uniform1i(at[one], i + 2));
            gl.uniform3fv(at.eye, eye);
            gl.uniform3fv(at.inner, light.inner);
            gl.uniform1f(at.time, (time / 1000) % 10000);
            gl.uniform1f(at.top, light.top);
            gl.uniformMatrix4fv(at.clip, false, clip);
            return at;
        };
        const box = (at, [x, y, z_, a, b, c]) => { gl.uniform3f(at.low, x, y, z_); gl.uniform3f(at.size, a, b, c); };

        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.colorMask(true, true, true, false); // only the monitor makes an opening

        const inStore = door.share > 0 || stores(...eye); // with the door shut nobody sees what is in there
        let at = use('solid');
        gl.bindVertexArray(solids);
        gl.bindBuffer(gl.ARRAY_BUFFER, light.solid);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        for (const part of parts) {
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

        gl.uniform1f(at.people, -1);
        plants.forEach((plant, i) => {
            gl.bindVertexArray(plant.vao);
            gl.vertexAttribI4ui(3, 0, 0, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, light.plants[i]);
            gl.enableVertexAttribArray(4);
            box(at, plant.box);
            plant.moves.forEach((move, one) => {
                const middle = [0, 1, 2].map((r) => plant.middle.reduce((sum, value, c) => sum + value * move[c * 4 + r], 0));
                const reach = plant.reach * Math.hypot(move[0], move[1], move[2]);
                if (!seen(middle, reach)) return;
                const away = Math.hypot(middle[0] - eye[0], middle[1] - eye[1]) - reach;
                const leaves = (plant.corners - plant.woodCorners) * (away < 12 ? 1 : away < 26 ? 0.7 : 0.45) * (small ? 0.7 : 1);
                gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, one * plant.points * 4);
                gl.uniformMatrix4fv(at.home, false, move);
                gl.drawElements(gl.TRIANGLES, plant.woodCorners + Math.floor(leaves / 3) * 3, gl.UNSIGNED_INT, 0);
            });
        });

        at = use('flat');
        gl.bindVertexArray(flat);
        gl.uniform2fv(at.sheet, shapes.map);
        for (const part of flats) {
            box(at, part.box);
            gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_INT, part.first * 4);
        }

        if (inStore) shelves?.draw({ use, light, eye, seen });

        if (pictures.photo && pictures.logo) {
            at = use('wall');
            ['photo', 'logo'].forEach((name, i) => {
                gl.activeTexture(gl.TEXTURE8 + i);
                gl.bindTexture(gl.TEXTURE_2D, pictures[name]);
                gl.uniform1i(at[name], 8 + i);
            });
            gl.uniform3fv(at.shades, [...wall.photo.light[light.sky], ...wall.logo.light[light.sky]]);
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

        at = use('sky');
        gl.bindVertexArray(screen);
        gl.uniform3fv(at.ahead, ahead);
        gl.uniform3fv(at.right, right.map((value) => value * wide));
        gl.uniform3fv(at.up, up.map((value) => value * high));
        gl.drawArrays(gl.TRIANGLES, 0, 3);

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

        gl.depthMask(true);
        shelves?.drawHeld({ use, light, view, square });

        // Everything back to how pov.js likes it
        gl.colorMask(true, true, true, true);
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(null);
    }

    return {
        prepare, draw, live, walk, route, pointed, ground, room, people, door, stores, store: shapes.store, get sky() { return light?.sky; },
        tools: { compile, bundle, HEAD }, fill: (things) => { shelves = things; },
    };
}
