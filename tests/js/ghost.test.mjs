/* What the nurse sees, when she gets you, and what a bullet does (resources/js/maze/ghost.js, gun.js, throws.js): node --test tests/js/ghost.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeGhost, MODES } from '../../resources/js/maze/ghost.js';
import { DARTS, HEAD, makeGun, STUN } from '../../resources/js/maze/gun.js';
import { HIGH, makeMaze } from '../../resources/js/maze/maze.js';
import { keys, makePlayer, movePlayer } from '../../resources/js/maze/player.js';
import { makeThrows } from '../../resources/js/maze/throws.js';

const LEVELS = ['easy', 'medium', 'hard', 'extreme', 'nightmare'];
const frame = 1 / 60;
/* A body that only says where it is */
const body = () => ({ x: -50, z: -50, turn: 0, speed: 0, rear: 0, reach: 0, limp: 0, low: 0, fly: 0, climb: 0, cling: 0, gone: 0, face: [0, 0, 1], put(x, z, turn = this.turn) { Object.assign(this, { x, z, turn }); this.pose(); }, pose() { this.headAt = [this.x + Math.sin(this.turn) * 0.3, 0.55, this.z + Math.cos(this.turn) * 0.3]; this.hipsAt = [this.x, 0.45, this.z]; } });
/* You at one end of a straight corridor, she so many cells away. You look at her. */
function meet(level, seed, cells = 2) {
    const mode = MODES[level];
    const maze = makeMaze(mode.size, seed, mode);
    for (let c = 0; c < maze.cells; c++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
        const [i, j] = maze.at(c);
        const to = [i + dx * cells, j + dz * cells];
        if (!maze.inside(...to) || maze.room[c] >= 0) continue;
        const [a, b] = [maze.middle(c), maze.middle(maze.id(...to))];
        if (!maze.sees(...a, ...b)) continue;
        const you = Object.assign(makePlayer(maze), { x: a[0], z: a[1], turn: Math.atan2(dx, dz) });
        looks(you, you.turn);
        const nurse = body();
        nurse.put(...b, Math.atan2(-dx, -dz));
        const her = makeGhost(maze, mode, nurse);
        her.state = 'patrol';
        return { maze, mode, you, nurse, her };
    }
    throw new Error('no corridor');
}
const looks = (you, turn, down = -0.15) => Object.assign(you, { turn, eye: [you.x, 1.62, you.z], ahead: [Math.sin(turn) * Math.cos(down), Math.sin(down), Math.cos(turn) * Math.cos(down)] });
const at = (you, { x, z }) => looks(you, Math.atan2(x - you.x, z - you.z), Math.atan2(-1.1, Math.hypot(x - you.x, z - you.z)));
function live({ her, you, nurse }, seconds, each = () => {}) {
    for (let t = 0; t < seconds; t += frame) { each(t); const got = her.live(frame, you, 0.5, 0); nurse.pose(); if (got) return got; }
    return null;
}

