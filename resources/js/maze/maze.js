/* The maze: which walls stand, where the rooms, lamps, furniture, books and medicine are, and the questions everybody asks about it:
   what stops you, who sees whom, and which way leads somewhere. Metres: x goes right, z goes down the map and y goes up. */

import { hideChest } from './chest.js';
import { hangDoors } from './doors.js';

export const CELL = 3;
export const HIGH = 2.75;
export const THIN = 0.07; // half as thick as a wall
export const GAP = 0.6; // half as wide as a doorway
const BULLET = 1.5; // how much larger the bullets are that lie around, or nobody would see them
const [OPEN, WALL, DOOR] = [0, 1, 2];
export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/* What the house is full of: [how often, what]. A part of `wants` can say it differently, as the library does (resources/js/library/library.js). */
const FULL = {
    rooms: 1 / 34, // for every cell
    lockers: true,
    first: [0.8, ['bed', 'bed', 'bed', 'desk', 'trolley', 'shelf', 'monitor']], // in rooms
    second: [0.4, ['stand', 'wheelchair', 'trolley', 'sink']],
    halls: [0.27, ['bed', 'wheelchair', 'wheelchair', 'stand', 'seats', 'seats', 'trolley', 'bin', 'sink']],
};

/* The same number always makes the same maze, so a run can go on after a reload */
export function dice(seed) {
    const next = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.of = (list) => list[Math.floor(next() * list.length)];
    next.from = (low, high) => low + next() * (high - low);
    next.mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    return next;
}

