/* Your mind. The less of it is left, the less you can trust what you see and hear. What this file shows is never real, and cannot hurt you. */

import * as sound from './audio.js';
import { place } from './engine.js';

const between = (low, high) => low + Math.random() * (high - low);

/* tools: { maze, you, fake (a second body of the nurse), eyes (a shape), say(words), calm() } */
export function makeMind({ maze, you, fake, eyes, say, name }) {
    const mind = { fear: 0, tear: 0, black: 0, things: [], seen: null };
    let next = 14;
    let watching = []; // pairs of eyes in the dark
    let time = 0;
    const WORDS = [`${name}…`, 'SHE IS BEHIND YOU', 'you never left the waiting room', `she is looking for you, ${name}`, 'DO NOT BLINK', 'that was not your footstep', 'TURN AROUND', 'she remembers your name', 'the pills are not helping', 'LIE DOWN'];

    /* A spot so far away, in this direction from where you look, that you can see from here */
    function open(low, high, from, to) {
        for (let tries = 0; tries < 60; tries++) {
            const [turn, far] = [you.turn + between(from, to) * (Math.random() < 0.5 ? 1 : -1), between(low, high)];
            const [x, z] = [you.x + Math.sin(turn) * far, you.z + Math.cos(turn) * far];
            const cell = maze.cellAt(x, z);
            const [mx, mz] = maze.middle(cell);
            if (Math.hypot(x - mx, z - mz) < 0.8 && x > 0 && z > 0 && x < maze.size * 3 && z < maze.size * 3 && maze.sees(you.x, you.z, x, z)) return [x, z];
        }
        return null;
    }
    const looksAt = (x, z, close = 0.9) => { const far = Math.hypot(x - you.x, z - you.z) || 1; return ((x - you.x) * you.ahead[0] + (z - you.z) * you.ahead[2]) / far > close; };
    function show(kind, spot, rear = 0) {
        mind.seen = { kind, time: 0, looked: 0 };
        fake.put(...spot, Math.atan2(you.x - spot[0], you.z - spot[1]));
        Object.assign(fake, { gone: kind === 'behind' ? 0 : 1, rear, reach: rear, jaw: 1, lift: 0, spread: 0, cling: kind === 'stare' && !rear && Math.random() < 0.6 ? 2 : 0 });
        fake.climb = fake.cling;
    }

    /* What can happen, and how lost you must be for it */
    const EVENTS = [
        [0.12, 2, () => say(WORDS[Math.floor(Math.random() * WORDS.length)])],
        [0.12, 2, () => { mind.black = between(0.8, 2.2); }],
        [0.18, 3, () => { const spot = open(5, 13, 0, 1.1); if (spot) watching.push({ at: [spot[0], between(0.3, 1.7), spot[1]], life: between(3, 8), gone: 1 }); return spot; }],
        [0.25, 2, () => { const back = you.turn + Math.PI; for (let i = 0; i < 5; i++) setTimeout(() => sound.step([you.x + Math.sin(back) * (3.4 - i * 0.6), 0, you.z + Math.cos(back) * (3.4 - i * 0.6)], 'far', 1), i * 430); }],
        [0.3, 3, () => { const spot = open(7, 14, 0, 0.5); if (spot && !mind.seen) show('stare', spot, Math.random() < 0.4 ? 1 : 0); return spot; }],
        [0.45, 2, () => { mind.tear = 1; sound.whisper([you.x, 1.6, you.z], 1.2); }],
        [0.5, 3, () => { const spot = open(6, 13, 0, 3.14); if (spot && !mind.seen) { show('rush', spot); sound.scream([spot[0], 0.5, spot[1]], 1.3, 0.7); } return spot; }],
        [0.62, 3, () => { const spot = open(1.3, 2.6, 2.7, 3.14); if (spot && !mind.seen) { show('behind', spot, 1); sound.whisper([spot[0], 1.5, spot[1]], 1.4); } return spot; }],
    ];

    /* Every frame. world: { light, her, hunt } */
    mind.live = (s, { light, her, hunt, drain, final, still }) => {
        time += s;
        // Losing it, and getting it back
        let loss = 0.09;
        if (!you.torch && light < 0.12 && !you.hidden) loss += 0.75;
        else if (light > 0.45 && !hunt) loss -= 0.35;
        if (her) {
            if (her.far < 9 && her.state !== 'away') loss += 0.9 * (1 - her.far / 9);
            if (her.state !== 'away' && her.state !== 'vanish' && her.open && her.far < 18 && looksAt(her.body.x, her.body.z, 0.75)) loss += 2.2;
            if (hunt) loss += 1.1;
        }
        you.sanity = Math.min(Math.max(you.sanity - loss * (loss > 0 ? drain : 1) * s, 0), 100);
        const fear = Math.min(1, Math.max(0, (82 - you.sanity) / 78));
        mind.fear += (fear - mind.fear) * (1 - Math.exp(-s * 1.4));
        mind.tear = Math.max(0, mind.tear - s * 1.5);
        mind.black = Math.max(0, mind.black - s);

        next -= s * (0.35 + 1.5 * mind.fear);
        if (next <= 0 && !still && !you.frozen) {
            next = between(5, 11);
            const all = EVENTS.filter(([least]) => mind.fear >= least).flatMap((one) => Array(one[1]).fill(one));
            if (all.length) {
                const one = all[Math.floor(Math.random() * all.length)];
                if (one[2]() === null) next = 1;
                else you.sanity = Math.max(0, you.sanity - 1.2 * drain);
            }
        }

        const { seen } = mind;
        if (seen) {
            seen.time += s;
            const far = Math.hypot(fake.x - you.x, fake.z - you.z);
            const looked = looksAt(fake.x, fake.z, seen.kind === 'behind' ? 0.6 : 0.93);
            if (looked) seen.looked += s;
            let leaves = seen.leaves;
            if (seen.kind === 'stare') leaves ||= seen.looked > 0.9 || far < 4.5 || seen.time > 9;
            else if (seen.kind === 'behind') {
                if (looked && !seen.hit) { seen.hit = true; mind.tear = 1; sound.sting(0.8); you.sanity = Math.max(0, you.sanity - 3 * drain); }
                leaves ||= seen.looked > 0.32 || seen.time > 5 || far > 3.8;
            } else {
                fake.speed = 5.2;
                fake.turn = Math.atan2(you.x - fake.x, you.z - fake.z);
                [fake.x, fake.z] = maze.push(fake.x + Math.sin(fake.turn) * fake.speed * s, fake.z + Math.cos(fake.turn) * fake.speed * s, 0.24);
                if (far < 1.1 && !seen.leaves) { mind.tear = 1; you.shake = 0.7; sound.sting(0.6); you.sanity = Math.max(0, you.sanity - 4 * drain); }
                leaves ||= far < 1.1 || seen.time > 4.5;
            }
            if (leaves && !seen.leaves) { seen.leaves = true; seen.end = seen.time + 0.7; }
            fake.gone += ((leaves ? 1 : 0) - fake.gone) * (1 - Math.exp(-s * (leaves ? 7 : 3)));
            fake.look = you.eye;
            fake.jaw = seen.kind === 'stare' ? 0.8 : 2;
            if (seen.kind !== 'rush') fake.speed = 0;
            if (leaves && seen.time > seen.end) mind.seen = null;
        }
        watching = watching.filter((one) => {
            one.life -= s;
            const [x, , z] = one.at;
            const far = Math.hypot(x - you.x, z - you.z);
            const leaves = one.life < 0 || far < 3 || (you.torch && looksAt(x, z, 0.965));
            one.gone += ((leaves ? 1 : 0) - one.gone) * (1 - Math.exp(-s * (leaves ? 9 : 2)));
            one.life = leaves ? Math.min(one.life, 0) : one.life;
            return one.life > -0.6;
        });
        const blink = (one) => (Math.sin(time * 1.3 + one.at[0] * 9) > 0.985 ? 1 : one.gone);
        mind.things = watching.map((one) => ({ shape: eyes, home: place(...one.at, Math.atan2(you.x - one.at[0], you.z - one.at[2])), light: 0, gone: blink(one) }));
        if (final) mind.fear = Math.max(mind.fear, 0.35);
    };
    return mind;
}
