/* The body of the other player: it must be where they are, walk on its feet, and hold its flashlight to where they look (resources/js/maze/friend.js): node --test tests/js/friend.test.mjs */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bends, Friend, tell } from '../../resources/js/maze/friend.js';

const frame = 1 / 60;
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
/* Somebody walks for some seconds, and tells it twenty times a second. Their clock is not ours. how: [metres a second, crouched]. */
function walk(seconds, [pace, low = false, torch = true], each = () => {}, way = 0.4) {
    const friend = new Friend({});
    const you = { x: 10, z: 10, turn: way, height: -0.1, low, torch, battery: 50, hidden: null };
    let said = -1;
    for (let t = 0; t < seconds; t += frame) {
        you.x = 10 + Math.sin(way) * pace * t;
        you.z = 10 + Math.cos(way) * pace * t;
        if (t - said > 0.05) { friend.hear(tell(you, 5000 + t * 1000), 90000 + t * 1000 + 20 * Math.random()); said = t; }
        friend.live(frame, 90000 + t * 1000);
        if (t > 1.5) each(friend, you, t);
    }
    return { friend, you };
}
const ankle = (friend, k) => { const m = friend.bones.subarray([12, 13][k] * 16); const [x, y, z] = [k ? -0.095 : 0.095, 0.09, 0]; return [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]); };

for (const [name, how] of Object.entries({ walk: [2.05], run: [4.1], low: [1.05, true] })) test(`${name}: they are where they say, a moment later`, () => {
    walk(4, how, (friend, you) => {
        assert.equal(friend.how, name);
        assert.ok(Math.hypot(friend.x - you.x, friend.z - you.z) < how[0] * 0.24 + 0.02, 'too far behind');
        assert.ok(friend.gone < 0.01);
        for (const v of friend.bones) assert.ok(Number.isFinite(v));
    });
});

test('a foot on the floor does not slide', () => {
    const slides = [];
    let before = null;
    walk(5, [2.05], (friend) => {
        const now = [0, 1].map((k) => ankle(friend, k));
        const part = [0, 1].map((k) => ((friend.gait / 2 + k / 2) % 1));
        if (before) [0, 1].forEach((k) => { if (part[k] > 0.12 && part[k] < 0.4) slides.push(Math.hypot(now[k][0] - before[k][0], now[k][2] - before[k][2]) / frame); });
        before = now;
    });
    assert.ok(slides.length > 50);
    assert.ok(slides.reduce((sum, v) => sum + v, 0) / slides.length < 0.35, 'metres a second, while the body walks 2.05');
});

test('no foot goes through the floor or loses its leg', () => {
    for (const how of [[0], [2.05], [4.1], [1.05, true], [0, true]]) walk(4, how, (friend) => {
        for (const k of [0, 1]) {
            const [, y] = ankle(friend, k);
            assert.ok(y > 0.06 && y < 0.5, `${how}: the ankle is ${y} high`);
        }
        assert.ok(friend.headAt[1] > (how[1] ? 0.75 : 1.4) && friend.headAt[1] < (how[1] ? 1.25 : 1.75), `${how}: the head is ${friend.headAt[1]} high`);
    });
});

test('an elbow is as long as its bones, also when the hand is too far away', () => {
    for (const to of [[0, 0, 0.3], [0, -0.2, 0.1], [2, 1, 0]]) {
        const [mid, end] = bends([0, 0, 0], to, 0.29, 0.25, [0, -1, -0.5]);
        assert.ok(Math.abs(far([0, 0, 0], mid) - 0.29) < 1e-6);
        assert.ok(Math.abs(far(mid, end) - 0.25) < 1e-6);
    }
});

test('the flashlight shines where they look, and only when it is on', () => {
    const { friend } = walk(3, [0]);
    const beam = friend.beam();
    const look = [Math.sin(0.4) * Math.cos(-0.1), Math.sin(-0.1), Math.cos(0.4) * Math.cos(-0.1)];
    assert.ok(far(beam.way, look) < 0.06, `${beam.way}`);
    assert.ok(far(beam.at, [friend.x, 1.25, friend.z]) < 0.75);
    assert.equal(walk(3, [0, false, false]).friend.beam(), null);
});

test('who hides in a locker is not seen, and who is too close is not looked into', () => {
    const { friend, you } = walk(3, [0]);
    assert.equal(friend.drawn(1, [you.x + 2, 1.6, you.z]).length, 1);
    assert.equal(friend.drawn(1, [you.x + 0.1, 1.6, you.z]).length, 0);
    you.hidden = {};
    for (let t = 3; t < 4; t += frame) { friend.hear(tell(you, 5000 + t * 1000), 90000 + t * 1000); friend.live(frame, 90000 + t * 1000); }
    assert.equal(friend.drawn(1, [you.x + 2, 1.6, you.z]).length, 0);
    assert.equal(friend.beam(), null);
});

test('when nothing comes over the line they stand still', () => {
    const { friend } = walk(3, [2.05]);
    for (let t = 3; t < 5; t += frame) friend.live(frame, 90000 + t * 1000);
    const [x, z] = [friend.x, friend.z];
    for (let t = 5; t < 6; t += frame) friend.live(frame, 90000 + t * 1000);
    assert.deepEqual([friend.x, friend.z], [x, z]);
    assert.ok(friend.move < 0.01);
});
