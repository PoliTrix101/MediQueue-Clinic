/* The real clinic. Many people play while they wait there, so this asks the server if it is their turn, and then a message from MediQueue comes over the game.
   Its page is resources/views/partials/clinic-turn.blade.php. The Android app does not have it, because it has no account. The library uses it too. */

import { settings } from './ui.js';

const EVERY = 20; // seconds between two questions
const HOUR = 3600000; // without a key or a touch for so long, nobody is there: every question keeps the login alive, and a shared computer must log out by itself
const SAFE = 1000; // so long no button works: who plays presses keys all the time, and must not answer by mistake

const box = document.querySelector('.turn');
let news = null; // what the server said last
let latest = 0;
let touched = Date.now();
let opened = 0;
let later;

const seen = () => { try { return sessionStorage.getItem('clinic-turn'); } catch { return null; } };
const remember = (key) => { try { sessionStorage.setItem('clinic-turn', key); } catch { /* then it comes again after a reload */ } };

/* Two soft tones, like the bell of a waiting room. The game has its own sound, and that is silent now. */
function ring() {
    if (navigator.userActivation?.hasBeenActive === false) return; // a browser allows no sound before the first press
    navigator.vibrate?.([200, 120, 200]);
    if (!settings.master) return;
    const audio = new AudioContext();
    [[660, 0], [528, 0.42]].forEach(([frequency, from], i, all) => {
        const at = audio.currentTime + 0.05 + from;
        const [tone, loud] = [new OscillatorNode(audio, { frequency }), new GainNode(audio, { gain: 0 })];
        loud.gain.linearRampToValueAtTime(0, at);
        loud.gain.linearRampToValueAtTime(0.3 * settings.master / 100, at + 0.02);
        loud.gain.exponentialRampToValueAtTime(0.001, at + 1.3);
        tone.connect(loud).connect(audio.destination);
        tone.start(at);
        tone.stop(at + 1.4);
        if (i === all.length - 1) tone.onended = () => audio.close();
    });
}

/* still: stops the game, or says no while that would cost you something. Then it tries again soon. */
function show(still) {
    clearTimeout(later);
    if (!news) return box.close(); // the visit is over, or was moved
    if (news.key === seen()) return;
    if (!box.open && !still()) { later = setTimeout(show, 500, still); return; }
    const { key, title, text, number } = news;
    box.querySelector('h2').textContent = title;
    box.querySelector('.turn-text').textContent = text;
    box.querySelector('.turn-number').hidden = !number;
    box.querySelector('.turn-number strong').textContent = number ?? '';
    if (box.open && box.dataset.key === key) return;
    box.dataset.key = key;
    opened = performance.now();
    if (!box.open) box.showModal();
    ring();
}

export function watchTurn(still) {
    if (!box) return; // nurses and admins have no visits
    const check = async () => {
        if (document.hidden || Date.now() - touched > HOUR) return;
        const mine = ++latest;
        const response = await fetch(box.dataset.url, { headers: { Accept: 'application/json' }, cache: 'no-store' }).catch(() => null);
        const answer = response?.ok ? await response.json().catch(() => null) : null;
        if (!answer || mine !== latest) return; // no internet, or a newer question: what we knew still counts
        news = answer.notice;
        show(still);
    };

    for (const name of ['keydown', 'pointerdown']) addEventListener(name, (event) => {
        touched = Date.now();
        if (box.open) event.stopImmediatePropagation(); // the game behind it hears nothing
    }, true);
    const early = (event) => { if (performance.now() - opened < SAFE) { event.preventDefault(); event.stopPropagation(); } };
    box.addEventListener('click', early, true);
    box.addEventListener('cancel', early);
    box.querySelector('button').addEventListener('click', () => box.close());
    box.addEventListener('close', () => { if (news) remember(box.dataset.key); }); // you closed it yourself, so it does not come again
    document.addEventListener('visibilitychange', check);
    setInterval(check, EVERY * 1000);
    check();
}
