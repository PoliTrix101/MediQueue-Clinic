/* Two players over the internet (maze-app/web/link.js and rooms.js), with pretended connections and a clock that runs as fast as we like:
   node --test tests/js/online.test.mjs */
import assert from 'node:assert/strict';
import { setMaxListeners } from 'node:events';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { enterRoom, LONG, makeRoom } from '../../maze-app/web/link.js';
import { makeRooms } from '../../maze-app/web/rooms.js';

const LIFE = 300; // seconds that Vercel lets a connection live
const SLOW = 90; // milliseconds from a player to the server
let servers = []; // Vercel can have more than one of them
let stored = new Map(); // what all of them can read
let store = () => true; // does that work?
const share = {
    get: (code) => new Promise((done, no) => setTimeout(() => (store() ? done(structuredClone(stored.get(code)) ?? null) : no(new Error('no store'))), 20)),
    set: (code, what) => new Promise((done, no) => setTimeout(() => { if (!store()) return no(new Error('no store')); stored.set(code, structuredClone(what)); done(); }, 20)),
};
function many(n) { servers = Array.from({ length: n }, () => makeRooms({ life: LIFE, share })); for (const one of servers) setInterval(() => one.pulse(), 5000); }
const anyone = () => Math.floor(Math.random() * servers.length);
const met = (a, b) => a.heard.length > 0 && b.heard.length > 0;
let route = () => 0; // which one a new connection gets
let works = () => true; // is there internet?
let calls = true; // can anybody make a new connection?
let open = new Set();

