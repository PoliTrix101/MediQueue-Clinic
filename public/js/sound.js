/* What you hear inside the clinic: the sea, the wind, the air conditioner, a plane now and then, your steps, the door, and the
   people, who sing their words with the high voice of a robot pop star. pov.js loads this file and says where you are.
   There are no recordings: the browser makes every sound from noise and simple tones. */

const OUTSIDE = { muffle: 16000, wind: 1, cooler: 0.04, sea: 1, sky: 1 };
const PLACES = { outside: OUTSIDE, clinic: { muffle: 3600, wind: 0.34, cooler: 0.55, sea: 0.8, sky: 0.7 }, store: { muffle: 420, wind: 0.1, cooler: 0.7, sea: 0.3, sky: 0.22 } };
const PLANE = -62 * Math.PI / 180; // where the plane is in the picture of the sky

/* pitch is in Hz, and each is how long a syllable takes. All of them are high, and the doctor is the lowest. */
const VOICES = {
    nurse: { pitch: 494, each: 0.13 }, student: { pitch: 554, each: 0.122 }, waiting: { pitch: 440, each: 0.13 }, guide: { pitch: 415, each: 0.13 },
    doctor: { pitch: 370, each: 0.14 }, laptop: { pitch: 659, each: 0.1 },
};

let audio; // the AudioContext, made when somebody comes in
let parts; // its nodes that change while you walk
let talking; // the voice that speaks now
let next = { waves: [0, 0], plane: 0 }; // when each of them comes again
let sleep;
let on = read();

function read() {
    try { return localStorage.getItem('clinic-sound') !== 'off'; } catch { return true; }
}

const between = (low, high) => low + Math.random() * (high - low);
const inside = (low, value, high) => Math.min(Math.max(value, low), high);


/* Building it --------------------------------------------------------------------------------------------- */

function node(kind, values = {}, ...to) {
    const made = audio[`create${kind}`]();
    for (const [name, value] of Object.entries(values)) {
        if (made[name] instanceof AudioParam) made[name].value = value;
        else made[name] = value;
    }
    to.forEach((one) => made.connect(one));
    return made;
}

/* Four seconds of noise. Brown noise is deep like a far sea, and white noise is sharp like rain. */
function noise(brown) {
    const made = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const data = made.getChannelData(0);
    for (let i = 0, last = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = brown ? last * 3.5 : white;
    }
    if (brown) for (let i = 0, end = data.length - 1, gap = data[end] - data[0]; i <= end; i++) data[i] -= gap * i / end; // so that it can start again without a click
    return made;
}

/* Noise that never stops, through a filter */
function stream(buffer, type, frequency, Q, gain, to) {
    const volume = node('Gain', { gain }, to);
    const filter = node('BiquadFilter', { type, frequency, Q }, volume);
    const source = node('BufferSource', { buffer, loop: true }, filter);
    source.start(0, Math.random() * 3);
    return { volume: volume.gain, colour: filter.frequency };
}

function build() {
    const master = node('Gain', { gain: 0 }, node('DynamicsCompressor', { threshold: -14, ratio: 5 }, audio.destination));
    const effects = node('Gain', { gain: 1 }, master);
    const muffle = node('BiquadFilter', { type: 'lowpass', frequency: 3600, Q: 0.3 }, master); // walls take away the high tones
    const [brown, white] = [noise(true), noise(false)];
    const seaSide = node('StereoPanner', {}, muffle);
    const sea = node('Gain', { gain: 0 }, seaSide);
    const wind = node('Gain', { gain: 0 }, muffle);
    const cooler = node('Gain', { gain: 0 }, master);
    const sky = node('Gain', { gain: 0.7 }, muffle); // for the plane

    stream(brown, 'lowpass', 320, 0.4, 0.5, sea); // the deep part of the sea is always there
    const waves = [stream(white, 'bandpass', 700, 0.5, 0.03, sea), stream(white, 'bandpass', 900, 0.6, 0.03, sea)];
    const breeze = stream(brown, 'bandpass', 420, 0.9, 0.5, wind);
    const leavesSide = node('StereoPanner', {}, wind);
    const leaves = stream(white, 'highpass', 4200, 0.4, 0.008, leavesSide);
    stream(brown, 'lowpass', 240, 0.7, 0.16, cooler);
    stream(white, 'bandpass', 1500, 0.5, 0.006, cooler);
    node('Oscillator', { type: 'sine', frequency: 118 }, node('Gain', { gain: 0.012 }, cooler)).start();
    const roadSide = node('StereoPanner', {}, muffle);
    const road = stream(brown, 'lowpass', 180, 0.6, 0, roadSide); // the car that is next to you: its engine, and its tires
    const tires = stream(white, 'bandpass', 950, 0.5, 0, roadSide);
    const crickets = node('Gain', { gain: 0 }, muffle);
    const trill = node('Gain', { gain: 0.5 }, crickets);
    node('Oscillator', { type: 'sine', frequency: 4350 }, trill).start();
    node('Oscillator', { type: 'square', frequency: 21 }, node('Gain', { gain: 0.5 }, trill.gain)).start();
    return { roadSide, road, tires, crickets, master, effects, muffle, seaSide, sea, wind, cooler, sky, waves, breeze, leaves, leavesSide, white, brown };
}

