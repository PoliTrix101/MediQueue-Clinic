/* What the nurse wants. She wanders through the maze, listens, comes to look, hunts you when she sees you, and searches when she has lost you.
   A locker is safe when she did not see you go in: she comes, searches for a few seconds, and then goes far away, also in the last hunt. The more books you have, the better she sees and hears, and the faster she is. */

import { CELL, WAYS } from './maze.js';
import * as sound from './audio.js';

/* see and hear: metres. patrol, hunt: metres a second. keeps: seconds she still knows where you went. rest: seconds after she got you.
   stalk: how often she comes near you on purpose. drain: how fast you lose your mind. */
export const MODES = {
    none: { name: 'No Ghost', size: 15, books: 0, medkits: 2, pills: 4, locks: 2, drain: 0.55 },
    easy: { name: 'Easy', size: 15, books: 7, medkits: 5, pills: 5, locks: 2, drain: 0.7, see: 8, hear: 0.7, patrol: 1.15, hunt: 2.9, keeps: 2.5, rest: 16, hit: 25, stalk: 0.25 },
    medium: { name: 'Medium', size: 17, books: 8, medkits: 5, pills: 5, locks: 2, drain: 0.9, see: 10, hear: 0.9, patrol: 1.4, hunt: 3.3, keeps: 3.5, rest: 12, hit: 30, stalk: 0.4 },
    hard: { name: 'Hard', size: 19, books: 9, medkits: 4, pills: 5, locks: 3, drain: 1.05, see: 12, hear: 1.05, patrol: 1.6, hunt: 3.6, keeps: 4.5, rest: 9, hit: 35, stalk: 0.55 },
    extreme: { name: 'Extreme', size: 21, books: 10, medkits: 4, pills: 4, locks: 3, drain: 1.25, see: 14, hear: 1.2, patrol: 1.9, hunt: 3.95, keeps: 5.5, rest: 7, hit: 40, stalk: 0.7 },
    nightmare: { name: 'Nightmare', size: 23, books: 15, medkits: 3, pills: 3, locks: 4, drain: 1.8, see: 17, hear: 1.4, patrol: 2.2, hunt: 4.2, keeps: 7, rest: 5, hit: 50, stalk: 0.85 },
};

