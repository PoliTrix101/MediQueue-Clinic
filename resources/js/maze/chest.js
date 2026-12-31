/* The locked chest, and the five toy blocks with the signs of its code. They lie everywhere, and each one goes to its own place in the code, so nobody
   has to know the order. maze.js hides them, both games open the chest. Nothing in here draws or sounds: tests/js/chest.test.mjs checks all of it. */

export const CODE = 'BIT3B';
export const BLOCK = 0.17; // how large a block is
const LIFT = 1.5; // seconds until the lid is up
const WIDE = 1.62; // how far, in radians
const RIM = [0.42, -0.17]; // where the lid turns: how high, and how far back
const SHOWS = 0.28; // from here you can see into it

/* Puts the chest at a wall with the tranq gun in it, and lays the blocks down. Nothing of it needs a key. Without a gun, one thing that is there already goes in.
   crowded: how much stands in a cell. furnish, push: from maze.js. */
export function hideChest({ maze, roll, crowded, furnish, push, gun = false }) {
    const { size, cells, loot, start, exit, trap, room, at, middle, spread } = maze;
    const far = spread(start);
    const long = Math.max(...far);
    const free = roll.mix([...Array(cells).keys()].filter((c) => far[c] > 2 && c !== exit && c !== trap?.cell));
    const holds = ['book', 'key', 'map'].map((what) => loot.filter(({ kind }) => kind === what)).find((list) => list.length);
    if (!holds) return null;
    const bad = (c) => crowded[c] * 2 + (room[c] < 0 ? 1 : 0) + (far[c] < long * 0.35 ? 4 : 0); // best alone in a room, and not at once
    let chest = null;
    for (const c of [...free].sort((a, b) => bad(a) - bad(b))) if ((chest = furnish(c, 'chest', 0.001))) break;
    if (!chest) return null;

    // The nearest one goes in, but not out of a locked room: that would be locked for nothing
    const away = (one) => Math.hypot(one.x - chest.x, one.z - chest.z) + (far[one.cell] < 0 ? 1000 : 0);
    const one = gun ? { kind: 'gun' } : holds.reduce((best, other) => (away(other) < away(best) ? other : best));
    Object.assign(one, { cell: chest.cell, x: chest.x + Math.sin(chest.turn) * 0.09, z: chest.z + Math.cos(chest.turn) * 0.09, y: 0.246, turn: chest.turn + roll.from(-0.25, 0.25), kept: true });

    const mine = [];
    const spot = (c) => { // somewhere on the floor of a cell, where nothing stands
        const [x, z] = middle(c);
        for (let k = 0; k < 12; k++) {
            const [a, b] = [x + roll.from(-0.95, 0.95), z + roll.from(-0.95, 0.95)];
            const [p, q] = push(a, b, 0.26);
            if (p === a && q === b) return [a, b];
        }
        return null;
    };
    for (let apart = Math.floor(size / 1.8); mine.length < CODE.length && apart >= 0; apart--) for (const c of free) {
        if (mine.length === CODE.length) break;
        const [i, j] = at(c);
        if (c === chest.cell || mine.some((o) => o.cell === c || Math.abs(at(o.cell)[0] - i) + Math.abs(at(o.cell)[1] - j) < apart)) continue;
        const where = spot(c);
        if (where) mine.push({ cell: c, x: where[0], z: where[1] });
    }
    if (mine.length < CODE.length) return null;
    mine.forEach((block, slot) => loot.push({ kind: 'block', look: `block${CODE[slot]}`, slot, ...block, y: 0.004, turn: roll.from(0, Math.PI * 2) }));
    if (gun) loot.push(one);
    return { ...chest, holds: one, open: 0, want: false, jolt: 0, known: false, hint: false }; // known: it is on your map. hint: and the blocks are too.
}

/* The code as far as you have it: 'B', '', 'T', '', 'B' */
export const signs = (maze) => [...CODE].map((sign, slot) => (maze.loot.some((one) => one.slot === slot && one.took) ? sign : ''));
export const missing = (maze) => signs(maze).filter((sign) => !sign).length;
const count = (many, one) => `${many} ${one}${many === 1 ? '' : 's'}`;

