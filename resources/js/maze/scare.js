/* The moments when somebody is right in your face. Five of them:
   grab: she got you, but you live. death: she got you, and after it you fall (fall.js). In both she screams, stabs you twice, bites your
   neck, and is off at once. Whenever she screams her face splits lengthwise (maw.js). drop: she waits in a hole in the ceiling, and
   falls out of it with her head down when you walk under it. First everything goes black and quiet for a moment. That makes the rest worse.
   left: your mind does this one, and it does not hurt. When it is weak, your head turns to the left by itself, and her face is there.
   kid: one of the children got you. First you see its face, very close, like on an old video tape. Then that flies open like a flower, and a worse one is in it.
   Each of them has its own way to your face (COMES). In the maze every second time that she or a child gets you ends at the start, in the library every mistake does (back.js). */

import * as sound from './audio.js';
import { splitAt } from './maw.js';
import { POPS, SHUT } from './petals.js';
import { hush } from './ui.js';
import { rewind } from './voice.js';

const UP = [0, 1, 0];
const mix = (from, to, t) => from + (to - from) * Math.min(Math.max(t, 0), 1);
const KID = { tape: 0.08, dark: 0.24, looks: 0.8, cracks: 0.85, opens: 0.2, bites: 1, ends: 1.75 }; // seconds: when the tape starts, noise, a child, its face cracks and flies open. And from there: the bite, and the end
const BITES = { girl: [KID.bites], boy: [KID.bites], doll: [0.9, 1.14, 1.36] }; // after the face flew open. The doll has a knife.
const stairs = (k, many) => { const n = Math.min(Math.max(k, 0), 1) * many; return (Math.floor(n) + Math.min((n % 1) * 2.4, 1) ** 2) / many; };
/* How each child gets to your face. p: from 0, the first picture of it, to 1, when the face flies open. low: how many metres under your eyes it is.
   side: how far to the side, in radians. off: how much farther away. sink, tilt: your own head. The library uses this too. */
export const COMES = {
    girl: (p) => ({ low: 0.62 * (1 - stairs(p * 1.1, 4)), side: 0, off: 0.1 * (1 - p), sink: null, tilt: 0 }), // she climbs up on you
    boy: (p) => ({ low: 0, side: 0, off: 0, sink: 1.08, tilt: 0.24 * Math.min(1, p * 2) }), // your knees give way, until you are as small as he is
    doll: (p) => ({ low: 0, side: p < 0.32 ? 1.05 : p < 0.62 ? -1.05 : 0, off: p < 0.32 ? 0.35 : p < 0.62 ? 0.18 : 0, sink: null, tilt: 0 }), // she is there, and there, and then in front of you
};
export const JUMPS = [0.32, 0.62]; // when the doll is somewhere else
const BACKWARDS = { girl: 'find', boy: 'still', doll: 'play' }; // what is on the tape
const SCREAMS = { girl: 'late', boy: 'moved', doll: 'laugh' };
const CAUGHT = { girl: 'TOO LATE', boy: 'YOU MOVED', doll: "LET'S PLAY" };
const DARK = { grab: 0.07, death: 0.5, drop: 0.2 }; // seconds of black before it
const STILL = { grab: 0, death: 0.34, drop: 0 }; // how long she only looks at you
const LOUD = { grab: 2.75, death: 2.9, drop: 1.55 };
const SPLITS = 0.26; // seconds after her scream her face cracks. A quarter of a second later it is open.
// Counted from her scream:
const STABS = [1.12, 1.48];
const BITE = 1.95;
const LEFT = { weak: 45, turn: 0.5, face: 1.05, gone: 0.16, first: [3, 9], again: [75, 130] }; // weak: how much sanity. The rest are seconds.
const plus = (at, ...more) => more.reduce((sum, [way, far]) => sum.map((v, i) => v + way[i] * far), at);

