/* Everything you hear. There are no recordings: the browser makes it from noise and tones. What has a place in the maze comes from there,
   gets quiet with the distance, dull behind walls, and echoes in the corridors. */

export let audio;
export let out; // { master, ambient, effects, echo }
let noise;
let volumes = { master: 0.8, ambient: 0.8, effects: 0.9 };
const loops = {};
const between = (low, high) => low + Math.random() * (high - low);
export const now = () => audio.currentTime;
const glide = (value, goal, time = 0.1) => value.setTargetAtTime(goal, now(), time);

export function node(kind, values = {}, ...to) {
    const made = audio[`create${kind}`]();
    for (const [name, value] of Object.entries(values)) made[name] instanceof AudioParam ? made[name].value = value : made[name] = value;
    to.forEach((one) => made.connect(one));
    return made;
}

export function wake() {
    if (!audio) {
        audio = new AudioContext();
        const press = node('DynamicsCompressor', { threshold: -16, ratio: 6, attack: 0.002, release: 0.2 }, audio.destination);
        out = { master: node('Gain', { gain: 0 }, press) };
        out.ambient = node('Gain', {}, out.master);
        out.effects = node('Gain', {}, out.master);
        // The echo of a long empty corridor
        const long = audio.sampleRate * 2.6;
        const hall = audio.createBuffer(2, long, audio.sampleRate);
        for (let c = 0; c < 2; c++) { const data = hall.getChannelData(c); let last = 0; for (let i = 0; i < long; i++) { const t = i / long; last += ((Math.random() * 2 - 1) - last) * (0.75 - 0.62 * t); data[i] = last * (1 - t) ** 3.2; } }
        out.echo = node('Convolver', { buffer: hall }, node('Gain', { gain: 0.55 }, out.effects));
        noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        setVolumes(volumes);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
}
export function setVolumes(next) {
    volumes = { ...volumes, ...next };
    if (out) for (const name of Object.keys(volumes)) if (out[name]) glide(out[name].gain, volumes[name] ** 1.6, 0.05);
}
export const sleep = () => audio?.suspend();
export const ready = () => audio?.state === 'running';

/* Where your ears are */
export function listen([x, y, z], [ax, ay, az]) {
    if (!ready()) return;
    const { listener: l } = audio;
    if (l.positionX) { [[l.positionX, x], [l.positionY, y], [l.positionZ, z], [l.forwardX, ax], [l.forwardY, ay], [l.forwardZ, az]].forEach(([value, to]) => glide(value, to, 0.03)); l.upY.value = 1; l.upZ.value = 0; }
    else { l.setPosition(x, y, z); l.setOrientation(ax, ay, az, 0, 1, 0); }
}

/* A spot in the maze that sounds come from. behind: how much wall is in between, from 0 to 1. */
export function spot([x, y, z], { behind = 0, near = 1.6, fade = 1.5, gain = 1, wet = 0.5 } = {}) {
    const dull = node('BiquadFilter', { type: 'lowpass', frequency: 14000 * (1 - behind) ** 2 + 420 });
    const volume = node('Gain', { gain: gain * (1 - behind * 0.35) }, dull);
    const place = node('Panner', { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: near, rolloffFactor: fade, maxDistance: 60 }, out.effects, node('Gain', { gain: wet }, out.echo));
    dull.connect(place);
    [place.positionX.value, place.positionY.value, place.positionZ.value] = [x, y, z];
    return { in: volume, place, dull, end: (after) => setTimeout(() => place.disconnect(), after * 1000) };
}

/* A burst of noise, and a tone that slides */
function puff(to, at, long, type, frequency, Q, gain, end = frequency) {
    const volume = node('Gain', { gain: 0 }, to);
    const filter = node('BiquadFilter', { type, frequency, Q }, volume);
    if (end !== frequency) filter.frequency.exponentialRampToValueAtTime(end, at + long);
    const source = node('BufferSource', { buffer: noise, loop: true }, filter);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(gain, at + Math.min(0.012, long * 0.2));
    volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.start(at, Math.random() * 3);
    source.stop(at + long + 0.02);
}
function tone(to, at, long, from, end, gain, type = 'sine', soft = 0.008) {
    const volume = node('Gain', { gain: 0 }, to);
    const one = node('Oscillator', { type }, volume);
    one.frequency.setValueAtTime(from, at);
    one.frequency.exponentialRampToValueAtTime(end, at + long);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(gain, at + soft);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + long);
    one.start(at);
    one.stop(at + long + 0.02);
    return one;
}


/* What never stops: the building itself, and the music -------------------------------------------------------- */

function stream(name, type, frequency, Q, to = out.ambient) {
    const volume = node('Gain', { gain: 0 }, to);
    const filter = node('BiquadFilter', { type, frequency, Q }, volume);
    node('BufferSource', { buffer: noise, loop: true }, filter).start(0, Math.random() * 3);
    return loops[name] = { volume: volume.gain, colour: filter.frequency };
}

export function begin() {
    if (!audio || loops.drone) return;
    // Low tones that nearly fit together, and beat against each other
    const drone = node('Gain', { gain: 0 }, out.ambient);
    const under = node('BiquadFilter', { type: 'lowpass', frequency: 190, Q: 2 }, drone);
    for (const [frequency, type, gain] of [[36.7, 'sawtooth', 0.3], [38.9, 'sawtooth', 0.22], [55.2, 'triangle', 0.35], [73.1, 'sine', 0.2], [77.8, 'sine', 0.14]]) node('Oscillator', { frequency, type }, node('Gain', { gain }, under)).start();
    node('Oscillator', { frequency: 0.05 }, node('Gain', { gain: 80 }, under.frequency)).start();
    loops.drone = { volume: drone.gain, colour: under.frequency };
    stream('wind', 'bandpass', 380, 3.2);
    stream('machine', 'lowpass', 120, 1);
    stream('breath', 'bandpass', 900, 1.1, out.effects);
    // The music of the hunt: strings that scrape, and a drum
    const hunt = node('Gain', { gain: 0 }, out.ambient);
    const bow = node('BiquadFilter', { type: 'bandpass', frequency: 1300, Q: 0.8 }, hunt);
    for (const frequency of [311, 329.6, 349, 466, 493.9, 622, 659]) { const string = node('Oscillator', { frequency, type: 'sawtooth' }, node('Gain', { gain: 0.05 }, bow)); node('Oscillator', { frequency: between(5, 8) }, node('Gain', { gain: 7 }, string.frequency)).start(); string.start(); }
    loops.hunt = { volume: hunt.gain, colour: bow.frequency };
    // The lamp that buzzes near you
    const lamp = spot([0, 2.6, 0], { near: 0.9, fade: 2.2, gain: 0, wet: 0.1 });
    for (const [frequency, gain] of [[120, 0.4], [240, 0.3], [3610, 0.018]]) node('Oscillator', { frequency, type: 'sawtooth' }, node('Gain', { gain }, lamp.in)).start();
    loops.lamp = { volume: lamp.in.gain, place: lamp.place };
    // And she breathes
    const her = spot([0, 0.4, 0], { near: 1.3, fade: 1.6, gain: 0, wet: 0.4 });
    const throat = node('BiquadFilter', { type: 'bandpass', frequency: 640, Q: 4 }, her.in);
    node('BufferSource', { buffer: noise, loop: true }, throat).start();
    const rattle = node('Gain', { gain: 0.35 }, her.in);
    const croak = node('Oscillator', { frequency: 31, type: 'sawtooth' }, node('BiquadFilter', { type: 'bandpass', frequency: 780, Q: 3 }, rattle));
    node('Oscillator', { frequency: 3.1 }, node('Gain', { gain: 9 }, croak.frequency)).start();
    croak.start();
    loops.her = { volume: her.in.gain, place: her.place, dull: her.dull.frequency, colour: throat.frequency };
    Object.assign(next, { drum: 0, note: now() + 4, some: now() + 5, whisper: now() + 12 });
}