test('she sees you when your flashlight is on her, and gets you', () => {
    for (const level of LEVELS) for (let seed = 1; seed <= 8; seed++) {
        const all = meet(level, seed);
        assert.equal(live(all, 12, () => at(all.you, all.nurse)), 'hit', `${level} ${seed}`);
    }
});
test('without light she never sees you and never gets you, also when she is right next to you', () => {
    for (const level of LEVELS) for (let seed = 1; seed <= 8; seed++) for (const final of [false, true]) {
        const all = meet(level, seed, 1);
        const { you, nurse, her } = all;
        Object.assign(you, { torch: false });
        her.final = final;
        nurse.put(you.x + 0.5, you.z);
        assert.equal(live(all, 40, () => { at(you, nurse); assert.ok(!her.sees && !['hunt', 'leap', 'attack', 'stalk'].includes(her.state), `${level} ${seed}: ${her.state}`); her.hears(you.x, you.z, 11); }), null);
        assert.notEqual(her.state, 'look', 'your steps in the dark');
    }
});
test('your light must be on her: light that goes somewhere else does not count', () => {
    for (const level of LEVELS) for (let seed = 1; seed <= 8; seed++) {
        const all = meet(level, seed, 1);
        const { you, nurse, her } = all;
        assert.equal(live(all, 10, () => { looks(you, Math.atan2(nurse.x - you.x, nurse.z - you.z) + Math.PI / 2); assert.ok(!her.sees); }), null, `${level} ${seed}`);
    }
});
test('once she hunts you she follows your light, and loses you when it goes out', () => {
    for (const level of LEVELS) for (const final of [false, true]) for (let seed = 1; seed <= 8; seed++) {
        const all = meet(level, seed, 3);
        const { you, nurse, her } = all;
        her.final = final;
        her.cool = 99; // no leap
        for (let t = 0; her.state !== 'hunt'; t += frame) { assert.ok(t < 3, `${level} ${seed}: she never hunts you`); live(all, frame, () => at(you, nurse)); }
        assert.equal(live(all, 0.3, () => looks(you, you.turn + 3)), null);
        assert.ok(her.sees && her.state === 'hunt', 'you turned around, but your light is still on');
        you.torch = false;
        assert.equal(live(all, 1, () => {}), null);
        assert.notEqual(her.state, 'hunt', `${level} ${seed}`);
        assert.ok(her.blinded);
        assert.equal(live(all, 20), null, 'she got you in the dark');
    }
});
test('the locker still helps only when she did not see you go in', () => {
    const all = meet('easy', 3);
    const { you, nurse, her } = all;
    her.hunt();
    Object.assign(you, { hidden: { turn: 0 }, caught: true, torch: false });
    nurse.put(you.x + 1, you.z);
    assert.equal(live(all, 6), 'hit');
});
test('a bullet stops her for 3 seconds, one in her head for 10, and then she screams', () => {
    for (const [where, long] of [['hipsAt', STUN], ['headAt', HEAD]]) {
        const all = meet('hard', 4);
        const { maze, you, nurse, her } = all;
        nurse.headAt = [nurse.x, 1.3, nurse.z];
        you.gun = { loaded: 0, darts: 5 };
        const words = [];
        const gun = makeGun({ maze, you, ghost: her, mind: {}, visits: null }, { nurse, fake: body(), note: (text) => words.push(text) });
        const now = { frozen: false, light: 1 };
        gun.load();
        for (let i = 0; i < 120; i++) gun.live(frame, now);
        assert.deepEqual(you.gun, { loaded: DARTS, darts: 5 - DARTS });
        const to = nurse[where].map((v, i) => v - you.eye[i]);
        you.ahead = to.map((v) => v / Math.hypot(...to));
        gun.shoot();
        for (let i = 0; i < 20; i++) gun.live(frame, now);
        assert.equal(her.state, 'stun', words.at(-1));
        assert.equal(her.down, long);
        assert.equal(/head/i.test(words.at(-1)), long === HEAD);
        // Another bullet in her body does not wake her up earlier
        her.stun(STUN);
        assert.equal(her.down, long);
        let down = 0;
        while (her.state === 'stun') { down += frame; her.live(frame, you, 0.5, 0); nurse.pose(); assert.ok(down < 11); assert.ok(!her.woke || her.state === 'hunt'); }
        assert.ok(Math.abs(down - long) < 0.1, `${down} seconds`);
        assert.equal(her.woke, long === HEAD);
        gun.load();
        for (let i = 0; i < 120; i++) gun.live(frame, now);
        assert.deepEqual(you.gun, { loaded: DARTS, darts: 1 }, 'it takes three at a time');
    }
});
test('your breath comes back 35% faster, and only when the game asks for it', () => {
    const { maze, you } = meet('easy', 1);
    keys.clear();
    const gain = (rests) => { you.stamina = 10; movePlayer(you, maze, 1, { mouse: 1, calm: true, ...rests }, () => {}); return you.stamina - 10; };
    assert.equal(gain({}), 15);
    assert.ok(Math.abs(gain({ rests: 1.35 }) - 20.25) < 1e-9);
});
test('what is thrown at you misses you, stays in the maze, comes to rest and is gone again', () => {
    const shapes = { chair: [[-0.22, 0, -0.3], [0.22, 0.96, 0.24]], television: [[-0.3, 0, -0.26], [0.3, 0.46, 0.21]], frame: [[-0.3, -0.42, 0], [0.3, 0.42, 0.016]], candlestick: [[-0.05, 0, -0.05], [0.05, 0.22, 0.05]], trashbag: [[-0.26, 0, -0.24], [0.27, 0.57, 0.22]], knife: [[-0.012, -0.026, -0.1], [0.012, 0.024, 0.27]] };
    for (const [name, [lo, hi]] of Object.entries(shapes)) shapes[name] = { box: { lo, hi } };
    let many = 0;
    for (const what of Object.keys(shapes)) for (const way of ['behind', 'front', 'side']) for (let seed = 1; seed <= 12; seed++) {
        const { maze, you, mode } = meet('easy', seed, 3);
        const throws = makeThrows({ maze, you, mode, mind: { tear: 0 } }, { shapes, near: () => [], calm: () => false });
        const one = throws.start(what, [way]);
        if (!one) continue; // no room here
        many++;
        let close = 9;
        for (let t = 0; t < 9; t += frame) {
            throws.live(frame, false);
            const [x, y, z] = one.at;
            close = Math.min(close, Math.hypot(x - you.eye[0], y - you.eye[1], z - you.eye[2]));
            assert.ok(x > 0 && z > 0 && x < maze.size * 3 && z < maze.size * 3 && y >= 0 && y < HIGH + 0.4, `${what} ${way}: it is at ${one.at}`);
            assert.ok(throws.drawn().every(({ home }) => home.every(Number.isFinite)));
        }
        assert.ok(close > 0.24, `${what} ${way} ${seed}: ${close} metres from your eyes`);
        assert.ok(one.hits > 0 && one.still, `${what} ${way} ${seed} never lies still`);
        for (let t = 0; t < 8; t += frame) throws.live(frame, false);
        assert.equal(throws.all.length, 0);
        assert.ok(you.hp === 100);
    }
    assert.ok(many > 120, `only ${many} had room`);
});
test('things only fly while nothing else happens', () => {
    const { maze, you, mode } = meet('easy', 2, 3);
    const throws = makeThrows({ maze, you, mode, mind: { tear: 0 } }, { shapes: { medkit: {} }, near: () => [], calm: () => false });
    let many = 0;
    const { start } = throws;
    throws.start = (...how) => { many++; return start(...how); };
    for (let t = 0; t < 300; t += frame) throws.live(frame, false);
    assert.equal(many, 0);
    for (let t = 0; t < 300; t += frame) throws.live(frame, true);
    assert.ok(many >= 5 && many < 40, `${many} in five minutes`);
});
