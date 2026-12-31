/* While you look for the books, somebody throws things: past your head from behind, right at you out of the dark, or across your way. They always miss.
   It is only there to scare you: it takes no health, and the nurse does not come for the noise. */

import * as sound from './audio.js';

/* What can fly. noise: how it breaks (thrown in audio.js). fast: metres a second. plain: what is there without house.pack. */
const KINDS = [
    { what: 'chair', noise: 'wood', fast: 8 }, { what: 'television', noise: 'glass', fast: 7.5 }, { what: 'frame', noise: 'glass', fast: 9.5 }, { what: 'candlestick', noise: 'metal', fast: 11 },
    { what: 'trashbag', noise: 'soft', fast: 8 }, { what: 'knife', noise: 'metal', fast: 13, sticks: true }, { what: 'medkit', noise: 'metal', fast: 9, plain: true },
];
const FIRST = [20, 36]; // seconds until the first one
const AGAIN = [26, 58]; // and between two
const LIES = 15; // seconds until it is gone again
const RISES = 0.5; // seconds that it hangs in the air first, when it comes from in front of you
const PULL = 9.8;
const MISS = 0.3; // metres between it and your eyes, at least
const between = ([low, high]) => low + Math.random() * (high - low);
const any = (all) => all[Math.floor(Math.random() * all.length)];

