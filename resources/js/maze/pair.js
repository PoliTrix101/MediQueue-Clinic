/* The nurse and the three children, when you are two. There is only one of each, and both of you see the same.

   The nurse: one window thinks for her (ghost.js), and tells the other one where she is and what she does. Whoever made the room starts with that. When that
   window is silent for a while, the other one goes on. She is after one of you at a time: who shines at her, or else who is nearer. So you can lure her away.
   The children: they visit you by turns. The window of whoever is visited thinks for them (visit.js), and the other one sees them.
   Whether somebody got you is always decided in your own window, by what you see there. Otherwise she would get you from two metres away on a slow line.
   All of it is in the message that says where you are (friend.js), twenty times a second, as it is now and never as a change. So nothing can get lost.
   What comes over the line can be anything, so it is checked first. tests/js/pair.test.mjs plays it with two mazes and a slow line. */

import * as sound from './audio.js';
import { speak } from './voice.js';

export const STATES = ['away', 'vanish', 'patrol', 'look', 'search', 'stalk', 'hunt', 'attack', 'leap', 'flee', 'stun'];
export const DOES = ['waits', 'comes', 'warns', 'counts', 'rushes', 'chases', 'hunts', 'down', 'leaves'];
export const WHO = ['girl', 'boy', 'doll'];
export const SILENT = 3000; // milliseconds without a word, and the other window goes on alone
const BORED = 3; // seconds that a turn with the children waits for you while you cannot play
const LOST = 1.2; // seconds until she lets go of somebody who does not say so
const ALONE = 6; // metres from the other one that she must be when she comes
const HERS = ['x', 'z', 'turn', 'speed', 'rear', 'reach', 'low', 'limp', 'fly', 'jaw', 'gone', 'cling', 'via']; // of her body. The last two never lie in between.
const THEIRS = ['x', 'z', 'turn', 'gone', 'speed', 'knife', 'lies', 'shiver', 'twitch', 'reach', 'lift'];
const BAG = ['key', 'medkit', 'pills', 'spare', 'inhaler', 'bullets']; // and then whether you have the gun, and its bullets
const { abs, atan2, cos, hypot, max, min, sin } = Math;
const short = (v) => Math.round((v || 0) * 1000) / 1000;
const list = (all, long) => Array.isArray(all) && all.length === long && all.every(Number.isFinite);
const between = (a, b, t) => a + (b - a) * t;
const around = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * t;

/* game: maze, you, ghost, visits, scare, back. first: did you make the room? friend: friend.js. plays(): whether you are there and somebody can come for you.
   note(words). STUN: seconds that a bullet works on a child. happens(what): "dead". */
