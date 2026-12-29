/* The rules of Educational Horror Mode (resources/js/library/quiz.js): node --test tests/js/quiz.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { enough, makeCountdown, makeQuestion, makeRun, makeVisit, pointsFor, RULES, slowly } from '../../resources/js/library/quiz.js';

/* The real starter list, so a mistake in it is found here too */
const seeder = readFileSync(new URL('../../database/seeders/LibraryMedicineSeeder.php', import.meta.url), 'utf8');
const ALL = [...seeder.matchAll(/^\s+\['([^']+)', '([^']+)', '([^']+)', '([^']+)'\],/gm)].map(([, name, drug_class, definition, common_use], i) => ({ id: i + 1, name, drug_class, definition, common_use }));

/* A clock that only goes when the test says so */
function fakeClock() {
    let [time, id] = [0, 0];
    const alarms = new Map();
    return {
        now: () => time, later: (act, ms) => { alarms.set(++id, [time + ms, act]); return id; }, cancel: (one) => alarms.delete(one), alarms,
        go(ms, ring = true) { time += ms; if (ring) for (const [one, [at, act]] of [...alarms]) if (at <= time && alarms.delete(one)) act(); },
    };
}
const QUESTION = { answer: 2, right: ALL[0], choices: [1, 2, 3, 4].map((id) => ({ id, text: `${id}` })) };
function visitAt(phase, options = {}) {
    const clock = fakeClock();
    const phases = [];
    const visit = makeVisit(QUESTION, (one) => phases.push(one), { clock, ...options });
    while (visit.phase !== phase && !(visit.phase === 'show' && phase === 'ask')) { visit.live(0.05); if (visit.phase === 'chase' && phase !== 'chase') visit.here(); }
    if (phase === 'ask') visit.shown();
    return { visit, clock, phases };
}

test('the starter list has ten medicines that can all be told apart', () => {
    assert.equal(ALL.length, 10);
    for (const part of ['name', 'definition']) assert.equal(new Set(ALL.map((one) => one[part].toLowerCase())).size, 10);
    assert.ok(enough(ALL));
    assert.ok(!enough(ALL.slice(0, 3)));
});

test('questions only ask about collected books, with four different choices and one right answer', () => {
    const kinds = new Set();
    const places = new Set();
    for (let i = 0; i < 20000; i++) {
        const books = [...ALL].sort(() => Math.random() - 0.5).slice(0, 3 + (i % 8));
        const { kind, right, answer, choices, text, quote } = makeQuestion(books, ALL);
        const mine = new Set(books.map(({ id }) => id));
        kinds.add(kind); places.add(answer);
        assert.ok(mine.has(right.id));
        assert.equal(choices.length, 4);
        assert.equal(new Set(choices.map((one) => one.text.toLowerCase())).size, 4);
        const fits = choices.filter(({ id }) => id === right.id);
        assert.equal(fits.length, 1);
        assert.equal(choices[answer], fits[0]);
        assert.equal(fits[0].text, kind === 'what' ? right.definition : right.name);
        assert.ok(kind === 'what' ? text === `What is ${right.name}?` : quote === right.definition);
        assert.equal(choices.filter(({ id }) => !mine.has(id)).length, Math.max(0, 4 - books.length)); // only what is missing comes from other books
    }
    assert.deepEqual([...kinds].sort(), ['what', 'which']);
    assert.equal(places.size, 4);
});

test('two medicines that say the same are never both a choice', () => {
    const twins = [...ALL.slice(0, 4), { id: 90, name: 'Acetaminophen', drug_class: 'x', definition: ` ${ALL[0].definition.toUpperCase()} `, common_use: 'x' }];
    for (let i = 0; i < 3000; i++) {
        const { right, choices } = makeQuestion(twins.slice(0, 3), twins);
        if (right.id === 1) assert.ok(!choices.some(({ id }) => id === 90)); // it would be right as well
        assert.equal(new Set(choices.map(({ text }) => text.trim().toLowerCase())).size, 4);
    }
});

