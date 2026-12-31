/* The horror game: it checks who you are, opens the menu, and runs the game.
   maze.js: the map. models.js: walls and things. engine.js: drawing. nurse.js: her body. ghost.js: her mind. sanity.js: your mind.
   link.js, share.js, friend.js and pair.js: a second player. kids.js: the three children. visit.js: what they want. voice.js: how they speak. gun.js: the tranq gun. player.js: walking. audio.js: sounds. ui.js: menus and bars. */

import { makeMaze } from './maze.js';
import { buildMaze, DOORS, ITEMS, paintMarks } from './models.js';
import { aimed, makeEngine, place } from './engine.js';
import { breathe, buildNurse, Nurse } from './nurse.js';
import { openPack } from './real.js';
import { houseChest, houseDoor, houseExit, houseShot, lightHouse, makeHouse } from './house.js';
import { asks, chestDrawn, CODE, lift, missing, signs, tells, unlock } from './chest.js';
import { buildKid, Kid } from './kids.js';
import { makeVisits, teach } from './visit.js';
import { makeScare } from './scare.js';
import { makeCorpse } from './corpse.js';
import { makeFall } from './fall.js';
import { makeBack } from './back.js';
import { makeGhost, MODES } from './ghost.js';
import { makeMind } from './sanity.js';
import { DARTS, makeGun, STUN } from './gun.js';
import { makeThrows } from './throws.js';
import { makeHands } from './hands.js';
import { keys, listenTo, lock, makePlayer, movePlayer, startOf } from './player.js';
import * as sound from './audio.js';
import * as ui from './ui.js';
import { watchTurn } from './turn.js';
import { enterRoom, LONG, makeRoom } from './link.js';
import { makeShare } from './share.js';
import { buildFriend, Friend, sane, tell } from './friend.js';
import { makePair } from './pair.js';

const { body } = document;
const canvas = document.querySelector('.view');
const { settings } = ui;
const RESTS = 1.35; // how much faster your stamina comes back than in the library
const SHOCK = 9; // seconds that her scream stays in your head, after a bullet was in hers. In the last three it gets better.
const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
const smooth = (now, goal, s, fast) => now + (goal - now) * (1 - Math.exp(-s * fast));

let engine;
let shapes;
let nurse; // her body, and the one that is only in your head
let fake;
let kids = {}; // the three children
let making = null; // they are built while you look at the menu
let corpse = null; // you, when you are dead (corpse.js)
let house = null; // everything that stands still in this maze, with real materials
let room = null; // two players: the code that waits for somebody, or the door that you knock on
let figure = null; // and how the other one looks
let user;
export let game = null; // the run that is on, or the picture behind the menu
let state = 'menu'; // or play, pause, dying, watch, over, end

export async function start() {
    const who = ui.verify(); // the card is on its way while the rest gets ready
    who.catch(() => {});
    await wait(1200); // it slides in first
    const pack = body.dataset.pack ? openPack(body.dataset.pack) : Promise.reject(new Error('No pack'));
    pack.catch(() => {});
    engine = makeEngine(canvas);
    shapes = Object.fromEntries(Object.entries({ ...ITEMS, ...DOORS }).map(([name, make]) => [name, engine.upload(make().pack())]));
    try { // without its pictures the maze looks like the old hospital that it was
        await engine.realize(await pack, matchMedia('(pointer: coarse)').matches);
        for (const [name, shape] of [...[0, 1, 2, 3].map((look) => [`houseDoor${look}`, houseDoor(look)]), ['houseExit', houseExit()], ['shot', houseShot()], ['chest', houseChest()], ['chestLid', houseChest(true)]]) shapes[name] = Object.assign(engine.upload(shape.pack()), { real: true });
        const { props } = engine.real;
        for (const name of ['book', 'medkit', 'pills', 'spare', 'inhaler', 'key', 'map', 'gun', 'dart', 'padlock', 'knife', 'carry', 'chair', 'television', 'frame', 'candlestick', 'trashbag']) shapes[name] = props[name];
        shapes.bullet = props.dart;
        shapes.pistol = props.hold;
    } catch (error) { console.error('The house could not be made.', error); }
    let skin = engine.real?.flesh?.shape;
    if (!skin) {
        engine.plain; // eslint-disable-line no-unused-expressions -- gets her old shader ready
        skin = engine.upload(await buildNurse());
        skin.rough = engine.upload(await buildNurse(true));
    }
    engine.check();
    [nurse, fake] = [new Nurse(engine, skin), new Nurse(engine, skin)];
    user = await who;
    listenTo(canvas, { press, touch: () => body.classList.add('is-touch'), lost: away }, () => ['play', 'watch'].includes(state));
    ui.options(() => {
        if (engine.graphics !== settings.graphics) tries = [[], []];
        engine.graphics = settings.graphics;
        sound.setVolumes({ master: settings.master / 100, ambient: settings.ambient / 100, effects: settings.effects / 100 });
    });
    for (const name of ['pointerdown', 'keydown']) addEventListener(name, () => { sound.wake(); sound.begin(); });
    document.addEventListener('click', ({ target }) => {
        const button = target.closest('[data-do], [data-mode], [data-use]');
        if (!button) return;
        if (button.dataset.mode) begin(button.dataset.mode);
        else if (button.dataset.use) pick(button.dataset.use);
        else DO[button.dataset.do]();
    });
    canvas.addEventListener('webglcontextlost', lost);
    document.querySelector('.join')?.addEventListener('submit', (event) => { event.preventDefault(); knock(event.target.code.value); });
    document.querySelector('#roomMode')?.addEventListener('change', () => { if (room) invite(); }); // the code that waits was for another maze
    menu();
    requestAnimationFrame(frame);
    body.classList.remove('is-checking');
    body.classList.add('is-ready');
    watchTurn(() => { if (state === 'play') pause(); else if (['loading', 'dying', 'ending'].includes(state)) return false; sound.sleep(); return true; });
    making = makeKids().catch((error) => console.error('The children could not be made.', error)).then(lying).then(() => { making = null; });
}
async function lying() { try { if (engine.real?.child) corpse = await makeCorpse(engine.real.child.dress); } catch (error) { console.error('The body could not be made.', error); } }
async function makeKids() {
    const real = engine.real?.child;
    const ready = (shape) => (shape.vao ? shape : engine.upload(shape)); // the real ones are on the graphics chip already
    for (const who of ['girl', 'boy', 'doll']) {
        const [fine, coarse] = [await buildKid(who, false, real), await buildKid(who, true, real)];
        const parts = Object.fromEntries(Object.entries(fine).map(([part, shape]) => [part, ready(shape)]));
        for (const [part, shape] of Object.entries(coarse)) Object.assign(parts[part], { rough: ready(shape), near: 2 });
        kids[who] = new Kid(who, parts); // now this one can stand in the picture behind the menu
    }
    await teach(breathe);
}

/* The graphics chip gave up. Your run is kept, and the page tries once more by itself, with less to draw. */
function lost() {
    keep();
    state = 'lost';
    const again = Date.now() - Number(sessionStorage.getItem('maze-lost') ?? 0) > 120000;
    sessionStorage.setItem('maze-lost', Date.now());
    if (!again) return ui.fail('The graphics of this computer stopped. Close all windows of the browser, open it again and come back.');
    try { localStorage.setItem('maze-options', JSON.stringify({ ...settings, graphics: 'low' })); } catch { /* then as before */ }
    location.reload();
}

const DO = {
    modes: () => ui.show('modes'), options: () => ui.show('options'), controls: () => ui.show('controls'), back: () => { nobody(); ui.goBack(); }, menu, resume,
    friend: () => { invites(''); figured(); ui.show('friend'); }, room: invite, halt: pause,
    continue: () => { const saved = read(); if (saved) begin(saved.mode, saved); }, retry: () => { if (!game.shared) return begin(game.mode.id); menu(); DO.friend(); }, // two need a new room
};


/* Two players in the same maze: link.js is the line between them, share.js is what is the same for both, and friend.js is how the other one looks and walks.
   What one of you takes is gone for the other. The books, the blocks, the map, the doors and the chest are for both, and you leave together. pair.js: there is
   one nurse for both of you, and the children visit you by turns. Who dies sees through the eyes of the other one, and it is over when both are dead. */
const TOGETHER = 4.5; // metres from the exit
const LEVELS = Object.keys(MODES);
const numberOf = (seed, id) => seed * 10 + LEVELS.indexOf(id); // the maze and how hard it is, as the one number that goes over the line
const opened = (link, number) => begin(LEVELS[number % 10] ?? 'none', null, { link, seed: Math.floor(number / 10) });

const figured = () => (figure ??= (async () => {
    const dress = engine.real?.child?.dress;
    const [fine, coarse] = [await buildFriend(dress), await buildFriend(dress, 2)].map((shape) => (shape.vao ? shape : engine.upload(shape)));
    return Object.assign(fine, { rough: coarse, near: 3.6 });
})());
const invites = (words, code = '') => {
    document.querySelector('.room-says').textContent = words;
    Object.assign(document.querySelector('.room-code'), { hidden: !code, textContent: code && `${code.slice(0, 3)} ${code.slice(3)}` });
};
function nobody() { room?.close(); room = null; }

