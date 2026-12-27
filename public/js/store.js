/* The medicines in the storage room. pov.js loads this file and the list of medicines when you start to walk.
   Every medicine gets a place on the shelves, and there a box with its name, and a strip, an inhaler, a sachet or what else it comes in.
   Nothing here is an image file: the shapes are counted, and the labels are written on a canvas. walk.js draws them with its light.
   Metres. In a shape, x goes right, y goes to the back, z goes up, and it stands on z = 0. */

const RAD = Math.PI / 180;

/* What the parts of a pack are made of: how much they mirror, and how rough they are */
const LOOKS = ['label', 'card', 'brand', 'dark', 'foil', 'pill', 'pill2', 'plastic', 'amber'];
const GLOSS = [[0.063, 0.34], [0.05, 0.5], [0.063, 0.2], [0.063, 0.24], [0.62, 0.34], [0.063, 0.22], [0.063, 0.22], [0.075, 0.12], [0.09, 0.06]];

/* brand, dark, pill and second half of the pill */
const COLOURS = [
    ['#2563eb', '#14295c', '#fdfdfb', '#fdfdfb'], ['#0d9488', '#0b4f4a', '#fff7e0', '#1fb5a6'], ['#e5484d', '#7d1f2a', '#f7b7b2', '#e5484d'],
    ['#7c5cd6', '#3a2a75', '#fbfaff', '#8f74e0'], ['#ea8a1f', '#7a4208', '#fff1d6', '#f0a03c'], ['#1f9d57', '#0f4f2c', '#f4fbee', '#36b56c'],
    ['#0e90c9', '#0b4663', '#ffffff', '#39aee0'], ['#d6409f', '#701f55', '#ffe6f4', '#de5fae'],
];

/* What else is in the drawers. These are only things for the picture, so nobody can take them. */
const SUPPLIES = [['Bandages', 'Roll'], ['Cotton balls', 'Bag'], ['Face masks', 'Box'], ['Gauze pads', 'Clean'], ['Plasters', 'Box'], ['Gloves', 'Box']].map(([name, form]) => ({ name, strength: null, form, unit: null, available: true }));

/* The label of one medicine: the front of its box, a strip for the top and the sides, and the tag on the shelf */
const LABEL = [512, 600];
const FRONT = [0, 0, 512, 320];
const STRIP = [0, 320, 512, 512];
const SIDE = [0, 320, 320, 512];
const TAG = [0, 514, 512, 594];
const BOX = [0.176, 0.066, 0.11];


/* Shapes ---------------------------------------------------------------------------------------------------- */

