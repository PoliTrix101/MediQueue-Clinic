/* The things in the clinic that you can use while you walk: the chair of the nurse rolls, the drawers slide out, and the notebooks come from
   their shelf. The plant in its pot is made here too. pov.js loads this file together with walk.js, which draws the clinic.
   In the file of the clinic (walk.bin) all furniture is one shape, so cut() takes these things out of it before it goes to the graphics chip.
   Metres. x goes right, y from the desk to the wall behind it, z up. In the frame of a drawer y goes into the cupboard, and its front is at 0. */

const RAD = Math.PI / 180;
const CHAIR = { spot: [5.05, 2.12], turn: 205 * RAD, round: 0.31, low: [-0.38, -0.36, -0.01], high: [0.38, 0.42, 1.1] };
const POT = [1.93, 0.92];
const DESK = [[0.05, 0.40], [0.41, 0.65], [0.66, 0.885]]; // how low and how high each drawer is
const CUPBOARD = [[0.115, 0.375], [0.385, 0.645], [0.655, 0.895]];
/* The notebooks on the shelf of the desk: where each of them begins, how high its board is, and which one it is (the pages are in clinic-inside.blade.php) */
const BOOKS = [
    [5.765, 0.465, 'healthy'], [5.802, 0.465, 'notes'], [5.839, 0.465, 'aid'], [5.915, 0.465, 'aid'], [5.952, 0.465, 'notes'], [5.989, 0.465, 'aid'],
    [6.415, 0.465, 'aid'], [6.452, 0.465, 'aid'], [6.489, 0.465, 'healthy'], [6.095, 0.03, 'healthy'], [6.132, 0.03, 'notes'], [6.169, 0.03, 'aid'],
    [6.255, 0.03, 'aid'], [6.292, 0.03, 'aid'], [6.329, 0.03, 'healthy'],
];
const LEFT = 0.018; // how much narrower the box behind the front of a drawer is, on each side

const inside = (low, value, high) => Math.min(Math.max(value, low), high);
const ease = (share) => share * share * (3 - 2 * share);

/* A place with a direction: turns a point of the room into its own numbers */
function frame([x, y], turn) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return {
        x, y, turn,
        to: (p) => [c * (p[0] - x) + s * (p[1] - y), c * (p[1] - y) - s * (p[0] - x), p[2]],
        along: (p) => [c * p[0] + s * p[1], c * p[1] - s * p[0], p[2]],
        back: (p) => [x + c * p[0] - s * p[1], y + s * p[0] + c * p[1], p[2]],
        into: [-s, c],
        matrix: (out = 0) => new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x + s * out, y - c * out, 0, 1]), // pulled out so far
    };
}


/* Taking things out of the clinic --------------------------------------------------------------------------- */

/* Changes the lists of shapes. Returns the things, each with its pieces: where its triangles are now. */
export function cut({ lists, parts, flats, store }) {
    const drawers = DESK.map(([low, high]) => ({ room: 'clinic', at: frame([5.3575, 1.175], Math.PI), half: 0.2975, low, high, pull: 0.36, deep: 0.5, place: -1 }));
    store.places.forEach(({ at: [x, y, z], turn, size }, i) => {
        if (z > 1) return; // the lowest shelf of each part has its drawers below it
        const at = frame([x, y], turn * RAD);
        for (const [low, high] of CUPBOARD) drawers.push({ room: 'store', at: frame(at.back([0, -0.18]), turn * RAD), half: (size[0] + 0.036) / 2 - 0.008, low, high, pull: 0.25, deep: 0.3, place: i });
    });
    const things = {
        chair: { at: frame(CHAIR.spot, CHAIR.turn), low: CHAIR.low, high: CHAIR.high },
        plant: { at: frame(POT, 0), low: [-0.42, -0.42, -0.01], high: [0.42, 0.42, 0.75], gone: () => true }, // a new one grows there
        books: BOOKS.map(([x, z, name]) => ({ name, at: frame([x, 0], 0), low: [-0.001, 0.868, z - 0.001], high: [0.0345, 1.002, z + 0.275] })),
        drawers: drawers.map((one) => ({
            ...one, share: 0, open: false, low_: one.low, high_: one.high,
            low: [-one.half - 0.002, -0.07, one.low - 0.002], high: [one.half + 0.002, one.room === 'store' ? 0.0215 : 0.58, one.high + 0.002],
            gone: one.room === 'store' ? null : (points) => points.some((p) => p[1] > 0.0071), // of these only the front stays, because they were not hollow
        })),
    };
    const all = [things.chair, things.plant, ...things.books, ...things.drawers];
    all.forEach((thing) => { thing.pieces = []; });

    const within = ({ at, low, high }, p) => { const q = at.to(p); return q[0] >= low[0] && q[0] <= high[0] && q[1] >= low[1] && q[1] <= high[1] && q[2] >= low[2] && q[2] <= high[2]; };
    function take(points, faces, pieces, flat) {
        const more = [];
        for (const { box, first, count } of pieces) {
            const point = (i) => [0, 1, 2].map((c) => box[c] + (points[i * 3 + c] / 65535) * box[c + 3]);
            const found = new Map();
            for (let t = first; t < first + count; t += 3) {
                const p = point(faces[t]);
                if (p[2] > 1.12 || p[1] < 0.3) continue;
                const thing = all.find((one) => within(one, p));
                if (!thing) continue;
                const three = [p, point(faces[t + 1]), point(faces[t + 2])];
                if (!within(thing, three[1]) || !within(thing, three[2])) continue;
                if (!thing.gone?.(three.map(thing.at.to))) {
                    if (!found.has(thing)) found.set(thing, []);
                    found.get(thing).push(faces[t], faces[t + 1], faces[t + 2]);
                }
                faces[t + 1] = faces[t + 2] = faces[t]; // nothing is left of it
            }
            for (const [thing, list] of found) {
                thing.pieces.push({ flat, box, first: faces.length + more.length, count: list.length });
                for (const i of list) more.push(i);
            }
        }
        const out = new Uint32Array(faces.length + more.length);
        out.set(faces);
        out.set(more, faces.length);
        return out;
    }
    lists.faces = take(lists.points, lists.faces, parts.filter(({ name }) => /^(clinic|store) /.test(name)).map(({ box, first, counts }) => ({ box, first, count: counts[0] })), false);
    lists['flat.faces'] = take(lists['flat.points'], lists['flat.faces'], flats.slice(0, 1), true);
    return things;
}