export function makeGhost(maze, mode, body) {
    const her = { body, state: 'away', time: 0, way: [], goal: -1, knows: 0, last: null, wait: 14, angry: 0, final: false, sees: false, far: 99, steps: 99, stare: 0, saw: 99, leaves: false };
    let steps = maze.spread(maze.start); // how many cells every cell is away from you
    let mine = -1;
    let think = 0;
    const cell = () => maze.cellAt(body.x, body.z);

    function go(to) { her.way = maze.route(cell(), to); her.goal = to; }
    function set(state) { her.state = state; her.time = 0; her.leaves = false; }
    const any = (all) => all[Math.floor(Math.random() * all.length)];

    /* You are hidden and she did not find you: she goes far away, and does not wait near your locker */
    function leave() {
        const far = [...steps.keys()].filter((c) => steps[c] >= 9 && steps[c] <= 18);
        set('patrol');
        her.leaves = true;
        go(any(far) ?? maze.exit);
    }

    /* A cell that is so many steps away from you, and out of your sight */
    function spotFor(player, low, high) {
        for (let wide = 0; wide < 40; wide += 4) {
            const all = [...steps.keys()].filter((c) => steps[c] >= Math.max(0, low - wide / 3) && steps[c] <= high + wide && c !== maze.exit && !maze.sees(...maze.middle(c), player.x, player.z));
            if (all.length) return any(all);
        }
        return maze.exit;
    }
    function appear(player, low, high) {
        const c = spotFor(player, low, high);
        const [x, z] = maze.middle(c);
        choose();
        body.cling = likes ? 2 : 0;
        body.put(x, z, Math.random() * 6);
        body.gone = 1;
        her.way = [];
        set('patrol');
    }
    function vanish(wait) { her.wait = wait; set('vanish'); }
    const rest = () => mode.rest * (1 - 0.4 * her.angry);

    /* She got you, and now she is off, as fast as she can. front: the way you look, so that you see her go. */
    her.flee = (front) => {
        const from = cell();
        const [x, z] = maze.middle(from);
        let [best, top] = [null, -99];
        for (let i = 0; i < 40; i++) {
            const c = Math.floor(Math.random() * steps.length);
            if (steps[c] < 6 || steps[c] > 16) continue;
            const way = maze.route(from, c);
            const next = way.find((one) => one !== from);
            if (next === undefined) continue;
            const [nx, nz] = maze.middle(next);
            const straight = way.findIndex((one, k) => { const [a, b] = maze.middle(one); return k > 0 && Math.abs((a - x) * (nz - z) - (b - z) * (nx - x)) > 0.1; });
            const worth = ((nx - x) * front[0] + (nz - z) * front[1]) / CELL * 9 + Math.min(straight < 0 ? 4 : straight, 4); // where you look, and far
            if (worth > top) [best, top] = [way, worth];
        }
        set('flee');
        her.way = best ?? [];
        likes = Math.random() < 0.5 ? 1 : 2;
        tired = 9;
        body.speed = 2.5;
    };

    /* Where she crawls: 0 the floor, 1 and -1 the walls beside her, 2 the ceiling. She comes down for doorways, and to get you. */
    let likes = 0;
    let tired = 0; // seconds until she wants something else
    function choose() {
        const bold = 0.55 + 0.25 * her.angry;
        const r = Math.random();
        likes = r > bold ? 0 : r < bold * 0.6 ? 1 : 2;
        tired = 4 + Math.random() * 7;
    }
    function cling(s) {
        tired -= s;
        if (tired <= 0) choose();
        if (!likes || her.state === 'attack' || (her.state === 'hunt' && her.far < 4)) return 0;
        const c = cell();
        const [i, j] = maze.at(c);
        const [mx, mz] = maze.middle(c);
        for (let way = 0; way < 4; way++) if (maze.edge(i, j, way) === 2 && Math.hypot(mx + WAYS[way][0] * CELL / 2 - body.x, mz + WAYS[way][1] * CELL / 2 - body.z) < 1.3) return 0;
        const path = [c, ...her.way.filter((one) => one !== c)].slice(0, 3);
        const ways = path.slice(1).map((to, k) => { const [a, b] = [maze.at(path[k]), maze.at(to)]; return WAYS.findIndex(([x, z]) => x === b[0] - a[0] && z === b[1] - a[1]); });
        if (ways.some((way, k) => way >= 0 && maze.edge(...maze.at(path[k]), way) === 2)) return 0;
        const [fx, fz] = [Math.sin(body.turn), Math.cos(body.turn)];
        const ahead = WAYS.findIndex(([x, z]) => x * fx + z * fz > 0.93);
        const roof = () => { // from the floor she needs a wall to climb up
            if (Math.abs(body.climb) > 0.5) return 2;
            const side = [1, -1].find((sign) => ahead >= 0 && (!ways.length || ways[0] === ahead) && path.slice(0, 2).every((from) => maze.edge(...maze.at(from), (ahead + sign + 4) % 4) === 1));
            if (!side) return 0;
            body.via = side;
            return 2;
        };
        if (likes === 2) return roof();
        // A wall must go on into the next cell, with nothing in front of it
        const free = (side) => ahead >= 0 && ways[0] === ahead && path.slice(0, 2).every((from) => maze.edge(...maze.at(from), side) === 1 && !maze.taken.has(`${from}:${side}`));
        const now = body.climb > 0.5 && body.climb < 1.5 ? 1 : -1; // stay on the same one
        for (const sign of [now, -now]) if (free((ahead + sign + 4) % 4)) return sign;
        return roof();
    }

    /* Somebody made a noise. loud: metres that it carries. */
    her.hears = (x, z, loud) => {
        if (['away', 'vanish', 'hunt', 'attack', 'flee'].includes(her.state)) return;
        const through = maze.sees(body.x, body.z, x, z) ? 1 : 0.62;
        if (Math.hypot(body.x - x, body.z - z) > loud * mode.hear * through * (1 + 0.5 * her.angry)) return;
        her.last = [x, z];
        go(maze.cellAt(x, z));
        if (her.state !== 'look') { set('look'); sound.crack([body.x, 0.4, body.z], true); }
    };

    /* Moves along her way. Returns true when she is there. */
    /* A shut door in her way takes her a moment, and you hear it. That is why it helps to shut one behind you. True: she has to wait. */
    let holds = 0;
    let behind = null; // the one she just went through
    function waits(s) {
        const c = cell();
        const hurry = her.state === 'hunt' || her.state === 'flee';
        const from = [body.x, 1, body.z];
        if (behind && Math.hypot(behind.x - body.x, behind.z - body.z) > 1.35) {
            if (!hurry && behind.want && her.far > 3 && Math.random() < 0.6) { maze.use(behind, body.x, body.z); sound.hinge(from, 'shuts', !her.open); }
            behind = null;
        }
        const next = her.way.find((one) => one !== c);
        const door = next === undefined ? null : maze.between(c, next);
        if (!door || !maze.shut(door)) { if (door && !door.gone) behind = door; holds = 0; return false; }
        if (Math.hypot(door.x - body.x, door.z - body.z) > 1.05) return false;
        if (door.want) return true; // it opens already
        if (!holds && her.state === 'hunt') sound.hinge([door.x, 1, door.z], 'knocks', !her.open);
        holds += s;
        door.jolt = hurry ? 1 : 0.4;
        if (holds > (her.state === 'flee' ? 0.05 : hurry ? Math.max(0.35, 3.3 - mode.hunt * 0.72) : 0.6)) {
            maze.use(door, body.x, body.z, hurry);
            sound.hinge([door.x, 1, door.z], hurry ? 'bursts' : 'opens', !her.open);
            holds = 0;
        }
        return true;
    }
    function move(s, speed) {
        her.claws = waits(s);
        if (her.claws) {
            drive(s, null, 0);
            return false;
        }
        let goal = null;
        while (her.way.length) {
            goal = maze.middle(her.way[0]);
            if (Math.hypot(goal[0] - body.x, goal[1] - body.z) > 0.3) break;
            her.way.shift();
            goal = null;
        }
        return drive(s, goal, speed);
    }
    function drive(s, goal, speed) {
        const want = goal ? speed : 0;
        body.speed += (want - body.speed) * (1 - Math.exp(-s * (want > body.speed ? 4 : 7)));
        if (goal) {
            const turn = Math.atan2(goal[0] - body.x, goal[1] - body.z);
            const off = Math.atan2(Math.sin(turn - body.turn), Math.cos(turn - body.turn));
            body.turn += off * (1 - Math.exp(-s * (5 + speed * 2)));
            const far = Math.hypot(goal[0] - body.x, goal[1] - body.z);
            const long = Math.min(far, body.speed * s * Math.max(0.15, Math.cos(off)));
            [body.x, body.z] = maze.push(body.x + ((goal[0] - body.x) / (far || 1)) * long, body.z + ((goal[1] - body.z) / (far || 1)) * long, 0.24);
        }
        return !goal;
    }

    /* Every frame. player: x, z, eye, ahead, hidden, torch, low, running. Returns 'hit' when she gets you. */
    her.live = (s, player, share, fear) => {
        her.time += s;
        her.angry = her.final ? 1 : share;
        her.far = Math.hypot(player.x - body.x, player.z - body.z);
        const here = maze.cellAt(player.x, player.z);
        if (here !== mine) { mine = here; steps = maze.spread(here); }
        her.steps = steps[cell()];
        const seen = her.far < 30 && maze.sees(body.x, body.z, player.x, player.z);
        her.open = seen;
        const reach = (mode.see * (1 + 0.45 * her.angry) + (player.torch ? 2.5 : 0) + (her.final ? 8 : 0)) * (player.low ? 0.6 : 1);
        const front = ((player.x - body.x) * body.face[0] + (player.z - body.z) * body.face[2]) / (her.far || 1);
        const there = her.state !== 'away' && her.state !== 'vanish';
        her.sees = there && seen && !player.hidden && her.far < reach && (front > -0.35 || her.far < 3);
        her.saw = her.sees ? 0 : her.saw + s; // seconds since she saw you
        const safe = player.hidden && !player.caught;
        const speed = mode.hunt * (1 + 0.16 * her.angry) + (her.final ? 0.25 : 0);
        body.gone += ((there ? 0 : 1) - body.gone) * (1 - Math.exp(-s * 3.4));
        body.look = her.sees || her.far < 5 ? player.eye : [body.x + Math.sin(body.turn + 0.8 * Math.sin(her.time * 0.7)) * 4, 0.9, body.z + Math.cos(body.turn + 0.8 * Math.sin(her.time * 0.7)) * 4];
        let jaw = 0.3 + 0.25 * her.angry;
        let rear = 0;

        if (her.state === 'away') {
            her.wait -= s * (1 + her.angry);
            if (her.wait <= 0) appear(player, safe ? 10 : 7, safe ? 20 : 16);
            return null;
        }
        if (her.state === 'vanish') {
            drive(s, null, 0);
            if (her.time > 1.1) { set('away'); body.put(-50, -50); }
            return null;
        }
        if (her.state === 'attack') {
            drive(s, null, 0);
            body.turn = Math.atan2(player.x - body.x, player.z - body.z);
            body.cling = 0;
            body.jaw = 2.4;
            body.rear += (0.85 - body.rear) * (1 - Math.exp(-s * 12));
            body.reach = Math.min(1, body.reach + s * 6);
            if (her.time > 5) vanish(rest()); // the scare ends it long before
            return null;
        }
        if (her.state === 'flee') {
            const there_ = move(s, 5.6);
            body.cling = cling(s);
            body.jaw = 1.2;
            body.rear *= Math.exp(-s * 9);
            body.reach = Math.max(0, body.reach - s * 4);
            body.look = [body.x + Math.sin(body.turn) * 4, 0.7, body.z + Math.cos(body.turn) * 4];
            if ((her.time > 1 && !seen) || there_ || her.time > 3.6) vanish(rest());
            return null;
        }
        if (her.sees && her.state !== 'hunt' && her.state !== 'stalk') {
            her.knows += s * (her.far < 4 ? 5 : 1.6 + her.angry * 2);
            if (her.knows > 0.5) { set('hunt'); sound.scream([body.x, 0.6, body.z], 1.5, 0.9); her.began = true; }
        } else if (her.state !== 'hunt') her.knows = Math.max(0, her.knows - s * 0.4);

        think -= s;
        if (her.state === 'patrol') {
            const there_ = move(s, Math.max(mode.patrol * (1 + 0.45 * her.angry), her.leaves ? 2.3 : 0));
            if (there_ && her.time > her.pause) {
                her.time = 0;
                her.leaves = false;
                her.pause = 0.6 + Math.random() * 2.2;
                const near = !player.hidden && (her.final || Math.random() < mode.stalk * (0.45 + 0.8 * her.angry)); // on purpose, or by chance
                const [low, high] = near ? [0, her.final ? 1 : 5] : [player.hidden ? 9 : 5, 60];
                const all = [...steps.keys()].filter((c) => steps[c] >= low && steps[c] <= high);
                go(any(all) ?? maze.start);
            }
            her.pause ??= 0;
            // She stops at the end of a corridor and stares
            if (seen && !player.hidden && her.far > 6 && her.far < 17 && !her.sees && Math.random() < s * 0.35) set('stalk');
            if (her.steps > 26 && Math.random() < s * 0.04 * (1 + her.angry)) vanish(3);
        } else if (her.state === 'stalk') {
            drive(s, null, 0);
            body.turn += Math.atan2(Math.sin(Math.atan2(player.x - body.x, player.z - body.z) - body.turn), Math.cos(Math.atan2(player.x - body.x, player.z - body.z) - body.turn)) * (1 - Math.exp(-s * 6));
            body.look = player.eye;
            jaw = 0.9;
            const watched = ((body.x - player.x) * player.ahead[0] + (body.z - player.z) * player.ahead[2]) / (her.far || 1) > 0.88;
            her.stare = watched && seen ? her.stare + s : 0;
            if (player.hidden) leave();
            else if (her.stare > 1.1 || her.far < 5 || !seen || her.time > 7) {
                her.stare = 0;
                if (Math.random() < 0.35 + 0.6 * her.angry || her.far < 5) { set('hunt'); her.began = true; sound.scream([body.x, 0.6, body.z], 1.5, 0.9); } else vanish(4 + Math.random() * 6);
            }
        } else if (her.state === 'look') {
            if (move(s, mode.patrol * 1.5 * (1 + 0.4 * her.angry)) && her.time > 1.5) { set('search'); her.tries = 2 + Math.round(3 * her.angry); }
        } else if (her.state === 'search') {
            if (safe && her.time > 4 + mode.keeps) leave();
            else if (move(s, mode.patrol * 1.35 * (1 + 0.4 * her.angry)) && think <= 0) {
                think = 0.5 + Math.random();
                if (her.tries-- <= 0) { if (safe) leave(); else set('patrol'); }
                else {
                    const from = maze.spread(maze.cellAt(...(her.last ?? [body.x, body.z])));
                    const all = [...from.keys()].filter((c) => from[c] > 0 && from[c] <= 3);
                    go(any(all));
                }
            }
        } else if (her.state === 'hunt') {
            if (her.sees || (her.final || fear > 0.97) && !player.hidden) Object.assign(her, { lost: 0, last: [player.x, player.z] });
            else her.lost = (her.lost ?? 0) + s * (player.hidden && player.caught ? 0.2 : 1);
            if (her.lost < 0.7 && !player.hidden) her.last = [player.x, player.z]; // she hears which way you went
            jaw = 1.5;
            if (seen && !player.hidden && her.far < CELL * 1.6) { her.way = []; drive(s, [player.x, player.z], speed); }
            else if (player.hidden && player.caught && seen && her.far < CELL * 1.3) { // she saw which locker you took
                her.way = [];
                drive(s, [player.x, player.z], speed);
                if (her.far < 1.3) player.pulled = true;
            } else {
                if (think <= 0) { think = 0.3; go(maze.cellAt(...her.last)); }
                const there_ = move(s, speed);
                if (there_ && her.lost > 0.8 || her.lost > mode.keeps) { set('search'); her.tries = safe ? 2 : 3 + Math.round(3 * her.angry); sound.whisper([body.x, 0.6, body.z], 1); }
            }
            if (her.far < 1.7) { rear = 0.35; body.reach = Math.min(0.6, body.reach + s * 3); }
            if ((her.far < 0.95 && seen && !player.hidden && Math.abs(body.climb ?? 0) < 0.8) || player.pulled) {
                player.pulled = false;
                her.lost = 0;
                set('attack');
                return 'hit';
            }
        }
        if (her.claws) { her.claws = false; rear = 0.4; body.reach = Math.min(0.7, body.reach + s * 5); } // she scratches at the door
        body.cling = cling(s);
        body.jaw = jaw;
        body.rear += (rear - body.rear) * (1 - Math.exp(-s * 6));
        if (!rear) body.reach = Math.max(0, body.reach - s * 3);
        return null;
    };
    her.appear = appear;
    her.hunt = () => { her.last = [body.x, body.z]; her.lost = 0; set('hunt'); };
    return her;
}
