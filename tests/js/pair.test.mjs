/* The nurse and the children when you are two, played with two mazes and a slow line between them (resources/js/maze/pair.js): node --test tests/js/pair.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Friend, sane, tell } from '../../resources/js/maze/friend.js';
import { makeGhost, MODES } from '../../resources/js/maze/ghost.js';
import { makeMaze } from '../../resources/js/maze/maze.js';
import { makePair, SILENT, WHO } from '../../resources/js/maze/pair.js';
import { makePlayer } from '../../resources/js/maze/player.js';

const frame = 1 / 60;
const LEVELS = ['easy', 'medium', 'hard', 'extreme', 'nightmare'];
const body = () => ({ x: -50, z: -50, turn: 0, speed: 0, rear: 0, reach: 0, limp: 0, low: 0, fly: 0, climb: 0, cling: 0, jaw: 0, gone: 1, put(x, z, turn = this.turn) { Object.assign(this, { x, z, turn, climb: this.cling, fly: 0 }); this.pose(); }, pose() { this.climb = this.cling; this.headAt = [this.x, 0.5 + this.fly, this.z]; this.hipsAt = [this.x, 0.4 + this.fly, this.z]; } });
const looks = (you, turn, down = -0.15) => Object.assign(you, { turn, height: down, eye: [you.x, 1.62, you.z], ahead: [Math.sin(turn) * Math.cos(down), Math.sin(down), Math.cos(turn) * Math.cos(down)] });
const at = (you, { x, z }) => looks(you, Math.atan2(x - you.x, z - you.z), Math.atan2(-1.1, Math.hypot(x - you.x, z - you.z)));

/* A child that does what it is told */
const child = (who) => ({ who, x: -50, z: -50, turn: 0, gone: 1, put(x, z, turn = 0) { Object.assign(this, { x, z, turn, gone: 1, speed: 0, knife: 0, lies: 0, shiver: 0, twitch: 0, reach: 0, lift: 0, pop: false, look: null }); }, pose() { this.headAt = [this.x, 1, this.z]; } });