export function start() {
    clearTimeout(sleep);
    if (!on || !(audio || globalThis.AudioContext)) return;
    if (!audio) {
        audio = new AudioContext();
        parts = build();
    }
    wake();
    next = { waves: [0, audio.currentTime + 2.5], plane: audio.currentTime + 9 };
    glide(parts.master.gain, 0.9, 0.5);
}

export function stop() {
    if (!audio) return;
    hush();
    glide(parts.master.gain, 0, 0.12);
    clearTimeout(sleep);
    sleep = setTimeout(() => audio.suspend(), 700); // it needs no power when you do not hear it
}

/* Browsers only allow sound after a press or a key, so pov.js calls this for each of them */
export function wake() {
    if (on && audio?.state === 'suspended' && document.visibilityState === 'visible') audio.resume().catch(() => {});
}

export const isOn = () => on;

export function turn(value) {
    on = value;
    try { localStorage.setItem('clinic-sound', on ? 'on' : 'off'); } catch { /* it is only not remembered */ }
    if (on) start();
    else stop();
}

const ready = () => on && audio?.state === 'running';
const glide = (value, goal, time) => value.setTargetAtTime(goal, audio.currentTime, time);


/* All around you ------------------------------------------------------------------------------------------ */

/* Every frame. eye: where you are, as in pov.js. turn: where you look, 0 is the sea. open: how far the door of the storage room is open.
   wind: how strong it is where you are, and how loud the leaves are and from which side they come. The trees move with the same wind.
   While you walk, it also says where the plane is that you see (null: there is none now). In the pictures the plane stands still. */
export function listen(eye, turn, open, wind) {
    if (!ready()) return;
    const now = audio.currentTime;
    if (now - (next.listen ?? -1) < 0.06) return;
    next.listen = now;

    const [x, y] = eye;
    const place = PLACES[y < -0.05 || y > 3.12 || x < -0.07 || x > 12.5 ? 'outside' : x > 9.45 ? 'store' : 'clinic'];
    const door = place === PLACES.store ? open : 0;
    const far = Math.max(0, 10 - y); // metres to the water
    glide(parts.muffle.frequency, place.muffle + door * 900, 0.2);
    glide(parts.sea.gain, 0.95 * place.sea / (1 + (far / 7) ** 2), 0.2);
    glide(parts.seaSide.pan, Math.sin(-turn) * 0.6 * inside(0, far / 4, 1), 0.1);
    glide(parts.wind.gain, 0.5 * place.wind, 0.25);
    glide(parts.cooler.gain, place.cooler, 0.25);
    glide(parts.sky.gain, place.sky, 0.25);
    if (parts.plane) glide(parts.plane.pan, Math.sin((wind.plane ? wind.plane.turn * Math.PI / 180 : PLANE + (now - parts.plane.begun) * 0.05) - turn) * 0.8, 0.1);

    // Each wave rolls in, breaks and runs back
    next.waves.forEach((when, i) => {
        if (now < when) return;
        const { volume, colour } = parts.waves[i];
        const [strong, up, down] = [between(0.13, 0.24), between(1.6, 2.6), between(1.1, 1.7)];
        volume.setTargetAtTime(strong, now, up / 3);
        volume.setTargetAtTime(0.02, now + up, down);
        colour.setTargetAtTime(between(1200, 1900), now, up / 2.5);
        colour.setTargetAtTime(520, now + up, down);
        next.waves[i] = now + up + down * between(2.4, 3.6);
    });
    const [loud, side] = wind.leaves;
    glide(parts.breeze.volume, 0.16 + 0.95 * wind.strong, 0.1);
    glide(parts.breeze.colour, 280 + 430 * wind.strong, 0.12);
    glide(parts.leaves.volume, 0.002 + 0.05 * loud, 0.08);
    glide(parts.leaves.colour, 4400 - 1500 * loud, 0.12);
    glide(parts.leavesSide.pan, side, 0.1);
    if (wind.plane === undefined ? now > next.plane : wind.plane?.loud && !parts.plane && wind.plane.number !== next.flown) {
        plane(now);
        next.flown = wind.plane?.number;
        next.plane = now + between(50, 85);
    }
}