/* game: maze, you, mind. bodies: nurse, and fake (her second body, for the hole). calm(): whether you asked for less flashing. */
export function makeScare({ maze, you, mind, mode }, { nurse, fake, calm }) {
    const scare = { kind: null, time: 0, black: 0, zoom: 1, torch: 1, above: false, face: null };
    let [body, way, last, high, near, over] = [nurse, [0, 1], 0, 0, 0, 0];

    /* Her face, some time after her scream. All that one hears of it, too. */
    function splits(since, s) {
        for (const [at, gain] of [[0, 0.8], [0.08, 0.95], [0.16, 1.1]]) if (since >= SPLITS + at && since - s < SPLITS + at) { sound.plate(false, gain); mind.tear = Math.max(mind.tear, 0.4); }
        if (since >= SPLITS + 0.24 && since - s < SPLITS + 0.24) { sound.spread(false); you.shake = Math.max(you.shake, calm() ? 0.3 : 0.9); }
        return splitAt(since - SPLITS, calm());
    }

    /* Your head turns to the left, and there she is */
    let from = 0;
    let soon = null; // seconds until it happens
    const between = ([low, high]) => low + Math.random() * (high - low);
    scare.lefts = (s, quiet) => {
        if (you.sanity >= LEFT.weak) { if (soon !== null) soon = Math.max(soon, 12); return false; } // pills help, but it is not over
        soon ??= between(LEFT.first);
        soon -= s;
        if (soon > 0 || !quiet || scare.kind || you.hidden || you.frozen) return false;
        const [x, z] = [you.x + Math.cos(you.turn) * 0.75, you.z - Math.sin(you.turn) * 0.75];
        const spot = maze.push(x, z, 0.2);
        if (!maze.sees(you.x, you.z, x, z) || Math.hypot(spot[0] - x, spot[1] - z) > 0.12) return false; // no room for her there
        soon = between(LEFT.again) * (0.6 + 0.4 * you.sanity / LEFT.weak);
        return true;
    };
    function turnsLeft(s) {
        const before = scare.time;
        const t = scare.time += s;
        const { turn, face, gone } = LEFT;
        const k = Math.min(1, t / turn);
        const look = from + Math.PI / 2 * k * k * (3 - 2 * k);
        const there = [Math.sin(from + Math.PI / 2), Math.cos(from + Math.PI / 2)];
        const loud = t >= turn;
        if (before < turn && loud) { sound.scare(0.7); you.shake = 0.8; mind.tear = 0.7; }
        const split = splits(t - turn, s);
        const far = mix(0.72, 0.43, (t - turn) * 6) + 0.05 * split;
        const jolt = loud ? 0.007 : 0;
        const fresh = !last;
        last = 1;
        const spot = [you.x + there[0] * far + (Math.random() - 0.5) * jolt, you.z + there[1] * far + (Math.random() - 0.5) * jolt];
        Object.assign(body, { cling: 0, climb: 0, fly: 0, low: 0, limp: 0 });
        if (fresh) body.put(...spot);
        Object.assign(body, { x: spot[0], z: spot[1], turn: Math.atan2(-there[0], -there[1]), speed: 0, gone: 0, rear: 1, reach: loud ? 1 : 0.2, spread: 1, jaw: loud ? 2.3 + 0.4 * Math.sin(t * 47) : 0.15, look: you.eye, split });
        if (body.headAt && !fresh) high = Math.min(Math.max(high - (body.headAt[1] - you.eye[1] + 0.03) * (1 - Math.exp(-s * 26)), -1.6), 1);
        body.lift = high;
        scare.face = k > 0.5 && body.headAt && !fresh ? body.headAt : null;
        you.forced = { at: loud && body.headAt ? body.headAt : [you.eye[0] + Math.sin(look), you.eye[1], you.eye[2] + Math.cos(look)], left: 0.15 };
        scare.black = t > turn + face ? 1 : 0;
        scare.torch = loud ? 1.05 : 0.75;
        scare.zoom = loud ? mix(1.08, 0.86, (t - turn) * 5) : 1;
        if (t < turn + face + gone) return null;
        Object.assign(scare, { kind: null, black: 0, zoom: 1, torch: 1, face: null });
        Object.assign(body, { spread: 0, lift: 0, reach: 0, rear: 0, gone: 1, split: 0 });
        Object.assign(you, { frozen: false, forced: null });
        mind.tear = 1;
        return 'over';
    }

    /* The child is lifted to your eyes. You see it like on an old tape. It twitches, its face cracks, plate after plate, and then all of it flies open. */
    let kid = null;
    let kick = 0; // a plate has just cracked
    let snaps = 0;
    function shifts(s) {
        const before = scare.time;
        const t = scare.time += s;
        const first = (moment) => before < moment && t >= moment;
        const turns = KID.dark + KID.looks;
        const loud = turns + KID.cracks;
        const end = loud + KID.ends;
        const steel = kid.who === 'doll';
        if (first(KID.tape)) sound.tape('in', end - KID.tape);
        if (first(KID.dark)) { sound.crack([you.eye[0] + way[0] * 0.5, 1.5, you.eye[2] + way[1] * 0.5]); rewind(BACKWARDS[kid.who], { back: true, rate: 0.82, gain: 0.55, rough: 2, to: sound.taped() }); }
        POPS.forEach((open) => { if (first(turns + KID.cracks * open / SHUT)) { sound.plate(steel, 0.75 + 0.5 * open / SHUT); kick = 1; mind.tear = Math.max(mind.tear, 0.4); you.shake = Math.max(you.shake, 0.25); if (kid.jerk) kid.jerk.wait = 0; } });
        if (first(loud)) { sound.spread(steel); sound.scare(0.8, true); rewind(SCREAMS[kid.who], { rate: 0.62, gain: 1.5, rough: 9, to: sound.taped() }); you.shake = 1; mind.tear = 0.8; kick = 1; }
        BITES[kid.who].forEach((at, i, all) => { if (first(loud + at)) { if (steel) sound.stab(); else sound.bite(); if (!i) sound.hurt(); you.shake = 1; scare.gore = (i + 1) / all.length; kick = 1; } });
        const p = Math.min(Math.max((t - KID.dark) / (loud - KID.dark), 0), 1);
        const { low, side, off, sink, tilt } = COMES[kid.who](p);
        const goes = [way[0] * Math.cos(side) + way[1] * Math.sin(side), way[1] * Math.cos(side) - way[0] * Math.sin(side)];
        if (steel) for (const at of JUMPS) if (first(KID.dark + at * (loud - KID.dark))) { sound.child('patter', kid.headAt, false, true); sound.snap(true, 1.2); kick = 1; }
        Object.assign(you, { sink, tilt });
        if (first(end)) sound.tape('out');
        kick = Math.max(0, kick - s * 6);
        const k = Math.min(Math.max((t - loud) / KID.opens, 0), 1);
        const since = t - loud;
        const bites = Math.max(0, ...BITES[kid.who].map((at) => 1 - Math.abs(since - at) / (steel ? 0.11 : 0.17)));
        const still = calm() ? 0.35 : 1;
        // First you see all of it. Then it comes for you.
        const far = mix(mix(0.6, 0.45, (t - KID.dark) / (loud - KID.dark)), mix(0.45, 0.35, (since - KID.bites + 0.25) * 4), since * 9) - 0.09 * bites - 0.02 * kick + off;
        const jolt = (since > 0 ? 0.008 : 0.003 + 0.008 * kick) * still;
        const skips = !calm() && since > 0.25 && (t * 2.3) % 1 < 0.12; // the tape hangs for a moment
        if (!skips) {
            const [x, z] = maze.push(you.x + goes[0] * far, you.z + goes[1] * far, 0.05);
            Object.assign(kid, {
                x: x + (Math.random() - 0.5) * jolt, z: z + (Math.random() - 0.5) * jolt, turn: Math.atan2(-goes[0], -goes[1]), gone: 0, speed: 0, lies: 0, look: you.eye, smooth: true,
                evil: t < turns ? 0 : t < loud ? SHUT * (t - turns) / KID.cracks : SHUT + (1 - SHUT) * k,
                twitch: (t < turns ? mix(0.12, 0.45, (t - KID.dark) / KID.looks) : t < loud ? mix(0.5, 0.8, (t - turns) / KID.cracks) : since < 0.3 ? 0.35 : 1) * still, // while it opens you should see it well
                big: 1 + 0.16 * k + 0.04 * (since > 0 ? Math.sin(t * 43) : 0), shiver: (since > 0 ? 0.035 : 0.05 * kick) * still, reach: since > 0 && !steel ? Math.min(0.55, since * 8) : 0,
                knife: steel ? (since > 0 ? Math.min(1, since * 5) * (1 - 0.7 * bites) : 0.5) : 0,
            });
            kid.pose(s);
        }
        if (kid.jerk && kid.jerk.hits !== snaps) { snaps = kid.jerk.hits; if (t > KID.dark) sound.snap(steel, 0.35 + 0.5 * kid.twitch); }
        const want = kid.lift + you.eye[1] - 0.025 - 0.05 * k - low - kid.headAt[1]; // to the height of your eyes. Not with every twitch: you should see those.
        kid.lift = Math.min(Math.max(t < KID.dark ? want : kid.lift + (want - kid.lift) * (1 - Math.exp(-s * 9)), -0.4), 1.4);
        kid.home();
        scare.face = kid.headAt;
        scare.from = t < KID.dark ? kid.headAt.slice() : scare.from.map((v, i) => v + (kid.headAt[i] - v) * (1 - Math.exp(-s * (steel ? 24 : 10))));
        you.forced = { at: [scare.from[0], scare.from[1] - (kid.who === 'girl' ? 0.045 : 0.02) * k, scare.from[2]], left: 0.15 }; // her jaw hangs very low
        // What the tape does. snow: nothing but noise, at the start, when it flies open, and at the end
        scare.tape = t < KID.tape ? 0 : Math.min(1, (since > 0 ? 0.78 : t < turns ? 0.5 : mix(0.5, 0.72, (t - turns) / KID.cracks)) + 0.4 * kick);
        const cut = t > KID.tape && t < KID.dark + 0.06 || t > end;
        scare.snow = calm() ? 0 : cut ? 1 : since > 0 && since < 0.07 ? 0.75 : kick > 0.75 ? 0.3 : 0;
        scare.black = t < KID.tape || (calm() && (t < KID.dark || t > end)) ? 1 : 0;
        scare.words = since > 0 ? CAUGHT[kid.who] : t < turns ? 'PLAY' : 'TRACKING';
        scare.torch = t < KID.dark ? 0 : t > turns && since < 0 && !calm() ? 0.7 + 0.3 * Math.sin(t * 70) * kick : since > 0 ? 1 : 0.75;
        scare.zoom = since > 0 ? mix(1.06, mix(0.94, 0.8, (since - KID.bites + 0.25) * 4), since * 5) + (calm() ? 0 : 0.016 * Math.sin(t * 53)) : mix(1, 0.86, (t - KID.dark) / (loud - KID.dark));
        if (since > 0) you.shake = Math.max(you.shake, 0.22);
        if (t < end + 0.2) return null;
        Object.assign(scare, { kind: null, black: 0, zoom: 1, torch: 1, face: null, tape: 0, snow: 0 });
        Object.assign(you, { frozen: false, forced: null, sink: null, tilt: 0 });
        kid.smooth = false;
        kid.put(-50, -50);
        return 'over';
    }

    scare.start = (kind, who = null) => {
        const { trap } = maze;
        if (kind === 'kid') {
            kid = who;
            const [dx, dz] = [kid.x - you.x, kid.z - you.z];
            const long = Math.hypot(dx, dz);
            way = long > 0.2 && long < 3 && maze.sees(you.x, you.z, kid.x, kid.z) ? [dx / long, dz / long] : [Math.sin(you.turn), Math.cos(you.turn)];
            Object.assign(scare, { kind, who: kid.who, time: 0, black: 1, zoom: 1, torch: 0, face: null, above: false, gore: 0, knife: null });
            kid.lift = 0.55;
            [kick, snaps] = [0, kid.jerk?.hits ?? 0];
            mind.seen = null;
            hush();
            you.frozen = true;
            you.speed = [0, 0];
            sound.gasp(KID.dark);
            return;
        }
        if (kind === 'left') {
            Object.assign(scare, { kind, time: 0, black: 0, zoom: 1, torch: 0.75, face: null, above: false, gore: 0, knife: null });
            [body, from, last, high] = [fake, you.turn, 0, 0];
            mind.seen = null;
            hush();
            you.frozen = true;
            you.speed = [0, 0];
            sound.gasp(LEFT.turn);
            sound.crack([you.eye[0] + Math.cos(from) * 0.6, 1.5, you.eye[2] - Math.sin(from) * 0.6]);
            return;
        }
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
        if (kind === 'left') return turnsLeft(s);
        if (kind === 'kid') return shifts(s);
        const before = scare.time;
        const t = scare.time += s;
        const [dark, loud] = [DARK[kind], DARK[kind] + STILL[kind]];
        const end = loud + LOUD[kind];
        const first = (moment) => before < moment && t >= moment;
        const wild = t >= loud && t < end;
        const since = kind === 'drop' ? -1 : t - loud; // since her scream
        const bites = since > BITE - 0.14;
        if (first(dark) && STILL[kind]) sound.crack([you.eye[0] + way[0] * 0.5, 1.6, you.eye[2] + way[1] * 0.5]);
        if (first(loud)) {
            sound.scare(kind === 'grab' ? 0.75 : 1);
            you.shake = 1;
            mind.tear = 1;
        }
        // The blade, and her teeth
        for (const at of STABS) if (since >= at && since - s < at) { sound.stab(); if (at === STABS[0]) sound.hurt(); Object.assign(you, { shake: 1, sink: at === STABS[0] ? 1.36 : 1.22 }); mind.tear = 0.4; scare.gore = Math.min(1, scare.gore + 0.42); }
        if (since >= BITE && since - s < BITE) { sound.bite(); sound.hurt(); you.shake = 0.8; scare.gore = 1; }
        const split = splits(t - loud, s);
        // Where she is: at the height of your eyes, and closer and closer
        const far = 0.1 * split * (bites ? 0 : 1) + (kind === 'death' && since < STABS[0] - 0.3 ? mix(0.6, 0.33, since * 5) : mix(kind === 'death' ? 0.33 : 0.75, 0.46, (since > STABS[0] - 0.3 && kind === 'death' ? since - STABS[0] + 0.3 : t - loud) * 7));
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
            jaw: t < loud ? 0.12 : 2.35 + 0.45 * Math.sin(t * 47), look: you.eye, split,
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
        Object.assign(body, { spread: 0, hands: null, split: 0 });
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
