/* You wake up where you began: in the maze every second time that you are caught, in the library after every mistake. How you get there depends on who got you.
   The maze does not use drop and left any more.
   nurse: she drags you away over the floor, and leaves you there.
   drop:  she pulls you up into the hole, and you fall out of the ceiling at the start.
   left:  everything turns around you, faster and faster. When it stops, you are there.
   girl:  she winds the tape back: you fly backwards through all the corridors that you came through.
   boy:   you blink, and are somewhere else. He stands in front of you every time, and does not move.
   doll:  she throws you away like a toy.
   In low-scare mode it only gets dark (soft). */

import * as sound from './audio.js';
import { aim } from './engine.js';
import { HIGH } from './maze.js';
import { startOf, TALL } from './player.js';
import { speak } from './voice.js';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math;
const clamp = (v) => min(max(v, 0), 1);
const ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const minus = (a, b) => a.map((v, i) => v - b[i]);
const unit = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const level = (turn, down = 0) => [sin(turn) * cos(down), -sin(down), cos(turn) * cos(down)];
const UP = [0, 1, 0];

const STANDS = [[0, 2.3, 0.8], [0.32, 1.75, 0.62], [0.58, 1.3, 0.52], [0.8, 0.95, 0.46]]; // the boy: how far along your way, how many metres in front of you, and for how many seconds
const FAST = 22; // metres a second when the tape goes back