/* It comes, passes and goes away for 18 seconds. The tone falls when it has passed. */
function plane(now) {
    const long = 18;
    const side = node('StereoPanner', {}, parts.sky);
    const volume = node('Gain', { gain: 0 }, side);
    const filter = node('BiquadFilter', { type: 'lowpass', frequency: 160, Q: 0.6 }, volume);
    const roar = node('BufferSource', { buffer: parts.brown, loop: true }, filter);
    const hiss = node('BufferSource', { buffer: parts.white, loop: true }, node('Gain', { gain: 0.05 }, filter));
    const whine = node('Oscillator', { type: 'sawtooth', frequency: 236 }, node('Gain', { gain: 0.028 }, filter));
    const steps = Array.from({ length: 33 }, (_, i) => i / 32);
    volume.gain.setValueCurveAtTime(steps.map((t) => 0.44 * Math.sin(Math.PI * t ** 0.85) ** 2.2), now, long);
    filter.frequency.setValueCurveAtTime(steps.map((t) => 160 + 1500 * Math.exp(-(((t - 0.48) / 0.2) ** 2))), now, long);
    whine.frequency.setValueCurveAtTime(steps.map((t) => 236 - 58 / (1 + Math.exp(-(t - 0.5) * 14))), now, long);
    for (const source of [roar, hiss, whine]) {
        source.start(now);
        source.stop(now + long + 0.1);
    }
    parts.plane = { pan: side.pan, begun: now };
    roar.onended = () => { side.disconnect(); parts.plane = null; };
}


/* What lives outside: the next car (town.js says which one), birds by day, and crickets in the evening */
export function life(heard, turn, eye, sky) {
    if (!ready() || !heard) return;
    const now = audio.currentTime;
    if (now - (next.life ?? -1) < 0.06) return;
    next.life = now;
    const { far, x, y, speed } = heard.car;
    const near = 1 / (1 + (far / 6) ** 2);
    const out = eye[1] < -0.05 ? 1 : 0.35; // the walls of the clinic take some of it
    glide(parts.road.volume, (0.30 + 0.09 * speed) * near * out, 0.1);
    glide(parts.road.colour, 110 + 34 * speed, 0.15);
    glide(parts.tires.volume, 0.010 * speed * near * out, 0.1);
    glide(parts.roadSide.pan, Math.sin(Math.atan2(x, y) - turn) * 0.8, 0.08);
    glide(parts.crickets.gain, sky === 'day' ? 0 : (sky === 'night' ? 0.011 : 0.006) * out * (0.6 + 0.4 * Math.sin(now * 0.7)), 0.3);
    if (sky === 'day' && now > (next.bird ?? 0)) { // a bird answers another one
        const side = node('StereoPanner', { pan: between(-0.8, 0.8) }, parts.muffle);
        const [tone, many] = [between(2300, 3700), Math.floor(between(2, 6))];
        for (let i = 0; i < many; i++) thump(now + i * between(0.11, 0.16), 0.07, tone * between(1, 1.25), tone * between(0.78, 0.95), 0.014 * out, side);
        setTimeout(() => side.disconnect(), 2500);
        next.bird = now + between(1.6, 6);
    }
}

/* A driver who waits for you to go off the road. far: in metres. */
export function honk(far, pan = 0) {
    if (!ready()) return;
    const side = node('StereoPanner', { pan: inside(-0.8, pan, 0.8) }, parts.effects);
    for (const [when, long] of [[0, 0.13], [0.22, 0.24]]) for (const tone of [415, 523]) thump(audio.currentTime + when, long, tone, tone * 0.995, 0.05 / (1 + (far / 9) ** 2), side, 'sawtooth');
    setTimeout(() => side.disconnect(), 1500);
}


/* Short sounds -------------------------------------------------------------------------------------------- */