/* Two windows. lag: milliseconds that a message is on its way. cut: nothing comes through. */
function two(level = 'medium', { seed = 5, lag = 90, dark = true } = {}) {
    const mode = MODES[level];
    let clock = 1000;
    const line = [];
    const all = { cut: false, lag, clock: () => clock };
    const sides = [0, 1].map((k) => {
        const maze = makeMaze(mode.size, seed, mode);
        const you = makePlayer(maze);
        you.torch = !dark;
        looks(you, you.turn);
        const nurse = body();
        const ghost = makeGhost(maze, mode, nurse);
        const kids = Object.fromEntries(WHO.map((who) => [who, child(who)]));
        const visits = { all: [], others: [], busy: false, next: 40, stuns: [], stun(kid) { this.stuns.push(kid.who); return true; } };
        const side = { k, maze, you, nurse, ghost, kids, visits, scare: { kind: null }, back: { on: false }, final: false, time: 0, hits: 0, news: [], notes: [], plays: true, dead: false, stops: false, offset: k * 7000, wait: 0 };
        side.friend = new Friend({});
        side.pair = makePair(side, { first: k === 0, friend: side.friend, nurse, kids, plays: () => side.plays && !side.dead && !side.scare.kind && !side.back.on, note: (words) => side.notes.push(words), now: () => clock, happens: (what) => side.news.push(what) });
        return side;
    });
    const [a, b] = sides;
    /* One picture in both windows. each(): what they do. */
    all.step = (each = () => {}) => {
        clock += frame * 1000;
        each();
        for (const side of sides) {
            while (line[side.k]?.[0]?.[0] <= clock) { const what = JSON.parse(line[side.k].shift()[1]); assert.ok(sane(what)); side.friend.hear(what, clock); side.pair.hears(what); }
            if (side.stops) continue; // its window is hidden
            side.time += frame;
            side.wait -= frame;
            if (side.wait <= 0) { side.wait = 0.05; if (!all.cut) (line[1 - side.k] ??= []).push([clock + all.lag, JSON.stringify({ ...tell(side.you, clock + side.offset), ...side.pair.says(side.dead) })]); }
            side.friend.live(frame, clock);
            side.pair.live(frame, side.dead);
            if (side.ghost.live(frame, side.you, 0.5, 0) === 'hit') { side.hits++; side.scare.kind = 'grab'; side.until = side.time + 2.6; side.ghost.held = true; }
            if (side.scare.kind === 'grab' && side.time > side.until) { side.scare.kind = null; side.goes ? side.ghost.off() : side.ghost.flee([side.you.ahead[0], side.you.ahead[2]]); }
            side.nurse.pose();
        }
    };
    all.live = (seconds, each, until = () => false) => { for (let t = 0; t < seconds; t += frame) { all.step(each); if (until()) return true; } return false; };
    return Object.assign(all, { a, b, mode });
}
/* Both next to each other at one end of a straight corridor, and she comes so many cells away. dark: nobody has a light. */
function corridor(all, cells = 3) {
    const { maze } = all.a;
    for (let c = 0; c < maze.cells; c++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const [i, j] = maze.at(c);
        const to = [i + dx * cells, j + dz * cells];
        if (!maze.inside(...to) || maze.room[c] >= 0) continue;
        const [from, end] = [maze.middle(c), maze.middle(maze.id(...to))];
        if (!maze.sees(...from, ...end)) continue;
        for (const { you } of [all.a, all.b]) { Object.assign(you, { x: from[0], z: from[1] }); looks(you, Math.atan2(dx, dz)); }
        all.a.nurse.put(...end, Math.atan2(-dx, -dz));
        Object.assign(all.a.ghost, { state: 'patrol', time: 0, way: [] });
        return { from, end, way: [dx, dz] };
    }
    throw new Error('no corridor');
}
const apart = (all) => Math.hypot(all.a.nurse.x - all.b.nurse.x, all.a.nurse.z - all.b.nurse.z);

test('both see the same nurse in the same place, a moment later', () => {
    for (const level of LEVELS) {
        const all = two(level);
        corridor(all);
        all.live(1);
        let most = 0;
        const same = [];
        all.live(20, () => { if (all.a.ghost.state !== 'away' && all.b.ghost.state !== 'away') most = Math.max(most, apart(all)); same.push(all.a.ghost.state === all.b.ghost.state); });
        assert.ok(most < 1.6, `${level}: ${most} m`);
        assert.ok(same.filter(Boolean).length / same.length > 0.9, level);
    }
});

for (const who of ['a', 'b']) test(`she gets ${who === 'a' ? 'the one who made the room' : 'the one who came in'} when they shine at her, and only them`, () => {
    for (const level of LEVELS) for (const lag of [20, 150]) {
        const all = two(level, { lag });
        const other = who === 'a' ? 'b' : 'a';
        corridor(all);
        all.live(0.6);
        all[who].you.torch = true;
        assert.ok(all.live(15, () => at(all[who].you, all[who].nurse), () => all[who].hits), `${level} ${lag}`);
        assert.equal(all[other].hits, 0);
        all.live(0.6);
        assert.deepEqual([all.a.ghost.state, all.b.ghost.state], ['attack', 'attack'], 'both see it');
        assert.equal(all[other].pair.after, all[who].k);
        all[who].you.torch = false;
        all.live(4);
        for (const side of [all.a, all.b]) assert.ok(['flee', 'vanish', 'away'].includes(side.ghost.state), `${level}: she is off, not ${side.ghost.state}`);
    }
});