/* The map of the walls knows the chair as a wall. Counts again how far every spot is from the next wall, now without it. */
export function free(walls, [x0, y0, cell, wide]) {
    const [mx, my] = CHAIR.spot.map((value, i) => Math.round((value - [x0, y0][i]) / cell - 0.5));
    const at = (i, j) => (my + j) * wide + mx + i;
    const chair = (i, j) => Math.hypot(i, j) * cell < 0.44;
    const stand = [];
    for (let i = -22; i <= 22; i++) for (let j = -22; j <= 22; j++) if (!walls[at(i, j)] && !chair(i, j)) stand.push([i, j]);
    const now = [];
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
        if (!walls[at(i, j)] && !chair(i, j)) continue;
        const far = Math.min(...stand.map(([a, b]) => Math.hypot(a - i, b - j))) * cell - cell / 2;
        now.push([at(i, j), Math.max(walls[at(i, j)], Math.round(far / 0.02))]);
    }
    for (const [i, value] of now) walls[i] = value;
}


/* Shapes that are made here ---------------------------------------------------------------------------------- */

const LOOKS = { board: 0, hole: 1, clay: 2, soil: 3, stem: 4, leaf: 5, crumb: 6, petal: 7, seed: 8 };

function workshop() {
    const [points, ways, spots, own, faces] = [[], [], [], [], []];
    const put = (p, n, look, u = 0, v = 0, dim = 1, number = 0) => { points.push(...p); ways.push(...n); spots.push(u, v, LOOKS[look], dim); own.push(number); return own.length - 1; };
    const quad = (a, b, c, d) => faces.push(a, b, c, a, c, d);
    const minus = (a, b) => a.map((value, i) => value - b[i]);
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (a) => { const long = Math.hypot(...a) || 1; return a.map((value) => value / long); };

    /* Four corners. dims: how bright each of them is. */
    function plate(corners, look, dims = [1, 1, 1, 1]) {
        const way = unit(cross(minus(corners[1], corners[0]), minus(corners[2], corners[0])));
        quad(...corners.map((p, i) => put(p, way, look, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0, dims[i])));
    }

    /* Rows of points become a surface. at gives a point, and what put() wants to know about it. */
    function sheet(rows, columns, look, at) {
        const grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + 1 }, (_, j) => at(i / rows, j / columns)));
        const made = grid.map((row, i) => row.map(({ p, n, u, v, dim, number }, j) => {
            const [up, down, left, right] = [grid[Math.min(i + 1, rows)][j].p, grid[Math.max(i - 1, 0)][j].p, row[Math.max(j - 1, 0)].p, row[Math.min(j + 1, columns)].p];
            return put(p, n ?? unit(cross(minus(right, left), minus(up, down))), look, u, v, dim, number);
        }));
        for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) quad(made[i][j], made[i][j + 1], made[i + 1][j + 1], made[i + 1][j]);
    }

    let begin = 0;
    const done = () => { const part = { first: begin, count: faces.length - begin }; begin = faces.length; return part; };
    return { plate, sheet, done, unit, cross, lists: () => [[[new Float32Array(points), 3], [new Float32Array(ways), 3], [new Float32Array(spots), 4], [new Float32Array(own), 1]], new Uint32Array(faces)] };
}

/* The box behind the front of a drawer, open at the top, with two walls that keep everything in its row */
function drawerBox({ plate, done }, { half, low_: low, high_: high, deep }) {
    const [x, floor, top, wall] = [half - LEFT, low + 0.016, low + (high - low) * 0.7, 0.012];
    const back = deep - 0.02;
    const front = 0.0208;
    plate([[-x, front, floor], [x, front, floor], [x, back, floor], [-x, back, floor]], 'board', [0.62, 0.62, 0.62, 0.62]);
    plate([[-half + 0.004, front, low + 0.004], [-half + 0.004, front, high - 0.004], [half - 0.004, front, high - 0.004], [half - 0.004, front, low + 0.004]], 'board', [0.6, 1, 1, 0.6]);
    plate([[-half + 0.006, 0.005, high - 0.001], [half - 0.006, 0.005, high - 0.001], [half - 0.004, front, high - 0.001], [-half + 0.004, front, high - 0.001]], 'board');
    const upright = (x0, x1, y0, y1, up) => { // a wall with a top, seen from both sides
        for (const [a, b] of x1 - x0 > y1 - y0 ? [[[x0, y0], [x1, y0]], [[x1, y1], [x0, y1]]] : [[[x1, y0], [x1, y1]], [[x0, y1], [x0, y0]]]) plate([[...a, floor], [...b, floor], [...b, up], [...a, up]], 'board', [0.6, 0.6, 1, 1]);
        plate([[x0, y0, up], [x1, y0, up], [x1, y1, up], [x0, y1, up]], 'board');
    };
    upright(-x - wall, -x, front, back, top);
    upright(x, x + wall, front, back, top);
    upright(-x - wall, x + wall, back, back + wall, top);
    for (const side of [-1, 1]) upright(side * x / 3 - 0.003, side * x / 3 + 0.003, front, back, top - 0.03);
    return done();
}