export function makeMaze(size, seed, wants) {
    const full = { ...FULL, ...wants.full };
    const roll = dice(seed);
    const cells = size * size;
    const right = new Uint8Array(cells).fill(WALL); // between a cell and the next one to the right
    const down = new Uint8Array(cells).fill(WALL);
    const room = new Int16Array(cells).fill(-1);
    const id = (i, j) => j * size + i;
    const inside = (i, j) => i >= 0 && j >= 0 && i < size && j < size;
    const at = (c) => [c % size, Math.floor(c / size)];
    const middle = (c) => [(c % size + 0.5) * CELL, (Math.floor(c / size) + 0.5) * CELL];
    const cellAt = (x, z) => id(Math.min(Math.max(Math.floor(x / CELL), 0), size - 1), Math.min(Math.max(Math.floor(z / CELL), 0), size - 1));

    /* What is between a cell and its neighbour */
    function edge(i, j, way) {
        if (way === 0) return i < size - 1 ? right[id(i, j)] : WALL;
        if (way === 1) return j < size - 1 ? down[id(i, j)] : WALL;
        return way === 2 ? (i > 0 ? right[id(i - 1, j)] : WALL) : (j > 0 ? down[id(i, j - 1)] : WALL);
    }
    function put(i, j, way, what) {
        if (way === 0) right[id(i, j)] = what;
        else if (way === 1) down[id(i, j)] = what;
        else if (way === 2) right[id(i - 1, j)] = what;
        else down[id(i, j - 1)] = what;
    }

    // Rooms of the old hospital, which never touch each other
    const rooms = [];
    for (let tries = 0; tries < 400 && rooms.length < cells * full.rooms; tries++) {
        const [w, h] = roll.of([[2, 2], [3, 2], [2, 3], [3, 3]]);
        const [x, y] = [1 + Math.floor(roll() * (size - w - 1)), 1 + Math.floor(roll() * (size - h - 1))];
        if (rooms.some((one) => x < one.x + one.w + 1 && one.x < x + w + 1 && y < one.y + one.h + 1 && one.y < y + h + 1)) continue;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) room[id(i, j)] = rooms.length;
        rooms.push({ x, y, w, h });
    }

    // One way to every cell. It likes to go straight on, so the corridors get long.
    const seen = new Uint8Array(cells);
    const stack = [[Math.floor(roll() * cells), 0]];
    seen[stack[0][0]] = 1;
    while (stack.length) {
        const [c, before] = stack.at(-1);
        const [i, j] = at(c);
        const free = [0, 1, 2, 3].filter((way) => { const [a, b] = [i + WAYS[way][0], j + WAYS[way][1]]; return inside(a, b) && !seen[id(a, b)]; });
        if (!free.length) { stack.pop(); continue; }
        const way = free.includes(before) && roll() < 0.55 ? before : roll.of(free);
        const next = id(i + WAYS[way][0], j + WAYS[way][1]);
        put(i, j, way, OPEN);
        seen[next] = 1;
        stack.push([next, way]);
    }
    const closed = (c) => { const [i, j] = at(c); return [0, 1, 2, 3].filter((way) => edge(i, j, way) === WALL); };
    // More ways around, so that you can shake her off. Some dead ends stay.
    for (let c = 0; c < cells; c++) {
        const walls = closed(c);
        if (!(walls.length === 3 && roll() < 0.62) && roll() > 0.05) continue;
        const [i, j] = at(c);
        const free = walls.filter((way) => inside(i + WAYS[way][0], j + WAYS[way][1]));
        if (free.length) put(i, j, free.find((way) => !walls.includes((way + 2) % 4)) ?? roll.of(free), OPEN);
    }
    // Rooms are open inside, and the ways into them are doorways. Some corridors have one too.
    for (let c = 0; c < cells; c++) {
        const [i, j] = at(c);
        for (const way of [0, 1]) {
            const [a, b] = [i + WAYS[way][0], j + WAYS[way][1]];
            if (!inside(a, b)) continue;
            const other = id(a, b);
            if (room[c] >= 0 && room[c] === room[other]) put(i, j, way, OPEN);
            else if (edge(i, j, way) === OPEN && (room[c] !== room[other] || roll() < 0.07)) put(i, j, way, DOOR);
        }
    }

    let hung = null; // the doors, as soon as they hang
    const shut = (c, way) => { const door = hung?.between(c, c + (way ? size : 1)); return Boolean(door && hung.shut(door)); };

    /* How many cells away everything is from one of them. -1: a locked door is in between. */
    function spread(from) {
        const far = new Int16Array(cells).fill(-1);
        far[from] = 0;
        const line = [from];
        for (let k = 0; k < line.length; k++) {
            const [i, j] = at(line[k]);
            for (let way = 0; way < 4; way++) {
                if (edge(i, j, way) === WALL) continue;
                const next = id(i + WAYS[way][0], j + WAYS[way][1]);
                if (hung?.between(line[k], next)?.locked) continue;
                if (far[next] < 0) { far[next] = far[line[k]] + 1; line.push(next); }
            }
        }
        return far;
    }
    /* The cells on the way from one to another, without the first */
    function route(from, to) {
        const far = spread(to);
        const way = [];
        for (let c = from; c !== to;) {
            const [i, j] = at(c);
            const next = [0, 1, 2, 3].filter((k) => edge(i, j, k) !== WALL).map((k) => id(i + WAYS[k][0], j + WAYS[k][1])).find((n) => far[n] >= 0 && far[n] === far[c] - 1 && !hung?.between(c, n)?.locked);
            if (next === undefined) break;
            way.push(c = next);
        }
        return way;
    }

    /* Whether nothing stands between two spots */
    function sees(ax, az, bx, bz) {
        for (let k = Math.ceil(Math.min(ax, bx) / CELL); k * CELL < Math.max(ax, bx); k++) {
            const z = az + (bz - az) * (k * CELL - ax) / (bx - ax);
            const j = Math.floor(z / CELL);
            const what = k < 1 || k >= size || j < 0 || j >= size ? WALL : right[id(k - 1, j)];
            if (what === WALL || (what === DOOR && (Math.abs(z - (j + 0.5) * CELL) > GAP || shut(id(k - 1, j), 0)))) return false;
        }
        for (let k = Math.ceil(Math.min(az, bz) / CELL); k * CELL < Math.max(az, bz); k++) {
            const x = ax + (bx - ax) * (k * CELL - az) / (bz - az);
            const i = Math.floor(x / CELL);
            const what = k < 1 || k >= size || i < 0 || i >= size ? WALL : down[id(i, k - 1)];
            if (what === WALL || (what === DOOR && (Math.abs(x - (i + 0.5) * CELL) > GAP || shut(id(i, k - 1), 1)))) return false;
        }
        return true;
    }

    /* What you bump into: boxes on the ground, sorted by cell */
    const boxes = Array.from({ length: cells }, () => []);
    function block(x0, z0, x1, z1, door = null) { // a door is only in the way when it is shut
        for (let j = Math.max(0, Math.floor(z0 / CELL)); j <= Math.min(size - 1, Math.floor(z1 / CELL)); j++) {
            for (let i = Math.max(0, Math.floor(x0 / CELL)); i <= Math.min(size - 1, Math.floor(x1 / CELL)); i++) boxes[id(i, j)].push([x0, z0, x1, z1, door]);
        }
    }
    const walls = []; // [x0, z0, x1, z1] along their middle, for the shapes
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        for (const way of [0, 1, 2, 3]) {
            if (way > 1 && (way === 2 ? i : j) > 0) continue; // the neighbour has it already
            const what = edge(i, j, way);
            if (what === OPEN) continue;
            const [x, z] = [(i + (way === 0 ? 1 : 0)) * CELL, (j + (way === 1 ? 1 : 0)) * CELL];
            const along = way % 2; // 0: it goes along z
            const parts = what === WALL ? [[0, CELL]] : [[0, CELL / 2 - GAP], [CELL / 2 + GAP, CELL]];
            for (const [a, b] of parts) along ? block(x + a, z - THIN, x + b, z + THIN) : block(x - THIN, z + a, x + THIN, z + b);
            walls.push({ x, z, along, door: what === DOOR });
        }
    }
    /* Pushes somebody out of everything that they stand in */
    function push(x, z, wide) {
        for (let again = 0; again < 3; again++) {
            const [ci, cj] = [Math.floor(x / CELL), Math.floor(z / CELL)];
            for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
                if (!inside(i, j)) continue;
                for (const [x0, z0, x1, z1, door] of boxes[id(i, j)]) {
                    if (door && !hung.shut(door)) continue;
                    const [nx, nz] = [Math.min(Math.max(x, x0), x1), Math.min(Math.max(z, z0), z1)];
                    const [dx, dz] = [x - nx, z - nz];
                    const far = Math.hypot(dx, dz);
                    if (far >= wide) continue;
                    if (far > 1e-5) { x = nx + dx / far * wide; z = nz + dz / far * wide; }
                    else { // right inside: out on the nearest side
                        const sides = [x - x0, x1 - x, z - z0, z1 - z];
                        const k = sides.indexOf(Math.min(...sides));
                        if (k < 2) x = k ? x1 + wide : x0 - wide; else z = k === 3 ? z1 + wide : z0 - wide;
                    }
                }
            }
        }
        return [x, z];
    }

    // You wake up in a corner, and the way out is as far from there as it can be
    const start = roll.of([id(0, 0), id(size - 1, 0), id(0, size - 1), id(size - 1, size - 1)]);
    const fromStart = spread(start);
    const exit = [...fromStart.keys()].filter((c) => room[c] < 0 && closed(c).length).reduce((best, c) => (fromStart[c] > fromStart[best] ? c : best), start);
    const exitWay = roll.of(closed(exit));

    // Lamps: many are dead, some work, and some cannot decide
    const lamps = [];
    for (let c = 0; c < cells && lamps.length < 250; c++) {
        if (roll() > (room[c] >= 0 ? 0.5 : 0.36) && c !== start && c !== exit) continue;
        const state = c === start ? 'flicker' : c === exit ? 'exit' : roll.of(['dead', 'dead', 'on', 'flicker', 'flicker', 'on', 'dying']);
        const [x, z] = middle(c);
        lamps.push({ x, z, cell: c, state, along: roll() < 0.5, beat: roll() * 100, power: 0 });
    }

    /* Furniture stands at a wall. Every wall has room for one thing. way: the wall behind it. */
    const things = [];
    const taken = new Set([`${exit}:${exitWay}`]);
    const crowded = new Uint8Array(cells);
    function furnish(c, kind, off = 0) {
        const ways = roll.mix(closed(c)).filter((way) => !taken.has(`${c}:${way}`));
        if (!ways.length || crowded[c] > 1) return null;
        const way = ways[0];
        taken.add(`${c}:${way}`);
        crowded[c]++;
        const [wide, deep] = SIZES[kind];
        const back = CELL / 2 - THIN - deep / 2 - 0.03;
        const [x, z] = middle(c);
        const [dx, dz] = WAYS[way];
        const side = off || roll.from(-1, 1) * Math.max(0, CELL / 2 - THIN - wide / 2 - 0.12);
        const thing = { kind, cell: c, way, x: x + dx * back + dz * side, z: z + dz * back + dx * side, turn: Math.atan2(-dx, -dz), some: roll() };
        const [hx, hz] = dx ? [deep / 2, wide / 2] : [wide / 2, deep / 2];
        block(thing.x - hx, thing.z - hz, thing.x + hx, thing.z + hz);
        things.push(thing);
        return thing;
    }

    // First what the game needs: books and medicine, on small cabinets, far from each other
    const loot = [];
    const free = roll.mix([...Array(cells).keys()].filter((c) => c !== exit && fromStart[c] > 2 && closed(c).length));
    function scatter(kind, count, apart, spots = free) {
        const mine = [];
        for (; mine.length < count && apart >= 0; apart--) {
            for (const c of spots) {
                if (mine.length >= count) break;
                const [i, j] = at(c);
                if (crowded[c] || mine.some((o) => Math.abs(at(o)[0] - i) + Math.abs(at(o)[1] - j) < apart)) continue;
                const stand = furnish(c, roll() < 0.6 ? 'cabinet' : 'stool');
                if (!stand) continue;
                mine.push(c);
                loot.push({ kind, cell: c, x: stand.x, z: stand.z, y: SIZES[stand.kind][2], turn: stand.turn + roll.from(-0.4, 0.4) });
            }
        }
    }
    scatter('book', wants.books, Math.floor(size / 2.6));
    scatter('medkit', wants.medkits, 6);
    scatter('pills', wants.pills, 6);
    // One map. Not at the start, but not at the other end either, or it would come too late.
    const far = fromStart[exit];
    scatter('map', 1, 0, free.filter((c) => fromStart[c] > far * 0.2 && fromStart[c] < far * 0.5));
    if (!loot.some(({ kind }) => kind === 'map')) scatter('map', 1, 0);
    // Lockers to hide in, never too far away
    const lockers = [];
    for (const c of full.lockers ? free : []) {
        const [i, j] = at(c);
        if (crowded[c] || lockers.some((one) => Math.abs(at(one.cell)[0] - i) + Math.abs(at(one.cell)[1] - j) < 4)) continue;
        const locker = furnish(c, 'locker');
        if (locker) lockers.push(locker);
    }
    // And then what was left behind
    for (let c = 0; c < cells; c++) {
        if (c === start || c === exit) continue;
        if (room[c] >= 0) {
            for (const [often, what] of [full.first, full.second]) if (roll() < often) furnish(c, roll.of(what));
        } else if (roll() < full.halls[0]) furnish(c, roll.of(full.halls[1]));
    }

    /* One spot under a hole in the ceiling, on the way to the exit, where she waits for you. It has its own dice, or old runs would get another maze. */
    const chance = dice(seed + 77);
    const passes = (gone) => { const far_ = new Set([start]); const line = [start]; for (const c of line) { const [i, j] = at(c); for (let way = 0; way < 4; way++) { if (edge(i, j, way) === WALL) continue; const next = id(i + WAYS[way][0], j + WAYS[way][1]); if (next !== gone && !far_.has(next)) { far_.add(next); line.push(next); } } } return far_.has(exit); };
    const long = fromStart[exit];
    const under = route(start, exit).filter((c) => { const [i, j] = at(c); const what = [0, 1, 2, 3].map((way) => edge(i, j, way)); return room[c] < 0 && !what.includes(DOOR) && what.filter((one) => one === WALL).length === 2 && !lamps.some((lamp) => lamp.cell === c) && !crowded[c]; });
    const between = under.filter((c) => fromStart[c] > long * 0.25 && fromStart[c] < long * 0.75);
    const must = between.filter((c) => !passes(c)); // there is no other way
    const any = route(start, exit).filter((c) => c !== exit && fromStart[c] > 2 && !lamps.some((lamp) => lamp.cell === c));
    const spot = chance.of([must, between, under, any].find((list) => list.length) ?? [null]);
    const trap = spot === null ? null : { cell: spot, x: middle(spot)[0], z: middle(spot)[1] };

    hung = hangDoors({
        maze: { cells, room, rooms, at, id, edge, middle, loot, start, exit, trap }, chance: dice(seed + 131), locks: wants.locks ?? 0, put: block, WAYS, CELL, GAP, THIN,
        scatter: (kind, count, apart, fits) => scatter(kind, count, apart, free.filter(fits)),
    });

    scatter('spare', wants.spares ?? 0, 6, free.filter((c) => c !== spot)); // batteries. They and the inhalers come last, or old runs would get another maze.
    scatter('inhaler', wants.inhalers ?? 0, 6, free.filter((c) => c !== spot));

    // The chest with its blocks, at the very end for the same reason. The tranq gun is in it. Without bullets it takes a book, or a key when there are no books.
    const chest = hideChest({ maze: { size, cells, loot, start, exit, trap, room, at, middle, spread }, roll: dice(seed + 4711), crowded, furnish, push, gun: wants.bullets > 0 });
    scatter('bullet', wants.bullets ?? 0, 6, free.filter((c) => c !== spot));
    for (const one of loot) if (one.kind === 'bullet') Object.assign(one, { y: one.y + 0.015 * BULLET, size: BULLET }); // they lie on their side

    const [ex, ez] = middle(exit);
    const [dx, dz] = WAYS[exitWay];
    return {
        size, seed, cells, room, rooms, walls, lamps, things, loot, lockers, trap, chest, start, exit, ...hung, edge, at, id, inside, middle, cellAt, spread, route, sees, push, closed, taken,
        lies: () => loot.filter((one) => !one.took && !one.kept), // what you can still take. kept: it is in the chest, and that is shut.
        door: { x: ex + dx * (CELL / 2 - THIN), z: ez + dz * (CELL / 2 - THIN), way: exitWay, turn: Math.atan2(-dx, -dz) },
    };
}

/* How wide, how deep and how high the furniture is */
export const SIZES = {
    bed: [2.05, 0.92, 0.62], cabinet: [0.5, 0.44, 0.78], stool: [0.38, 0.38, 0.56], locker: [0.82, 0.62, 1.95], desk: [1.4, 0.65, 0.76], trolley: [0.8, 0.48, 0.86], shelf: [1.1, 0.4, 1.8],
    stand: [0.4, 0.4, 1.9], wheelchair: [0.66, 0.9, 0.9], seats: [1.6, 0.55, 0.8], bin: [0.4, 0.4, 0.6], sink: [0.6, 0.48, 0.9], monitor: [0.5, 0.5, 1.4], chest: [0.98, 0.74, 0.58],
};