/* What you read when you take a block */
export function tells(maze) {
    const left = missing(maze);
    const sign = signs(maze).map((one) => one || '_').join(' ');
    if (!left) return `${sign}. That is the whole code. Now open the chest.`;
    return left === CODE.length - 1 ? `${sign}. A toy block. Five of them are the code of a locked chest.${maze.chest?.holds.kind === 'gun' ? ' There is a tranq gun in it.' : ''}` : `${sign}. ${count(left, 'block')} left.`;
}
/* And at the chest. first: how many books you must have before it opens. */
export function asks(maze, first = 0) {
    const left = missing(maze);
    if (left) return `Locked. The code has five signs, and you have ${left === CODE.length ? 'none of them. They are on toy blocks' : `${CODE.length - left}. Find ${count(left, 'more block')}`}.`;
    return first > 0 ? `The code is right, but it stays shut. First read the other ${first === 1 ? 'book' : `${first} books`}.` : '';
}

/* open: at once, for a run that goes on */
export function unlock(chest, atOnce = false) {
    Object.assign(chest, { want: true, known: true });
    if (atOnce) { chest.open = 1; chest.holds.kept = false; }
}
/* Every frame. True while the lid moves. */
export function lift(chest, s) {
    chest.jolt = chest.jolt < 0.02 ? 0 : chest.jolt * Math.exp(-s * 5);
    if (!chest.want || chest.open === 1) return false;
    chest.open = Math.min(1, chest.open + s / LIFT);
    if (up(chest) > SHOWS) chest.holds.kept = false;
    return true;
}
const up = ({ open }) => open * open * (3 - 2 * open);

/* Where the lid is */
function lidAt(chest, time = 0) {
    const [s, c] = [Math.sin(chest.turn), Math.cos(chest.turn)];
    const a = WIDE * up(chest) + chest.jolt * 0.035 * Math.abs(Math.sin(time * 43));
    const [S, C] = [Math.sin(a), Math.cos(a)];
    return new Float32Array([c, 0, -s, 0, -s * S, C, -c * S, 0, s * C, S, c * C, 0, chest.x + s * RIM[1], RIM[0], chest.z + c * RIM[1], 1]);
}
/* The places of the five signs on its lock: x, y, z before it is turned */
const PLACES = [...CODE].map((_, i) => [-0.13 + i * 0.065, 0.268, 0.3655]);


/* How it is made. wood, iron, dark: put a box from one corner to the other, in the old hospital (models.js) or in the house (house.js).
   lean: [y, z, angle] of a board that does not lie flat. */
export function chestBody({ wood, iron, dark }) {
    const [x, back, front, high] = [0.47, RIM[1], 0.35, RIM[0]];
    for (const [a, b] of [[0.03, 0.155], [0.159, 0.288], [0.292, high]]) {
        wood([-x, a, front - 0.028], [x, b, front], 0);
        wood([-x, a, back], [x, b, back + 0.028], 0);
        for (const n of [-1, 1]) wood([n < 0 ? -x : x - 0.028, a, back + 0.028], [n < 0 ? -x + 0.028 : x, b, front - 0.028], 2);
    }
    for (let i = 0; i < 3; i++) wood([-x + 0.028, 0.2, back + 0.028 + i * 0.155], [x - 0.028, 0.243, back + 0.18 + i * 0.155], 0); // its floor, high enough to reach what lies on it
    for (const a of [-x - 0.004, x - 0.076]) for (const b of [back - 0.004, front - 0.076]) wood([a, 0, b], [a + 0.08, 0.05, b + 0.08], 1); // feet
    for (const a of [-0.395, 0.335]) { iron([a, 0.03, front], [a + 0.06, high, front + 0.006]); iron([a, 0.03, back - 0.006], [a + 0.06, high, back]); }
    for (const n of [-1, 1]) { // corners, and a handle at each end
        iron([n < 0 ? -x - 0.006 : x - 0.05, 0.03, front - 0.002], [n < 0 ? -x + 0.05 : x + 0.006, 0.075, front + 0.007]);
        iron([n < 0 ? -x - 0.006 : x, 0.03, front - 0.05], [n < 0 ? -x : x + 0.006, high, front + 0.006]);
        iron([n < 0 ? -x - 0.03 : x + 0.018, 0.25, 0.02], [n < 0 ? -x - 0.018 : x + 0.03, 0.268, 0.16]);
        for (const z of [0.02, 0.148]) iron([n < 0 ? -x - 0.03 : x, 0.25, z], [n < 0 ? -x : x + 0.03, 0.268, z + 0.012]);
    }
    iron([-0.185, 0.205, front], [0.185, 0.332, front + 0.012]); // the lock
    for (const [a, b] of PLACES) dark([a - 0.027, b - 0.041, front + 0.012], [a + 0.027, b + 0.041, front + 0.0135]);
}
/* The lid, around its hinge: five boards over a bow, and what closes its ends */
const BOW = [[0, 0], [0, 0.055], [0.1, 0.145], [0.42, 0.145], [0.52, 0.055], [0.52, 0]]; // z and y, from the back to the front
export function chestLid({ wood, iron }) {
    BOW.slice(1).forEach(([z, y], i) => {
        const [z0, y0] = BOW[i];
        const [long, lean] = [Math.hypot(z - z0, y - y0), [y0, z0, Math.atan2(y0 - y, z - z0)]];
        const parts = long > 0.2 ? 2 : 1;
        for (let k = 0; k < parts; k++) wood([-0.474, -0.024, long * k / parts + (k ? 0.002 : 0)], [0.474, 0, long * (k + 1) / parts], 0, lean);
        for (const a of [-0.395, 0.335]) iron([a, 0, -0.002], [a + 0.06, 0.006, long + 0.002], lean);
    });
    const high = (z) => Math.min(0.145, 0.055 + z * 0.9, 0.055 + (0.52 - z) * 0.9);
    for (const n of [-1, 1]) for (let i = 0; i < 10; i++) { const [a, b] = [i * 0.052, (i + 1) * 0.052]; wood([n < 0 ? -0.468 : 0.446, 0, a], [n < 0 ? -0.446 : 0.468, Math.min(high(a), high(b)) - 0.008, b], 1); }
    iron([-0.032, -0.082, 0.521], [0.032, 0.05, 0.529]); // it falls over the lock
}

