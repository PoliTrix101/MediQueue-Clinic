/* What two players share: what lies in the maze, its doors, the chest and the way out. Both windows build their own maze out of the same number, and
   tell each other what changes in it. When both do the same thing at once, the one who made the room is right. What comes over the line can be
   anything, so it is checked first. Nothing in here draws or sounds: tests/js/share.test.mjs plays it with two mazes and a slow line. */

import { missing, unlock } from './chest.js';

/* first: did you make the room? send(what): to the other one. */
export function makeShare(maze, { first, send }) {
    const { loot, doors, chest } = maze;
    const mine = new Set(); // what you took yourself, by its number

    const isDoor = (one) => Array.isArray(one) && Number.isInteger(one[0]) && doors[one[0]] && Number.isInteger(one[1]) && [0, 1].includes(one[2]) && [-1, 1].includes(one[3]);
    const now = (door) => [doors.indexOf(door), door.n, door.want, door.swing, door.locked ? 1 : 0, door.fast ? 1 : 0]; // n: how often it was used. fast: the nurse or a child threw it open.

    /* They all return what is new here, as [what, which one] */
    const took = (i) => {
        const one = Number.isInteger(i) && loot[i];
        if (!one) return [];
        if (!one.took) { one.took = true; return [['took', one]]; }
        if (first || !mine.delete(i)) return [];
        return [['lost', one]]; // both of you took it, and the other one was right
    };
    const door = (state) => {
        if (!isDoor(state)) return [];
        const [i, n, want, swing, locked, fast] = state;
        const one = doors[i];
        if (n < (one.n ?? 0) || (n === one.n && first)) return [];
        const news = [];
        if (one.locked && !locked) { maze.unlock(one); news.push(['unlock', one]); }
        if (one.want !== want) news.push([!want ? 'shuts' : fast ? 'bursts' : 'opens', one]);
        Object.assign(one, { n, want, fast: Boolean(fast), swing: one.open < 0.05 ? swing : one.swing });
        return news;
    };
    const lid = () => { if (!chest || chest.want) return []; unlock(chest); return [['chest', chest]]; };

    return {
        took(one) { const i = loot.indexOf(one); mine.add(i); send({ kind: 'took', i }); },
        door(one) { one.n = (one.n ?? 0) + 1; send({ kind: 'door', door: now(one) }); },
        chest() { send({ kind: 'chest' }); },
        exit() { send({ kind: 'exit' }); }, // you stand at the way out, and wait
        /* Everything at once, for when the line was broken and something got lost */
        all() { send({ kind: 'all', took: [...mine], doors: doors.filter(({ n }) => n).map(now), chest: Boolean(chest?.want) }); },
        hear(what) {
            if (what.kind === 'took') return took(what.i);
            if (what.kind === 'door') return door(what.door);
            if (what.kind === 'chest') return missing(maze) ? [] : lid(); // the last block always comes before this
            if (what.kind === 'exit') return [['exit', maze.door]];
            if (what.kind !== 'all' || !Array.isArray(what.took) || !Array.isArray(what.doors)) return [];
            const news = [...what.took.slice(0, loot.length).flatMap(took), ...what.doors.slice(0, doors.length).flatMap(door)];
            return what.chest && !missing(maze) ? [...news, ...lid()] : news;
        },
    };
}