/* A burst of noise */
function puff(when, long, type, frequency, Q, gain, to) {
    const volume = node('Gain', { gain: 0 }, to);
    const source = node('BufferSource', { buffer: parts.white }, node('BiquadFilter', { type, frequency, Q }, volume));
    volume.gain.setValueAtTime(gain, when);
    volume.gain.setTargetAtTime(0, when + 0.004, long / 4);
    source.start(when, Math.random() * 3, long + 0.1);
}

/* A tone that falls, like something heavy that lands */
function thump(when, long, from, to, gain, out, type = 'sine') {
    const volume = node('Gain', { gain: 0 }, out);
    const tone = node('Oscillator', { type }, volume);
    tone.frequency.setValueAtTime(from, when);
    tone.frequency.exponentialRampToValueAtTime(to, when + long);
    volume.gain.setValueAtTime(gain, when);
    volume.gain.setTargetAtTime(0, when + long * 0.3, long / 4);
    tone.start(when);
    tone.stop(when + long * 2);
}

/* What you walk on */
export function groundAt(x, y, paved) {
    if (x > -0.07 && x < 12.55 && y > -0.05 && y < 3.12) return 'tiles';
    if (y < 0) return y > -7 || paved?.(x, y) ? 'path' : 'grass';
    return y > 3.3 ? 'sand' : 'grass';
}

let left = 1;

/* One step. When you run, your feet land harder. far: metres to whoever walks. later: seconds from now. */
export function step(ground, running = false, far = 0, pan = 0, later = 0) {
    if (!ready()) return;
    left = -left;
    const when = audio.currentTime + later;
    const strong = (running ? 1.75 : 1) * between(0.85, 1.1) / (1 + (far / 1.6) ** 2);
    const high = between(0.9, 1.12) * (running ? 0.88 : 1);
    const side = node('StereoPanner', { pan: inside(-1, pan + left * 0.12, 1) }, parts.effects);
    if (ground === 'tiles' || ground === 'path') {
        const hard = ground === 'tiles' ? 1 : 0.62;
        thump(when, running ? 0.1 : 0.075, 135 * high, 58, 0.24 * strong, side);
        puff(when, 0.05, 'bandpass', 1900 * high * hard, 1.4, 0.16 * strong * hard, side); // the heel
        puff(when + (running ? 0.035 : 0.075), 0.045, 'bandpass', 1200 * high * hard, 1.1, 0.075 * strong, side); // and the toes
    } else if (ground === 'grass') {
        thump(when, 0.08, 95 * high, 48, 0.15 * strong, side);
        puff(when, 0.16, 'highpass', 2600 * high, 0.5, 0.045 * strong, side);
    } else {
        puff(when, 0.13, 'bandpass', 780 * high, 0.8, 0.27 * strong, side);
        puff(when + 0.06, 0.17, 'bandpass', 2100 * high, 0.6, 0.13 * strong, side);
    }
    setTimeout(() => side.disconnect(), later * 1000 + 900);
}

/* The door of the storage room: the handle, the hinges, and when it shuts a bang */
export function door(opens, far = 0) {
    if (!ready()) return;
    const now = audio.currentTime;
    const out = node('Gain', { gain: 1 / (1 + (far / 3) ** 2) }, parts.effects);
    if (opens) {
        puff(now, 0.03, 'bandpass', 2700, 3, 0.35, out);
        puff(now + 0.11, 0.05, 'bandpass', 1500, 2, 0.4, out);
        thump(now + 0.11, 0.07, 190, 80, 0.2, out);
    } else {
        thump(now + 0.72, 0.16, 120, 44, 0.4, out);
        puff(now + 0.72, 0.12, 'lowpass', 900, 0.7, 0.22, out);
        puff(now + 0.78, 0.03, 'bandpass', 2400, 3, 0.25, out);
    }
    const [begin, long] = opens ? [now + 0.16, 0.95] : [now, 0.65];
    const volume = node('Gain', { gain: 0 }, out);
    const hinge = node('Oscillator', { type: 'sawtooth' }, node('BiquadFilter', { type: 'bandpass', frequency: 900, Q: 7 }, volume));
    const steps = Array.from({ length: 40 }, (_, i) => i / 39);
    hinge.frequency.setValueCurveAtTime(steps.map((t) => 88 + 60 * Math.sin(t * 2.6) + 9 * Math.sin(t * 47)), begin, long);
    volume.gain.setValueCurveAtTime(steps.map((t) => 0.05 * Math.sin(Math.PI * t) * (0.55 + 0.45 * Math.sin(t * 61))), begin, long);
    hinge.start(begin);
    hinge.stop(begin + long);
    setTimeout(() => out.disconnect(), 2500);
}