/* The signs as lines, a metre high and in the middle of nothing: for the blocks and for the lock */
const bow = (x, y, r, from, to, n = 9) => Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / (n - 1); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const Q = Math.PI / 2;
const LINES = {
    B: [[[-0.27, 0], [-0.27, 1]], [[-0.27, 1], ...bow(0.03, 0.76, 0.24, Q, -Q), [-0.27, 0.52]], [[-0.27, 0.52], ...bow(0.05, 0.26, 0.26, Q, -Q), [-0.27, 0]]],
    I: [[[0, 0], [0, 1]], [[-0.24, 0], [0.24, 0]], [[-0.24, 1], [0.24, 1]]],
    T: [[[0, 0], [0, 1]], [[-0.33, 1], [0.33, 1]]],
    3: [[...bow(-0.02, 0.76, 0.24, Q * 1.75, -Q), ...bow(-0.02, 0.26, 0.26, Q, -Q * 1.75)]],
};
/* sheet: puts a flat piece (models.js). It stands on a face: from its middle, r to the right, u up, n towards you. high: how large. */
export function draws(sign, sheet, middle, r, u, n, high, thick = 0.17) {
    const spot = ([x, y]) => middle.map((v, i) => v + (r[i] * x + u[i] * (y - 0.5)) * high);
    for (const line of LINES[sign]) for (let i = 1; i < line.length; i++) {
        const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
        const long = Math.hypot(bx - ax, by - ay);
        if (long < 1e-4) continue;
        const [dx, dy] = [(bx - ax) / long * thick / 2, (by - ay) / long * thick / 2];
        const [from, to] = [[ax - dx * 0.5, ay - dy * 0.5], [bx + dx * 0.5, by + dy * 0.5]]; // a little longer, so that the corners are closed
        const [a, b, c] = [spot([from[0] + dy, from[1] - dx]), spot([to[0] + dy, to[1] - dx]), spot([from[0] - dy, from[1] + dx])];
        sheet(a, b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]), n);
    }
}

/* What there is to see of it: the chest, its lid, and the signs that you have, on its lock */
export function chestDrawn(maze, shapes, { time, light, near }) {
    const { chest } = maze;
    const [s, c] = [Math.sin(chest.turn), Math.cos(chest.turn)];
    const at = ([x, y, z]) => new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, chest.x + x * c + z * s, y, chest.z - x * s + z * c, 1]);
    const how = { light, near, high: 0.3 };
    return [
        { shape: shapes.chest, home: at([0, 0, 0]), ...how }, { shape: shapes.chestLid, home: lidAt(chest, time), ...how },
        ...signs(maze).flatMap((sign, i) => (sign ? [{ shape: shapes[`sign${sign}`], home: at(PLACES[i]), light: 0.5, near }] : [])),
    ];
}
