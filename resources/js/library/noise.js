/* What you only hear in the library: the words of the ghosts, your heart while the time runs, paper, and the lights that give up.
   Everything else comes from the maze (audio.js, voice.js). There are no recordings here either. */

import { audio, child, crack, node, now, out, plate, pounce, ready, scare, scream, spread, tape, taped, whisper } from '../maze/audio.js';
import { breathe } from '../maze/nurse.js';
import { learn, LINES, rewind, SOUNDS, speak, WORDS } from '../maze/voice.js';

SOUNDS.ZH = [[280, 1700, 2450], null, 0.35, 0, [0.42, 2900, 1500], 75];
Object.assign(WORDS, { awgh: 'AW AH H', ah: 'AH', gee: '-D D ZH IY' });
Object.assign(LINES, {
    awgh: { line: 'awgh:2.6:310:115', voices: [[1, { pitch: 260, small: 1.02, rough: 0.8, shake: 0.08, breathy: 0.5, fall: 0 }], [0.6, { pitch: 260, small: 0.8, rough: 1, shake: 0.09, half: true }]] },
    haha: { line: 'ah:1.1:250:235 ha:0.9:290:240 ha:0.9:310:250 ha:0.9:320:250 ha:1.9:310:160', voices: [[1, { pitch: 260, small: 1.02, rough: 0.6, shake: 0.05, breathy: 0.3, fall: 0 }], [0.7, { pitch: 260, small: 0.8, rough: 1, shake: 0.07, breathy: 0.4, half: true }]] },
    gg: { line: 'ah:1.1:250:235 ha:0.9:290:240 ha:0.9:310:250 ha:0.9:320:250 ha:1.7:310:180 .:1.3 gee:1.5:245:225 .:0.4 gee:3:230:115', voices: [[1, { pitch: 260, small: 1.02, rough: 0.6, shake: 0.05, breathy: 0.3, fall: 0 }], [0.7, { pitch: 260, small: 0.8, rough: 1, shake: 0.07, breathy: 0.4, half: true }]] },
});
/* Takes a moment, so it is done while the menu is open */
export const rehearse = async () => { for (const name of ['awgh', 'haha', 'gg', ...Object.values(COMES), ...Object.values(SCREAMS)]) { learn(name); await breathe(); } };

/* What the children say when they come, and what is on the tape when the face flies open. Their other words are those of the nurse, only higher. */
const COMES = { girl: 'find', boy: 'still', doll: 'play' };
const SCREAMS = { girl: 'late', boy: 'moved', doll: 'laugh' };
const HIGH = { girl: 1.32, boy: 1.2, doll: 1.45 };

const says = (name, gentle, who, to) => { const gain = gentle ? 0.35 : 1.1; if (HIGH[who]) rewind(name, { rate: HIGH[who], gain, rough: gentle ? 1 : 2.5, to }); else speak(name, null, { gain }); };
export const awgh = (gentle, who) => says('awgh', gentle, who);
export const laughs = (gentle, last, who) => says(last ? 'gg' : 'haha', gentle, who, gentle || !HIGH[who] ? undefined : taped()); // last: that was your last life
/* In low-scare mode she whispers, and does not scream. comes: she has seen you, at the other end of the room. appears: her face, after a mistake. */
export function comes(at, gentle, who) { if (COMES[who]) speak(COMES[who], at, { gain: gentle ? 0.5 : 1.3 }); else if (gentle) whisper(at, 0.6); else scream(at, 1.1, 0.55); }
export function appears({ x, eye, z }, gentle, who) {
    if (gentle) return whisper([x, eye[1], z], 0.5);
    if (!COMES[who]) return scare(1);
    tape('in', 5); // somebody presses play, and her own words come back the wrong way round
    rewind(COMES[who], { back: true, rate: 0.82, gain: 0.55, rough: 2, to: taped() });
}
/* A face that opens: first it cracks, and then all of it */
export const cracks = (steel, gain) => plate(steel, gain);
export function opens(who) { spread(who === 'doll'); if (!SCREAMS[who]) return scare(0.7); scare(0.8, true); rewind(SCREAMS[who], { rate: 0.62, gain: 1.4, rough: 9, to: taped() }); }
/* Every second of the question something gives way: a bone of the nurse, or the skin of a child. Not loud. The loud one comes after a mistake. */
export function tears(at, second, who) { if (COMES[who] && second > 2) child('shift', at, true); else { crack(at); if (second > 2) plate(false, 0.25 + 0.12 * second); } }
export const stops = () => tape('out');
export const patter = (at, hard) => child('patter', at, false, hard);
export const pops = (at) => child('pop', at, false);
export const pounces = (what, at) => pounce(what, at);

function tone(at, long, from, to, gain, type = 'sine') {
    const volume = node('Gain', { gain: 0 }, out.effects);
    const one = node('Oscillator', { type }, volume);
    one.frequency.setValueAtTime(from, at);
    one.frequency.exponentialRampToValueAtTime(to, at + long);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(gain, at + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
    one.start(at);
    one.stop(at + long + 0.02);
}
/* Your heart. late: from 0 to 1, how much of your time is gone. */
export function beat(late) {
    if (!ready()) return;
    for (const [wait, k] of [[0, 1], [0.13, 0.7]]) tone(now() + 0.01 + wait, 0.18, 76 + 14 * late, 36, (0.7 + 0.3 * late) * k);
}
/* A bulb with a bad contact */
export function buzz(gain = 1) {
    if (!ready()) return;
    for (let i = 0, t = now(); i < 5; i++, t += 0.08 + Math.random() * 0.22) for (const f of [120, 242]) tone(t, 0.05 + Math.random() * 0.07, f, f * 0.98, 0.09 * gain, 'sawtooth');
}
/* A page that is turned */
export function page() {
    if (!ready()) return;
    const buffer = audio.createBuffer(1, Math.ceil(0.34 * audio.sampleRate), audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) { const k = i / data.length; data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * k) ** 1.5 * (0.35 + 0.65 * Math.abs(Math.sin(k * 21))); }
    node('BufferSource', { buffer }, node('BiquadFilter', { type: 'bandpass', frequency: 3400, Q: 0.7 }, node('Gain', { gain: 0.5 }, out.effects))).start();
}
/* You are out: three notes that go up at last */
export function free() {
    if (!ready()) return;
    [261.6, 329.6, 392, 523.3].forEach((f, i) => tone(now() + 0.2 + i * 0.28, 1.8, f, f * 0.998, 0.16, 'triangle'));
}