export function makePair(game, { first, friend, nurse, kids, plays, note = () => {}, stun = 3, now = () => performance.now(), happens = () => {} }) {
    const { maze, you, ghost, visits, scare, back } = game;
    const me = first ? 0 : 1;
    /* The other one, as she knows them. remote: she never gets them here (ghost.js). */
    const other = { remote: true, x: you.x, z: you.z, eye: [you.x, 1.6, you.z], ahead: [0, 0, 1], turn: 0, height: 0, speed: [0, 0], shake: 0, torch: false, hidden: false, caught: false, low: false, on: false, dead: false, held: false, wants: 0, visited: false, bag: null, gun: false };
    let there = true; // is there another one?
    let heard = now();
    let woke = heard; // when this window last drew a picture
    let last = -Infinity; // their clock at the last message
    let drive = [0, 0]; // how often it changed, and which of you thinks for her
    let turn = [0, 0]; // the same for the children
    let after = me; // whom she is after
    let [grace, bored, busy, was] = [0, 0, false, 'away'];
    /* What you want from the other window. Each has a number, and that goes up with every new one. */
    const mine = { free: [0, 0, 0, 0], noise: [0, 0, 0, 0, 0], shot: [0, 0, 0], kid: [0, 0], gave: 0 };
    let theirs = null; // the numbers of theirs that are done
    let asked = -Infinity; // when a child here wanted her to go
    let hurry = false;
    let hers = null; // the last that you saw of her
    let head = false;
    let ghostly = false; // you are dead, and only watch

    const alive = () => there && !other.dead;
    const awake = () => alive() && now() - heard < SILENT;
    const thinks = () => !there || drive[1] === me;
    const held = () => ['grab', 'death'].includes(scare.kind);
    const newer = ([n, who], [m, before]) => n > m || (n === m && who !== before && !first);

    const pair = {
        other, me,
        get after() { return after; },
        get thinks() { return thinks(); },
        /* Is she after you, or so near that you should run anyway? */
        hunted: () => after === me || ghost.far < 8,
        /* May a child visit you now? */
        visited: () => !awake() || (turn[1] === me && !other.visited),
    };

    /* What goes into your next message */
    pair.says = (dead) => {
        const { gun } = you;
        const what = { on: plays() ? 1 : 0, dead: dead ? 1 : 0, caught: you.hidden && you.caught ? 1 : 0, held: held() ? 1 : 0, drive, visit: turn, wants: now() - asked < 600 ? (hurry ? 2 : 1) : 0, ...mine, bag: [...BAG.map((name) => you[name]), gun ? 1 : 0, gun ? gun.loaded + gun.darts : 0] };
        if (ghost && thinks()) what.her = [STATES.indexOf(ghost.state), after, ghost.seesAny ? 1 : 0, ghost.knocks ? 1 : 0, ghost.head ? 1 : 0, ...(nurse.look ?? [0, 0, 0]).map(short), ...HERS.map((name) => short(nurse[name]))];
        if (visits?.all.length) what.kids = visits.all.map((kid) => [WHO.indexOf(kid.who), DOES.indexOf(kid.does), kid.look ? 1 : 0, kid.pop ? 1 : 0, kid.long ? 1 : 0, ...THEIRS.map((name) => short(kid[name]))]);
        return what;
    };

    /* Takes out what cannot be true. It can come from anybody on the internet. */
    function clean(what) {
        const near = (x, z) => abs(x) < 999 && abs(z) < 999;
        const long = 8 + HERS.length;
        if (!list(what.her, long) || !STATES[what.her[0]] || !near(what.her[8], what.her[9])) what.her = null;
        what.kids = Array.isArray(what.kids) ? what.kids.slice(0, 3).filter((one) => list(one, 5 + THEIRS.length) && WHO[one[0]] && DOES[one[1]] && near(one[5], one[6])) : [];
        for (const [name, long_] of [['drive', 2], ['visit', 2], ['free', 4], ['noise', 5], ['shot', 3], ['kid', 2]]) if (!list(what[name], long_)) what[name] = null;
        if (!list(what.bag, BAG.length + 2) || what.bag.some((v) => v < 0 || v > 99)) what.bag = null;
        if (!Number.isInteger(what.gave) || what.gave < 0 || what.gave > 99) what.gave = null;
        for (const name of ['drive', 'visit']) if (what[name] && ![0, 1].includes(what[name][1])) what[name] = null;
        return what;
    }

    /* A message of the other one, the same that friend.js gets */
    pair.hears = (what) => {
        if (what.ms <= last) return;
        last = what.ms;
        heard = now();
        clean(what);
        const low = Boolean(what.low);
        const c = cos(what.height);
        const long = max(0.02, (what.ms - (other.ms ?? what.ms - 50)) / 1000);
        const goes = [(what.x - other.x) / long, (what.z - other.z) / long];
        Object.assign(other, {
            ms: what.ms, x: what.x, z: what.z, turn: what.turn, height: what.height, low, torch: Boolean(what.torch), hidden: Boolean(what.hidden), caught: Boolean(what.caught), on: Boolean(what.on), held: Boolean(what.held), wants: what.wants, visited: what.kids.length > 0,
            speed: hypot(...goes) > 6 ? [0, 0] : other.speed.map((v, i) => between(v, goes[i], 0.4)), eye: [what.x, low ? 0.95 : 1.62, what.z], ahead: [sin(what.turn) * c, sin(what.height), cos(what.turn) * c],
        });
        if (what.bag) { other.bag = what.bag; other.gun = Boolean(what.bag[BAG.length]); }
        if (what.drive && newer(what.drive, drive)) drive = [...what.drive];
        if (what.visit && newer(what.visit, turn)) { const before = turn[1]; turn = [...what.visit]; if (visits && turn[1] === me && before !== me) visits.next *= 0.7; } // you wait for them twice as often, so not quite as long
        wishes(what);
        if (what.dead && !other.dead) { other.dead = true; happens('dead'); }
    };
    function wishes({ free, noise, shot, kid, gave }) {
        const is = { free: free?.[0], noise: noise?.[0], shot: shot?.[0], kid: kid?.[0], gave };
        const before = theirs ?? { ...is, gave: 0 }; // what they did before you listened is over
        theirs = { ...before };
        const fresh = (name) => { if (!(is[name] > (before[name] ?? 0))) return false; theirs[name] = is[name]; return true; };
        const thinking = ghost && thinks();
        if (fresh('noise') && thinking) hearing(other, noise[1], noise[2], noise[3], Boolean(noise[4]));
        if (fresh('shot') && thinking) base.stun(min(max(shot[1], 0), 12), Boolean(shot[2]));
        if (fresh('free') && thinking && !held()) { other.held = false; if (free[1]) base.off(); else { after = 1 - me; base.flee([free[2], free[3]]); } }
        if (fresh('kid') && visits && kids[WHO[kid[1]]]) visits.stun(kids[WHO[kid[1]]], stun);
        const more = gave - (before.gave ?? 0);
        if (fresh('gave') && you.gun) { you.gun.darts += more; note(more > 1 ? `Your friend had ${more} bullets for your gun.` : 'Your friend found a bullet for your gun.'); }
    }

    /* You found a bullet, or have some, and the other one has the gun: then they are theirs. Returns true when they were given away. */
    pair.gives = (many) => { if (!many || you.gun || !alive() || !other.gun) return false; mine.gave += many; return true; };

    /* The other one is dead or has left: what they had is yours. Returns whether that was anything. */
    pair.inherit = () => {
        const { bag } = other;
        if (!bag) return false;
        other.bag = null;
        const [gun, darts] = bag.slice(BAG.length);
        BAG.forEach((name, i) => { if (name !== 'bullets') you[name] += bag[i]; });
        const bullets = bag[BAG.indexOf('bullets')];
        if (gun && !you.gun) { you.gun = { loaded: 0, darts: darts + you.bullets }; you.bullets = 0; } else if (gun) you.gun.darts += darts;
        if (you.gun) you.gun.darts += bullets; else you.bullets += bullets;
        return bag.some((v) => v > 0);
    };
    /* The other one has left */
    pair.alone = () => { there = false; Object.assign(other, { on: false, held: false }); takes(); after = me; hide(); };


    /* The nurse --------------------------------------------------------------------------------------------------- */

    const base = ghost ? Object.fromEntries(['live', 'hears', 'stun', 'flee', 'off', 'appear', 'hunt', 'makeRoom'].map((name) => [name, ghost[name]])) : {};
    const free = () => [...(plays() ? [you] : []), ...(awake() && other.on && !other.held ? [other] : [])];
    const numberOf = (one) => (one === you ? me : 1 - me);
    const byNumber = (k) => (k === me ? you : other);
    const lit = (one) => one.torch && !one.hidden;
    const farOf = (one) => hypot(one.x - nurse.x, one.z - nurse.z);
    const sees = (one) => farOf(one) < 30 && maze.sees(nurse.x, nurse.z, one.x, one.z);

    /* Somebody made a noise. She hears nobody who has no light. */
    function hearing(who, x, z, loud, felt) {
        const { dark } = ghost;
        ghost.dark = !who.torch && !who.hidden;
        base.hears(x, z, loud, felt);
        ghost.dark = dark;
    }

    /* Whom she is after */
    function choose(all) {
        const { state } = ghost;
        const now_ = byNumber(after);
        if (!all.includes(now_)) return all[0];
        if (all.length < 2 || ['leap', 'attack', 'stun', 'flee', 'vanish'].includes(state)) return now_;
        const rest = all.find((one) => one !== now_);
        if (state === 'away') return now_;
        const shows = (one) => lit(one) && sees(one);
        if (state === 'hunt') { // she stays with you, but not when you are in the dark and somebody else shines at her, or is much closer
            if (!shows(rest) || farOf(rest) > 13) return now_;
            return !lit(now_) || farOf(rest) < farOf(now_) * 0.5 ? rest : now_;
        }
        if (shows(rest) !== shows(now_)) return shows(rest) ? rest : now_;
        return farOf(rest) < farOf(now_) * 0.7 ? rest : now_;
    }

    function think(s, share, fear) {
        if (back.on) return null; // back.js moves her body, and she is away anyway
        const mine_ = held();
        const all = free();
        if (other.held && awake() && !mine_ && ghost.state !== 'attack') { // they say that she has them
            Object.assign(ghost, { state: 'attack', time: 0, way: [], jump: null });
            nurse.fly = 0;
            after = 1 - me;
            if (farOf(other) > 2) nurse.put(...maze.push(other.x + sin(other.turn) * 0.9, other.z + cos(other.turn) * 0.9, 0.24), other.turn + Math.PI);
        }
        const before = { state: ghost.state, chases: ghost.chases };
        let one = byNumber(after);
        if (before.state === 'attack') {
            if (one === other) { // they are in her hands. Their window says when it is over.
                grace = other.held && awake() ? 0 : grace + s;
                ghost.time = 0;
                if (grace > LOST) { grace = 0; base.flee([sin(other.turn), cos(other.turn)]); }
            } else if (mine_) ghost.time = 0;
        } else {
            grace = 0;
            if (all.length) {
                if (before.state === 'away' && was !== 'away') one = all[Math.floor(Math.random() * all.length)]; // the next time it is anybody
                else one = choose(all);
                if (numberOf(one) !== after) Object.assign(ghost, { stare: 0, ...(ghost.state === 'hunt' ? { lost: 0, last: [one.x, one.z], way: [] } : {}) });
                after = numberOf(one);
            } else if (!['flee', 'vanish', 'stun'].includes(before.state)) { nurse.speed *= Math.exp(-s * 7); was = before.state; local(false); return null; } // nobody is there: she waits
        }
        was = before.state;
        const got = base.live(s, one, share, one === you ? fear : 0);
        // When she comes, it must not be right next to the other one
        const rest = one === you ? other : you;
        if (before.state === 'away' && ghost.state !== 'away' && (one === you ? awake() : !ghostly) && (farOf(rest) < ALONE || sees(rest))) {
            Object.assign(ghost, { state: 'away', wait: 0.15, chases: before.chases });
            nurse.put(-50, -50);
            nurse.gone = 1;
        }
        if ((other.visited && awake() || visits?.all.length) && !ghost.final) ghost.wait = max(ghost.wait, 5);
        local(ghost.sees && one === you);
        if (other.wants && awake()) room(other.wants > 1);
        if (one !== you) ghost.blinded = false;
        return got === 'hit' && one === you ? 'hit' : null;
    }
    /* From here on it is about you: how far she is from you, and whether she sees you */
    function local(seen) {
        ghost.seesAny = ghost.sees;
        ghost.far = farOf(you);
        ghost.open = sees(you);
        ghost.sees = seen;
        if (after !== me) ghost.saw = 99;
    }
    /* She goes when a child comes, if neither of you looks at her */
    function room(fast) {
        const all = [you, ...(alive() ? [other] : [])];
        const now_ = { far: ghost.far, open: ghost.open, sees: ghost.sees };
        Object.assign(ghost, { far: min(...all.map(farOf)), open: all.some(sees), sees: ghost.seesAny });
        const gone = base.makeRoom(fast);
        Object.assign(ghost, now_);
        return gone;
    }

    /* From now on this window thinks for her. She goes on with what she was doing. */
    function takes() {
        drive = [drive[0] + 1, me];
        if (!ghost) return;
        Object.assign(ghost, { way: [], jump: null, lost: 0, last: null, claws: false, knows: 0, rests: 0, stare: 0 });
        if (ghost.state === 'attack' && !held()) base.flee([-sin(nurse.turn), -cos(nurse.turn)]);
        else if (ghost.state === 'leap') Object.assign(ghost, { state: 'hunt', time: 0 });
        else if (ghost.state === 'stun') Object.assign(ghost, { down: ghost.time + 2, fall: 0, gone: false });
        else if (ghost.state === 'away') ghost.wait = max(ghost.wait, 6);
        was = ghost.state;
    }

    /* The other window thinks for her, and this one shows it */
    function follow(s) {
        ghost.time += s;
        if (held() || back.on) return null; // here her body is in your face, or drags you away
        const [a, b, t] = friend.now ?? [];
        const [from, to] = [a?.her ?? b?.her, b?.her ?? a?.her];
        if (!to) return null;
        const now_ = t < 0.5 ? from : to;
        const [state, target, seen, claws, head_, lx, ly, lz] = now_;
        const one = Object.fromEntries(HERS.map((name, i) => [name, [from[8 + i], to[8 + i]]]));
        const far = hypot(one.x[1] - one.x[0], one.z[1] - one.z[0]);
        const place = (name) => (far > 3 ? now_[8 + HERS.indexOf(name)] : (name === 'turn' ? around : between)(...one[name], t));
        const next = { via: now_[8 + HERS.indexOf('via')], cling: now_[8 + HERS.indexOf('cling')] };
        nurse.cling = next.cling;
        if (hypot(place('x') - nurse.x, place('z') - nurse.z) > 3) nurse.put(place('x'), place('z'), place('turn'));
        for (const name of HERS.slice(0, -2)) next[name] = place(name);
        const before = { state: ghost.state, after, fly: nurse.fly };
        Object.assign(nurse, next, { look: [lx, ly, lz] });
        after = target === me ? me : 1 - me;
        ghost.state = STATES[state];
        ghost.seesAny = Boolean(seen);
        ghost.sees = Boolean(seen) && after === me;
        ghost.saw = ghost.sees ? 0 : ghost.saw + s;
        ghost.dark = !you.torch && !you.hidden;
        ghost.far = farOf(you);
        ghost.open = sees(you);
        if (ghost.state !== before.state) turns(before.state, ghost.state);
        if (ghost.state === 'stun') head = Boolean(head_);
        const spot = [nurse.x, 0.6, nurse.z];
        if (ghost.state === 'leap' && before.fly <= 0.05 && nurse.fly > 0.05) sound.pounce('leap', spot);
        if (claws) {
            const door = maze.doors.find((each) => !each.gone && maze.shut(each) && hypot(each.x - nurse.x, each.z - nurse.z) < 1.4);
            if (door) { door.jolt = ghost.state === 'hunt' ? 1 : 0.4; if (!hers?.[3] && ghost.state === 'hunt') sound.hinge([door.x, 1, door.z], 'knocks', !ghost.open); }
        }
        const falls = nurse.fly < before.fly;
        hers = now_;
        return plays() && gets(falls) ? 'hit' : null;
    }
    /* She does something else now: what you hear of it, and what main.js must know. Where she thinks, ghost.js does this. */
    function turns(from, to) {
        ghost.time = 0;
        const spot = [nurse.x, 0.6, nurse.z];
        if (to === 'hunt' && from === 'stun') { sound.scream(spot, 1.5, 0.9); ghost.woke = head; head = false; }
        else if (to === 'hunt' && from === 'leap') { sound.pounce('land', [nurse.x, 0.1, nurse.z], !ghost.open); you.shake = max(you.shake, 0.8 - ghost.far * 0.12); }
        else if (to === 'hunt') { sound.scream(spot, 1.5, 0.9); ghost.began = true; }
        else if (to === 'leap') sound.pounce('crouch', nurse.headAt ?? spot);
        else if (to === 'look') sound.crack([nurse.x, 0.4, nurse.z], true);
        else if (to === 'search' && from === 'hunt') { sound.whisper(spot, 1); if (after === me && ghost.dark) ghost.blinded = true; }
    }
    /* Whether she got you, by what you see. The numbers are those of ghost.js. */
    function gets(falls) {
        const { far, open, state } = ghost;
        if (you.hidden) return Boolean(state === 'hunt' && you.caught && open && far < 1.3);
        if (!you.torch || !open || abs(nurse.climb ?? 0) > 0.8) return false;
        return (state === 'hunt' && far < 0.95) || (state === 'leap' && falls && nurse.fly < 0.8 && far < 1.05);
    }

    if (ghost) Object.assign(ghost, {
        seesAny: false,
        live(s, _, share, fear) {
            const got = thinks() ? think(s, share, fear) : follow(s);
            if (got === 'hit') { after = me; Object.assign(ghost, { state: 'attack', time: 0 }); }
            return got;
        },
        hears(x, z, loud, felt = false) {
            if (thinks()) return hearing(you, x, z, loud, felt);
            if (!you.torch && !you.hidden && !felt) return;
            mine.noise = [mine.noise[0] + 1, short(x), short(z), loud, felt ? 1 : 0];
        },
        stun(long, head_ = false) {
            if (thinks()) return base.stun(long, head_);
            if (['away', 'vanish', 'attack'].includes(ghost.state)) return false;
            mine.shot = [mine.shot[0] + 1, long, head_ ? 1 : 0];
            return true;
        },
        flee(front) { if (thinks()) return base.flee(front); mine.free = [mine.free[0] + 1, 0, short(front[0]), short(front[1])]; },
        off() {
            if (thinks()) { if (ghost.state !== 'attack' || after === me) base.off(); return; } // not while she has the other one
            mine.free = [mine.free[0] + 1, 1, 0, 0];
            Object.assign(ghost, { state: 'away', time: 0, sees: false });
            nurse.put(-50, -50);
            nurse.gone = 1;
        },
        appear(_, low, high) {
            if (!thinks()) return;
            const all = free();
            const one = all[Math.floor(Math.random() * all.length)] ?? you;
            after = numberOf(one);
            base.appear(one, low, high);
        },
        hunt() { if (thinks()) base.hunt(); },
        makeRoom(fast) {
            if (thinks()) return room(fast);
            [asked, hurry] = [now(), fast];
            return ghost.state === 'away';
        },
    });


    /* The children ------------------------------------------------------------------------------------------------ */

    const said = {}; // what you were told about them already
    const SAYS = { girl: 'A child is crying. Your friend has to find her.', boy: 'A boy is with your friend. Your friend must not move.', doll: 'The doll runs after your friend.' };
    function hide(who = null) {
        if (!visits) return;
        for (const kid of visits.others) if (!who || kid.who === who) kid.put(-50, -50);
        visits.others = who ? visits.others.filter((kid) => kid.who !== who) : [];
    }
    function show(s) {
        if (!visits) return;
        const [a, b, t] = friend.now ?? [];
        const all = (t < 0.5 ? a : b)?.kids ?? [];
        for (const who of WHO) {
            const kid = kids[who];
            const is = (one) => WHO[one[0]] === who;
            const now_ = awake() && !back.on && !visits.all.includes(kid) ? all.find(is) : null;
            if (!now_) { if (visits.others.includes(kid)) hide(who); continue; }
            const [from, to] = [a?.kids?.find(is) ?? now_, b?.kids?.find(is) ?? now_];
            const far = hypot(to[5] - from[5], to[6] - from[6]);
            const value = (name) => { const k = 5 + THEIRS.indexOf(name); return far > 2 ? now_[k] : (name === 'turn' ? around : between)(from[k], to[k], t); };
            const does = DOES[now_[1]];
            const at = () => kid.headAt ?? [kid.x, 1, kid.z];
            const behind = () => !maze.sees(kid.x, kid.z, you.x, you.z);
            const call = (name, gain = 1) => speak(name, at(), { gain, behind: behind() });
            const fresh = !visits.others.includes(kid);
            if (fresh) {
                kid.put(value('x'), value('z'), value('turn'));
                Object.assign(kid, { does: null, walked: 0, long: null });
                visits.others.push(kid);
                if (!said[who] && !game.final) { said[who] = true; note(SAYS[who], 4600); }
            }
            const before = [kid.x, kid.z];
            for (const name of THEIRS) kid[name] = value(name);
            const popped = Boolean(now_[3]) && !kid.pop;
            Object.assign(kid, { look: now_[2] ? friend.headAt ?? null : null, pop: Boolean(now_[3]), near: (game.time % 0.3) < s ? null : kid.near });
            kid.pose(s);
            if (popped) sound.child('pop', kid.balloonAt ?? at(), behind());
            if (kid.does !== does) {
                kid.does = does;
                if (does === 'waits') call('find', 1.1); else if (does === 'warns') call(who === 'boy' ? 'still' : 'play', 1.1);
                else if (does === 'chases') call('laugh', 1.2); else if (does === 'leaves' && now_[4]) call('no', 1.1);
            }
            const went = hypot(kid.x - before[0], kid.z - before[1]);
            if (!fresh && went < 1) kid.walked += went;
            if (kid.walked > 0.6) { kid.walked %= 0.6; sound.child('patter', [kid.x, 0.05, kid.z], behind(), who === 'doll'); }
        }
    }
    if (visits) visits.shoots = (kid) => { mine.kid = [mine.kid[0] + 1, WHO.indexOf(kid.who)]; return true; };

    /* Every frame, before she lives. dead: you are. */
    pair.live = (s, dead = false) => {
        if (now() - woke > 1000) heard = now(); // this window was asleep, so nobody can say how long the other one was silent
        woke = now();
        const alone = !awake();
        ghostly = dead;
        if (alone && there && !globalThis.document?.hidden) {
            if (drive[1] !== me) takes();
            if (turn[1] !== me && !dead) turn = [turn[0] + 1, me];
        }
        show(s);
        if (!visits) return;
        const ended = busy && !visits.busy;
        busy = visits.busy;
        bored = turn[1] === me && !plays() && !visits.all.length ? bored + s : 0;
        if (turn[1] === me && !alone && (ended || dead || bored > BORED)) { turn = [turn[0] + 1, 1 - me]; bored = 0; }
    };
    return pair;
}
