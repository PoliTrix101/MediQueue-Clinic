/* The voices of the three children. There are no recordings: a small throat of numbers says every sound of a word, one after the other.
   A sound is where the mouth is (three tones that ring in it), how much voice, how much breath, and how much it hisses. */

import { audio, node, now, out, ready, spot } from './audio.js';

/* [tones], voice, breath, [hiss: how loud, how high, how wide], milliseconds. Two lists of tones: the mouth moves from one to the other. */
export const SOUNDS = {
    IY: [[290, 2250, 3000], null, 1, 0, null, 170], IH: [[400, 1950, 2600], null, 1, 0, null, 95], EH: [[560, 1760, 2550], null, 1, 0, null, 130], AA: [[740, 1180, 2600], null, 1, 0, null, 150], AH: [[640, 1220, 2550], null, 1, 0, null, 95],
    OW: [[560, 1020, 2400], [400, 780, 2350], 1, 0, null, 210], UW: [[330, 1150, 2250], [310, 900, 2200], 1, 0, null, 190], AY: [[740, 1200, 2550], [370, 2080, 2650], 1, 0, null, 240], EY: [[500, 1850, 2550], [320, 2200, 2750], 1, 0, null, 210], AW: [[740, 1280, 2500], [420, 880, 2350], 1, 0, null, 220],
    L: [[340, 950, 2850], null, 0.75, 0, null, 95], Y: [[270, 2250, 3050], null, 0.8, 0, null, 65], M: [[260, 1050, 2200], null, 0.5, 0, null, 95, 1], N: [[260, 1500, 2600], null, 0.5, 0, null, 85, 1],
    V: [[240, 1100, 2150], null, 0.42, 0.05, [0.07, 5200, 5000], 85], Z: [[250, 1400, 2550], null, 0.3, 0, [0.3, 6400, 1500], 100], S: [[320, 1400, 2550], null, 0, 0, [0.55, 6600, 1600], 125], F: [[340, 1100, 2100], null, 0, 0.05, [0.2, 6000, 6000], 115], H: [null, null, 0, 0.55, null, 65],
    '-D': [[210, 1650, 2650], null, 0.13, 0, null, 60], D: [[300, 1700, 2650], null, 0.3, 0.1, [0.32, 3900, 2600], 20], '-T': [[300, 1650, 2650], null, 0, 0, null, 65], T: [[330, 1700, 2650], null, 0, 0.3, [0.55, 4800, 2800], 42], '-P': [[280, 850, 2150], null, 0, 0, null, 95], P: [[300, 850, 2150], null, 0, 0.75, [0.5, 900, 900], 55], '.': [null, null, 0, 0, null, 120],
};
export const WORDS = { // the library adds what its ghost says (resources/js/library/noise.js)
    please: '-P P L IY Z', find: 'F AY N -D D', me: 'M IY', dont: '-D D OW N -T T', move: 'M UW V', moved: 'M UW V -D D', lets: 'L EH -T S', play: '-P P L EY', no: 'N OW', you: 'Y UW', found: 'F AW N -D D', too: '-T T UW', late: 'L EY -T T', ha: 'H AA', hi: 'H IH', he: 'H EH',
};

/* line: words with how long and how high they are, like 'please:1.2:300 find'. A dot is a pause. small: how small the head is (a child: 1.2).
   rough: from 0 to 1. shake: how much the voice trembles. breathy: from 0 to 1. Returns the wave. */