/* A new room, and its code. An old code is dead then. */
async function invite() {
    nobody();
    const seed = numberOf(Math.floor(Math.random() * 1e8), document.querySelector('#roomMode').value);
    const mine = makeRoom({ seed, start: (link) => opened(link, seed), late: () => { room = null; invites('Nobody came, and the room is closed. Make a new one.'); } });
    room = mine;
    invites('Making a room…');
    try {
        const code = await mine.code; // it can come from a server
        if (room === mine) invites('Type this code in the other window. It works once.', code);
    } catch { if (room === mine) { nobody(); invites(NO.line); } }
}
const NO = { code: 'No room has this code. Maybe somebody used it already.', many: 'Too many wrong codes. Wait a minute.', line: 'The game cannot reach the other players. Check your internet and try again.' };
function knock(words) {
    const code = words.replace(/\D/g, '');
    nobody();
    if (code.length !== LONG) return invites(`The code has ${LONG} numbers.`);
    invites('Knocking…');
    room = enterRoom(code, { start: opened, wrong: (why = 'code') => { room = null; invites(NO[why]); } });
}

/* You wake up next to each other */
function meet({ link }, shape) {
    const { maze, you } = game;
    const run = game;
    const side = link.first ? 0.5 : -0.5;
    [you.x, you.z] = maze.push(you.x + Math.cos(you.turn) * side, you.z - Math.sin(you.turn) * side, 0.27);
    const share = makeShare(maze, link);
    const friend = new Friend(shape);
    const { use } = maze;
    maze.use = (door, ...how) => { use(door, ...how); run.mate?.share.door(door); }; // whoever does it: you, the nurse or a child
    // In the other window on this computer, or in the menu, nobody comes for you
    const plays = () => state === 'play' && !run.dead && !run.back.on && !run.scare.kind && !you.frozen && (document.hasFocus() || body.classList.contains('is-touch'));
    run.pair = makePair(run, { first: link.first, friend, nurse, kids, plays, note: (words) => { if (!run.dead) ui.note(words, 4600); }, stun: STUN, happens: () => { if (game === run) mourn(); } });
    Object.assign(run, { shared: true, mate: { link, share, friend, wait: 0, near: [] } });
    link.listen((what) => {
        if (game !== run || !run.mate) return;
        if (what.kind !== 'at') for (const [how, one] of share.hear(what)) NEWS[how](one);
        else if (sane(what)) { friend.hear(what, performance.now()); run.pair.hears(what); }
    }, (why) => {
        run.mate = null;
        run.pair.alone();
        if (game !== run || !['play', 'pause', 'watch'].includes(state)) return;
        if (why === 'out') return end(run.dead ? 'theirs' : 'both');
        if (run.dead) return over();
        ui.note(`Your friend left. You are alone in here now.${run.pair.inherit() ? ' What they had is yours.' : ''}`, 6000);
    }, (how, known) => { // the line broke, or it is back
        if (game !== run || !run.mate) return;
        if (how === 'gone') return ui.note('Your friend has no connection. Wait a moment.', 6000);
        share.all();
        if (known) { friend.again(); ui.note('Your friend is back.'); }
    });
}
/* The other one is dead. They lie where there is room for them. */
function mourn() {
    const { maze, you, mate, pair } = game;
    const { friend } = mate;
    const free = (turn) => [0.6, 1.1, 1.7].every((far) => { const [x, z] = [friend.x - Math.sin(turn) * far, friend.z - Math.cos(turn) * far]; const [a, b] = maze.push(x, z, 0.2); return Math.hypot(a - x, b - z) < 0.05 && maze.sees(friend.x, friend.z, x, z); }); // on their back
    friend.falls = [0, 1, -1, 2, -2, 3, -3, 4].map((k) => friend.body + k * Math.PI / 4).find(free) ?? friend.body;
    sound.thud();
    if (game.dead) { game.ends = 3; return; } // you see that too, and then it is over
    const more = pair.inherit();
    if (state === 'dying') return;
    you.shake = Math.max(you.shake, 0.4);
    ui.note(`Your friend is dead. ${more ? 'What they had is yours now. ' : ''}Get out of here.`, 6000);
}
/* You are dead, and the other one is not: you see what they see */
function watch() {
    const { you, fall, mind } = game;
    fall.end();
    Object.assign(you, { frozen: true, hp: 100, sanity: 100, stamina: 100, torch: false, hidden: null, forced: null, shake: 0, roll: 0 });
    Object.assign(mind, { fear: 0.15, tear: 0, black: 0, seen: null, things: [] });
    Object.assign(game, { gore: 0, hurt: 0, dark: 1, shock: 0, tired: false });
    state = 'watch';
    ui.show(null);
    ui.hush();
    if (document.pointerLockElement) document.exitPointerLock();
    body.classList.remove('is-playing', 'is-hiding', 'is-reading');
    body.classList.add('is-watching');
}
function watching(s) {
    const { you, maze, mate } = game;
    const { friend } = mate;
    if (game.ends && (game.ends -= s) <= 0) { game.ends = 0; return over(); }
    if (friend.lies > 0.02) { // dead too: from their feet
        const [a, b] = [Math.sin(friend.falls), Math.cos(friend.falls)];
        const [x, z] = maze.push(friend.x + a * 0.8, friend.z + b * 0.8, 0.2);
        const to = [friend.x - a * 0.8 - x, -1.35, friend.z - b * 0.8 - z];
        const long = Math.hypot(...to);
        return void Object.assign(you, { x, z, turn: friend.falls + Math.PI, eye: [x, 1.55, z], ahead: to.map((v) => v / long), speed: [0, 0] });
    }
    const close = 1 - Math.exp(-s * 14);
    const head = friend.lies > 0.02 && friend.headAt ? friend.headAt[1] : 1.62 - 0.67 * friend.low;
    const [sn, cs] = [Math.sin(friend.turn ?? 0), Math.cos(friend.turn ?? 0)];
    const c = Math.cos(friend.height ?? 0);
    const front = friend.hidden ? 0.36 : 0; // through the slats of the locker
    const jumps = Math.hypot(friend.x - you.x, friend.z - you.z) > 2;
    const eye = [friend.x + sn * front, (jumps ? head : you.eye[1] + (head - you.eye[1]) * close) + 0.014 * Math.sin(friend.gait * Math.PI * 2) * friend.move, friend.z + cs * front];
    Object.assign(you, { x: friend.x, z: friend.z, turn: friend.turn ?? 0, height: friend.height ?? 0, eye, ahead: [sn * c, Math.sin(friend.height ?? 0), cs * c], speed: [0, 0] });
    body.classList.toggle('is-hiding', Boolean(friend.hidden) && state === 'watch');
}
/* What the other one did, and what you notice of it */
const far = ([x, , z]) => !game.maze.sees(x, z, game.you.x, game.you.z);
const hinged = (how) => ({ x, z }) => sound.hinge([x, 1.1, z], how, far([x, 0, z]));
const NEWS = {
    unlock: hinged('unlock'), opens: hinged('opens'), shuts: hinged('shuts'), bursts: hinged('bursts'),
    took(one) {
        const { maze, you, mate, need } = game;
        const { friend } = mate;
        game.fly.push({ one, time: 0, to: () => [friend.x, 1.15, friend.z] });
        if (one.kind === 'book') {
            ui.flash('.hud-books', 'is-hit');
            if (game.count() >= need) { if (!game.final) finale(); } else if (!game.dead) ui.note(`Your friend found a book. ${need - game.count() === 1 ? 'One is' : `${need - game.count()} are`} still missing.`, 4200);
        } else if (game.dead) return;
        else if (one.kind === 'gun') {
            const many = you.bullets;
            game.pair.other.gun = true;
            if (game.pair.gives(many)) you.bullets = 0;
            ui.note(`Your friend has the tranq gun.${many ? ' Your bullets are theirs now.' : ''}`, 4500);
        } else if (one.kind === 'map') {
            you.map = true;
            ui.flash('[data-use="map"]', 'is-new');
            ui.note('Your friend found the map. Now both of you have it.', 5500);
        } else if (one.kind === 'block') {
            if (!missing(maze) && maze.chest) maze.chest.known = true;
            ui.note(`Your friend found a block. ${tells(maze)}${!missing(maze) && you.map ? ' It is on your map.' : ''}`, 5200);
        } else if (one.kind === 'key') ui.note('Your friend found a key.');
    },
    /* You both took it at once, and it is theirs. The map and the blocks are for both anyway. */
    lost({ kind }) {
        const { you } = game;
        if (kind === 'gun' && you.gun) { you.bullets = Math.max(0, you.gun.loaded + you.gun.darts - DARTS); you.gun = null; return ui.note('Your friend was faster, and has the gun.'); }
        if (kind === 'bullet') { if (you.gun?.darts) you.gun.darts--; else if (you.bullets) you.bullets--; return; }
        if (!(kind in LOST) || !you[kind]) return;
        you[kind]--;
        ui.note(`Your friend was faster. ${LOST[kind]}`);
    },
    chest({ x, z }) {
        sound.hinge([x, 0.4, z], 'lid', far([x, 0, z]));
        if (!game.dead) ui.note('BIT3B. Your friend opened the chest.', 4500);
    },
    exit() {
        game.exitSeen = true;
        Object.assign(game, { calls: 9, bell: 0 });
        ui.note(`Your friend is at the way out and waits for you. Follow the bell.${game.you.map ? ' It is on your map.' : ''}`, 6000);
    },
};
const LOST = { medkit: 'The health pack is gone.', pills: 'The pills are gone.', spare: 'The batteries are gone.', inhaler: 'The inhaler is gone.', key: 'The key is gone.' };
function accompany(s) {
    const { maze, you, mate } = game;
    const now = performance.now();
    mate.wait -= s;
    if (mate.wait <= 0) {
        mate.wait = 0.05;
        mate.link.send({ ...tell(game.dead ?? you, now), ...game.pair.says(Boolean(game.dead)) });
        mate.near = game.near(mate.friend.x, mate.friend.z);
    }
    mate.friend.live(s, now, (x, z, how) => sound.walks([x, 0.05, z], how, !maze.sees(x, z, you.x, you.z)));
    game.pair.live(s, Boolean(game.dead));
}

