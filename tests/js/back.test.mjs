/* After a jumpscare you must stand at the start, whoever got you and wherever you were (resources/js/maze/back.js): node --test tests/js/back.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBack } from '../../resources/js/maze/back.js';
import { MODES } from '../../resources/js/maze/ghost.js';
import { HIGH, makeMaze } from '../../resources/js/maze/maze.js';
import { makePlayer, startOf } from '../../resources/js/maze/player.js';

const KINDS = ['nurse', 'drop', 'left', 'girl', 'boy', 'doll'];
/* A body that only says where it is */
const doll = () => ({ x: -50, z: -50, put(x, z, turn) { Object.assign(this, { x, z, turn }); }, pose() { this.headAt = [this.x, 1.1, this.z]; }, drawn: () => [1] });
function somewhere(mode, seed, options = {}) {
    const maze = makeMaze(MODES[mode].size, seed, MODES[mode]);
    const you = makePlayer(maze);
    const back = makeBack({ maze, you }, { nurse: doll(), kids: { girl: doll(), boy: doll(), doll: doll() }, calm: () => false, ...options });
    // You walk to the way out, as far as the locked doors let you
    for (const cell of maze.route(maze.start, maze.exit).slice(0, 4 + (seed % 40))) { [you.x, you.z] = maze.middle(cell); back.walked(); }
    you.turn = seed;
    you.eye = [you.x, 1.62, you.z];
    return { maze, you, back };
}
function play({ maze, you, back }, kind, each = () => {}) {
    back.begin(kind);
    let time = 0;
    while (!back.live(1 / 60)) { time += 1 / 60; each(time); assert.ok(time < 7, `${kind} never ends`); }
    const home = startOf(maze);
    assert.deepEqual([you.x, you.z, you.turn, you.height, you.roll], [home.x, home.z, home.turn, 0, 0]);
    assert.equal(maze.cellAt(you.x, you.z), maze.start);
    assert.equal(you.frozen, false);
    assert.deepEqual([back.on, back.black, back.tape, back.snow, back.zoom], [false, 0, 0, 0, 1]);
    assert.deepEqual(back.drawn(1), []);
    return time;
}

for (const kind of KINDS) test(`${kind}: you wake up at the start, and never look out of a wall`, () => {
    for (const mode of ['easy', 'nightmare']) for (let seed = 1; seed <= 12; seed++) {
        const all = somewhere(mode, seed);
        const { maze, you, back } = all;
        const time = play(all, kind, () => {
            assert.ok(you.frozen);
            assert.ok([...you.eye, ...you.ahead, you.roll, you.turn, you.height].every(Number.isFinite), 'a number is missing');
            assert.ok(Math.abs(Math.hypot(...you.ahead) - 1) < 1e-6);
            assert.ok(you.eye[1] > 0.05 && you.eye[1] < HIGH, `the eye is at ${you.eye[1]}`);
            const [x, z] = maze.push(you.eye[0], you.eye[2], 0.05);
            if (back.kind !== 'girl') assert.ok(Math.hypot(x - you.eye[0], z - you.eye[2]) < 0.02, `${mode} ${seed}: in a wall`); // the tape goes through shut doors
        });
        assert.ok(time > 2 && time < 5.5, `it takes ${time} seconds`);
    }
});
test('every one of them is different', () => {
    const roads = KINDS.map((kind) => { const all = somewhere('easy', 3); const road = []; play(all, kind, () => road.push([...all.you.eye, ...all.you.ahead].map((v) => v.toFixed(1)).join())); return road.join(' '); });
    assert.equal(new Set(roads).size, KINDS.length);
});
test('the tape goes back the way that you came, without the circles', () => {
    const all = somewhere('easy', 5);
    const { maze, you, back } = all;
    const mine = new Set(maze.route(maze.start, maze.cellAt(you.x, you.z)));
    play(all, 'girl', () => assert.ok(mine.has(maze.cellAt(you.x, you.z)) || maze.cellAt(you.x, you.z) === maze.start));
    // From there it starts again
    const [next] = maze.route(maze.start, maze.exit).filter((cell) => cell !== maze.start);
    [you.x, you.z] = maze.middle(next);
    back.walked();
    assert.ok(play(all, 'girl') < 3);
});
test('after a reload, when nobody knows how you came, it still finds the start', () => {
    const { maze, you } = somewhere('hard', 9);
    [you.x, you.z] = maze.middle(maze.exit);
    you.eye = [you.x, 1.62, you.z];
    const back = makeBack({ maze, you }, { nurse: doll(), kids: { girl: doll() }, calm: () => false });
    play({ maze, you, back }, 'girl');
});
test('low-scare mode only gets dark, and less flashing turns nothing around', () => {
    const soft = somewhere('easy', 4, { gentle: () => true });
    assert.ok(play(soft, 'doll', () => assert.deepEqual([soft.back.kind, soft.back.snow, soft.you.roll, soft.back.drawn(1).length], ['soft', 0, 0, 0])) < 2);
    for (const kind of KINDS) {
        const still = somewhere('easy', 4, { calm: () => true });
        play(still, kind, () => assert.equal(still.back.snow, 0));
    }
});