/* game: maze, you, mode, mind. shapes: all of them, by name. near: which lamps shine on a spot. calm(): less shaking. */
export function makeThrows({ maze, you, mode, mind }, { shapes, near, calm }) {
    const throws = { all: [], next: between(FIRST), last: null };
    const real = KINDS.filter(({ what, plain }) => shapes[what]?.box && !plain);
    const kinds = real.length ? real : KINDS.filter(({ what, plain }) => plain && shapes[what]);

    /* Half of its size, and where its middle is */
    const sizes = (what) => {
        const { lo, hi } = shapes[what].box ?? { lo: [-0.17, 0, -0.1], hi: [0.17, 0.22, 0.1] };
        return { half: hi.map((v, i) => (v - lo[i]) / 2), mid: hi.map((v, i) => (v + lo[i]) / 2) };
    };
    const at = (turn, far) => [you.x + Math.sin(turn) * far, you.z + Math.cos(turn) * far];
    const free = ([x, z], wide) => { const [a, b] = maze.push(x, z, wide); return Math.hypot(a - x, b - z) < 0.02 && maze.sees(you.x, you.z, x, z); };

    /* Where it starts, and a spot that it flies through. way: behind, front or side. Null when there is no room for that here. */
    function plan(way, wide) {
        for (let i = 0; i < 24; i++) {
            const side = Math.random() < 0.5 ? 1 : -1;
            const turn = way === 'behind' ? you.turn + Math.PI + side * 0.45 * Math.random() : way === 'front' ? you.turn + side * 0.4 * Math.random() : you.turn + side * (1.15 + 0.5 * Math.random());
            const from = at(turn, way === 'behind' ? 1.2 + Math.random() * 1.6 : way === 'front' ? 3.6 + Math.random() * 4.5 : 1.3 + Math.random() * 1.9);
            const pass = way === 'side' ? at(you.turn, 1.5 + Math.random()) : at(turn + side * Math.PI / 2, wide + MISS);
            if (!free(from, 0.2) || !free(pass, 0.12)) continue;
            const [dx, dz] = [pass[0] - from[0], pass[1] - from[1]];
            const far = Math.hypot(dx, dz) || 1;
            const [px, pz] = [-dz / far, dx / far];
            const miss = Math.abs((you.x - from[0]) * px + (you.z - from[1]) * pz); // how close its way comes to you
            if (miss < wide + MISS - 0.12 || !maze.sees(pass[0], pass[1], pass[0] + dx / far * 1.2, pass[1] + dz / far * 1.2)) continue;
            return { from: [from[0], way === 'front' ? 0.9 + Math.random() * 0.6 : 1.15 + Math.random() * 0.6, from[1]], pass: [pass[0], 1.4 + Math.random() * 0.3, pass[1]] };
        }
        return null;
    }

    throws.start = (what = null, ways = null) => {
        const others = kinds.filter((one) => one.what !== throws.last);
        const kind = what ? kinds.find((one) => one.what === what) : any(others.length ? others : kinds);
        if (!kind) return null;
        const { half, mid } = sizes(kind.what);
        const wide = Math.max(half[0], Math.min(half[1], half[2]));
        for (const way of ways ?? ['behind', 'front', 'side'].sort(() => Math.random() - 0.5)) {
            const road = plan(way, wide);
            if (!road) continue;
            const { from, pass } = road;
            const to = pass.map((v, i) => v - from[i]);
            const long = Math.hypot(...to) / kind.fast;
            const one = {
                ...kind, half, mid, wide: Math.min(wide, 0.3), at: [...from], go: [to[0] / long, to[1] / long + PULL * long / 2, to[2] / long], wait: way === 'front' ? RISES : 0, passes: long, way,
                turn: kind.sticks ? Math.atan2(to[0], to[2]) : Math.random() * 6.28, tip: kind.sticks ? 0 : Math.random() * 6.28, spin: kind.sticks ? 0 : (5 + Math.random() * 6) * (Math.random() < 0.5 ? 1 : -1), time: 0, hits: 0, still: false, near: near(from[0], from[2]), clock: 0, gone: way === 'front' ? 1 : 0,
            };
            throws.last = kind.what;
            throws.all.push(one);
            if (one.wait) sound.thrown('rattle', one.at); else sound.thrown('flies', pass);
            return one;
        }
        return null;
    };

    /* It hits something. hard: metres a second. */
    function crash(one, hard) {
        if (hard < 1.1) return;
        one.hits++;
        sound.thrown(one.sticks && one.stuck ? 'sticks' : one.noise, one.at, Math.min(1, hard / 7) * (one.hits > 1 ? 0.55 : 1));
        if (one.hits > 1) return;
        const close = Math.max(0, 1 - Math.hypot(one.at[0] - you.x, one.at[2] - you.z) / 9);
        sound.sting(0.3 + 0.35 * close);
        you.shake = Math.max(you.shake, (calm() ? 0.2 : 0.75) * close);
        mind.tear = Math.max(mind.tear, 0.45 * close);
        you.sanity = Math.max(0, you.sanity - 1.5 * mode.drain);
        if (Math.random() < 0.3) setTimeout(() => sound.whisper([you.x - Math.sin(you.turn), 1.5, you.z - Math.cos(you.turn)], 0.9), 900);
    }
    const low = ({ tip, half }) => Math.abs(Math.cos(tip)) * half[1] + Math.abs(Math.sin(tip)) * half[2]; // how high its middle is when it lies on the floor
    function flies(one, s) {
        const { go, at: spot, wide } = one;
        go[1] -= PULL * s;
        for (const k of [0, 2]) { // the walls
            const next = [spot[0], spot[2]];
            next[k / 2] += go[k] * s + Math.sign(go[k]) * wide;
            if (maze.sees(spot[0], spot[2], ...next)) continue;
            const hard = Math.abs(go[k]);
            if (one.sticks && hard > 5 && !one.hits) { // it stays in the wall
                Object.assign(one, { stuck: true, still: true, turn: Math.atan2(go[0], go[2]), tip: 0 });
                const long = Math.hypot(go[0], go[2]);
                let far = 0;
                while (far < 0.6 && maze.sees(spot[0], spot[2], spot[0] + go[0] / long * far, spot[2] + go[2] / long * far)) far += 0.01;
                for (const i of [0, 2]) spot[i] += go[i] / long * (far - 0.07 - one.half[2] + 0.05); // walls are 7 cm thick on each side
                crash(one, hard);
                return;
            }
            go[k] *= -0.32;
            one.spin *= -0.6;
            crash(one, hard);
        }
        for (const k of [0, 1, 2]) spot[k] += go[k] * s;
        if (spot[1] < 0.9 && one.hits) { // and what stands around
            const [x, z] = maze.push(spot[0], spot[2], wide * 0.7);
            const [a, b] = maze.middle(maze.cellAt(spot[0], spot[2]));
            if (!maze.sees(spot[0], spot[2], x, z)) { spot[0] += (a - spot[0]) * s * 6; spot[2] += (b - spot[2]) * s * 6; } // it fell between a bed and the wall: out to the front, and not through the wall
            else {
                if (x !== spot[0]) { spot[0] = x; go[0] *= -0.3; }
                if (z !== spot[2]) { spot[2] = z; go[2] *= -0.3; }
            }
        }
        one.tip += one.spin * s;
        const floor = low(one);
        if (spot[1] > floor) return;
        const hard = -go[1];
        spot[1] = floor;
        go[1] = hard > 1.4 ? hard * 0.34 : 0;
        for (const k of [0, 2]) go[k] *= hard > 1.4 ? 0.62 : Math.exp(-s * 5);
        one.spin *= hard > 1.4 ? 0.55 : Math.exp(-s * 6);
        crash(one, hard);
        if (go[1]) return;
        // It comes to rest on its flat side
        const odd = one.half[2] < one.half[1] * 0.9 ? 0.5 : 0;
        const rest = (Math.round(one.tip / Math.PI - odd) + odd) * Math.PI;
        one.tip += (rest - one.tip) * (1 - Math.exp(-s * 9));
        spot[1] = low(one);
        if (Math.hypot(go[0], go[2]) < 0.05 && Math.abs(rest - one.tip) < 0.01) one.still = true;
    }
    /* Its matrix: turned, tipped over, and around its middle */
    function home({ turn, tip, at: [x, y, z], mid }) {
        const [s, c, S, C] = [Math.sin(turn), Math.cos(turn), Math.sin(tip), Math.cos(tip)];
        const [a, b, d] = [[c, 0, -s], [s * S, C, c * S], [s * C, -S, c * C]];
        const move = [x, y, z].map((v, i) => v - a[i] * mid[0] - b[i] * mid[1] - d[i] * mid[2]);
        return new Float32Array([...a, 0, ...b, 0, ...d, 0, ...move, 1]);
    }

    /* Every frame. quiet: you look for books, and nothing else happens. */
    throws.live = (s, quiet) => {
        if (quiet) throws.next -= s; else throws.next = Math.max(throws.next, 4);
        if (throws.next <= 0) throws.next = throws.start() ? between(AGAIN) : 1.5;
        for (const one of throws.all) {
            one.time += s;
            if (one.wait > 0) { // it goes up by itself, and trembles
                one.wait -= s;
                one.gone = Math.max(0, one.gone - s * 5);
                one.tip += (Math.random() - 0.5) * 0.12;
                if (one.wait <= 0) sound.thrown('flies', you.eye);
                continue;
            }
            if (!one.still) for (let left = s; left > 0 && !one.still; left -= 0.012) flies(one, Math.min(left, 0.012));
            one.clock -= s;
            if (one.clock <= 0 && !one.rests) { one.clock = 0.12; one.near = near(one.at[0], one.at[2]); one.rests = one.still; }
            if (one.time > LIES) one.gone = Math.min(1, one.gone + s);
        }
        throws.all = throws.all.filter((one) => one.time < LIES || one.gone < 1);
    };
    throws.drawn = () => throws.all.map((one) => ({ what: one.what, home: home(one), near: one.near, high: one.at[1], gone: one.gone, loose: !one.still && one.half[1] < 0.15 }));
    return throws;
}