function forge() {
    const [points, ways, spots, faces, meshes] = [[], [], [], [], {}];
    let first = 0;

    function put(point, way, look, spot = [0, 0]) {
        points.push(...point);
        ways.push(...way);
        spots.push(spot[0] / LABEL[0], spot[1] / LABEL[1], LOOKS.indexOf(look));
        return points.length / 3 - 1;
    }
    const quad = (a, b, c, d) => faces.push(a, b, c, a, c, d);
    const unit = (way) => { const long = Math.hypot(...way) || 1; return way.map((value) => value / long); };

    /* Rows of points become a surface. at(row, column) gives a point, a direction, and a spot on the label. */
    function sheet(rows, columns, look, at) {
        const made = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + 1 }, (_, j) => { const [point, way, spot] = at(i / rows, j / columns); return put(point, unit(way), look, spot); }));
        for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) quad(made[i][j], made[i][j + 1], made[i + 1][j + 1], made[i + 1][j]);
    }

    /* A box whose edges are cut off a little. printed: it has the label on it. */
    function box(low, high, cut, look, printed) {
        const point = (signs, main) => [0, 1, 2].map((i) => (signs[i] < 0 ? low[i] : high[i]) - (i === main ? 0 : signs[i] * cut));
        const way = (main, sign) => [0, 1, 2].map((i) => (i === main ? sign : 0));
        for (const main of [0, 1, 2]) for (const sign of [-1, 1]) {
            const [u, v] = [(main + 1) % 3, (main + 2) % 3];
            const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
                const signs = [0, 0, 0];
                [signs[main], signs[u], signs[v]] = [sign, a, b];
                const [right, up] = main === 1 ? [signs[0] * -sign, signs[2]] : main === 0 ? [signs[1] * sign, signs[2]] : [signs[0], signs[1]];
                const [s, t] = [(right + 1) / 2, (up + 1) / 2];
                const [x0, y0, x1, y1] = main === 1 ? FRONT : main === 0 ? SIDE : STRIP;
                const spot = main === 0 ? [x0 + t * (x1 - x0), y0 + s * (y1 - y0)] : [x0 + s * (x1 - x0), y1 - t * (y1 - y0)]; // the words go up along the sides
                return put(point(signs, main), way(main, sign), printed ? 'label' : look, spot);
            });
            quad(...corners);
        }
        for (const along of [0, 1, 2]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
            const [u, v] = [(along + 1) % 3, (along + 2) % 3];
            const signs = (end) => { const all = [0, 0, 0]; [all[along], all[u], all[v]] = [end, a, b]; return all; };
            quad(put(point(signs(-1), u), way(u, a), look), put(point(signs(1), u), way(u, a), look), put(point(signs(1), v), way(v, b), look), put(point(signs(-1), v), way(v, b), look));
        }
        for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) faces.push(...[0, 1, 2].map((main) => put(point([x, y, z], main), way(main, [x, y, z][main]), look)));
    }

    /* Something round that stands upright. profile: how wide it is at which height. */
    function lathe(profile, look, [x, y] = [0, 0], steps = 28) {
        for (let i = 1; i < profile.length; i++) {
            const [[r0, z0], [r1, z1]] = [profile[i - 1], profile[i]];
            sheet(1, steps, look, (t, s) => {
                const [c, d, r] = [Math.cos(s * 2 * Math.PI), Math.sin(s * 2 * Math.PI), r0 + (r1 - r0) * t];
                return [[x + r * c, y + r * d, z0 + (z1 - z0) * t], [c * (z1 - z0), d * (z1 - z0), r0 - r1]];
            });
        }
    }

    /* A pill in its strip, which sticks out to the front. long: how much longer than round, for capsules. */
    function pill(x, z, r, long, high) {
        for (const side of [-1, 1]) sheet(4, 9, side < 0 ? 'pill' : 'pill2', (t, s) => {
            const [b, column] = [t * Math.PI / 2, s * 9];
            const a = (Math.min(Math.max(column - 1, 0), 7) / 7 - 0.5) * Math.PI;
            const straight = column < 0.5 || column > 8.5 ? 0 : long;
            return [[x + side * (straight + r * Math.cos(a) * Math.sin(b)), -0.001 - high * Math.cos(b), z + r * Math.sin(a) * Math.sin(b)], [side * Math.cos(a) * Math.sin(b) * high, -Math.cos(b) * r, Math.sin(a) * Math.sin(b) * high]];
        });
    }

    const done = (name) => { meshes[name] = { first, count: faces.length - first }; first = faces.length; };

    box([-BOX[0] / 2, -BOX[1] / 2, 0], [BOX[0] / 2, BOX[1] / 2, BOX[2]], 0.0022, 'card', true);
    done('box');

    for (const [name, r, long, high] of [['tablets', 0.0098, 0, 0.0052], ['capsules', 0.0062, 0.0062, 0.0064], ['lozenges', 0.0118, 0, 0.0068]]) {
        box([-0.077, -0.001, 0], [0.077, 0.001, 0.074], 0.0006, 'foil');
        for (let i = 0; i < 5; i++) for (const z of [0.0205, 0.0535]) pill((i - 2) * 0.0292, z, r, long, high);
        done(name);
    }

    // A bag with powder: flat at its edges and thick in the middle
    for (const side of [-1, 1]) sheet(10, 14, side < 0 ? 'label' : 'foil', (t, s) => {
        const [u, v] = [s * 2 - 1, t * 2 - 1];
        const thick = (a, b) => 0.011 * Math.max(0, 1 - (a / 0.9) ** 4) ** 0.7 * Math.max(0, 1 - (b / 0.86) ** 4) ** 0.7 + 0.0006;
        const e = 0.02;
        return [[u * 0.064, side * thick(u, v), (v + 1) * 0.04], [-(thick(u + e, v) - thick(u - e, v)) / (2 * e * 0.064), side, -(thick(u, v + e) - thick(u, v - e)) / (2 * e * 0.04)], [FRONT[0] + s * 512, FRONT[3] - t * 320]];
    });
    done('sachets');

    box([-0.024, -0.021, 0.030], [0.024, 0.021, 0.106], 0.008, 'brand');
    box([-0.020, -0.066, 0.004], [0.020, -0.028, 0.036], 0.006, 'dark'); // the cap of the mouthpiece
    box([-0.018, -0.034, 0.008], [0.018, 0.016, 0.040], 0.007, 'brand');
    lathe([[0.0150, 0.100], [0.0150, 0.132], [0.0135, 0.136], [0.0001, 0.137]], 'foil', [0, 0.001]);
    done('inhalers');

    for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.0225;
        lathe([[0.0001, 0], [0.0075, 0], [0.0092, 0.003], [0.0092, 0.046], [0.0062, 0.054], [0.0034, 0.057], [0.0034, 0.062]], 'plastic', [x, 0], 16);
        box([x - 0.0078, -0.0013, 0.061], [x + 0.0078, 0.0013, 0.082], 0.0009, 'plastic');
    }
    box([-0.054, -0.0012, 0.006], [0.054, 0.0012, 0.026], 0.0008, 'plastic'); // they hang together
    done('nebules');

    lathe([[0.0001, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.108], [0.034, 0.117], [0.028, 0.125], [0.019, 0.131], [0.015, 0.134]], 'amber');
    lathe([[0.0185, 0.133], [0.0185, 0.157], [0.0170, 0.160], [0.0001, 0.160]], 'card');
    sheet(1, 22, 'label', (t, s) => { const a = (s - 0.5) * 230 * RAD; return [[0.0365 * Math.sin(a), -0.0365 * Math.cos(a), 0.010 + t * 0.0915], [Math.sin(a), -Math.cos(a), 0], [FRONT[0] + s * 512, FRONT[3] - t * 320]]; });
    done('bottles');

    lathe([[0.0001, 0], [0.0165, 0], [0.0175, 0.002], [0.0165, 0.024], [0.0001, 0.025]], 'dark');
    sheet(8, 36, 'label', (t, s) => {
        const [a, wide, deep] = [(s - 0.5) * 2 * Math.PI, 0.0215 + 0.0105 * t, 0.0215 * (1 - t ** 1.6) + 0.0009];
        return [[wide * Math.sin(a), -deep * Math.cos(a), 0.026 + t * 0.118], [Math.sin(a) * deep, -Math.cos(a) * wide, 0.004], [STRIP[0] + t * 330, STRIP[1] + Math.abs(((s * 2) % 1) * 192)]];
    });
    done('tubes');

    const [wide, high] = [0.36, 0.36 * (TAG[3] - TAG[1]) / (TAG[2] - TAG[0])];
    quad(...[[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => put([(s - 0.5) * wide, 0, (t - 0.5) * high], [0, -1, 0], 'label', [TAG[0] + s * 512, TAG[3] - t * (TAG[3] - TAG[1])])));
    done('tag');

    return { meshes, points: new Float32Array(points), ways: new Float32Array(ways), spots: new Float32Array(spots), faces: new Uint32Array(faces) };
}


