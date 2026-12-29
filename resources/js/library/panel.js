/* Everything in front of the library: the page of a book, your bag, the map, the question with its bar, the smoke, and the two endings.
   Words of the admin only go in as text, never as HTML. */

import { drawBlock, drawChest, drawMap } from '../maze/ui.js';

const find = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const put = (selector, text) => { for (const box of all(selector)) box.textContent = text; };
const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });

/* One book in a box with data-book="name", "drug_class" and so on */
function write(box, medicine) { for (const spot of box.querySelectorAll('[data-book]')) spot.textContent = medicine[spot.dataset.book]; }
export function book(medicine, words) { write(find('[data-page="book"]'), medicine); put('.book-count', words); }

/* Your bag: the books that you have, and the page of one of them */
let open = null;
export function bag(books) {
    const list = find('.bag-list');
    find('.bag-none').hidden = books.length > 0;
    find('.bag-page').hidden = !books.length;
    if (!books.includes(open)) open = books.at(-1);
    list.replaceChildren(...books.map((one) => {
        const button = Object.assign(document.createElement('button'), { type: 'button', textContent: one.name });
        button.setAttribute('aria-pressed', one === open);
        button.addEventListener('click', () => { open = one; for (const other of list.children) other.setAttribute('aria-pressed', other === button); write(find('.bag-page'), one); });
        return button;
    }));
    if (open) write(find('.bag-page'), open);
}

/* Your hearts, on the screen and over the question */
export function lives(left) {
    for (const row of all('.lives')) { row.setAttribute('aria-label', `Lives: ${left}`); [...row.children].forEach((heart, i) => heart.classList.toggle('is-lost', i >= left)); }
}

/* Only what has changed is written */
const old = {};
function change(name, value, act) { if (old[name] !== value) { old[name] = value; act(value); } }
export function hud(run, { prompt, goal, torch, map }) {
    change('books', `${run.books.length} / ${run.shelf.length}`, (text) => put('.hud-books b', text));
    change('score', run.score, (score) => put('.hud-score b', score));
    change('goal', goal, (text) => put('.hud-goal', text));
    change('torch', torch, (on) => find('[data-do="torch"]').classList.toggle('is-none', !on));
    change('map', map, (has) => { for (const button of all('[data-do="map"], [data-key="KeyM"]')) button.classList.toggle('is-none', !has); });
    change('prompt', prompt, (text) => { const box = find('.hud-prompt'); box.replaceChildren(); if (text) box.append(Object.assign(document.createElement('kbd'), { textContent: 'E' }), ` ${text}`); });
}

/* The whole map: every wall, where you have been, the way out, you, the chest, and the books and blocks that you still need */
export function chart(maze, been, you) {
    drawMap(maze, new Set(Array.from({ length: maze.cells }, (_, c) => c)), you, false);
    const pen = find('.map').getContext('2d');
    const each = 500 / maze.size; // drawMap leaves an edge of 30 around it
    pen.setTransform(1, 0, 0, 1, 30, 30);
    pen.fillStyle = 'rgb(66 96 34 / 20%)';
    for (const c of been) { const [i, j] = maze.at(c); pen.fillRect(i * each, j * each, each, each); }
    const mark = (x, y, size) => { // an open book
        pen.beginPath();
        for (const side of [-1, 1]) { pen.moveTo(x, y - size * 0.45); pen.quadraticCurveTo(x + side * size * 0.6, y - size * 0.95, x + side * size, y - size * 0.6); pen.lineTo(x + side * size, y + size * 0.5); pen.quadraticCurveTo(x + side * size * 0.6, y + size * 0.15, x, y + size * 0.65); pen.closePath(); }
        pen.fill(); pen.stroke();
    };
    Object.assign(pen, { fillStyle: '#4f8a24', strokeStyle: '#16240b', lineWidth: 1.8, lineJoin: 'round' });
    const [i, j] = maze.at(maze.exit);
    Object.assign(pen, { font: '700 15px Georgia', textAlign: 'center', textBaseline: 'middle' });
    const green = pen.fillStyle;
    pen.fillStyle = '#8f120c';
    pen.fillText('EXIT', Math.min(Math.max((i + 0.5) * each, 24), 476), (j + 0.5) * each);
    pen.fillStyle = green;
    const breath = 10 + 1.2 * Math.sin(performance.now() / 320);
    for (const one of maze.lies()) if (one.kind === 'book' && one !== maze.chest.holds) mark(one.x / 3 * each, one.z / 3 * each, breath);
    mark(50, 515, 7);
    pen.fillRect(360, 508, 14, 14);
    drawBlock(pen, 204, 516, '');
    Object.assign(pen, { fillStyle: '#2a1a12', font: '700 14px Georgia', textAlign: 'left', textBaseline: 'middle' });
    pen.fillText('a book to find', 64, 516);
    pen.fillText('a toy block', 219, 516);
    pen.fillText('you were here', 381, 516);
}