globalThis.location = { protocol: 'https:', host: 'the.game' };
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
const page = new EventTarget();
setMaxListeners(99, page, document); // some of the players in here never leave
globalThis.addEventListener = (...what) => page.addEventListener(...what);
globalThis.removeEventListener = (...what) => page.removeEventListener(...what);
globalThis.WebSocket = class {
    readyState = 0;
    bufferedAmount = 0;
    constructor(url) {
        assert.equal(url, 'wss://the.game/api/line');
        const server = servers[route()];
        this.there = { open: true, send: (text) => this.#later(() => { if (this.readyState < 2 && works()) this.onmessage?.({ data: text }); }), close: () => { this.there.open = false; this.#later(() => this.end()); } };
        this.server = server;
        setTimeout(() => {
            if (!works() || !calls || this.readyState) return this.end();
            open.add(this);
            this.readyState = 1;
            server.come(this.there, 'one address');
            setTimeout(() => this.there.close(), LIFE * 1000);
            this.onopen?.();
        }, SLOW * 3);
    }
    #later(what) { setTimeout(what, SLOW); }
    send(text) { assert.equal(this.readyState, 1); if (!this.off) this.#later(() => { if (this.there.open && works()) this.server.hear(this.there, text); }); }
    close() { this.#later(() => this.end()); this.readyState = Math.max(this.readyState, 2); }
    end() { if (this.readyState === 3) return; this.readyState = 3; open.delete(this); this.there.open = false; this.server.gone(this.there); this.onclose?.(); }
};

/* Lets the time go on, in small steps, because every promise wants its turn */
async function pass(seconds) { for (let t = 0; t < seconds * 1000; t += 50) { mock.timers.tick(50); await null; await null; } }

beforeEach(() => {
    let last = 7;
    mock.method(Math, 'random', () => { last = (last * 48271) % 2147483647; return last / 2147483647; }); // chance, but the same every time
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
    [route, works, calls, open, stored, store] = [() => 0, () => true, true, new Set(), new Map(), () => true];
    many(2);
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); });

function player() {
    const me = { heard: [], left: null, lines: [] };
    me.start = (link, seed) => { Object.assign(me, { link, seed }); link.listen((what) => me.heard.push(what), (why) => { me.left = why; }, (how, known) => me.lines.push(known === undefined ? how : [how, known])); };
    return me;
}
async function pair() {
    const [a, b] = [player(), player()];
    const room = makeRoom({ seed: 4242, start: a.start, late: () => { a.late = true; } });
    room.code.then((code) => { a.code = code; });
    await pass(1);
    enterRoom(a.code, { start: b.start, wrong: (why) => { b.wrong = why; } });
    await pass(1.5);
    return { a, b, room };
}
/* Both say something many times, and nothing may be missing */
async function talks(a, b, seconds) {
    const said = [];
    for (let i = 0; i < seconds * 20; i++) { said.push(i); a.link.send({ kind: 'took', i }); b.link.send({ kind: 'took', i }); await pass(0.05); } // as often as the game does
    await pass(1);
    return said;
}
const numbers = ({ heard }) => heard.map(({ i }) => i);

test('a code brings both into the same maze, and works once', async () => {
    const { a, b } = await pair();
    assert.match(a.code, new RegExp(`^\\d{${LONG}}$`));
    assert.deepEqual([a.link.first, b.link.first, b.seed], [true, false, 4242]);
    const c = player();
    enterRoom(a.code, { start: c.start, wrong: (why) => { c.wrong = why; } });
    await pass(1.5);
    assert.equal(c.wrong, 'code');
    assert.equal(c.link, undefined);
});

test('a game of twelve minutes: every connection ends after five, and nobody notices', async () => {
    const { a, b } = await pair();
    const said = await talks(a, b, 12 * 60);
    assert.deepEqual(numbers(a), said);
    assert.deepEqual(numbers(b), said);
    assert.deepEqual([a.left, b.left], [null, null]);
    assert.ok(!a.lines.some(([how]) => how === 'gone') && !b.lines.some(([how]) => how === 'gone'));
    assert.equal(open.size, 2);
});

test('the internet is gone for ten seconds: both are told, and then they go on', async () => {
    const { a, b } = await pair();
    works = () => false;
    for (const one of [...open]) one.end();
    await pass(10);
    assert.deepEqual([a.lines.at(-1), b.lines.at(-1)], ['gone', 'gone']);
    works = () => true;
    await pass(12);
    assert.deepEqual([a.lines.at(-1), b.lines.at(-1)], [['back', true], ['back', true]]);
    a.link.send({ kind: 'took', i: 1 });
    await pass(1);
    assert.deepEqual(numbers(b), [1]);
});

test('a line that is dead without a word is found out', async () => {
    const { a, b } = await pair();
    works = () => false; // nothing comes and nothing goes, but nobody hangs up
    await pass(30);
    works = () => true;
    await pass(15);
    a.link.send({ kind: 'took', i: 5 });
    b.link.send({ kind: 'took', i: 6 });
    await pass(1);
    assert.deepEqual([numbers(b), numbers(a), a.left, b.left], [[5], [6], null, null]);
});

test('they end on two servers, and find each other again', async () => {
    const { a, b } = await pair();
    let next = 0;
    route = () => next++ % 2;
    for (const one of [...open]) one.end();
    await pass(5);
    route = () => (Math.random() < 0.8 ? 0 : 1); // mostly the same one, like Vercel does it
    await pass(30);
    b.link.send({ kind: 'took', i: 9 });
    await pass(1);
    assert.deepEqual([numbers(a), a.left, b.left], [[9], null, null]);
});

test('a fresh code works, wherever the two end up', async () => {
    many(5);
    route = anyone;
    const all = [];
    for (let i = 0; i < 40; i++) {
        const [a, b] = [player(), player()];
        makeRoom({ seed: i, start: a.start, late: () => { a.late = true; } }).code.then((code) => { a.code = code; });
        all.push({ i, a, b });
    }
    await pass(2);
    assert.equal(new Set(all.map(({ a }) => a.code)).size, 40);
    for (const { a, b } of all) enterRoom(a.code, { start: b.start, wrong: (why) => { b.wrong = why; } });
    await pass(30);
    for (const { i, a, b } of all) { assert.deepEqual([b.wrong, b.seed, a.late], [undefined, i, undefined]); a.link.send({ kind: 'took', i }); b.link.send({ kind: 'took', i }); }
    await pass(1);
    for (const { i, a, b } of all) assert.deepEqual([numbers(a), numbers(b)], [[i], [i]]);
});

test('a code works once, also on another server, and a wrong one is refused at once', async () => {
    many(5);
    route = anyone;
    for (let i = 0; i < 10; i++) {
        const [a, b, c, d] = [player(), player(), player(), player()];
        makeRoom({ seed: i, start: a.start, late: () => {} }).code.then((code) => { a.code = code; });
        await pass(1.5);
        for (const one of [b, c]) enterRoom(a.code, { start: one.start, wrong: (why) => { one.wrong = why; } }); // both at the same moment
        await pass(12);
        assert.deepEqual([b, c].map(({ link }) => Boolean(link)).sort(), [false, true]);
        assert.deepEqual([b, c].map(({ wrong }) => wrong).sort(), ['code', undefined]);
        enterRoom(a.code, { start: d.start, wrong: (why) => { d.wrong = why; } });
        await pass(1);
        assert.equal(d.wrong, 'code');
        a.link.close();
    }
});

test('who made the room comes back to another server, and the code still works', async () => {
    many(3);
    const [a, b] = [player(), player()];
    makeRoom({ seed: 8, start: a.start, late: () => { a.late = true; } }).code.then((code) => { a.code = code; });
    await pass(1.5);
    route = () => 1;
    [...open][0].end(); // the phone was in another app
    await pass(5);
    assert.equal(a.late, undefined);
    route = anyone;
    enterRoom(a.code, { start: b.start, wrong: (why) => { b.wrong = why; } });
    await pass(12);
    assert.deepEqual([b.wrong, b.seed, Boolean(a.link)], [undefined, 8, true]);
    route = () => 0; // the first server must not take the code a second time
    let wrong;
    enterRoom(a.code, { start: () => assert.fail('twice'), wrong: (why) => { wrong = why; } });
    await pass(2);
    assert.equal(wrong, 'code');
});

test('the friend comes in while who made the room is away, and that one comes back somewhere else', async () => {
    many(4);
    const [a, b] = [player(), player()];
    makeRoom({ seed: 9, start: a.start, late: () => { a.late = true; } }).code.then((code) => { a.code = code; });
    await pass(1.5);
    calls = false;
    [...open][0].end();
    await pass(10);
    calls = true;
    route = () => 0;
    enterRoom(a.code, { start: b.start, wrong: (why) => { b.wrong = why; } });
    await pass(0.7);
    route = anyone;
    await pass(20);
    assert.deepEqual([b.wrong, b.seed, a.late, Boolean(a.link)], [undefined, 9, undefined, true]);
    a.link.send({ kind: 'took', i: 1 });
    b.link.send({ kind: 'took', i: 2 });
    await pass(1);
    assert.deepEqual([numbers(a), numbers(b)], [[2], [1]]);
});

test('both lose the line in the middle of a game and land anywhere: they are together again in some seconds', async () => {
    many(4);
    const longest = [];
    for (let i = 0; i < 12; i++) {
        route = () => 0;
        const { a, b } = await pair();
        route = anyone;
        for (const one of [...open]) one.end();
        let time = 0;
        while (!met(a, b) && time < 40) { a.link.send({ kind: 'took', i }); b.link.send({ kind: 'took', i }); await pass(0.5); time += 0.5; }
        assert.ok(met(a, b), `not in ${time} s`);
        assert.deepEqual([a.left, b.left], [null, null]);
        longest.push(time);
        a.link.close();
        b.link.close();
        await pass(1);
    }
    assert.ok(longest.sort((x, y) => x - y)[6] < 8, String(longest));
});

test('twelve minutes on five servers: nothing gets lost', async () => {
    const { a, b } = await (async () => { many(5); route = anyone; const both = [player(), player()]; makeRoom({ seed: 1, start: both[0].start, late: () => {} }).code.then((code) => { both[0].code = code; }); await pass(2); enterRoom(both[0].code, { start: both[1].start, wrong: assert.fail }); await pass(15); return { a: both[0], b: both[1] }; })();
    const said = await talks(a, b, 12 * 60);
    assert.deepEqual([numbers(a), numbers(b)], [said, said]);
    assert.ok(![a, b].some(({ lines }) => lines.includes('gone')));
});

test('a store that often says "I do not know" does not refuse a good code', async () => {
    many(5);
    route = anyone;
    const { get } = share;
    mock.method(share, 'get', async (code) => { const what = await get(code); return Math.random() < 0.3 ? null : what; });
    const all = [];
    for (let i = 0; i < 40; i++) { const [a, b] = [player(), player()]; makeRoom({ seed: i, start: a.start, late: () => { a.late = true; } }).code.then((code) => { a.code = code; }); all.push({ a, b }); }
    await pass(2);
    for (const one of [...open].slice(0, 15)) one.end(); // some of them come back on another server
    for (const { a, b } of all) enterRoom(a.code, { start: b.start, wrong: (why) => { b.wrong = why; } });
    await pass(40);
    assert.deepEqual(all.map(({ a, b }) => [b.wrong, a.late, Boolean(a.link && b.link)]), all.map(() => [undefined, undefined, true]));
});

test('without the store a code still works on its own server', async () => {
    store = () => false;
    const { a, b } = await pair();
    assert.deepEqual([b.seed, b.wrong, Boolean(a.link)], [4242, undefined, true]);
});

test('a new connection to another server does not part them', async () => {
    const { a, b } = await pair();
    route = () => (Date.now() - 1e12 < 260e3 ? 1 : 0); // for a while every new one goes to the wrong server
    const said = await talks(a, b, 6 * 60);
    assert.deepEqual([numbers(a), numbers(b)], [said, said]);
    assert.ok(!a.lines.some((how) => how === 'gone'));
});

test('who leaves is gone at once, and says why', async () => {
    for (const why of ['left', 'out']) {
        const { a, b } = await pair();
        b.link.close(why);
        await pass(1);
        assert.equal(a.left, why);
        assert.equal(b.left, null);
        assert.equal(servers[0].rooms.size, 0);
        assert.equal(open.size, 0);
    }
});

test('who never comes back has left after a while', async () => {
    const { a, b } = await pair();
    const theirs = [...open][1];
    Object.assign(theirs, { off: true, onclose: null, onmessage: null }); // their phone is switched off, and calls nobody any more
    calls = false;
    await pass(35);
    assert.equal(a.left, null);
    await pass(40);
    assert.equal(a.left, 'left');
    b.link.close();
});

test('you send the code from another app, and your phone closes the line meanwhile', async () => {
    const [a, b] = [player(), player()];
    const room = makeRoom({ seed: 7, start: a.start, late: () => { a.late = true; } });
    const code = await Promise.race([room.code, pass(1).then(() => room.code)]);
    works = () => false;
    [...open][0].end();
    await pass(20);
    works = () => true;
    enterRoom(code, { start: b.start, wrong: () => assert.fail('the room is still there') });
    await pass(6);
    assert.equal(b.seed, 7);
    a.link.send({ kind: 'took', i: 3 });
    await pass(1);
    assert.deepEqual([numbers(b), a.late], [[3], undefined]);
});

test('nobody comes: the room closes, and the code is dead', async () => {
    const a = player();
    const room = makeRoom({ seed: 7, start: a.start, late: () => { a.late = true; } });
    room.code.then((code) => { a.code = code; });
    await pass(280);
    assert.equal(a.late, undefined);
    await pass(30);
    assert.equal(a.late, true);
    let wrong;
    enterRoom(a.code, { start: () => assert.fail(), wrong: (why) => { wrong = why; } });
    await pass(4);
    assert.equal(wrong, 'code');
});

test('who guesses codes is stopped', async () => {
    const said = [];
    for (let i = 0; i < 12; i++) { enterRoom(String(i).padStart(6, '0'), { start: () => {}, wrong: (why) => said.push(why) }); await pass(3); }
    assert.equal(said.filter((why) => why === 'code').length, 8);
    assert.equal(said.at(-1), 'many');
});

test('without internet both are told', async () => {
    works = () => false;
    let wrong;
    enterRoom('123456', { start: () => {}, wrong: (why) => { wrong = why; } });
    const made = makeRoom({ seed: 1, start: () => {}, late: () => {} }).code.then(() => 'made', () => 'no line');
    await pass(2);
    assert.equal(wrong, 'line');
    assert.equal(await made, 'no line');
});

test('the server throws out who talks nonsense or too much', () => {
    const rooms = makeRooms();
    for (const text of ['x', '{}', 'null', '[]', '{"make":"a"}', '{"make":-1}', '{"again":"short","place":0}', `{"again":"${'a'.repeat(32)}","place":7}`, '{"__proto__":1}']) {
        const socket = { open: true, send() {}, close() { this.closed = true; } };
        rooms.come(socket, 'x');
        rooms.hear(socket, text);
        assert.ok(socket.closed, text);
    }
    const loud = { open: true, send() {}, close() { this.closed = true; } };
    rooms.come(loud, 'x');
    for (let i = 0; i < 200; i++) rooms.hear(loud, '>{}');
    assert.ok(loud.closed);
    assert.equal(rooms.rooms.size, 0);
});
