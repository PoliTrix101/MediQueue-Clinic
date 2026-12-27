/* Everything in front of the maze: the card that says who you are, the menus, the bars, the notes and your map. */

import { WAYS } from './maze.js';

const find = (selector) => document.querySelector(selector);
const { body } = document;
const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });

/* Settings stay in this browser */
const STANDARD = { master: 80, ambient: 80, effects: 90, mouse: 100, light: 100, graphics: 'medium', calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
export const settings = { ...STANDARD };
try { Object.assign(settings, JSON.parse(localStorage.getItem('maze-options') ?? '{}')); } catch { /* the standard ones are fine */ }

/* The card on the right: it asks the server who you are, and nothing starts before the answer */
export async function verify() {
    const card = find('.card');
    const state = card.querySelector('.card-state span');
    const stop = (words) => Object.assign(new Error(words), { words });
    const [answer] = await Promise.all([fetch(body.dataset.verify, { headers: { Accept: 'application/json' }, cache: 'no-store' }).catch(() => null), wait(1900)]);
    if (answer?.status === 401) { location.replace(body.dataset.login); throw stop('Please sign in again.'); }
    const user = answer?.ok ? await answer.json().catch(() => null) : null;
    if (!user?.verified) throw stop('We could not check your account. Reload the page to try again.');
    for (const name of ['name', 'email', 'role']) {
        const box = card.querySelector(`[data-card="${name}"]`);
        for (let i = 1; i <= user[name].length; i++) { box.textContent = user[name].slice(0, i); if (i % 2) await wait(22); }
    }
    await wait(350);
    if (card.dataset.state === 'refused') return user; // the game itself did not start
    card.dataset.state = 'verified';
    state.textContent = 'Account verified. You may go in.';
    setTimeout(() => card.classList.add('is-away'), 3400);
    return user;
}

/* Something is broken: back to the card, with what to do */
export function fail(words) {
    const card = find('.card');
    show(null);
    if (document.pointerLockElement) document.exitPointerLock();
    body.className = 'is-checking';
    card.classList.remove('is-away');
    card.dataset.state = 'refused';
    card.querySelector('.card-state span').textContent = words;
}

/* Menus: one page at a time. Back goes to the one before. */
let open = null;
const before = [];
export function show(name, back = false) {
    if (open && !back && name && ['options', 'controls', 'modes'].includes(name)) before.push(open);
    else if (!back) before.length = 0;
    for (const page of document.querySelectorAll('.page')) page.hidden = page.dataset.page !== name;
    open = name;
    if (name) find(`.page[data-page="${name}"] :is(button:not([hidden]), input)`)?.focus({ preventScroll: true });
}
export const goBack = () => show(before.pop() ?? 'menu', true);
export const shown = () => open;

export function options(change) {
    const form = find('.options');
    const write = () => { for (const input of form.elements) if (input.type === 'range') input.nextElementSibling.textContent = `${input.value}%`; };
    for (const input of form.elements) input.type === 'checkbox' ? input.checked = settings[input.name] : input.value = settings[input.name];
    write();
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', ({ target }) => {
        settings[target.name] = target.type === 'checkbox' ? target.checked : target.type === 'range' ? Number(target.value) : target.value;
        try { localStorage.setItem('maze-options', JSON.stringify(settings)); } catch { /* only not remembered */ }
        write();
        change();
    });
    change();
}

/* The bars and counters. They only change when they have to. */
const old = {};
function put(name, value, act) { if (old[name] !== value) { old[name] = value; act(value); } }
export function hud({ you, books, need, mode, goal, prompt, explored }) {
    for (const [name, value] of [['health', you.hp], ['stamina', you.stamina], ['sanity', you.sanity]]) {
        put(name, Math.round(value * 2) / 2, (v) => { find(`.bar-${name} b`).style.transform = `scaleX(${v / 100})`; });
        put(`${name} low`, value < 28 || (name === 'stamina' && you.spent), (low) => find(`.bar-${name}`).classList.toggle('is-low', low));
    }
    put('books', need ? `${books} / ${need}` : `${explored}%`, (text) => { find('.hud-books b').textContent = text; });
    put('what', need ? 'Books collected' : 'Explored', (text) => { find('.hud-books span').textContent = text; });
    put('mode', mode, (text) => { find('.hud-mode').textContent = text; });
    put('goal', goal, (text) => { find('.hud-goal').textContent = text; });
    put('prompt', prompt, (text) => { find('.hud-prompt').innerHTML = ''; if (text) find('.hud-prompt').append(Object.assign(document.createElement('kbd'), { textContent: 'E' }), ` ${text}`); });
    for (const name of ['medkit', 'pills', 'key']) put(name, you[name], (many) => { const box = find(`[data-use="${name}"]`); box.lastElementChild.textContent = many; box.classList.toggle('is-none', !many); });
    put('map', you.map, (has) => { const box = find('[data-use="map"]'); box.lastElementChild.textContent = has ? 1 : 0; box.classList.toggle('is-none', !has); });
    put('torch', `${Math.ceil(you.battery)}%`, (text) => { find('[data-use="torch"] b').textContent = text; });
    put('lit', you.torch, (lit) => find('[data-use="torch"]').classList.toggle('is-none', !lit));
}
/* Makes a part of it move once */
export function flash(selector, name) {
    const box = find(selector);
    box.classList.remove(name);
    void box.offsetWidth;
    box.classList.add(name);
}
let quiet;
export function note(words, long = 3200) {
    const box = find('.note');
    box.textContent = words;
    box.classList.add('is-on');
    clearTimeout(quiet);
    quiet = setTimeout(() => box.classList.remove('is-on'), long);
}
export function hush() {
    clearTimeout(quiet);
    find('.note').classList.remove('is-on');
}
export function say(words) {
    const box = find('.whisper');
    box.textContent = words;
    box.style.left = `${8 + Math.random() * 45}%`;
    box.style.top = `${15 + Math.random() * 55}%`;
    box.style.rotate = `${(Math.random() - 0.5) * 14}deg`;
    flash('.whisper', 'is-on');
}