/* Labels ---------------------------------------------------------------------------------------------------- */

const colours = (i) => COLOURS[(i * 3) % COLOURS.length];

function writeLabel(g, medicine, [brand, dark], font) {
    const { name, strength, form, available } = medicine;
    const words = (size, weight = 700) => { g.font = `${weight} ${size}px ${font}`; };
    const shorter = (text, wide) => {
        if (g.measureText(text).width <= wide) return text;
        while (text && g.measureText(`${text}…`).width > wide) text = text.slice(0, -1);
        return `${text.trimEnd()}…`;
    };
    const cross = (x, y, size, colour) => {
        g.fillStyle = colour;
        g.fillRect(x - size / 2, y - size / 6, size, size / 3);
        g.fillRect(x - size / 6, y - size / 2, size / 3, size);
    };
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';

    // The front
    g.fillStyle = '#fbfcff';
    g.fillRect(...FRONT);
    const wave = (x, colour) => {
        g.fillStyle = colour;
        g.beginPath();
        g.moveTo(x + 62, 0);
        g.bezierCurveTo(x - 26, 110, x + 74, 190, x - 40, 320);
        g.lineTo(512, 320);
        g.lineTo(512, 0);
        g.fill();
    };
    g.globalAlpha = 0.22;
    wave(376, brand);
    g.globalAlpha = 1;
    wave(404, brand);
    cross(464, 48, 44, '#fff');
    cross(37, 42, 26, brand);
    g.fillStyle = dark;
    words(20, 600);
    g.fillText('LLCC School Clinic', 60, 49);

    // Its name in up to four lines, as large as it fits
    let [size, lines] = [62, []];
    for (; size > 20; size -= 2) {
        words(size, 800);
        lines = [''];
        for (const word of name.split(' ')) {
            const line = lines.at(-1);
            if (line && g.measureText(`${line} ${word}`).width > 344) lines.push(word);
            else lines[lines.length - 1] = line ? `${line} ${word}` : word;
        }
        if (lines.length * size * 1.08 <= 158 && lines.every((line) => g.measureText(line).width <= 344)) break;
    }
    g.fillStyle = '#131f3d';
    const top = 74 + (158 - lines.length * size * 1.08) / 2;
    lines.forEach((line, i) => g.fillText(shorter(line, 344), 24, top + (i + 0.84) * size * 1.08));

    words(29, 700);
    const amount = shorter(strength || form, 310);
    const wide = g.measureText(amount).width + 36;
    g.fillStyle = brand;
    g.beginPath();
    g.roundRect(24, 250, wide, 48, 24);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(amount, 42, 284);
    words(24, 600);
    g.fillStyle = dark;
    if (strength && wide < 230) g.fillText(form, 38 + wide, 283);

    // The top and the sides
    g.fillStyle = brand;
    g.fillRect(STRIP[0], STRIP[1], 512, STRIP[3] - STRIP[1]);
    g.fillStyle = dark;
    g.fillRect(STRIP[0], STRIP[3] - 34, 512, 34);
    let line = 46;
    for (words(line, 800); line > 24 && g.measureText(name).width > 270; line -= 2) words(line, 800);
    g.fillStyle = '#fff';
    g.fillText(shorter(name, 270), 24, 412);
    words(26, 600);
    g.fillText(shorter(strength || form, 270), 24, 452);
    cross(430, 400, 66, '#fff');

    // The tag on the shelf
    const [x, y, right, bottom] = TAG;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y - 2, right - x, bottom - y + 8);
    g.fillStyle = available ? '#1f9d57' : '#98a1b3';
    g.fillRect(x, y - 2, 14, bottom - y + 8);
    let small = 36;
    for (words(small, 750); small > 25 && g.measureText(name).width > 474; small -= 1) words(small, 750);
    g.fillStyle = available ? '#131f3d' : '#5b6579';
    g.fillText(shorter(name, 474), 28, y + 37);
    words(23, 600);
    g.fillStyle = available ? '#4a5568' : '#5b6579';
    g.fillText(shorter(available ? [strength, form].filter(Boolean).join(' · ') : 'Not available right now', 474), 28, y + 67);
}