/* She takes you at the door of the school. The seconds are the ones of grab.js: the lamp goes out, the arms come at 1.25, they have you at 1.62,
   they pull at 2.05 and 2.62, her face opens at 2.5, and at 3.45 she bites. */
export function grab() {
    if (!ready()) return;
    const now = audio.currentTime + 0.02;
    const out = node('Gain', { gain: 0.55 }, parts.effects); // louder than this, it crackles
    const side = (pan) => node('StereoPanner', { pan }, out);
    // The lamp, and the door that is not there any more
    for (const t of [0.08, 0.13, 0.3, 0.34, 0.52]) puff(now + t, 0.05, 'bandpass', between(2200, 4200), 6, 0.35, out);
    thump(now + 0.06, 0.9, 92, 27, 0.5, out);
    puff(now + 0.06, 0.5, 'lowpass', 420, 0.7, 0.35, out);
    // Something breathes in, and gets louder until it is there
    const breath = node('Gain', { gain: 0 }, out);
    const throat = node('BiquadFilter', { type: 'bandpass', frequency: 380, Q: 2.2 }, breath);
    node('BufferSource', { buffer: parts.white, loop: true }, throat).start(now, 0, 1.4);
    throat.frequency.exponentialRampToValueAtTime(1500, now + 1.25);
    breath.gain.linearRampToValueAtTime(0.42, now + 1.2);
    breath.gain.linearRampToValueAtTime(0, now + 1.28);
    // Eyes open, wet and small
    for (let i = 0; i < 16; i++) puff(now + between(0.3, 1.25), 0.035, 'bandpass', between(700, 1900), 5, 0.3, side(between(-0.8, 0.8)));
    // Fingers on the frame of the door and on the ground
    for (const [t, pan] of [[0.62, -0.5], [0.78, 0.5], [0.92, -0.4], [0.97, 0.3], [1.05, 0.1], [1.12, 0.5]]) for (let i = 0; i < 4; i++) puff(now + t + i * 0.022, 0.03, 'bandpass', between(1400, 2600), 4, 0.24, side(pan));

    // Her scream: many voices that do not agree, through a mouth that opens too far
    const scream = node('Gain', { gain: 0 }, out);
    const bends = node('WaveShaper', { curve: Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 5)), oversample: '2x' }, scream);
    const mouths = [[1150, 5, 0.9], [2650, 7, 0.75], [3900, 6, 0.4]].map(([frequency, Q, gain]) => node('BiquadFilter', { type: 'bandpass', frequency, Q }, node('Gain', { gain }, bends)));
    for (const [pitch, off] of [[1, 0], [1.017, 0.013], [0.503, 0.02], [1.49, 0.03]]) {
        const voice = node('Oscillator', { type: 'sawtooth' }, ...mouths);
        const from = now + 1.2 + off;
        voice.frequency.setValueCurveAtTime(Array.from({ length: 90 }, (_, i) => { const t = i / 89; return pitch * (460 + 760 * Math.sin(Math.min(1, t * 5) * Math.PI / 2) - 380 * t * t + 70 * Math.sin(t * 97 + off * 90) + 45 * Math.sin(t * 211)); }), from, 2.2);
        voice.start(from);
        voice.stop(from + 2.25);
    }
    node('BufferSource', { buffer: parts.white, loop: true }, node('Gain', { gain: 0.5 }, mouths[1])).start(now + 1.2, 0, 2.3);
    for (const [t, value] of [[1.2, 0], [1.27, 0.34], [1.9, 0.22], [2.5, 0.2], [2.62, 0.4], [3.35, 0.44], [3.47, 0]]) scream.gain.linearRampToValueAtTime(value, now + t);

    // The arms fly past your ears, and hold you
    for (let i = 0; i < 9; i++) {
        const t = now + 1.25 + i * 0.03;
        puff(t, 0.3, 'bandpass', between(500, 1300), 1.2, 0.5, side(i % 2 ? 0.8 : -0.8));
        puff(t + 0.3, 0.07, 'lowpass', 1500, 0.8, 0.6, side(i % 2 ? 0.6 : -0.6));
        thump(t + 0.3, 0.12, between(120, 170), 46, 0.3, out);
    }
    // They pull: a hit, and then your body over the road
    for (const [t, long, loud] of [[1.62, 0.18, 0.7], [2.05, 0.3, 0.9], [2.62, 0.85, 1]]) {
        thump(now + t, 0.35, 105, 30, 0.8 * loud, out);
        for (let i = 0; i < long / 0.05; i++) puff(now + t + i * 0.05, 0.09, 'bandpass', between(500, 1100), 0.8, 0.34 * loud, out);
    }
    for (let i = 0; i < 6; i++) { const t = now + 0.35 + i * (0.62 - i * 0.045); thump(t, 0.12, 62, 38, 0.5, out); thump(t + 0.16, 0.1, 54, 34, 0.36, out); } // your heart
    // Her face tears open
    for (let i = 0; i < 14; i++) puff(now + 2.5 + i * 0.03 + between(0, 0.015), 0.04, 'bandpass', between(900, 3400), 3, 0.5, side(between(-0.3, 0.3)));
    // And shuts
    thump(now + 3.46, 0.6, 130, 24, 0.75, out);
    for (let i = 0; i < 7; i++) puff(now + 3.44 + i * 0.012, 0.06, i % 2 ? 'highpass' : 'lowpass', i % 2 ? 2600 : 700, 0.8, 0.7, out);
    setTimeout(() => out.disconnect(), 5500);
}

