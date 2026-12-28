/* The tranq gun. It is there after the last book, and your map shows where. It has two darts, and it must be loaded before you can use it.
   A dart in her puts her down for three seconds, and it works on the three children too. It does nothing to what is only in your head. */

import { HIGH, SIZES } from './maze.js';
import { aim, aimed } from './engine.js';
import * as sound from './audio.js';

export const DARTS = 2;
export const STUN = 3; // seconds
const LOAD = 1.6; // seconds
const FAST = 42; // metres a second
const MOUTH = [0.0345, 0.185]; // of the gun in your hand: how high, and how far in front

/* Where it lies: on an empty cabinet, not next to you and not at the other end either */
export function gunSpot(maze, you) {
    const far = maze.spread(maze.cellAt(you.x, you.z));
    const full = (one) => maze.loot.some((o) => !o.took && Math.hypot(o.x - one.x, o.z - one.z) < 0.3);
    const best = maze.things.filter((one) => ['cabinet', 'stool'].includes(one.kind) && far[one.cell] >= 3 && !full(one)).sort((a, b) => Math.abs(far[a.cell] - 6) - Math.abs(far[b.cell] - 6))[0];
    if (best) return { kind: 'gun', cell: best.cell, x: best.x, z: best.z, y: SIZES[best.kind][2], turn: best.turn };
    const cell = [...far.keys()].filter((c) => far[c] >= 3).sort((a, b) => Math.abs(far[a] - 6) - Math.abs(far[b] - 6))[0]; // then on the floor
    const [x, z] = maze.middle(cell);
    return { kind: 'gun', cell, x, z, y: 0.01, turn: 0 };
}