/* The mouse or the window is gone. Alone that stops the game. With two of you this window goes on, because you want to see the other one walk. Escape gives
   the mouse back and opens the menu, and the menu closes when you go to the other window. */
function away() {
    if (!game?.mate || !['play', 'pause'].includes(state) || (!document.hidden && document.hasFocus())) { if (state === 'play') pause(); return; }
    ui.show(null);
    body.classList.add('is-playing');
    state = 'play';
    ui.note('Click in this window to walk here.', 6000);
}


/* A run ------------------------------------------------------------------------------------------------------- */

const saveName = () => `maze-run-${user.id}`;
function read() { try { return JSON.parse(sessionStorage.getItem(saveName())); } catch { return null; } }
function forget() { try { sessionStorage.removeItem(saveName()); } catch { /* there was none */ } }
/* Keeps how far you are, until this tab closes */
function keep() {
    if (!game || game.title || game.shared || !['play', 'pause'].includes(state)) return; // a run of two cannot go on alone
    const { you, maze, mode } = game;
    const { hp, stamina, sanity, battery, torch, medkit, pills, spare, inhaler, key, map, gun, bullets } = you;
    const { x, z, turn } = game.back.on || (['grab', 'kid'].includes(game.scare.kind) && takesBack()) ? startOf(maze) : you; // who leaves in the middle of it wakes up there too
    try { sessionStorage.setItem(saveName(), JSON.stringify({ mode: mode.id, seed: maze.seed, you: { x, z, turn, hp, stamina, sanity, battery, torch, medkit, pills, spare, inhaler, key, map, gun, bullets }, caught: game.caught, doors: maze.doors.map((door) => door.want + (door.locked ? 2 : 0)), took: maze.loot.flatMap((one, i) => (one.took ? [i] : [])), been: [...game.been], exitSeen: game.exitSeen, chest: maze.chest && { open: maze.chest.want, known: maze.chest.known }, dropped: game.dropped, time: game.time })); } catch { /* then it is only not kept */ }
}

function build(mode, seed, saved = {}) {
    const maze = makeMaze(mode.size, seed, mode);
    engine.load(buildMaze(maze, Boolean(engine.real)), paintMarks(seed));
    const pieces = ['flat', 'solid', 'soft'];
    for (const block of house?.blocks ?? []) for (const name of pieces) engine.drop(block[name]);
    house = engine.real ? makeHouse(maze, engine.real) : null;
    for (const block of house?.blocks ?? []) for (const name of pieces) block[name] = engine.upload(block[name]);
    const you = makePlayer(maze, saved.you);
    const { chest } = maze;
    const first = maze.loot.findIndex(({ kind }) => kind === 'block');
    const before = chest && saved.took && !saved.chest; // a run from before there was a chest: it is open, and nobody needs its blocks
    for (const i of saved.took ?? []) maze.loot[before && i >= first ? i + CODE.length : i].took = true;
    if (before) for (const one of maze.loot) if (one.kind === 'block') one.took = true;
    if (before || saved.chest?.open) unlock(chest, true);
    if (saved.chest?.known) chest.known = true;
    (saved.doors ?? []).forEach((how, i) => { const door = maze.doors[i]; if (door && !door.gone) Object.assign(door, { open: how & 1, want: how & 1, locked: how > 1 }); });
    const inside = maze.room[maze.cellAt(you.x, you.z)];
    for (const door of maze.doors) if (door.locked && door.room === inside) door.locked = false; // never locked in
    const ghost = mode.see ? makeGhost(maze, mode, nurse) : null;
    const made = { mode, maze, you, ghost, been: new Set(saved.been), exitSeen: saved.exitSeen ?? false, dropped: saved.dropped ?? false, caught: saved.caught ?? 0, time: saved.time ?? 0, shock: 0, told: {}, lamps: new Float32Array(252), hue: house ? [1, 0.56, 0.25] : [0.86, 1, 0.9], hurt: 0, dark: 1, beat: 0, final: false, door: 0, clock: 0, fly: [] };
    made.mind = makeMind({ maze, you, fake, eyes: shapes.eyes, say: ui.say, name: user.name.split(' ')[0] });
    made.scare = makeScare(made, { nurse, fake, calm: () => settings.calm });
    made.fall = makeFall(made, { body: () => corpse, calm: () => settings.calm });
    made.back = makeBack(made, { nurse, kids, calm: () => settings.calm });
    for (const kid of Object.values(kids)) kid.put(-50, -50);
    made.visits = ghost && Object.keys(kids).length === 3 ? makeVisits(made, { kids, note: ui.note, say: ui.say }) : null;
    made.gun = makeGun(made, { nurse, fake, note: ui.note });
    made.hands = makeHands(made);
    made.need = mode.books;
    made.count = () => maze.loot.filter(({ kind, took }) => kind === 'book' && took).length;
    // Which lamps shine on a spot
    made.near = (x, z) => maze.lamps.flatMap((lamp, k) => {
        const far = Math.hypot(lamp.x - x, lamp.z - z);
        return lamp.state === 'dead' || far > 7.5 || !maze.sees(lamp.x, lamp.z, x, z) ? [] : [[k, 1.25 / (1 + far * far * 0.42)]];
    });
    made.shine = (list, rest = false) => list.reduce((sum, [k, strong]) => sum + (rest && house ? house.dim[k] / 2 : made.lamps[k]) * strong, 0); // rest: without the bulb that throws shadows
    for (const one of chest ? [...maze.loot, chest] : maze.loot) one.near = made.near(one.x, one.z);
    made.throws = ghost && mode.books ? makeThrows(made, { shapes, near: made.near, calm: () => settings.calm }) : null;
    made.exitNear = made.near(...maze.middle(maze.exit));
    for (const door of maze.doors) door.near = [-0.4, 0.4].map((off) => made.near(door.x + (door.along ? 0 : off), door.z + (door.along ? off : 0))); // on both sides
    for (const one of [nurse, fake]) { Object.assign(one, { cling: 0, lift: 0, spread: 0, rear: 0, reach: 0, low: 0, limp: 0 }); one.put(-50, -50); one.gone = 1; }
    return made;
}

/* mate: { link, seed } when you are two */
async function begin(id, saved = null, mate = null) {
    if (state === 'loading') return;
    state = 'loading';
    if (mate) room = null; else nobody(); // its line is the one between you now
    if (!saved && !mate) forget();
    lock(canvas); // only a press may do this, so it comes before the waiting
    body.classList.add('is-veiled', 'is-loading');
    ui.show(null);
    const [shape] = await Promise.all([mate && figured(), wait(720), making]);
    game = build({ ...MODES[id], id }, mate?.seed ?? saved?.seed ?? Math.floor(Math.random() * 1e9), saved ?? {});
    if (mate) meet(mate, shape);
    if (game.need && game.count() >= game.need) finale(true);
    await wait(200);
    body.classList.remove('is-veiled', 'is-loading');
    body.classList.add('is-playing');
    canvas.focus({ preventScroll: true });
    state = 'play';
    if (document.hidden) return pause();
    if (!saved) {
        const caught = document.pointerLockElement || body.classList.contains('is-touch'); // who made the room did not press anything just now, and then the browser does not give us the mouse
        ui.note(game.mate ? `You wake up on a cold floor. Your friend is next to you.${id === 'none' ? '' : ' Somebody is crawling in the dark.'}${caught ? '' : ' Click to look around.'}` : id === 'none' ? 'You wake up on a cold floor. Somewhere there is a way out.' : 'You wake up on a cold floor. Somebody is crawling in the dark.', 5200);
        sound.shut([game.you.x, 1, game.you.z]);
    }
}

function pause() {
    state = 'pause';
    keys.clear();
    keep();
    body.classList.remove('is-playing', 'is-reading', 'is-watching');
    if (document.pointerLockElement) document.exitPointerLock();
    document.querySelector('#pauseTitle').textContent = game.mate ? 'Your friend goes on' : 'Paused';
    ui.show('pause');
    sound.sleep();
}
function resume() {
    if (game.dead) { ui.show(null); body.classList.add('is-watching'); state = 'watch'; return; }
    lock(canvas);
    ui.show(null);
    body.classList.add('is-playing');
    canvas.focus({ preventScroll: true });
    state = 'play';
}