/* She throws you out again. The seconds are the ones of thrown in grab.js: you fly at 0.45, hit the road at 1.02, 1.62, 2.1 and 2.5, a hand comes at 2.7 and
   closes on nothing at 3.45 and 3.78, you kick yourself free at 4.02, and stand at 5.5. */
export function thrown() {
    if (!ready()) return;
    const now = audio.currentTime + 0.02;
    const out = node('Gain', { gain: 0.6 }, parts.effects);
    const side = (pan) => node('StereoPanner', { pan }, out);
    // She growls into your ear, and lets go
    const growl = node('Gain', { gain: 0 }, node('BiquadFilter', { type: 'lowpass', frequency: 900, Q: 3 }, out));
    for (const pitch of [58, 61.5, 87]) {
        const voice = node('Oscillator', { type: 'sawtooth', frequency: pitch }, growl);
        voice.frequency.linearRampToValueAtTime(pitch * 1.9, now + 0.6);
        voice.start(now);
        voice.stop(now + 0.75);
    }
    for (const [t, value] of [[0.05, 0.3], [0.42, 0.42], [0.7, 0]]) growl.gain.linearRampToValueAtTime(value, now + t);
    puff(now + 0.42, 0.65, 'bandpass', 620, 0.8, 0.9, out); // the air around you
    puff(now + 0.5, 0.4, 'bandpass', 1500, 1, 0.4, out);
    // Your body on the road, and what it takes with it
    for (const [t, loud] of [[1.02, 1], [1.62, 0.75], [2.1, 0.55], [2.5, 0.6]]) {
        thump(now + t, 0.3, 120, 34, 0.9 * loud, out);
        puff(now + t, 0.12, 'lowpass', 1300, 0.7, 0.8 * loud, out);
        for (let i = 0; i < 7; i++) puff(now + t + 0.04 + i * 0.045, 0.07, 'bandpass', between(600, 1700), 0.9, 0.3 * loud, side(between(-0.5, 0.5)));
    }
    // Your ears ring
    const ring = node('Gain', { gain: 0 }, out);
    const tone = node('Oscillator', { type: 'sine', frequency: 3950 }, ring);
    tone.start(now + 2.5);
    tone.stop(now + 5.2);
    for (const [t, value] of [[2.5, 0], [2.54, 0.05], [3.2, 0.03], [5.1, 0]]) ring.gain.linearRampToValueAtTime(value, now + t);
    // The hand: nails on the road, two grabs, and back into the dark
    for (const t of [2.74, 2.84, 2.98, 3.08, 3.16, 3.3, 3.36, 3.66, 3.72]) for (let i = 0; i < 4; i++) puff(now + t + i * 0.018, 0.03, 'bandpass', between(1500, 2900), 4, 0.4, side(-0.1));
    for (const t of [3.45, 3.78]) puff(now + t, 0.07, 'lowpass', 1500, 0.8, 0.7, out);
    for (let i = 0; i < 13; i++) puff(now + 4.08 + i * 0.05, 0.08, 'bandpass', 1900 - i * 90, 3, 0.4 * (1 - i / 16), out);
    // You push yourself away with hands and shoes
    for (const t of [3.32, 3.44, 3.68, 3.8, 4.02, 4.14, 4.5, 4.72, 5.0]) { puff(now + t, 0.13, 'bandpass', between(480, 900), 0.8, 0.5, side(between(-0.4, 0.4))); thump(now + t, 0.08, 110, 60, 0.22, out); }
    for (let i = 0; i < 8; i++) { const t = now + 2.6 + i * 0.44; thump(t, 0.12, 62, 38, 0.5, out); thump(t + 0.15, 0.1, 54, 34, 0.36, out); } // your heart
    for (const [t, long] of [[4.3, 0.3], [4.75, 0.35], [5.25, 0.4], [5.8, 0.5]]) { puff(now + t, long, 'bandpass', 1250, 1.4, 0.2, out); puff(now + t + long * 0.8, long, 'bandpass', 720, 1.4, 0.16, out); } // out of breath
    thump(now + 5.42, 0.5, 95, 30, 0.6, out); // the door is a door again
    puff(now + 5.42, 0.2, 'lowpass', 700, 0.7, 0.4, out);
    setTimeout(() => out.disconnect(), 8000);
}

