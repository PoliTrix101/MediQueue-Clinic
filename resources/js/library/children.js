/* The girl, the boy and the doll of the maze, as ghosts of the library. How they look is in resources/js/maze/kids.js. Here is how they come at you.
   They run on the floor, and jump up to your face at the end. While your time runs out, theirs opens in slow motion, further with every second.
   Only after a mistake all of it flies open and comes at you. In low-scare mode nothing of that happens: they walk to you, and wait. */

import { buildKid, Kid } from '../maze/kids.js';
import { breathe } from '../maze/nurse.js';
import { POPS, SHUT } from '../maze/petals.js';
import { RULES, slowly } from './quiz.js';

export const CHILDREN = ['girl', 'boy', 'doll'];
export const OPENS = { dark: 0.14, cracks: 0.6, wide: 0.2, all: 2.2 }; // seconds of the scare: black, then the face cracks (as much as it had not yet), and flies open. all: how long it takes
const FACE = [0, 0.15, 0.3, 0.4, 0.5, 0.64]; // how far it is open after every second: two of cracks (SHUT), then plate after plate, and then what is in it pushes out
const SLOW = 0.4; // everything about them is in slow motion then
const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
const ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };

/* They need a few seconds, so they are made while the menu is open. Everyone who is ready is put into `kids`. */
export async function makeChildren(engine, kids) {
    const real = engine.real?.child;
    const ready = (shape) => (shape.vao ? shape : engine.upload(shape)); // the real ones are on the graphics chip already
    for (const who of CHILDREN) {
        const [fine, coarse] = [await buildKid(who, false, real), await buildKid(who, true, real)];
        const parts = Object.fromEntries(Object.entries(fine).map(([part, shape]) => [part, ready(shape)]));
        for (const [part, shape] of Object.entries(coarse)) Object.assign(parts[part], { rough: ready(shape), near: 2 });
        kids[who] = new Kid(who, parts);
        await breathe();
    }
}

/* Seconds since the face flew open. Below 0: not yet. After the whole time it has cracked already, so it opens at once. */
export const sinceOpen = ({ time, left }) => time - OPENS.dark - OPENS.cracks * left / RULES.seconds;

/* One picture of a child. at: where. lift: how high its feet are. body: from haunt.js. sounds: { patter, plate, tears, opens, pop } */
export function moveChild(kid, s, { at: [x, z], turn, lift, body, visit, far, soft, still, eye, sounds }) {
    const { phase, time: t } = visit;
    const doll = kid.who === 'doll';
    const late = 1 - visit.left / RULES.seconds;
    const opened = soft ? 0 : slowly(FACE, visit.left); // it stays there when you answer
    const open = sinceOpen(visit);
    const was = kid.evil;
    let [evil, twitch, shiver, big, knife, reach] = [0, 0, 0, 1, 0, doll ? 0 : body.reach];
    if (soft) reach = 0;
    else if (phase === 'chase') [twitch, shiver, knife, reach] = [0.35 + 0.65 * body.low, 0.07 * body.low, 1, doll ? 0 : Math.max(body.reach, 0.8 * clamp(t * 2))];
    else if (phase === 'show' || phase === 'ask') [evil, twitch, knife, reach] = [opened, 0.1 + 0.25 * late, 0.3 + 0.6 * late, doll ? 0 : 0.35 + 0.3 * late];
    else if (phase === 'right') [evil, twitch, shiver, knife] = [opened * (1 - ease(t / 0.45)), 0.9, 0.09, 0.3]; // it does not want to go, and its face snaps shut
    else if (phase === 'scare') {
        const k = clamp(open / OPENS.wide);
        const ajar = Math.max(opened, SHUT);
        [evil, twitch, big, knife] = [open < 0 ? opened + (ajar - opened) * clamp((t - OPENS.dark) / (t - OPENS.dark - open)) : ajar + (1 - ajar) * k, open < 0 ? 0.5 : open < 0.3 ? 0.35 : 1, 1 + 0.16 * k, k];
        [shiver, reach] = [open < 0 ? 0.02 : 0.035, doll || open < 0 ? 0 : 0.55];
        if (open >= 0 && open - s < 0) sounds.opens(kid.who);
    } else if (phase === 'wrong') [evil, twitch, shiver, big, knife] = [1, 0.8, 0.03, 1.16, 1];
    if (still) [twitch, shiver] = [twitch * 0.35, shiver * 0.35];
    POPS.forEach((at, i) => { if (evil < 0.9 && was < at && evil >= at) sounds.plate(doll, (phase === 'scare' ? 0.8 : 0.4) + 0.03 * i); });
    if (phase === 'right' && kid.who === 'boy' && !kid.pop) { kid.pop = true; sounds.pop(kid.balloonAt); }
    kid.steps = (kid.steps ?? 0) + (lift < 0.05 ? body.speed * s : 0);
    if (kid.steps > 0.6) { kid.steps %= 0.6; sounds.patter([x, 0.05, z], doll); }
    Object.assign(kid, { x, z, turn, lift, evil, twitch, shiver, big, knife, reach, gone: body.gone, lies: 0, look: eye, speed: Math.min(body.speed, 4.4), smooth: phase !== 'chase' || far < 2 });
    kid.pose(phase === 'ask' && !soft ? s * SLOW : s);
}
/* How much of the picture is like an old video tape: [tape, snow] */
export function onTape(visit, soft, still) {
    const { phase, time: t, left } = visit;
    if (phase === 'ask' && !soft) return [slowly([0, 0, 0, 0.1, 0.22, 0.4], left) * (still ? 0.45 : 1), 0];
    if (soft || !['scare', 'wrong'].includes(phase)) return [0, 0];
    const open = sinceOpen(visit);
    const snow = phase === 'wrong' ? 0 : t < OPENS.dark + 0.05 ? 1 : open > 0 && open < 0.07 ? 0.75 : 0;
    return [(phase === 'wrong' ? 0.55 : open < 0 ? 0.6 : 0.78) * (still ? 0.45 : 1), still ? 0 : snow];
}