/* The menu, and behind it: a corridor with all of them in it. The children: metres in front of you, and to the right. */
const STANDS = { girl: [5, -0.5], boy: [4.5, 1.02], doll: [2.75, 1.16] };
function menu() {
    keep();
    nobody();
    game?.mate?.link.close();
    if (game) game.mate = null;
    state = 'menu';
    if (document.pointerLockElement) document.exitPointerLock();
    body.classList.remove('is-playing', 'is-watching', 'is-reading', 'is-hiding', 'is-veiled');
    ui.hush();
    document.querySelector('[data-do="continue"]').hidden = !read();
    if (!game?.title) {
        game = build({ ...MODES.none, id: 'none', size: 9, medkits: 0, pills: 0 }, 11);
        const { maze, you } = game;
        // The longest straight corridor
        let best = [0];
        for (let c = 0; c < maze.cells; c++) for (let way = 0; way < 4; way++) {
            let [i, j] = maze.at(c);
            let long = 0;
            while (maze.edge(i, j, way) === 0) { [i, j] = [i + [1, 0, -1, 0][way], j + [0, 1, 0, -1][way]]; long++; }
            if (long > best[0]) best = [long, c, way];
        }
        const [x, z] = maze.middle(best[1]);
        const turn = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][best[2]];
        Object.assign(you, { x, z, turn, eye: [x, 1.05, z] });
        Object.assign(game, { title: { x, z, turn }, dark: 1 });
        Object.assign(nurse, { rear: 0, reach: 0, spread: 0, lift: 0, jaw: 0.8, cling: 0 });
        nurse.put(x + Math.sin(turn) * 3.3 - Math.cos(turn) * 0.62, z + Math.cos(turn) * 3.3 + Math.sin(turn) * 0.62, turn + Math.PI + 0.25);
    }
    ui.show('menu');
}


/* What you do -------------------------------------------------------------------------------------------------- */

function press(code) {
    if (state === 'watch' && ['Escape', 'KeyP'].includes(code)) return pause();
    if (state !== 'play') return;
    const { you } = game;
    if (code === 'Escape' || code === 'KeyP') pause();
    else if (you.frozen) return;
    else if (code === 'KeyE') act();
    else if (code === 'KeyF') {
        if (!you.battery && you.spare) return change();
        sound.take('switch');
        if (you.battery) you.torch = !you.torch; else ui.note('The flashlight is empty. Find batteries.');
    }
    else if (code === 'KeyM') { if (!you.map) ui.note('You have no map. There is one somewhere in here.'); }
    else if (code === 'KeyR') { if (you.gun) game.gun.load(); else if (game.maze.chest?.holds.kind === 'gun') ui.note(`You have ${you.bullets ? 'bullets, but ' : ''}no gun. It is in the locked chest.`); }
    else if (code === 'Mouse' || code === 'Space') game.gun.shoot();
    else if (code === 'Gun') { if (you.gun?.loaded) game.gun.shoot(); else game.gun.load(); }
    else if (code === 'Digit1') use('medkit');
    else if (code === 'Digit2') use('pills');
    else if (code === 'Digit3') change();
    else if (code === 'Digit4') use('inhaler');
}

/* New batteries for the flashlight */
function change() {
    const { you } = game;
    if (!you.spare) return ui.note('You have no batteries. They lie somewhere in the maze.');
    if (you.battery > 90) return ui.note('The flashlight does not need them yet.');
    you.spare--;
    you.battery = 100;
    if (you.hidden) you.lit = true; else you.torch = true; // no light in a locker
    sound.take('insert');
    ui.note('New batteries. The light is back.');
    ui.flash('[data-use="torch"]', 'is-new');
    keep();
}

/* What it fills, by how much, how it sounds, and what the game says: used, not needed, and none left */
const USES = {
    medkit: ['hp', 45, 'medkit', 'Health pack used.', 'You are not hurt.', 'You have no health pack.', '.bar-health'],
    pills: ['sanity', 50, 'pills', 'You swallow the pills. The voices get quiet.', 'Your head is clear.', 'You have no insanity pills.', '.bar-sanity'],
    inhaler: ['stamina', 35, 'breath', 'You can breathe again.', 'You are not out of breath.', 'You have no inhaler.', '.bar-stamina'],
};
function use(what) {
    if (state !== 'play' || game.you.frozen) return;
    if (what === 'spare') return change();
    const { you } = game;
    const [bar, gain, noise, used, full, none, box] = USES[what];
    if (!you[what]) return ui.note(none);
    if (you[bar] > 96) return ui.note(full);
    you[what]--;
    you[bar] = Math.min(100, you[bar] + gain);
    sound.take(noise);
    ui.note(used);
    ui.flash(box, 'is-up');
}

/* A press on your things, at the bottom right. That is how it works on a phone. */
function pick(what) {
    if (what === 'torch') return press('KeyF');
    if (what === 'key') return act();
    if (what === 'gun') return press(game.you.gun ? 'Gun' : 'KeyR');
    if (what !== 'map') return use(what);
    press('KeyM');
    if (!keys.delete('KeyM')) keys.add('KeyM'); // open until the next press
}

/* What is in front of you: { words, act } or null */
function reach() {
    const { you, maze } = game;
    if (you.hidden) return { words: 'Get out', act: leaveLocker };
    const front = (x, y, z, far, close) => {
        const way = [x - you.eye[0], y - you.eye[1], z - you.eye[2]];
        const long = Math.hypot(...way);
        return Math.hypot(way[0], way[2]) < far && (way[0] * you.ahead[0] + way[1] * you.ahead[1] + way[2] * you.ahead[2]) / long > close && maze.sees(you.x, you.z, x, z) ? long : Infinity;
    };
    const { door } = maze;
    const inside = [door.x + Math.sin(door.turn) * 0.1, door.z + Math.cos(door.turn) * 0.1];
    if (front(inside[0], 1.2, inside[1], 1.9, 0.6) < 9) return { words: 'Open the exit', act: leave };
    const near = maze.lies().map((one) => [one.y < 0.5 ? front(one.x, one.y, one.z, 1.9, 0.62) : front(one.x, one.y, one.z, 1.75, 0.82), one]).sort((a, b) => a[0] - b[0])[0]; // you do not have to look straight at the floor
    if (near?.[0] < 9) return { words: { book: 'Take the book', medkit: 'Take the health pack', pills: 'Take the insanity pills', spare: 'Take the batteries', inhaler: 'Take the inhaler', map: 'Take the map', key: 'Take the key', gun: 'Take the tranq gun', bullet: 'Take the tranq bullet', block: 'Take the block' }[near[1].kind], act: () => take(near[1]) };
    // How far away something flat is where you look at it, also when you stand right in front of it
    const [sn, cs] = [Math.sin(you.turn), Math.cos(you.turn)];
    const meets = (ax, az, bx, bz) => {
        const [ex, ez] = [bx - ax, bz - az];
        const across = sn * ez - cs * ex;
        if (Math.abs(across) < 0.05) return Infinity;
        const far = ((ax - you.x) * ez - (az - you.z) * ex) / across;
        const along = ((ax - you.x) * cs - (az - you.z) * sn) / across;
        return far > 0 && far < 1.8 && along > -0.12 && along < 1.12 && Math.abs(you.height) < 1.1 && maze.sees(you.x, you.z, you.x + sn * (far - 0.05), you.z + cs * (far - 0.05)) ? far : Infinity;
    };
    const touch = (one) => {
        const [hx, hz, turn] = maze.hangs(one);
        const wide = 0.6;
        const gap = one.along ? [one.x - wide, one.z, one.x + wide, one.z] : [one.x, one.z - wide, one.x, one.z + wide];
        return Math.min(meets(...gap), one.want ? meets(hx, hz, hx + Math.cos(turn) * 1.17, hz - Math.sin(turn) * 1.17) : Infinity);
    };
    const { chest } = maze;
    const all = [
        ...(chest && !chest.want ? [[front(chest.x, 0.42, chest.z, 1.9, 0.6), () => ({ words: missing(maze) ? 'Locked. You need the code.' : 'Open the chest', act: useChest })]] : []),
        ...maze.lockers.map((one) => [front(one.x, 1.3, one.z, 1.6, 0.7), () => ({ words: 'Hide in the locker', act: () => enterLocker(one) })]),
        ...maze.doors.filter((one) => !one.gone && Math.abs(one.x - you.x) + Math.abs(one.z - you.z) < 3).map((one) => [touch(one), () => ({ words: one.locked ? (you.key ? 'Unlock the door' : 'Locked. You need a key.') : one.want ? 'Close the door' : 'Open the door', act: () => useDoor(one) })]),
    ].filter(([far]) => far < 9).sort((a, b) => a[0] - b[0]);
    return all[0]?.[1]() ?? null;
}

function useDoor(door) {
    const { you, maze, ghost } = game;
    const at = [door.x, 1.1, door.z];
    if (door.locked && !you.key) {
        door.jolt = 1;
        sound.hinge(at, 'locked');
        ghost?.hears(you.x, you.z, 6);
        return ui.note('Locked. The key must be somewhere in the maze.');
    }
    if (door.want && ghost && !['away', 'vanish'].includes(ghost.state) && Math.hypot(nurse.x - door.x, nurse.z - door.z) < 1) return ui.note('Something holds the door.');
    if (door.locked) {
        you.key--;
        maze.unlock(door);
        sound.hinge(at, 'unlock');
        ui.flash('[data-use="key"]', 'is-new');
        ui.note('The chain falls off. The key broke in the lock.');
    }
    maze.use(door, you.x, you.z);
    sound.hinge(at, door.want ? 'opens' : 'shuts');
    ghost?.hears(you.x, you.z, you.low ? 2 : 6);
    keep();
}
/* It only opens with all five blocks. Then the lid lifts, and what is in it is there to take. */
function useChest() {
    const { you, maze, ghost } = game;
    const { chest } = maze;
    const at = [chest.x, 0.4, chest.z];
    const words = asks(maze);
    chest.known = true;
    if (words) {
        chest.jolt = 1;
        sound.hinge(at, 'locked');
        ui.note(words, 4500);
    } else {
        unlock(chest);
        game.mate?.share.chest();
        sound.hinge(at, 'lid');
        ui.note('BIT3B. The lid goes up by itself.');
    }
    ghost?.hears(you.x, you.z, words ? 6 : 9);
    keep();
}
function act() { reach()?.act(); }