test('the countdown starts once, never goes below 0 and ends once', () => {
    const clock = fakeClock();
    let ends = 0;
    const timer = makeCountdown(5, () => ends++, clock);
    clock.go(60000);
    assert.equal(timer.left, 5); // it did not start by itself
    assert.equal(timer.start(), true);
    clock.go(2000);
    assert.equal(timer.start(), false);
    assert.equal(timer.left, 3); // and a second start does not begin again
    assert.equal(clock.alarms.size, 1);
    clock.go(9000, false); // the page was late
    assert.equal(timer.left, 0);
    timer.tick(); timer.tick();
    clock.go(9000);
    assert.equal(ends, 1);
    assert.equal(timer.left, 0);
    assert.equal(timer.start(), false);
});

test('the time does not run before the question and all choices are shown', () => {
    const { visit, clock, phases } = visitAt('show');
    assert.deepEqual(phases, ['silence', 'chase', 'show']);
    clock.go(60000);
    for (let i = 0; i < 100; i++) visit.live(1);
    assert.equal(visit.phase, 'show');
    assert.equal(visit.left, 5);
    assert.equal(visit.answer(2), false); // and nobody can answer yet
    assert.equal(visit.shown(), true);
    assert.equal(visit.shown(), false);
    clock.go(1500);
    assert.equal(visit.left, 3.5);
});

test('a right answer ends well, and only the first answer counts', () => {
    const { visit, clock, phases } = visitAt('ask');
    clock.go(1000);
    assert.equal(visit.answer(2), true);
    assert.equal(visit.answer(0), false);
    assert.equal(visit.right, true);
    assert.equal(visit.points, 140);
    clock.go(60000); // the old countdown must not end it again
    for (let i = 0; i < 60; i++) visit.live(0.05);
    assert.deepEqual(phases.slice(-3), ['ask', 'right', 'over']);
    assert.equal(visit.left, 4);
});

test('she comes to you first, and is only in your face after a mistake', () => {
    const { visit, phases } = visitAt('chase');
    assert.deepEqual(phases, ['silence', 'chase']);
    assert.equal(visit.shown(), false); // no question while she is on her way
    assert.equal(visit.answer(2), false);
    visit.live(1);
    assert.equal(visit.phase, 'chase');
    assert.equal(visit.here(), true);
    assert.equal(visit.here(), false);
    assert.equal(visit.phase, 'show');
    const lost = visitAt('chase').visit; // she never gets there: the game must not wait for ever
    for (let i = 0; i < 200; i++) lost.live(0.05);
    assert.equal(lost.phase, 'show');
    const good = visitAt('ask');
    good.visit.answer(2);
    for (let i = 0; i < 80; i++) good.visit.live(0.05);
    assert.ok(!good.phases.includes('scare'));
});

test('a wrong answer and no answer are both a mistake', () => {
    const wrong = visitAt('ask');
    assert.equal(wrong.visit.answer(1), true);
    assert.equal(wrong.visit.answer(2), false);
    const late = visitAt('ask');
    late.clock.go(5000);
    assert.equal(late.visit.answer(2), false);
    for (const [{ visit, phases }, picked] of [[wrong, 1], [late, null]]) {
        assert.equal(visit.right, false);
        assert.equal(visit.points, 0);
        assert.equal(visit.picked, picked);
        for (let i = 0; i < 120; i++) visit.live(0.05);
        assert.deepEqual(phases.slice(-4), ['ask', 'scare', 'wrong', 'over']);
    }
    const strange = visitAt('ask').visit;
    for (const k of [-1, 4, 1.5, NaN, undefined]) assert.equal(strange.answer(k), false);
});

test('points: 100, and up to 50 for speed', () => {
    assert.equal(pointsFor(5), 150);
    assert.equal(pointsFor(2.5), 125);
    assert.equal(pointsFor(0), 100);
    assert.equal(pointsFor(-3), 100);
});

test('she comes every 20 to 45 seconds, and only after three books', () => {
    const run = makeRun(ALL);
    const walk = () => { let t = 0; while (!run.due(0.1)) if ((t += 0.1) > 100) return null; return t; };
    run.collect(run.shelf[0]); run.collect(run.shelf[1]);
    assert.equal(walk(), null);
    run.collect(run.shelf[2]);
    const times = Array.from({ length: 300 }, walk);
    assert.ok(Math.min(...times) >= 19.8 && Math.max(...times) <= 45.1);
    assert.ok(Math.max(...times) - Math.min(...times) > 20); // by chance, not always the same
});