/* You take a medicine from the shelf, or put it back: the box, and a tune like in an old game */
export function take(back = false) {
    if (!ready()) return;
    const now = audio.currentTime;
    [0, 0.05, 0.12].forEach((wait) => puff(now + wait, 0.05, 'bandpass', between(1300, 2300), 1.2, 0.07, parts.effects));
    (back ? [784, 523] : [523, 659, 784, 1047]).forEach((tone, i) => thump(now + 0.04 + i * 0.065, 0.07, tone, tone, 0.075, parts.effects, 'square'));
}


/* The chair of the nurse rolls. fast: metres in a second. It stops by itself. */
export function roll(fast) {
    if (!ready() || fast < 0.05) return;
    parts.wheels ??= stream(parts.brown, 'bandpass', 300, 0.7, 0, parts.effects);
    const now = audio.currentTime;
    const strong = Math.min(fast / 2.2, 1);
    parts.wheels.colour.setTargetAtTime(240 + 420 * strong, now, 0.06);
    parts.wheels.volume.cancelScheduledValues(now);
    parts.wheels.volume.setTargetAtTime(0.5 * strong, now, 0.03);
    parts.wheels.volume.setTargetAtTime(0, now + 0.07, 0.06);
}

/* A drawer slides out or in, and stops */
export function drawer(opens) {
    if (!ready()) return;
    const now = audio.currentTime;
    const long = opens ? 0.46 : 0.36;
    for (let i = 0; i < 7; i++) puff(now + (i / 7) * long, 0.09, 'bandpass', (opens ? 520 : 700) + (opens ? 45 : -35) * i, 0.9, 0.1, parts.effects);
    thump(now + long, 0.09, opens ? 150 : 118, 60, opens ? 0.14 : 0.3, parts.effects);
    puff(now + long, 0.04, 'bandpass', opens ? 1900 : 1200, 1.6, opens ? 0.1 : 0.2, parts.effects);
}

/* The pen on the paper: the faster you write, the louder. It stops by itself. fast: from 0 to 1. rubs: it is the eraser. */
export function scribble(fast, rubs = false) {
    if (!ready()) return;
    parts.pen ??= stream(parts.white, 'bandpass', 3000, 0.8, 0, parts.effects);
    const now = audio.currentTime;
    parts.pen.colour.setTargetAtTime((rubs ? 800 : 2500) + 1500 * fast, now, 0.03);
    parts.pen.volume.cancelScheduledValues(now);
    parts.pen.volume.setTargetAtTime(0.012 + 0.05 * fast, now, 0.012);
    parts.pen.volume.setTargetAtTime(0, now + 0.05, 0.03);
}


/* Voices ---------------------------------------------------------------------------------------------------- */

// Where the mouth makes each vowel loud, in Hz. A small mouth and a high voice need higher tones than a man's.
const VOWELS = { a: [980, 1650, 3300], e: [680, 2350, 3350], i: [430, 2900, 3700], o: [640, 1150, 3150], u: [450, 1450, 3000], y: [430, 2900, 3700] };
const LOUD = [1, 0.9, 0.55];
const TUNE = [0, 4, 7, 4, 9, 7, 2, 7]; // semitones above the voice's own tone
const HISS = { s: 6800, z: 6200, c: 5600, x: 6000, f: 5200, v: 4200, h: 2600, t: 4800, k: 3000, q: 3000, p: 1500, b: 900, d: 3200, g: 2000, j: 3600 }; // the consonants that are noise

/* Everybody is quiet */
export function hush() {
    if (!talking) return;
    talking.volume.gain.cancelScheduledValues(audio.currentTime);
    for (const { gain } of [talking.volume, talking.breath]) glide(gain, 0, 0.015);
    talking.tones.forEach((tone) => tone.stop(audio.currentTime + 0.1));
    talking = null;
}

