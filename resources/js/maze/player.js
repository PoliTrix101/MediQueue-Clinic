/* You: keys, mouse and touch, walking, running, crouching, the flashlight, and hiding in a locker. What you press goes to press() in main.js. */

import * as sound from './audio.js';

const PACE = { walk: 2.05, run: 4.1, low: 1.05 };
export const TALL = 1.62;
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);

export const keys = new Set();
let look = [0, 0];
let stick = [0, 0];

/* on: { press(code), touch(), lost() } . playing: whether the game wants the keys now. */
export function listenTo(canvas, on, playing) {
    addEventListener('keydown', (event) => {
        if (!playing() || event.metaKey || event.altKey || event.ctrlKey) return;
        if (event.code === 'Tab' || event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
        if (!event.repeat) on.press(event.code);
        keys.add(event.code);
    });
    addEventListener('keyup', (event) => keys.delete(event.code));
    addEventListener('blur', () => { keys.clear(); on.lost(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) on.lost(); });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) on.lost(); });
    const turn = (x, y) => { if (playing() && Math.abs(x) < 400) look = [look[0] + x, look[1] + y]; };
    addEventListener('mousemove', (event) => { if (document.pointerLockElement === canvas) turn(event.movementX, event.movementY); });
    addEventListener('mousedown', (event) => { if (playing() && event.button === 0 && document.pointerLockElement === canvas) on.press('Mouse'); });
    // Without a locked mouse, and on touch screens: drag
    let finger = null;
    canvas.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'touch') on.touch();
        else if (playing() && !document.pointerLockElement) lock(canvas);
        finger ??= [event.pointerId, event.clientX, event.clientY];
    });
    addEventListener('pointermove', (event) => {
        if (!finger || finger[0] !== event.pointerId || document.pointerLockElement) return;
        turn((event.clientX - finger[1]) * 2.2, (event.clientY - finger[2]) * 2.2);
        finger = [event.pointerId, event.clientX, event.clientY];
    });
    for (const name of ['pointerup', 'pointercancel']) addEventListener(name, (event) => { if (finger?.[0] === event.pointerId) finger = null; });

    const pad = document.querySelector('.touch-stick');
    const push = (event) => {
        const box = pad.getBoundingClientRect();
        const [x, y] = [(event.clientX - box.left) / box.width * 2 - 1, (event.clientY - box.top) / box.height * 2 - 1];
        const long = Math.max(1, Math.hypot(x, y) / 0.8);
        stick = [x / long / 0.8, -y / long / 0.8];
        pad.firstElementChild.style.translate = `${x / long * 44}px ${y / long * 44}px`;
    };
    pad.addEventListener('pointerdown', (event) => { pad.setPointerCapture(event.pointerId); push(event); });
    pad.addEventListener('pointermove', (event) => { if (pad.hasPointerCapture(event.pointerId)) push(event); });
    pad.addEventListener('lostpointercapture', () => { stick = [0, 0]; pad.firstElementChild.style.translate = ''; });
    for (const button of document.querySelectorAll('.touch button')) {
        const code = button.dataset.key;
        const stays = ['KeyC', 'ShiftLeft'].includes(code); // a second press ends it
        button.addEventListener('pointerdown', (event) => { event.preventDefault(); if (stays && keys.has(code)) keys.delete(code); else { keys.add(code); on.press(code); } });
        if (!stays) for (const name of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(name, () => keys.delete(code));
    }
}
export function lock(canvas) {
    if (matchMedia('(pointer: coarse)').matches || !canvas.requestPointerLock) return;
    Promise.resolve(canvas.requestPointerLock({ unadjustedMovement: true })).catch(() => Promise.resolve(canvas.requestPointerLock()).catch(() => {}));
}

/* Where you wake up, and which way you look then */
export function startOf(maze) {
    const [x, z] = maze.middle(maze.start);
    const way = [0, 1, 2, 3].find((k) => maze.edge(...maze.at(maze.start), k) !== 1) ?? 0;
    return { x, z, turn: [Math.PI / 2, 0, -Math.PI / 2, Math.PI][way] };
}
export function makePlayer(maze, saved = {}) {
    const { x, z, turn } = startOf(maze);
    return {
        x, z, turn, height: 0, hp: 100, stamina: 100, sanity: 100, battery: 100, torch: true, medkit: 0, pills: 0, spare: 0, inhaler: 0, key: 0, map: false, gun: null, bullets: 0, // bullets: that you found before the gun
        ...saved, speed: [0, 0], tall: 0.5, gait: 0, side: 1, low: false, running: false, spent: false, hidden: null, caught: false, eye: [x, TALL, z], ahead: [0, 0, 1], bob: 0, roll: 0, shake: 0, forced: null,
    };
}