function take(one) {
    one.took = true;
    game.mate?.share.took(one);
    const { you } = game;
    game.fly.push({ one, time: 0 });
    sound.take(one.kind);
    if (one.kind === 'map') {
        you.map = true;
        ui.flash('[data-use="map"]', 'is-new');
        ui.note('A map of this floor. The small one shows what is near you. Hold M to see all of it.', 5500);
        return keep();
    }
    if (one.kind === 'gun') {
        sound.gun('click');
        you.gun = { loaded: 0, darts: DARTS + you.bullets };
        ui.flash('[data-use="gun"]', 'is-new');
        ui.note(`A tranq gun with ${DARTS} bullets${you.bullets ? `, and you have ${you.bullets} more` : ''}. It is not loaded. Press R to load it.`, 4500);
        you.bullets = 0;
        return keep();
    }
    if (one.kind === 'bullet') {
        if (game.pair?.gives(1)) return ui.note('A tranq bullet. Your friend has the gun, so it is theirs now.');
        if (you.gun) you.gun.darts++; else you.bullets++;
        ui.flash('[data-use="gun"]', 'is-new');
        ui.note(you.gun ? `A tranq bullet. You have ${you.gun.loaded + you.gun.darts} now.` : 'A tranq bullet. The gun for it is in the locked chest.');
        return keep();
    }
    if (one.kind === 'block') {
        const { maze } = game;
        if (!missing(maze)) maze.chest.known = true;
        ui.note(`${tells(maze)}${!missing(maze) && you.map ? ' It is on your map.' : ''}`, 5200);
        return keep();
    }
    if (one.kind !== 'book') {
        you[one.kind]++;
        if (one.kind === 'key') ui.flash('[data-use="key"]', 'is-new');
        ui.note({ medkit: 'Health pack. Press 1 to use it.', pills: 'Insanity pills. Press 2 to take them.', spare: 'Batteries. Press 3 to put them in your flashlight.', inhaler: 'An inhaler. Press 4 when you are out of breath.', key: 'A key. It opens one of the locked rooms.' }[one.kind]);
        return keep();
    }
    const [count, { need }] = [game.count(), game];
    ui.flash('.hud-books', 'is-hit');
    you.sanity = Math.max(0, you.sanity - 2 * game.mode.drain);
    game.mind.tear = 0.8;
    game.ghost?.hears(you.x, you.z, 14, true); // the maze tells her
    if (count >= need) finale();
    else ui.note(['She felt that.', 'The pages are warm.', 'Your name is on the first page.', 'Somewhere, something turned its head.', 'It is written in blood. It is still wet.'][count % 5]);
    keep();
}

/* All books are found: the lights go mad, the door opens, and she comes. Who has no tranq gun yet sees on the map where its chest is, and the blocks for it. */
function finale(quiet = false) {
    game.final = true;
    game.exitSeen = true;
    game.bell = 2;
    const { ghost, you, maze } = game;
    ghost.final = true;
    if (maze.chest) maze.chest.known = true;
    const found = you.map;
    if (!found) { you.map = true; maze.loot.find((one) => one.kind === 'map').took = true; } // it was in the last book
    if (quiet || game.title) return;
    sound.boom();
    you.shake = 1;
    game.mind.black = 1.4;
    if (!game.dead) ui.note(`That was the last one. The way out is open. RUN. ${found ? '' : 'A map fell out of the book. '}${you.gun || !maze.chest ? '' : 'Your map shows the chest with the tranq gun.'}`, 7500);
    ui.flash('[data-use="map"]', 'is-new');
    const run = game;
    setTimeout(() => { if (game !== run || (state !== 'play' && !game.mate) || !game.final || game.back.on) return; ghost.appear(you, 5, 9); ghost.hunt(); sound.scream(null, 2.4, 0.8); }, 2600);
}

function leave() {
    const { maze: { door }, need } = game;
    const missing = need - game.count();
    sound.shut([door.x, 1.2, door.z]);
    if (missing > 0) return ui.note(missing === 1 ? 'It is locked. One book is missing.' : `It is locked. ${missing} books are missing.`);
    const { mate } = game;
    if (mate && !game.pair.other.dead && Math.hypot(mate.friend.x - door.x, mate.friend.z - door.z) > TOGETHER) {
        mate.share.exit();
        return ui.note('You leave together. Wait here, your friend hears the bell now.', 5000);
    }
    end(!mate ? '' : game.pair.other.dead ? 'yours' : 'both');
}

function enterLocker(locker) {
    const { you, ghost, visits } = game;
    Object.assign(you, { pulled: false, spotted: Boolean(visits?.watches()), hidden: locker, lit: you.torch, back: [you.x, you.z], turn: locker.turn, height: 0, caught: Boolean(ghost && you.torch && (ghost.sees || (ghost.state === 'hunt' && ghost.saw < 0.8 && ghost.far < 9))) });
    [you.x, you.z] = [locker.x, locker.z];
    you.torch = false;
    body.classList.add('is-hiding');
    sound.take('locker');
    ghost?.hears(you.x, you.z, 5);
}
function leaveLocker() {
    const { you } = game;
    [you.x, you.z] = you.back;
    Object.assign(you, { hidden: null, caught: false, spotted: false, torch: you.lit && you.battery > 0 });
    body.classList.remove('is-hiding');
    sound.take('locker');
}


/* How it ends -------------------------------------------------------------------------------------------------- */

/* One of the children got you */
function caught(kid) {
    const { you, mode, scare, visits } = game;
    if (you.hidden) leaveLocker();
    visits.only(kid);
    game.shock = 0;
    you.hp -= Math.round(mode.hit * 0.6);
    you.sanity = Math.max(0, you.sanity - 12 * mode.drain);
    ui.flash('.bar-health', 'is-hit');
    if (you.hp <= 0) dies(kid.who);
    scare.start('kid', kid);
}
/* When she or a child gets you, you stay where you are. Only every second time you are taken back to the start. What you have found stays yours. */
const WOKE = {
    nurse: 'She got you twice, and dragged you back to where you woke up.', girl: 'You were caught twice. She wound the tape back to the start.',
    boy: 'You were caught twice. You blinked, and are back at the start.', doll: 'You were caught twice. She threw you back to the start.',
};
const takesBack = () => game.caught % 2 === 1; // this time
function letGo(kind) {
    const { you, ghost, visits, scare, back } = game;
    if (visits?.busy) visits.end();
    if (!['grab', 'kid'].includes(kind)) return; // the hole in the ceiling and what is only in your head never take you anywhere
    if (visits) Object.assign(visits, { next: Math.max(visits.next, 10), wave: Math.max(visits.wave, 7) }); // first you may get up
    game.gore = 0.8;
    const goes = takesBack();
    game.caught++;
    if (!goes) {
        if (kind === 'grab') { nurse.lift *= 0.5; ghost.flee([you.ahead[0], you.ahead[2]]); } // she lets go of you, and is off
        ui.tape(null);
        ui.note(`${kind === 'grab' ? 'She let go of you.' : 'You got away.'} The next time you are back at the start.`, 4600);
        return keep();
    }
    ghost?.off();
    body.classList.remove('is-reading');
    back.begin(kind === 'grab' ? 'nurse' : scare.who);
}
/* She gets up with a bullet in her head, and her scream goes through yours: everything smears, and you hear your heart */
function shocked() {
    game.shock = SHOCK;
    game.you.shake = 1;
    game.mind.tear = 0.8;
    sound.scream(null, 2.8, 1.2);
    sound.sting(0.8);
    ui.note('She is up again. RUN.', 2600);
}
function awake() {
    game.clock = 0; // which lamps are near
    ui.tape(null);
    ui.note(WOKE[game.back.kind], 4600);
    keep();
}
function dies(who) {
    game.killer = who;
    game.you.hp = 0;
    game.you.frozen = true;
    state = 'dying';
    if (!game.shared) forget();
    body.classList.remove('is-playing', 'is-hiding', 'is-reading');
}
function hit() {
    const { you, ghost, mode } = game;
    game.visits?.end();
    if (you.hidden) leaveLocker();
    you.hp -= mode.hit;
    game.hurt = 1;
    game.shock = 0;
    you.shake = 1;
    you.sanity = Math.max(0, you.sanity - 9);
    game.mind.tear = 1;
    ui.flash('.bar-health', 'is-hit');
    if (you.hp > 0) return game.scare.start('grab');
    dies('nurse'); // the last thing you see
    ghost.state = 'attack';
    game.scare.start('death');
}
async function over() {
    state = 'over';
    game.mate?.link.close();
    game.mate = null;
    body.classList.remove('is-watching', 'is-hiding');
    const name = user.name.split(' ')[0];
    document.querySelector('.over-words').textContent = game.shared ? `Both of you have been admitted, ${name}. There is no visiting time.` : [`${name} has been admitted. There is no visiting time.`, `The night nurse will take care of you now, ${name}.`, `Next patient, please. Goodbye, ${name}.`][Math.floor(Math.random() * 3)];
    if (document.pointerLockElement) document.exitPointerLock();
    ui.show('over');
}
/* two: who of two players got out. both, or only yours or theirs, because the other one is dead. */
const OUT = { both: ', two players. Both of you got out after', yours: ', two players. You got out, and your friend is still in there. It took', theirs: ', two players. Your friend got out, and you are still in there. It took' };
async function end(two = '') {
    if (state === 'pause') ui.show(null);
    state = 'ending';
    game.you.frozen = true;
    if (!game.shared) forget();
    game.mate?.link.close('out');
    game.mate = null;
    body.classList.remove('is-playing', 'is-watching', 'is-hiding', 'is-reading');
    body.classList.add('is-veiled');
    sound.boom();
    await wait(1500);
    const [minutes, seconds] = [Math.floor(game.time / 60), Math.floor(game.time % 60)];
    document.querySelector('.end-time').textContent = `${game.mode.name}${OUT[two] ?? '. You were inside for'} ${minutes} min ${seconds} s.`;
    if (document.pointerLockElement) document.exitPointerLock();
    ui.show('end');
    body.classList.remove('is-veiled');
    state = 'end';
    for (const ms of [500, 2800, 5100]) setTimeout(() => { if (state === 'end') sound.whisper([0, 1.6, 0.5], 1); }, ms);
}