/* maze, you: of this run. nurse, kids: their bodies, which nobody else moves meanwhile. calm(): nothing turns or shakes. gentle(): low-scare mode. */
export function makeBack({ maze, you }, { nurse, kids, calm, gentle = () => false }) {
    const back = { on: false, kind: '', time: 0, black: 0, tape: 0, snow: 0, zoom: 1, torch: null, flash: null };
    const home = startOf(maze);
    let trail = [maze.start]; // the cells from the start to you, the way that you really went
    let [scenes, part, clock, from, still, shown] = [[], 0, 0, null, false, null];
    let eyes = null; // where yours were in the last picture. movePlayer has put you.eye to where they are when you stand.

    /* Every frame while you walk. Where you went in a circle, the circle is left out. */
    back.walked = () => {
        const cell = maze.cellAt(you.x, you.z);
        if (cell === trail.at(-1)) return;
        const been = trail.indexOf(cell);
        if (been < 0) trail.push(cell); else trail.length = been + 1;
    };
    /* From where you are to the start, as spots */
    function way() {
        const cell = maze.cellAt(...from.at);
        const cells = trail[0] === maze.start && trail.at(-1) === cell ? [...trail].reverse() : [cell, ...maze.route(cell, maze.start).filter((one) => one !== cell)]; // after a reload nobody knows how you came
        return [from.at, ...cells.slice(1, -1).map((one) => maze.middle(one)), [home.x, home.z]];
    }
    const lengths = (spots) => spots.slice(1).reduce((all, [x, z], i) => [...all, all.at(-1) + hypot(x - spots[i][0], z - spots[i][1])], [0]);
    function along(spots, far, goes) {
        const k = max(1, far.findIndex((one) => one >= goes));
        if (goes >= far.at(-1) || spots.length < 2) return spots.at(-1);
        return mix(spots[k - 1], spots[k], clamp((goes - far[k - 1]) / (far[k] - far[k - 1] || 1)));
    }

    /* How many metres are free in one direction, and which one has the most. The one that you look at is better than others. */
    function room([x, z], turn, most) {
        let far = 0;
        while (far < most) {
            const [a, b] = [x + sin(turn) * (far + 0.25), z + cos(turn) * (far + 0.25)];
            const [p, q] = maze.push(a, b, 0.24);
            if (!maze.sees(x, z, a, b) || hypot(p - a, q - b) > 0.04) break;
            far += 0.25;
        }
        return far;
    }
    function longest(spot, turn, most) {
        let best = { far: -1, worth: -99, turn };
        for (let i = 0; i < 24; i++) {
            const side = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * PI / 12;
            const far = room(spot, turn + side, most);
            if (far - abs(side) * 0.4 > best.worth) best = { far, worth: far - abs(side) * 0.4, turn: turn + side };
        }
        return best;
    }

    const safe = ([x, y, z]) => { const [a, b] = maze.push(x, z, 0.16); return [a, min(max(y, 0.1), HIGH - 0.12), b]; }; // not in a wall, the floor or the ceiling
    function look(eye, ahead, roll = 0, free = false) { // free: this spot is fine, also in a doorway
        const a = unit(ahead);
        Object.assign(you, { eye: free ? eye : safe(eye), ahead: a, roll, turn: atan2(a[0], a[2]), height: Math.asin(min(max(a[1], -1), 1)) });
        eyes = you.eye;
    }
    /* Head over heels. d: the direction, angle: how far you have turned. */
    function tumble(eye, d, angle, tip = 0) {
        let a = d.map((v, i) => v * cos(angle) - UP[i] * sin(angle));
        const up = d.map((v, i) => v * sin(angle) + UP[i] * cos(angle));
        if (abs(a[1]) > 0.999) a = unit([a[0] + d[0] * 0.05, a[1], a[2] + d[2] * 0.05]);
        const [r, u] = aim(a);
        look(eye, a, atan2(-dot(up, r), dot(up, u)) + tip);
    }
    const goesTo = (x, z) => Object.assign(you, { x, z }); // the lamps around you are worked out from there

    /* Her body, only for this */
    function her(s, how) {
        if (shown !== nurse) { nurse.put(how.x, how.z, how.turn); nurse.lift = 0; }
        else for (const knots of [nurse.knots, nurse.before]) if (knots) for (let i = 0; i < knots.length; i += 3) { knots[i] += (how.x - nurse.x) * 0.9; knots[i + 2] += (how.z - nurse.z) * 0.9; } // or her hair stays behind, and hides her face
        Object.assign(nurse, { cling: 0, climb: 0, limp: 0, fly: 0, low: 0, rear: 0, reach: 0, spread: 0, split: 0, speed: 0, gone: 0, look: eyes, hands: null, rollTo: PI, next: nurse.life + 1, ...how });
        nurse.pose(s * 1000, eyes, { step: (x, z, fast, isHand, y = 0.05) => sound.crawl([x, y, z], fast, isHand) });
        shown = nurse;
    }
    function child(who, s, how) {
        const kid = kids[who];
        if (!kid) return;
        if (shown !== kid) kid.put(how.x, how.z, how.turn);
        Object.assign(kid, { lift: 0, evil: 0, twitch: 0, shiver: 0, knife: 0, reach: 0, big: 1, speed: 0, gone: 0, look: eyes, smooth: true, ...how });
        kid.pose(s);
        shown = kid;
    }

    /* You lie on the floor of the start, open your eyes, and get up. roll: to which side your head lies */
    const wakes = (roll, long = 2.2) => ({ here: true, long, play(t) {
        const up = ease((t - 0.85) / (long - 0.9));
        look([home.x, 0.14 + (TALL - 0.14) * up, home.z], level(home.turn + 0.45 * Math.sign(roll) * (1 - up), 0.08 * (1 - up) + 0.35 * sin(up * PI)), roll * (1 - ease(up * 1.2)) + (still ? 0 : 0.05 * sin(t * 4.2) * (1 - up)));
        back.black = max(1 - ease((t - 0.08) / 0.3), 1 - abs(t - 0.66) / 0.13);
    } });

    /* Scene after scene. t: seconds in it. s: since the last picture. hits(when): true once, when it is that late. here: this one is at the start. */
    const PLAYS = {
        nurse: () => {
            const { turn, far } = longest(from.at, from.turn, 6);
            const [d, goes] = [[sin(turn), cos(turn)], min(max(far - 1.55, 0.2), 3.9)];
            const at = (k) => [from.at[0] + d[0] * k, from.at[1] + d[1] * k];
            const drags = (s, k, speed) => { const [x, z] = at(k + 1.12); her(s, { x, z, turn: turn + PI, speed, jaw: 0.9 + 0.5 * sin(back.time * 9), rollTo: PI + 0.3 * sin(back.time * 3.1), hands: [[...at(k + 0.4), 0.05 + 0.03 * sin(back.time * 11)], null].map((one) => one && [one[0] - d[1] * 0.13, one[2], one[1] + d[0] * 0.13]) }); }; // one hand holds you, and she crawls on the other one
            return [
                { long: 0.42, play(t, s, hits) {
                    const k = t / 0.42;
                    const [x, z] = at(0);
                    look([x, from.eye[1] + (0.2 - from.eye[1]) * k * k, z], mix(level(from.turn, 0.2), level(turn, -0.12), ease(k)), 0.25 * sin(k * PI));
                    drags(s, 0, 0);
                    if (hits(0.34)) sound.thud();
                    back.black = 1 - ease(t / 0.2);
                } },
                { long: 1.75, play(t, s, hits) {
                    const k = goes * ease(0.5 * t / 1.75) * 2; // faster and faster
                    const [x, z] = at(k);
                    goesTo(x, z);
                    drags(s, k, 2.6);
                    const jolt = still ? 0 : 0.03 * abs(sin(t * 11)) + 0.02 * abs(sin(t * 23));
                    const eye = [x, 0.17 + jolt, z];
                    look(eye, minus(nurse.headAt ?? [x + d[0], 0.5, z + d[1]], eye), still ? 0 : 0.16 * sin(t * 4.4));
                    if (hits(0)) sound.drags(1.7);
                    Object.assign(back, { black: ease((t - 1.4) / 0.3), flash: [x + d[0] * 0.35, 0.75, z + d[1] * 0.35, 0.16] });
                } },
                { ...wakes(1.25), begins: () => sound.shut([home.x, 1, home.z]) },
            ];
        },
        drop: () => {
            const spot = maze.trap ?? { x: from.at[0], z: from.at[1] };
            let high = 0;
            return [
                { long: 1.5, play(t, s, hits) { // two pulls, and you are through
                    const pull = (when) => ease((t - when) / 0.16);
                    const y = from.eye[1] + (2.12 - from.eye[1]) * pull(0.3) + 0.6 * pull(0.95) + (still ? 0 : 0.02 * sin(t * 31));
                    const [x, z] = mix(from.at, [spot.x, spot.z], ease(t / 0.4));
                    const d = level(from.turn);
                    her(s, { x: x + d[0] * 0.42, z: z + d[2] * 0.42, turn: from.turn + PI, cling: 2, climb: 2, rear: 1, reach: 1, spread: 1, jaw: 2.2 + 0.4 * sin(t * 41), lift: high });
                    if (nurse.headAt) high = min(max(high + (nurse.headAt[1] - y - 0.13) * (1 - exp(-s * 24)), -1.9), 1);
                    look([x, y, z], minus(nurse.headAt ?? [x + d[0], y, z + d[2]], [x, y, z]), still ? 0 : 0.12 * sin(t * 13) * pull(0.3));
                    for (const when of [0.3, 0.95]) if (hits(when)) { sound.pounce('leap', you.eye); sound.crack(you.eye); }
                    Object.assign(back, { black: max(1 - ease(t / 0.15), ease((t - 1) / 0.12)), flash: [x, y + 0.1, z, 0.12] });
                } },
                { here: true, long: 0.46, play(t) {
                    const k = t / 0.46;
                    const side = 0.7 * (1 - k * k); // beside the lamp, and not through it
                    look([home.x + sin(home.turn) * side, HIGH - 0.15 - (HIGH - 0.35) * k * k, home.z + cos(home.turn) * side], level(home.turn, 1.35 - 0.5 * k), still ? 0 : -0.5 * k);
                    back.black = 1 - ease(t / 0.12);
                } },
                { ...wakes(-1.3, 2.4), begins: () => sound.slam(false) },
            ];
        },
        left: () => [
            { long: 1.35, play(t, s, hits) {
                const k = t / 1.35;
                if (hits(0)) { sound.gasp(1.3); sound.whisper(from.eye, 0.9); }
                look(from.eye, level(from.turn + (still ? 0.3 * k : PI * 2.6 * k ** 2.3), 0.1), still ? 0 : 0.22 * k * sin(t * 6));
                Object.assign(back, { zoom: 1 - 0.16 * k, black: max(1 - ease(t / 0.15), ease((t - 1.12) / 0.2)) });
            } },
            { here: true, long: 1.5, play(t, s, hits) {
                const k = 1 - t / 1.5;
                if (hits(0)) sound.sting(0.45);
                look([home.x, TALL, home.z], level(home.turn - (still ? 0.3 * k : PI * 2 * k ** 2.6), 0.1 * k), still ? 0 : 0.2 * k * sin(t * 6));
                Object.assign(back, { zoom: 1 - 0.16 * k * k, black: 1 - ease(t / 0.25) });
            } },
        ],
        girl: () => {
            const spots = way();
            const far = lengths(spots);
            const long = min(max(far.at(-1) / FAST, 1.3), 2.9);
            const turnAt = (goes) => { const [a, b] = [along(spots, far, goes), along(spots, far, max(goes - 2, 0))]; return hypot(b[0] - a[0], b[1] - a[1]) > 0.3 ? atan2(b[0] - a[0], b[1] - a[1]) : from.turn; }; // you look back at where you were
            let view = from.turn;
            return [
                { long: 0.28, play(t, s, hits) { if (hits(0)) { sound.tape('in', long + 0.9); sound.winds(long + 0.2); } look(from.eye, level(from.turn)); Object.assign(back, { tape: 1, snow: still ? 0 : 1, black: still ? 1 : 0 }); } },
                { long, play(t, s) {
                    const goes = far.at(-1) * ease(t / long);
                    const [x, z] = along(spots, far, goes);
                    goesTo(x, z);
                    const off = turnAt(goes) - view;
                    if (!still) view += atan2(sin(off), cos(off)) * (1 - exp(-s * 16));
                    look([x, TALL - 0.04 * abs(sin(goes * 2)), z], level(view), 0, true);
                    Object.assign(back, { tape: 1, snow: !still && (t * 3.1) % 1 < 0.1 ? 0.35 : 0, black: still ? 1 : 0, zoom: 1 - 0.14 * sin(PI * t / long) });
                } },
                { here: true, long: 0.95, play(t, s, hits) {
                    if (hits(0.3)) sound.tape('out');
                    look([home.x, TALL, home.z], level(home.turn));
                    Object.assign(back, { tape: 1 - ease((t - 0.3) / 0.5), snow: still ? 0 : t < 0.2 ? 1 : 0.3 * (1 - ease((t - 0.2) / 0.3)), black: still ? 1 - ease(t / 0.6) : 0 });
                } },
            ];
        },
        boy: () => {
            const spots = way();
            const far = lengths(spots);
            const stands = STANDS.map(([share, close, long], i) => {
                const spot = i ? maze.push(...along(spots, far, far.at(-1) * share), 0.27) : from.at;
                const { turn, far: free } = longest(spot, i ? from.turn + i * 1.9 : from.turn, 3.2);
                const off = min(close, max(free - 0.1, 0.8));
                const [x, z] = maze.push(spot[0] + sin(turn) * off, spot[1] + cos(turn) * off, 0.2);
                return { long, play(t, s, hits) {
                    if (hits(0)) { goesTo(...spot); sound.snap(false, 1.1); shown = null; }
                    child('boy', s, { x, z, turn: atan2(spot[0] - x, spot[1] - z), evil: i === 3 ? 0.2 : 0 });
                    const eye = [spot[0], 1.5, spot[1]];
                    look(eye, minus(kids.boy?.headAt ?? [x, 1.1, z], eye));
                    Object.assign(back, { black: t < 0.12 ? 1 : 0, flash: [x + (spot[0] - x) * 0.4, 1.5, z + (spot[1] - z) * 0.4, 0.14] });
                } };
            });
            return [...stands, { here: true, long: 1.35, play(t, s, hits) { // and here he is not
                if (hits(0.6)) { sound.child('pop', [home.x - sin(home.turn), 1.4, home.z - cos(home.turn)]); if (!still) you.shake = 0.5; }
                look([home.x, TALL, home.z], level(home.turn), still || t < 0.6 ? 0 : 0.05 * exp((0.6 - t) * 5) * sin(t * 40));
                back.black = 1 - ease((t - 0.25) / 0.12);
            } }];
        },
        doll: () => {
            const { turn, far } = longest(from.at, from.turn, 5.5);
            const [d, goes] = [level(turn), min(max(far - 0.3, 0.3), 4.6)];
            const comes = level(home.turn + PI); // you land in your corner from the corridor
            const enters = min(room([home.x, home.z], home.turn, 2.4), 2.1);
            return [
                { long: 1, play(t, s, hits) {
                    if (hits(0)) { sound.pounce('leap', from.eye); speak('laugh', null, { gain: 1.2 }); }
                    if (hits(0.94)) sound.rolls(1.5);
                    child('doll', s, { x: from.at[0] - d[0] * 0.2, z: from.at[1] - d[2] * 0.2, turn, reach: 1, twitch: 0.3 });
                    tumble([from.at[0] + d[0] * goes * t, 1.45 + 2.7 * t - 3.75 * t * t, from.at[1] + d[2] * goes * t], d, still ? 0 : PI * 2 * t);
                    Object.assign(back, { black: max(1 - ease(t / 0.12), ease((t - 0.92) / 0.06)) });
                } },
                { here: true, long: 1.15, play(t, s, hits) {
                    const [k, off] = [t / 1.15, enters * (1 - t / 1.15) ** 2];
                    [0.02, 0.36, 0.72].forEach((when, i) => { if (hits(when)) sound.rolls(1.2 - 0.3 * i); });
                    tumble([home.x - comes[0] * off, 0.2 + 0.4 * abs(sin(k * PI * 3.1)) * (1 - k) ** 1.4, home.z - comes[2] * off], comes, still ? 0 : PI * 4 * (1 - (1 - k) ** 2), 1.3 * ease((k - 0.6) / 0.4));
                    back.black = max(1 - ease(t / 0.1), ease((t - 1) / 0.13));
                } },
                { ...wakes(1.3, 2), begins: () => sound.thud() },
            ];
        },
        soft: () => [
            { long: 0.45, play() { look(from.eye, level(from.turn)); back.black = 1; } },
            { here: true, long: 1.2, play(t) { look([home.x, TALL, home.z], level(home.turn)); back.black = 1 - ease(t / 1.1); } },
        ],
    };

    back.begin = (kind) => {
        still = Boolean(calm());
        from = { eye: [...you.eye], turn: you.turn, at: [you.x, you.z] };
        eyes = from.eye;
        back.kind = gentle() ? 'soft' : PLAYS[kind] ? kind : 'nurse';
        Object.assign(back, { on: true, time: 0, black: 1 });
        Object.assign(you, { frozen: true, forced: null, speed: [0, 0], sink: null, tilt: 0, shake: 0 });
        [scenes, part, clock, shown] = [PLAYS[back.kind](), 0, 0, null];
    };
    function away() {
        nurse.put(-50, -50);
        Object.assign(nurse, { cling: 0, climb: 0, lift: 0, spread: 0, rear: 0, reach: 0, low: 0, limp: 0, fly: 0, split: 0, hands: null, gone: 1 });
        for (const kid of Object.values(kids)) { kid.smooth = false; kid.put(-50, -50); }
        shown = null;
    }
    function arrives() {
        away();
        trail = [maze.start];
        goesTo(home.x, home.z);
    }

    /* Every frame, after movePlayer. Returns true when you stand at the start and can walk. */
    back.live = (s) => {
        back.time += s;
        let before = clock || -1;
        clock += s;
        while (clock >= scenes[part].long) {
            clock -= scenes[part].long;
            before = -1;
            if (++part === scenes.length) {
                arrives();
                look([home.x, TALL, home.z], level(home.turn));
                Object.assign(you, { turn: home.turn, height: 0, frozen: false, forced: null, tall: TALL, shake: 0 });
                Object.assign(back, { on: false, black: 0, tape: 0, snow: 0, zoom: 1, torch: null, flash: null });
                return true;
            }
            if (scenes[part].here && !scenes[part - 1].here) arrives();
            scenes[part].begins?.();
        }
        Object.assign(back, { black: 0, tape: 0, snow: 0, zoom: 1, flash: null });
        scenes[part].play(clock, s, (when) => before < when && clock >= when);
        back.torch = { at: [you.eye[0], you.eye[1] - 0.12, you.eye[2]], way: you.ahead, power: you.torch ? 0.6 : 0.2 };
        return false;
    };
    /* What engine.js draws */
    back.drawn = (light) => (back.on && shown && back.black < 1 ? shown.drawn(light) : []);
    return back;
}