export function wave(line, { pitch = 260, small = 1.2, rough = 0, shake = 0.02, breathy = 0.06, speed = 1, fall = 0.12 } = {}, hz = 24000) {
    const parts = [];
    for (const word of line.split(' ')) {
        const [name, long = 1, high = pitch, end = high] = word.split(':');
        const all = name === '.' ? ['.'] : WORDS[name].split(' ');
        all.forEach((one, i) => { const s = SOUNDS[one]; const vowel = s[2] === 1; parts.push({ s, long: s[5] * (vowel ? long : 1 + (long - 1) * 0.25) * (name === '.' ? long : 1) / speed / 1000, from: Number(high), to: Number(high) + (end - high) * (i + 1) / all.length }); });
    }
    parts.forEach((part, i) => { part.first = part.s[0] ?? (parts.slice(i).find((one) => one.s[0]) ?? parts.findLast((one) => one.s[0])).s[0]; part.last = part.s[1] ?? part.first; });
    const total = parts.reduce((sum, one) => sum + one.long, 0);
    const size = Math.ceil((total + 0.12) * hz);
    const data = new Float32Array(size);
    // Three tones that ring, two higher ones that stay, and one for the hiss
    const ring = () => { let [a, b, c, y1, y2] = [0, 0, 0, 0, 0]; return { set(f, w) { c = -Math.exp(-2 * Math.PI * w / hz); b = 2 * Math.exp(-Math.PI * w / hz) * Math.cos(2 * Math.PI * f / hz); a = 1 - b - c; }, go(x) { const y = a * x + b * y1 + c * y2; y2 = y1; y1 = y; return y; } }; };
    const [f1, f2, f3, f4, f5, hiss, soft] = Array.from({ length: 7 }, ring);
    f4.set(Math.min(3650 * small, hz * 0.42), 280); f5.set(Math.min(4500 * small, hz * 0.46), 380); soft.set(0, 190);
    const now_ = { f: [...parts[0].first], v: 0, b: 0, h: 0, hf: 4000, hw: 2000, nose: 0 };
    let [phase, k, start, last, slow, wobble] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < size; i++) {
        const t = i / hz;
        while (k < parts.length - 1 && t > start + parts[k].long) { start += parts[k].long; k++; }
        const part = parts[k];
        const along = Math.min(1, (t - start) / part.long);
        const ends = t > total;
        const [, , v, b, h, , nose = 0] = part.s;
        const quick = 1 - Math.exp(-1 / (hz * 0.006));
        const glide = 1 - Math.exp(-1 / (hz * (h || !v ? 0.012 : 0.022)));
        for (let q = 0; q < 3; q++) now_.f[q] += (part.first[q] + (part.last[q] - part.first[q]) * Math.min(1, Math.max(0, along * 1.5 - 0.25)) - now_.f[q]) * glide;
        now_.v += ((ends ? 0 : v) - now_.v) * quick * (v ? 0.6 : 1); now_.b += ((ends ? 0 : b + v * breathy) - now_.b) * quick; now_.h += ((ends ? 0 : h?.[0] ?? 0) - now_.h) * quick; now_.nose += (nose - now_.nose) * quick;
        if (i % 24 === 0) {
            if (h) hiss.set(h[1], h[2]);
            wobble += ((Math.random() - 0.5) * 2 - wobble) * 0.06;
            f1.set(now_.f[0] * small, 70 + 50 * now_.nose); f2.set(now_.f[1] * small, 95 + 160 * now_.nose); f3.set(now_.f[2] * small, 150 + 160 * now_.nose);
        }
        const high = (part.from + (part.to - part.from) * along) * (1 - fall * t / total) * (1 + shake * Math.sin(t * 38) + shake * 1.6 * wobble);
        phase += high / hz;
        let open = 1;
        if (phase >= 1) { phase -= 1; slow = 1 - slow; }
        if (rough) open = 1 - rough * 0.55 * slow; // every second beat is weaker: that growls
        const pulse = phase < 0.6 ? 6.75 * (phase / 0.6) ** 2 * (1 - phase / 0.6) * open : 0;
        const white = Math.random() * 2 - 1;
        const source = (pulse - last) * hz / 1500 * now_.v + white * now_.b * 0.5 * (now_.v > 0.3 ? 0.4 + pulse * 0.6 : 1);
        last = pulse;
        const voice = f5.go(f4.go(f3.go(f2.go(f1.go(source)))));
        data[i] = voice + hiss.go(white) * now_.h * 1.1;
    }
    let most = 0;
    for (const one of data) most = Math.max(most, Math.abs(one));
    for (let i = 0; i < size; i++) { const x = data[i] / most; data[i] = rough ? Math.tanh(x * (1 + 4 * rough)) / Math.tanh(1 + 4 * rough) : x; }
    return data;
}