/* Every picture ------------------------------------------------------------------------------------------------ */

const childrenOf = (visits) => (visits ? [...visits.all, ...visits.others] : []); // those with you, and those with the other one of two players
function light(s, time) {
    const { maze, lamps, final, ghost, mind, you, hue, visits } = game;
    const cold = [...(ghost && !['away', 'vanish'].includes(ghost.state) ? [[nurse, 7]] : []), ...childrenOf(visits).map((kid) => [kid, 5])]; // the lamps do not like them
    const calm = settings.calm;
    const some = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
    maze.lamps.forEach((lamp, k) => {
        if (lamp.state === 'dead') return;
        const t = time * (calm ? 0.35 : 1) + lamp.beat;
        const fast = some(Math.floor(t * 13) + k);
        let goal = { on: 0.5 + 0.05 * fast, flicker: some(Math.floor(t * 0.7) + k) > 0.45 ? 0.52 : fast > 0.5 ? 0.46 : 0.05, dying: some(Math.floor(t * 0.9) + k) > 0.72 && fast > 0.35 ? 0.36 : 0.015, exit: 0.2 }[lamp.state];
        if (cold.some(([one, far]) => Math.hypot(lamp.x - one.x, lamp.z - one.z) < far)) goal *= calm ? 0.45 : fast > 0.55 ? 0.6 : 0.08;
        if (final) goal = (lamp.state === 'exit' ? 1.1 : 0.62) * (calm ? 0.7 : 0.55 + 0.45 * Math.sin(time * 6.5 + (lamp.state === 'exit' ? 0 : lamp.beat)));
        if (mind.black) goal *= 0.03;
        lamps[k] = smooth(lamps[k], goal, s, calm ? 5 : 32);
    });
    const goal = final ? [1.25, 0.12, 0.07] : (house ? [1, 0.56, 0.25] : [0.86, 1, 0.9]).map((v, i) => v + ((house ? [0.15, -0.2, -0.1] : [0.25, -0.35, -0.4])[i] * mind.fear ** 2)); // old bulbs are warm
    goal.forEach((v, i) => { hue[i] = smooth(hue[i], v, s, 1.5); });
    game.clock -= s;
    if (game.clock <= 0) { game.clock = 0.12; game.youNear = game.near(you.x, you.z); game.herNear = game.near(nurse.x, nurse.z); game.fakeNear = game.near(fake.x, fake.z); for (const kid of childrenOf(visits)) kid.near = null; }
    if (house) lightHouse(house, { maze, x: you.eye?.[0] ?? you.x, z: you.eye?.[2] ?? you.z, lamps, s });
    return { you: game.shine(game.youNear), her: game.shine(game.herNear, true), fake: game.shine(game.fakeNear, true) };
}

/* Too slow: the picture gets coarser. When three steps did not make it faster, that was not the reason (a screen with 30 pictures a second,
   or saving power), and it gets sharp again. */
let before = 0;
let slow = 0;
let pace = 16; // milliseconds from one picture to the next, on average
let tries = [[], []]; // how fast it was at every step, with the old and with the real materials
let there = 0;
function tooSlow() {
    const list = tries[there];
    slow = 0;
    if (list.length === 3 && pace > list[0] * 0.88) { engine.sharp(); list.push(Infinity); }
    if (list.at(-1) === Infinity) return;
    list.push(pace);
    engine.slower();
}
function frame(time) {
    requestAnimationFrame(frame);
    const ms = time - before;
    before = time;
    if (['pause', 'over', 'end'].includes(state)) sound.mood({ fear: 0.3, hunt: 0, tired: 0, her: null, lamp: null, still: true, at: [0, 1.6, 0] }); // the music of the hunt ends
    if (!game || (state === 'pause' && !game.mate) || ['loading', 'over', 'end', 'lost'].includes(state) || document.hidden) return;
    slow = Math.max(0, slow + (ms > 250 ? 0 : ms - 21)); // the aim is a picture for every one of the screen, 60 a second
    if (engine.inside !== there) { there = engine.inside; slow = 0; pace = 16; } // what is slow there is not slow here
    const busy = making || game.scare.kind; // the computer has something else to do
    if (busy) slow = 0;
    if (ms < 250 && !busy) pace += (ms - pace) * 0.06;
    if (slow > 450) tooSlow();
    step(Math.min(ms, 60) / 1000, time / 1000);
}

/* A scare with her other body, while the real one is somewhere else and waits */
const inMind = () => ['drop', 'left'].includes(game.scare.kind);
const waits = () => ['drop', 'left', 'kid'].includes(game.scare.kind);