/* Every frame. rests: how fast your stamina comes back, 1 is normal. noise(loud) tells the nurse. Returns how the head moves. */
export function movePlayer(you, maze, s, { mouse, calm, rests = 1 }, noise) {
    const each = 0.0021 * mouse;
    you.turn -= look[0] * each;
    you.height = clamp(you.height - look[1] * each, -1.35, 1.35);
    look = [0, 0];
    const held = (...names) => Number(names.some((name) => keys.has(name)));
    you.turn += (held('ArrowLeft') - held('ArrowRight')) * s * 2.3;
    if (you.forced) { // something makes you look
        const { at, left } = you.forced;
        const [dx, dy, dz] = [at[0] - you.eye[0], at[1] - you.eye[1], at[2] - you.eye[2]];
        const to = Math.atan2(dx, dz);
        const share = 1 - Math.exp(-s * 17);
        you.turn += Math.atan2(Math.sin(to - you.turn), Math.cos(to - you.turn)) * share;
        you.height += (Math.atan2(dy, Math.hypot(dx, dz)) - you.height) * share;
        you.forced = left > s ? { at, left: left - s } : null;
    }
    if (you.hidden) {
        const front = you.hidden.turn;
        you.turn = front + clamp(Math.atan2(Math.sin(you.turn - front), Math.cos(you.turn - front)), -0.75, 0.75);
        you.height = clamp(you.height, -0.5, 0.4);
        you.speed = [0, 0];
    }

    let [side, ahead] = [stick[0] + held('KeyD') - held('KeyA'), stick[1] + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')];
    const strong = Math.hypot(side, ahead);
    const goes = strong > 0.1 && !you.hidden && !you.frozen;
    if (strong > 1) [side, ahead] = [side / strong, ahead / strong];
    you.low = held('KeyC') > 0 && !you.hidden;
    if (you.stamina <= 0) you.spent = true;
    if (you.stamina > 28) you.spent = false;
    you.running = goes && ahead > -0.2 && held('ShiftLeft', 'ShiftRight') > 0 && !you.low && !you.spent;
    you.stamina = clamp(you.stamina + s * (you.running ? -15 : (goes ? 9 : 15) * rests), 0, 100);
    const how = you.running ? 'run' : you.low ? 'low' : 'walk';
    const [sn, cs] = [Math.sin(you.turn), Math.cos(you.turn)];
    const pace = goes ? PACE[how] * (you.hp < 30 ? 0.88 : 1) : 0;
    const wish = [(ahead * sn - side * cs) * pace, (ahead * cs + side * sn) * pace];
    you.speed = you.speed.map((v, i) => v + (wish[i] - v) * (1 - Math.exp(-s * 9)));
    const before = [you.x, you.z];
    if (!you.hidden) [you.x, you.z] = maze.push(you.x + you.speed[0] * s, you.z + you.speed[1] * s, 0.27);
    const gone = Math.hypot(you.x - before[0], you.z - before[1]);

    // Your steps, and how your head goes with them
    you.gait += gone / (you.running ? 1.25 : you.low ? 0.62 : 0.78);
    if (you.gait >= 1) {
        you.gait %= 1;
        you.side = -you.side;
        sound.step([you.x, 0, you.z], how);
        noise({ run: 11, walk: 4.5, low: 1 }[how]);
    }
    const fast = Math.min(1, Math.hypot(...you.speed) / 2);
    const move = calm ? 0.35 : 1;
    const swing = Math.sin((you.gait + (you.side > 0 ? 1 : 0)) * Math.PI);
    you.bob += (fast * (you.running ? 0.05 : 0.024) * Math.abs(Math.cos(you.gait * Math.PI)) - you.bob) * (1 - Math.exp(-s * 18));
    you.roll += (((side * -0.012 + swing * (you.running ? 0.011 : 0.004)) * fast + (Math.random() - 0.5) * you.shake * 0.12) * move + (you.tilt ?? 0) - you.roll) * (1 - Math.exp(-s * 12));
    you.shake = Math.max(0, you.shake - s * 1.6);
    you.tall += ((you.sink ?? (you.low ? 0.95 : TALL)) - you.tall) * (1 - Math.exp(-s * (you.sink ? 5 : you.tall < 0.9 ? 1.6 : you.tall < 1.3 ? 2.6 : 8))); // sink: your legs give way.   // at first you get up from the floor
    const breath = Math.sin(performance.now() / 900) * 0.006;
    const lean = swing * fast * 0.018 * move;
    you.eye = you.hidden ? [you.hidden.x + Math.sin(you.hidden.turn) * 0.36, 1.55 + breath, you.hidden.z + Math.cos(you.hidden.turn) * 0.36]
        : [you.x - cs * lean + (Math.random() - 0.5) * you.shake * 0.05 * move, you.tall + you.bob * move + breath, you.z + sn * lean + (Math.random() - 0.5) * you.shake * 0.05 * move];
    const c = Math.cos(you.height);
    you.ahead = [Math.sin(you.turn) * c, Math.sin(you.height), Math.cos(you.turn) * c];

    if (you.torch) { you.battery = Math.max(0, you.battery - s * 0.36); if (!you.battery) { you.torch = false; sound.take('switch'); } } // about four and a half minutes, and then you need new batteries
}