/* Moves: matrices with their columns one after the other, as WebGL wants them --------------------------------- */

function times(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) out[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i];
    return out;
}

/* Turns around the upright axis, leans to the back, and rolls to the side, in degrees */
function pose([x, y, z], turn = 0, lean = 0, roll = 0, size = 1) {
    const [c, s, C, S, k, l] = [turn, -lean, roll].flatMap((angle) => [Math.cos(angle * RAD), Math.sin(angle * RAD)]);
    const upright = [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1];
    const leaning = [size, 0, 0, 0, 0, C * size, S * size, 0, 0, -S * size, C * size, 0, 0, 0, 0, 1];
    return times(times(upright, leaning), [k, 0, -l, 0, 0, 1, 0, 0, l, 0, k, 0, 0, 0, 0, 1]);
}

/* A move between two others */
function between(a, b, share) {
    const out = a.map((value, i) => value + (b[i] - value) * share);
    const sizes = [0, 4, 8].map((c) => Math.hypot(a[c], a[c + 1], a[c + 2]) * (1 - share) + Math.hypot(b[c], b[c + 1], b[c + 2]) * share);
    const column = (c) => [...out.subarray(c, c + 3)];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const unit = (p) => { const long = Math.hypot(...p) || 1; return p.map((value) => value / long); };
    const x = unit(column(0));
    const y = unit(column(4).map((value, i) => value - x[i] * dot(x, column(4))));
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    [x, y, z].forEach((axis, i) => out.set(axis.map((value) => value * sizes[i]), i * 4));
    return out;
}


