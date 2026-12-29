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
export function hud({ you, books, need, mode, goal, prompt, explored, task }) {
    for (const [name, value] of [['health', you.hp], ['stamina', you.stamina], ['sanity', you.sanity]]) {
        put(name, Math.round(value * 2) / 2, (v) => { find(`.bar-${name} b`).style.transform = `scaleX(${v / 100})`; });
        put(`${name} low`, value < 28 || (name === 'stamina' && you.spent), (low) => find(`.bar-${name}`).classList.toggle('is-low', low));
    }
    put('books', need ? `${books} / ${need}` : `${explored}%`, (text) => { find('.hud-books b').textContent = text; });
    put('what', need ? 'Books collected' : 'Explored', (text) => { find('.hud-books span').textContent = text; });
    put('mode', mode, (text) => { find('.hud-mode').textContent = text; });
    put('task', task?.words ?? '', (words) => { find('.hud-task').hidden = !words; find('.hud-task span').textContent = words; }); // what a child wants from you, and how long
    if (task) { put('part', Math.round(task.part * 100) / 100, (part) => { find('.hud-task b').style.transform = `scaleX(${part})`; }); put('good', Boolean(task.good), (good) => find('.hud-task').classList.toggle('is-good', good)); }
    put('goal', goal, (text) => { find('.hud-goal').textContent = text; });
    const { gun } = you;
    const free = prompt === ''; // null: something is in your face, and no words may lie over it
    const loads = free && gun?.darts && !gun.loaded && !you.hidden;
    const empty = free && !you.battery && you.spare && !you.hidden;
    put('prompt', loads ? 'R|Load the tranq gun' : empty ? '3|Put in new batteries' : prompt ? `E|${prompt}` : '', (text) => { const [key, words] = text.split('|'); find('.hud-prompt').innerHTML = ''; if (words) find('.hud-prompt').append(Object.assign(document.createElement('kbd'), { textContent: key }), ` ${words}`); });
    put('gun', gun ? `${gun.loaded} / ${gun.darts}` : '', (text) => { // loaded, and still to load
        const box = find('[data-use="gun"]');
        box.hidden = !text;
        box.lastElementChild.textContent = text;
        box.classList.toggle('is-none', text === '0 / 0');
        const button = find('[data-key="Gun"]');
        button.hidden = !text || text === '0 / 0';
        button.textContent = gun?.loaded ? 'Shoot' : 'Load';
    });
    for (const name of ['medkit', 'pills', 'spare', 'inhaler', 'key']) put(name, you[name], (many) => { const box = find(`[data-use="${name}"]`); box.lastElementChild.textContent = many; box.classList.toggle('is-none', !many); });
    put('map', you.map, (has) => { const box = find('[data-use="map"]'); box.lastElementChild.textContent = has ? 1 : 0; box.classList.toggle('is-none', !has); body.classList.toggle('has-map', has); });
    put('torch', Math.ceil(you.battery / 34), (level) => { find('.cell').dataset.level = level; }); // 3 is full, 0 is empty
    put('weak', you.torch && you.battery < 14, (weak) => find('.cell').classList.toggle('is-weak', weak));
    put('lit', you.torch, (lit) => find('[data-use="torch"]').classList.toggle('is-none', !lit));
}
/* The five places of the code of the chest (chest.js), in their order. null: nobody needs it any more. */
export function code(signs) {
    put('code', signs ? signs.map((sign) => sign || '_').join('') : '', (text) => {
        const box = find('.hud-code');
        const was = [...box.children].map((one) => one.textContent);
        box.hidden = !text;
        box.setAttribute('aria-label', `Code of the chest: ${[...text].join(' ')}`);
        box.replaceChildren(...[...text].map((sign, i) => Object.assign(document.createElement('b'), { textContent: sign === '_' ? '' : sign, className: sign !== '_' && was[i] === '' ? 'is-new' : '' })));
    });
}
/* What a video recorder writes over its picture. t: seconds, or null when there is no tape. */
export function tape(t, words) {
    put('tape', t !== null, (is) => body.classList.toggle('is-taped', is));
    if (t === null) return;
    const two = (v) => String(Math.floor(v)).padStart(2, '0');
    put('tape words', words, (text) => { Object.assign(find('.tape b'), { textContent: text, className: text === 'REWIND' ? 'is-back' : '' }); });
    put('tape time', `AM 3:33:${two(7 + t)}:${two((t % 1) * 25)}`, (text) => { find('.tape time').textContent = text; });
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
    for (const name of ['.note', '.whisper']) find(name).classList.remove('is-on');
}
/* Words that come and go somewhere. from: not higher than this, in percent. */
export function say(words, from = 15) {
    const box = find('.whisper');
    box.textContent = words;
    box.style.left = `${8 + Math.random() * 45}%`;
    box.style.top = `${from + Math.random() * (70 - from)}%`;
    box.style.rotate = `${(Math.random() - 0.5) * 14}deg`;
    flash('.whisper', 'is-on');
}

