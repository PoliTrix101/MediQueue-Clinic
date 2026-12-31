/* The locked chest and the five toy blocks with its code (resources/js/maze/chest.js): node --test tests/js/chest.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { asks, chestBody, chestLid, CODE, draws, lift, missing, signs, tells, unlock } from '../../resources/js/maze/chest.js';
import { MODES } from '../../resources/js/maze/ghost.js';
import { makeMaze } from '../../resources/js/maze/maze.js';

const [, full] = readFileSync(new URL('../../resources/js/library/library.js', import.meta.url), 'utf8').match(/^const FULL = (\{.*\});$/m);
const LIBRARY = { size: 9, books: 10, medkits: 0, pills: 0, spares: 0, inhalers: 0, locks: 0, full: new Function(`return ${full}`)() };
const blocks = (maze) => maze.loot.filter(({ kind }) => kind === 'block');

for (const [name, mode] of Object.entries({ ...MODES, library: LIBRARY })) test(`${name}: every maze has a chest that can be opened`, () => {
    for (let seed = 1; seed <= 60; seed++) {
        const maze = makeMaze(mode.size, seed * 104729, mode);
        const { chest } = maze;
        assert.ok(chest, `no chest with ${seed}`);
        const far = maze.spread(maze.start); // -1: only with a key
        assert.ok(far[chest.cell] > 2, 'the chest is too close, or behind a locked door');
        assert.notEqual(chest.cell, maze.exit);
        assert.equal(blocks(maze).map(({ look }) => look.replace('block', '')).join(''), CODE);
        assert.equal(new Set([chest, ...blocks(maze)].map(({ cell }) => cell)).size, 6, 'two of them are in one place');
        for (const one of blocks(maze)) {
            assert.ok(far[one.cell] > 2, 'a block is too close, or behind a locked door');
            assert.notEqual(one.cell, maze.trap?.cell);
            const [x, z] = maze.push(one.x, one.z, 0.2);
            assert.ok(x === one.x && z === one.z, 'a block is inside of something');
        }
        assert.equal(maze.loot.filter(({ kind }) => kind === 'book').length, mode.books, 'a book in the chest is one of the others');
        assert.ok(maze.loot.includes(chest.holds));
        assert.equal(chest.holds.kind, mode.bullets ? 'gun' : mode.books ? 'book' : 'key'); // the tranq gun is only where the nurse is
        assert.equal(maze.loot.filter(({ kind }) => kind === 'gun').length, mode.bullets ? 1 : 0);
        const bullets = maze.loot.filter(({ kind }) => kind === 'bullet');
        assert.equal(bullets.length, mode.bullets ?? 0);
        assert.equal(new Set(bullets.map(({ cell }) => cell)).size, bullets.length, 'two bullets are in one place');
        assert.ok(!maze.lies().includes(chest.holds), 'you can take it out of a shut chest');
        const front = maze.push(chest.x + Math.sin(chest.turn), chest.z + Math.cos(chest.turn), 0.3);
        assert.ok(maze.sees(...front, chest.x, chest.z) && Math.hypot(front[0] - chest.x, front[1] - chest.z) < 1.6, 'nobody can stand in front of it');
    }
});

test('the same number always gives the same chest', () => {
    const [a, b] = [1, 2].map(() => makeMaze(MODES.easy.size, 77, MODES.easy));
    assert.deepEqual([a.chest, blocks(a)], [b.chest, blocks(b)]);
});

test('the signs go to their own places, whatever you find first', () => {
    for (const order of [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0], [2, 4, 0, 3, 1]]) {
        const maze = makeMaze(MODES.easy.size, 5, MODES.easy);
        const all = blocks(maze);
        assert.equal(signs(maze).join(''), '');
        order.forEach((slot, i) => {
            assert.match(asks(maze), /^Locked\./);
            all[slot].took = true;
            assert.equal(missing(maze), 4 - i);
            assert.equal(signs(maze).map((sign) => sign || '_').join(''), [...CODE].map((sign, k) => (order.slice(0, i + 1).includes(k) ? sign : '_')).join(''));
            assert.ok(tells(maze).startsWith(signs(maze).map((sign) => sign || '_').join(' ')));
        });
        assert.equal(signs(maze).join(''), 'BIT3B');
        assert.equal(asks(maze), '');
    }
});

test('in Educational Horror Mode it also wants the other books', () => {
    const maze = makeMaze(MODES.easy.size, 5, MODES.easy);
    assert.match(asks(maze, 9), /^Locked\./);
    for (const one of blocks(maze)) one.took = true;
    assert.match(asks(maze, 2), /other 2 books/);
    assert.match(asks(maze, 1), /other book\./);
    assert.equal(asks(maze, 0), '');
});

test('the lid lifts once, and then the gun is there', () => {
    const { chest, ...maze } = makeMaze(MODES.easy.size, 5, MODES.easy);
    assert.equal(lift(chest, 1), false);
    assert.equal(chest.open, 0);
    unlock(chest);
    let frames = 0;
    while (lift(chest, 1 / 60)) { if (++frames === 5) assert.ok(chest.holds.kept); assert.ok(frames < 200); }
    assert.equal(chest.open, 1);
    assert.ok(frames > 60 && maze.lies().includes(chest.holds));
    const other = makeMaze(MODES.easy.size, 6, MODES.easy).chest; // a run that goes on
    unlock(other, true);
    assert.deepEqual([other.open, other.holds.kept, lift(other, 1)], [1, false, false]);
});

test('every board and every sign has a size', () => {
    let many = 0;
    const box = (lo, hi) => { many++; lo.forEach((v, i) => assert.ok(Number.isFinite(v) && hi[i] - v > 0.0005, `${lo} ${hi}`)); };
    for (const make of [chestBody, chestLid]) make({ wood: box, iron: box, dark: box });
    assert.ok(many > 50);
    for (const sign of CODE) { let lines = 0; draws(sign, (at, a, b) => { lines++; assert.ok([...at, ...a, ...b].every(Number.isFinite)); }, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 1); assert.ok(lines > 1); }
});
