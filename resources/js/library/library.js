/* Educational Horror Mode: you are locked in the library of the old hospital. Every book is a medicine, and ghosts ask about the ones you have read.
   quiz.js: the rules. haunt.js: how the ghosts come. children.js: three of them. noise.js: their words and your heart. panel.js: pages, question, smoke. The house, its light, walking and most
   sounds are those of the maze (resources/js/maze). */

import { makeMaze } from '../maze/maze.js';
import { buildMaze, DOORS, ITEMS, paintMarks } from '../maze/models.js';
import { aim, makeEngine, place } from '../maze/engine.js';
import { buildNurse, Nurse } from '../maze/nurse.js';
import { openPack } from '../maze/real.js';
import { houseChest, houseExit, lightHouse, makeHouse } from '../maze/house.js';
import { asks, chestDrawn, lift, missing, signs, tells, unlock } from '../maze/chest.js';
import { makeHands } from '../maze/hands.js';
import { makeCorpse } from '../maze/corpse.js';
import { makeBack } from '../maze/back.js';
import { makeFall } from '../maze/fall.js';
import { keys, listenTo, lock, makePlayer, movePlayer } from '../maze/player.js';
import * as sound from '../maze/audio.js';
import * as ui from '../maze/ui.js';
import { watchTurn } from '../maze/turn.js';
import { enough, makeRun, makeVisit, RULES } from './quiz.js';
import { makeHaunt } from './haunt.js';
import { makeChildren } from './children.js';
import * as noise from './noise.js';
import * as panel from './panel.js';
import { fillShelf } from './shelves.js';

const { body } = document;
const canvas = document.querySelector('.view');
const { settings } = ui; // gentle: low-scare mode. The others are the ones of the maze.
const { wait } = panel;
const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
const smooth = (now, goal, s, fast) => now + (goal - now) * (1 - Math.exp(-s * fast));

/* A library: shelves along nearly every wall, tables to read at, and no beds or lockers */
const SIZE = 9; // cells of three metres, in both directions
const FULL = { rooms: 1 / 14, lockers: false, first: [1, ['shelf', 'shelf', 'shelf', 'shelf', 'desk']], second: [0.9, ['shelf', 'shelf', 'shelf', 'desk', 'seats', 'cabinet']], halls: [0.72, ['shelf', 'shelf', 'shelf', 'shelf', 'seats', 'bin', 'cabinet']] };
const SICK = [0.6, 1, 0.5]; // the light of the bulbs
const RED = [1.25, 0.14, 0.08]; // and in the final round

let engine;
let shapes;
let nurse;
const kids = {}; // the three children, as soon as they are made
let making = null;
let corpse = null; // you, when you are dead (corpse.js)
let house = null;
let run = null;
let game = null; // the room behind the menu, or the run that is on
let state = 'menu'; // or loading, play, book, bag, pause, ghost, back, fall, over, won, lost
let ready; // the pictures of the house

export async function start() {
    engine = makeEngine(canvas);
    shapes = Object.fromEntries(Object.entries({ ...ITEMS, ...DOORS }).map(([name, make]) => [name, engine.upload(make().pack())]));
    keyboard(); // before listenTo: a key that closes a page must not open the next one
    listenTo(canvas, { press, touch: () => body.classList.add('is-touch'), lost: () => { if (state === 'play') pause(); } }, () => state === 'play');
    if (matchMedia('(pointer: coarse)').matches) body.classList.add('is-touch');
    ui.options(() => { if (engine.graphics !== settings.graphics) { engine.graphics = settings.graphics; tries = []; } volumes(); });
    for (const name of ['pointerdown', 'keydown']) addEventListener(name, () => { sound.wake(); sound.begin(); });
    document.addEventListener('click', ({ target }) => DO[target.closest('[data-do]')?.dataset.do]?.());
    document.querySelectorAll('.ask-choices button').forEach((button, k) => button.addEventListener('click', () => answer(k)));
    canvas.addEventListener('webglcontextlost', () => { state = 'lost'; run?.visit?.end(); panel.quiet(); ui.show('menu'); panel.trouble('The graphics of this device stopped. Reload the page to play again.'); });
    tapping();
    ui.show('menu');
    ready = furnish(); // before anything else: who presses Start at once waits for this
    medicines().then(({ record }) => panel.record(record), () => {}); // no score in the menu then
    await ready;
    if (state === 'menu') title();
    requestAnimationFrame(frame);
    body.classList.add('is-ready');
    watchTurn(() => { if (state === 'play') pause(); else if (['loading', 'ghost', 'back', 'fall'].includes(state)) return false; sound.sleep(); return true; }); // a question first gets its answer
    making = makeChildren(engine, kids).catch((error) => console.error('The children could not be made.', error)).then(lying).then(noise.rehearse).then(() => { making = null; });
}

