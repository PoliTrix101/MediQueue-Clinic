/* The moments when she is right in your face. Three of them:
   grab: she got you, but you live. death: she got you, and this is the last thing you see. In both she screams, stabs you twice, bites your
   neck, and is off at once. drop: she waits in a hole in the ceiling, and
   falls out of it with her head down when you walk under it. First everything goes black and quiet for a moment. That makes the rest worse. */

import * as sound from './audio.js';
import { hush } from './ui.js';

const UP = [0, 1, 0];
const mix = (from, to, t) => from + (to - from) * Math.min(Math.max(t, 0), 1);
const DARK = { grab: 0.07, death: 0.5, drop: 0.2 }; // seconds of black before it
const STILL = { grab: 0, death: 0.34, drop: 0 }; // how long she only looks at you
const LOUD = { grab: 2.3, death: 2.45, drop: 1.3 };
// Counted from her scream:
const STABS = [0.66, 1.02];
const BITE = 1.5;
const FALL = 2.3; // after a death: how long you lie there and see her go
const plus = (at, ...more) => more.reduce((sum, [way, far]) => sum.map((v, i) => v + way[i] * far), at);

/* game: maze, you, mind. bodies: nurse, and fake (her second body, for the hole). calm(): whether you asked for less flashing. */
export function makeScare({ maze, you, mind, mode }, { nurse, fake, calm }) {
    const scare = { kind: null, time: 0, black: 0, zoom: 1, torch: 1, above: false, face: null };
    let [body, way, last, high, near, over] = [nurse, [0, 1], 0, 0, 0, 0];

    scare.start = (kind) => {
        const { trap } = maze;
        body = kind === 'drop' ? fake : nurse;
        way = [Math.sin(you.turn), Math.cos(you.turn)];
        if (kind === 'drop') { // she comes out of the hole
            const far = Math.hypot(trap.x - you.x, trap.z - you.z);
            if (far > 0.35) way = [(trap.x - you.x) / far, (trap.z - you.z) / far];
            mind.seen = null;
        } else { const far = Math.hypot(nurse.x - you.x, nurse.z - you.z); if (far > 0.2) way = [(nurse.x - you.x) / far, (nurse.z - you.z) / far]; }
        Object.assign(scare, { kind, time: 0, black: 1, zoom: 1, torch: 0, face: null, above: kind === 'drop', gore: 0, knife: null });
        [near, over] = [0, 0];
        [last, high] = [0, kind === 'drop' ? -1.5 : 0];
        hush(); // no words over her face
        you.frozen = true;
        you.speed = [0, 0];
        if (kind !== 'grab') { sound.gasp(DARK[kind]); sound.crack([you.eye[0] + way[0], scare.above ? 2.6 : 1, you.eye[2] + way[1]]); }
    };

    /* Every frame. Returns 'over' when it is. */
    scare.live = (s) => {
        const { kind } = scare;
        if (!kind) return null;
        const before = scare.time;
        const t = scare.time += s;
        const [dark, loud] = [DARK[kind], DARK[kind] + STILL[kind]];
        const end = loud + LOUD[kind];
        const first = (moment) => before < moment && t >= moment;
        const wild = t >= loud && t < end;
        const since = kind === 'drop' ? -1 : t - loud; // since her scream
        const bites = since > BITE - 0.14;
        if (kind === 'death' && t >= end) return fall(t - end, first(end));
        if (first(dark) && STILL[kind]) sound.crack([you.eye[0] + way[0] * 0.5, 1.6, you.eye[2] + way[1] * 0.5]);
        if (first(loud)) {
            sound.scare(kind === 'grab' ? 0.75 : 1);
            you.shake = 1;
            mind.tear = 1;
        }
        // The blade, and her teeth
        for (const at of STABS) if (since >= at && since - s < at) { sound.stab(); if (at === STABS[0]) sound.hurt(); Object.assign(you, { shake: 1, sink: at === STABS[0] ? 1.36 : 1.22 }); mind.tear = 0.4; scare.gore = Math.min(1, scare.gore + 0.42); }
        if (since >= BITE && since - s < BITE) { sound.bite(); sound.hurt(); you.shake = 0.8; scare.gore = 1; }
        // Where she is: at the height of your eyes, and closer and closer
        const far = kind === 'death' && since < STABS[0] - 0.3 ? mix(0.6, 0.33, since * 5) : mix(kind === 'death' ? 0.33 : 0.75, 0.46, (since > STABS[0] - 0.3 && kind === 'death' ? since - STABS[0] + 0.3 : t - loud) * 7);
        const left = [way[1], 0, -way[0]]; // your left
        const front = [way[0], 0, way[1]];
        const [x, z] = maze.push(you.x + way[0] * (far + near) + left[0] * over, you.z + way[1] * (far + near) + left[2] * over, 0.05);
        const jolt = !wild ? 0.002 : since > 0.4 ? 0.006 : 0.014;
        const fresh = !last;
        last = 1;
        Object.assign(body, { cling: scare.above ? 2 : 0, climb: scare.above ? 2 : 0 });
        if (fresh) body.put(x, z);
        Object.assign(body, {
            x: x + (Math.random() - 0.5) * jolt, z: z + (Math.random() - 0.5) * jolt, turn: Math.atan2(-way[0], -way[1]), speed: 0, gone: 0, rear: 1, reach: t < loud ? 0.25 : 1, spread: 1,
            jaw: t < loud ? 0.12 : 2.35 + 0.45 * Math.sin(t * 47), look: you.eye,
        });
        if (body.headAt && !fresh) { // her height is put right with every picture
            const off = (body.headAt[1] - you.eye[1] - (scare.above ? 0.02 : bites ? -0.085 : -0.03)) * (scare.above ? 1 : -1);
            if (bites) { // her head goes past yours, to the left side of your neck
                const now = body.headAt.map((v, i) => v - you.eye[i]);
                const quick = 1 - Math.exp(-s * 22);
                near = Math.max(-0.5, near + (0.2 - now[0] * way[0] - now[2] * way[1]) * quick);
                over = Math.min(0.4, over + (0.165 - now[0] * left[0] - now[2] * left[2]) * quick);
            }
            const leaves = kind === 'drop' && t > end - 0.2;
            high += leaves ? -s * 11 : off * (1 - Math.exp(-s * (t < dark ? 4 : 26)));
            high = Math.min(Math.max(high, -1.6), 1);
        }
        if (kind === 'drop' && t < dark) high = -1.5;
        body.lift = high;
        const at = body.headAt && !(kind === 'drop' && t < dark) ? body.headAt : [x, you.eye[1], z];
        you.forced = { at: kind === 'drop' && t > end - 0.2 ? [x, you.eye[1] + 0.3, z] : at, left: 0.15 };
        if (since > STABS[0] - 0.34) {
            const chest = plus(you.eye, [front, 0.1], [UP, -0.44]);
            const blow = Math.max(...STABS.map((one) => 1 - Math.abs(since - one - 0.06) / 0.17)); // 1: it is in you
            const high_ = plus(you.eye, [front, 0.3], [left, -0.21], [UP, 0.17]);
            const low = plus(you.eye, [front, 0.24], [left, -0.09], [UP, -0.27]);
            const deep = Math.min(Math.max(blow * 1.5, 0), 1);
            const hand = bites ? plus(you.eye, [front, 0.3], [left, -0.2], [UP, -0.36]) : high_.map((v, i) => v + (low[i] - v) * deep * deep);
            body.hands = [plus(you.eye, [front, 0.16], [left, 0.24], [UP, -0.24]), hand]; // the other hand holds you
            if (body.palm) scare.knife = { at: body.palm, way: plus(chest, [body.palm, -1]) };
            if (blow > 0 && !bites) you.forced.at = plus(you.eye, [front, 0.42], [left, -0.05], [UP, -0.3 * Math.min(1, blow * 2)]); // you look down at it
            if (bites) {
                body.look = plus(you.eye, [front, -0.4], [left, -0.42], [UP, -0.06]);
                body.jaw = since < BITE ? 2.7 : 0.75 + 0.55 * Math.sin(t * 24);
                you.forced.at = plus(you.eye, [front, 0.6], [left, 0.3], [UP, 0.02]);
                you.tilt = -0.36;
                you.sink = 1.12;
            }
        }
        scare.face = body.headAt && !fresh ? body.headAt : null;
        // What the light does
        const flash = !calm() && wild && t > loud + 0.3 && (since < 0 || since < 0.5) && Math.sin(t * 61) > 0.72;
        scare.black = t < dark || t > end ? 1 : flash ? 0.75 : 0;
        scare.torch = t < dark ? 0 : t < loud ? 0.5 : 1.05;
        scare.zoom = wild ? mix(1.12, kind === 'death' ? 0.74 : 0.86, (t - loud) * 4) + (calm() ? 0 : 0.03 * Math.sin(t * 53)) : 1;
        if (wild) you.shake = Math.max(you.shake, since > 0.5 ? 0.22 : 0.4);
        if (since > 0.45) scare.zoom = mix(0.9, 1, (since - 0.45) * 3);
        if (t < end) return null;
        // It is over
        Object.assign(scare, { kind: null, black: 0, zoom: 1, torch: 1, face: null, knife: null });
        Object.assign(body, { spread: 0, hands: null });
        Object.assign(you, { frozen: false, forced: null, sink: null, tilt: 0 });
        if (kind === 'grab') { sound.crack(nurse.headAt); return 'free'; }
        Object.assign(body, { lift: 0, reach: 0, rear: 0 });
        if (kind === 'drop') {
            Object.assign(body, { gone: 1, cling: 0, climb: 0 });
            you.sanity = Math.max(0, you.sanity - 12 * mode.drain);
            mind.black = 1.6;
        }
        return 'over';
    };

    /* You fall down, and the last thing you see is how she crawls away */
    function fall(t, began) {
        if (began) { Object.assign(nurse, { spread: 0, hands: null }); Object.assign(scare, { face: null, knife: null, zoom: 1, black: 0 }); sound.crack(nurse.headAt); }
        const away = Math.hypot(nurse.x - you.x, nurse.z - you.z);
        Object.assign(you, { sink: 0.2, tilt: -1.2, forced: { at: away < 14 && nurse.headAt ? [you.eye[0] + way[0] * 0.8 + (nurse.x - you.x) * 0.6, 0.32, you.eye[2] + way[1] * 0.8 + (nurse.z - you.z) * 0.6] : you.eye.map((v, i) => v + you.ahead[i]), left: 0.15 } });
        if (first_(t, 0.42)) { you.shake = 0.8; sound.thud(); }
        scare.torch = 0.8;
        scare.black = mix(0, 1, (t - FALL + 0.9) / 0.8);
        if (began) return 'free';
        if (t < FALL) return null;
        Object.assign(scare, { kind: null, black: 0, zoom: 1, torch: 1 });
        Object.assign(you, { sink: null, tilt: 0, forced: null });
        return 'over';
    }
    let felt = 0;
    const first_ = (t, moment) => { const now = felt < moment && t >= moment; felt = t; return now; };

    /* You are under the hole, or nearly */
    scare.under = () => {
        const { trap } = maze;
        if (!trap || scare.kind || you.hidden) return false;
        const [dx, dz] = [trap.x - you.x, trap.z - you.z];
        const far = Math.hypot(dx, dz);
        return far < 0.55 || (far < 1.15 && (dx * you.ahead[0] + dz * you.ahead[2]) / far > 0.45);
    };
    return scare;
}