/* What they say, and in how many voices at once: [how loud, how]. Under a child there can be something bigger, half as high. */
export const LINES = {
    find: { line: 'please:1.5:262:290 .:0.5 find:1.25:285:262 me:2.1:270:215', voices: [[1, { pitch: 262, breathy: 0.22, shake: 0.03, speed: 0.86 }], [0.16, { pitch: 262, small: 1.05, shake: 0.03, speed: 0.86, breathy: 1.4 }]] },
    still: { line: 'dont:1.1:235 move:1.4:225:200 .:2.6 dont:1:240 .:0.8 dont:1.2:235 move:2.6:225:165', voices: [[1, { pitch: 235, small: 1.17, breathy: 0.12, speed: 0.92 }], [0.4, { pitch: 235, small: 0.95, rough: 0.5, speed: 0.92, breathy: 0.3, half: true }]] },
    play: { line: 'lets:1.3:300:320 play:2.5:350:270', voices: [[1, { pitch: 320, small: 1.18, rough: 0.12, shake: 0.03, speed: 0.88, fall: 0 }], [0.4, { pitch: 320, small: 1.0, rough: 0.7, shake: 0.05, speed: 0.88, half: true }]] },
    no: { line: 'no:1.1:350 .:0.5 no:1.1:365 .:0.4 no:2.3:400:350 .:0.4 no:5.2:480:150', voices: [[1, { pitch: 370, small: 1.24, rough: 0.2, shake: 0.05, fall: 0 }], [0.45, { pitch: 370, small: 0.92, rough: 0.9, shake: 0.06, half: true }]] },
    laugh: { line: 'hi:0.9:330 hi:0.8:350 he:0.8:370 .:0.4 ha:0.8:400:330 ha:0.8:430:350 ha:0.8:460:360 ha:0.8:480:370 ha:0.9:470:350 ha:0.9:440:320 ha:1:400:280 ha:1.3:350:230 .:0.8 hi:0.7:420 hi:0.7:460 ha:2.6:520:210', voices: [[1, { pitch: 400, small: 1.2, rough: 0.55, shake: 0.05, breathy: 0.3, speed: 1.12, fall: 0 }], [0.7, { pitch: 400, small: 0.82, rough: 1, shake: 0.07, breathy: 0.4, speed: 1.12, half: true }]] },
    found: { line: 'you:1.2:255 found:1.3:275:250 me:2.6:255:200', voices: [[1, { pitch: 262, breathy: 0.35, shake: 0.02, speed: 0.86 }]] },
    late: { line: 'too:1.4:230 late:2.2:225:130', voices: [[1, { pitch: 240, small: 1.05, rough: 0.3, shake: 0.04 }], [0.5, { pitch: 240, small: 0.8, rough: 1, shake: 0.07, half: true }]] },
    moved: { line: 'you:1.3:240 moved:2.4:260:140', voices: [[1, { pitch: 240, small: 1.05, rough: 0.3, shake: 0.04 }], [0.5, { pitch: 240, small: 0.8, rough: 1, shake: 0.07, half: true }]] },
};
export const mixed = (name, hz) => { // all voices of a line in one wave
    const { line, voices } = LINES[name];
    const all = voices.map(([gain, how]) => [gain, wave(how.half ? line.replace(/:(\d{3})/g, (_, high) => `:${high / 2}`) : line, how.half ? { ...how, fall: 0, pitch: how.pitch / 2 } : how, hz)]);
    const data = new Float32Array(Math.max(...all.map(([, one]) => one.length)));
    for (const [gain, one] of all) for (let i = 0; i < one.length; i++) data[i] += one[i] * gain;
    const most = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return data.map((v) => v / most * 0.9);
};

const HZ = 24000;
const made = {};
export const long = {}; // seconds of every line, as soon as it is made
export const ALL = Object.keys(LINES);
/* Makes a line before it is needed. It takes about a tenth of a second. */
export function learn(name) { if (!made[name]) { made[name] = mixed(name, HZ); long[name] = made[name].length / HZ; } }

/* One of them says a line, from where it stands. behind: a wall is in between. at null: right in your ear. Returns how many seconds it takes. */
export function speak(name, at, { gain = 1, behind = false } = {}) {
    learn(name);
    if (!ready()) return long[name];
    if (made[name] instanceof Float32Array) { const buffer = audio.createBuffer(1, made[name].length, HZ); buffer.copyToChannel(made[name], 0); made[name] = buffer; }
    const s = at ? spot(at, { behind: behind ? 0.3 : 0, near: 4.5, fade: 0.9, gain: 1.15 * gain, wet: 0.75 }) : { in: node('Gain', { gain }, out.effects, node('Gain', { gain: 0.35 }, out.echo)), end: () => {} };
    node('BufferSource', { buffer: made[name] }, s.in).start(now() + 0.01);
    s.end(long[name] + 4);
    return long[name];
}
/* The same line from an old tape. rate: how fast it runs. back: the wrong way round. rough: how broken. */
export function rewind(name, { rate = 1, gain = 1, back = false, rough = 3, to } = {}) {
    learn(name);
    if (!ready()) return;
    speak(name, null, { gain: 0 }); // makes it ready to play
    let buffer = made[name];
    if (back) { buffer = audio.createBuffer(1, made[name].length, HZ); buffer.copyToChannel(made[name].getChannelData(0).slice().reverse(), 0); }
    const loud = node('WaveShaper', { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * rough)) }, node('Gain', { gain }, to ?? out.effects, node('Gain', { gain: 0.4 }, out.echo)));
    const source = node('BufferSource', { buffer, playbackRate: rate }, loud);
    for (const [f, far] of [[4.3, 0.05], [0.7, 0.07]]) { const wow = node('Oscillator', { frequency: f }, node('Gain', { gain: far * rate }, source.playbackRate)); wow.start(); wow.stop(now() + 6); }
    source.start(now() + 0.01);
}
