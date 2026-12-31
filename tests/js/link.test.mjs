/* The room code of two players, and what they tell each other (resources/js/maze/link.js): node --test tests/js/link.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enterRoom, LONG, makeRoom } from '../../resources/js/maze/link.js';

const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
const enter = (code) => new Promise((go) => { enterRoom(code, { start: (link, seed) => go({ link, seed }), wrong: () => go(null) }); });
/* A room, and somebody who goes in with the right code */
async function pair(seed = 7) {
    let host;
    const room = makeRoom({ seed, start: (link) => { host = link; } });
    const guest = await enter(room.code);
    await wait(30);
    return { room, host, guest: guest.link, seed: guest.seed };
}

test('the code is six numbers, and brings both into the same maze', async () => {
    const { room, host, guest, seed } = await pair(123456);
    assert.match(room.code, new RegExp(`^\\d{${LONG}}$`));
    assert.equal(seed, 123456);
    assert.deepEqual([host.first, guest.first], [true, false]);
    host.close();
});

test('a wrong code opens nothing', async () => {
    const room = makeRoom({ seed: 1, start: () => assert.fail('somebody came in') });
    assert.equal(await enter(room.code === '000000' ? '000001' : '000000'), null);
    room.close();
});

test('a code works only once', async () => {
    const { room, host } = await pair();
    assert.equal(await enter(room.code), null);
    host.close();
});

test('only one of two gets in when both are at the door', async () => {
    let started = 0;
    let host;
    const room = makeRoom({ seed: 3, start: (link) => { started++; host = link; } });
    const both = await Promise.all([enter(room.code), enter(room.code)]);
    assert.equal(both.filter(Boolean).length, 1);
    assert.equal(started, 1);
    host.close();
});

test('what one says before the other listens is not lost', async () => {
    const { host, guest } = await pair();
    host.send({ kind: 'door', i: 4 });
    await wait(30);
    const heard = [];
    guest.listen((what) => heard.push(what), () => {});
    host.send({ kind: 'at', x: 1 });
    await wait(30);
    assert.deepEqual(heard, [{ kind: 'door', i: 4 }, { kind: 'at', x: 1 }]);
    host.close();
});

test('two rooms do not hear each other', async () => {
    const [a, b] = [await pair(1), await pair(2)];
    b.guest.listen(() => assert.fail('that was for the other room'), () => assert.fail('nobody left this room'));
    a.host.send({ kind: 'at' });
    a.host.close();
    await wait(30);
    b.guest.close();
});

test('who leaves is gone for the other one too, and says why', async () => {
    const { host, guest } = await pair();
    const why = new Promise((go) => { host.listen(() => {}, go); });
    guest.close('out');
    assert.equal(await why, 'out');
    host.send({ kind: 'at' }); // nobody hears it, and nothing breaks
    host.close();
});
