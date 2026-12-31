/* What two players share, played with two mazes and a slow line between them (resources/js/maze/share.js): node --test tests/js/share.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missing, unlock } from '../../resources/js/maze/chest.js';
import { MODES } from '../../resources/js/maze/ghost.js';
import { makeMaze } from '../../resources/js/maze/maze.js';
import { makeShare } from '../../resources/js/maze/share.js';

/* Two players in the same maze. What they say lies on the line until come() is called. bag: what each of them has. */
function two(seed = 11) {
    const line = [];
    const sides = [0, 1].map((k) => {
        const maze = makeMaze(MODES.none.size, seed, MODES.none);
        const side = { maze, bag: [], news: [] };
        side.share = makeShare(maze, { first: k === 0, send: (what) => line.push([1 - k, JSON.stringify(what)]) });
        side.take = (i) => { const one = maze.loot[i]; assert.ok(maze.lies().includes(one), 'it does not lie there'); one.took = true; side.bag.push(i); side.share.took(one); };
        side.hear = (what) => { for (const [how, one] of side.share.hear(what)) { side.news.push(how); if (how === 'lost') side.bag.splice(side.bag.indexOf(maze.loot.indexOf(one)), 1); } };
        return side;
    });
    const come = (drop = false) => { for (const [to, what] of line.splice(0)) if (!drop) sides[to].hear(JSON.parse(what)); };
    return { a: sides[0], b: sides[1], come, line };
}
const looks = ({ maze }) => JSON.stringify([maze.loot.map(({ took }) => Boolean(took)), maze.doors.map(({ want, locked }) => [want, locked]), maze.chest.want]);
const kind = (side, what) => side.maze.loot.findIndex((one) => one.kind === what && !one.kept);
const use = (side, i) => { const door = side.maze.doors[i]; side.maze.use(door, door.x + 1, door.z + 1); side.share.door(door); };

test('both have the same maze from the start', () => {
    const { a, b } = two();
    assert.equal(looks(a), looks(b));
    assert.deepEqual(a.maze.loot.map(({ kind: k, x, z }) => [k, x, z]), b.maze.loot.map(({ kind: k, x, z }) => [k, x, z]));
});

test('what one takes is gone for the other, and only one has it', () => {
    const { a, b, come } = two();
    const i = kind(a, 'pills');
    a.take(i);
    come();
    assert.ok(!b.maze.lies().includes(b.maze.loot[i]));
    assert.deepEqual([a.bag, b.bag, b.news], [[i], [], ['took']]);
});

test('both take it at once: the one who made the room has it, whoever is heard first', () => {
    for (const order of [[0, 1], [1, 0]]) {
        const { a, b, come } = two();
        const i = kind(a, 'medkit');
        for (const k of order) [a, b][k].take(i);
        come();
        come();
        assert.deepEqual([a.bag, b.bag], [[i], []]);
        assert.equal(looks(a), looks(b));
    }
});

test('the blocks are for both, and then either of them opens the chest', () => {
    const { a, b, come } = two();
    const blocks = a.maze.loot.flatMap((one, i) => (one.kind === 'block' ? [i] : []));
    assert.equal(blocks.length, 5);
    blocks.forEach((i, k) => { (k % 2 ? a : b).take(i); come(); });
    assert.deepEqual([missing(a.maze), missing(b.maze)], [0, 0]);
    unlock(b.maze.chest);
    b.share.chest();
    come();
    assert.ok(a.maze.chest.want);
    assert.equal(a.news.filter((how) => how === 'chest').length, 1);
    // what is in it goes to only one of them
    for (const { maze } of [a, b]) maze.chest.holds.kept = false;
    const inside = a.maze.loot.indexOf(a.maze.chest.holds);
    a.take(inside);
    come();
    assert.ok(!b.maze.lies().includes(b.maze.chest.holds));
});

test('nobody can open the chest from outside without the blocks', () => {
    const { a } = two();
    a.hear({ kind: 'chest' });
    a.hear({ kind: 'all', took: [], doors: [], chest: true });
    assert.equal(a.maze.chest.want, false);
});

test('a door is the same for both, also when both use it at once', () => {
    const { a, b, come } = two();
    const i = a.maze.doors.findIndex(({ gone, locked }) => !gone && !locked);
    use(a, i);
    come();
    assert.equal(looks(a), looks(b));
    use(a, i); use(b, i);
    come();
    assert.equal(looks(a), looks(b));
    const l = a.maze.doors.findIndex(({ locked }) => locked);
    b.maze.unlock(b.maze.doors[l]);
    use(b, l);
    come();
    assert.equal(a.maze.doors[l].locked, false);
    assert.deepEqual(a.news.slice(-2), ['unlock', 'opens']);
    assert.equal(looks(a), looks(b));
});

test('what got lost on the way is told again', () => {
    for (let seed = 1; seed < 9; seed++) {
        const { a, b, come } = two(seed);
        const many = a.maze.lies().map((one) => a.maze.loot.indexOf(one));
        many.forEach((i, k) => { if (k % 3 !== 1) a.take(i); if (k % 3) b.take(i); }); // some of them twice
        use(a, a.maze.doors.findIndex(({ gone, locked }) => !gone && !locked));
        if (!missing(a.maze)) { unlock(a.maze.chest); a.share.chest(); }
        come(true); // the line broke, and nothing came
        a.share.all(); b.share.all();
        come();
        assert.equal(looks(a), looks(b));
        assert.deepEqual([...a.bag, ...b.bag].sort((p, q) => p - q), many, 'everything is with exactly one of them');
        const before = [looks(a), a.bag.length, b.bag.length];
        a.share.all(); b.share.all(); // once more changes nothing
        come();
        assert.deepEqual([looks(a), a.bag.length, b.bag.length], before);
    }
});

test('nonsense from the line does nothing', () => {
    const { a } = two();
    const before = looks(a);
    const bad = [{}, { kind: 'took' }, { kind: 'took', i: -1 }, { kind: 'took', i: 'length' }, { kind: 'took', i: 1e9 }, { kind: 'door' }, { kind: 'door', door: [1e9, 1, 1, 1, 0] }, { kind: 'door', door: [0, 1, 7, 1, 0] }, { kind: 'door', door: [0, null, 1, 1, 0] }, { kind: 'door', door: ['length', 1, 1, 1, 0] }, { kind: 'all' }, { kind: 'all', took: 'abc', doors: 5 }, { kind: 'all', took: [null, {}], doors: [null, 3, {}] }, { kind: '__proto__' }];
    for (const what of bad) a.hear(what);
    assert.equal(looks(a), before);
    assert.deepEqual(a.news, []);
});