/* The small round one at the top right, when you have the map. It only shows what is near you, and the way you look is up. */
export function drawNear(maze, been, you, exitSeen) {
    const pen = find('.near').getContext('2d');
    const [middle, each] = [112, 13.5]; // pixels, and pixels for a metre
    const turn = you.turn - Math.PI;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, 224, 224);
    pen.save();
    pen.beginPath(); pen.arc(middle, middle, 106, 0, 7); pen.clip();
    pen.fillStyle = '#b9ab8a';
    pen.fillRect(0, 0, 224, 224);
    pen.translate(middle, middle);
    pen.rotate(turn);
    pen.scale(each, each);
    pen.translate(-you.x, -you.z);
    pen.lineCap = 'round';
    pen.strokeStyle = '#2a1a12';
    const [a, b] = maze.at(maze.cellAt(you.x, you.z));
    for (let j = Math.max(0, b - 3); j <= Math.min(maze.size - 1, b + 3); j++) for (let i = Math.max(0, a - 3); i <= Math.min(maze.size - 1, a + 3); i++) {
        const known = been.has(maze.id(i, j));
        pen.globalAlpha = known ? 1 : 0.35;
        pen.lineWidth = known ? 0.22 : 0.13;
        for (let way = 0; way < 4; way++) {
            const what = maze.edge(i, j, way);
            if (!what) continue;
            const [dx, dz] = WAYS[way];
            const [x, z] = [(i + 0.5 + dx / 2) * 3, (j + 0.5 + dz / 2) * 3];
            pen.beginPath();
            for (const [from, to] of what === 1 ? [[-1.5, 1.5]] : [[-1.5, -0.7], [0.7, 1.5]]) { pen.moveTo(x + dz * from, z + dx * from); pen.lineTo(x + dz * to, z + dx * to); } // with a gap for a door
            pen.stroke();
        }
    }
    pen.globalAlpha = 1;
    for (const door of maze.doors) {
        if (door.gone || Math.hypot(door.x - you.x, door.z - you.z) > 9 || !(door.locked || maze.shut(door))) continue;
        pen.strokeStyle = door.locked ? '#a3170f' : '#6d5236';
        pen.lineWidth = door.locked ? 0.42 : 0.2;
        pen.beginPath(); pen.moveTo(door.x - (door.along ? 0.55 : 0), door.z - (door.along ? 0 : 0.55)); pen.lineTo(door.x + (door.along ? 0.55 : 0), door.z + (door.along ? 0 : 0.55)); pen.stroke();
    }
    pen.restore();
    // What you look for stays at the edge while it is far away
    const mark = (x, z, colour) => {
        const [dx, dz] = [(x - you.x) * each, (z - you.z) * each];
        const far = Math.hypot(dx, dz) || 1;
        const k = Math.min(1, 94 / far);
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        pen.fillStyle = colour;
        pen.beginPath(); pen.arc(middle + (dx * c - dz * s) * k, middle + (dx * s + dz * c) * k, 8, 0, 7); pen.fill();
        pen.lineWidth = 2; pen.strokeStyle = '#e9dfc6'; pen.stroke();
    };
    if (exitSeen) mark(maze.door.x, maze.door.z, '#a3170f');
    const { chest } = maze;
    if (chest?.hint) for (const one of maze.lies()) if (one.kind === 'block') mark(one.x, one.z, '#d08a1e');
    if (chest?.known && !chest.holds.took) mark(chest.x, chest.z, '#6b4312');
    const gun = maze.loot.find((one) => one.kind === 'gun' && !one.took);
    if (gun) mark(gun.x, gun.z, '#123f63');
    pen.fillStyle = '#8f120c';
    pen.beginPath(); pen.moveTo(middle, middle - 12); pen.lineTo(middle + 8, middle + 9); pen.lineTo(middle, middle + 4); pen.lineTo(middle - 8, middle + 9); pen.fill();
    pen.strokeStyle = '#1a0f0a';
    pen.lineWidth = 6;
    pen.beginPath(); pen.arc(middle, middle, 107, 0, 7); pen.stroke();
}