test('who is taken back to the start is alone there, for both', () => {
    for (const who of ['a', 'b']) {
        const all = two('hard');
        corridor(all);
        all.live(0.6);
        Object.assign(all[who], { goes: true });
        all[who].you.torch = true;
        assert.ok(all.live(15, () => at(all[who].you, all[who].nurse), () => all[who].hits));
        all[who].you.torch = false;
        all.live(3.4);
        assert.deepEqual([all.a.ghost.state, all.b.ghost.state], ['away', 'away']);
    }
});

test('without light she gets neither of you', () => {
    for (const level of LEVELS) for (const final of [false, true]) {
        const all = two(level);
        corridor(all, 2);
        for (const side of [all.a, all.b]) side.ghost.final = final;
        all.live(30, () => { for (const side of [all.a, all.b]) side.ghost.hears(side.you.x, side.you.z, 11); assert.notEqual(all.a.ghost.state, 'hunt'); });
        assert.deepEqual([all.a.hits, all.b.hits], [0, 0]);
    }
});

test('you can lure her away from your friend with your light', () => {
    const all = two('medium');
    const { from, way } = corridor(all, 4);
    all.live(0.6);
    all.a.you.torch = true; // she is after a
    assert.ok(all.live(10, () => at(all.a.you, all.a.nurse), () => all.a.ghost.state === 'hunt'));
    assert.equal(all.a.pair.after, 0);
    all.a.you.torch = false;
    Object.assign(all.b.you, { x: from[0] - way[1] * 0.4, z: from[1] - way[0] * 0.4, torch: true });
    assert.ok(all.live(1.5, () => at(all.b.you, all.b.nurse), () => all.a.pair.after === 1), 'she did not turn to the light');
    assert.ok(all.live(10, () => at(all.b.you, all.b.nurse), () => all.b.hits));
    assert.equal(all.a.hits, 0);
});

test('she hears both of you, and a book also in the dark', () => {
    for (const who of ['a', 'b']) for (const [torch, felt, comes] of [[true, false, true], [false, false, false], [false, true, true]]) {
        const all = two('nightmare');
        corridor(all);
        for (const side of [all.a, all.b]) { side.you.torch = false; looks(side.you, side.you.turn + Math.PI); } // nobody looks at her
        all.live(0.6);
        all[who].you.torch = torch;
        all.live(0.3);
        Object.assign(all.a.ghost, { state: 'patrol', way: [], time: 0 });
        all[who].ghost.hears(all[who].you.x, all[who].you.z, 11, felt);
        const heard = all.live(0.4, undefined, () => all.a.ghost.state === 'look');
        assert.equal(heard, comes, `${who} ${torch} ${felt}`);
    }
});

test('a bullet of either of you puts her down, and one in the head makes her scream for both', () => {
    for (const who of ['a', 'b']) {
        const all = two('medium');
        corridor(all);
        all.live(0.6);
        assert.ok(all[who].ghost.stun(2, true));
        all.live(0.5);
        assert.deepEqual([all.a.ghost.state, all.b.ghost.state], ['stun', 'stun']);
        const woke = [false, false];
        all.live(3, () => { [all.a, all.b].forEach((side, k) => { woke[k] ||= side.ghost.woke; }); });
        assert.deepEqual(woke, [true, true]);
    }
});

test('the window that thinks for her is hidden: the other one goes on, and she is still there', () => {
    const all = two('medium');
    corridor(all);
    all.live(1);
    assert.deepEqual([all.a.pair.thinks, all.b.pair.thinks], [true, false]);
    const before = [all.b.nurse.x, all.b.nurse.z];
    all.a.stops = true;
    all.live(SILENT / 1000 + 0.5);
    assert.ok(all.b.pair.thinks);
    assert.ok(Math.hypot(all.b.nurse.x - before[0], all.b.nurse.z - before[1]) < 9 || all.b.ghost.state === 'away');
    all.b.you.torch = true;
    assert.ok(all.live(60, () => at(all.b.you, all.b.nurse), () => all.b.hits), 'she never came');
    all.a.stops = false;
    all.live(1);
    assert.deepEqual([all.a.pair.thinks, all.b.pair.thinks], [false, true], 'one of them only');
    assert.equal(all.a.ghost.state, all.b.ghost.state);
});