test('ten books, then five right answers win', () => {
    const run = makeRun(ALL);
    for (const book of run.shelf) { assert.equal(run.final, null); assert.ok(run.collect(book)); assert.ok(!run.collect(book)); }
    assert.equal(run.wait, RULES.last);
    const asked = [];
    for (let i = 1; i <= 5; i++) { const question = run.ask(); asked.push(question.right.id); assert.equal(run.settle({ right: true, points: 120, question }), i < 5 ? 'again' : 'won'); }
    assert.equal(new Set(asked).size, 5); // five different medicines
    assert.equal(run.score, 600);
});

test('three lives: the third mistake ends the run', () => {
    const run = makeRun(ALL);
    run.shelf.slice(0, 4).forEach((book) => run.collect(book));
    const asked = [];
    for (const [next, lives] of [['walk', 2], ['walk', 1], ['lost', 0]]) {
        const question = run.ask();
        asked.push(question.right.id);
        assert.equal(run.settle({ right: false, points: 0, question }), next);
        assert.equal(run.lives, lives);
        assert.equal(run.missed, question.right);
    }
    assert.deepEqual(run.misses, asked);
    assert.equal(run.score, 0);
});

test('a mistake in the final round costs a life, and she still wants five right answers', () => {
    const run = makeRun(ALL);
    run.shelf.forEach((book) => run.collect(book));
    const says = (right) => run.settle({ right, points: right ? 100 : 0, question: run.ask() });
    assert.deepEqual([true, false, true, true, false, true].map(says), Array(6).fill('again'));
    assert.equal(run.lives, 1);
    assert.equal(says(true), 'won');
    const other = makeRun(ALL);
    other.shelf.forEach((book) => other.collect(book));
    assert.deepEqual([false, false, false].map((right) => other.settle({ right, points: 0, question: other.ask() })), ['again', 'again', 'lost']);
});

test('a new run has nothing of the old one', () => {
    const old = makeRun(ALL);
    old.shelf.forEach((book) => old.collect(book));
    old.settle({ right: true, points: 150, question: old.ask() });
    old.settle({ right: false, points: 0, question: old.ask() });
    const { shelf, ...fresh } = JSON.parse(JSON.stringify(makeRun(ALL)));
    assert.equal(shelf.length, 10);
    assert.deepEqual(fresh, { books: [], score: 0, correct: 0, lives: 3, asked: [], final: null, missed: null, misses: [], visit: null, wait: null });
});

test('with more medicines a run has ten of them, and with fewer all', () => {
    const many = Array.from({ length: 40 }, (_, id) => ({ id, name: `n${id}`, definition: `d${id}` }));
    assert.equal(makeRun(many).shelf.length, 10);
    const few = makeRun(many.slice(0, 4));
    few.shelf.forEach((book) => few.collect(book));
    for (let i = 0; i < 5; i++) assert.ok(few.ask());
});

test('a child takes longer to scare you, and nothing else about the visit changes', () => {
    const plain = makeVisit(QUESTION, () => {}).long;
    const child = makeVisit(QUESTION, () => {}, { longer: { scare: 2.2 } }).long;
    assert.deepEqual(child, { ...plain, scare: 2.2 });
    assert.notEqual(makeVisit(QUESTION, () => {}).long.scare, 2.2);
});

test('the face opens slowly: a step every second, never back, and all of it only when the time is up', () => {
    const list = [0, 0.15, 0.3, 0.4, 0.5, 0.64];
    list.forEach((goal, second) => assert.ok(Math.abs(slowly(list, RULES.seconds - second) - goal) < 1e-9, `after ${second} seconds`));
    let last = 0;
    for (let left = 5; left >= 0; left -= 0.01) { const now = slowly(list, left); assert.ok(now >= last - 1e-9 && now - last < 0.004, `at ${left}`); last = now; }
    assert.deepEqual([slowly(list, 7), slowly(list, -1)], [0, 0.64]);
});