/* Two small pictures for the maps: the chest, and a block with its sign */
export function drawChest(pen, x, y) {
    pen.save();
    Object.assign(pen, { fillStyle: '#8a5a22', strokeStyle: '#2a1606', lineWidth: 1.8, lineJoin: 'round' });
    pen.beginPath(); pen.moveTo(x - 10, y - 1); pen.lineTo(x - 10, y - 4); pen.quadraticCurveTo(x, y - 14, x + 10, y - 4); pen.lineTo(x + 10, y + 8); pen.lineTo(x - 10, y + 8); pen.closePath(); pen.fill(); pen.stroke();
    pen.beginPath(); pen.moveTo(x - 10, y - 1); pen.lineTo(x + 10, y - 1); pen.stroke();
    pen.fillStyle = '#e8c25a'; pen.fillRect(x - 2, y - 2, 4, 5);
    pen.restore();
}
export function drawBlock(pen, x, y, sign) {
    pen.save();
    Object.assign(pen, { fillStyle: '#e0a13a', strokeStyle: '#3a1d06', lineWidth: 1.6, font: '700 14px Georgia', textAlign: 'center', textBaseline: 'middle' });
    pen.fillRect(x - 8, y - 8, 16, 16); pen.strokeRect(x - 8, y - 8, 16, 16);
    pen.fillStyle = '#3a1d06'; pen.fillText(sign, x, y + 1);
    pen.restore();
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
    const { chest } = maze;
    if (chest?.hint) for (const one of maze.lies()) if (one.kind === 'block') drawBlock(pen, one.x / 3 * each, one.z / 3 * each, one.look.at(-1));
    if (chest?.known && !chest.holds.took) {
        const [a, b] = [chest.x / 3 * each, chest.z / 3 * each];
        drawChest(pen, a, b);
        pen.fillStyle = '#4a2c0c';
        pen.font = '700 14px Georgia';
        pen.fillText('CHEST', Math.min(Math.max(a, 16), 484), b > 470 ? b - 17 : b + 18);
        pen.fillStyle = '#8f120c';
        pen.font = `700 ${Math.max(13, each * 0.62)}px Georgia`;
    }
    const gun = maze.loot.find((one) => one.kind === 'gun' && !one.took);
    if (gun) { // a ring around it that somebody drew with a pen
        const [a, b] = [gun.x / 3 * each, gun.z / 3 * each];
        const wide = 13 + 2 * Math.sin(performance.now() / 260);
        pen.fillStyle = pen.strokeStyle = '#123f63';
        pen.lineWidth = 3;
        pen.beginPath(); pen.ellipse(a, b, wide, wide * 0.86, 0.4, 0, 7); pen.stroke();
        pen.beginPath(); pen.rect(a - 7, b - 4, 14, 4); pen.rect(a - 6, b - 1, 4, 7); pen.fill();
        pen.font = '700 15px Georgia';
        const words = 'TRANQ GUN';
        const half = pen.measureText(words).width / 2;
        pen.fillText(words, Math.min(Math.max(a, half - 14), 514 - half), b > 470 ? b - 24 : b + 25);
        pen.fillStyle = pen.strokeStyle = '#8f120c';
    }
    const [x, y] = [you.x / 3 * each, you.z / 3 * each];
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x + Math.sin(you.turn) * 10, y + Math.cos(you.turn) * 10);
    pen.lineTo(x + Math.sin(you.turn + 2.5) * 8, y + Math.cos(you.turn + 2.5) * 8);
    pen.lineTo(x + Math.sin(you.turn - 2.5) * 8, y + Math.cos(you.turn - 2.5) * 8);
    pen.fill();
}