/* Sings words like a robot: one note for every syllable, with its own vowel. The tone jumps from note to note without sliding, as no
   person can, and shivers on the long ones. pan: from the left (-1) or the right (1). Returns after how many milliseconds each word begins. */
export function say(words, who, pan = 0) {
    if (!ready()) return null;
    hush();
    const { pitch, each } = VOICES[who] ?? VOICES.nurse;
    const begin = audio.currentTime + 0.04;
    const side = node('StereoPanner', { pan: inside(-0.7, pan, 0.7) }, parts.effects);
    const breath = node('Gain', { gain: 1 }, side); // for the consonants
    const echo = node('Delay', { delayTime: 0.115 }, node('Gain', { gain: 0.2 }, side)); // a small stage
    const volume = node('Gain', { gain: 0 }, side, echo);
    const old = node('WaveShaper', { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.round((i / 512 - 1) * 20) / 20) }, node('BiquadFilter', { type: 'lowpass', frequency: 8200 }, volume)); // few steps of loudness, like an old synthesizer
    const mouth = LOUD.map((gain, i) => node('BiquadFilter', { type: 'bandpass', Q: [5, 9, 10][i] }, node('Gain', { gain }, old)));
    const bright = node('BiquadFilter', { type: 'highpass', frequency: 3800 }, node('Gain', { gain: 0.05 }, old));
    const chest = node('Gain', { gain: 0.1 }, old); // the note itself stays clear under every vowel
    const throat = [...mouth, bright];
    const tones = [node('Oscillator', { type: 'sawtooth', detune: -5 }, ...throat), node('Oscillator', { type: 'square', detune: 6 }, ...throat), node('Oscillator', { type: 'triangle' }, chest)];
    const shiver = node('Gain', { gain: 0 }, ...tones.map((tone) => tone.detune));
    const shake = node('Oscillator', { type: 'sine', frequency: 6.4 }, shiver);

    const all = words.split(' ');
    const asks = words.trim().endsWith('?');
    const times = [];
    let at = begin;
    let count = 0;
    all.forEach((word, i) => {
        times.push(Math.round((at - audio.currentTime) * 1000));
        const parts_ = (word.toLowerCase().match(/[^aeiouy]*[aeiouy]+/g) ?? ['e']).slice(0, 4);
        parts_.forEach((sound, j) => {
            const vowel = VOWELS[sound.match(/[aeiouy]/)?.[0] ?? 'e'];
            const last = i === all.length - 1 && j === parts_.length - 1;
            const rests = /[.!?,]$/.test(word) && j === parts_.length - 1;
            const long = each * (last ? 2.6 : rests ? 1.8 : 1);
            const note = TUNE[(word.charCodeAt(0) + word.length + count++ * 3) % TUNE.length] * (last ? 0 : 1) + (last ? (asks ? 9 : 7) : 0);
            const hiss = HISS[sound[0]];
            if (hiss) puff(at, 0.035, 'bandpass', hiss, 1.6, 0.05, breath);
            tones.forEach((tone) => tone.frequency.setValueAtTime(pitch * 2 ** (note / 12), at));
            mouth.forEach((filter, k) => { // it opens from u to the vowel
                filter.frequency.setTargetAtTime(VOWELS.u[k] * 0.5 + vowel[k] * 0.5, at, 0.004);
                filter.frequency.setTargetAtTime(vowel[k], at + 0.014, 0.014);
            });
            shiver.gain.setTargetAtTime(0, at, 0.005);
            if (long > each) shiver.gain.setTargetAtTime(38, at + each * 0.7, 0.05);
            volume.gain.setTargetAtTime(0.5, at, 0.006);
            volume.gain.setTargetAtTime(0.1, at + long * 0.8, 0.012);
            at += long;
        });
        at += /[.!?]$/.test(word) ? 0.16 : /[,:;]$/.test(word) ? 0.09 : 0.02;
    });
    volume.gain.setTargetAtTime(0, at - 0.12, 0.025);
    [...tones, shake].forEach((tone) => {
        tone.start(begin);
        tone.stop(at + 0.2);
    });
    const mine = talking = { volume, breath, tones: [...tones, shake] };
    tones[0].onended = () => {
        setTimeout(() => side.disconnect(), 400); // after the echo
        if (talking === mine) talking = null;
    };
    return times;
}