const next = {};
const LULLABY = [0, 3, 7, 6, 3, 0, -1, 2, 5, 3, 2, -4]; // nearly a song for children
let line = 0;

/* Every frame. all from 0 to 1. her: { at, behind, near } or null. lamp: { at, power } or null. pound: you hear your heart louder than anything else. */
export function mood({ fear, hunt, tired, her, lamp, final, still, at, calm, pound = 0 }) {
    if (!ready() || !loops.drone) return;
    const t = now();
    glide(loops.drone.volume, still ? 0.12 : 0.3 + 0.25 * fear + 0.2 * final, 0.8);
    glide(loops.wind.volume, 0.05 + 0.05 * Math.sin(t * 0.23) + 0.03 * fear, 0.6);
    glide(loops.wind.colour, 350 + 160 * Math.sin(t * 0.31) + 90 * Math.sin(t * 0.83), 0.4);
    glide(loops.machine.volume, 0.1 + 0.03 * Math.sin(t * 0.9), 0.5);
    glide(loops.hunt.volume, hunt * 0.34, hunt ? 0.25 : 1.4);
    glide(loops.hunt.colour, 900 + 1200 * hunt + 300 * Math.sin(t * 7), 0.1);
    const puffs = Math.max(0, Math.sin(t * (4 + 4 * tired))) ** 2;
    glide(loops.breath.volume, tired * 0.3 * puffs, 0.05);
    glide(loops.breath.colour, Math.cos(t * (4 + 4 * tired) * 0.5) > 0 ? 1250 : 720, 0.05);
    if (lamp) { [loops.lamp.place.positionX.value, loops.lamp.place.positionZ.value] = lamp.at; }
    glide(loops.lamp.volume, lamp ? lamp.power * 0.16 : 0, 0.03);
    if (her) {
        [loops.her.place.positionX.value, loops.her.place.positionY.value, loops.her.place.positionZ.value] = her.at;
        glide(loops.her.dull, her.behind ? 700 : 9000, 0.1);
        const draw = Math.abs(Math.sin(t * (1.5 + hunt * 2.4)));
        glide(loops.her.volume, (0.25 + 0.95 * draw ** 2) * (0.7 + 0.8 * hunt), 0.06);
        glide(loops.her.colour, 460 + 700 * draw, 0.08);
    } else glide(loops.her.volume, 0, 0.2);

    // Your heart: slow and far away, then faster and closer
    const beat = Math.max(hunt, her ? her.near : 0, fear * 0.75, pound);
    let heart = 0;
    if (beat > 0.2 && t > (next.heart ?? 0)) {
        next.heart = t + 1.05 - 0.62 * beat;
        for (const [wait, k] of [[0, 1], [0.15, 0.7]]) {
            tone(out.effects, t + 0.01 + wait, 0.17, 72, 36, 0.75 * beat * k * (1 + pound));
            if (pound) { tone(out.effects, t + 0.01 + wait, 0.1, 128, 58, 0.7 * pound * k); puff(out.effects, t + 0.01 + wait, 0.09, 'lowpass', 260, 1, 1.1 * pound * k); } // small speakers cannot play the low one
        }
        heart = 1;
    }
    if (hunt > 0.3 && t > next.drum) {
        next.drum = t + (final ? 0.29 : 0.38);
        next.bar = ((next.bar ?? 0) + 1) % 8;
        if ([0, 3, 4, 6].includes(next.bar)) { tone(out.ambient, t, 0.34, 88, 30, 0.75 * hunt); puff(out.ambient, t, 0.06, 'lowpass', 900, 0.7, 0.2 * hunt); }
        else puff(out.ambient, t, 0.05, 'highpass', 5200, 0.8, 0.05 * hunt);
    }
    if (hunt < 0.2 && t > next.note) { // a music box somewhere, slower and more wrong the more you lose your mind
        const note = LULLABY[line++ % LULLABY.length];
        const pitch = 523.25 * 2 ** ((note + (Math.random() < fear * 0.5 ? between(-0.7, 0.7) : 0)) / 12);
        const far = node('Gain', { gain: 0.5 }, out.ambient, out.echo);
        for (const [k, g] of [[1, 0.1], [2.01, 0.035], [5.4, 0.012]]) tone(far, t + 0.02, 2.2, pitch * k, pitch * k * 0.997, g * (still ? 1 : 0.6));
        if (line % 4 === 1) for (const k of [0, 3, 6]) tone(far, t + 0.02, 6.5, 130.8 * 2 ** ((note + k) / 12), 129 * 2 ** ((note + k) / 12), 0.055, 'triangle', 2);
        next.note = t + (line % LULLABY.length ? between(0.55, 0.8) : between(9, 24)) * (1 + fear * 0.5);
    }
    if (t > next.some && !still) {
        next.some = t + between(7, 19) * (1 - 0.45 * fear);
        const angle = Math.random() * 6.28;
        const far = between(7, 15);
        SOMEWHERE[Math.floor(Math.random() * SOMEWHERE.length)]([at[0] + Math.sin(angle) * far, between(0.4, 2), at[2] + Math.cos(angle) * far], calm);
    }
    if (t > next.whisper && fear > 0.22 && !still) {
        next.whisper = t + between(5, 22) * (1.15 - fear);
        const angle = Math.random() * 6.28;
        whisper([at[0] + Math.sin(angle) * between(0.4, 2.5), 1.6, at[2] + Math.cos(angle) * between(0.4, 2.5)], 0.4 + fear * 0.6);
    }
    return heart;
}

/* Things that happen somewhere in the building, and nobody is there */
const SOMEWHERE = [
    (at) => { const s = spot(at, { behind: 0.6, near: 4, gain: 1.3, wet: 1.2 }); const t = now(); for (let i = 0, w = 0; i < between(1, 4); i++, w += between(0.35, 0.8)) for (const k of [1, 1.47, 2.09, 2.9]) tone(s.in, t + w, 1.3 / k, 170 * k, 165 * k, 0.28 / k, 'triangle'); s.end(6); },
    (at) => { const s = spot(at, { behind: 0.35, near: 3, gain: 0.9, wet: 0.9 }); const t = now(); for (let i = 0; i < 9; i++) puff(s.in, t + i * between(0.09, 0.16), 0.11, 'bandpass', between(2100, 3600), 5, 0.35, between(1500, 2600)); s.end(4); },
    (at) => { for (let i = 0; i < 6; i++) setTimeout(() => ready() && step([at[0] + i * 0.5, 0, at[2]], 'far', 0.55), i * 560); },
    (at) => { // somebody hums, far away
        const s = spot(at, { behind: 0.45, near: 5, gain: 0.6, wet: 1.4 });
        const voice = node('BiquadFilter', { type: 'bandpass', frequency: 620, Q: 1.6 }, s.in);
        [0, 3, 2, -1, 0, -4].forEach((n, i) => { const f = 311 * 2 ** (n / 12); const one = tone(voice, now() + i * 0.72, 0.85, f * 0.985, f, 0.5, 'triangle', 0.16); node('Oscillator', { frequency: 5.2 }, node('Gain', { gain: 5 }, one.frequency)).start(); });
        s.end(8);
    },
    (at) => { const s = spot(at, { behind: 0.3, near: 4, wet: 1.2 }); const t = now(); const hinge = tone(s.in, t, 1.9, 96, 171, 0.3, 'sawtooth', 0.4); node('Oscillator', { frequency: 13, type: 'triangle' }, node('Gain', { gain: 26 }, hinge.frequency)).start(); tone(s.in, t + 2, 0.4, 110, 40, 1); puff(s.in, t + 2, 0.3, 'lowpass', 700, 1, 0.8); s.end(6); },
    (at) => { const s = spot(at, { behind: 0.2, near: 4, wet: 1.1, gain: 0.8 }); for (let i = 0; i < 3; i++) { tone(s.in, now() + i * between(0.8, 1.3), 0.09, 1900, 900, 0.4); } s.end(6); }, // water drips
];