/* A peace lily in a pot of clay. Its leaves grow from the soil on long stems, bend over, and have a fold in the middle. */
function plantShapes({ sheet, plate, done, unit, cross }) {
    let state = 11;
    const any = (low, high) => { state = (state * 16807) % 2147483647; return low + (state / 2147483647) * (high - low); };
    const round = (profile, look, dims, steps = 48) => sheet(profile.length - 1, steps, look, (t, s) => {
        const i = Math.round(t * (profile.length - 1));
        const [[r0, z0], [r1, z1]] = [profile[Math.max(i - 1, 0)], profile[Math.min(i + 1, profile.length - 1)]];
        const [c, d, [r, z]] = [Math.cos(s * 2 * Math.PI), Math.sin(s * 2 * Math.PI), profile[i]];
        return { p: [r * c, r * d, z], n: unit([c * (z1 - z0), d * (z1 - z0), r0 - r1]), u: s, v: z, dim: dims(r, z) };
    });

    // The plate under the pot, the pot with its thick edge, and the soil
    round([[0.001, 0.004], [0.150, 0.004], [0.166, 0.007], [0.176, 0.020], [0.179, 0.030], [0.176, 0.032], [0.172, 0.028], [0.160, 0.012], [0.110, 0.011]], 'clay', (r, z) => (r < 0.13 ? 0.35 : 0.75 + z * 6));
    round([[0.106, 0.010], [0.112, 0.013], [0.118, 0.030], [0.150, 0.220], [0.152, 0.232], [0.153, 0.236], [0.166, 0.239], [0.171, 0.243], [0.173, 0.250], [0.1745, 0.282], [0.172, 0.290], [0.166, 0.293], [0.158, 0.292], [0.154, 0.288], [0.151, 0.270], [0.149, 0.240]], 'clay',
        (r, z) => (z > 0.2 && r < 0.153 ? 0.45 : z < 0.06 ? 0.55 + z * 7 : z > 0.222 && z < 0.240 ? 0.7 : 1));
    const bumps = (x, y) => 0.004 * Math.sin(x * 61 + 1.3) * Math.sin(y * 53) + 0.003 * Math.sin(x * 127 + y * 91) + 0.006 * (1 - (x * x + y * y) / 0.0225);
    sheet(10, 40, 'soil', (t, s) => { const [r, a] = [0.1515 * t + 0.0005, -s * 2 * Math.PI]; const [x, y] = [r * Math.cos(a), r * Math.sin(a)]; return { p: [x, y, 0.262 + bumps(x, y)], u: x, v: y, dim: 0.9 - 0.4 * t ** 6 }; });
    for (let i = 0; i < 70; i++) { // bark, small stones and white crumbs
        const [r, a, size] = [0.142 * Math.sqrt(any(0, 1)), any(0, 2 * Math.PI), any(0.0025, 0.0075)];
        const [x, y, turn, long, number] = [r * Math.cos(a), r * Math.sin(a), any(0, 3), any(1, 1.9), any(0, 1)];
        sheet(4, 7, 'crumb', (t, s) => {
            const [b, c] = [(t - 0.5) * Math.PI, -s * 2 * Math.PI];
            const [px, py] = [Math.cos(b) * Math.cos(c) * size * long, Math.cos(b) * Math.sin(c) * size];
            return { p: [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn), 0.265 + bumps(x, y) + Math.sin(b) * size * 0.7], u: t, v: s, dim: 0.75, number };
        });
    }

    /* A stem that leaves the soil, and what it carries. It bends in the direction it leans to: from the angle rise at the soil to fall at the end. */
    function grow({ from, side, long, rise, middle, thick }) {
        const steps = 10;
        const [out, across] = [[Math.cos(side), Math.sin(side), 0], [-Math.sin(side), Math.cos(side), 0]];
        const line = [[from[0], from[1], 0.258]];
        const angle = (t) => rise + (middle - rise) * t ** 1.6;
        for (let i = 0; i < steps; i++) { const a = angle((i + 0.5) / steps); line.push(line[i].map((value, c) => value + (out[c] * Math.cos(a) + (c === 2 ? Math.sin(a) : 0)) * long / steps)); }
        sheet(steps, 6, 'stem', (t, s) => {
            const [i, a, r] = [Math.round(t * steps), s * 2 * Math.PI, thick * (1.25 - 0.45 * t)];
            const up = [-out[0] * Math.sin(angle(t)), -out[1] * Math.sin(angle(t)), Math.cos(angle(t))];
            const n = across.map((value, c) => value * Math.cos(a) + up[c] * Math.sin(a));
            return { p: line[i].map((value, c) => value + n[c] * r), n, v: t, dim: 0.42 + 0.58 * t };
        });
        return { end: line.at(-1), out, across };
    }

    function leaf({ end, out, across }, { long, wide, middle, fall, twist, number, dim, look = 'leaf', fold = 0.30 }) {
        const steps = 14;
        const [spine, angles] = [[end], []];
        for (let i = 0; i <= steps; i++) angles.push(middle + (fall - middle) * (i / steps) ** 1.25);
        for (let i = 0; i < steps; i++) spine.push(spine[i].map((value, c) => value + (out[c] * Math.cos(angles[i]) + across[c] * twist * 0.35 * (i / steps) + (c === 2 ? Math.sin(angles[i]) : 0)) * long / steps));
        const [k, l] = [Math.cos(twist), Math.sin(twist)];
        sheet(steps, 8, look, (t, s) => {
            const [i, u] = [Math.round(t * steps), s * 2 - 1];
            const up = [-out[0] * Math.sin(angles[i]), -out[1] * Math.sin(angles[i]), Math.cos(angles[i])];
            const [right, high] = [across.map((value, c) => value * k + up[c] * l), up.map((value, c) => value * k - across[c] * l)];
            const half = wide * Math.sin(Math.PI * Math.min(t ** 0.68, 1)) ** 0.8 * (1 - 0.35 * t) * 1.18 + 0.0008;
            const lift = Math.abs(u) * half * fold - u * u * half * 0.16 + Math.sin(t * 17 + number * 40 + u * 1.5) * 0.05 * half * u * u; // the fold, and an edge that is not straight
            return { p: spine[i].map((value, c) => value - right[c] * u * half + high[c] * lift), u, v: t, dim: dim * (0.72 + 0.28 * Math.min(1, t * 2.5)), number };
        });
    }

    for (let i = 0; i < 38; i++) {
        const age = i / 37; // the old leaves are outside and hang lower
        const side = i * 2.39996 + any(-0.25, 0.25);
        const from = [Math.cos(side), Math.sin(side)].map((value) => value * (0.008 + 0.045 * age) + any(-0.006, 0.006));
        const rise = (88 - 22 * age + any(-4, 4)) * RAD;
        const middle = (74 - 46 * age + any(-7, 7)) * RAD;
        const stem = grow({ from, side, long: any(0.17, 0.235) * (1.12 - 0.42 * age), rise, middle, thick: 0.0029 });
        const size = any(0.86, 1.12) * (i < 4 ? 0.7 : 1);
        leaf(stem, { long: 0.225 * size, wide: 0.041 * size, middle, fall: (30 - 78 * age + any(-12, 12)) * RAD, twist: any(-0.45, 0.45), number: any(0, 1), dim: 0.98 - 0.30 * age });
    }
    for (const [side, long] of [[0.9, 0.37], [3.3, 0.41], [5.1, 0.33]]) { // the flowers stand above the leaves
        const middle = 78 * RAD;
        const stem = grow({ from: [0.012 * Math.cos(side), 0.012 * Math.sin(side)], side, long, rise: 89 * RAD, middle, thick: 0.0024 });
        leaf(stem, { long: 0.105, wide: 0.031, middle: 86 * RAD, fall: 52 * RAD, twist: 0.1, number: any(0, 1), dim: 1, look: 'petal', fold: 0.62 });
        const [x, y, z] = stem.end;
        sheet(9, 9, 'seed', (t, s) => {
            const [a, r] = [-s * 2 * Math.PI, 0.0052 * Math.sqrt(Math.max(1 - (t * 2 - 1) ** 6, 0.001))];
            const [c, d, h] = [Math.cos(a), Math.sin(a), 0.006 + t * 0.05];
            return { p: [x - stem.out[0] * (0.007 + h * 0.03) + r * c, y - stem.out[1] * (0.007 + h * 0.03) + r * d, z + h], n: unit([c, d, t < 0.1 ? -1 : t > 0.9 ? 1 : 0]), u: s, v: t };
        });
    }
    return done();
}

