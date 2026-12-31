/* The tranq gun. It is in the locked chest (chest.js), with three bullets. Ten more lie in the maze, and each of them is there only once.
   It takes three at a time, and it must be loaded before you can use it. A bullet in her puts her down for three seconds, and it works on the three children too.
   One in her head puts her down for ten. Then she screams, and that stays in your head for a while (shock in main.js). It does nothing to what is only in your head.
   In here a bullet is called a dart, because that is what it looks like. */

import { HIGH } from './maze.js';
import { aim, aimed } from './engine.js';
import * as sound from './audio.js';

export const DARTS = 3; // that come with it, and that it takes at a time
export const STUN = 3; // seconds
export const HEAD = 10; // seconds, when it is in her head
const LOAD = 1.6; // seconds
const FAST = 42; // metres a second
const MOUTH = [0.0345, 0.185]; // of the gun in your hand: how high, and how far in front

/* you.gun: { loaded, darts } or null. darts: what is not loaded yet. note: says something. */
export function makeGun({ maze, you, ghost, mind, visits }, { nurse, fake, note }) {
    const gun = { loading: 0, up: 0, kick: 0, busy: 0, flash: null, things: [] }; // flash: where the fire is, and how bright
    let darts = []; // in the air, and in the walls

    gun.load = () => {
        const mine = you.gun;
        if (!mine || gun.loading || you.hidden) return;
        if (mine.loaded >= DARTS) return note('It is loaded. Click to shoot.');
        if (!mine.darts) return note(mine.loaded ? 'You have no other bullets. Click to shoot.' : 'You have no bullets left. Look for more in the maze.');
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
    /* It goes into the head, and not only close to it. From far away that is a little easier than it looks. */
    const inHead = (from, way, one) => {
        const to = one.headAt.map((v, k) => v - from[k]);
        const far = to[0] * way[0] + to[1] * way[1] + to[2] * way[2];
        return Math.hypot(...to.map((v, k) => v - way[k] * far)) < 0.17 + far * 0.012;
    };
    gun.shoot = () => {
        const mine = you.gun;
        if (!mine || gun.loading || gun.kick > 0.45 || you.hidden) return;
        if (!mine.loaded) { sound.gun('click'); return note(mine.darts ? 'Load it first. Press R.' : 'You have no bullets left. Look for more in the maze.'); }
        mine.loaded--;
        gun.kick = 1;
        sound.gun('shot');
        const from = [...you.eye];
        const way = [...you.ahead];
        let wall = 0;
        for (; wall < 26; wall += 0.12) { const [x, y, z] = from.map((v, k) => v + way[k] * (wall + 0.12)); if (y < 0.02 || y > HIGH - 0.02 || !maze.sees(from[0], from[2], x, z)) break; }
        const there = ghost && !['away', 'vanish', 'attack'].includes(ghost.state) && nurse.gone < 0.6;
        const [far, hits] = [there ? nurse : null, ...(visits?.targets() ?? [])].filter(Boolean).map((one) => [meets(from, way, one), one]).filter(([far]) => far < 26).sort((a, b) => a[0] - b[0])[0] ?? [wall, null]; // who is hit: the nearest
        const head = hits === nurse && inHead(from, way, nurse);
        darts.push({ from, way, far, time: 0, hits, head, long: head ? HEAD : STUN, dream: !hits && mind.seen && fake.gone < 0.6 && meets(from, way, fake) < 26 });
    };

    /* Every frame */
    gun.live = (s, { frozen, light }) => {
        const mine = you.gun;
        gun.kick = Math.max(0, gun.kick - s * 2.6);
        if (gun.loading) {
            gun.loading = Math.max(0, gun.loading - s);
            if (!gun.loading) {
                const more = Math.min(DARTS - mine.loaded, mine.darts);
                Object.assign(mine, { loaded: mine.loaded + more, darts: mine.darts - more });
                gun.done = true;
                note(`Loaded. Click to shoot. ${STUN} seconds, or ${HEAD} in the head.`, 4200);
            }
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
                if (dart.hits && (dart.hits === nurse ? ghost.stun(dart.long, dart.head) : visits.stun(dart.hits, STUN))) { sound.gun('hit', at); note(dart.head ? `In the head! She is down for ${HEAD} seconds. RUN.` : dart.hits === nurse ? 'She is down. RUN.' : 'That one is down. RUN.', 2600); }
                else { sound.gun('wall', at); if (dart.dream) note('It went right through her.'); }
            }
            const at = dart.head && dart.there ? [dart.hits.headAt[0], dart.hits.headAt[1] + 0.1, dart.hits.headAt[2]] : dart.hits && dart.there ? [dart.hits.hipsAt[0], dart.hits.hipsAt[1] + 0.14, dart.hits.hipsAt[2]] : dart.from.map((v, k) => v + dart.way[k] * Math.max(0.3, Math.min(far, dart.far) - 0.05) - (k === 1 ? 0.05 * (1 - Math.min(1, far / dart.far)) : 0));
            gun.things.push({ what: 'dart', home: aimed(at, dart.way), light: 0.6, high: at[1], loose: true });
        }
        darts = darts.filter((dart) => !(dart.hits && dart.there && dart.time > dart.long));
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