test('a window that was asleep does not think that the other one is gone', () => {
    const all = two('medium');
    corridor(all);
    all.live(1);
    all.b.stops = true;
    all.live(2);
    all.a.stops = true;
    all.live(6);
    Object.assign(all.a, { stops: false });
    all.live(1);
    all.b.stops = false;
    all.live(1);
    assert.deepEqual([all.a.pair.thinks, all.b.pair.thinks], [true, false]);
    assert.deepEqual([all.a.pair.visited(), all.b.pair.visited()], [true, false]);
    all.b.stops = all.a.stops = true;
    all.live(6);
    all.b.stops = all.a.stops = false;
    all.live(1);
    assert.deepEqual([all.a.pair.thinks, all.b.pair.thinks], [true, false]);
});

test('the line breaks and comes back: only one window thinks for her again', () => {
    const all = two('hard');
    corridor(all);
    all.live(1);
    all.cut = true;
    all.live(5);
    assert.deepEqual([all.a.pair.thinks, all.b.pair.thinks], [true, true]);
    all.cut = false;
    all.live(1);
    assert.equal([all.a, all.b].filter(({ pair }) => pair.thinks).length, 1);
    all.live(6);
    assert.ok(apart(all) < 1.6 || all.a.ghost.state === 'away');
});

test('your friend leaves: she is yours alone, and so is what they had', () => {
    for (const who of ['a', 'b']) {
        const all = two('medium');
        const [stays, goes] = who === 'a' ? [all.a, all.b] : [all.b, all.a];
        corridor(all);
        Object.assign(goes.you, { key: 1, pills: 2, gun: { loaded: 2, darts: 4 } });
        stays.you.bullets = 3;
        all.live(1);
        goes.stops = true;
        stays.pair.alone();
        assert.ok(stays.pair.inherit());
        assert.ok(!stays.pair.inherit(), 'only once');
        assert.deepEqual([stays.you.key, stays.you.pills, stays.you.gun, stays.you.bullets], [1, 2, { loaded: 0, darts: 9 }, 0]);
        stays.you.torch = true;
        assert.ok(all.live(60, () => at(stays.you, stays.nurse), () => stays.hits));
    }
});

test('your friend is dead: you hear of it once, and she only comes for you', () => {
    const all = two('medium');
    corridor(all);
    all.live(1);
    Object.assign(all.a, { dead: true });
    Object.assign(all.a.you, { torch: false });
    all.live(1);
    assert.deepEqual([all.a.news, all.b.news], [[], ['dead']]);
    assert.ok(all.b.pair.thinks, 'who lives thinks for her');
    all.b.you.torch = true;
    assert.ok(all.live(60, () => at(all.b.you, all.b.nurse), () => all.b.hits));
    assert.equal(all.b.pair.after, 1);
});

test('nobody comes for who paused or is in another window', () => {
    const all = two('nightmare');
    corridor(all, 2);
    all.live(0.6);
    all.b.plays = false;
    all.b.you.torch = true;
    all.live(15, () => { at(all.b.you, all.b.nurse); assert.ok(all.a.pair.after === 0 || all.a.ghost.state === 'away' || all.a.time < 1.2); });
    assert.equal(all.b.hits, 0);
});