const shaders = ({ HEAD, GUST }) => ({
    craft: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec3 way; layout(location = 2) in vec4 spot; layout(location = 3) in float own;
        uniform mat4 clip, home; uniform float time, grows, front; // front: where in a drawer the front of the cupboard is now
        out vec3 at, normal, here; out vec4 on; out float number;
        ${GUST}
        void main() {
            vec3 p = point;
            if (grows > 0.) { // a little wind comes in, and every leaf answers it in its own time
                float loose = smoothstep(.27, .8, p.z), some = own * 40.;
                float force = gust(home[3].xy);
                p += loose * (vec3(wind.xy, 0) * force * .035 + blows * (.002 + .007 * force) * vec3(sin(time * 2.3 + some), sin(time * 1.9 + some * 1.7), sin(time * 3.1 + some * 2.3) * spot.y));
            }
            here = p; on = spot; number = own;
            if (grows < .5 && spot.z < .5) on.w *= mix(.22, 1., smoothstep(.03, -.17, p.y - front)); // it is dark in the cupboard
            at = (home * vec4(p, 1)).xyz; normal = mat3(home) * way;
            gl_Position = clip * vec4(at, 1);
        }`, `${HEAD}
        in vec3 at, normal, here; in vec4 on; in float number; uniform vec3 cube[6];
        vec3 six(vec3 n) { vec3 s = n * n; return cube[n.x > 0. ? 0 : 1] * s.x + cube[n.y > 0. ? 2 : 3] * s.y + cube[n.z > 0. ? 4 : 5] * s.z; }
        vec3 hex(int v) { return pow(vec3(v >> 16 & 255, v >> 8 & 255, v & 255) / 255., vec3(2.2)); }
        vec3 rough(vec3 n, float high) { // turns the surface as if it had these hills, in metres
            vec3 a = dFdx(at), b = dFdy(at), c = cross(b, n), d = cross(n, a); float all = dot(a, c);
            return normalize(abs(all) * n - sign(all) * (dFdx(high) * c + dFdy(high) * d) + n * 1e-12);
        }
        void main() {
            int look = int(on.z + .5);
            vec3 n = normalize(normal), paint = vec3(.8), light; vec2 gloss = vec2(.05, .5); float dim = on.w, through = 0.;
            bool behind = dot(at - eye, n) > 0.;
            if (behind) n = -n;
            if (look == ${LOOKS.board}) { paint = hex(0xe9edf8); gloss = vec2(.05, .34); }
            else if (look == ${LOOKS.hole}) { paint = hex(0x9fb0dc); dim *= mix(.22, .03, on.y); gloss = vec2(0, 1); }
            else if (look == ${LOOKS.clay}) {
                vec2 wrap = vec2(on.x * 3., here.z * 3.2);
                float cloud = texture(grain, wrap * vec2(.5, 1.)).r, fine = texture(grain, wrap * vec2(5., 7.)).g, chalk = texture(grain, wrap * vec2(1., .55) + .37).g;
                paint = mix(hex(0xb35a33), hex(0xd98a5c), smoothstep(.3, .7, cloud)) * (.86 + .28 * fine);
                paint = mix(paint, hex(0xd9c4b2), smoothstep(.55, .78, chalk) * (.30 + .35 * smoothstep(.12, .02, here.z))); // salt from the water
                paint = mix(paint, hex(0x7d4a33), .35 * smoothstep(.55, .35, cloud) * smoothstep(.1, .0, here.z));
                n = rough(n, .0006 * fine + .00022 * sin(here.z * 900. + 5. * cloud)); // the lines from the wheel of the potter
                gloss = vec2(.04, .62);
            } else if (look == ${LOOKS.soil}) {
                float big = texture(grain, here.xy * 2.1).r, fine = texture(grain, here.xy * 9.).g;
                paint = mix(hex(0x1d130c), hex(0x54402d), smoothstep(.25, .8, .55 * big + .45 * fine)); n = rough(n, .006 * fine + .006 * big); gloss = vec2(0, 1);
            } else if (look == ${LOOKS.crumb}) { paint = number > .72 ? hex(0xd8d3c6) : mix(hex(0x3a2616), hex(0x7b5a3c), number); gloss = vec2(0, 1); }
            else if (look == ${LOOKS.stem}) { paint = mix(hex(0x5d8f45), hex(0x3f8a3c), on.y); gloss = vec2(.05, .36); through = .12; }
            else if (look == ${LOOKS.leaf}) {
                float side = abs(on.x), rib = 1. - smoothstep(.02, .075, side + .05 * on.y);
                float lines = (on.y - side * .30) * 13., near = abs(fract(lines) - .5) * 2., soft = fwidth(lines) * 2. + .02;
                float vein = (1. - smoothstep(.10, .24 + soft, near)) * smoothstep(1., .5, side) * smoothstep(1.4, .5, soft), bulge = sqrt(max(near, .0));
                float cloud = texture(grain, on.xy * vec2(.22, .5) + number * 7.).r;
                paint = mix(hex(0x1c5a26), hex(0x3f8f35), clamp(.15 + .75 * cloud + .45 * (number - .5), 0., 1.));
                paint = mix(paint, hex(0x8fc05c), .75 * rib + .16 * vein);
                paint = mix(paint, hex(0x6fae46), .30 * smoothstep(.86, 1., side));
                if (number > .8) paint = mix(paint, hex(0x8a6a34), smoothstep(.93, .985, on.y + .02 * cloud)); // a dry tip
                n = rough(n, (.0011 * bulge * smoothstep(1.4, .3, soft) - .0018 * rib) * (behind ? -1. : 1.));
                if (behind) { paint = mix(paint, hex(0x86b06a), .42); gloss = vec2(.04, .55); } else gloss = vec2(.063, .24 + .1 * cloud);
                through = .42;
            } else if (look == ${LOOKS.petal}) {
                float side = abs(on.x), lines = abs(fract((side - .12 * on.y) * 5.) - .5) * 2.;
                paint = mix(hex(0xf7f6ec), hex(0xdfe9c4), .6 * smoothstep(.12, .0, side) + .5 * smoothstep(.25, .0, on.y)) * (.93 + .07 * smoothstep(0., .4, lines));
                paint = mix(paint, hex(0x8dbb62), .7 * smoothstep(.93, 1., on.y)); gloss = vec2(.05, .42); through = .5;
            } else { float dots = sin(on.x * 6.28 * 7. + on.y * 30.) * sin(on.y * 62.); paint = mix(hex(0xd8c878), hex(0xf6efc0), .5 + .5 * dots); n = rough(n, .0006 * dots); }
            light = six(n) * (1. - .35 * through) + six(-n) * through * vec3(.62, .85, .30) * (look == ${LOOKS.petal} ? vec3(1.5, 1.05, 2.6) : vec3(1));
            light *= dim;
            colour = vec4(tone(shiny(paint * light, at, n, gloss, dot(light, vec3(.8)) + .05)), 1);
        }`],
});


/* In the clinic --------------------------------------------------------------------------------------------- */

/* things: from cut(). world: what walk.js knows, and the tools to draw. Returns how the things move, and how to draw them. */
export function furnish(gl, things, { compile, bundle, HEAD, GUST, fixed, stores, people, box }) {
    compile(shaders({ HEAD, GUST }));
    const make = workshop();
    const { chair, books, drawers } = things;
    for (const one of drawers) {
        one.tray = drawerBox(make, one);
        const [half, low, high, y] = [one.half - 0.002, one.low_ + 0.002, one.high_ - 0.002, one.room === 'store' ? 0.0192 : 0.012];
        make.plate([[-half, y, low], [half, y, low], [half, y, high], [-half, y, high]], 'hole');
        one.hole = make.done();
        one.floor = one.low_ + 0.0165;
        one.home = one.at.matrix();
        one.closed = one.home;
        one.move = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
        one.middle = one.at.back([0, 0, (one.low_ + one.high_) / 2]);
        one.moving = false;
    }
    for (const one of books) Object.assign(one, { share: 0, out: false, move: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), middle: [one.at.x + 0.0165, 1, one.low[2] + 0.13] });
    const plant = plantShapes(make);
    const shapes = bundle(...make.lists());
    const pot = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...POT, 0, 1]);
    Object.assign(chair, { place: [...CHAIR.spot], turn: CHAIR.turn, speed: [0, 0], spin: 0, held: false, rolls: 0, nobody: '', move: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) });

    /* The chair rolls on, and stops at walls and at people. nobody: who is not there, because you walk around as them. hands: when you hold it, where you are and where you look. */
    function roll(ms, hands) {
        const dt = Math.min(ms, 60) / 1000;
        if (chair.held && hands) {
            const [s, c] = [Math.sin(hands.turn), Math.cos(hands.turn)];
            const goal = [hands.spot[0] + s * 0.72, hands.spot[1] + c * 0.72];
            const pull = goal.map((value, i) => (value - chair.place[i]) * 9);
            const strong = Math.hypot(...pull);
            const share = 1 - Math.exp(-ms / 60);
            chair.speed = chair.speed.map((value, i) => value + (pull[i] * Math.min(1, 4.2 / (strong || 1)) - value) * share);
            const away = Math.PI - hands.turn - chair.turn; // its back is to you
            chair.spin = Math.atan2(Math.sin(away), Math.cos(away)) * 6;
            if (Math.hypot(goal[0] - chair.place[0], goal[1] - chair.place[1]) > 1.3) chair.held = false; // it stays behind something
        } else {
            chair.speed = chair.speed.map((value) => value * Math.exp(-ms / 420));
            chair.spin *= Math.exp(-ms / 480);
        }
        if (Math.hypot(...chair.speed) < 0.004) chair.speed = [0, 0];
        if (Math.abs(chair.spin) < 0.01) chair.spin = 0;
        const before = chair.place;
        shift(chair.speed.map((value) => value * dt));
        chair.turn += chair.spin * dt;
        chair.rolls = Math.hypot(chair.place[0] - before[0], chair.place[1] - before[1]) / (dt || 1) + Math.abs(chair.spin) * 0.12;

        const [c, s] = [Math.cos(chair.turn - CHAIR.turn), Math.sin(chair.turn - CHAIR.turn)];
        const [[x, y], [px, py]] = [CHAIR.spot, chair.place];
        chair.move.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, px - c * x + s * y, py - s * x - c * y, 0, 1]);
    }

    /* Moves the chair as far as there is room */
    function shift([dx, dy]) {
        const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.05));
        let [x, y] = chair.place;
        const push = (gx, gy, far) => {
            [x, y] = [x + gx * far, y + gy * far];
            const into = chair.speed[0] * gx + chair.speed[1] * gy;
            if (into < 0) chair.speed = [chair.speed[0] - gx * into * 1.35, chair.speed[1] - gy * into * 1.35]; // it bounces a little
        };
        for (let i = 0; i < pieces; i++) {
            [x, y] = [inside(0.36, x + dx / pieces, 12.1), inside(0.36, y + dy / pieces, 2.76)]; // it stays in the clinic
            for (let again = 0; again < 3; again++) {
                const lacks = CHAIR.round - fixed(x, y);
                if (lacks <= 0) break;
                const [gx, gy] = [fixed(x + 0.06, y) - fixed(x - 0.06, y), fixed(x, y + 0.06) - fixed(x, y - 0.06)];
                const long = Math.hypot(gx, gy);
                if (!long) break;
                push(gx / long, gy / long, lacks);
            }
            for (const [who, { place }] of Object.entries(people)) {
                if (who === chair.nobody) continue;
                const [ax, ay] = [x - place[0], y - place[1]];
                const near = Math.hypot(ax, ay);
                if (near < 0.52 && near > 0.01) push(ax / near, ay / near, 0.52 - near);
            }
        }
        if (fixed(x, y) > CHAIR.round * 0.6) chair.place = [x, y];
    }

    /* You walk against the chair, and it rolls away. Returns where you are then: when it cannot move, you stop. */
    function bump([x, y], [dx, dy]) {
        if (chair.held) return [x, y];
        const [ax, ay] = [chair.place[0] - x, chair.place[1] - y];
        const near = Math.hypot(ax, ay) || 0.001;
        const lacks = 0.47 - near;
        if (lacks <= 0) return [x, y];
        const [nx, ny] = [ax / near, ay / near];
        const before = chair.place;
        shift([nx * lacks, ny * lacks]);
        const hit = Math.max(0, dx * nx + dy * ny);
        const along = chair.speed[0] * nx + chair.speed[1] * ny;
        if (along < hit * 26) chair.speed = [chair.speed[0] + nx * (hit * 26 - along), chair.speed[1] + ny * (hit * 26 - along)]; // it keeps some of your speed
        chair.spin = inside(-5, chair.spin + (dx * ny - dy * nx) * 9, 5);
        const left = Math.max(0, lacks - Math.hypot(chair.place[0] - before[0], chair.place[1] - before[1]));
        return [x - nx * left, y - ny * left];
    }

    /* Every frame. you: where you are. Returns where an open drawer lets you stand. */
    function step(ms, you, hands) {
        roll(ms, hands);
        let spot = you;
        for (const one of drawers) {
            const near = Math.hypot(one.at.x - you[0], one.at.y - you[1]);
            if (one.open && (near > 2.5 || (one.room === 'store') !== stores(...you))) one.open = false; // it shuts when you go away
            const goal = Number(one.open);
            one.moving = one.share !== goal;
            if (one.moving) one.share = inside(0, one.share + (one.open ? ms / 520 : -ms / 400), 1);
            if (one.moving || one.share) {
                one.pulled = ease(one.share) * one.pull;
                one.home = one.at.matrix(one.pulled);
                one.move.set([-one.at.into[0] * one.pulled, -one.at.into[1] * one.pulled], 12);
                const [x, y] = one.at.to([...spot, 0]);
                const lacks = y + one.pulled + 0.19;
                if (Math.abs(x) < one.half + 0.12 && lacks > 0 && y < 0) spot = [spot[0] - one.at.into[0] * Math.min(lacks, ms * 0.0016), spot[1] - one.at.into[1] * Math.min(lacks, ms * 0.0016)];
            } else one.pulled = 0;
        }
        for (const one of books) {
            if (one.share !== Number(one.out)) one.share = inside(0, one.share + (one.out ? ms / 380 : -ms / 380), 1);
            one.move.set([0, ease(one.share) * 0.17, ease(one.share) * 0.015], 12);
        }
        return spot;
    }

    function toggle(one, open = !one.open) {
        for (const other of drawers) if (other !== one) other.open = false; // one at a time
        one.open = open;
    }

    /* What you press: way is the direction from your eye. Returns { what, one, far, row }: row is the part of the drawer. */
    function press(eye, way) {
        const found = [];
        const inStore = stores(eye[0], eye[1]);
        for (const one of drawers) {
            if ((one.room === 'store') !== inStore) continue;
            const [e, d] = [one.at.to(eye), one.at.along(way)];
            if (d[1] > 0.001) {
                const far = (-one.pulled - e[1]) / d[1];
                const [x, z] = [e[0] + d[0] * far, e[2] + d[2] * far];
                if (far > 0 && Math.abs(x) < one.half && z > one.low_ && z < one.high_) found.push({ what: 'drawer', one, far });
            }
            if (one.share > 0.6 && d[2] < -0.001) {
                const far = (one.floor + 0.08 - e[2]) / d[2];
                const [x, y] = [e[0] + d[0] * far, e[1] + d[1] * far];
                if (far > 0 && Math.abs(x) < one.half - LEFT && y > 0.02 - one.pulled && y < 0.01) found.push({ what: 'inside', one, far, row: Math.floor((x / (one.half - LEFT) + 1) * 1.5) });
            }
        }
        const hits = (e, d, low, high) => { // where a line goes into a box
            let [near, far] = [0, 9];
            for (let i = 0; i < 3; i++) { const [a, b] = [(low[i] - e[i]) / d[i], (high[i] - e[i]) / d[i]].sort((p, q) => p - q); [near, far] = [Math.max(near, a), Math.min(far, b)]; }
            return near < far ? near : null;
        };
        if (!inStore && eye[1] > 1.18) {
            for (const one of books) { const far = hits(one.at.to(eye), way, one.low, one.high); if (far !== null) found.push({ what: 'book', one, far }); }
        }
        if (stores(...chair.place) === inStore && (inStore || eye[1] > 1.18)) {
            const at = frame(chair.place, chair.turn);
            const far = hits(at.to(eye), at.along(way), [-0.25, -0.25, 0], [0.25, 0.32, 1.08]);
            if (far !== null) found.push({ what: 'chair', one: chair, far });
        }
        return found.sort((a, b) => a.far - b.far)[0] ?? null;
    }

    /* The drawer or the notebook that you look at, and the chair, when they are near. For their buttons. */
    function facing(eye, ahead) {
        const best = (list, reach) => list.map((one) => {
            const to = [0, 1, 2].map((i) => one.middle[i] - eye[i]);
            const far = Math.hypot(...to);
            return { one, far, straight: (to[0] * ahead[0] + to[1] * ahead[1] + to[2] * ahead[2]) / far };
        }).filter(({ far, straight }) => far < reach && straight > 0.88).sort((a, b) => b.straight - a.straight)[0]?.one ?? null;
        const inStore = stores(eye[0], eye[1]);
        const drawer = drawers.find((one) => one.open) ?? null; // the open one always has its button, so that you can shut it
        const one = best([...drawers.filter((each) => (each.room === 'store') === inStore && each.at.to(eye)[1] < -0.1), ...(!inStore && eye[1] > 1.18 ? books : [])], 2.1);
        const seat = chair.held || (stores(...chair.place) === inStore && (inStore || eye[1] > 1.18) && Math.hypot(chair.place[0] - eye[0], chair.place[1] - eye[1]) < 1.7);
        return { drawer: drawer ?? (one?.room ? one : null), book: one && !one.room ? one : null, seat: seat ? chair : null };
    }


    /* Light. The floor knows how bright every place is, because its light is in a picture (map). ------------------- */

    const [GX, GY, GS] = [127, 32, 0.1]; // a list of the light every 10 cm
    function lightOf(map, top, charts) {
        const paper = new OffscreenCanvas(map.width, map.height).getContext('2d', { willReadFrequently: true });
        paper.drawImage(map, 0, 0);
        const dots = charts.map((one) => ({ ...one, image: paper.getImageData(one.left, one.up, one.wide, one.high) }));
        const list = new Float32Array(GX * GY * 3);
        const read = (x, y) => {
            const { image, box: [bx, by], each } = dots.find(({ box: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1) ?? dots[0];
            const [i, j] = [inside(0, Math.round((x - bx) * each[0]), image.width - 1), inside(0, Math.round((y - by) * each[1]), image.height - 1)];
            return [0, 1, 2].map((c) => (2 ** ((image.data[(j * image.width + i) * 4 + c] / 255) * Math.log2(1 + top * 32)) - 1) / 32);
        };
        const ring = Array.from({ length: 12 }, (_, i) => [0, 1].map((c) => CHAIR.spot[c] + 0.85 * [Math.cos, Math.sin][c](i * Math.PI / 6))).map(([x, y]) => [x, y, read(x, y)]);
        for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
            const [x, y] = [i * GS, j * GS];
            let value = [-0.04, 0, 0.04].flatMap((a) => [-0.04, 0, 0.04].map((b) => read(x + a, y + b))).reduce((sum, one) => sum.map((v, c) => v + one[c] / 9), [0, 0, 0]);
            if (Math.hypot(x - CHAIR.spot[0], y - CHAIR.spot[1]) < 0.85) { // without the shadow of the chair
                const parts = ring.map(([a, b, one]) => [1 / (0.0004 + (a - x) ** 2 + (b - y) ** 2), one]);
                const all = parts.reduce((sum, [share]) => sum + share, 0);
                value = [0, 1, 2].map((c) => parts.reduce((sum, [share, one]) => sum + share * one[c], 0) / all);
            }
            list.set(value, (j * GX + i) * 3);
        }
        return list;
    }

    function floorLight(list, [x, y]) {
        const [u, v] = [inside(0, x / GS, GX - 1.001), inside(0, y / GS, GY - 1.001)];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const value = (a, b, c) => list[((j + b) * GX + i + a) * 3 + c];
        return [0, 1, 2].map((c) => (value(0, 0, c) * (1 - u + i) + value(1, 0, c) * (u - i)) * (1 - v + j) + (value(0, 1, c) * (1 - u + i) + value(1, 1, c) * (u - i)) * (v - j));
    }

    /* The light from six sides (right, left, back, front, top, below) at a drawer */
    function around(one, light) {
        if (one.place >= 0) return light.store.slice(one.place * 6, one.place * 6 + 6).map((side) => side.map((value) => value * 0.85));
        const here = floorLight(light.floor, [5.35, 1.75]);
        return [0.8, 0.8, 1, 0.6, 1.05, 0.45].map((share) => here.map((value) => value * share));
    }


    /* Drawing: walk.js calls these at the right time ---------------------------------------------------------------- */

    /* The pieces that come from the clinic. at: the program for the solid or the flat ones. */
    function drawPieces(at, flat, light, seen) {
        const draw = (one, move, extra) => {
            gl.uniformMatrix4fv(at.home, false, move);
            gl.uniform3fv(at.extra, extra);
            for (const piece of one.pieces) if (piece.flat === flat) {
                box(at, piece.box);
                gl.drawElements(gl.TRIANGLES, piece.count, gl.UNSIGNED_INT, piece.first * 4);
            }
        };
        if (seen([...chair.place, 0.55], 0.7)) {
            const [was, now] = [floorLight(light.floor, CHAIR.spot), floorLight(light.floor, chair.place)];
            draw(chair, chair.move, now.map((value, c) => inside(0.3, (value + 0.002) / (was[c] + 0.002), 2.2)));
        }
        const plain = [1, 1, 1];
        for (const one of books) if (seen(one.middle, 0.3)) draw(one, one.move, plain.map((value) => value * (1 + 0.5 * one.share)));
        for (const one of drawers) if (seen(one.middle, 0.6)) draw(one, one.move, plain);
    }

    /* The plant, and what is behind the fronts of open drawers */
    function drawCraft({ use, light, seen, windy }) {
        const opened = drawers.filter((one) => one.share > 0 && seen(one.middle, 0.7));
        const grows = seen([...POT, 0.45], 0.7);
        if (!opened.length && !grows) return;
        const at = use('craft');
        gl.bindVertexArray(shapes);
        const draw = ({ first, count }) => gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
        windy(at);
        gl.uniform1f(at.grows, 0);
        for (const one of opened) {
            gl.uniform3fv(at.cube, around(one, light).flat());
            gl.uniform1f(at.front, one.pulled);
            gl.uniformMatrix4fv(at.home, false, one.home);
            draw(one.tray);
            gl.uniformMatrix4fv(at.home, false, one.closed);
            draw(one.hole);
        }
        if (!grows) return;
        const here = [[-0.3, -0.35], [0.35, -0.3], [0, -0.45]].map(([x, y]) => floorLight(light.floor, [POT[0] + x, POT[1] + y])).reduce((sum, one) => sum.map((value, c) => value + one[c] / 3), [0, 0, 0]);
        gl.uniform3fv(at.cube, [0.72, 0.72, 0.55, 1.15, 1.25, 0.42].flatMap((share) => here.map((value) => value * share)));
        gl.uniform1f(at.grows, 1);
        gl.uniformMatrix4fv(at.home, false, pot);
        draw(plant);
    }

    return { chair, books, drawers, step, bump, toggle, press, facing, around, lightOf, drawPieces, drawCraft, stood: CHAIR.spot, stoodTurn: CHAIR.turn };
}