/* The shelves ------------------------------------------------------------------------------------------------- */

const shaders = ({ HEAD }) => ({
    pack: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec3 way; layout(location = 2) in vec3 spot;
        uniform mat4 clip, homes[10]; uniform vec3 cube[6], paints[9], lamp; uniform vec2 gloss[9]; uniform float board;
        out vec3 light, at, normal, paint; out vec2 on, shine; flat out int printed;
        void main() {
            mat4 home = homes[gl_InstanceID];
            at = (home * vec4(point, 1)).xyz; normal = normalize(mat3(home) * way);
            vec3 s = normal * normal;
            light = cube[normal.x > 0. ? 0 : 1] * s.x + cube[normal.y > 0. ? 2 : 3] * s.y + cube[normal.z > 0. ? 4 : 5] * s.z;
            light *= mix(.6, 1., smoothstep(-.005, .07, at.z - board)); // darker where it stands
            light += max(dot(normal, lamp), 0.); // the way to a white lamp, and as long as it is bright
            int look = int(spot.z + .5);
            on = spot.xy; printed = look == 0 ? 1 : 0; paint = paints[look]; shine = gloss[look];
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        precision highp sampler2DArray; uniform sampler2DArray labels; uniform float layer;
        in vec3 light, at, normal, paint; in vec2 on, shine; flat in int printed;
        void main() {
            vec3 seen = printed == 1 ? pow(texture(labels, vec3(on, layer)).rgb, vec3(2.2)) : paint;
            colour = vec4(tone(shiny(seen * light, at, normalize(normal), shine, dot(light, vec3(1.2)) + .2)), 1);
        }`],

    /* The soft shadow under a pack */
    shade: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec4 rug; uniform mat4 clip; out vec4 on;
        void main() { on = rug; gl_Position = clip * vec4(point, 1); }`, `#version 300 es
        precision highp float; in vec4 on; out vec4 colour;
        void main() { colour = vec4(vec3(1. - .62 * smoothstep(.034, -.012, length(max(abs(on.xy) - on.zw, 0.)))), 1); }`],

    /* The room gets dark behind the medicine in your hands */
    dim: [`#version 300 es
        layout(location = 0) in vec2 point; void main() { gl_Position = vec4(point, 0, 1); }`, `#version 300 es
        precision highp float; uniform float share; out vec4 colour; void main() { colour = vec4(.018, .04, .13, share); }`],
});