test('the children visit you by turns, and the other one sees them', () => {
    const all = two('medium');
    all.live(0.5);
    assert.deepEqual([all.a.pair.visited(), all.b.pair.visited()], [true, false]);
    const visit = (side, other, who) => {
        const kid = side.kids[who];
        kid.put(side.you.x + 1, side.you.z);
        Object.assign(kid, { does: 'warns', gone: 0 });
        Object.assign(side.visits, { all: [kid], busy: true });
        all.live(1, () => { kid.turn += 0.01; });
        assert.deepEqual(other.visits.others.map((one) => one.who), [who]);
        assert.ok(Math.hypot(other.kids[who].x - kid.x, other.kids[who].z - kid.z) < 0.01);
        assert.equal(other.notes.length, 1);
        kid.put(-50, -50);
        Object.assign(side.visits, { all: [], busy: false });
        all.live(0.5);
        assert.deepEqual(other.visits.others, []);
        assert.equal(other.kids[who].x, -50);
        assert.deepEqual([side.pair.visited(), other.pair.visited()], [false, true], 'now it is the turn of the other one');
    };
    visit(all.a, all.b, 'doll');
    visit(all.b, all.a, 'boy');
});

test('the nurse stays away while a child is with either of you', () => {
    for (const who of ['a', 'b']) {
        const all = two('nightmare');
        const side = all[who];
        side.kids.girl.put(side.you.x + 1, side.you.z);
        Object.assign(side.kids.girl, { does: 'waits', gone: 0 });
        Object.assign(side.visits, { all: [side.kids.girl], busy: true });
        all.a.ghost.wait = 1;
        all.live(12);
        assert.deepEqual([all.a.ghost.state, all.b.ghost.state], ['away', 'away']);
    }
});

test('a turn with the children does not wait for who is dead or paused', () => {
    for (const how of [{ plays: false }, { dead: true }]) {
        const all = two('medium');
        all.live(0.5);
        Object.assign(all.a, how);
        all.live(5);
        assert.ok(all.b.pair.visited());
    }
});

test('you can shoot a child that is with your friend', () => {
    const all = two('medium');
    all.live(0.5);
    all.a.kids.doll.put(all.a.you.x + 1, all.a.you.z);
    Object.assign(all.a.kids.doll, { does: 'chases', gone: 0 });
    Object.assign(all.a.visits, { all: [all.a.kids.doll], busy: true });
    all.live(0.5);
    assert.ok(all.b.visits.shoots(all.b.kids.doll));
    all.live(0.5);
    assert.deepEqual(all.a.visits.stuns, ['doll']);
});

test('bullets go to the one with the gun', () => {
    const all = two('medium');
    all.live(0.5);
    assert.ok(!all.b.pair.gives(1), 'nobody has it yet');
    all.a.you.gun = { loaded: 0, darts: 3 };
    all.live(0.5);
    assert.ok(all.b.pair.gives(2));
    all.live(0.5);
    assert.ok(all.b.pair.gives(1));
    all.live(0.5);
    assert.equal(all.a.you.gun.darts, 6);
});

test('nonsense from the line changes nothing and breaks nothing', () => {
    const all = two('medium');
    corridor(all);
    all.live(1);
    const where = [all.b.nurse.x, all.b.nurse.z];
    const good = { ...tell(all.a.you, 1e6), ...all.a.pair.says(false) };
    for (const bad of [{ her: 5 }, { her: [99, 0] }, { her: good.her.map(() => 1e9) }, { her: good.her.map(() => null) }, { kids: [[9, 9, 9]] }, { kids: 'x' }, { kids: [null, {}, []] }, { drive: [1e9, 7] }, { visit: ['a', 0] }, { free: null, noise: [1], shot: {}, kid: [5, 99], gave: -3 }, { bag: [-5, 1, 1, 1, 1, 1, 1, 1] }, { gave: 1e9 }]) {
        const what = JSON.parse(JSON.stringify({ ...good, ms: good.ms += 1, ...bad }));
        all.b.friend.hear(what, all.clock());
        all.b.pair.hears(what);
        all.b.friend.live(frame, all.clock());
        all.b.pair.live(frame);
        all.b.ghost.live(frame, all.b.you, 0, 0);
        assert.ok(Number.isFinite(all.b.nurse.x) && Math.hypot(all.b.nurse.x - where[0], all.b.nurse.z - where[1]) < 60);
    }
    assert.equal(all.b.you.bullets, 0);
    assert.ok(!all.b.pair.thinks);
});
