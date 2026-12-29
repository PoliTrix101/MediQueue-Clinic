/* How the ghosts of the library move: the lights go, it is quiet, and then one of them runs or leaps at you out of the dark. In front of you she stops, and asks.
   While you think she creeps closer in slow motion, and her face opens a little more with every second. Only after a mistake it is all that you see. She is the nurse of the maze (nurse.js), or one of the three children (children.js).
   In low-scare mode she walks up to you, stays farther away, and never screams. */

import { splitAt } from '../maze/maw.js';
import { COMES, JUMPS } from '../maze/scare.js';
import { moveChild, onTape, OPENS, sinceOpen } from './children.js';
import { mix as shuffle, RULES, slowly } from './quiz.js';

const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
const mix = (from, to, t) => from + (to - from) * clamp(t);
const ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const FAR = 11; // metres: where she starts, when there is room for it
const RUN = 6.9; // metres a second
const CREEPS = [0.86, 0.8, 0.72, 0.62, 0.52, 0.42]; // metres to your eyes, after every second of the question
const JAW = [0.25, 0.5, 0.85, 1.25, 1.7, 2.25]; // and how far the mouth of the nurse is open. At 0.3 it is that of a person.
const SPLIT = [0, 0.04, 0.09, 0.15, 0.22, 0.3]; // her face splits lengthwise. So far it is open then, and after a mistake it flies open.
const CLIMBS = 0.85; // seconds that a child takes to your face after a mistake, in its own way (COMES)
const LEAP = { from: 4.4, crouch: 0.38, fast: 9, high: 1.15 }; // from: how far away she jumps

/* maze, you: of this run. kids: { girl, boy, doll }, as many as are ready. calm(): less flashing. gentle(): low-scare mode.
   sounds: { step, crack, crouch, leap, land }, each with the spot where it is, and those of children.js. */