export function step(s, time) {
    const { maze, you, ghost, mind, mode, final, scare, visits, back, pair } = game;
    const playing = state === 'play' && !back.on;
    const watches = Boolean(game.dead) && Boolean(game.mate) && state !== 'dying'; // you are dead, and see what the other one sees
    const lit = light(s, time);
    let torch = { at: [0, 0, 0], way: [0, 0, 1], power: 0 };
    let heart = 0;
    const sounds = (one, real) => ({
        step: (x, z, fast, isHand, y = 0.05) => { if (Math.hypot(x - you.x, z - you.z) < 22) sound.crawl([x, y, z], fast, isHand, !maze.sees(x, z, you.x, you.z)); },
        crack: () => { if (real && Math.random() < 0.6 && Math.hypot(one.x - you.x, one.z - you.z) < 14) sound.crack(one.headAt ?? [one.x, 0.5, one.z], !maze.sees(one.x, one.z, you.x, you.z)); },
    });

    if (game.title) {
        const { x, z, turn } = game.title;
        you.turn = turn + 0.05 * Math.sin(time * 0.31);
        you.eye = [x + 0.05 * Math.sin(time * 0.4), 0.98 + 0.03 * Math.sin(time * 0.7), z];
        you.ahead = [Math.sin(you.turn) * 0.995, -0.1 + 0.02 * Math.sin(time * 0.23), Math.cos(you.turn) * 0.995];
        you.torch = true;
        nurse.gone = smooth(nurse.gone, 0, s, 1);
        nurse.look = you.eye;
        nurse.jaw = 0.6 + 0.9 * Math.max(0, Math.sin(time * 0.5)) ** 6;
        nurse.speed = 0;
        nurse.pose(s * 1000, you.eye);
        // The children come one after the other, as soon as they are made. Now and then one of them twitches.
        Object.values(kids).forEach((kid, i) => {
            if (kid.x < 0) {
                const [far, right] = STANDS[kid.who];
                kid.put(x + Math.sin(turn) * far - Math.cos(turn) * right, z + Math.cos(turn) * far + Math.sin(turn) * right, turn + Math.PI + right * 0.3);
                kid.near = game.near(kid.x, kid.z);
            }
            const wild = !settings.calm && (time + i * 4.7) % 14.1 < 0.55;
            Object.assign(kid, { gone: Math.max(0, kid.gone - s * 0.8), look: you.eye, twitch: wild ? 0.6 : 0, shiver: wild ? 0.03 : 0, knife: smooth(kid.knife, wild ? 1 : 0, s, 7) });
            kid.pose(s);
        });
        sound.mood({ fear: 0.25, hunt: 0, tired: 0, her: null, lamp: null, still: true, at: you.eye });
    } else {
        if (playing || game.mate) game.time += s; // two players: the other one goes on, whatever happens to you
        for (const door of maze.swing(s)) sound.hinge([door.x, 1, door.z], 'thud', Math.hypot(door.x - you.x, door.z - you.z) > 2.5);
        const charge = you.battery;
        if (watches) watching(s);
        else movePlayer(you, maze, s, { mouse: settings.mouse / 100, calm: settings.calm, rests: RESTS }, (loud) => ghost?.hears(you.x, you.z, loud));
        if (playing && charge && !you.battery) ui.note(you.spare ? 'The flashlight is empty. Press 3 for new batteries.' : 'The flashlight is empty. Find batteries.', 5000);
        else if (playing && charge >= 14 && you.battery < 14) ui.note('Your flashlight gets weak.');
        if (game.mate) accompany(s);
        if (state === 'over') return;
        const hunt = Boolean(ghost && ['hunt', 'attack', 'leap'].includes(ghost.state) && (!pair || (!game.dead && pair.hunted())));
        // Two players: she never waits for one of them, because the other one goes on
        const lives = game.mate || ((playing || (state === 'dying' && ['flee', 'vanish'].includes(ghost?.state))) && !waits());
        if (ghost && lives && ghost.live(s, you, game.need ? game.count() / game.need : 0, mind.fear) === 'hit') hit();
        if (ghost?.woke) { ghost.woke = false; shocked(); }
        if (playing) game.shock = Math.max(0, game.shock - s);
        // What you must know about her: she only sees your light
        if (ghost?.blinded) { ghost.blinded = false; if (playing && (game.told.dark = (game.told.dark ?? 0) + 1) < 4) ui.note('She cannot see you in the dark.', 2600); }
        if (ghost && playing && !game.told.light && ghost.open && ghost.far < 9 && you.torch && !scare.kind && !['away', 'vanish', 'flee'].includes(ghost.state)) { game.told.light = true; ui.note('Do not shine at her. Switch off your flashlight, and she cannot see you.', 5000); }
        if (ghost?.began) { ghost.began = false; if (ghost.far < 12) { sound.sting(0.7); mind.tear = Math.max(mind.tear, 0.5); } }
        // The children. In the last chase they come although she is after you.
        if (visits && playing && !scare.kind && (!pair || visits.all.length || pair.visited())) {
            const kid = visits.live(s, { quiet: !you.frozen && !keys.has('KeyM') && (final ? !['attack', 'flee'].includes(ghost.state) : !hunt), final });
            if (kid) caught(kid);
        }
        // When your mind is weak, your head turns by itself. Never while somebody is after you.
        if (playing && scare.lefts(s, !hunt && !visits?.busy && !(ghost && ghost.far < 7 && ghost.state !== 'away') && !keys.has('KeyM'))) scare.start('left');
        // The hole in the ceiling: it drips, and then she falls out of it. Once.
        const { trap } = maze;
        if (ghost && trap && playing && !game.dropped && !hunt && !visits?.busy) {
            const far = Math.hypot(trap.x - you.x, trap.z - you.z);
            game.drip = (game.drip ?? 0) - s;
            if (far < 9 && game.drip < 0) { game.drip = 1.1 + Math.random() * 1.4; sound.drip([trap.x, 0.1, trap.z], !maze.sees(you.x, you.z, trap.x, trap.z)); }
            if (scare.under()) { game.dropped = true; game.scare.start('drop'); keep(); }
        }
        if (!scare.kind) Object.assign(nurse, { lift: nurse.lift * Math.exp(-s * 9), spread: 0 });
        else {
            const { kind } = scare;
            if (!inMind()) you.torch = you.battery > 0;
            const now = scare.live(s);
            if (now && state === 'dying') { // now you fall, and she is off
                if (kind === 'death') { nurse.lift *= 0.5; ghost.flee([you.ahead[0], you.ahead[2]]); } else visits.end();
                game.fall.begin(game.killer);
                if (game.mate) game.dead = { x: you.x, z: you.z, turn: you.turn, height: 0, low: false, torch: false, battery: 0, hidden: null }; // where you lie
            } else if (now) letGo(kind);
        }
        game.throws?.live(s, playing && !final && !scare.kind && !hunt && !visits?.busy && !you.hidden && !you.frozen && !keys.has('KeyM'));
        if (game.fall.on && game.fall.live(s)) return game.mate && !pair.other.dead ? watch() : over();
        if (playing) back.walked();
        if (back.on && back.live(s)) awake();
        if (ghost && ghost.state !== 'away') nurse.pose(s * 1000, you.eye, sounds(nurse, true));
        if (!watches) mind.live(s, { light: lit.you, her: ghost, hunt, drain: mode.drain, final, still: !playing || Boolean(scare.kind) || Boolean(visits?.busy) });
        if (mind.seen || inMind()) fake.pose(s * 1000, you.eye, sounds(fake, false));
        game.gun.live(s, { frozen: you.frozen || !playing, light: lit.you });
        if (game.gun.done) { game.gun.done = false; ui.flash('[data-use="gun"]', 'is-new'); keep(); }

        if (!back.on) game.been.add(maze.cellAt(you.x, you.z));
        else ui.tape(back.tape && !back.black ? back.time : null, 'REWIND');
        const { door } = maze;
        if (!back.on && !game.exitSeen && Math.hypot(door.x - you.x, door.z - you.z) < 8 && maze.sees(you.x, you.z, door.x + Math.sin(door.turn) * 0.2, door.z + Math.cos(door.turn) * 0.2)) game.exitSeen = true;
        const { chest } = maze;
        if (chest) {
            if (lift(chest, s) && chest.open === 1) sound.hinge([chest.x, 0.7, chest.z], 'thud');
            if (!back.on && !watches && !chest.known && Math.hypot(chest.x - you.x, chest.z - you.z) < 5 && maze.sees(you.x, you.z, chest.x, chest.z)) chest.known = true;
            chest.hint = final && !chest.holds.took; // now you need the gun
        }
        if (game.calls > 0) game.calls -= s; // your friend waits at the exit
        if ((final || game.calls > 0) && playing && (game.bell -= s) < 0) { game.bell = 1.15; sound.bell([door.x, 2.3, door.z], !maze.sees(you.x, you.z, ...maze.middle(maze.exit))); }

        sound.listen(you.eye, you.ahead);
        const near = game.youNear.reduce((best, one) => (!best || one[1] > best[1] ? one : best), null);
        heart = sound.mood({
            fear: mind.fear, hunt: !playing ? 0 : Math.max(hunt ? clamp(1.25 - ghost.far / 22, 0.45, 1) : 0, visits?.chase ? 0.85 : 0), tired: clamp((45 - you.stamina) / 45), final, still: !playing, at: you.eye, pound: playing ? clamp(game.shock / 3) : 0,
            her: ghost && ghost.state !== 'away' && ghost.far < 20 ? { at: nurse.headAt ?? [nurse.x, 0.4, nurse.z], behind: !ghost.open, near: clamp(1.1 - ghost.far / 11) } : null,
            lamp: near ? { at: [maze.lamps[near[0]].x, maze.lamps[near[0]].z], power: game.lamps[near[0]] } : null,
        }) ?? 0;
        if (playing) {
            ui.code(chest && !chest.want ? signs(maze) : null);
            const explored = Math.round(100 * game.been.size / maze.cells);
            ui.hud({ you, books: game.count(), need: game.need, mode: mode.name, explored, prompt: scare.kind ? null : reach()?.words ?? '', task: scare.kind ? null : visits?.bar, goal: final ? `Get out. Follow the bell.${you.gun || !chest || chest.holds.took ? '' : ' The tranq gun is in the chest on your map.'}` : game.need ? `Find the books${game.mate && !pair.other.dead ? ' together' : ''}. Then find the way out.` : game.mate ? 'Explore. Find the way out together.' : 'Explore. Find the way out.' });
            ui.tape(scare.kind === 'kid' && !scare.black ? scare.time : null, scare.words);
            const reads = you.map && keys.has('KeyM');
            body.classList.toggle('is-reading', reads);
            if (reads) ui.drawMap(maze, game.been, you, game.exitSeen);
            else if (you.map) ui.drawNear(maze, game.been, you, game.exitSeen);
            game.saved = (game.saved ?? 0) + s;
            if (game.saved > 4) { game.saved = 0; keep(); }
        }
        if (you.stamina < 1 && !game.tired) ui.flash('.bar-stamina', 'is-hit');
        game.tired = you.stamina < 1;
    }

    // Your flashlight hangs a little behind your eyes. You hold it in your left hand, because the gun is in the right one.
    const [sn, cs] = [Math.sin(you.turn), Math.cos(you.turn)];
    game.hand = game.hand ? game.hand.map((v, i) => smooth(v, you.ahead[i], s, 13)) : [...you.ahead];
    const way = [game.hand[0], game.hand[1] - 0.03, game.hand[2]];
    const bad = !settings.calm && ((you.battery < 14 && Math.random() < 0.12) || (ghost && ghost.far < 5 && ghost.state !== 'away' && Math.random() < 0.16));
    game.beam = smooth(game.beam ?? 0, you.torch ? (bad ? 0.15 : 1) * (0.55 + 0.45 * clamp(you.battery / 25)) : 0, s, 26);
    if (scare.kind) { game.beam = scare.torch; way.splice(0, 3, ...you.ahead); }
    const side = house && !game.title ? -0.17 : 0.2;
    if (side < 0 && !scare.kind) { // your hand turns it to what you look at, or the light would go past something close
        const close = maze.lies().reduce((best, one) => {
            const to = [one.x - you.eye[0], one.y + 0.05 - you.eye[1], one.z - you.eye[2]];
            const far = Math.hypot(...to);
            return far < Math.min(best, 2.2) && to.reduce((sum, v, i) => sum + v * you.ahead[i], 0) / far > 0.9 ? far : best;
        }, game.hands.wall);
        game.aim = smooth(game.aim ?? 3, clamp(close, 0.45, 6), s, 7);
        [-cs * side, -0.2, sn * side].forEach((off, i) => { way[i] = game.hand[i] * game.aim - off; });
    }
    const long = Math.hypot(...way);
    torch = { at: [you.eye[0] - cs * side, you.eye[1] - 0.2, you.eye[2] + sn * side], way: way.map((v) => v / long), power: game.beam * (game.title ? (house ? 2.1 : 0.8) : 0.72) };
    if (scare.kind && scare.face) { // so close, the light would miss her: hold it under her face
        const at = [you.eye[0] - you.ahead[0] * 0.16, you.eye[1] - 0.2, you.eye[2] - you.ahead[2] * 0.16];
        const to = scare.face.map((v, i) => v - at[i]);
        torch = { at, way: to.map((v) => v / Math.hypot(...to)), power: game.beam * 0.62 };
    }

    const { fall } = game;
    if (fall.on) { torch = fall.torch; game.dark = fall.black; game.gore = fall.gore; mind.tear = fall.tear; }
    else if (back.on) { torch = back.torch ?? torch; game.dark = back.black; } else if (scare.kind) game.dark = scare.black; else game.dark = smooth(game.dark, 0, s, state === 'play' ? 5 : 1.6);
    if (state !== 'dying') game.gore = Math.max(0, (game.gore ?? 0) - s * 0.3);
    if (ghost?.state === 'flee' && ghost.time < 0.75 && playing && (!pair || pair.after === pair.me)) you.forced = { at: nurse.headAt, left: 0.1 }; // you see her go
    game.hurt = Math.max(you.hp < 30 && !game.title ? 0.22 : 0, game.hurt - s * 0.9);
    game.beat = heart ? 1 : smooth(game.beat, 0, s, 7);
    const { door } = maze;
    const lampsOf = ({ near }) => near?.map(([k]) => k);
    const things = maze.lies().filter((one) => Math.hypot(one.x - you.x, one.z - you.z) < 26 && (!house || house.sees.has(one.cell))).map((one) => ({ shape: shapes[one.look ?? one.kind], home: place(one.x, one.y, one.z, one.turn, one.size), light: game.shine(one.near), near: lampsOf(one), high: one.y + 0.1, glow: one.kind === 'bullet' ? 0.07 : 0.03 }));
    const pistol = maze.chest?.holds;
    if (house && pistol?.kind === 'gun' && !pistol.took && !pistol.kept) things.push({ shape: shapes.dart, home: place(pistol.x + 0.035 * Math.cos(pistol.turn) + 0.168 * Math.sin(pistol.turn), pistol.y + 0.013, pistol.z - 0.035 * Math.sin(pistol.turn) + 0.168 * Math.cos(pistol.turn), pistol.turn + 1.6), light: game.shine(pistol.near), near: lampsOf(pistol), high: 0.35, glow: 0.03 }); // two lie next to the gun already, and this is the third
    if (maze.chest && Math.hypot(maze.chest.x - you.x, maze.chest.z - you.z) < 26 && (!house || house.sees.has(maze.chest.cell))) things.push(...chestDrawn(maze, shapes, { time, light: game.shine(maze.chest.near), near: lampsOf(maze.chest) }));
    for (const { what, ...one } of game.throws?.drawn() ?? []) things.push({ shape: shapes[what], light: 0.4, ...one, near: lampsOf(one) });
    for (const { at, turn, size, life } of visits?.shreds ?? []) things.push({ shape: shapes.shred, home: aimed(at, [Math.cos(turn), at[1] < 0.02 ? 0 : Math.sin(turn * 1.7), Math.sin(turn)], size), light: 0.5, gone: life < 0.3 ? 1 - life / 0.3 : 0 }); // of the balloon
    for (const name of house ? ['houseExit', 'exitSign'] : ['exit']) things.push({ shape: shapes[name], home: place(door.x, 0, door.z, door.turn), light: game.shine(game.exitNear), near: game.exitNear.map(([k]) => k) });
    const mine = house && !game.title ? game.hands.live(s, { show: !scare.kind && !you.hidden && !you.frozen && !['dying', 'over', 'end'].includes(state), way: torch.way, beam: game.beam, busy: game.gun.busy, time }) : [];
    const around = lampsOf({ near: game.youNear });
    things.push(...mind.things, ...[...game.gun.things, ...mine].filter(({ what }) => shapes[what]).map(({ what, ...one }) => ({ shape: shapes[what], near: around, high: you.eye[1] - 0.2, ...one })));
    game.fly = game.fly.filter((fly) => {
        fly.time += s * 2.6;
        const t = Math.min(fly.time, 1) ** 2;
        const to = fly.to?.() ?? [you.eye[0] + you.ahead[0] * 0.35, you.eye[1] - 0.3, you.eye[2] + you.ahead[2] * 0.35];
        const { one } = fly;
        things.push({ shape: shapes[one.look ?? one.kind], home: place(one.x + (to[0] - one.x) * t, one.y + (to[1] - one.y) * t + 0.12 * Math.sin(Math.PI * t), one.z + (to[2] - one.z) * t, one.turn + t * 4, (one.size ?? 1) * (1 - 0.55 * t)), light: 0.5, near: lampsOf(one), glow: 0.05, loose: true });
        return fly.time < 1;
    });
    for (const one of maze.doors) {
        if (one.jolt) one.jolt = one.jolt < 0.02 ? 0 : one.jolt * Math.exp(-s * 5);
        if (one.gone || Math.hypot(one.x - you.x, one.z - you.z) > 24) continue;
        const [hx, hz, turn] = maze.hangs(one);
        const home = place(hx, 0.012, hz, turn + 0.022 * (one.jolt ?? 0) * Math.sin(time * 71));
        const near = one.near[(one.along ? you.z > one.z : you.x > one.x) ? 1 : 0];
        const shine = game.shine(near);
        things.push({ shape: shapes[one.room === undefined ? `${house ? 'houseDoor' : 'door'}${one.look}` : house ? 'houseDoor3' : 'doorLocked'], home, light: shine, near: near.map(([k]) => k) });
        if (one.locked) things.push({ shape: shapes.padlock, home, light: shine, near: near.map(([k]) => k), glow: 0.01 });
    }
    if (scare.knife) things.push({ shape: shapes.knife, home: aimed(scare.knife.at, scare.knife.way), light: lit.her, near: around });
    const nurses = [];
    const body_ = (one, shine) => nurses.push(...one.drawn(shine));
    if (game.title || (ghost && ghost.state !== 'away')) body_(nurse, lit.her);
    if (mind.seen || inMind()) body_(fake, lit.fake);
    for (const kid of game.title ? Object.values(kids) : childrenOf(visits)) {
        if (kid.gone > 0.98) continue;
        kid.near ??= game.near(kid.x, kid.z);
        const shine = game.shine(kid.near, true);
        nurses.push(...kid.drawn(shine));
        if (kid.knifeAt) things.push({ shape: shapes.knife, home: kid.knifeAt, light: shine, near: lampsOf(kid), gone: kid.gone });
    }
    nurses.push(...fall.drawn(lit.you), ...back.drawn(lit.you));
    const friend = game.mate?.friend;
    if (friend) nurses.push(...friend.drawn(game.shine(game.mate.near, true), you.eye));
    for (const { what, ...one } of fall.on ? fall.things : []) things.push({ shape: shapes[what], light: lit.you, near: around, ...one });
    const calm = settings.calm ? 0.3 : 1;
    const { flash } = game.gun ?? {};
    game.night = smooth(game.night ?? 0, you.torch || (watches && friend?.torch) || you.hidden || game.title || scare.kind ? 0 : 1, s, you.torch ? 8 : 0.8); // your eyes get used to the dark, because that is where she does not see you
    const haze = state === 'play' && !scare.kind && !back.on ? clamp(game.shock / 3) * clamp((SHOCK - game.shock) * 5) * (settings.calm ? 0.4 : 1) : 0;
    engine.draw({ house, film: house ? 1 : 0, eye: you.eye, ahead: you.ahead, torch, mate: friend?.beam(), flash: fall.on ? fall.flash : back.on ? back.flash : flash ? [flash[0], flash[1], flash[2], flash[3] * (settings.calm ? 3 : 11)] : null, bounce: game.hands?.bounce ?? [0, 0, 1, 0], lamps: game.lamps, hue: game.hue, things, nurses, fear: mind.fear, hurt: fall.on ? fall.hurt : scare.kind ? Math.min(game.hurt, 0.3) : game.hurt, dark: game.dark, light: settings.light / 100 * 1.25, calm, beat: game.beat * Math.max(mind.fear, haze), haze, tear: mind.tear * calm, tape: (scare.kind === 'kid' ? scare.tape ?? 0 : back.tape) * (settings.calm ? 0.45 : 1), snow: scare.kind === 'kid' ? scare.snow ?? 0 : back.snow, gore: Math.max(game.gore ?? 0, scare.kind && !inMind() ? scare.gore : 0), base: 0.005 + (final ? 0.01 : 0) + 0.022 * game.night + (you.hidden ? 0.035 : 0), roll: you.roll, zoom: fall.zoom * scare.zoom * back.zoom * (1 + (you.running ? 0.06 : 0)) }, time % 1000);
}