/* you.gun: { loaded, darts } or null. note: says something. */
export function makeGun({ maze, you, ghost, mind, visits }, { nurse, fake, note }) {
    const gun = { loading: 0, up: 0, kick: 0, busy: 0, flash: null, things: [] }; // flash: where the fire is, and how bright
    let darts = []; // in the air, and in the walls

    gun.load = () => {
        const mine = you.gun;
        if (!mine || gun.loading || you.hidden) return;
        if (mine.loaded) return note('It is loaded. Click to shoot.');
        if (!mine.darts) return note('There are no darts left.');
        gun.loading = LOAD;
        sound.gun('load');
    };

    /* How far away somebody is on this line, or Infinity */
    const meets = (from, way, one) => {
        if (!one.headAt || !one.hipsAt || !maze.sees(from[0], from[2], one.x, one.z)) return Infinity;
        let best = Infinity;
        for (let i = 0; i <= 6; i++) {
            const to = one.hipsAt.map((v, k) => v + (one.headAt[k] - v) * i / 6 - from[k]);
            const far = to[0] * way[0] + to[1] * way[1] + to[2] * way[2];
            if (far > 0.2 && Math.hypot(...to.map((v, k) => v - way[k] * far)) < 0.38 + far * 0.03) best = Math.min(best, far);
        }
        return best;
    };
    gun.shoot = () => {
        const mine = you.gun;
        if (!mine || gun.loading || gun.kick > 0.45 || you.hidden) return;
        if (!mine.loaded) { sound.gun('click'); return note(mine.darts ? 'Load it first. Press R.' : 'There are no darts left.'); }
        mine.loaded--;
        gun.kick = 1;
        sound.gun('shot');
        const from = [...you.eye];
        const way = [...you.ahead];
        let wall = 0;
        for (; wall < 26; wall += 0.12) { const [x, y, z] = from.map((v, k) => v + way[k] * (wall + 0.12)); if (y < 0.02 || y > HIGH - 0.02 || !maze.sees(from[0], from[2], x, z)) break; }
        const there = ghost && !['away', 'vanish', 'attack'].includes(ghost.state) && nurse.gone < 0.6;
        const [far, hits] = [there ? nurse : null, ...(visits?.targets() ?? [])].filter(Boolean).map((one) => [meets(from, way, one), one]).filter(([far]) => far < 26).sort((a, b) => a[0] - b[0])[0] ?? [wall, null]; // who is hit: the nearest
        darts.push({ from, way, far, time: 0, hits, dream: !hits && mind.seen && fake.gone < 0.6 && meets(from, way, fake) < 26 });
    };

    /* Every frame */
    gun.live = (s, { frozen, light }) => {
        const mine = you.gun;
        gun.kick = Math.max(0, gun.kick - s * 2.6);
        if (gun.loading) {
            gun.loading = Math.max(0, gun.loading - s);
            if (!gun.loading) { [mine.loaded, mine.darts] = [mine.darts, 0]; gun.done = true; note(`Loaded. Click to shoot. One dart stops her for ${STUN} seconds.`, 4200); }
        }
        // It comes up when you load it, and goes down when it is empty
        const ready = mine && !frozen && !you.hidden && (gun.loading || mine.loaded || gun.kick > 0);
        gun.up += ((ready ? 1 : 0) - gun.up) * (1 - Math.exp(-s * (ready ? 9 : 5)));

        gun.things = [];
        for (const dart of darts) {
            dart.time += s;
            const far = dart.time * FAST;
            if (far >= dart.far && !dart.there) {
                dart.there = true;
                const at = dart.from.map((v, k) => v + dart.way[k] * dart.far);
                if (dart.hits && (dart.hits === nurse ? ghost.stun(STUN) : visits.stun(dart.hits, STUN))) { sound.gun('hit', at); note(dart.hits === nurse ? 'She is down. RUN.' : 'That one is down. RUN.', 2600); }
                else { sound.gun('wall', at); if (dart.dream) note('It went right through her.'); }
            }
            const at = dart.hits && dart.there ? [dart.hits.hipsAt[0], dart.hits.hipsAt[1] + 0.14, dart.hits.hipsAt[2]] : dart.from.map((v, k) => v + dart.way[k] * Math.max(0.3, Math.min(far, dart.far) - 0.05) - (k === 1 ? 0.05 * (1 - Math.min(1, far / dart.far)) : 0));
            gun.things.push({ what: 'dart', home: aimed(at, dart.way), light: 0.6, high: at[1], loose: true });
        }
        darts = darts.filter((dart) => !(dart.hits && dart.there && dart.time > STUN));
        gun.flash = null;
        gun.busy = gun.loading ? Math.sin(Math.min(1, (LOAD - gun.loading) / LOAD) * Math.PI) : 0;
        if (gun.up > 0.02) { // in your hand, small and close, so that it never goes into a wall
            const [right, up] = aim(you.ahead);
            const { busy } = gun;
            const swing = Math.sin(you.gait * Math.PI * 2) * 0.004;
            const [x, y, z] = [0.078 + swing - busy * 0.03, -0.068 - (1 - gun.up) * 0.14 - busy * 0.012 + Math.abs(swing) + you.bob * 0.12, 0.175 - gun.kick ** 3 * 0.035];
            const at = you.eye.map((v, k) => v + right[k] * x + up[k] * y + you.ahead[k] * z);
            const to = you.ahead.map((v, k) => v + up[k] * (gun.kick ** 3 * 0.35 + busy * 0.55 - (1 - gun.up) * 0.6) - right[k] * (0.05 + busy * 0.5));
            const home = aimed(at, to, 0.46);
            gun.things.push({ what: 'pistol', home, light: 0.12 + light * 0.4, held: true, loose: true });
            const fire = Math.max(0, (gun.kick - 0.8) / 0.2); // for a split second
            if (fire > 0) {
                const mouth = [0, 1, 2].map((k) => home[12 + k] + home[4 + k] * MOUTH[0] + home[8 + k] * MOUTH[1]);
                gun.flash = [...mouth.map((v, k) => v + you.ahead[k] * 0.25), fire];
                gun.things.push({ what: 'shot', home: aimed(mouth, to, 0.02 + 0.022 * fire), light: 1, held: true, loose: true, gone: 0.001 });
            }
        }
    };
    return gun;
}
