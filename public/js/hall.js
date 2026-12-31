/* The corridor behind the login and the admission card of the maze (resources/views/maze.blade.php), like on an old video tape.
   The lamps go out, one after the other. When they come back, she stands nearer.
   This file runs twice: in the page, where it tears the card, and as a worker, which draws the corridor. The page stands still for seconds while the game gets ready, and a worker does not.
   Both of them ask story() what happens now, so they never have to talk about it. Without WebGL 2 or workers you see the plain corridor from maze.css. */
(() => {
    const LAMPS = [1, 0.8, 0, 0.95, 0.55, 0.9, 0.35]; // how bright each one is, from you to the end. The third is broken.
    const WALK = [17, 10, 6, 3.6, 2.1, 0, -3, 0]; // metres to her, each time the light comes back. 0: nobody is there. Less than 0: she hangs from the ceiling.
    const [FIRST, ACT] = [1.5, 2.3]; // seconds until the lamps go out, and from one time to the next
    const [OUT, MOVES, BACK] = [0.34, 0.5, 0.86]; // in each time: all lamps are out, she is somewhere else, the lamps are back
    const { floor, max, min, sin, cos, PI } = Math;
    const clamp = (v) => min(max(v, 0), 1);
    const chance = (n) => { const v = sin(n * 127.1 + 3.7) * 43758.5453; return v - floor(v); };

    /* What happens t seconds after the tape started. calm: less flashing. dead: something is broken, and the lamps stay out. */
    function story(t, { calm, dead } = {}) {
        const turn = floor((t - FIRST) / ACT);
        const at = t - FIRST - turn * ACT;
        const seen = turn - (at < MOVES ? 1 : 0);
        const slot = floor(t / 1.15);
        const small = chance(slot) > 0.6 && t - slot * 1.15 < 0.17 ? 0.4 : 0;
        const big = turn >= 0 && at > BACK - 0.06 ? clamp(1 - (at - BACK + 0.06) / 0.34) : 0;
        const roll = (t % 5.2) / 2.6;
        const lit = (i) => {
            if (dead) return 0;
            if (turn < 0) return 1;
            if (calm) return 0.5 + 0.5 * cos(PI * clamp(1 - Math.abs(at - 0.68) / 0.68)); // slowly down and up again
            const off = OUT * (LAMPS.length - 1 - i) / (LAMPS.length - 1); // from the far end to you
            if (at < off) return 1;
            if (at < BACK) return Math.exp((off - at) * 26);
            return at > BACK + 0.13 && at < BACK + 0.22 ? 0.3 : 1;
        };
        return {
            lamps: LAMPS.map((power, i) => power * lit(i) * (i === 3 && !calm ? 0.55 + 0.45 * (chance(floor(t * 13)) > 0.3) : 1)),
            she: dead ? 17 : seen < 0 ? 0 : WALK[seen % WALK.length],
            seen,
            burst: calm ? 0 : max(small, big),
            wrong: !calm && !dead && turn >= 0 && at > BACK - 0.02 && at < BACK + 0.38, // for a moment the card says something else
            snow: calm ? 0 : max(clamp(1 - t / 0.5), dead ? 0.12 : 0),
            band: roll < 1 ? roll * 1.4 - 0.2 : -1, // the stripe of noise that rolls down: 0 is the top, 1 the bottom
        };
    }
    const now = () => performance.timeOrigin + performance.now(); // the same in the page and in the worker

    if (typeof document === 'undefined') draw();
    else page();


    /* In the page ---------------------------------------------------------------------------------------------- */

    function page() {
        const { body } = document;
        const hall = document.querySelector('.hall');
        const card = document.querySelector('.card');
        const file = document.currentScript.src;
        const WRONG = [['She is awake', 'She heard you come in.'], ['Do not run', 'She likes it when they run.'], ['Patient deceased', 'She was here before you.'], ['Behind you', 'Do not turn around.'], ['No way out', 'She never lets them leave.']];
        let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { calm = JSON.parse(localStorage.getItem('maze-options') ?? '{}').calm ?? calm; } catch { /* as the computer says */ }
        document.documentElement.classList.toggle('is-calm', calm);

        const face = card && portrait(card.querySelector('.card-face'));
        const tape = document.querySelector('.tape');
        const rows = document.querySelector('#tear feTurbulence');
        const pull = document.querySelector('#tear feDisplacementMap');
        const sides = document.querySelectorAll('#tear feOffset');
        const stripe = document.querySelector('.vhs i');
        let on = null; // { worker, canvas, start }
        let last = '';

        const dead = () => card?.dataset.state === 'refused';
        const panel = () => (innerWidth > 760 ? document.querySelector('.slip')?.offsetWidth ?? (card ? 250 : 0) : 0); // what stands on the right: the corridor moves out of its way. On a phone the card is below, and the corridor moves up.
        const tell = () => on?.worker?.postMessage({ width: innerWidth, height: innerHeight, shift: panel() / innerWidth, lift: innerWidth <= 760 && innerHeight > innerWidth ? 0.36 : 0, dead: dead(), over: body.classList.contains('is-ready') });

        function start() {
            if (on) return;
            on = { start: now() };
            try {
                const canvas = document.createElement('canvas');
                const off = canvas.transferControlToOffscreen();
                const worker = new Worker(file);
                Object.assign(on, { worker, canvas });
                worker.onerror = () => { worker.terminate(); canvas.remove(); }; // the plain corridor is behind it
                hall.append(canvas);
                worker.postMessage({ canvas: off, start: on.start, calm }, [off]);
                tell();
            } catch { on.canvas?.remove(); /* then the plain corridor stays */ }
            if (card) requestAnimationFrame(tick);
        }
        function stop() { // the game needs the graphics chip for itself
            on?.worker?.terminate();
            on?.canvas?.remove();
            on = null;
            if (!card) return;
            card.classList.remove('is-torn', 'is-wrong'); // it stays a little longer than the tape
            card.style.removeProperty('--lit');
            tape.style.translate = '';
        }

        /* The card is on the same tape: it goes dark with the lamps, and tears where the picture tears */
        function tick() {
            if (!on) return;
            requestAnimationFrame(tick);
            const t = (now() - on.start) / 1000;
            const frame = floor(t * 25);
            if (frame === last) return; // a tape has 25 pictures a second
            last = frame;
            const is = story(t, { calm, dead: dead() });
            const box = card.getBoundingClientRect();
            const band = is.band * innerHeight;
            const crossed = !calm && band > box.top - 20 && band < box.bottom + 20 ? 0.12 : 0;
            const wrong = is.wrong && card.dataset.state === 'checking';
            const torn = max(is.burst * (wrong ? 0.3 : 1), crossed); // what is wrong on it must still be there to read
            card.classList.toggle('is-torn', torn > 0);
            if (torn) {
                rows.setAttribute('seed', frame % 97);
                pull.setAttribute('scale', (torn * 110).toFixed(1));
                sides[0].setAttribute('dx', (-9 * torn).toFixed(1));
                sides[1].setAttribute('dx', (9 * torn).toFixed(1));
            }
            card.style.setProperty('--lit', dead() ? 1 : (0.3 + 0.7 * is.lamps[0]).toFixed(2));
            if (wrong !== card.classList.contains('is-wrong')) {
                const [top, state] = WRONG[max(is.seen, 0) % WRONG.length];
                card.querySelector('.card-top').dataset.wrong = top;
                card.querySelector('.card-state').dataset.wrong = state;
                card.classList.toggle('is-wrong', wrong);
            }
            face(frame, wrong, card.dataset.state === 'verified');
            stripe.style.translate = `0 ${is.band === -1 ? -200 : band.toFixed(0)}px`;
            stripe.style.backgroundPosition = `${floor(chance(frame) * 512)}px ${floor(chance(frame + 9) * 64)}px`;
            const two = (v) => String(floor(v)).padStart(2, '0');
            tape.querySelector('time').textContent = `AM 3:33:${two(t % 60)}:${two(frame % 25)}`;
            tape.style.translate = is.burst ? `${((chance(frame) - 0.5) * 60 * is.burst).toFixed(0)}px ${chance(frame + 5) > 0.7 ? -9 : 0}px` : '';
        }

        new MutationObserver(() => {
            tell();
            if (!body.classList.contains('is-ready')) start();
            else setTimeout(() => { if (body.classList.contains('is-ready')) stop(); }, 1300);
        }).observe(body, { attributes: true, attributeFilter: ['class'] });
        if (card) new MutationObserver(tell).observe(card, { attributes: true, attributeFilter: ['data-state'] });
        addEventListener('resize', tell);
        if (stripe) stripe.style.backgroundImage = `url(${stripes()})`;
        start();
    }

    /* Short white lines, like where a tape is worn out */
    function stripes() {
        const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 64 });
        const pen = canvas.getContext('2d');
        for (let i = 0; i < 420; i++) {
            const y = floor((Math.random() + Math.random()) * 32);
            pen.fillStyle = `rgb(${Math.random() > 0.2 ? '232 236 240' : '20 20 26'} / ${(20 + Math.random() * 70).toFixed(0)}%)`;
            pen.fillRect(Math.random() * 512, y, 3 + Math.random() ** 3 * 90, 1 + (Math.random() > 0.8));
        }
        return canvas.toDataURL();
    }

    /* The photo on the card: the profile picture, copied so often that its colours are gone, or somebody without a face. When the card is wrong, it is a photo of her. */
    function portrait(box) {
        const canvas = Object.assign(document.createElement('canvas'), { width: 96, height: 116 });
        const pen = canvas.getContext('2d', { willReadFrequently: true });
        const own = box.querySelector('img');
        let photo = null; // it is made small only once, because it can be a very big one
        const round = (x, y, w, h, color) => { pen.fillStyle = color; pen.beginPath(); pen.ellipse(x, y, w, h, 0, 0, 2 * PI); pen.fill(); };
        own?.decode().then(() => {
            const small = Object.assign(document.createElement('canvas'), { width: 96, height: 116 });
            const [wide, high] = [own.naturalWidth, own.naturalHeight];
            const part = min(wide / 96, high / 116); // as much of it as fits, and the face is mostly in the upper half
            Object.assign(small.getContext('2d'), { imageSmoothingQuality: 'high' }).drawImage(own, (wide - 96 * part) / 2, (high - 116 * part) * 0.3, 96 * part, 116 * part, 0, 0, 96, 116);
            photo = small;
        }).catch(() => { /* then nobody has a face */ });
        box.append(canvas);
        return (frame, wrong, clear) => {
            if (frame % 2 && !wrong) return;
            const mine = photo && !wrong;
            pen.setTransform(2, 0, 0, 2, 0, 0);
            pen.fillStyle = wrong ? '#5b1712' : '#8d8874';
            pen.fillRect(0, 0, 48, 58);
            if (wrong) {
                pen.setTransform(2, 0.1, -0.32, 2, 10, 0);
                round(24, 27, 19, 25, '#070404');
                pen.fillRect(5, 27, 38, 40);
                round(24, 29, 11, 17, '#b9b09a');
                round(19, 25, 4.2, 5, '#060303'); round(29, 25, 4.2, 5, '#060303');
                round(24, 39, 4.5 + chance(frame) * 2, 8, '#120303');
                pen.fillStyle = '#ff3a2a'; pen.fillRect(19, 25, 1, 1); pen.fillRect(29, 25, 1, 1);
                pen.fillStyle = '#070404'; pen.fillRect(11, 8, 4, 50); pen.fillRect(33, 8, 5, 50); pen.fillRect(22, 6, 2, 25);
            } else if (mine) {
                pen.drawImage(photo, 0, 0, 48, 58);
            } else {
                round(24, 60, 22, 18, '#26221b');
                round(24, 26, 10.5, 13.5, '#26221b');
            }
            const dots = pen.getImageData(0, 0, 96, 116);
            const { data } = dots;
            const rough = clear ? 26 : mine ? 58 : 74;
            const grain = Float32Array.from({ length: 48 * 58 }, () => (Math.random() - 0.5) * rough); // one for every four points
            for (let i = 0; i < data.length; i += 4) {
                const [x, y] = [(i / 4) % 96 >> 1, floor(i / 768)];
                const more = grain[y * 48 + x] - (y % 2) * 12 + (!clear && floor(chance(frame + y) * 26) === 0 ? 60 : 0);
                if (mine) {
                    const grey = clamp((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11 - 128) / 255 * 1.25 + 0.5) * 226 + 14;
                    [data[i], data[i + 1], data[i + 2]] = [grey, grey * 0.96, grey * 0.82];
                }
                for (let k = 0; k < 3; k++) data[i + k] += more;
            }
            pen.putImageData(dots, 0, 0);
        };
    }


    /* In the worker ------------------------------------------------------------------------------------------------ */

    function draw() {
        const SCENE = `#version 300 es
precision highp float;
uniform sampler2D dust; uniform vec2 size; uniform vec2 shift; uniform float time, lamp[7], she, flip; uniform int looks; // 2. The computer needs much less time to get ready when this is not a fixed number.
out vec4 color;
const float WIDE = 1.35, HIGH = 2.7, FAR = 27.;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Both kinds of noise come from a small picture (dust() below). Worked out here, Windows would need ten seconds to get this ready.
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); return textureLod(dust, (i + f * f * (3. - 2. * f) + .5) / 256., 0.).r; }
float fbm(vec2 p) { return textureLod(dust, p / 32., 0.).g; }
vec3 bulb(int i) { return vec3(0, 2.32, 2.1 + 3.7 * float(i)); }

/* The light at a place: the lamps, the red one over the last door, and the small one on your camera */
vec3 light(vec3 p, vec3 n) {
    vec3 sum = vec3(.004, .005, .007);
    for (int i = 0; i < 7; i++) { vec3 d = bulb(i) - p; float q = dot(d, d); sum += lamp[i] * vec3(.94, .9, .56) * (.1 + .9 * max(dot(n, d) / sqrt(q), 0.)) * 1.5 / (q * q * .22 + q * .55 + .5); }
    vec3 e = vec3(0, 2.35, FAR - .7) - p; float q = dot(e, e);
    sum += vec3(1., .05, .025) * (.3 + .7 * max(dot(n, e) / sqrt(q), 0.)) * 6. / (q + .8);
    vec3 c = p - vec3(0, 1.5, 0); q = dot(c, c);
    sum += vec3(.62, .8, 1.) * smoothstep(.8, .99, c.z / sqrt(q)) * (.3 + .7 * max(-dot(n, c) / sqrt(q), 0.)) * 1.5 / (q * .35 + 3.);
    return sum;
}

vec3 wall(vec3 p, float side, out float shine) {
    float y = p.y, z = p.z + (side > 0. ? 1.9 : 0.);
    vec2 q = vec2(p.z, y) + side * 17.;
    float dirt = fbm(q * 1.4), fine = noise(q * 46.);
    shine = 0.;
    // Wallpaper with a pattern, wet from above, and torn off in places
    vec2 d = vec2(p.z / .36, y / .5); d.x += .5 * mod(floor(d.y), 2.);
    vec2 leaf = fract(d) - .5;
    float drawn = smoothstep(.06, .0, abs(length(leaf * vec2(1.5, 1.)) - .27 - .08 * cos(atan(leaf.y, leaf.x) * 4.)));
    vec3 c = mix(vec3(.33, .33, .23), vec3(.17, .17, .11), drawn * .75) * (.1 + 1.25 * dirt) * (.86 + .28 * fine);
    c *= mix(1., .28, smoothstep(.4, .72, fbm(vec2(p.z * 3.4, y * .3) + side)) * smoothstep(.9, 2.7, y));
    float torn = fbm(q * .8 + 4.3);
    c = mix(c, vec3(.44, .41, .35) * (.45 + .6 * fine), smoothstep(.60, .615, torn));
    c *= 1. - .7 * smoothstep(.03, .0, abs(torn - .6));
    // Boards below
    if (y < 1.) {
        float b = abs(fract(p.z / .17) - .5);
        c = vec3(.20, .125, .07) * (.5 + .9 * noise(vec2(p.z * 34., y * 2.4))) * (.5 + .8 * dirt) * mix(.25, 1., smoothstep(.5, .43, b));
        shine = .12;
    }
    if (abs(y - 1.03) < .045) c = vec3(.25, .15, .085) * (.6 + .5 * dirt) * (y > 1.05 ? 1.5 : 1.);
    if (y < .17) c = vec3(.13, .08, .045) * (y > .155 ? 1.6 : 1.);
    // Doors
    float k = floor(z / 4.2), x = (fract(z / 4.2) - .5) * 4.2, far = abs(x);
    if (far < .58 && y < 2.18) {
        c = vec3(.19, .115, .065) * (.6 + .6 * dirt);
        if (far < .47 && y < 2.07) {
            c = vec3(.15, .16, .12) * (.45 + .8 * dirt) * (.8 + .3 * fine);
            vec2 box = abs(vec2(far, y > 1. ? y - 1.55 : y - .52)) - vec2(.33, y > 1. ? .38 : .34);
            c *= 1. - .6 * smoothstep(.025, .0, abs(max(box.x, box.y)));
            c *= mix(.2, 1., smoothstep(.0, .03, min(.47 - far, 2.07 - y)));
            if (length(vec2(x + .39, y - 1.02)) < .035) { c = vec3(.6, .5, .3); shine = .5; }
            if (side < 0. && k == 1.) c = vec3(.002) + vec3(.03, .02, .01) * smoothstep(.3, .47, far); // this one is open, and there is no light in it
        }
    }
    // A hand went along the left wall
    if (side < 0.) {
        float along = smoothstep(2.9, 3.5, p.z) * smoothstep(12.5, 7., p.z), high = 1.42 - .035 * p.z + .05 * sin(p.z * 2.3);
        float smear = smoothstep(.17, .02, abs(y - high)) * smoothstep(.36, .52, fbm(vec2(p.z * .8, y * 24.)));
        float drop = noise(vec2(p.z * 26., 3.)), runs = smoothstep(.62, .8, drop) * step(y, high) * step(high - .75 * hash(vec2(floor(p.z * 26.), 1.)), y);
        float wet = clamp(max(smear, runs) * along, 0., 1.);
        c = mix(c, vec3(.17, .006, .004), wet * .94); shine = max(shine, wet * .4);
    }
    return c;
}

vec3 ground(vec3 p, out float wet) {
    float k = floor(p.x / .17), part = floor(p.z / 2.6 + hash(vec2(k, 2.)) * 5.);
    float worn = fbm(p.xz * vec2(1.6, .9));
    vec3 c = vec3(.24, .15, .085) * (.45 + .75 * hash(vec2(k, part))) * (.55 + .8 * noise(vec2(p.x * 60., p.z * 2.2))) * (.4 + worn);
    c *= mix(.2, 1., smoothstep(.0, .05, min(fract(p.x / .17), 1. - fract(p.x / .17))));
    if (abs(fract(p.z / 2.6 + hash(vec2(k, 2.)) * 5.) - .5) > .496) c *= .3;
    wet = .1 + .5 * smoothstep(.5, .66, fbm(p.xz * .8 + 2.));
    // Somebody was dragged to the end
    float way = .22 * sin(p.z * .55) + .1 * sin(p.z * 1.7) - .1;
    float drag = smoothstep(.34, .1, abs(p.x - way)) * smoothstep(.33, .56, fbm(vec2(p.x * 17., p.z * .7))) * smoothstep(1., 2.6, p.z);
    c = mix(c, vec3(.15, .005, .004), drag * .95);
    wet = max(wet, drag * .8);
    if (she > 0.) c *= mix(.15, 1., smoothstep(.1, .55, length((p.xz - vec2(0, she)) * vec2(1., .8)))); // her shadow
    return c;
}

/* Her: flat, and always turned to you. p is in metres, and her feet are at 0. dot: how big one point of the picture is there. */
float bar(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
vec4 nurse(vec2 p, float dot_, out float eyes) {
    float beat = floor(time * 9.), snap = step(.86, hash(vec2(beat, 7.))) * (hash(vec2(beat, 9.)) - .5);
    p.x += .012 * sin(time * 1.3) * p.y;
    vec3 c = vec3(0); float a = 0., s;
    #define OVER(shape, paint) s = smoothstep(dot_, -dot_, shape); c = mix(c, paint, s); a = max(a, s)
    vec3 skin = vec3(.25, .26, .22) * (.55 + .7 * fbm(p * 9.));
    OVER(min(bar(p, vec2(-.10, .02), vec2(-.07, .62), .036), bar(p, vec2(.12, .02), vec2(.065, .62), .036)), skin);
    OVER(min(bar(p, vec2(-.15, .015), vec2(-.09, .02), .03), bar(p, vec2(.18, .015), vec2(.12, .02), .03)), skin * .7);
    // The dress
    float w = p.y < 1. ? mix(.255, .135, smoothstep(.42, 1.02, p.y)) : mix(.125, .19, smoothstep(1., 1.34, p.y)) - .1 * smoothstep(1.34, 1.43, p.y);
    float dress = max(abs(p.x) - w, max(.43 + .05 * noise(vec2(p.x * 22., 1.)) - p.y, p.y - 1.43));
    vec3 cloth = vec3(.40, .40, .33) * (.4 + .7 * noise(vec2(p.x * 26., p.y * 2.))) * (1. - 2.2 * abs(p.x)) * (.5 + .7 * fbm(p * 6.));
    float blood = smoothstep(.5, .62, fbm(p * vec2(9., 5.) + 2.) + .24 * smoothstep(.3, .0, length((p - vec2(.03, .86)) * vec2(1.6, 1.))) + .14 * smoothstep(.62, .42, p.y) - .05);
    cloth = mix(cloth, vec3(.17, .01, .008), blood);
    OVER(dress, cloth);
    OVER(max(abs(p.y - 1.) - .02, abs(p.x) - .13), vec3(.06));
    // Arms that are too long
    float hang = .03 * sin(time * .9);
    vec2 l = vec2(-.232, .94), r = vec2(.222, .97), lh = vec2(-.262 + hang, .56), rh = vec2(.285 + hang, .6);
    OVER(min(bar(p, vec2(-.165, 1.33), l, .036), bar(p, vec2(.165, 1.33), r, .036)), cloth * (.45 + .5 * smoothstep(.0, .04, abs(p.x) - .19))); // sleeves
    OVER(min(bar(p, l, lh, .024), bar(p, r, rh, .024)), skin);
    for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; OVER(min(bar(p, lh, lh + vec2(f * .026, -.17 + abs(f) * .02), .0085), bar(p, rh, rh + vec2(f * .028, -.16 + abs(f) * .02), .0085)), skin * .8); }
    // The head hangs to one side
    float tilt = .42 + .05 * sin(time * .7) + snap * 1.5;
    vec2 h = p - vec2(0, 1.4); h = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * h / 1.16;
    float strand = noise(vec2(h.x * 90., h.y * 3.)), locks = noise(vec2(p.x * 70., 4.));
    vec3 hair = vec3(.022, .02, .02) * (.4 + 1.4 * strand);
    OVER(bar(h, vec2(0), vec2(0, .1), .04), skin * .8);
    OVER(length((h - vec2(0, .18)) * vec2(1.18, 1.)) - .15, hair);
    float low = flip > .5 ? -.02 : .42 + .16 * locks;
    vec2 g = vec2(mix(h.x, p.x - .07, smoothstep(.05, -.15, h.y)), h.y);
    OVER(max(abs(g.x) - .135 + .02 * locks, max(-h.y - low, h.y - .2)), hair);
    if (flip > .5) { OVER(max(abs(p.x - .06) - .13 + .03 * locks, max(1.55 - p.y, p.y - 2.05 - .2 * locks)), hair); }
    float gap = max(abs(h.x - .012 * sin(h.y * 40.)) - .062 + .03 * strand, length((h - vec2(0, .155)) * vec2(1., .72)) - .098);
    OVER(gap, skin * (1.35 - 5. * abs(h.x)) * (.7 + 3. * h.y));
    OVER(length((h - vec2(-.034, .185)) * vec2(1., .8)) - .023, vec3(.004));
    OVER(length((h - vec2(.036, .19)) * vec2(1., .8)) - .025, vec3(.004));
    OVER(length((h - vec2(.002, .092)) * vec2(1., .5)) - .017 - .004 * sin(time * 17.), vec3(.02, .002, .002));
    OVER(max(abs(h.x + .012 * sin(h.y * 21.) - .028) - .006, max(h.y - .3, -h.y)), hair); // wet hair over her face
    OVER(max(abs(h.x + .009 * sin(h.y * 33.) + .047) - .009, max(h.y - .3, -h.y)), hair);
    OVER(max(abs(h.x + .02 * sin(h.y * 13.) + .006) - .004, max(h.y - .3, -h.y - .02)), hair);
    OVER(max(abs(h.x) - .075 - .3 * (h.y - .325), abs(h.y - .322) - .032), vec3(.21, .2, .17) * (.5 + .7 * fbm(p * 14.)));
    OVER(min(max(abs(h.x) - .007, abs(h.y - .324) - .021), max(abs(h.x) - .021, abs(h.y - .324) - .007)), vec3(.4, .01, .01));
    float big = max(.0055, dot_ * .55);
    eyes = smoothstep(big * 2.2, big * .4, min(length(h - vec2(-.034, .183)), length(h - vec2(.036, .188))));
    return vec4(c, a);
}

/* What you see from a place in one direction. wet: how much the floor there mirrors. */
vec3 look(vec3 from, vec3 way, out vec3 at, out float wet) {
    vec3 side = sign(way), edge = vec3(side.x * WIDE, way.y > 0. ? HIGH : 0., FAR);
    vec3 far = (edge - from) / way;
    if (way.z <= 0.) far.z = 1e5;
    float t = min(far.x, min(far.y, far.z)), shine = 0.;
    at = from + way * t; wet = 0.;
    vec3 n, c, more = vec3(0);
    if (t == far.x) { n = vec3(-side.x, 0, 0); c = wall(at, side.x, shine); }
    else if (t == far.y && way.y < 0.) { n = vec3(0, 1, 0); c = ground(at, wet); }
    else if (t == far.y) {
        n = vec3(0, -1, 0);
        c = vec3(.27, .25, .2) * (.25 + 1.1 * fbm(at.xz * 1.2)) * mix(.35, 1., smoothstep(.0, .02, abs(fbm(at.xz * 1.5 + 9.) - .5)));
        float beam = abs(fract(at.z / 3.7 + .07) - .5) * 3.7;
        if (beam < .11) c = vec3(.12, .075, .04) * (.5 + .7 * noise(at.xz * vec2(3., 40.)));
        c *= mix(.4, 1., smoothstep(.11, .3, beam));
    } else {
        n = vec3(0, 0, -1);
        c = vec3(.2, .16, .1) * (.4 + .8 * fbm(at.xy * 2.));
        if (abs(at.x) < .86 && at.y < 2.12) {
            c = vec3(.12, .1, .07) * smoothstep(.0, .03, abs(at.x));
            float pane = length(vec2(abs(at.x) - .42, at.y - 1.55)) - .15;
            if (pane < 0.) more = vec3(.5, .04, .02) * (.6 + .4 * noise(at.xy * 9.));
        }
        if (abs(at.x) < .3 && abs(at.y - 2.36) < .09) more = vec3(1.6, .09, .04) * (.55 + .45 * step(.5, fract(at.x * 7.4 + .02)));
    }
    vec3 lit = light(at, n);
    c = c * lit * 3. + shine * lit * .1 + more;
    float haze = exp(-t * .042);
    c *= haze;
    // She stands between you and the end
    float z = abs(she), covers = 0.;
    if (she != 0. && way.z > 0.) {
        float to = (z - from.z) / way.z;
        if (to > 0. && to < t) {
            vec3 q = from + way * to; float eyes;
            vec2 p = vec2(q.x, flip > .5 ? HIGH - .02 - q.y : q.y);
            vec4 her = nurse(p, max(to / size.y * 1.15, .002), eyes);
            vec3 on = her.rgb * (light(q - vec3(0, 0, .3), normalize(vec3(0, .25, -1))) * 2.3 + .003);
            covers = her.a;
            c = mix(c, on * exp(-to * .042), covers);
            c += vec3(1.5, .1, .04) * eyes * (to > 12. ? .9 : .7);
        }
    }
    // The lamps, and the dust around them
    for (int i = 0; i < 7; i++) {
        vec3 b = bulb(i) - from; float to = dot(b, way);
        if (to < 0. || to > t + .3) continue;
        float d = length(b - way * to);
        c += lamp[i] * vec3(1., .84, .46) * (smoothstep(.095, .06, d) * 2.4 + .0085 / (d * d + .012)) * exp(-to * .05) * (bulb(i).z > z ? 1. - covers : 1.);
    }
    return c;
}

void main() {
    vec2 p = (gl_FragCoord.xy * 2. - size) / size.y;
    p += vec2(shift.x * size.x / size.y, -shift.y);
    float step_ = time * .8;
    vec3 from = vec3(.05 * sin(step_ * .7), 1.5 + .012 * sin(step_ * 1.9), .1 * sin(step_ * .3));
    float turn = .018 * sin(step_ * .53), nod = -.045 + .012 * sin(step_ * .91), roll = .012 * sin(step_ * .37);
    p = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p;
    vec3 way = normalize(vec3(p.x * .66 + turn, p.y * .66 + nod, 1.)), at, c = vec3(0); float wet, much = 1.;
    for (int i = 0; i < looks; i++) { // what you see, and then what the floor there mirrors
        c += look(from, way, at, wet) * much;
        if (wet <= 0.) break;
        vec2 rough = (vec2(noise(at.xz * 23.), noise(at.xz * 23. + 40.)) - .5) * .05;
        much = wet * (.12 + .88 * pow(1. - abs(way.y), 5.));
        from = at + vec3(0, .002, 0);
        way = reflect(way, normalize(vec3(rough.x, 1., rough.y)));
    }
    color = vec4(pow(1. - exp(-c * 1.5), vec3(.52)), 1.);
}`;

        const TAPE = `#version 300 es
precision highp float;
uniform sampler2D scene; uniform vec2 size; uniform float time, burst, band, snow, calm;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(float v, float s) { float i = floor(v), f = fract(v); return mix(hash(vec2(i, s)), hash(vec2(i + 1., s)), f * f * (3. - 2. * f)); }
const mat3 YIQ = mat3(.299, .596, .211, .587, -.274, -.523, .114, -.322, .312), RGB = mat3(1., 1., 1., .956, -.272, -1.106, .621, -.647, 1.703);
vec3 at(vec2 p) { return YIQ * texture(scene, clamp(p, 0.002, .998)).rgb; }
void main() {
    vec2 uv = gl_FragCoord.xy / size, m = uv - .5;
    uv = .5 + m * (1. + .09 * dot(m, m)) * .975;
    float y = 1. - uv.y, frame = floor(time * 25.), row = floor(uv.y * 240.), soft = calm > .5 ? .25 : 1.;
    // Every row starts a little too early or too late. In the stripe, at the bottom, and when the tape jumps, much more so.
    float stripe = band > -.9 ? smoothstep(.075, .0, abs(y - band)) : 0., foot = smoothstep(.965, 1., y);
    float slip = (hash(vec2(row, frame)) - .5) * .0016 + (noise(uv.y * 9., frame) - .5) * .0022;
    slip += stripe * ((noise(uv.y * 70., frame) - .5) * .07 + .012) * soft + foot * (.05 + .06 * hash(vec2(row, frame + 3.)));
    float slab = floor(uv.y * 11. + 3. * hash(vec2(frame, 1.))), lost = step(.52, hash(vec2(slab, frame)));
    slip += burst * (lost * (hash(vec2(slab, frame + 5.)) - .5) * .34 + (noise(uv.y * 40., frame) - .5) * .05);
    uv.x += slip * soft;
    uv.y = fract(uv.y + burst * burst * step(.72, hash(vec2(frame, 8.))) * .13);
    // Sharp grey, and colour that is smeared to the right
    float px = 1. / size.x;
    vec3 c = at(uv);
    c.x = c.x * 1.4 - .2 * (at(uv + vec2(px * 2.5, 0)).x + at(uv - vec2(px * 2.5, 0)).x);
    vec2 tint = vec2(0);
    for (int i = 0; i < 7; i++) tint += at(uv - vec2(float(i) * .0034 - .004 + burst * .02, .002)).yz;
    c.yz = tint / 7. * (1.35 + burst * lost);
    if (lost * burst * hash(vec2(slab, frame + 6.)) > .45) c.yz = c.zy * vec2(1., -1.); // here and there in the wrong colour
    vec3 rgb = RGB * c;
    // The two outer colours do not fit together any more
    rgb.r = mix(rgb.r, (RGB * at(uv + vec2(.0035 + .02 * burst, 0))).r, .5);
    rgb.b = mix(rgb.b, (RGB * at(uv - vec2(.0035 + .02 * burst, 0))).b, .5);
    // Noise, worn places, and snow
    float grain = hash(vec2(floor(gl_FragCoord.x / 2.5) + frame * 3.1, row + frame * 7.7)) - .5;
    rgb += grain * (.075 + .12 * stripe) * mix(.6, 1., soft);
    float worn = hash(vec2(row, frame * 1.7)), start = hash(vec2(row, frame + 11.)), tail = uv.x - start;
    rgb += step(.9975 - .16 * stripe - .5 * foot - .05 * burst, worn) * step(0., tail) * exp(-tail * 26.) * .8 * soft;
    rgb = mix(rgb, vec3(hash(vec2(floor(gl_FragCoord.x / 2.) + frame * 5.3, row + frame * 2.9))) * vec3(.62, .66, .7), max(snow, foot * .3));
    rgb *= .86 + .14 * sin(gl_FragCoord.y * 3.14159);
    rgb *= 1. - 1.7 * dot(m, m);
    color = vec4(rgb * vec3(.95, .98, .92) + vec3(.012, .015, .022), 1.);
}`;

        let gl, scene, tape, target, start, calm, size = null, told = {}, seen = 0; // seen: when the corridor was ready

        const build = (code) => {
            const program = gl.createProgram();
            for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }'], [gl.FRAGMENT_SHADER, code]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, text);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            }
            gl.linkProgram(program);
            const spots = {};
            return {
                program, spot: (name) => (spots[name] ??= gl.getUniformLocation(program, name)),
                ready() { // asking for the result stops everything until it is there, so first ask if it is
                    const aside = gl.getExtension('KHR_parallel_shader_compile');
                    if (aside && !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)) return false;
                    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join('\n') || gl.getProgramInfoLog(program));
                    return true;
                },
            };
        };

        /* Noise that repeats without a seam. Red: every dot by itself. Green: soft clouds, 32 of them side by side. */
        function dust() {
            const dots = Float32Array.from({ length: 65536 }, Math.random);
            const soft = (x, y, many) => { // many: how many clouds fit in the picture
                const [u, v] = [x * many / 256, y * many / 256];
                const [i, j] = [floor(u), floor(v)];
                const [f, g] = [u - i, v - j].map((k) => k * k * (3 - 2 * k));
                const dot = (a, b) => dots[(b % many) * 256 + (a % many)];
                return (dot(i, j) * (1 - f) + dot(i + 1, j) * f) * (1 - g) + (dot(i, j + 1) * (1 - f) + dot(i + 1, j + 1) * f) * g;
            };
            const data = new Uint8Array(65536 * 4);
            for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
                data[(y * 256 + x) * 4] = dots[y * 256 + x] * 255;
                data[(y * 256 + x) * 4 + 1] = (soft(x, y, 32) * 0.5 + soft(x, y, 64) * 0.25 + soft(x, y, 128) * 0.125 + dots[y * 256 + x] * 0.0625) * 255;
            }
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
            for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
        }

        /* A tape has few lines, so this is small, and the page makes it big */
        function fit() {
            const wide = min(max(told.width / told.height, 0.4), 2.6);
            const next = [Math.round(270 * wide), 270, Math.round(480 * wide), 480];
            if (size?.join() === next.join()) return;
            size = next;
            [gl.canvas.width, gl.canvas.height] = [size[2], size[3]];
            gl.bindTexture(gl.TEXTURE_2D, target.picture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
            gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.picture, 0);
        }

        function corridor(is, t) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
            gl.viewport(0, 0, size[0], size[1]);
            gl.useProgram(scene.program);
            gl.uniform2f(scene.spot('size'), size[0], size[1]);
            gl.uniform1i(scene.spot('dust'), 1);
            gl.uniform1i(scene.spot('looks'), 2);
            gl.uniform1f(scene.spot('time'), calm ? t * 0.5 : t);
            gl.uniform2f(scene.spot('shift'), told.shift, told.lift);
            gl.uniform1fv(scene.spot('lamp'), is.lamps);
            gl.uniform1f(scene.spot('she'), is.she);
            gl.uniform1f(scene.spot('flip'), is.she < 0 ? 1 : 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        let before = -1;
        function frame() {
            requestAnimationFrame(frame);
            const t = (now() - start) / 1000;
            const count = floor(t * 25);
            if (count === before || !told.width) return;
            fit();
            const is = story(t, { calm, dead: told.dead });
            if (!seen && scene.ready()) seen = t;
            if (!calm) is.snow = max(is.snow, seen ? clamp(1 - (t - seen) / 0.45) : 0.75); // the first corridor takes a second to get ready, and until then there is only snow on the tape
            if (seen) corridor(is, t);
            if (told.over && !calm) is.snow = 0.8; // the tape is out, and the menu comes
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, size[2], size[3]);
            gl.useProgram(tape.program);
            gl.uniform2f(tape.spot('size'), size[2], size[3]);
            for (const name of ['burst', 'band', 'snow']) gl.uniform1f(tape.spot(name), is[name]);
            gl.uniform1f(tape.spot('time'), t);
            gl.uniform1f(tape.spot('calm'), calm ? 1 : 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            before = count;
        }

        onmessage = ({ data }) => {
            if (!data.canvas) { told = data; return; }
            ({ start, calm } = data);
            gl = data.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
            if (!gl) throw new Error('No WebGL 2');
            data.canvas.addEventListener('webglcontextlost', () => { throw new Error('The graphics stopped'); }); // the page hears it, and takes the canvas away
            gl.activeTexture(gl.TEXTURE1);
            dust();
            gl.activeTexture(gl.TEXTURE0);
            [tape, scene] = [build(TAPE), build(SCENE)];
            target = { picture: gl.createTexture(), frame: gl.createFramebuffer() };
            requestAnimationFrame(frame);
        };
    }
})();
