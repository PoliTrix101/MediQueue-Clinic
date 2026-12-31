/* The three children, and what they want from you. One at a time, and the nurse stays away while one of them is here:
   girl: "Please find me." Find her in time, and hold your flashlight on her face.
   boy: "Don't move." Then do not take a step, until his balloon bursts.
   doll: "LET'S PLAY!" She runs after you with a knife, and it does not last long.
   Who fails sees the other face. In the last chase nobody waits: all three come at once, together with the nurse, and run after you.
   A dart of the tranq gun works on them too. */

import { CELL } from './maze.js';
import * as sound from './audio.js';
import { learn, long, speak } from './voice.js';

// The numbers that get worse with the difficulty are "kids" in MODES (ghost.js). These are always the same:
const NEAR = 2.4; // from how many metres the light counts
const SLACK = 0.12; // metres that are not a step yet
const WARN = 1.5; // seconds the doll stands there first
const FIRST = 9; // seconds from the last book until all three come
const BAG = ['girl', 'boy', 'doll'];
const any = (all) => all[Math.floor(Math.random() * all.length)];
const from = ([low, high]) => low + Math.random() * (high - low);
const toward = (v) => Math.atan2(Math.sin(v), Math.cos(v));

/* game: maze, you, ghost, mode, mind. kids: { girl, boy, doll } (kids.js). note, say: words on the screen. */
export function makeVisits({ maze, you, ghost, mode, mind }, { kids, note, say: words }) { // others: they are with the other one of two players (pair.js)
    const say = (text) => words(text, 38); // under the task
    const visits = { all: [], others: [], bar: null, shreds: [], busy: false, chase: false, next: from([38, 58]), wave: FIRST, met: {} };
    const rule = mode.kids;
    const fast = () => rule.fast * (you.hp < 30 ? 0.88 : 1); // who is hurt runs slower, and must still get away
    let bag = [];
    let steps = null;
    const cellOf = (one) => maze.cellAt(one.x, one.z);
    const sees = (one) => maze.sees(one.x, one.z, you.x, you.z);
    const farOf = (one) => Math.hypot(one.x - you.x, one.z - you.z);

    /* Where one can stand: so many cells away, with room around it, and no shut door on the way. through: a door does not matter. */
    function spots(low, high, seen = null, through = false) {
        const here = maze.cellAt(you.x, you.z);
        return [...steps.keys()].filter((c) => {
            if (steps[c] < low || steps[c] > high || c === maze.exit || c === maze.trap?.cell) return false;
            const [x, z] = maze.middle(c);
            const [a, b] = maze.push(x, z, 0.3);
            if (Math.hypot(a - x, b - z) > 0.02 || Math.hypot(x - you.x, z - you.z) < 2) return false;
            if (seen !== null && maze.sees(you.x, you.z, x, z) !== seen) return false;
            if (through) return true;
            let last = here;
            return maze.route(here, c).every((next) => { const door = maze.between(last, next); last = next; return !door || !maze.shut(door); });
        });
    }
    /* A spot on one side of you, with nothing in between: 0 in front, 1 left, 2 behind, 3 right. Beside you in a corridor he stands very close. */
    function beside(side) {
        for (let i = 0; i < 60; i++) {
            const turn = you.turn + side * Math.PI / 2 + (Math.random() - 0.5) * (i < 40 ? 0.4 : 0.9);
            const far = 4.4 - (4.4 - (side ? 1 : 2.2)) * i / 59;
            const [x, z] = [you.x + Math.sin(turn) * far, you.z + Math.cos(turn) * far];
            const [a, b] = maze.push(x, z, 0.24);
            if (Math.hypot(a - x, b - z) < 0.02 && maze.sees(you.x, you.z, x, z)) return [x, z];
        }
        return null;
    }
    let last = -1; // the side he came from last time
    function put(who, x, z, does) {
        const kid = kids[who];
        kid.put(x, z, Math.atan2(you.x - x, you.z - z));
        Object.assign(kid, { does, clock: 0, lit: 0, way: [], think: 0, steps: 0, look: you.eye, laughs: null, long: null, fell: false, puffs: false, knock: 0, pounds: 0 });
        visits.all.push(kid);
        return kid;
    }
    const set = (kid, does) => { kid.does = does; kid.clock = 0; };
    const say_ = (kid, name, gain = 1) => speak(name, kid.headAt ?? [kid.x, 1, kid.z], { gain, behind: !sees(kid) });

    function start(who) {
        steps = maze.spread(maze.cellAt(you.x, you.z));
        let kid;
        if (who === 'girl') {
            if (!you.battery && !you.spare) return false; // there would be no light for her
            const c = any(spots(...rule.away, false)) ?? any(spots(2, 5, false)) ?? any(spots(1, 3));
            if (c === undefined) return false;
            const [x, z] = maze.middle(c);
            kid = put(who, x + (Math.random() - 0.5) * 0.8, z + (Math.random() - 0.5) * 0.8, 'waits');
            kid.turn += Math.PI; // you find her back first
            Object.assign(kid, { left: rule.find, look: null, cry: long.find + 0.4 });
            say('PLEASE FIND ME');
        } else if (who === 'boy') {
            const sides = [0, 1, 2, 3].sort(() => Math.random() - 0.5).sort((a, b) => (a === last) - (b === last)); // any side, but not the same one again
            let at = null;
            for (last of sides) if ((at = beside(last))) break;
            if (!at) return false;
            kid = put(who, ...at, 'warns');
            kid.side = last;
            say('DON\'T MOVE');
        } else {
            // Close, but only where you can run: you must be the first at some place that is far from her
            const fair = (all) => all.filter((c) => { const [x, z] = maze.middle(c); if (Math.hypot(x - you.x, z - you.z) < 3.6) return false; const hers = maze.spread(c); return steps.some((mine, one) => mine >= 4 && mine < hers[one] - 1); });
            const c = any(fair(spots(1, 2, true))) ?? any(fair(spots(2, 3, true))) ?? any(fair(spots(2, 3)));
            if (c === undefined) return false;
            kid = put(who, ...maze.middle(c), 'warns');
            say('LET\'S PLAY!!');
        }
        kid.pose(0.1);
        say_(kid, { girl: 'find', boy: 'still', doll: 'play' }[who], who === 'doll' ? 1.3 : 1.1);
        if (!visits.met[who]) note({ girl: 'Somebody is crying. Find her, and shine your flashlight on her face.', boy: 'Do not take a step until he is gone. You can look around.', doll: 'She has a knife. RUN.' }[who], 4600);
        visits.met[who] = true;
        you.sanity = Math.max(0, you.sanity - 3 * mode.drain);
        mind.tear = Math.max(mind.tear, 0.5);
        return true;
    }
    /* The last chase: all three at once, from different sides */
    function together() {
        steps = maze.spread(maze.cellAt(you.x, you.z));
        const all = [];
        for (const [low, high] of [[3, 5], [2, 7], [1, 12]]) for (const c of spots(low, high, null, true).sort(() => Math.random() - 0.5)) if (all.length < 3 && all.every((o) => Math.hypot(...maze.middle(c).map((v, i) => v - maze.middle(o)[i])) > (low > 1 ? 2.5 : 1))) all.push(c);
        if (all.length < 3) return false;
        all.forEach((c, i) => { const kid = put(BAG[i], ...maze.middle(c), 'hunts'); kid.pose(0.1); });
        const doll = visits.all.at(-1);
        say('LET\'S PLAY!!');
        say_(doll, 'play', 1.4);
        note(visits.met.wave ? 'They are back.' : 'All three of them are here. RUN.', 3000);
        visits.met.wave = true;
        return true;
    }

    /* Moves one. A shut door stops it: a child does not reach the handle. Only in the last chase they break through (breaks). */
    function walk(kid, s, goal, speed) {
        kid.speed += (speed - kid.speed) * (1 - Math.exp(-s * 5));
        const turn = Math.atan2(goal[0] - kid.x, goal[1] - kid.z);
        const off = toward(turn - kid.turn);
        kid.turn += off * (1 - Math.exp(-s * 10));
        const way = Math.min(Math.hypot(goal[0] - kid.x, goal[1] - kid.z), kid.speed * s * Math.max(0.2, Math.cos(off)));
        const before = [kid.x, kid.z];
        [kid.x, kid.z] = maze.push(kid.x + Math.sin(turn) * way, kid.z + Math.cos(turn) * way, 0.2);
        kid.steps += Math.hypot(kid.x - before[0], kid.z - before[1]);
        if (kid.steps > 0.6) { kid.steps %= 0.6; sound.child('patter', [kid.x, 0.05, kid.z], !sees(kid), kid.who === 'doll'); }
    }
    function hunts(kid, s, speed, breaks = false) {
        const seen = sees(kid);
        if (seen && farOf(kid) < CELL * 1.7) { const lost = you.hidden && !you.spotted; walk(kid, s, lost ? [kid.x, kid.z] : [you.x, you.z], lost ? 0 : speed); kid.way = []; return; }
        kid.think -= s;
        if (kid.think <= 0) { kid.think = 0.3; kid.way = maze.route(cellOf(kid), maze.cellAt(you.x, you.z)); }
        while (kid.way.length && Math.hypot(maze.middle(kid.way[0])[0] - kid.x, maze.middle(kid.way[0])[1] - kid.z) < 0.35) kid.way.shift();
        const next = kid.way.find((one) => one !== cellOf(kid));
        const door = next === undefined ? null : maze.between(cellOf(kid), next);
        if (door && maze.shut(door) && Math.hypot(door.x - kid.x, door.z - kid.z) < 0.7) {
            kid.speed *= Math.exp(-s * 12);
            kid.knock = (kid.knock ?? 0) - s;
            if (kid.knock < 0) { kid.knock = 0.8; door.jolt = 1; sound.hinge([door.x, 1, door.z], 'knocks', true); }
            kid.pounds = (kid.pounds ?? 0) + s;
            if (breaks && kid.pounds > 1.2 && !door.want) { kid.pounds = 0; maze.use(door, kid.x, kid.z, true); sound.hinge([door.x, 1, door.z], 'bursts', true); }
            return;
        }
        walk(kid, s, kid.way.length ? maze.middle(kid.way[0]) : [you.x, you.z], speed);
    }
    const catches = (kid) => farOf(kid) < (you.hidden ? 1.25 : 0.82) && (!you.hidden || you.spotted) && sees(kid);
    const leave = (kid) => { set(kid, 'leaves'); };

    /* A dart is in it. It falls, and does not come back this time. */
    visits.stun = (kid, seconds) => {
        if (visits.others.includes(kid)) return visits.shoots(kid);
        if (!visits.all.includes(kid) || ['leaves', 'down'].includes(kid.does)) return false;
        set(kid, 'down');
        Object.assign(kid, { down: seconds, speed: 0, knife: 0 });
        return true;
    };
    /* Somebody runs after you and sees you: then a locker does not help */
    visits.watches = () => visits.all.some((kid) => ['chases', 'hunts'].includes(kid.does) && sees(kid) && farOf(kid) < 6);
    /* This one got you, and the others go */
    visits.only = (kid) => { for (const one of visits.all) if (one !== kid) one.put(-50, -50); Object.assign(visits, { all: [kid], bar: null, chase: false }); };
    /* Whom you can shoot */
    visits.targets = () => [...visits.all, ...visits.others].filter((kid) => kid.gone < 0.6 && !['leaves', 'down'].includes(kid.does));
    /* It is over, for all of them. won: you did what they wanted. */
    visits.end = () => {
        for (const kid of visits.all) kid.put(-50, -50);
        Object.assign(visits, { all: [], bar: null, busy: false, chase: false });
        visits.next = from(mode.visits ?? [55, 85]);
        visits.wave = visits.met.wave ? 13 + Math.random() * 6 + Math.max(0, 4.2 - (mode.hunt ?? 4)) * 6 : FIRST;
        if (ghost) ghost.wait = Math.max(ghost.wait, 5);
    };

    /* What each of them does, by what it is doing. Returns true when it got you. */
    const DOES = {
        /* The girl: she stands with her back to you and cries, until you are near */
        waits(kid, s) {
            const far = Math.hypot(kid.headAt[0] - you.eye[0], kid.headAt[2] - you.eye[2]);
            const seen = sees(kid);
            if (seen && far < 3.6) { kid.look = you.eye; kid.turn += toward(Math.atan2(you.x - kid.x, you.z - kid.z) - kid.turn) * (1 - Math.exp(-s * 3)); }
            kid.cry -= s;
            if (kid.cry < 0 && !kid.lit) { kid.cry = 2.1 + Math.random() * 0.8; sound.child('sob', kid.headAt, !seen); }
            const to = kid.headAt.map((v, i) => v - you.eye[i]);
            const aims = to.reduce((sum, v, i) => sum + v * you.ahead[i], 0) / Math.hypot(...to);
            const facing = toward(Math.atan2(you.x - kid.x, you.z - kid.z) - kid.turn);
            const shines = you.torch && you.battery > 0 && seen && far < NEAR && aims > 0.965 && Math.abs(facing) < 1.1;
            kid.lit = shines ? kid.lit + s : Math.max(0, kid.lit - s * 0.8);
            kid.shiver = shines ? 0.012 : 0;
            if (!kid.lit) kid.left -= s; // while the light is on her, the time stands still
            visits.bar = kid.lit ? { words: 'Hold the light on her face', part: kid.lit / rule.light, good: true } : { words: `Find her: ${Math.ceil(Math.max(0, kid.left))}`, part: kid.left / rule.find };
            if (kid.lit >= rule.light) {
                say_(kid, 'found');
                you.sanity = Math.min(100, you.sanity + 12);
                note('She smiles. You feel a little better.', 3600);
                visits.bar = null;
                leave(kid);
            } else if (kid.left <= 0) { visits.bar = null; speak('late', null, { gain: 1 }); say('TOO LATE'); set(kid, 'comes'); }
            return false;
        },
        /* She is gone from where she was, and then she is in front of you */
        comes(kid, s) { kid.gone = Math.min(1, kid.gone + s * 4); if (kid.clock > 8) leave(kid); return kid.clock > 0.75 && !you.hidden; },

        warns(kid) {
            if (kid.who === 'boy') {
                visits.bar = { words: 'Do not move', part: 1 };
                if (kid.clock < long.still - 0.35 || (kid.clock < long.still + 0.6 && Math.hypot(...you.speed) > 0.1)) return false; // time to stop
                set(kid, 'counts');
                kid.at = [you.x, you.z];
            } else {
                kid.knife = Math.min(1, kid.clock * 1.6);
                visits.bar = { words: 'RUN', part: 1 };
                if (kid.clock < WARN) return false;
                say_(kid, 'laugh', 1.3);
                set(kid, 'chases');
            }
            return false;
        },
        /* The boy: he counts, and comes a little closer */
        counts(kid, s) {
            visits.bar = { words: 'Do not move', part: 1 - kid.clock / rule.still };
            kid.shiver = Math.max(0, kid.clock - 1) * 0.02;
            const far = farOf(kid);
            if (far > 1.7) [kid.x, kid.z] = maze.push(kid.x + (you.x - kid.x) / far * s * 0.3, kid.z + (you.z - kid.z) / far * s * 0.3, 0.2);
            if (Math.hypot(you.x - kid.at[0], you.z - kid.at[1]) > SLACK) { visits.bar = null; speak('moved', null, { gain: 1.1 }); say('YOU MOVED'); set(kid, 'rushes'); return false; }
            if (kid.clock < rule.still) return false;
            pop(kid);
            visits.bar = null;
            note('He is gone.', 2200);
            leave(kid);
            return false;
        },
        rushes(kid, s) {
            kid.twitch = 0.7;
            kid.reach = Math.min(1, kid.reach + s * 6);
            const far = farOf(kid);
            const way = Math.min(far - 0.4, s * 9.5);
            if (sees(kid) && way > 0) { kid.turn = Math.atan2(you.x - kid.x, you.z - kid.z); kid.x += (you.x - kid.x) / far * way; kid.z += (you.z - kid.z) / far * way; }
            if (kid.clock > 8) leave(kid); // you hide in a locker
            return (far < 0.9 || kid.clock > 0.9) && !you.hidden;
        },
        /* The doll */
        chases(kid, s) {
            visits.bar = { words: 'RUN', part: 1 - kid.clock / rule.chase };
            hunts(kid, s, fast());
            kid.twitch = farOf(kid) < 3.4 ? 0.45 : 0.15; // the closer she is, the worse she twitches
            kid.laughs ??= long.laugh + 0.3;
            if (kid.clock > kid.laughs && rule.chase - kid.clock > 0.8) { kid.laughs += long.laugh + 0.3; say_(kid, 'laugh', 1.35); }
            if (catches(kid)) return true;
            if (kid.clock > rule.chase) { visits.bar = null; say_(kid, 'no', 1.2); say('NO NO NOOO'); kid.long = long.no; leave(kid); }
            return false;
        },
        /* All of them, in the last chase */
        hunts(kid, s) {
            if (kid.who === 'doll' && kid.clock > 1.2 && !kid.laughs) { kid.laughs = true; say_(kid, 'laugh', 1.2); }
            kid.knife = kid.who === 'doll' ? 1 : 0;
            kid.reach = kid.who === 'doll' ? 0 : Math.min(1, kid.clock);
            kid.twitch = Math.sin(kid.clock * 7 + BAG.indexOf(kid.who) * 2) > 0 ? 0.5 : 0.1;
            if (kid.clock > 0.7) hunts(kid, s, fast() * (kid.who === 'doll' ? 1 : 0.86), true);
            if (catches(kid)) return true;
            if (kid.clock > rule.wave) { if (kid.who === 'doll') { say_(kid, 'no', 1.1); kid.long = long.no; } if (kid.who === 'boy') pop(kid); leave(kid); }
            return false;
        },

        down(kid, s) {
            kid.lies = Math.min(1, kid.lies + s * 3.4);
            kid.twitch = 0;
            if (kid.lies === 1 && !kid.fell) { kid.fell = true; sound.thud(); }
            kid.shiver = Math.sin(kid.clock * 9) > 0.9 ? 0.05 : 0;
            if (kid.clock > kid.down) leave(kid);
            return false;
        },
        leaves(kid, s) {
            const stays = kid.long ? kid.long - 1.3 : kid.who === 'girl' && !kid.lies ? 1.3 : 0.25; // the doll screams first, and the girl smiles at you
            kid.speed *= Math.exp(-s * 9);
            kid.knife = Math.max(0, kid.knife - s * 2);
            kid.reach = Math.max(0, kid.reach - s * 2);
            kid.twitch = kid.long ? 0.9 : 0;
            if (kid.long) kid.shiver = 0.09;
            if (kid.clock > stays) {
                if (!kid.puffs) { kid.puffs = true; sound.child('gone', kid.headAt, !sees(kid)); }
                kid.gone = Math.min(1, kid.gone + s * 0.95);
            }
            if (kid.gone >= 1) visits.all = visits.all.filter((one) => one !== kid);
            return false;
        },
    };
    function pop(kid) {
        if (kid.pop) return;
        kid.pop = true;
        sound.child('pop', kid.balloonAt, !sees(kid));
        you.shake = Math.max(you.shake, 0.35);
        for (let i = 0; i < 16; i++) visits.shreds.push({ at: [...kid.balloonAt], go: [0, 1, 2].map((k) => (Math.random() - 0.5) * 4.4 + (k === 1 ? 0.9 : 0)), turn: Math.random() * 6, spin: (Math.random() - 0.5) * 16, size: 0.6 + Math.random() * 0.9, life: 1.6 });
    }

    /* Every frame. quiet: nothing else happens right now. final: the last chase. Returns the one that got you, or null. */
    visits.live = (s, { quiet, final }) => {
        for (const one of visits.shreds) { one.life -= s; one.go[1] -= 7 * s; one.at = one.at.map((v, k) => v + one.go[k] * s); one.go = one.go.map((v) => v * Math.exp(-s * 1.8)); if (one.at[1] < 0.012) { one.at[1] = 0.012; one.go = [0, 0, 0]; one.spin = 0; } one.turn += one.spin * s; }
        visits.shreds = visits.shreds.filter((one) => one.life > 0);
        if (!visits.all.length) {
            if (visits.busy) visits.end();
            if (final) { visits.wave -= s; if (visits.wave <= 0 && quiet && !together()) visits.wave = 2; } else {
                visits.next -= s;
                if (visits.next > 0 || !quiet || you.hidden || (ghost && !ghost.makeRoom(visits.next < -20))) return null;
                if (!bag.length) bag = [...BAG].sort(() => Math.random() - 0.5);
                const who = bag.find((one) => start(one));
                if (!who) { visits.next = 3; return null; }
                bag = bag.filter((one) => one !== who);
            }
            visits.busy = visits.all.length > 0;
            return null;
        }
        if (final && visits.all.some((kid) => ['waits', 'warns', 'counts', 'chases'].includes(kid.does))) { visits.bar = null; for (const kid of visits.all) leave(kid); } // the last book was taken in the middle of it
        if (!final && ghost) ghost.wait = Math.max(ghost.wait, 5); // she stays away while a child is here
        let got = null;
        for (const kid of visits.all) {
            kid.clock += s;
            if (!['leaves', 'comes'].includes(kid.does)) kid.gone = Math.max(0, kid.gone - s * 2.6);
            if (DOES[kid.does](kid, s)) got ??= kid;
        }
        for (const kid of visits.all) kid.pose(s);
        visits.chase = visits.all.some((kid) => ['chases', 'hunts'].includes(kid.does));
        return got;
    };
    visits.start = start;
    visits.together = together;
    return visits;
}
export const teach = async (rest) => { for (const name of ['find', 'still', 'play', 'laugh', 'no', 'found', 'late', 'moved']) { learn(name); await rest(); } };