export function makeHaunt({ maze, you }, { nurse, kids, calm, gentle, sounds }) {
    const haunt = { on: false, lamps: 1, torch: 1, black: 0, zoom: 1, tear: 0, tape: 0, snow: 0, face: null, how: 'run', far: 0, who: 'nurse' };
    let bag = []; // who comes next: everyone once, and then again
    let one = nurse;
    const highs = {}; // how high each of them has to be, so that the eyes meet yours
    let way = [0, 1];
    let [high, fresh, blink, left] = [0, true, 0, 1];
    let [quick, fast, jump, crouch] = [false, 0, null, 0];
    let second = 0; // of the question

    /* How much room there is for her in one direction, in metres */
    function room(turn, most) {
        const [sn, cs] = [Math.sin(turn), Math.cos(turn)];
        let far = 0;
        while (far < most) {
            const [x, z] = [you.x + sn * (far + 0.25), you.z + cs * (far + 0.25)];
            const [px, pz] = maze.push(x, z, 0.24);
            if (!maze.sees(you.x, you.z, x, z) || Math.hypot(px - x, pz - z) > 0.05) break;
            far += 0.25;
        }
        return far;
    }
    /* The way that she comes: a long one, and if there are some, the one that you already look at. Your head turns there while it is dark. */
    function choose() {
        const most = gentle() ? 4.2 : quick ? 6.5 : FAR;
        const all = Array.from({ length: 48 }, (_, i) => { const off = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 24; return { turn: you.turn + off, off: Math.abs(off), far: room(you.turn + off, most) }; });
        const longest = Math.max(...all.map(({ far }) => far));
        const best = all.filter(({ far }) => far > longest * 0.8).sort((a, b) => a.off - b.off)[0];
        way = [Math.sin(best.turn), Math.cos(best.turn)];
        Object.assign(haunt, { far: Math.max(best.far - 0.2, 1.2), how: gentle() ? 'walk' : best.far > 3.4 && Math.random() < 0.5 ? 'leap' : 'run' });
        [fast, jump, crouch] = [0, null, 0];
    }

    haunt.begin = (again = false) => {
        if (!bag.length) { bag = shuffle(['nurse', ...Object.keys(kids)]); if (bag.at(-1) === haunt.who) bag.reverse(); } // not the same one twice
        haunt.who = bag.pop();
        one = kids[haunt.who] ?? nurse;
        haunt.longer = gentle() ? {} : { scare: one === nurse ? 2 : OPENS.all };
        high = highs[haunt.who] ?? (one === nurse ? 0 : 0.55);
        Object.assign(haunt, { on: true, lamps: 1, torch: 1, black: 0, zoom: 1, tear: 0, tape: 0, snow: 0, face: null });
        [fresh, left, quick, second] = [true, 1, again, 0];
        Object.assign(you, { frozen: true, speed: [0, 0] });
    };
    haunt.end = () => {
        highs[haunt.who] = high;
        for (const kid of Object.values(kids)) kid.put(-50, -50);
        Object.assign(haunt, { on: false, lamps: 1, torch: 1, black: 0, zoom: 1, tear: 0, tape: 0, snow: 0, face: null });
        Object.assign(nurse, { gone: 1, lift: 0, reach: 0, rear: 0, spread: 0, low: 0, jaw: 0.2, split: 0 });
        nurse.put(-50, -50);
        Object.assign(you, { frozen: false, forced: null, sink: null, tilt: 0 });
    };

    /* On her way to you. Returns how her body is, and calls visit.here() when she has arrived. */
    function comes(s, visit, goal) {
        const { time: t } = visit;
        const [body, spot] = [{ rear: 0, reach: 0, low: 0, fly: 0, jaw: 0.9, gone: 0 }, [one.x, 0.4, one.z]];
        if (haunt.how === 'walk') { // upright and slow, out of nothing
            fast = 1.5;
            Object.assign(body, { rear: 1, jaw: 0.1, gone: 1 - ease(t / 1.1) });
        } else if (haunt.how === 'leap' && jump) { // in the air
            jump.time += s;
            const k = clamp(jump.time / jump.long);
            [fast, haunt.far] = [0, mix(jump.from, goal, k)];
            Object.assign(body, { rear: mix(0.1, 1, k * 1.3), reach: mix(0.2, 1, k * 3), fly: 4 * jump.high * k * (1 - k), jaw: 2.4 });
            if (k === 1) { sounds.land(spot); you.shake = Math.max(you.shake, calm() ? 0 : 0.7); visit.here(); }
            return body;
        } else if (haunt.how === 'leap' && haunt.far <= LEAP.from) { // she crouches first
            if (!crouch) sounds.crouch(spot);
            crouch += s;
            fast = 0;
            Object.assign(body, { low: ease(crouch / 0.2), jaw: 2 });
            if (crouch >= LEAP.crouch) { jump = { from: haunt.far, time: 0, long: Math.max(0.36, haunt.far / LEAP.fast), high: Math.min(LEAP.high, 0.35 + haunt.far * 0.18) }; sounds.leap(spot); }
            return body;
        } else { // on all fours, faster and faster, and up at the last moment
            fast = mix(3.2, RUN, t / 0.6);
            const up = ease((2.3 - haunt.far) / 1.4);
            Object.assign(body, { rear: up, reach: 0.65 * up, jaw: 0.8 + 1.3 * up });
        }
        haunt.far = Math.max(goal, haunt.far - fast * s);
        if (haunt.far <= goal) { if (haunt.how !== 'walk') { sounds.land(spot); you.shake = Math.max(you.shake, calm() ? 0 : 0.4); } fast = 0; visit.here(); }
        return body;
    }

    /* Every frame. visit: from quiz.js. */
    haunt.live = (s, visit) => {
        const { phase, time: t, long } = visit;
        const [soft, still] = [gentle(), calm()];
        if (phase === 'flicker') { // like a bulb with a bad contact
            blink -= s;
            if (blink < 0) { blink = 0.05 + Math.random() * 0.13; left = still || soft ? 1 : Math.random() < 0.3 + 0.5 * t / long.flicker ? 0.06 : 0.6 + Math.random() * 0.5; }
            haunt.lamps = haunt.torch = still || soft ? mix(1, 0.05, t / long.flicker) : left;
            haunt.black = still || soft ? mix(0, 0.6, t / long.flicker) : 0;
            fresh = true;
            return;
        }
        if (fresh) choose();
        const goal = soft ? 1.15 : CREEPS[0];
        const near = soft ? 1.1 : slowly(CREEPS, visit.left);
        const [dark, coming] = [phase === 'silence', phase === 'chase'];
        let body = { rear: 1, reach: 0.55, low: 0, fly: 0, jaw: 0.3, gone: 0 };
        let split = soft || dark || coming ? 0 : slowly(SPLIT, visit.left);
        let jolt = 0.001;
        let [goes, under] = [way, 0]; // where it is, and how far under your eyes
        if (dark) {
            body.gone = 1;
            Object.assign(haunt, { lamps: 0, torch: 0, black: soft ? 0.8 : 1, zoom: 1, tear: 0 });
        } else if (coming) { // the light is back, and there she is
            body = comes(s, visit, goal);
            const close = ease((2.6 - haunt.far) / 2);
            Object.assign(haunt, { lamps: still || soft ? 0.8 : 0.55 + 0.75 * Math.abs(Math.sin(t * 9) * Math.sin(t * 23)), torch: 1, black: soft ? mix(0.8, 0, t / 0.8) : mix(1, 0, t / 0.12), zoom: soft ? 1 : mix(1, 0.86, close), tear: 0 });
            if (!still && !soft) you.shake = Math.max(you.shake, 0.16 * close);
        } else if (phase === 'show' || phase === 'ask') { // she comes closer while your time runs out, slowly, and something cracks with every second
            const gone = Math.floor(RULES.seconds - visit.left);
            haunt.far = near;
            [body.jaw, body.reach] = soft ? [0.1, 0] : [slowly(JAW, visit.left) + 0.04 * Math.sin(t * 2.1), slowly([0.3, 0.4, 0.5, 0.65, 0.8, 1], visit.left)];
            if (phase === 'ask' && gone > second) { second = gone; if (!soft && one.headAt) sounds.tears(one.headAt, second, haunt.who); }
            Object.assign(haunt, { lamps: 0.12, torch: 1, black: 0, tear: 0, zoom: soft ? 1 : 0.86 });
        } else if (phase === 'right') { // "AWGH!", and nothing but smoke is left
            haunt.far = mix(near, soft ? 1.4 : 1.15, ease(t / 1.1));
            Object.assign(body, { jaw: soft ? 0.5 : mix(2.3, 0.6, t), gone: ease((t - 0.12) / (long.right * 0.72)), reach: 0 });
            split *= 1 - ease(t / 0.16); // it snaps shut
            Object.assign(haunt, { lamps: mix(0.12, 1, (t - 0.5) / 0.9), torch: 1, black: 0, zoom: mix(soft ? 1 : 0.86, 1, t), tear: 0 });
        } else if (phase === 'scare' && one !== nurse && !soft) { // the face of a child: it cracks, and flies open
            const open = sinceOpen(visit);
            const p = clamp((t - OPENS.dark) / CLIMBS);
            const { low: below, side, off, sink, tilt } = COMES[haunt.who](p);
            [under, goes] = [below, [way[0] * Math.cos(side) + way[1] * Math.sin(side), way[1] * Math.cos(side) - way[0] * Math.sin(side)]];
            Object.assign(you, { sink, tilt });
            if (haunt.who === 'doll') for (const at of JUMPS) { const when = OPENS.dark + at * CLIMBS; if (t >= when && t - s < when) { sounds.patter([one.x, 0.05, one.z], true); if (!still) you.shake = 0.7; } }
            haunt.far = open < 0 ? mix(0.62, 0.5, (t - OPENS.dark) / (t - OPENS.dark - open)) : mix(0.72, 0.37, open * 7);
            haunt.far += off;
            Object.assign(haunt, { lamps: 0.12, torch: 1, black: t < OPENS.dark ? 1 : 0, tear: still || open < 0 ? 0 : Math.max(0, 0.8 - open), zoom: open < 0 ? mix(1, 0.9, t) : mix(1.06, 0.88, open * 5) + (still ? 0 : 0.016 * Math.sin(t * 53)) });
            if (!still) you.shake = Math.max(you.shake, open < 0 ? 0.12 : 0.5);
            if (open > 0) jolt = 0.008;
        } else if (phase === 'scare') { // your mistake: for a moment it is black, and then there is only her face
            const now = t - (still || soft ? 0 : 0.16);
            Object.assign(haunt, { lamps: 0.12, torch: 1, black: now < 0 ? 1 : 0 });
            if (soft) [haunt.far, body.jaw, body.reach] = [1.05, 0.3, 0];
            else {
                const since = now - 0.3;
                if (since > 0 && since - s <= 0) sounds.plate(false, 1);
                if (since > 0.24 && since - s <= 0.24) sounds.opens('nurse');
                split = Math.max(split, splitAt(since, still));
                [haunt.far, body.jaw, body.reach, jolt] = [mix(1.1, 0.42, now / 0.13) + 0.08 * split, 2.35 + 0.45 * Math.sin(t * 47), 1, 0.012];
                haunt.zoom = mix(1.12, 0.82, now * 5) + (still ? 0 : 0.02 * Math.sin(t * 53));
                if (!still && now > 0.3 && now < 0.8 && Math.sin(now * 40) > 0.75) haunt.black = 0.7;
                if (!still) you.shake = Math.max(you.shake, 0.5);
                haunt.tear = still ? 0 : Math.max(0, 1 - now * 1.4);
            }
        } else { // she laughs at you, and then it is dark
            split = soft ? 0 : 0.5 + 0.42 * Math.abs(Math.sin(t * 9)); // the halves clap while she laughs
            haunt.far = soft ? 1.05 : mix(0.5, 0.42, t / 2.4);
            [body.jaw, body.reach, jolt] = soft ? [0.25 + 0.3 * Math.abs(Math.sin(t * 9)), 0, 0] : [0.8 + 1.1 * Math.abs(Math.sin(t * 9)), 1, 0.004];
            Object.assign(haunt, { lamps: 0.08, torch: 1, black: ease((t - long.wrong + 0.7) / 0.6), zoom: soft ? 1 : 0.84, tear: 0 });
        }

        if (still) jolt = 0;
        const [x, z] = maze.push(you.x + goes[0] * haunt.far, you.z + goes[1] * haunt.far, 0.05);
        const turn = Math.atan2(-goes[0], -goes[1]);
        if (fresh) one.put(x, z, turn);
        const { rear, reach, low, fly, jaw, gone } = body;
        const at = [x + (Math.random() - 0.5) * jolt, z + (Math.random() - 0.5) * jolt];
        body.speed = coming ? fast : 0;
        if (one === nurse) {
            Object.assign(nurse, { x: at[0], z: at[1], turn, cling: 0, climb: 0, limp: 0, speed: body.speed, spread: rear, fly, low, rear, reach, jaw, look: you.eye, gone, split, lift: high * rear * rear });
            nurse.pose(s * (phase === 'ask' && !soft ? 450 : 1000), you.eye, coming && haunt.how !== 'walk' ? sounds : {});
        } else {
            const up = coming && haunt.how === 'walk' ? ease((2.4 - haunt.far) / 1.2) : rear; // a child is small: it comes up to your eyes
            moveChild(one, s, { at, turn, lift: high * up + 0.6 * fly, body, visit, far: haunt.far, soft, still, eye: you.eye, sounds });
            [haunt.tape, haunt.snow] = onTape(visit, soft, still);
        }
        if (!fresh && rear > 0.9 && !fly && !(coming && haunt.how === 'walk' && haunt.far > 1.2)) high = clamp(high - (one.headAt[1] - you.eye[1] + 0.03 + under) * (1 - Math.exp(-s * (one === nurse ? 26 : 9))), -1.6, 1.4); // to the height of your eyes
        fresh = false;
        const close = haunt.far < 1.5 && rear > 0.5;
        haunt.face = dark || !close ? null : one.headAt;
        // Her face is in the upper half, because the question is in the lower one. While she comes, and in the scare, you look right at her.
        const down = haunt.far * haunt.zoom * (innerWidth > innerHeight ? 0.72 : 0.95) * (phase === 'scare' ? 0.12 : dark ? 0 : coming ? 0.36 * ease((1.6 - haunt.far) / 1) : 0.36);
        you.forced = { at: [you.x + goes[0] * haunt.far, (dark ? 1.05 : one.headAt[1]) - down, you.z + goes[1] * haunt.far], left: 0.15 };
    };
    /* What engine.js draws. light: how bright the lamps are here. */
    haunt.drawn = (light) => {
        if (!haunt.on || one.gone > 0.98) return [];
        return one.drawn(light);
    };
    haunt.knife = () => (haunt.on && one.knife > 0.02 && one.gone < 0.98 && one.knifeAt ? { home: one.knifeAt, gone: one.gone } : null);
    return haunt;
}