/* The question. Ends when it and all four choices can really be seen: nothing is still on its way in, and the browser has drawn it. */
const box = find('.ask');
const choices = all('.ask-choices button');
export async function ask({ question }, words) {
    put('.ask-round', words);
    put('.ask-text', question.text);
    put('.ask-quote', question.quote);
    find('.ask-quote').hidden = !question.quote;
    choices.forEach((button, k) => { button.className = ''; button.disabled = false; button.querySelector('span').textContent = question.choices[k].text; });
    time(5);
    box.className = 'ask';
    box.hidden = false;
    box.scrollTop = 0;
    const picture = () => new Promise((go) => { requestAnimationFrame(go); });
    await picture();
    await Promise.all(box.getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {})));
    await picture();
    await picture();
}
export function time(left) {
    change('bar', Math.round(left * 100) / 100, (v) => { find('.ask-bar b').style.transform = `scaleX(${v / 5})`; });
    change('seconds', left.toFixed(1), (text) => put('.ask-seconds', text));
    change('late', left < 2, (late) => find('.ask-bar').classList.toggle('is-late', late));
}
/* Which one you took, and which one was right */
export function mark({ picked, right, question }) {
    box.hidden = false; // after a mistake it was away, because her face was there
    box.classList.add('is-done', right ? 'is-right' : 'is-wrong');
    choices.forEach((button, k) => { button.disabled = true; if (k === question.answer) button.className = 'is-good'; else if (k === picked) button.className = 'is-bad'; });
}
export function cry(words, right) { const spot = find('.cry'); spot.className = 'cry'; void spot.offsetWidth; spot.textContent = words; spot.dataset.text = words; spot.className = `cry is-on ${right ? 'is-right' : 'is-wrong'}`; }
export const away = () => { box.hidden = true; };
export function quiet() { away(); find('.cry').className = 'cry'; }

/* The endings */
export function over(run, visit) {
    write(find('.over-book'), run.missed);
    put('.over-why', visit.picked === null ? 'Your time was up.' : `You said: ${visit.question.choices[visit.picked].text}`);
    totals(run);
}
export function totals(run) { put('[data-total="score"]', run.score); put('[data-total="books"]', `${run.books.length} / ${run.shelf.length}`); put('.end-saved', 'Saving your score…'); }
export const saved = (words) => put('.end-saved', words);

/* The best score, and what you should read again */
export function record({ best, missed }) {
    find('.record').hidden = !best && !missed.length;
    put('.record-best', best);
    put('.record-missed', missed.map(({ name, times }) => `${name} (${times})`).join(', '));
    find('.record-study').hidden = !missed.length;
}
export function trouble(words) { put('.trouble', words); find('.trouble').hidden = !words; }

/* Smoke that comes from the middle of her face, and drifts away */
const canvas = find('.smoke');
const pen = canvas.getContext('2d');
let puffs = [];
export function smoke() {
    [canvas.width, canvas.height] = [Math.ceil(innerWidth / 3), Math.ceil(innerHeight / 3)]; // it is soft, so a third is enough
    const wide = Math.min(canvas.width, canvas.height * 1.1);
    canvas.hidden = false;
    puffs = Array.from({ length: 64 }, (_, i) => {
        const [a, far] = [Math.random() * 6.28, Math.random() ** 0.6 * wide * 0.27];
        return { x: canvas.width / 2 + Math.cos(a) * far, y: canvas.height * 0.36 + Math.sin(a) * far * 1.15, vx: Math.cos(a) * wide * 0.11 + (Math.random() - 0.5) * wide * 0.1, vy: Math.sin(a) * wide * 0.05 - wide * (0.08 + Math.random() * 0.16), r: wide * (0.05 + Math.random() * 0.08), life: -(i % 8) * 0.04, long: 1.2 + Math.random() * 0.8, green: 0.75 + Math.random() * 0.4 };
    });
}
export function drift(s) {
    if (!puffs.length) return;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const one of puffs) one.life += s;
    puffs = puffs.filter((one) => one.life < one.long);
    if (!puffs.length) return clear();
    for (const one of puffs) {
        if (one.life < 0) continue;
        const k = one.life / one.long;
        one.x += one.vx * s; one.y += one.vy * s;
        const r = one.r * (1 + 2.2 * k);
        const paint = pen.createRadialGradient(one.x, one.y, 0, one.x, one.y, r);
        const strong = 0.34 * Math.min(1, k * 7) * (1 - k) ** 1.3;
        paint.addColorStop(0, `rgb(${118 * one.green} ${138 * one.green} ${112 * one.green} / ${strong})`);
        paint.addColorStop(1, 'rgb(60 74 58 / 0)');
        pen.fillStyle = paint;
        pen.fillRect(one.x - r, one.y - r, r * 2, r * 2);
    }
}
export function clear() { puffs = []; pen.clearRect(0, 0, canvas.width, canvas.height); canvas.hidden = true; }
export { wait };
