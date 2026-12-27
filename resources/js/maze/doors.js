/* The doors. A shut one stops you, and nobody sees through it. Some rooms are locked: a key opens one room, and then it is used up.
   The keys never lie in a locked room, and nothing that you need to get to the exit is behind a lock, so every run can be won. */

const WIDE = 1.66; // how far a door swings open, in radians

/* maze: what makeMaze knows. put: makes something solid. scatter: lays things down. */
export function hangDoors({ maze, chance, locks, put, scatter, WAYS, CELL, GAP, THIN }) {
    const { cells, room, rooms, at, id, edge, middle, loot, start, exit, trap } = maze;
    const doors = [];
    const known = new Map(); // by the two cells that they are between
    for (let c = 0; c < cells; c++) for (const way of [0, 1]) {
        const [i, j] = at(c);
        if (edge(i, j, way) !== 2) continue;
        const other = id(i + WAYS[way][0], j + WAYS[way][1]);
        const [x, z] = middle(c).map((v, k) => v + WAYS[way][k] * CELL / 2);
        const what = chance();
        // open: from 0 to 1, want: where it goes. swing: to which side. hinge: at which end. gone: somebody took it.
        const door = { x, z, along: way === 1, sides: [c, other], gone: what < 0.16, open: what < 0.34 ? 1 : 0, want: 0, swing: chance() < 0.5 ? 1 : -1, hinge: chance() < 0.5 ? 1 : -1, locked: false, look: Math.floor(chance() * 3), fast: false };
        door.want = door.open;
        doors.push(door);
        known.set(c * cells + other, door);
        if (door.along) put(x - GAP, z - THIN, x + GAP, z + THIN, door); else put(x - THIN, z - GAP, x + THIN, z + GAP, door);
    }
    const between = (a, b) => known.get(Math.min(a, b) * cells + Math.max(a, b));
    const shut = (door) => !door.gone && door.open < 0.5;

    // Which rooms are locked: those with something in them, that are on nobody's way
    const locked = new Set();
    const reaches = (without) => {
        const seen = new Set([start]);
        for (const c of seen) for (let way = 0; way < 4; way++) {
            const [i, j] = at(c);
            if (edge(i, j, way) === 1) continue;
            const next = id(i + WAYS[way][0], j + WAYS[way][1]);
            if (!without.has(room[next])) seen.add(next);
        }
        return seen;
    };
    const free = (without) => room.reduce((sum, r) => sum + (without.has(r) ? 0 : 1), 0);
    const inside = (r) => loot.filter(({ cell }) => room[cell] === r);
    const worth = (r) => inside(r).reduce((sum, { kind }) => sum + (kind === 'book' ? 3 : 1), 0);
    const choice = chance.mix(rooms.map((_, r) => r)).filter((r) => ![start, exit, trap?.cell].some((c) => c >= 0 && room[c] === r) && !inside(r).some(({ kind }) => kind === 'map') && doors.some(({ sides }) => sides.some((c) => room[c] === r)));
    choice.sort((a, b) => worth(b) - worth(a));
    for (const r of choice) {
        if (locked.size >= locks) break;
        const all = new Set([...locked, r]);
        if (reaches(all).size === free(all)) locked.add(r);
    }
    scatter('key', locked.size, 6, (c) => c !== trap?.cell && !locked.has(room[c]));
    const keys = loot.filter(({ kind }) => kind === 'key').length;
    for (const r of [...locked].slice(keys)) locked.delete(r); // no spot for its key
    for (const door of doors) {
        const r = door.sides.map((c) => room[c]).find((one) => locked.has(one));
        if (r !== undefined) Object.assign(door, { room: r, locked: true, gone: false, open: 0, want: 0 });
    }

    return {
        doors, between, shut,
        /* Opens it away from whoever does it, or shuts it. fast: somebody throws it open. */
        use(door, x, z, fast = false) {
            door.fast = fast;
            door.want = door.want ? 0 : 1;
            if (door.want && door.open < 0.05) door.swing = (door.along ? z - door.z : x - door.x) > 0 ? -1 : 1;
        },
        unlock(door) { for (const one of doors) if (one.room === door.room) one.locked = false; },
        /* Every frame. Returns the doors that just fell shut. */
        swing(s) {
            const fell = [];
            for (const door of doors) {
                if (door.open === door.want) continue;
                const most = s * (door.fast ? 7 : 2.1);
                door.open += Math.min(Math.max(door.want - door.open, -most), most);
                if (!door.open) fell.push(door);
            }
            return fell;
        },
        /* Where the door hangs: its hinge, and how it is turned. The shape goes along x from there. */
        hangs({ x, z, along, hinge, swing, open }) {
            const flat = along ? (hinge > 0 ? 0 : Math.PI) : (hinge > 0 ? -Math.PI / 2 : Math.PI / 2);
            const smooth = open * open * (3 - 2 * open);
            // Which way it must turn to get to the side of the swing
            const side = along ? -Math.cos(flat) : -Math.sin(flat);
            return [x - (along ? hinge * GAP : 0), z - (along ? 0 : hinge * GAP), flat + Math.sign(side) * swing * WIDE * smooth];
        },
    };
}