/* The map that lies somewhere in the maze: faint walls everywhere, dark ones where you have been, and the way out when you have seen it */
export function drawMap(maze, been, you, exitSeen) {
    const paper = find('.map');
    const pen = paper.getContext('2d');
    const each = 500 / maze.size;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = '#b9ab8a';
    pen.fillRect(0, 0, 560, 560);
    for (let i = 0; i < 26; i++) { pen.fillStyle = `rgb(70 40 20 / ${0.03 + (i % 5) * 0.012})`; pen.beginPath(); pen.ellipse((i * 137) % 560, (i * 211) % 560, 30 + (i * 17) % 80, 22 + (i * 29) % 60, i, 0, 7); pen.fill(); }
    pen.translate(30, 30);
    pen.lineCap = 'round';
    pen.lineWidth = 2.6;
    pen.strokeStyle = '#2a1a12';
    const some = (k) => Math.sin(k * 12.9) * 1.3; // no line is quite straight
    pen.globalAlpha = 0.3; // the old print
    pen.lineWidth = 1.4;
    pen.beginPath();
    for (let c = 0; c < maze.cells; c++) {
        const [i, j] = maze.at(c);
        for (let way = 0; way < 4; way++) {
            if (maze.edge(i, j, way) !== 1) continue;
            const [dx, dz] = WAYS[way];
            const [x, y] = [(i + 0.5 + dx / 2) * each, (j + 0.5 + dz / 2) * each];
            pen.moveTo(x - dz * each / 2, y - dx * each / 2);
            pen.lineTo(x + dz * each / 2, y + dx * each / 2);
        }
    }
    pen.stroke();
    pen.globalAlpha = 1;
    pen.lineWidth = 2.6;
    for (const c of been) {
        const [i, j] = maze.at(c);
        for (let way = 0; way < 4; way++) {
            if (maze.edge(i, j, way) !== 1) continue;
            const [dx, dz] = WAYS[way];
            const [x, y] = [(i + 0.5 + dx / 2) * each, (j + 0.5 + dz / 2) * each];
            pen.beginPath();
            pen.moveTo(x - dz * each / 2 + some(c + way), y - dx * each / 2 + some(c * 2 + way));
            pen.lineTo(x + dz * each / 2 + some(c * 3 + way), y + dx * each / 2 + some(c * 5 + way));
            pen.stroke();
        }
    }
    const spot = (c) => maze.at(c).map((v) => (v + 0.5) * each);
    pen.fillStyle = pen.strokeStyle = '#8f120c';
    for (const { x, z, along, locked } of maze.doors) { // a lock on every locked door
        if (!locked) continue;
        const [a, b] = [x / 3 * each, z / 3 * each];
        pen.fillRect(a - (along ? each * 0.3 : 2), b - (along ? 2 : each * 0.3), along ? each * 0.6 : 4, along ? 4 : each * 0.6);
        pen.beginPath(); pen.arc(a, b, Math.max(3.5, each * 0.13), 0, 7); pen.fill();
    }
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `700 ${Math.max(13, each * 0.62)}px Georgia`;
    if (exitSeen) pen.fillText('EXIT', ...spot(maze.exit));
    const [x, y] = [you.x / 3 * each, you.z / 3 * each];
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x + Math.sin(you.turn) * 10, y + Math.cos(you.turn) * 10);
    pen.lineTo(x + Math.sin(you.turn + 2.5) * 8, y + Math.cos(you.turn + 2.5) * 8);
    pen.lineTo(x + Math.sin(you.turn - 2.5) * 8, y + Math.cos(you.turn - 2.5) * 8);
    pen.fill();
}