export function whisper(at, gain = 0.7) {
    if (!ready()) return;
    const s = spot(at, { near: 1, fade: 0.7, gain, wet: 0.7 });
    let t = now() + 0.03;
    for (let i = 0; i < between(4, 11); i++) {
        const long = between(0.07, 0.2);
        for (const [f, g] of [[between(700, 1200), 0.5], [between(1900, 2900), 0.32]]) puff(s.in, t, long, 'bandpass', f, 6, g * 1.6, f * between(0.8, 1.25));
        if (Math.random() < 0.5) puff(s.in, t + long * 0.7, 0.08, 'highpass', 5200, 1, 0.12);
        t += long * between(0.8, 1.7);
    }
    s.end(5);
}


/* What you and she do ---------------------------------------------------------------------------------------- */

export function step(at, how = 'walk', gain = 1) {
    if (!ready()) return;
    const t = now();
    const [strong, deep] = { walk: [0.34, 118], run: [0.72, 104], low: [0.1, 120], far: [0.8, 110] }[how];
    const s = how === 'far' ? spot(at, { behind: 0.45, near: 3, wet: 0.9, gain }) : { in: node('Gain', { gain: strong }, out.effects, node('Gain', { gain: 0.35 }, out.echo)), end: () => {} };
    const k = between(0.88, 1.12);
    tone(s.in, t, 0.1, deep * k, 48, 0.8);
    puff(s.in, t, 0.05, 'bandpass', 1500 * k, 1.2, 0.5);
    puff(s.in, t + (how === 'run' ? 0.04 : 0.08), 0.06, 'bandpass', 950 * k, 1, 0.26);
    s.end(2.5);
}
/* The steps of the other player, from where they are. behind: a wall is in between. */
export function walks(at, how, behind) {
    if (!ready()) return;
    const t = now();
    const [strong, deep] = { walk: [0.75, 112], run: [1.5, 100], low: [0.2, 118] }[how];
    const s = spot(at, { behind: behind ? 0.45 : 0, near: 2, gain: strong, wet: 0.6 });
    const k = between(0.85, 1.1);
    tone(s.in, t, 0.1, deep * k, 46, 0.8);
    puff(s.in, t, 0.05, 'bandpass', 1350 * k, 1.2, 0.5);
    puff(s.in, t + (how === 'run' ? 0.04 : 0.08), 0.06, 'bandpass', 900 * k, 1, 0.26);
    s.end(2.5);
}
/* Her hands and feet: wet skin on tiles, and nails */
export function crawl(at, fast, isHand, behind) {
    if (!ready()) return;
    const t = now();
    const s = spot(at, { behind: behind ? 0.6 : 0, near: 2.2, fade: 1.5, gain: 0.7 + 0.6 * fast, wet: 0.5 });
    tone(s.in, t, 0.09, between(130, 180), 55, 0.7);
    puff(s.in, t, 0.07, 'lowpass', 1500, 1, 0.8);
    puff(s.in, t + 0.02, 0.13, 'bandpass', between(420, 700), 3, 0.5, 1500); // wet
    if (isHand) for (let i = 0; i < 4; i++) puff(s.in, t + i * between(0.008, 0.02), 0.014, 'bandpass', between(3200, 5200), 6, 0.5);
    s.end(2.5);
}
export function crack(at, behind) {
    if (!ready()) return;
    const s = spot(at, { behind: behind ? 0.5 : 0, near: 2, gain: 0.8, wet: 0.6 });
    let t = now();
    for (let i = 0; i < between(2, 7); i++) { puff(s.in, t, 0.018, 'bandpass', between(900, 2600), 2.5, between(0.6, 1.5)); tone(s.in, t, 0.03, between(280, 500), 120, 0.4); t += between(0.02, 0.13); }
    s.end(3);
}
export function scream(at, long = 1.6, gain = 1) {
    if (!ready()) return;
    const t = now();
    const s = at ? spot(at, { near: 4, fade: 0.9, gain, wet: 0.9 }) : { in: node('Gain', { gain }, out.effects, node('Gain', { gain: 0.5 }, out.echo)), end: () => {} };
    const rough = node('WaveShaper', { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 5)) }, node('BiquadFilter', { type: 'bandpass', frequency: 1900, Q: 0.6 }, s.in));
    for (const [f, g, type] of [[720, 0.3, 'sawtooth'], [763, 0.28, 'sawtooth'], [1130, 0.2, 'square'], [1490, 0.16, 'sawtooth'], [97, 0.35, 'sawtooth']]) {
        const one = tone(rough, t, long, f * 0.72, f * 0.86, g, type, 0.05);
        one.frequency.cancelScheduledValues(t);
        one.frequency.setValueCurveAtTime(Float32Array.from({ length: 60 }, (_, i) => f * (0.72 + 0.55 * Math.sin(Math.min(1, i / 14) * 1.57) - 0.35 * (i / 60) ** 2 + (Math.random() - 0.5) * 0.12)), t, long);
    }
    puff(rough, t, long, 'bandpass', 2600, 0.9, 0.7, 1500);
    s.end(long + 3);
}
/* A blow that comes from nowhere. For when you suddenly see her. */
export function sting(gain = 1) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain }, out.effects, node('Gain', { gain: 0.6 }, out.echo));
    tone(to, t, 1.6, 66, 27, 1);
    for (const f of [587, 622, 659, 1244.5, 1318, 1396]) tone(to, t, 1.5, f, f * 0.985, 0.13, 'sawtooth', 0.01);
    puff(to, t, 0.5, 'highpass', 2500, 0.7, 0.35);
}
/* All the air is pulled out of the room, and then nothing. What comes after it is loud. */
export function gasp(long = 0.45) {
    if (!ready()) return;
    const t = now();
    const volume = node('Gain', { gain: 0 }, out.effects);
    const colour = node('BiquadFilter', { type: 'bandpass', frequency: 420, Q: 0.7 }, volume);
    volume.gain.setValueCurveAtTime(Float32Array.from({ length: 40 }, (_, i) => 0.85 * (i / 39) ** 3), t, long);
    colour.frequency.exponentialRampToValueAtTime(3600, t + long);
    const air = node('BufferSource', { buffer: noise, loop: true }, colour);
    air.start(t, Math.random() * 3);
    air.stop(t + long);
}
/* She is in your face: a blow, a knife over glass, and her scream */
export function scare(gain = 1, taped = false) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.3 * gain }, (taped && deck) || out.effects, node('Gain', { gain: 0.5 }, out.echo));
    tone(to, t, 1.3, 128, 23, 1.3);
    tone(to, t, 0.5, 61, 31, 0.9, 'square');
    puff(to, t, 0.4, 'lowpass', 1900, 0.7, 1.3);
    puff(to, t, 1.1, 'highpass', 2700, 0.7, 0.45);
    for (const f of [740, 784, 831, 1480, 1568, 1661, 2217, 2349]) tone(to, t, 1.4, f * 1.03, f * 0.9, 0.12, 'sawtooth', 0.004);
    const glass = node('BiquadFilter', { type: 'bandpass', frequency: 2900, Q: 3 }, node('Gain', { gain: 0.5 }, to));
    for (const f of [1870, 1985, 2630]) { const one = tone(glass, t + 0.03, 1.1, f, f * 1.24, 0.5, 'sawtooth', 0.02); const shake = node('Oscillator', { frequency: 27 }, node('Gain', { gain: 170 }, one.frequency)); shake.start(t); shake.stop(t + 1.2); }
    scream(null, 1.5, 1.25 * gain);
}
/* Something drips out of a hole */
export function drip(at, behind) {
    if (!ready()) return;
    const s = spot(at, { behind: behind ? 0.4 : 0, near: 1.8, gain: 0.8, wet: 1 });
    tone(s.in, now(), 0.07, between(900, 1300), 2100, 0.5);
    tone(s.in, now() + 0.06, 0.05, 1500, 700, 0.25);
    s.end(3);
}
export function hurt() {
    if (!ready()) return;
    const t = now();
    puff(out.effects, t, 0.2, 'lowpass', 900, 1, 1);
    tone(out.effects, t, 0.25, 90, 34, 1);
    const mouth = node('BiquadFilter', { type: 'bandpass', frequency: 760, Q: 2.4 }, node('Gain', { gain: 0.9 }, out.effects));
    tone(mouth, t + 0.05, 0.42, 205, 118, 0.8, 'sawtooth', 0.03);
    puff(mouth, t + 0.05, 0.45, 'bandpass', 1100, 1, 0.5);
}
/* A blade goes in, and comes out again */
export function stab() {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.25 }, out.effects, node('Gain', { gain: 0.25 }, out.echo));
    puff(to, t, 0.09, 'bandpass', 5200, 5, 0.5, 7800); // steel
    tone(to, t + 0.05, 0.22, 165, 38, 1.3);
    puff(to, t + 0.05, 0.13, 'lowpass', 1300, 1, 1.3);
    puff(to, t + 0.07, 0.24, 'bandpass', 480, 3.5, 1.2, 1500); // wet
    for (let i = 0; i < 4; i++) puff(to, t + 0.24 + i * between(0.02, 0.05), 0.07, 'bandpass', between(500, 1500), 5, 0.6, between(300, 700));
}
/* Something is thrown (throws.js). what: it rattles, it flies past, or how it breaks: wood, glass, metal, soft, and a knife that sticks in the wall */
export function thrown(what, at, gain = 1) {
    if (!ready()) return;
    const t = now();
    const s = spot(at, { near: what === 'flies' ? 1.2 : 3.2, fade: 1, gain: 1.5 * gain, wet: 0.8 });
    if (what === 'rattle') { for (let i = 0; i < 9; i++) { const w = i * between(0.045, 0.06); puff(s.in, t + w, 0.03, 'bandpass', between(500, 1400), 3, 0.5 + 0.07 * i); tone(s.in, t + w, 0.04, between(140, 220), 90, 0.35); } return s.end(3); }
    if (what === 'flies') { puff(s.in, t, 0.42, 'bandpass', 420, 1.4, 1.5, 2100); puff(s.in, t + 0.16, 0.3, 'lowpass', 900, 0.8, 0.8, 260); return s.end(3); }
    if (what === 'sticks') { tone(s.in, t, 0.09, 260, 90, 1.4); puff(s.in, t, 0.05, 'bandpass', 2600, 2, 1.6); for (const f of [410, 1130, 2240]) { const one = tone(s.in, t + 0.01, 0.9, f, f * 0.99, 0.26, 'triangle', 0.002); const shake = node('Oscillator', { frequency: 31 }, node('Gain', { gain: f * 0.05 }, one.frequency)); shake.start(t); shake.stop(t + 1); } return s.end(4); }
    tone(s.in, t, what === 'soft' ? 0.3 : 0.2, 150, 38, 1.7); // how heavy it is
    puff(s.in, t, 0.12, 'lowpass', what === 'soft' ? 700 : 1900, 0.8, 1.5);
    if (what === 'wood') for (let i = 0; i < 11; i++) { const w = i ? between(0.005, 0.3) : 0; puff(s.in, t + w, between(0.02, 0.06), 'bandpass', between(500, 2200), 3, between(0.6, 1.6)); tone(s.in, t + w, 0.07, between(190, 420), 120, 0.5); }
    if (what === 'glass') for (let i = 0; i < 26; i++) { const w = between(0, 0.55) ** 1.6; puff(s.in, t + w, 0.03, 'bandpass', between(3000, 8000), 9, between(0.6, 1.7)); tone(s.in, t + w, between(0.06, 0.22), between(2600, 6900), between(2500, 5200), 0.1); }
    if (what === 'metal') { for (const [f, g] of [[523, 0.5], [1187, 0.4], [1979, 0.3], [3310, 0.2]]) tone(s.in, t, 1.1, f * between(0.96, 1.04), f * 0.985, g, 'triangle', 0.002); for (let i = 1; i < 5; i++) puff(s.in, t + i * between(0.06, 0.1), 0.03, 'bandpass', between(1800, 4200), 5, 1 / i); }
    if (what === 'soft') for (let i = 0; i < 8; i++) puff(s.in, t + i * between(0.015, 0.05), 0.06, 'bandpass', between(1500, 4200), 1.2, 0.5);
    s.end(4);
}
export function thud() { // you, on the floor
    if (!ready()) return;
    tone(out.effects, now(), 0.35, 105, 34, 1.2);
    puff(out.effects, now(), 0.16, 'lowpass', 700, 1, 0.9);
}
/* Her teeth close around your head. strong: from 0 to 1.5 */
export function chomp(strong = 1) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.25 * strong }, out.effects, node('Gain', { gain: 0.25 }, out.echo));
    tone(to, t, 0.24, 150, 34, 1.7);
    puff(to, t, 0.05, 'bandpass', 2100, 1.2, 1.7); // teeth on teeth
    for (let i = 0; i < 14; i++) puff(to, t + 0.02 + i * between(0.008, 0.021), between(0.02, 0.05), 'bandpass', between(700, 3600), 4, between(0.7, 1.7) * strong); // bone
    puff(to, t + 0.06, 0.32, 'bandpass', 460, 2.6, 1.5, 1500);
    for (let i = 0; i < 3; i++) puff(to, t + 0.2 + i * between(0.04, 0.07), 0.08, 'bandpass', between(300, 800), 5, 0.8, between(900, 1700)); // wet
}
/* Something comes off that was a part of you */
export function rips() {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.3 }, out.effects, node('Gain', { gain: 0.35 }, out.echo));
    puff(to, t, 0.42, 'bandpass', 700, 1.6, 1.6, 3300);
    for (let i = 0; i < 16; i++) puff(to, t + i * between(0.014, 0.028), 0.03, 'bandpass', between(1200, 4200), 5, between(0.5, 1.2));
    puff(to, t + 0.3, 0.05, 'bandpass', 1500, 1, 2.2); // your neck
    tone(to, t + 0.3, 0.2, 210, 48, 1.3);
    for (let i = 0; i < 4; i++) puff(to, t + 0.38 + i * 0.09, 0.12, 'bandpass', between(320, 600), 4, 0.8, between(900, 1500));
}
export function gulp() {
    if (!ready()) return;
    const t = now();
    const to = node('BiquadFilter', { type: 'lowpass', frequency: 900 }, node('Gain', { gain: 1.4 }, out.effects));
    tone(to, t, 0.3, 230, 62, 1.6, 'sine', 0.05);
    puff(to, t + 0.04, 0.3, 'bandpass', 380, 4, 1.5, 150);
    tone(to, t + 0.34, 0.5, 74, 40, 1.1, 'sine', 0.1);
}
/* A head on a wooden floor */
export function rolls(strong = 1) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: strong }, out.effects, node('Gain', { gain: 0.3 }, out.echo));
    tone(to, t, 0.16, 138, 52, 1.4);
    puff(to, t, 0.07, 'lowpass', 850, 1, 1.2);
    puff(to, t + 0.03, 0.14, 'bandpass', 540, 3, 0.7, 1200);
    for (let i = 0; i < 3; i++) puff(to, t + 0.07 + i * between(0.03, 0.06), 0.03, 'bandpass', between(700, 1700), 4, 0.35);
}
/* Your ribs: one after another, and then what held them */
export function ribs(strong = 1) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.2 * strong }, out.effects, node('Gain', { gain: 0.4 }, out.echo));
    for (let i = 0; i < 4; i++) { const at = t + i * between(0.035, 0.06); puff(to, at, 0.04, 'bandpass', between(1100, 1900), 1.3, 1.8); tone(to, at, 0.07, between(300, 420), 110, 0.9); }
    for (let i = 0; i < 12; i++) puff(to, t + between(0, 0.3), 0.025, 'bandpass', between(1800, 4600), 5, between(0.3, 0.9));
    puff(to, t + 0.1, 0.4, 'bandpass', 520, 2, 1.4, 1800);
}
/* All of you at once: your body, your head, something that breaks, and then only a tone in your ears. alive: you still hear your heart */
export function slam(alive = true) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.4 }, out.effects, node('Gain', { gain: 0.45 }, out.echo));
    tone(to, t, 0.6, 92, 22, 1.9);
    puff(to, t, 0.2, 'lowpass', 620, 1, 1.8);
    puff(to, t, 0.05, 'bandpass', 2300, 1.4, 1.2);
    for (let i = 0; i < 5; i++) puff(to, t + 0.015 + i * between(0.008, 0.022), 0.025, 'bandpass', between(900, 2600), 4, between(0.7, 1.4));
    puff(to, t + 0.04, 0.3, 'bandpass', 540, 2.2, 1, 1300); // wet
    tone(to, t + 0.17, 0.25, 118, 40, 0.8); // your head, once more
    puff(to, t + 0.17, 0.08, 'lowpass', 900, 1, 0.8);
    if (!alive) return;
    tone(out.effects, t + 0.1, 2.6, 4300, 4150, 0.035, 'sine', 0.2);
    [0.55, 1.25, 2.2, 3.5].forEach((at, i) => { for (const [wait, k] of [[0, 1], [0.16, 0.6]]) tone(out.effects, t + at + wait, 0.2, 62, 32, (0.8 - 0.17 * i) * k); }); // your heart, slower and slower
}
/* Teeth in your neck: skin, something that breaks, and how she drinks */
export function bite() {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.3 }, out.effects, node('Gain', { gain: 0.2 }, out.echo));
    tone(to, t, 0.3, 120, 40, 1.1);
    for (let i = 0; i < 9; i++) puff(to, t + i * between(0.012, 0.03), 0.03, 'bandpass', between(900, 3400), 3, between(0.6, 1.5)); // it cracks
    puff(to, t + 0.05, 0.4, 'bandpass', 620, 2.5, 1.1, 1700);
    const throat = node('BiquadFilter', { type: 'bandpass', frequency: 430, Q: 1.8 }, node('Gain', { gain: 1.1 }, to));
    const growl = tone(throat, t + 0.05, 1, 74, 58, 1, 'sawtooth', 0.06);
    const shake = node('Oscillator', { frequency: 23 }, node('Gain', { gain: 17 }, growl.frequency));
    shake.start(t); shake.stop(t + 1.1);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) puff(to, t + 0.3 + k * 0.21 + i * 0.03, 0.1, 'bandpass', between(350, 900), 4, 0.8, between(900, 1800));
}
export function take(kind) {
    if (!ready()) return;
    const t = now();
    puff(out.effects, t, 0.12, 'bandpass', 1700, 1, 0.3);
    if (kind === 'key') { for (let i = 0; i < 6; i++) { puff(out.effects, t + i * between(0.04, 0.07), 0.05, 'bandpass', between(3800, 6200), 11, 0.6); tone(out.effects, t + i * 0.055, 0.12, between(2400, 3900), 2300, 0.05); } return; }
    if (kind === 'book' || kind === 'map') for (let i = 0; i < 5; i++) puff(out.effects, t + i * 0.07, 0.09, 'bandpass', between(2400, 4600), 1.3, 0.22); // paper
    if (kind === 'map') return;
    if (kind === 'block') { // wood on wood, and two notes of a music box
        for (const [w, f] of [[0, 620], [0.09, 540]]) { tone(out.effects, t + w, 0.06, f, f * 0.8, 0.5); puff(out.effects, t + w, 0.03, 'bandpass', 1800, 4, 0.7); }
        const to = node('Gain', { gain: 0.5 }, out.effects, out.echo);
        for (const [w, f] of [[0.24, 1318], [0.46, 1245]]) { tone(to, t + w, 1.5, f, f * 0.998, 0.16); tone(to, t + w, 0.5, f * 3.01, f * 3, 0.05); }
        return;
    }
    if (kind === 'spare') { for (const w of [0, 0.07, 0.19]) { tone(out.effects, t + w, 0.07, between(900, 1300), 700, 0.35); puff(out.effects, t + w, 0.03, 'bandpass', 3400, 5, 0.6); } return; }
    if (kind === 'inhaler') { puff(out.effects, t + 0.02, 0.05, 'bandpass', 2100, 4, 0.5); tone(out.effects, t + 0.02, 0.06, 700, 320, 0.3); return; }
    if (kind === 'breath') { // a press, the cloud, and one deep breath in and out
        puff(out.effects, t, 0.03, 'bandpass', 1900, 4, 0.9);
        puff(out.effects, t + 0.03, 0.42, 'highpass', 3600, 0.7, 0.55, 2400);
        for (const [w, long, from, to, gain] of [[0.12, 1.1, 700, 2300, 0.4], [1.35, 0.9, 1500, 500, 0.24]]) {
            const volume = node('Gain', { gain: 0 }, out.effects);
            const mouth = node('BiquadFilter', { type: 'bandpass', frequency: from, Q: 1.3 }, volume);
            volume.gain.setValueCurveAtTime(Float32Array.from({ length: 24 }, (_, i) => gain * Math.sin(Math.PI * i / 23) ** 0.8), t + w, long);
            mouth.frequency.setValueAtTime(from, t + w);
            mouth.frequency.exponentialRampToValueAtTime(to, t + w + long);
            const air = node('BufferSource', { buffer: noise, loop: true }, mouth);
            air.start(t + w, Math.random() * 3);
            air.stop(t + w + long);
        }
        return;
    }
    if (kind === 'insert') { // the lid, two batteries, the lid
        for (let i = 0; i < 4; i++) puff(out.effects, t + i * 0.07, 0.05, 'bandpass', 2600 + i * 260, 6, 0.35);
        for (const w of [0.42, 0.6]) { tone(out.effects, t + w, 0.09, 330, 150, 0.6); puff(out.effects, t + w, 0.03, 'bandpass', 2200, 4, 0.7); }
        puff(out.effects, t + 0.84, 0.03, 'bandpass', 3000, 4, 0.9);
        return;
    }
    if (kind === 'book') { // and a voice under the floor
        const to = node('Gain', { gain: 0.7 }, out.effects, out.echo);
        for (const [f, k] of [[110, 0.5], [116.5, 0.45], [164.8, 0.3], [233, 0.22]]) tone(to, t + 0.2, 3.4, f, f * 0.94, k * 0.5, 'sawtooth', 0.7);
    } else if (kind === 'pills') for (let i = 0; i < 9; i++) puff(out.effects, t + i * between(0.03, 0.06), 0.03, 'bandpass', between(2600, 4400), 7, 0.6);
    else if (kind === 'medkit') { puff(out.effects, t + 0.12, 0.05, 'bandpass', 2300, 3, 0.7); puff(out.effects, t + 0.26, 0.24, 'bandpass', 3100, 0.8, 0.22, 1300); }
    else if (kind === 'locker') { tone(out.effects, t, 0.7, 210, 330, 0.09, 'sawtooth', 0.1); tone(out.effects, t + 0.55, 0.3, 140, 52, 0.7); puff(out.effects, t + 0.55, 0.16, 'bandpass', 700, 1, 0.6); }
    else puff(out.effects, t, 0.02, 'bandpass', 3000, 4, 0.8); // the switch of the flashlight
}
/* When a child gets you, it is like an old video. What is on the tape goes through its deck: few highs, too loud, and a motor that does not run evenly. */
let deck = null;
export const taped = () => deck ?? out?.effects;
const hard = (k) => Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * k));
export function tape(what, long = 4) {
    if (!ready()) return;
    const t = now();
    const clunk = (at, k = 1) => { tone(out.effects, at, 0.07, 170 * k, 52, 1.2); puff(out.effects, at, 0.03, 'bandpass', 2300 * k, 2, 1.1); puff(out.effects, at + 0.012, 0.05, 'lowpass', 700, 1, 0.9); };
    const buzz = (at, far, gain) => { puff(deck ?? out.effects, at, far, 'bandpass', 3400, 0.4, gain); puff(deck ?? out.effects, at, far, 'highpass', 6500, 0.5, gain * 0.6); tone(deck ?? out.effects, at, far, 119, 121, gain * 0.35, 'sawtooth', 0.004); };
    if (what === 'in') { // somebody presses play
        deck = node('Delay', { delayTime: 0.02 }, node('BiquadFilter', { type: 'highpass', frequency: 85 }, node('BiquadFilter', { type: 'lowpass', frequency: 7200, Q: 0.6 }, node('WaveShaper', { curve: hard(1.7) }, node('Gain', { gain: 1.05 }, out.effects, node('Gain', { gain: 0.35 }, out.echo))))));
        for (const [f, gain] of [[0.8, 0.0042], [5.7, 0.0011], [12.4, 0.0004]]) { const wow = node('Oscillator', { frequency: f }, node('Gain', { gain }, deck.delayTime)); wow.start(t); wow.stop(t + long + 3); }
        clunk(t); clunk(t + 0.075, 0.7);
        buzz(t + 0.02, 0.32, 0.9);
        const hiss = node('Gain', { gain: 0 }, out.effects);
        hiss.gain.setValueAtTime(0.0001, t); hiss.gain.linearRampToValueAtTime(0.085, t + 0.2); hiss.gain.setValueAtTime(0.085, t + long - 0.1); hiss.gain.linearRampToValueAtTime(0, t + long);
        const air = node('BufferSource', { buffer: noise, loop: true }, node('BiquadFilter', { type: 'highpass', frequency: 3900 }, hiss));
        const hum = node('Oscillator', { type: 'sawtooth', frequency: 60 }, node('BiquadFilter', { type: 'lowpass', frequency: 260 }, node('Gain', { gain: 1.3 }, hiss)));
        const motor = node('Oscillator', { type: 'triangle' }, node('Gain', { gain: 0.5 }, hiss));
        motor.frequency.setValueAtTime(40, t); motor.frequency.exponentialRampToValueAtTime(236, t + 0.35);
        for (const one of [air, hum, motor]) { one.start(t); one.stop(t + long); }
        for (let at = 0.3; at < long; at += between(0.04, 0.3)) puff(out.effects, t + at, 0.008, 'highpass', between(1500, 5000), 1, between(0.1, 0.4)); // dust
    }
    if (what === 'snow') buzz(t, long, 1.1);
    if (what === 'out') { // it stops, and everything sinks
        for (const [f, gain] of [[620, 0.3], [415, 0.35], [208, 0.4]]) tone(deck ?? out.effects, t, 0.42, f, f / 14, gain, 'sawtooth', 0.01);
        buzz(t, 0.24, 1.2); clunk(t + 0.3, 0.8);
        deck = null;
    }
}
/* The tape goes back, fast: the voices on it chirp, and the motor whines */
export function winds(long) {
    if (!ready()) return;
    const t = now();
    tone(taped(), t, long, 170, 640, 0.3, 'sawtooth', 0.2);
    puff(taped(), t, long, 'bandpass', 5200, 0.8, 0.45);
    for (let at = 0.05; at < long; at += between(0.03, 0.075)) tone(taped(), t + at, 0.045, between(800, 2400), between(1300, 3800), 0.17, 'triangle', 0.004);
}
/* Somebody drags you over a wooden floor */
export function drags(long) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 0.9 }, out.effects, node('Gain', { gain: 0.3 }, out.echo));
    for (let at = 0; at < long; at += between(0.2, 0.3)) { puff(to, t + at, 0.34, 'bandpass', between(420, 700), 1.1, 1.3, 260); puff(to, t + at, 0.2, 'lowpass', 300, 1, 0.9); if (Math.random() < 0.5) tone(to, t + at + 0.05, 0.12, between(95, 130), 48, 0.9); } // your clothes, and the boards
}
/* One plate of the face cracks out of its place. steel: it is the doll. */
export function plate(steel, gain = 1) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.2 * gain }, taped(), node('Gain', { gain: 0.35 }, out.echo));
    const k = between(0.85, 1.2);
    if (steel) for (const [f, g, far] of [[1730, 0.4, 0.22], [2590, 0.3, 0.17], [4130, 0.22, 0.1], [610, 0.5, 0.12]]) tone(to, t, far, f * k, f * k * 0.985, g, 'sine', 0.001);
    else for (let i = 0; i < 4; i++) { const at = t + i * between(0.008, 0.02); puff(to, at, 0.016, 'bandpass', between(1100, 3000), 3.5, between(1, 2)); tone(to, at, 0.028, between(320, 560), 120, 0.6); }
    tone(to, t, 0.08, 190 * k, 60, 1.1);
    puff(to, t, 0.02, 'highpass', 2600, 1, 1.1);
    puff(to, t + 0.02, 0.15, 'bandpass', 520 * k, 4, 0.9, 1700); // wet
    const motor = tone(node('BiquadFilter', { type: 'bandpass', frequency: 1500, Q: 1.4 }, to), t + 0.015, 0.16, 210 * k, 700 * k, steel ? 0.55 : 0.25, 'sawtooth', 0.02); // a small motor
    motor.frequency.setValueAtTime(700 * k, t + 0.14);
}
/* And then all of it flies open */
export function spread(steel) {
    if (!ready()) return;
    const t = now();
    const to = node('Gain', { gain: 1.25 }, taped(), node('Gain', { gain: 0.5 }, out.echo));
    tone(to, t, 0.7, 96, 24, 1.6);
    puff(to, t, 0.12, 'lowpass', 1600, 0.8, 1.6);
    puff(to, t, 0.34, 'bandpass', 650, 1.6, 2.1, 5200); // it tears
    puff(to, t + 0.05, 0.42, 'bandpass', 2800, 1.2, 1.3, 420);
    puff(to, t + 0.02, 0.7, 'highpass', 4200, 0.7, 0.5); // air
    for (let i = 0; i < 8; i++) {
        const at = t + 0.015 + i * 0.021 + between(0, 0.012);
        if (steel) for (const f of [1480, 2310, 3720]) tone(to, at, between(0.12, 0.4), f * between(0.8, 1.25), f, 0.26, 'sine', 0.001);
        puff(to, at, 0.024, 'bandpass', between(900, 3200), 3, 1.6);
        tone(to, at, 0.05, between(240, 420), 70, 0.7);
    }
    for (let i = 0; i < 9; i++) puff(to, t + 0.2 + i * between(0.05, 0.13), between(0.05, 0.12), 'bandpass', between(320, 900), 5, between(0.4, 0.9), between(900, 2100)); // slime
    // What screams there has no throat of a child
    const throat = node('WaveShaper', { curve: hard(7) }, node('BiquadFilter', { type: 'bandpass', frequency: 980, Q: 0.8 }, node('Gain', { gain: 0.8 }, to)));
    for (const [f, end, gain] of [[88, 61, 0.8], [93, 58, 0.7], [181, 117, 0.5], [534, 380, 0.35], [811, 560, 0.3]]) {
        const one = tone(throat, t, 1.7, f, end, gain, 'sawtooth', 0.03);
        for (const [speed, far] of [[31, 0.16], [6.1, 0.09]]) { const shake = node('Oscillator', { type: 'square', frequency: speed }, node('Gain', { gain: f * far }, one.frequency)); shake.start(t); shake.stop(t + 1.75); }
    }
    puff(throat, t, 1.6, 'bandpass', 1900, 0.8, 0.9, 900);
    if (steel) for (let i = 0; i < 26; i++) tone(to, t + 0.3 + i * between(0.03, 0.06), 0.03, between(1900, 4400), 1700, 0.24, 'square', 0.001); // it rattles
    else for (let i = 0; i < 30; i++) puff(to, t + 0.3 + i * between(0.025, 0.05), 0.012, 'bandpass', between(2300, 3600), 7, 1.3); // teeth
}
/* A bone in a neck that snaps to the side */
export function snap(steel, gain = 1) {
    if (!ready()) return;
    const [t, k] = [now(), between(0.8, 1.3)];
    const to = node('Gain', { gain }, taped());
    puff(to, t, 0.014, 'bandpass', 1900 * k, 4, 1.8);
    puff(to, t + between(0.012, 0.03), 0.02, 'bandpass', 1050 * k, 4, 1.5);
    tone(to, t, 0.03, 430 * k, 130, 0.6);
    if (steel) tone(to, t, 0.12, 2900 * k, 2850 * k, 0.25, 'sine', 0.001);
    puff(to, t, 0.05, 'bandpass', 5200, 2, 0.35, 2100);
}
/* The three children. what: sob, pop (the balloon), patter (bare feet, or the hard ones of the doll), shift (the face falls away), gone */
export function child(what, at, behind, hard) {
    if (!ready()) return;
    const t = now();
    const s = at ? spot(at, { behind: behind ? 0.35 : 0, near: what === 'pop' ? 6 : 3.2, fade: 1, wet: 0.7 }) : { in: node('Gain', { gain: 1.1 }, out.effects, node('Gain', { gain: 0.4 }, out.echo)), end: () => {} };
    if (what === 'sob') { // three short breaths in, and one long one out that has a voice
        const nose = node('BiquadFilter', { type: 'bandpass', frequency: 1050, Q: 1.8 }, s.in);
        for (let i = 0; i < 3; i++) { puff(nose, t + i * 0.19, 0.12, 'bandpass', 1900, 1.2, 0.8, 2600); tone(nose, t + i * 0.19, 0.1, 520 + i * 30, 640 + i * 30, 0.16, 'triangle', 0.03); }
        const cry = tone(nose, t + 0.66, 1.05, 560, 370, 0.9, 'sawtooth', 0.16);
        const shake = node('Oscillator', { frequency: 6.5 }, node('Gain', { gain: 22 }, cry.frequency));
        shake.start(t + 0.66); shake.stop(t + 1.8);
        puff(nose, t + 0.66, 0.9, 'bandpass', 1500, 1, 0.35, 900);
    }
    if (what === 'pop') { puff(s.in, t, 0.035, 'highpass', 900, 0.7, 3.2); puff(s.in, t, 0.16, 'bandpass', 1300, 0.7, 2.2, 260); tone(s.in, t, 0.09, 420, 60, 1.8); for (let i = 0; i < 6; i++) puff(s.in, t + 0.05 + i * between(0.02, 0.05), 0.03, 'bandpass', between(1500, 3800), 3, 0.4); }
    if (what === 'patter') { const k = between(0.9, 1.15); if (hard) { tone(s.in, t, 0.035, 1500 * k, 900, 0.5); puff(s.in, t, 0.02, 'bandpass', 3300 * k, 5, 0.9); tone(s.in, t, 0.06, 260 * k, 120, 0.4); } else { tone(s.in, t, 0.07, 190 * k, 80, 0.6); puff(s.in, t, 0.045, 'lowpass', 1700, 1, 0.7); } }
    if (what === 'shift') { // skin that tears and burns, and something big that breathes in
        for (let i = 0; i < 12; i++) puff(s.in, t + i * between(0.018, 0.034), 0.03, 'bandpass', between(700, 3600), 3, between(0.7, 1.7));
        puff(s.in, t, 0.55, 'bandpass', 700, 1.2, 1.2, 4200);
        const chest = node('WaveShaper', { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 6)) }, node('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 1.5 }, s.in));
        for (const f of [58, 61.5, 87]) { const one = tone(chest, t, 0.7, f, f * 1.9, 0.6, 'sawtooth', 0.2); const shake = node('Oscillator', { frequency: 27 }, node('Gain', { gain: 14 }, one.frequency)); shake.start(t); shake.stop(t + 0.75); }
    }
    if (what === 'gone') { puff(s.in, t, 1.1, 'bandpass', 2400, 1, 0.5, 260); tone(s.in, t, 1.2, 300, 90, 0.18, 'triangle', 0.2); }
    s.end(5);
}
/* The doors in the maze. how: opens, shuts, thud, locked, unlock, knocks (she is behind it), bursts (she comes through) */
export function hinge(at, how, behind) {
    if (!ready()) return;
    const t = now();
    const s = spot(at, { behind: behind ? 0.45 : 0, near: how === 'knocks' || how === 'bursts' ? 4 : 2.2, gain: 0.9, wet: 0.8 });
    const creak = (from, low, high, long, gain) => { const body = node('BiquadFilter', { type: 'bandpass', frequency: 900, Q: 1.4 }, s.in); const one = tone(body, from, long, low, high, gain, 'sawtooth', long * 0.3); const shake = node('Oscillator', { frequency: between(11, 17), type: 'triangle' }, node('Gain', { gain: low * 0.3 }, one.frequency)); shake.start(from); shake.stop(from + long); };
    const click = (from, f, gain = 0.7) => { puff(s.in, from, 0.03, 'bandpass', f, 5, gain); tone(s.in, from, 0.04, f * 0.2, f * 0.1, gain * 0.5); };
    const blow = (from, strong) => { tone(s.in, from, 0.28, 118, 42, strong); puff(s.in, from, 0.13, 'lowpass', 950, 1, strong); puff(s.in, from, 0.1, 'bandpass', 2100, 2, strong * 0.3); };
    if (how === 'opens') { click(t, 1900); creak(t + 0.05, between(105, 150), between(190, 260), between(0.7, 1), 0.7); }
    if (how === 'shuts') creak(t, between(200, 250), between(110, 140), 0.45, 0.5);
    if (how === 'thud') { blow(t, 0.85); click(t + 0.03, 1700, 0.5); }
    if (how === 'locked') for (let i = 0; i < 5; i++) { click(t + i * between(0.07, 0.1), between(1100, 2300), 0.8); if (i % 2) blow(t + i * 0.09, 0.3); }
    if (how === 'unlock') { click(t, 3200, 0.5); click(t + 0.12, 2700, 0.6); blow(t + 0.24, 0.4); for (let i = 0; i < 14; i++) click(t + 0.35 + i * between(0.02, 0.045), between(2600, 5200), 0.35 * (1 - i / 18)); } // the chain falls
    if (how === 'lid') { for (let i = 0; i < 5; i++) click(t + i * 0.11, 2400 + i * 260, 0.7); blow(t + 0.6, 0.5); creak(t + 0.66, 84, 150, 1.05, 0.8); } // five wheels turn, and then the lid
    if (how === 'knocks') { for (const w of [0, 0.19, 0.33]) blow(t + w * between(0.9, 1.15), between(0.7, 1.1)); for (let i = 0; i < 8; i++) puff(s.in, t + 0.1 + i * 0.05, 0.05, 'bandpass', between(2600, 4800), 7, 0.35); } // and her nails
    if (how === 'bursts') { blow(t, 1.6); puff(s.in, t, 0.4, 'bandpass', 1500, 0.8, 0.9, 500); blow(t + 0.16, 0.9); creak(t + 0.05, 240, 130, 0.5, 0.6); }
    s.end(5);
}
/* what: load, click, shot, hit (it is in her), wall */
export function gun(what, at) {
    if (!ready()) return;
    const t = now();
    const s = at ? spot(at, { near: 4, wet: 0.7 }) : { in: node('Gain', { gain: 0.9 }, out.effects, node('Gain', { gain: 0.3 }, out.echo)), end: () => {} };
    const click = (from, f, gain) => { puff(s.in, from, 0.025, 'bandpass', f, 6, gain); tone(s.in, from, 0.05, f * 0.16, f * 0.08, gain * 0.5); };
    if (what === 'load') { click(t + 0.12, 1500, 0.9); for (const w of [0.42, 0.72]) { click(t + w, 3300, 0.6); puff(s.in, t + w + 0.03, 0.08, 'bandpass', 1200, 3, 0.35, 700); } click(t + 1.12, 1900, 0.9); click(t + 1.22, 1250, 1.1); puff(s.in, t + 1.3, 0.22, 'highpass', 3800, 0.8, 0.2); }
    if (what === 'click') click(t, 2300, 0.6);
    if (what === 'shot') { puff(s.in, t, 0.16, 'bandpass', 1700, 0.7, 1.5, 420); puff(s.in, t, 0.05, 'highpass', 3200, 0.8, 0.8); tone(s.in, t, 0.12, 210, 60, 1); puff(s.in, t + 0.05, 0.3, 'highpass', 5200, 0.7, 0.14); }
    if (what === 'wall') { click(t, 3900, 0.8); tone(s.in, t, 0.16, 1900, 1500, 0.12); }
    if (what === 'hit') { // her breath stops, and she falls
        tone(s.in, t, 0.14, 190, 60, 1);
        const throat = node('BiquadFilter', { type: 'bandpass', frequency: 1100, Q: 1.5 }, s.in);
        tone(throat, t + 0.04, 0.9, 780, 130, 0.9, 'sawtooth', 0.03);
        tone(throat, t + 0.04, 0.9, 823, 120, 0.7, 'sawtooth', 0.03);
        puff(s.in, t + 0.1, 0.8, 'bandpass', 1500, 1.5, 0.5, 300);
        for (const w of [0.38, 0.5]) { tone(s.in, t + w, 0.26, 112, 38, 1.1); puff(s.in, t + w, 0.12, 'lowpass', 800, 1, 0.9); }
    }
    s.end(4);
}
/* what: crouch (this is your warning), leap, land */
export function pounce(what, at, behind) {
    if (!ready()) return;
    const t = now();
    const s = spot(at, { behind: behind ? 0.35 : 0, near: 5, fade: 1, wet: 0.9 });
    if (what === 'crouch') {
        for (let i = 0; i < 6; i++) { puff(s.in, t + i * 0.05, 0.02, 'bandpass', between(1000, 2600), 3, 1.1); tone(s.in, t + i * 0.05, 0.03, between(280, 460), 120, 0.4); }
        const rough = node('WaveShaper', { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 5)) }, node('BiquadFilter', { type: 'bandpass', frequency: 1700, Q: 0.8 }, node('Gain', { gain: 0.6 }, s.in)));
        for (const f of [310, 331]) tone(rough, t + 0.05, 0.5, f, f * 2.9, 0.5, 'sawtooth', 0.2); // it goes up and up
    }
    if (what === 'leap') { puff(s.in, t, 0.7, 'bandpass', 500, 0.9, 1, 2100); tone(s.in, t, 0.2, 140, 50, 1); }
    if (what === 'land') { for (const w of [0, 0.05, 0.11]) { tone(s.in, t + w, 0.3, 120, 36, 1.2); puff(s.in, t + w, 0.14, 'lowpass', 900, 1, 1.1); } for (let i = 0; i < 7; i++) puff(s.in, t + 0.03 + i * 0.025, 0.03, 'bandpass', between(3000, 5200), 6, 0.6); }
    s.end(4);
}
export function shut(at) { // a heavy door that does not open, or does
    if (!ready()) return;
    const s = spot(at, { near: 3, wet: 0.9 });
    for (const w of [0, 0.13]) { tone(s.in, now() + w, 0.3, 120, 46, 0.9); puff(s.in, now() + w, 0.09, 'bandpass', 1200, 1.4, 0.7); }
    s.end(4);
}
/* The alarm over the way out, which leads you there at the end */
export function bell(at, behind) {
    if (!ready()) return;
    const s = spot(at, { behind: behind ? 0.4 : 0, near: 7, fade: 0.9, gain: 0.55, wet: 0.8 });
    for (const [f, g] of [[880, 0.4], [1318, 0.24], [2217, 0.12]]) tone(s.in, now(), 0.8, f, f * 0.995, g, 'triangle', 0.004);
    s.end(4);
}
export function boom() {
    if (!ready()) return;
    const to = node('Gain', { gain: 1 }, out.effects, out.echo);
    tone(to, now(), 3.6, 74, 22, 1);
    puff(to, now(), 2.2, 'lowpass', 420, 1, 0.9, 60);
    for (const f of [233, 246.9, 349, 370]) tone(to, now() + 0.1, 3.8, f, f * 0.7, 0.12, 'sawtooth', 0.9);
}