async function lying() { try { if (engine.real?.child) corpse = await makeCorpse(engine.real.child.dress); } catch (error) { console.error('The body could not be made.', error); } }

/* Real materials for the house, the books and the ghost. Without the pack it is the old hospital of the maze. */
async function furnish() {
    try {
        await engine.realize(await openPack(body.dataset.pack), matchMedia('(pointer: coarse)').matches);
        for (const [name, shape] of [['houseExit', houseExit()], ['chest', houseChest()], ['chestLid', houseChest(true)]]) shapes[name] = Object.assign(engine.upload(shape.pack()), { real: true });
        for (const name of ['book', 'carry', 'map', 'knife']) shapes[name] = engine.real.props[name];
    } catch (error) { console.error('The house could not be made.', error); }
    let skin = engine.real?.flesh?.shape;
    if (!skin) {
        engine.plain; // eslint-disable-line no-unused-expressions -- gets her old shader ready
        skin = engine.upload(await buildNurse());
        skin.rough = engine.upload(await buildNurse(true));
    }
    engine.check();
    nurse = new Nurse(engine, skin);
}

async function medicines() {
    const response = await fetch(body.dataset.medicines, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (response.status === 401) location.assign(body.dataset.login);
    if (!response.ok) throw new Error(`The medicines: ${response.status}`);
    return response.json();
}

let hush = 1; // 0: it is silent, before she comes
function volumes() { sound.setVolumes({ master: settings.master / 100 * (settings.gentle ? 0.75 : 1), ambient: settings.ambient / 100 * hush, effects: settings.effects / 100 }); }
function quieter(to) { if (hush !== to) { hush = to; volumes(); } }

const DO = {
    menu, resume, retry: begin, begin, bag: openBag, map: () => press('KeyM'), torch: () => press('KeyF'), pause: () => press('Escape'),
    warning: () => ui.show('warning'), options: () => ui.show('options'), controls: () => ui.show('controls'), back: () => ui.goBack(), closeBook, closeBag,
};


/* A run ------------------------------------------------------------------------------------------------------- */

function build(books, seed) {
    let maze;
    do maze = makeMaze(SIZE, seed++, { books, medkits: 0, pills: 0, spares: 0, inhalers: 0, locks: 0, full: FULL }); while (maze.loot.filter(({ kind }) => kind === 'book').length < books || !maze.loot.some(({ kind }) => kind === 'map') || !maze.chest);
    maze.loot.splice(0, Infinity, ...['book', 'map', 'block'].flatMap((what) => maze.loot.filter(({ kind }) => kind === what))); // the books come first: they get the medicines
    maze.trap = null; // no hole in the ceiling here
    for (const door of maze.doors) door.gone = true; // only the frames are left
    engine.load(buildMaze(maze, Boolean(engine.real)), paintMarks(maze.seed));
    const pieces = ['flat', 'solid', 'soft'];
    for (const block of house?.blocks ?? []) for (const name of pieces) engine.drop(block[name]);
    house = engine.real ? makeHouse(maze, engine.real, { shelf: fillShelf }) : null;
    for (const block of house?.blocks ?? []) for (const name of pieces) block[name] = engine.upload(block[name]);
    const you = makePlayer(maze);
    const made = { maze, you, lamps: new Float32Array(252), hue: [...SICK], dark: 1, time: 0, clock: 0, been: new Set(), beat: 0, near: null, glow: null, glows: 0 };
    made.shines = (x, z) => maze.lamps.flatMap((lamp, k) => { const far = Math.hypot(lamp.x - x, lamp.z - z); return lamp.state === 'dead' || far > 7.5 || !maze.sees(lamp.x, lamp.z, x, z) ? [] : [[k, 1.25 / (1 + far * far * 0.42)]]; });
    made.shine = (list, rest = false) => list.reduce((sum, [k, strong]) => sum + (rest && house ? house.dim[k] / 2 : made.lamps[k]) * strong, 0);
    for (const one of [...maze.loot, maze.chest]) one.near = made.shines(one.x, one.z);
    made.exitNear = made.shines(...maze.middle(maze.exit));
    made.hands = makeHands(made);
    made.haunt = makeHaunt(made, {
        nurse, kids, calm: () => settings.calm, gentle: () => Boolean(settings.gentle),
        sounds: { step: (x, z, fast, isHand, y = 0.05) => sound.crawl([x, y, z], fast, isHand), crack: () => {}, crouch: (at) => noise.pounces('crouch', at), leap: (at) => noise.pounces('leap', at), land: (at) => noise.pounces('land', at), patter: noise.patter, plate: noise.cracks, tears: noise.tears, opens: noise.opens, pop: noise.pops },
    });
    made.haunt.end();
    made.back = makeBack(made, { nurse, kids, calm: () => settings.calm, gentle: () => Boolean(settings.gentle) });
    made.fall = makeFall(made, { body: () => corpse, calm: () => settings.calm, gentle: () => Boolean(settings.gentle) });
    return made;
}

/* A new run. Retry does the same, so nothing of the old one stays. */
async function begin() {
    if (state === 'loading') return;
    run?.visit?.end();
    state = 'loading';
    lock(canvas); // only a press may do this, so it comes before the waiting
    keys.clear();
    leaveAll();
    body.classList.add('is-veiled', 'is-loading');
    ui.show(null);
    panel.trouble('');
    let list;
    try { [{ medicines: list }] = await Promise.all([medicines(), ready.then(() => making), wait(720)]); } catch (error) { console.error(error); return stay('The library did not open. Check your internet, then try again.'); }
    if (!enough(list)) return stay(`The library needs at least ${RULES.choices} medicines. Ask an admin to add some.`);
    await wait(30); // so that the words can be seen
    try {
        run = makeRun(list);
        game = build(run.shelf.length, Math.floor(Math.random() * 1e9));
        game.maze.loot.forEach((one, i) => { if (one.kind === 'book') one.medicine = run.shelf[i]; });
    } catch (error) { console.error(error); return stay('The library could not be built. Reload the page, then try again.'); }
    panel.lives(run.lives);
    await wait(200);
    body.classList.remove('is-veiled', 'is-loading');
    play();
    if (document.hidden) return pause();
    ui.note('The door fell shut behind you. The books are glowing.', 5200);
    sound.shut([game.you.x, 1, game.you.z]);
}
function stay(words) { menu(); panel.trouble(words); }

function leaveAll() {
    if (document.pointerLockElement && state !== 'loading') document.exitPointerLock();
    body.classList.remove('is-playing', 'is-haunted', 'is-veiled', 'is-loading', 'is-last');
    ui.hush();
    panel.quiet();
    panel.clear();
    quieter(1);
}
function play() {
    state = 'play';
    ui.show(null);
    body.classList.add('is-playing', 'has-map');
    body.classList.toggle('is-last', Boolean(run.final));
    canvas.focus({ preventScroll: true });
}
/* Away from the walking, to a page with a mouse */
function stop(next, page) {
    state = next;
    unfold(false);
    keys.clear();
    body.classList.remove('is-playing');
    if (document.pointerLockElement) document.exitPointerLock();
    if (page) ui.show(page);
}
function pause() { stop('pause', 'pause'); sound.sleep(); }
function resume() { if (!game || game.title) return; sound.wake(); lock(canvas); play(); }

function menu() {
    run?.visit?.end();
    run = null;
    state = 'menu';
    leaveAll();
    ui.show('menu');
    if (nurse && !game?.title) title();
    medicines().then(({ record }) => panel.record(record)).catch(() => {});
}
/* Behind the menu: the longest way through the shelves, with one book at its end */
function title() {
    game = build(RULES.books, 23);
    const { maze, you } = game;
    let best = [0];
    for (let c = 0; c < maze.cells; c++) for (let way = 0; way < 4; way++) {
        let [i, j] = maze.at(c);
        let long = 0;
        while (maze.edge(i, j, way) !== 1) { [i, j] = [i + [1, 0, -1, 0][way], j + [0, 1, 0, -1][way]]; long++; }
        if (long > best[0]) best = [long, c, way];
    }
    const [x, z] = maze.middle(best[1]);
    game.title = { x, z, turn: [Math.PI / 2, 0, -Math.PI / 2, Math.PI][best[2]] };
    Object.assign(you, { x, z, eye: [x, 1.45, z] });
}


/* What you do -------------------------------------------------------------------------------------------------- */

function press(code) {
    if (state !== 'play') return;
    const { you } = game;
    if (code === 'Escape' || code === 'KeyP') pause();
    else if (code === 'KeyE') reach()?.act();
    else if (code === 'Mouse') pointed([0, 0])?.();
    else if (code === 'KeyF') { sound.take('switch'); you.torch = !you.torch; }
    else if (code === 'KeyI' || code === 'Tab') openBag();
    else if (code === 'KeyM') { if (you.map) unfold(!game.chart); else ui.note('You have no map yet. One lies somewhere in here.'); }
}
/* The whole map, in front of you while you walk. It does not keep them away: when one comes, it is gone. */
function unfold(open) {
    if (!game || Boolean(game.chart) === open) return;
    game.chart = open;
    body.classList.toggle('is-reading', open);
    noise.page();
}
function takeMap(one) {
    one.took = true;
    game.you.map = true;
    Object.assign(game.maze.chest, { known: true, hint: true });
    sound.take('map');
    ui.flash('[data-do="map"]', 'is-new');
    ui.note(`A map of the library. Press ${body.classList.contains('is-touch') ? 'Map' : 'M'} to open it. It shows books, blocks and the chest.`, 6500);
}
function takeBlock(one) {
    one.took = true;
    sound.take('block');
    if (!missing(game.maze)) game.maze.chest.known = true;
    ui.note(tells(game.maze), 5200);
}
const takes = (one) => ({ map: takeMap, block: takeBlock }[one.kind] ?? openBook)(one);

/* The last book is in the chest. It wants the whole code, and that you have read all the others. */
const others = () => run.shelf.length - 1 - run.books.length;
function useChest() {
    const { chest } = game.maze;
    const at = [chest.x, 0.4, chest.z];
    const words = asks(game.maze, others());
    chest.known = true;
    if (words) {
        chest.jolt = 1;
        sound.hinge(at, 'locked');
        return ui.note(words, 5200);
    }
    unlock(chest);
    sound.hinge(at, 'lid');
    ui.note('BIT3B. The lid goes up by itself. The last book is in there.', 5200);
}

function keyboard() {
    addEventListener('keydown', (event) => {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return; // a key that you still hold from walking is not an answer
        const key = event.key.toLowerCase();
        const act = state === 'ghost' ? (key.length === 1 && 'abcd'.includes(key) ? () => answer('abcd'.indexOf(key)) : null)
            : state === 'book' && ['e', 'escape'].includes(key) ? closeBook : state === 'bag' && ['i', 'escape'].includes(key) ? closeBag : null;
        if (!act) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        act();
    });
}
/* A tap or a click on a book or the map itself, when the mouse is not locked */
function tapping() {
    let from = null;
    canvas.addEventListener('pointerdown', (event) => { from = document.pointerLockElement ? null : [event.clientX, event.clientY, event.timeStamp]; });
    canvas.addEventListener('pointerup', (event) => {
        if (!from || state !== 'play' || Math.hypot(event.clientX - from[0], event.clientY - from[1]) > 14 || event.timeStamp - from[2] > 400) return;
        pointed([event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2])?.();
    });
}
/* The book or the map under a spot of the screen, not farther away than you can reach */
function pointed([a, b]) {
    const { you, maze } = game;
    const [[right, up], lens] = [aim(you.ahead), engine.lens()];
    const way = you.ahead.map((v, i) => v + right[i] * a * lens[0] + up[i] * b * lens[1]);
    const long = Math.hypot(...way);
    const under = (one, wide) => {
        const to = [one.x - you.eye[0], one.y + 0.05 - you.eye[1], one.z - you.eye[2]];
        const along = to.reduce((sum, v, i) => sum + v * way[i], 0) / long;
        const off = Math.hypot(...to.map((v, i) => v - way[i] / long * along));
        return [along > 0 && off < wide && Math.hypot(to[0], to[2]) < 2.8 && maze.sees(you.x, you.z, one.x, one.z) ? off : Infinity, one];
    };
    const best = maze.lies().map((one) => under(one, 0.32)).sort((x, y) => x[0] - y[0])[0];
    if (best?.[0] < 1) return () => takes(best[1]);
    return !maze.chest.want && under({ ...maze.chest, y: 0.25 }, 0.46)[0] < 1 ? useChest : null;
}
/* What is in front of you: { words, act } or null */
function reach() {
    const { you, maze } = game;
    const front = (x, y, z, far, close) => {
        const way = [x - you.eye[0], y - you.eye[1], z - you.eye[2]];
        const long = Math.hypot(...way);
        return Math.hypot(way[0], way[2]) < far && way.reduce((sum, v, i) => sum + v * you.ahead[i], 0) / long > close && maze.sees(you.x, you.z, x, z) ? long : Infinity;
    };
    const near = maze.lies().map((one) => [front(one.x, one.y, one.z, 2, one.y < 0.5 ? 0.6 : 0.72), one]).sort((a, b) => a[0] - b[0])[0];
    if (near?.[0] < 9) return { words: { map: 'Take the map', block: 'Take the block' }[near[1].kind] ?? 'Open the book', act: () => takes(near[1]) };
    const { chest } = maze;
    if (!chest.want && front(chest.x, 0.42, chest.z, 1.9, 0.6) < 9) return { words: missing(maze) ? 'Locked. You need the code.' : others() > 0 ? 'Locked. Read the other books first.' : 'Open the chest', act: useChest };
    const { door } = maze;
    if (front(door.x + Math.sin(door.turn) * 0.1, 1.2, door.z + Math.cos(door.turn) * 0.1, 1.9, 0.6) < 9) return { words: 'Try the door', act: tryDoor };
    return null;
}
function tryDoor() {
    const { door } = game.maze;
    sound.shut([door.x, 1.2, door.z]);
    const missing = run.shelf.length - run.books.length;
    ui.note(missing ? `It is locked. ${missing} ${missing === 1 ? 'book is' : 'books are'} missing.` : 'It is locked. First they want their answers.');
}

/* A book: its page is open, and closing it puts it into your bag */
let reading = null;
function openBook(one) {
    if (state !== 'play') return;
    reading = one;
    stop('book');
    noise.page();
    panel.book(one.medicine, `Book ${run.books.length + 1} of ${run.shelf.length}`);
    ui.show('book');
}
function closeBook() {
    if (state !== 'book') return;
    reading.took = true;
    run.collect(reading.medicine);
    const { name } = reading.medicine;
    reading = null;
    sound.take('book');
    lock(canvas);
    play();
    ui.flash('.hud-books', 'is-hit');
    const count = run.books.length;
    if (run.final) { sound.boom(); if (!settings.gentle && !settings.calm) game.you.shake = 0.8; ui.note(`That was the last book. They come in ${RULES.last} seconds, and want ${RULES.final} right answers.`, 7000); }
    else if (count === Math.min(RULES.first, run.shelf.length)) ui.note(`${name} is in your bag. Now they know that you are here.`, 5000);
    else ui.note(`${name} is in your bag.`);
}
function openBag() {
    if (state !== 'play') return;
    stop('bag');
    noise.page();
    panel.bag(run.books);
    ui.show('bag');
}
function closeBag() {
    if (state !== 'bag') return;
    lock(canvas);
    play();
}


/* The ghost ----------------------------------------------------------------------------------------------------- */

let wakes = null; // what happens when you are at the start again
function haunt(quick = false) {
    const mine = run;
    stop('ghost');
    body.classList.add('is-haunted');
    ui.hush();
    game.haunt.begin(quick);
    const visit = run.visit = makeVisit(run.ask(), (phase) => { if (run === mine && mine.visit === visit) PHASES[phase]?.(visit, quick); }, { quick, longer: game.haunt.longer });
    noise.buzz(settings.gentle ? 0.3 : 1);
}
const ASKS = { nurse: 'The nurse asks you', girl: 'The girl asks you', boy: 'The boy asks you', doll: 'The doll asks you' };
const PHASES = {
    silence: () => { quieter(0); }, // nothing at all, before she comes
    chase: () => {
        quieter(1);
        const { you, haunt: { far, who } } = game;
        noise.comes([you.x + you.ahead[0] * far, 1.4, you.z + you.ahead[2] * far], Boolean(settings.gentle), who);
    },
    show: async (visit) => {
        await panel.ask(visit, run.final ? `Final round: ${run.final.done} of ${RULES.final} right` : ASKS[game.haunt.who]);
        if (state === 'ghost' && run?.visit === visit) visit.shown(); // only now the five seconds begin
    },
    ask: () => { game.heart = 0; },
    right: (visit) => {
        panel.mark(visit);
        panel.cry('AWGH!', true);
        noise.awgh(Boolean(settings.gentle), game.haunt.who);
        panel.smoke();
    },
    scare: () => { // only her face
        panel.away();
        noise.appears(game.you, Boolean(settings.gentle), game.haunt.who);
    },
    wrong: (visit) => {
        const left = run.lives - 1;
        panel.mark(visit);
        panel.lives(left);
        panel.cry(left ? 'AHAHAHA!' : 'AHAHAHA! GG!', false);
        noise.laughs(Boolean(settings.gentle), !left, game.haunt.who);
    },
    over: (visit) => {
        panel.quiet();
        const next = run.settle(visit);
        run.visit = null;
        if (!visit.right && !settings.gentle && game.haunt.who !== 'nurse') noise.stops(); // the tape
        if (next === 'again' && visit.right) return haunt(true);
        game.haunt.end();
        body.classList.remove('is-haunted');
        if (next === 'walk' && visit.right) {
            game.dark = 0;
            lock(canvas);
            play();
            return ui.note(`+${visit.points} points. They will come back.`);
        }
        if (next !== 'lost' && !visit.right) { // every mistake takes you back to the start
            state = 'back';
            wakes = () => {
                if (next === 'again') return haunt(true);
                lock(canvas);
                play();
                const { name, definition } = visit.question.right;
                ui.note(`${run.lives === 1 ? 'Your last life.' : `${run.lives} lives left.`} You are back at the start. Remember: ${name}. ${definition}.`, 7000);
            };
            return game.back.begin(game.haunt.who);
        }
        if (next === 'lost') { // first you fall, and then comes the page
            panel.over(run, visit);
            save(false);
            state = 'fall';
            return game.fall.begin(game.haunt.who);
        }
        panel.totals(run);
        state = 'won';
        body.classList.add('is-veiled');
        noise.free();
        setTimeout(() => body.classList.remove('is-veiled'), 900);
        ui.show('won');
        save(true);
    },
};
function answer(k) { if (state === 'ghost') run.visit?.answer(k); }

/* Keeps the best score, and which medicine you got wrong */
async function save(won) {
    const mine = run;
    let words = 'Your score could not be saved. Check your internet.';
    try {
        const response = await fetch(body.dataset.finish, {
            method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': body.dataset.token },
            body: JSON.stringify({ won, books: mine.books.length, correct: mine.correct, score: mine.score, missed: mine.misses }),
        });
        if ([401, 419].includes(response.status)) words = 'You are signed out, so your score was not saved. Reload the page and sign in.';
        if (response.ok) { const record = await response.json(); panel.record(record); words = record.new_best ? 'This is your new best score.' : `Your best score is ${record.best}.`; }
    } catch (error) { console.error(error); }
    if (run === mine) panel.saved(words); // not when you play again already
}


/* Every picture ------------------------------------------------------------------------------------------------ */

/* Too slow: the picture gets coarser, as in the maze. When three steps did not make it faster, that was not the reason, and it gets sharp again. */
let before = 0;
let slow = 0;
let pace = 16; // milliseconds from one picture to the next, on average
let tries = []; // how fast it was at every step
function tooSlow() {
    slow = 0;
    if (tries.length === 3 && pace > tries[0] * 0.88) { engine.sharp(); tries.push(Infinity); }
    if (tries.at(-1) === Infinity) return;
    tries.push(pace);
    engine.slower();
}
function frame(time) {
    requestAnimationFrame(frame);
    const ms = time - before;
    before = time;
    if (['pause', 'over', 'won', 'book', 'bag'].includes(state)) sound.mood({ fear: 0.2, hunt: 0, tired: 0, her: null, lamp: null, still: true, at: [0, 1.6, 0] });
    if (!game || document.hidden || !['menu', 'play', 'ghost', 'back', 'fall'].includes(state)) return;
    if (state !== 'play' || game.time < 2) slow = 0; // a new house, or she: then the computer has something else to do
    else if (ms < 250) { pace += (ms - pace) * 0.06; slow = Math.max(0, slow + ms - 21); } // the aim is 60 pictures a second
    if (slow > 450) tooSlow();
    step(Math.min(ms, 60) / 1000, time / 1000);
}

const some = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
function light(s, time) {
    const { maze, lamps, you, hue, haunt: ghost } = game;
    const { calm } = settings;
    maze.lamps.forEach((lamp, k) => {
        if (lamp.state === 'dead') return;
        const t = time * (calm ? 0.35 : 1) + lamp.beat;
        const fast = some(Math.floor(t * 13) + k);
        let goal = { on: 0.36 + 0.04 * fast, flicker: some(Math.floor(t * 0.7) + k) > 0.45 || calm ? 0.36 : fast > 0.5 ? 0.3 : 0.05, dying: some(Math.floor(t * 0.9) + k) > 0.72 && fast > 0.35 && !calm ? 0.34 : 0.03, exit: 0.3 }[lamp.state];
        if (run?.final) goal = 0.5 * (calm ? 0.7 : 0.6 + 0.4 * Math.sin(time * 3 + lamp.beat));
        lamps[k] = smooth(lamps[k], goal * ghost.lamps, s, calm ? 5 : 32);
    });
    (run?.final ? RED : SICK).forEach((v, i) => { hue[i] = smooth(hue[i], v, s, 1.5); });
    game.clock -= s;
    if (game.clock <= 0) { game.clock = 0.12; game.near = game.shines(you.x, you.z); }
    if (house) lightHouse(house, { maze, x: you.eye[0], z: you.eye[2], lamps, s });
}

export function step(s, time) {
    const { maze, you, haunt: ghost, back, fall } = game;
    const playing = state === 'play';
    if (playing && run.due(s)) return haunt();
    if (state === 'ghost') { run.visit.live(s); if (state !== 'ghost') return; }
    light(s, time);
    panel.drift(s);

    if (game.title) {
        you.turn = game.title.turn + 0.06 * Math.sin(time * 0.27);
        you.eye = [game.title.x + 0.05 * Math.sin(time * 0.4), 1.42 + 0.03 * Math.sin(time * 0.7), game.title.z];
        you.ahead = [Math.sin(you.turn) * 0.99, -0.08 + 0.02 * Math.sin(time * 0.23), Math.cos(you.turn) * 0.99];
        sound.mood({ fear: 0.25, hunt: 0, tired: 0, her: null, lamp: null, still: true, at: you.eye });
    } else {
        if (state === 'ghost') ghost.live(s, run.visit);
        movePlayer(you, maze, s, { mouse: settings.mouse / 100, calm: settings.calm }, () => {});
        if (fall.on && fall.live(s)) { state = 'over'; return ui.show('over'); }
        if (playing) back.walked();
        if (back.on && back.live(s)) { game.clock = 0; return wakes(); }
        you.battery = 100; // here the flashlight never runs out
        sound.listen(you.eye, you.ahead);
        const lamp = game.near.reduce((best, one) => (!best || one[1] > best[1] ? one : best), null);
        const fear = clamp(0.24 + 0.04 * run.books.length + (run.final ? 0.2 : 0));
        sound.mood({ fear, hunt: ghost.on && run.visit?.phase === 'chase' && !settings.gentle ? 1 : 0, tired: clamp((45 - you.stamina) / 45), final: Boolean(run.final), still: !playing, at: you.eye, her: null, lamp: lamp ? { at: [maze.lamps[lamp[0]].x, maze.lamps[lamp[0]].z], power: game.lamps[lamp[0]] } : null, calm: settings.calm });
        if (playing) {
            game.time += s;
            game.been.add(maze.cellAt(you.x, you.z));
            if (game.chart) panel.chart(maze, game.been, you); else ui.drawNear(maze, game.been, you, Boolean(run.final));
            const { chest } = maze;
            if (lift(chest, s) && chest.open === 1) sound.hinge([chest.x, 0.7, chest.z], 'thud');
            ui.code(chest.want ? null : signs(maze));
            const goal = run.final ? `Final round in ${Math.ceil(run.wait ?? 0)}` : others() <= 0 ? `The last book is in the chest. ${chest.want ? 'Read it.' : missing(maze) ? 'Find its toy blocks.' : 'Open it.'}` : run.books.length < RULES.first ? 'Find the glowing books, and learn them.' : 'Find the other books. They can come at any time.';
            panel.hud(run, { prompt: reach()?.words ?? '', goal, torch: you.torch, map: you.map });
        } else if (run.visit) {
            const { visit } = run;
            panel.time(visit.left);
            if (visit.phase === 'ask') { // your heart goes faster
                const late = 1 - visit.left / RULES.seconds;
                game.heart -= s;
                if (game.heart <= 0) { game.heart = 0.85 - 0.45 * late; noise.beat(late); game.beat = 1; }
            }
        }
    }

    // Your flashlight. With her in front of you it shines on her face from below.
    const [sn, cs] = [Math.sin(you.turn), Math.cos(you.turn)];
    game.hand = game.hand ? game.hand.map((v, i) => smooth(v, you.ahead[i], s, 13)) : [...you.ahead];
    game.beam = smooth(game.beam ?? 0, you.torch || ghost.on || game.title ? ghost.torch : 0, s, 26);
    let torch;
    if (ghost.face) {
        const at = [you.eye[0] - you.ahead[0] * 0.16, you.eye[1] - 0.2, you.eye[2] - you.ahead[2] * 0.16];
        const to = ghost.face.map((v, i) => v - at[i]);
        torch = { at, way: to.map((v) => v / Math.hypot(...to)), power: game.beam * 0.62 };
    } else {
        const side = house && !game.title ? -0.17 : 0.2;
        const way = [game.hand[0], game.hand[1] - 0.03, game.hand[2]];
        if (side < 0) { // your hand turns it to what you look at, or the light would go past something close
            const close = maze.lies().reduce((best, one) => {
                const to = [one.x - you.eye[0], one.y + 0.05 - you.eye[1], one.z - you.eye[2]];
                const far = Math.hypot(...to);
                return far < Math.min(best, 2.2) && to.reduce((sum, v, i) => sum + v * you.ahead[i], 0) / far > 0.9 ? far : best;
            }, game.hands.wall);
            game.aim = smooth(game.aim ?? 3, clamp(close, 0.45, 6), s, 7);
            [-cs * side, -0.2, sn * side].forEach((off, i) => { way[i] = game.hand[i] * game.aim - off; });
        }
        const long = Math.hypot(...way);
        torch = { at: [you.eye[0] - cs * side, you.eye[1] - 0.2, you.eye[2] + sn * side], way: way.map((v) => v / long), power: game.beam * (game.title ? 1.1 : 0.72) };
    }

    // The books and the map glow, and the nearest one that you see also lights up what is around it
    const breath = 0.5 + 0.5 * Math.sin(time * 1.7);
    const free = maze.lies();
    const [, nearest] = free.reduce((best, one) => { const far = Math.hypot(one.x - you.x, one.z - you.z); return far < best[0] && maze.sees(you.x, you.z, one.x, one.z) ? [far, one] : best; }, [12, null]);
    if (nearest !== game.glow) { game.glows = Math.max(0, game.glows - s * 3); if (!game.glows) game.glow = nearest; } else game.glows = Math.min(1, game.glows + s * 1.5);
    const shines = game.glow && !ghost.on ? [game.glow.x + Math.sin(game.glow.turn) * 0.05, game.glow.y + 0.22, game.glow.z, game.glows * (0.2 + 0.08 * breath)] : null;
    const lampsOf = (near) => near?.map(([k]) => k);
    const things = free.filter((one) => Math.hypot(one.x - you.x, one.z - you.z) < 26 && (!house || house.sees.has(one.cell))).map((one) => ({ shape: shapes[one.look ?? one.kind], home: place(one.x, one.y, one.z, one.turn), light: game.shine(one.near) + 0.5, near: lampsOf(one.near), high: one.y + 0.1, glow: 0.3 + 0.2 * breath }));
    const { door, chest } = maze;
    if (Math.hypot(chest.x - you.x, chest.z - you.z) < 26 && (!house || house.sees.has(chest.cell))) things.push(...chestDrawn(maze, shapes, { time, light: game.shine(chest.near) + 0.15, near: lampsOf(chest.near) }));
    for (const name of house ? ['houseExit', 'exitSign'] : ['exit']) things.push({ shape: shapes[name], home: place(door.x, 0, door.z, door.turn), light: game.shine(game.exitNear), near: lampsOf(game.exitNear) });
    const near = lampsOf(game.near);
    const mine = house && !game.title ? game.hands.live(s, { show: !ghost.on && !back.on && !fall.on, way: torch.way, beam: game.beam, busy: 0, time }) : [];
    things.push(...mine.map(({ what, ...one }) => ({ shape: shapes[what], near, high: you.eye[1] - 0.2, ...one })));
    const shine = game.shine(game.near ?? [], true);
    const nurses = [...ghost.drawn(shine), ...back.drawn(shine), ...fall.drawn(shine)];
    const knife = ghost.knife();
    if (knife) things.push({ shape: shapes.knife, light: shine, near, ...knife });

    if (fall.on) torch = fall.torch;
    else if (back.on) torch = back.torch ?? torch;
    for (const { what, ...one } of fall.on ? fall.things : []) things.push({ shape: shapes[what], light: shine, near, ...one });
    game.dark = fall.on ? fall.black : back.on ? back.black : ghost.on ? ghost.black : smooth(game.dark, 0, s, 2.5);
    game.beat = smooth(game.beat, 0, s, 7);
    const calm = settings.calm ? 0.3 : 1;
    const fear = ghost.on ? 0.55 : 0.18 + 0.02 * (run?.books.length ?? 0);
    engine.draw({ house, film: house ? 1 : 0, eye: you.eye, ahead: you.ahead, torch, flash: fall.on ? fall.flash : back.on ? back.flash : shines, bounce: game.hands.bounce ?? [0, 0, 1, 0], lamps: game.lamps, hue: game.hue, things, nurses, fear, hurt: fall.on ? fall.hurt : 0, dark: game.dark, light: settings.light / 100 * 1.1, calm, beat: game.beat * 0.6, tear: (fall.on ? fall.tear : ghost.tear) * calm, tape: ghost.tape + back.tape * (settings.calm ? 0.45 : 1), snow: ghost.snow + back.snow, gore: fall.gore, base: 0.005, roll: you.roll, zoom: fall.zoom * ghost.zoom * back.zoom * (1 + (you.running ? 0.06 : 0)) }, time % 1000);
}