/* Puts the medicines on the shelves. Returns where each of them is, and what walk.js and pov.js need to draw them. */
export function fill(gl, clinic, medicines) {
    const { places } = clinic.store;
    const { meshes, points, ways, spots, faces } = forge();
    clinic.tools.compile(shaders(clinic.tools));
    const shapes = clinic.tools.bundle([[points, 3], [ways, 3], [spots, 3]], faces);

    const font = getComputedStyle(document.body).fontFamily;
    function print(list, scale) {
        const [wide, high] = LABEL.map((pixels) => pixels * scale);
        const paper = new OffscreenCanvas(wide, high);
        const g = paper.getContext('2d', { willReadFrequently: true });
        const made = gl.createTexture();
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, made);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(wide, high))) + 1, gl.RGBA8, wide, high, list.length);
        list.forEach(([medicine, i], layer) => {
            g.setTransform(scale, 0, 0, scale, 0, 0);
            writeLabel(g, medicine, colours(i), font);
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, wide, high, 1, gl.RGBA, gl.UNSIGNED_BYTE, paper);
        });
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        for (const [name, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl[`TEXTURE_${name}`], value);
        const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
        if (sharp) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        return made;
    }
    const everything = [...medicines, ...SUPPLIES];
    const labels = print(everything.map((medicine, i) => [medicine, i]), medicines.length > 40 ? 0.5 : 1);

    // From the left to the right, in each part of a shelf from the top to the bottom, and around the middle of the wall that you see when you come in
    const each = Math.max(1, Math.ceil(medicines.length / places.length)); // how many share a place
    const used = Math.ceil(medicines.length / each / 3);
    const start = Math.floor((places.length / 3 - used) / 2) * 3;
    const rug = [];
    const list = medicines.map((medicine, i) => {
        const number = start + Math.floor(i / each);
        const { at, turn, size } = places[number];
        const wide = size[0] / each;
        const home = times(pose(at, turn), pose([((i % each) - (each - 1) / 2) * wide, 0, 0]));
        const fit = Math.min(1, wide / 0.2);
        const world = (x, y, z) => [0, 1, 2].map((r) => home[r] * x + home[4 + r] * y + home[8 + r] * z + home[12 + r]);
        const kind = meshes[medicine.unit] ? medicine.unit : null;
        const tilt = (n) => (((i * 37 + n * 53) % 17) / 8 - 1) * 2.2; // nobody puts boxes down completely straight

        // The first two come into your hands, and the others stay
        const [step, boxes, lone] = [0.2 * fit, each === 1 && medicine.available ? [-1, 0, 1] : [0], !medicine.available];
        const parts = [{ mesh: 'box', at: pose([lone && each === 1 ? 0.04 : 0, 0.03, lone ? 0 : (BOX[2] + 0.0004) * fit], tilt(0), 0, 0, fit), hand: pose([kind ? -0.022 : 0, 0.02, -BOX[2] / 2 + 0.008], 0) }];
        if (kind) parts.push({ mesh: kind, at: leaning(kind, lone && each === 1 ? -0.13 : boxes[0] * step - 0.012 * fit, lone && each === 1, fit), hand: inHand(kind) });
        if (!lone) for (const column of boxes) for (const row of column ? [0, 1] : [0]) parts.push({ mesh: 'box', at: pose([column * step, 0.03, row * (BOX[2] + 0.0004) * fit], tilt(column + row * 3 + 5), 0, 0, fit) });
        parts.forEach((part) => { part.at = times(home, part.at); });

        const low = parts.filter((part) => part.at[14] < at[2] + 0.05);
        for (const part of low) {
            const half = part.mesh === 'box' ? [BOX[0] / 2 * fit - 0.004, BOX[1] / 2 * fit - 0.004] : [0.05 * fit, 0.006];
            const shift = part.mesh === 'box' ? 0 : 0.006;
            for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
                const [dx, dy] = [x * (half[0] + 0.036), y * (half[1] + 0.036)];
                rug.push(...[0, 1].map((r) => part.at[12 + r] + home[r] * dx + home[4 + r] * (dy + shift)), at[2] + 0.0012, dx, dy, ...half);
            }
        }
        const counter = at[2] < 1; // the lowest shelf is the counter, which sticks out a little
        return {
            i, medicine, number, parts, board: at[2], rugs: low.length * 6,
            tag: times(home, pose([0, counter ? -0.1955 : -0.1785, counter ? -0.018 : -0.016], 0, 0, 0, Math.min(1, wide / 0.38))),
            middle: world(0, -0.04, 0.12),
            corners: [[-1, 0.25], [1, 0.25], [1, -0.045], [-1, -0.045]].map(([x, z]) => world(x * (wide / 2 - 0.012), -0.07, z)),
        };
    });
    list.reduce((sum, one) => { one.rug = sum; return sum + one.rugs; }, 0);

    /* The drawers: a few medicines in each, another choice every time you come. Each kind has a row of its own, with its boxes in front.
       In the top drawer of the desk are bandages and the like. When the clinic has no medicines, they are everywhere. */
    const pick = (many) => Math.floor(Math.random() * many);
    const mixed = (many) => { const all = Array.from({ length: many }, (_, i) => i); for (let i = many - 1; i > 0; i--) { const j = pick(i + 1); [all[i], all[j]] = [all[j], all[i]]; } return all; };
    const there = medicines.flatMap(({ available }, i) => (available ? [i] : [])); // what the clinic does not have is not in a drawer either
    let deck = [];
    const rows = clinic.things.drawers.flatMap((drawer, number) => {
        const plain = !there.length || number === 2;
        const supplies = mixed(SUPPLIES.length);
        return [0, 1, 2].filter(() => Math.random() < 0.88).map((row) => {
            if (!plain && !deck.length) deck = mixed(there.length).map((k) => there[k]);
            const i = plain ? medicines.length + supplies.pop() : deck.pop();
            const { unit } = everything[i];
            const wide = (drawer.half - 0.018) * 2 / 3;
            const fit = Math.min(1, (wide - 0.022) / BOX[0]);
            const [middle, end] = [(row - 1) * wide, drawer.deep - 0.035];
            const parts = [];
            let y = 0.034;
            const boxes = 1 + pick(unit ? 2 : Math.min(4, Math.floor((end - y) / 0.075)));
            for (let k = 0; k < boxes; k++, y += 0.071 * fit) parts.push({ mesh: 'box', at: pose([middle, y + 0.034 * fit, drawer.floor], (Math.random() - 0.5) * 2.4, 0, 0, fit) });
            parts[0].hand = pose([unit && meshes[unit] ? -0.022 : 0, 0.02, -BOX[2] / 2 + 0.008], 0);
            const [across, deep] = { bottles: [2, 0.082], tubes: [3, 0.052], inhalers: [3, 0.092] }[unit] ?? [1, 0.026];
            const lines = meshes[unit] ? Math.min(1 + pick(across > 1 ? 2 : 5), Math.floor((end - y - 0.01) / deep)) : 0;
            for (let k = 0; k < lines; k++) for (let a = 0; a < across; a++) {
                const x = middle + (a - (across - 1) / 2) * (wide - 0.02) / across;
                parts.push({ mesh: unit, at: pose([x, y + 0.012 + (k + 0.5) * deep + (unit === 'inhalers' ? 0.022 : 0), drawer.floor + 0.001], 0, across > 1 ? 0 : 13, 0, fit), ...(!k && !a && { hand: inHand(unit) }) });
            }
            return { i, medicine: everything[i], drawer, row, parts, real: !plain, middle: drawer.at.back([middle, -drawer.pull * 0.6, drawer.floor + 0.06]) };
        });
    });

    const floors = gl.createVertexArray();
    gl.bindVertexArray(floors);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rug), gl.STATIC_DRAW);
    for (const [i, wide, from] of [[0, 3, 0], [1, 4, 12]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, wide, gl.FLOAT, false, 28, from);
    }
    gl.bindVertexArray(null);

    const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
    const paints = everything.map((_, i) => {
        const [brand, dark, pill, second] = colours(i);
        return new Float32Array(['#ffffff', '#f4f5f8', brand, dark, '#8f97a6', pill, everything[i].unit === 'capsules' ? second : pill, '#dfeaf6', '#6b2f0c'].flatMap(linear));
    });
    let held; // the medicine in your hands: which one (of list or of rows), how far it has come (0 to 1), how it is turned, and where there is room for it on the screen
    let fine; // its label in more detail

    function begin(use) {
        const at = use('pack');
        gl.bindVertexArray(shapes);
        gl.activeTexture(gl.TEXTURE7);
        gl.uniform1i(at.labels, 7);
        gl.uniform2fv(at.gloss, GLOSS.flat());
        return at;
    }

    /* The same shapes in many places need one call */
    function drawParts(at, parts, move) {
        for (const mesh of new Set(parts.map((part) => part.mesh))) {
            const same = parts.filter((part) => part.mesh === mesh).map(move);
            same.forEach((home, i) => gl.uniformMatrix4fv(at[`homes[${i}]`], false, home));
            gl.drawElementsInstanced(gl.TRIANGLES, meshes[mesh].count, gl.UNSIGNED_INT, meshes[mesh].first * 4, same.length);
        }
    }

    const staying = (one) => (held?.one.parts === one.parts ? one.parts.filter((part) => !part.hand) : one.parts); // the others are in your hands

    function drawDrawers({ use, light, seen }) {
        const open = rows.filter(({ drawer }) => drawer.share > 0 && seen(drawer.middle, 0.8));
        if (!open.length) return;
        const at = begin(use);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, labels);
        gl.uniform3f(at.lamp, 0, 0, 0);
        for (const one of open) {
            const { drawer } = one;
            const bright = 0.35 + 0.65 * drawer.share; // it is dark in the cupboard
            gl.uniform3fv(at.cube, clinic.things.around(drawer, light).flat().map((value) => value * bright));
            gl.uniform3fv(at.paints, paints[one.i]);
            gl.uniform1f(at.layer, one.i);
            gl.uniform1f(at.board, drawer.floor);
            drawParts(at, staying(one), (part) => times(drawer.home, part.at));
        }
    }

    function draw({ use, light, seen }) {
        if (!list.length) return;
        const at = begin(use);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, labels);
        gl.uniform3f(at.lamp, 0, 0, 0);
        for (const one of list) {
            if (!seen(one.middle, 0.4)) continue;
            gl.uniform3fv(at.cube, light.store.slice(one.number * 6, one.number * 6 + 6).flat());
            gl.uniform3fv(at.paints, paints[one.i]);
            gl.uniform1f(at.layer, one.i);
            gl.uniform1f(at.board, one.board);
            drawParts(at, staying(one), (part) => part.at);
            gl.uniform1f(at.board, -9);
            drawParts(at, [{ mesh: 'tag' }], () => one.tag);
        }
        use('shade');
        gl.bindVertexArray(floors);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.DST_COLOR, gl.ZERO);
        gl.depthMask(false);
        const away = held?.one.rugs && !held.one.medicine.available ? held.one : null; // nothing stands there now
        for (const [from, to] of away ? [[0, away.rug], [away.rug + away.rugs, rug.length / 7]] : [[0, rug.length / 7]]) if (to > from) gl.drawArrays(gl.TRIANGLES, from, to - from);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    function drawHeld({ use, light, view, square }) {
        if (!held) return;
        const { one, share, spin, room: [x, y, wide, high] } = held;
        const { i, drawer } = one;
        const dim = use('dim');
        gl.bindVertexArray(square);
        gl.uniform1f(dim.share, 0.66 * share);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clear(gl.DEPTH_BUFFER_BIT);

        // So far away that it fills most of the room that the card leaves
        const far = Math.max(0.26, 0.27 / (2 * view.wide * wide * 0.8), 0.2 / (2 * view.high * high * 0.72));
        const middle = view.eye.map((value, k) => value + far * (view.ahead[k] + view.right[k] * view.wide * x + view.up[k] * view.high * y));
        const facing = new Float32Array([...view.right, 0, ...view.ahead, 0, ...view.up, 0, ...middle, 1]);
        const turned = times(facing, times(pose([0, 0, 0], 0, spin[1]), pose([0, 0, 0], spin[0])));
        const at = begin(use);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, fine ?? labels);
        gl.uniform1f(at.layer, fine ? 0 : i);
        const [there, here] = [drawer ? clinic.things.around(drawer, light) : light.store.slice(one.number * 6, one.number * 6 + 6), light.store.slice(-6)];
        gl.uniform3fv(at.cube, here.flatMap((side, k) => side.map((value, c) => value * share * 0.85 + there[k][c] * (1 - share))));
        const lamp = view.right.map((value, k) => (-0.45 * value + 0.75 * view.up[k] - 0.6 * view.ahead[k]) * 0.42 * share * (light.inner[0] + light.inner[1]));
        gl.uniform3fv(at.lamp, lamp);
        gl.uniform3fv(at.paints, paints[i]);
        gl.uniform1f(at.board, -9);
        drawParts(at, one.parts.filter((part) => part.hand), (part) => between(drawer ? times(drawer.home, part.at) : part.at, times(turned, part.hand), share));
    }

    /* what: the medicine in your hands, or nothing */
    function hold(what) {
        if (what?.one.parts !== held?.one.parts) {
            if (fine) gl.deleteTexture(fine);
            fine = what ? print([[what.one.medicine, what.one.i]], 2) : null;
        }
        held = what;
    }

    return { list, rows, draw, drawDrawers, drawHeld, hold };
}

/* Where the thing beside the box is: on the shelf it leans against the box, and in your hands it is in front of it */
function leaning(kind, x, lone, fit) {
    if (['inhalers', 'bottles', 'tubes'].includes(kind)) return pose([x, (lone ? 0.01 : -0.062) * fit, 0], 14, 0, 0, fit);
    const back = kind === 'nebules' ? 10 : 16;
    return pose([x, -0.032 * fit, 0.002], lone ? 10 : 3, back, 0, fit);
}

function inHand(kind) {
    if (kind === 'inhalers') return pose([0.082, -0.045, -0.072], 24, 0, 0, 0.95);
    if (kind === 'bottles') return pose([0.085, -0.03, -0.075], 8, 0, 0, 0.92);
    if (kind === 'tubes') return pose([0.09, -0.04, -0.07], 0, 0, 10);
    if (kind === 'nebules') return pose([0.052, -0.052, -0.072], -8, 4, 5);
    return pose([0.054, -0.05, -0.1], -7, 6, 6); // low, so that you can read the name on the box
}
