/* Inside the clinic: what opens when somebody presses the nurse on the login page. login.js loads this file only then.
   Blender made the 360° pictures (design/login-scene/pov.py), and WebGL shows the part of them that you look at.
   When you start to walk, the same clinic is drawn live (walk.js), so that you can go wherever you want. */

const dialog = document.getElementById('inside');
const world = dialog.querySelector('.pov-world');
const canvas = world.querySelector('canvas');
const says = world.querySelector('.pov-says');
const bar = dialog.querySelector('.pov-places');
const skyButton = dialog.querySelector('.pov-sky');
const stick = dialog.querySelector('.pov-stick');
const ring = world.querySelector('.pov-ring');
const monitor = world.querySelector('.pov-monitor');
const page = document.querySelector('.auth'); // the login page behind the clinic. The monitor at the desk shows it.
const form = page.querySelector('.login');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SKIES = ['day', 'dusk', 'night'];
const RAD = Math.PI / 180;

/* Places in metres: x goes right, y goes into the clinic and z goes up. The eyes and the people stand where pov.py puts them.
   look: where you look first, as direction (0 is the sea, 90 is right) and height in degrees. tall is for phones held upright.
   people: x, y, the lowest and the highest point, what the button is called, and what they say.
   ways: where the round buttons are that take you to another place. */
const PLACES = {
    desk: {
        eye: [3.55, -0.52, 1.56], look: [2, -4], tall: [7, -5],
        people: {
            nurse: [3.98, 1.5, 0.95, 1.98, 'Talk to the nurse', 'Hello! Log in, and you can book a visit or see when I am in.'],
            student: [2.9, 0.92, 0.75, 1.76, 'Talk to the student at the desk', 'I booked my visit on MediQueue, so I know when to come.'],
            waiting: [0.58, 2.12, 0.4, 1.42, 'Talk to the student on the chair', 'My phone shows my queue number and how many are ahead of me.'],
            doctor: [6.2, -1.75, 0, 1.82, 'Talk to the doctor', 'Drink enough water, and get enough sleep!'],
        },
        ways: { chair: [1.17, 2.3, 0.62], nurse: [3.86, 1.12, 0.97] },
    },
    chair: {
        eye: [1.2, 2.22, 1.2], look: [113, -3], tall: [108, -5],
        people: {
            nurse: [3.98, 1.5, 0.3, 1.98, 'Talk to the nurse', 'Hello! It will be your turn soon.'],
            student: [2.84, 0.9, 0.3, 1.76, 'Talk to the student at the desk', 'One moment, please. I am telling the nurse how I feel.'],
            waiting: [0.6, 2.06, 0.75, 1.42, 'Talk to the student next to you', 'Hi, seatmate! I can see my queue number on my phone.'],
            doctor: [3.1, -3.4, 0, 1.82, 'Talk to the doctor', 'Drink enough water, and get enough sleep!'],
        },
        ways: { desk: [3.0, -0.75, 0.05], nurse: [3.62, 1.72, 0.35] },
    },
    nurse: {
        eye: [3.98, 1.44, 1.64], look: [-131, -8], tall: [-119, -8],
        people: {
            student: [2.84, 0.9, 0.8, 1.76, 'Talk to the student', 'Hello, Nurse! I have a visit today.'],
            waiting: [0.58, 2.12, 0.4, 1.42, 'Talk to the student on the chair', 'Is it my turn, Nurse?'],
            doctor: [5.45, -1.15, 0.3, 1.82, 'Talk to the doctor', 'Hello, Nurse! How many are waiting today?'],
            laptop: [4.36, 1.06, 0.96, 1.18, 'Look at the screen', 'This is the queue: who is next, and who is still waiting.'],
        },
        ways: { desk: [3.42, -0.35, 0.75], chair: [1.17, 2.3, 0.62] },
    },
};
// While you walk, people answer when you are near them
PLACES.walk = {
    near: 5,
    people: {
        nurse: [3.98, 1.5, 0.3, 1.98, 'Talk to the nurse', 'Hello! Log in, and you can book a visit or see when I am in.'],
        student: [2.9, 0.92, 0, 1.76, 'Talk to the student at the desk', 'I booked my visit on MediQueue, so I know when to come.'],
        waiting: [0.58, 2.12, 0.1, 1.42, 'Talk to the student on the chair', 'My phone shows my queue number and how many are ahead of me.'],
        doctor: [6.2, -1.75, 0, 1.82, 'Talk to the doctor', 'Drink enough water, and get enough sleep!'],
    },
    ways: { chair: [1.17, 2.3, 0.62] },
};
const CLOCK = [3.83, 2.952, 2.335]; // on the wall behind the nurse. Its hands are drawn here, because they show the real time.

/* The monitor at the desk shows the real login page: the clinic has an opening there, and the page lies behind it, as small and as
   slanted as the screen. The numbers come from clinic.py and inside.py. The lid of the laptop stands in front of a corner of it. */
const MONITOR = slanted([4.829, 0.829, 1.206], -4, -5, [0.303, 0.186]);
const LID = slanted([4.359, 0.842, 1.071], 176, -22, [0.17, 0.113]);
const FRAME = [[-0.32, 0.2], [0.32, 0.2], [0.32, -0.2], [-0.32, -0.2]].map(([x, y]) => onMonitor(x, y)); // its corners

/* A flat thing that is turned and then leans back, in degrees. half: half as wide and half as high as it is. */
function slanted(middle, turn, lean, half) {
    const [s, c, S, C] = [Math.sin(turn * RAD), Math.cos(turn * RAD), Math.sin(lean * RAD), Math.cos(lean * RAD)];
    return { middle, half, right: [c, s, 0], up: [s * S, -c * S, C], faces: [s * C, -c * C, -S] };
}

function onMonitor(x, y) {
    return MONITOR.middle.map((value, i) => value + MONITOR.right[i] * x + MONITOR.up[i] * y);
}


/* Drawing --------------------------------------------------------------------------------------------- */

const gl = canvas.getContext('webgl2'); // where it stays empty, you see the login page behind it
let program;
let at; // where each value of the shader goes

// For every pixel: the direction in which it looks, and the place of that direction in the 360° picture.
// The small moving pictures (up to 4) lie on top: spots says where, and frames which part of their file.
const VERTEX = `#version 300 es
    in vec2 point; out vec2 here;
    void main() { here = point; gl_Position = vec4(point, 0, 1); }`;
const FRAGMENT = `#version 300 es
    precision highp float;
    uniform sampler2D picture, life;
    uniform vec3 ahead, right, up, clock;
    uniform vec4 spots[4], frames[4], hands;
    uniform vec3 screen[3], lid[3]; // the middle from your eyes, half the width and half the height
    uniform vec2 sheet; // which part of the screen the login page needs
    uniform float pixel, fine, lit;
    in vec2 here; out vec4 colour;

    // How much of a pixel a flat thing covers. spot: where on it, from -1 to 1
    float covers(vec3 ray, vec3 thing[3], float corner, out vec2 spot) {
        vec3 faces = cross(thing[1], thing[2]);
        float far = dot(thing[0], faces) / dot(ray, faces);
        vec3 on = ray * far - thing[0];
        vec2 half_ = vec2(length(thing[1]), length(thing[2]));
        spot = vec2(dot(on, thing[1]), dot(on, thing[2])) / (half_ * half_);
        vec2 over = (abs(spot) - 1.) * half_ + corner;
        return far > 0. ? 1. - smoothstep(-fine * far, fine * far, length(max(over, 0.)) + min(max(over.x, over.y), 0.) - corner) : 0.;
    }

    float hand(vec2 spot, vec2 way, float from, float to, float half_) {
        return 1. - smoothstep(-pixel, pixel, distance(spot, way * clamp(dot(spot, way), from, to)) - half_);
    }
    void main() {
        vec3 ray = normalize(ahead + right * here.x + up * here.y);
        vec2 spot = vec2(atan(ray.x, ray.y) / 6.28318531 + .5, acos(ray.z) / 3.14159265);
        vec3 paint = textureLod(picture, spot, 0.).rgb;
        for (int i = 0; i < 4; i++) {
            vec2 part = (spot - spots[i].xy) / spots[i].zw;
            if (frames[i].z > 0. && part.x > 0. && part.y > 0. && part.x < 1. && part.y < 1.) paint = textureLod(life, frames[i].xy + part * frames[i].zw, 0.).rgb;
        }
        vec2 wall = ray.y > .01 ? (ray * clock.y / ray.y - clock).xz : vec2(9);
        if (dot(wall, wall) < .02) {
            paint = mix(paint, vec3(.133, .192, .373), max(hand(wall, hands.xy, -.016, .07, .0085), hand(wall, hands.zw, -.016, .115, .0055)));
            paint = mix(paint, vec3(.898, .22, .29), hand(wall, vec2(1, 0), 0., 0., .013));
        }
        float glass = 0., open = 0.;
        if (lit >= 0.) {
            vec2 on, other;
            glass = covers(ray, screen, .008, on);
            if (glass > 0.) glass *= 1. - covers(ray, lid, .01, other);
            open = all(lessThanEqual(abs(on), sheet)) ? glass * lit : 0.;
        }
        colour = vec4(paint * (1. - glass) + glass - open, 1. - open); // next to the page, and before it is there, the screen is white
    }`;

function setUp() {
    program = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'point');
    gl.linkProgram(program);
    gl.useProgram(program);
    at = new Proxy({}, { get: (known, name) => known[name] ??= gl.getUniformLocation(program, name) });

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle that covers everything
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(at.picture, 0);
    gl.uniform1i(at.life, 1);
    gl.viewport(0, 0, canvas.width, canvas.height);
}
if (gl) setUp();

function texture(image) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
    for (const [name, value] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.REPEAT], ['WRAP_T', gl.CLAMP_TO_EDGE]]) {
        gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
    }
    image.close();
    return made;
}


/* Pictures: each file is loaded once, and the last two places stay ready to draw ------------------------ */

const files = new Map();
const ready = new Map();
let parts; // pov.json: where the moving parts belong

function get(name, kind = 'blob') {
    if (!files.has(name)) {
        const file = fetch(`${dialog.dataset.pictures}/${name}?v=${dialog.dataset.version}`).then((answer) => {
            if (!answer.ok) throw new Error(`${name} did not load`);
            return answer[kind]();
        });
        files.set(name, file);
        file.catch(() => files.delete(name)); // so that another try can work
    }
    return files.get(name);
}

/* Phones and tablets get smaller pictures */
const isSmall = () => Math.min(innerWidth, innerHeight) < 500 || innerWidth <= 860 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 5120;

function filesOf(place, sky) {
    return [`pov-${place}-${sky}${isSmall() ? '-small' : ''}.webp`, `pov-${place}-${sky}-life.webp`];
}

async function prepare(place, sky) {
    const name = `${place}-${sky}`;
    if (!ready.has(name)) {
        const bitmap = (file) => get(file).then((blob) => createImageBitmap(blob));
        const [json, ...images] = await Promise.all([get('pov.json', 'json'), ...filesOf(place, sky).map(bitmap)]);
        parts = json;
        if (!ready.has(name)) ready.set(name, images.map(texture)); // unless another try was faster
    }
    const pictures = ready.get(name);
    ready.delete(name); // the newest goes to the end
    ready.set(name, pictures);
    forget(2);
    return pictures;
}

function forget(keep) {
    for (const name of [...ready.keys()].slice(0, Math.max(ready.size - keep, 0))) {
        ready.get(name).forEach((picture) => gl.deleteTexture(picture));
        ready.delete(name);
    }
}


/* Views: one place, seen in one direction. While you go somewhere there are two, and the new one fades in ------------ */

let views = [];
let sky;

function makeView(place, pictures) {
    const [turn, height] = PLACES[place][innerHeight > innerWidth ? 'tall' : 'look'].map((angle) => angle * RAD);
    const now = { turn, height, zoom: 1 };
    return { place, pictures, eye: PLACES[place].eye, seen: 1, now, goal: { ...now }, born: performance.now(), blinks: {} };
}

/* How much of the world fits between the middle and the top of the screen, one metre in front of you */
function lens() {
    const shape = canvas.width / canvas.height;
    return Math.min(Math.max(0.98 / shape, 0.47), 0.6 + 0.33 * Math.max(0, 1.25 - shape));
}

/* The directions of a view: ahead, right and up, and how much of the world fits on the screen */
function aim(view, time) {
    const sway = calm ? 0 : 1 - (flight?.share ?? 0); // nobody stands completely still
    const turn = view.now.turn + sway * 0.0045 * Math.sin(time / 2900);
    const height = view.now.height + sway * 0.003 * Math.sin(time / 2100);
    const [s, c, S, C] = [Math.sin(turn), Math.cos(turn), Math.sin(height), Math.cos(height)];
    view.ahead = [s * C, c * C, S];
    view.right = [c, -s, 0];
    view.up = [-s * S, -c * S, C];
    view.high = lens() * view.now.zoom;
    view.wide = view.high * canvas.width / canvas.height;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const from = (view, point) => point.map((value, i) => value - view.eye[i]);

/* Where a point of the clinic is on the screen, from -1 to 1. deep is how far it is in front of you. */
function project(view, point) {
    const way = from(view, point);
    const deep = dot(way, view.ahead);
    return { x: dot(way, view.right) / deep / view.wide, y: dot(way, view.up) / deep / view.high, deep };
}

/* Which small picture a moving part shows now, or -1 for none. The nurse waves when you come, and then every 9 seconds. */
function frameOf(name, view, time) {
    if (calm) return -1;
    if (name === 'wave') {
        const since = (time - view.born - 700) % 9000;
        if (since < 0 || since > 1920) return -1;
        const swing = (since / 640) % 1; // her hand goes left, right and back to the middle, three times
        return Math.round(4 - 4 * (swing < 0.25 ? swing * 4 : swing < 0.75 ? 2 - swing * 4 : swing * 4 - 4));
    }
    view.blinks[name] ??= time + 900 + Math.random() * 3000;
    if (time > view.blinks[name] + 140) view.blinks[name] = time + 2400 + Math.random() * 3600;
    return time > view.blinks[name] ? 0 : -1;
}

function draw(view, time, seen) {
    gl.useProgram(program);
    const spots = new Float32Array(16);
    const frames = new Float32Array(16);
    const [wide, high] = parts.size;
    const { life, parts: moving } = parts[view.place];
    Object.entries(moving).forEach(([name, { at: [x, y, w, h], from: start }], i) => {
        const frame = frameOf(name, view, time);
        if (frame < 0) return;
        // One pixel less on every side, so that no colour comes in from the next frame
        spots.set([(x + 1) / wide, (y + 1) / high, (w - 2) / wide, (h - 2) / high], i * 4);
        frames.set([(start + frame * w + 1) / life[0], 1 / life[1], (w - 2) / life[0], (h - 2) / life[1]], i * 4);
    });
    const date = new Date();
    const minute = (date.getMinutes() + date.getSeconds() / 60) * 6 * RAD;
    const hour = (date.getHours() % 12) * 30 * RAD + minute / 12;
    const clock = from(view, CLOCK);

    view.pictures.forEach((picture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, picture);
    });
    gl.uniform3fv(at.ahead, view.ahead);
    gl.uniform3fv(at.right, view.right.map((value) => value * view.wide));
    gl.uniform3fv(at.up, view.up.map((value) => value * view.high));
    gl.uniform4fv(at.spots, spots);
    gl.uniform4fv(at.frames, frames);
    gl.uniform3fv(at.clock, clock);
    gl.uniform4f(at.hands, Math.sin(hour), Math.cos(hour), Math.sin(minute), Math.cos(minute));
    gl.uniform1f(at.pixel, 1.4 * Math.hypot(...clock) * view.high / canvas.height); // the size of a pixel on the clock
    const flat = ({ middle, right, up, half }) => [...from(view, middle), ...right.map((value) => value * half[0]), ...up.map((value) => value * half[1])];
    gl.uniform3fv(at.screen, flat(MONITOR));
    gl.uniform3fv(at.lid, flat(LID));
    gl.uniform2fv(at.sheet, pageSize().map((value, i) => value / MONITOR.half[i]));
    gl.uniform1f(at.fine, view.high / canvas.height);
    gl.uniform1f(at.lit, facing(view) > 0 ? lit : -1);
    gl.blendColor(0, 0, 0, seen);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
}


/* The login page on the monitor ------------------------------------------------------------------------- */

let lit = 0; // the screen starts white, and then the page comes
let opened = 0; // since when you are inside

/* How straight you look at the screen: 1 is from the front, and below 0 you are behind it */
function facing(view) {
    const way = from(view, MONITOR.middle);
    return -dot(way, MONITOR.faces) / Math.hypot(...way);
}

/* Half as wide and half as high as the page is on the monitor, in metres. It has the shape of your window, and is as large as fits. */
function pageSize() {
    const shape = canvas.width / canvas.height;
    const wide = Math.min(MONITOR.half[0], MONITOR.half[1] * shape);
    return [wide, wide / shape];
}

/* Where the page is scrolled to when you arrive: on phones the form is below the picture */
const landing = () => Math.max(0, Math.min(form.offsetTop, page.offsetHeight - canvas.clientHeight));

/* Puts the page behind the opening. Without a monitor in view the browser does not need to draw it. */
function showPage(time, ms) {
    if (!dialog.classList.contains('is-in') || time < opened + 800) return; // the clinic is still opening over the page
    panel.classList.remove('is-entering');
    const view = views.findLast((one) => facing(one) > 0);
    const corners = view ? FRAME.map((corner) => project(view, corner)) : [];
    const outside = (side) => corners.every(side);
    const hidden = !view || corners.some(({ deep }) => deep < 0.05) || outside(({ x }) => x > 1) || outside(({ x }) => x < -1) || outside(({ y }) => y > 1) || outside(({ y }) => y < -1);
    const matrix = hidden ? '' : pageOn(view);
    page.style.visibility = hidden ? 'hidden' : '';
    if (hidden) return;
    page.style.transform = matrix;
    // Browsers skip pixels when they make something this small. A little blur first keeps the words and lines whole.
    const small = Math.abs(corners[0].y - corners[3].y) * pageSize()[1] / 0.4;
    const blur = Math.min(Math.max(0.33 * (1 / small - 1), 0), 6);
    page.style.filter = blur > 0.05 ? `blur(${blur.toFixed(1)}px)` : '';
    lit = calm ? 1 : Math.min(1, lit + ms / 600);
}

/* The matrix that makes the page as small and as slanted as the monitor. In a flight it ends as the page itself. */
function pageOn(view) {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const [wide, high] = pageSize();
    const each = 2 * wide / w; // a pixel of the page in metres
    const ways = [from(view, onMonitor(-wide, high)), MONITOR.right.map((value) => value * each), MONITOR.up.map((value) => value * -each)];
    const rows = ways.map((way) => {
        const deep = dot(way, view.ahead);
        return [(deep + dot(way, view.right) / view.wide) * w / 2, (deep - dot(way, view.up) / view.high) * h / 2, deep];
    });
    const middle = rows[0][2] + rows[1][2] * w / 2 + rows[2][2] * h / 2;
    const itself = [[0, 0, 1], [1, 0, 0], [0, 1, 0]];
    const blend = flight?.blend ?? 0;
    const [start, across, down] = rows.map((row, i) => row.map((value, j) => value / middle * (1 - blend) + itself[i][j] * blend));
    const top = start.map((value, i) => value - down[i] * landing());
    const [a, b, c] = [across, down, top].map(([x, y, deep]) => [x, y + scrollY * deep, 0, deep]);
    return `matrix3d(${[...a, ...b, 0, 0, 1, 0, ...c]})`;
}

/* The page is a normal page again */
function freePage() {
    lit = 0;
    page.style.transform = page.style.visibility = page.style.filter = page.style.willChange = '';
}


/* Every frame: come closer to the goal, draw, and move the buttons with the picture ---------------------- */

let frame = 0;
let last = 0;
let fine = 1; // how sharp the live clinic is. On a slow computer it goes down until walking is smooth.
let slowness = 0;

function step(time) {
    frame = requestAnimationFrame(step);
    if (!dialog.open) return;
    const live = views.find((view) => view.live);
    const ms = Math.min(time - last, 150); // slow computers walk just as fast
    if (live && views.length === 1 && document.visibilityState === 'visible') {
        slowness = Math.max(0, slowness + (time - last > 200 ? 0 : ms - 27));
        if (slowness > 500 && fine > 0.5) [fine, slowness] = [fine * 0.84, 0];
    }
    const density = Math.min(devicePixelRatio, 2) * (live ? fine : 1);
    const [wide, high] = [canvas.clientWidth, canvas.clientHeight].map((pixels) => Math.round(pixels * density));
    if (!wide || !high) return;
    if (canvas.width !== wide || canvas.height !== high) {
        [canvas.width, canvas.height] = [wide, high];
        gl.viewport(0, 0, wide, high);
    }
    const share = calm ? 1 : 1 - Math.exp(-ms / 85);
    last = time;
    if (flight) fly(ms);
    else if (live) move(live, ms);
    for (const view of views) {
        for (const key in view.now) view.now[key] += (view.goal[key] - view.now[key]) * share;
        aim(view, time);
    }
    showPage(time, ms);
    if (live) {
        clinic.live(ms, time, live.eye, calm);
        clinic.draw(live, time, you.who, { ...MONITOR, page: pageSize(), lit });
    } else {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.enable(gl.BLEND);
    views.filter((view) => !view.live).forEach((view) => {
        draw(view, time, live && view !== views.at(-1) ? 1 - live.seen : view.seen); // a picture that you walk away from fades out
    });
    moveButtons();
}

function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
}


/* The buttons on the people, and the round ones that take you to another place --------------------------- */

let buttons = [];
let speaker;
let quiet;

function makeButtons(place) {
    if (buttons.some(({ button }) => button === document.activeElement)) world.focus({ preventScroll: true });
    buttons.forEach(({ button }) => button.remove());
    dialog.classList.toggle('is-walking', place === 'walk');
    const { people, ways } = PLACES[place];
    buttons = [
        ...Object.entries(people).filter(([who]) => place !== 'walk' || who !== you.who).map(([who, [x, y, low, high, label, words]]) => {
            const button = Object.assign(document.createElement('button'), { type: 'button', className: 'pov-person' });
            button.setAttribute('aria-label', label);
            button.addEventListener('click', () => speak(who));
            return { button, who, words, low: [x, y, low], point: [x, y, high] };
        }),
        ...Object.entries(ways).map(([to, point]) => {
            const button = bar.querySelector(`[data-place="${to}"]`).cloneNode(true);
            button.className = 'pov-way';
            button.removeAttribute('aria-pressed');
            button.querySelector('span').textContent = button.dataset.go;
            button.addEventListener('click', () => go(to));
            return { button, point };
        }),
    ];
    says.before(...buttons.map(({ button }) => button));
}

function moveButtons() {
    const view = views.at(-1);
    const [halfWide, halfHigh] = [canvas.clientWidth / 2, canvas.clientHeight / 2];
    const place = ({ x, y }) => [(1 + x) * halfWide, (1 - y) * halfHigh];
    const seen = ({ x, y, deep }, high) => deep > 0.15 && Math.abs(x) < 1.2 && Math.abs(y) < high;
    const layer = ({ deep }) => Math.round(500 - deep * 10); // whoever is nearer gets the press

    for (const one of buttons) {
        if (view.live && one.who === 'doctor') { // he walks around
            const [x, y] = clinic.people.doctor.place;
            [one.low, one.point] = [[x, y, one.low[2]], [x, y, one.point[2]]];
        }
        const { button, who, low, point } = one;
        const top = project(view, point);
        const [dx, dy] = from(view, point);
        const near = !view.live || (Math.hypot(dx, dy) < PLACES.walk.near && (who === 'doctor' || view.eye[1] < 3)); // not through the wall
        const shown = near && seen(top, who ? 2 : 1.1);
        button.style.visibility = shown ? 'visible' : 'hidden';
        if (!shown) continue;
        let [x, y] = place(top);
        if (who) {
            const wide = Math.max(44, (0.56 / top.deep / view.wide) * halfWide);
            button.style.width = `${wide}px`;
            button.style.height = `${Math.max(44, place(project(view, low))[1] - y)}px`;
            button.style.zIndex = layer(top);
            x -= wide / 2;
        }
        button.style.translate = `${x}px ${y}px`;
    }

    // The monitor: only from the side of its screen, and while you walk only when it is near
    const corners = FRAME.map((corner) => project(view, corner));
    const near = !view.live || Math.hypot(...from(view, MONITOR.middle)) < PLACES.walk.near;
    const shown = near && facing(view) > 0.2 && corners.every(({ deep }) => deep > 0.15) && corners.some((corner) => seen(corner, 1));
    monitor.style.visibility = shown ? 'visible' : 'hidden';
    if (shown) {
        const spots = corners.map(place);
        const [left, top] = [0, 1].map((i) => Math.min(...spots.map((spot) => spot[i])));
        const [right, bottom] = [0, 1].map((i) => Math.max(...spots.map((spot) => spot[i])));
        monitor.style.width = `${right - left}px`;
        monitor.style.height = `${bottom - top}px`;
        monitor.style.translate = `${left}px ${top}px`;
        monitor.style.zIndex = layer(project(view, MONITOR.middle));
        monitor.style.setProperty('--shape', `polygon(${spots.map(([x, y]) => `${x - left}px ${y - top}px`)})`);
    }
    if (goal) {
        const { x, y, deep } = project(view, [...goal, clinic.ground(...goal)]);
        ring.style.visibility = deep > 0.2 ? 'visible' : 'hidden';
        ring.style.translate = `${(1 + x) * halfWide}px ${(1 - y) * halfHigh}px`;
        ring.style.scale = Math.min(0.5 / deep / view.high * halfHigh / 60, 3);
    }
    ring.classList.toggle('is-on', Boolean(goal));
    if (speaker) {
        const top = project(view, speaker.point);
        const [x, y] = place(top);
        const half = says.offsetWidth / 2;
        // The words stay on the screen, and under the buttons at the top. A phone held sideways has no room for that, so there they go between them.
        const between = halfHigh < 250 && halfWide - half > 135;
        const [left, right, highest] = between ? [190, 80, 12] : [12, 12, 76];
        const middle = Math.min(Math.max(x, half + left), halfWide * 2 - half - right);
        says.style.visibility = seen(top, 9) ? 'visible' : 'hidden';
        says.style.translate = `${middle - half}px ${Math.max(y - says.offsetHeight - 14, highest)}px`;
        says.style.setProperty('--tail', `${Math.min(Math.max(x - middle + half, 24), half * 2 - 24)}px`);
    }
}

/* Somebody says something for 7 seconds. Without a name everybody is quiet. */
function speak(who) {
    clearTimeout(quiet);
    speaker = buttons.find((one) => who && one.who === who);
    says.classList.toggle('is-on', Boolean(speaker));
    if (!speaker) return;
    says.textContent = speaker.words;
    quiet = setTimeout(speak, 7000);
}


/* Walking: walk.js draws the clinic live as soon as its files are there ------------------------------------- */

const HIGH = 1.6; // your eyes above the ground
const you = { who: '', spot: [0, 0], speed: [0, 0], high: HIGH, shift: [0, 0, 0], gone: 0, stuck: 0 };
const keys = new Set();
let fast = false;
let thumb = [0, 0]; // the stick on phones: to the right and ahead
let way = []; // the corners on the way to a spot that you pressed
let goal; // that spot
let met = new Set(); // who already said something
let clinic;
let coming; // the same while it loads
let script = dialog.dataset.walk;
const canWalk = Boolean(gl && window.DecompressionStream && window.OffscreenCanvas);
if (!canWalk) bar.querySelector('[data-place="walk"]').remove();

/* Loads the live clinic with the light of one sky. Returns what puts that light in place. */
async function prepareClinic(next) {
    coming ??= import(script).then(({ load }) => load(gl, get, isSmall())).catch((error) => {
        coming = null;
        script = `${dialog.dataset.walk}&again=${Date.now()}`; // a browser never asks twice for a script that did not load
        throw error;
    });
    const made = await coming;
    const put = made.sky === next ? () => {} : await made.prepare(next);
    return () => { put(); clinic = made; };
}

/* Does that while you look around, so that you can start to walk at once, and fly into the monitor */
function getReady() {
    const [mine, now] = [visit, sky];
    return prepareClinic(now).then((put) => { if (mine === visit && now === sky && !views[0]?.live) put(); }).catch(() => {}); // it tries again when you want to walk
}

function rest() {
    keys.clear();
    [way, goal, thumb] = [[], null, [0, 0]];
}

/* Stands up from where you are. to is the spot on the ground that you pressed, if you did. */
function walk(to) {
    return change(async (inside) => {
        const [view] = views;
        if (view.live) return;
        const put = await prepareClinic(sky);
        if (!inside()) return;
        put();
        speak();
        mark('walk');
        you.who = view.place === 'nurse' ? 'nurse' : ''; // then you walk around as the nurse, and do not meet her
        // The nearest free spot: a chair, for example, is not one
        const [x, y] = view.eye;
        you.spot = [x, y];
        for (let far = 0; clinic.room(...you.spot) < 0.3 && far < 2; far += 0.02) you.spot = [x + far * Math.sin(far * 120), y - far * Math.cos(far * 120)];
        you.high = clinic.ground(...you.spot) + HIGH;
        you.shift = [x - you.spot[0], y - you.spot[1], view.eye[2] - you.high];
        you.speed = [0, 0];
        met = new Set(view.place === 'desk' ? ['nurse', 'student'] : ['nurse', 'student', 'waiting']);
        makeButtons('walk');
        view.goal.zoom = 1;
        if (to) walkTo(to);
        await fadeIn({ place: 'walk', live: true, eye: [...view.eye], seen: 1, now: view.now, goal: view.goal }, 380, inside);
    });
}

function walkTo(spot) {
    way = clinic.route(you.spot, spot);
    goal = way.length ? spot : null;
    you.stuck = 0;
}

/* The spot on the ground under the pointer */
function under(event) {
    const view = views.at(-1);
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width * 2 - 1) * view.wide;
    const y = (1 - (event.clientY - box.top) / box.height * 2) * view.high;
    return clinic.pointed(view.eye, view.ahead.map((value, i) => value + view.right[i] * x + view.up[i] * y));
}

const nearer = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // the shortest way from one direction to another

function move(view, ms) {
    const held = (...names) => Number(names.some((name) => keys.has(name)));
    const turn = view.now.turn;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    let side = thumb[0] + held('KeyD') - held('KeyA');
    let ahead = thumb[1] + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    view.goal.turn += (held('ArrowRight') - held('ArrowLeft')) * ms * 0.0019;

    let wish = [0, 0];
    const strong = Math.hypot(side, ahead);
    if (strong > 0.08) {
        [way, goal] = [[], null];
        [side, ahead] = [side, ahead].map((value) => value / Math.max(strong, 1) * (fast ? 3.8 : 2));
        wish = [ahead * s + side * c, ahead * c - side * s];
    } else if (way.length) {
        const [dx, dy] = [way[0][0] - you.spot[0], way[0][1] - you.spot[1]];
        const far = Math.hypot(dx, dy);
        if (far < 0.12 || you.stuck > 700) {
            way.shift();
            if (!way.length) goal = null;
            if (you.stuck > 700) [way, goal] = [[], null];
        } else {
            const pace = way.length > 1 ? 2.2 : Math.min(2.2, 0.5 + far * 2);
            wish = [dx / far * pace, dy / far * pace];
            if (!fingers.size && far > 0.4) view.goal.turn += nearer(view.goal.turn, Math.atan2(dx, dy)) * (1 - Math.exp(-ms / 700));
        }
    }
    const share = 1 - Math.exp(-ms / 110);
    you.speed = you.speed.map((value, i) => value + (wish[i] - value) * share);
    const before = you.spot;
    if (Math.hypot(...you.speed) > 0.01) you.spot = clinic.walk(before, you.speed.map((value) => value * ms / 1000));
    const gone = Math.hypot(you.spot[0] - before[0], you.spot[1] - before[1]);
    you.stuck = way.length && gone < ms * 0.0003 ? you.stuck + ms : 0;
    you.gone += gone;
    if (you.gone > 2.5) dialog.classList.add('has-walked');
    you.high += (clinic.ground(...you.spot) + HIGH - you.high) * (1 - Math.exp(-ms / 120));
    you.shift = you.shift.map((value) => value * (calm ? 0 : Math.exp(-ms / 230)));
    const bob = calm ? 0 : 0.014 * Math.sin(you.gone * 8) * Math.min(1, Math.hypot(...you.speed) / 2);
    view.eye = [you.spot[0] + you.shift[0], you.spot[1] + you.shift[1], you.high + you.shift[2] + bob];

    // Whoever you come close to says something, once
    for (const { who, point } of buttons) {
        if (!who) continue;
        const far = Math.hypot(point[0] - you.spot[0], point[1] - you.spot[1]);
        if (far > 6) met.delete(who);
        else if (far < 1.7 && !met.has(who) && !speaker && you.spot[1] < 3) {
            met.add(who);
            speak(who);
        }
    }
}


/* Going from one place to another, and from one sky to the next ------------------------------------------ */

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, calm ? 0 : ms); });
let busy = false;
let lost; // the timer that takes away the words about a picture that did not load
let visit = 0; // counts how often you left

function mark(place) {
    for (const button of bar.children) button.setAttribute('aria-pressed', String(button.dataset.place === place));
}

/* Says that it is waiting or lost, in the middle of what you see: the clinic, or before that the picture on the login page */
function tell(name) {
    const box = (views.length ? dialog : panel).getBoundingClientRect();
    dialog.style.setProperty('--middle-x', `${box.left + box.width / 2}px`);
    dialog.style.setProperty('--middle-y', `${box.top + box.height / 2}px`);
    dialog.classList.add(name);
}

/* Does one thing at a time. When it takes long it says so, and when a picture does not load you stay where you are.
   work gets a function that tells if you are still inside. */
async function change(work) {
    if (busy) return;
    busy = true;
    clearTimeout(lost);
    dialog.classList.remove('is-lost');
    const mine = visit;
    const inside = () => mine === visit;
    const slow = setTimeout(tell, 600, 'is-waiting');
    try {
        await work(inside);
    } catch {
        if (inside()) {
            tell('is-lost');
            lost = setTimeout(() => dialog.classList.remove('is-lost'), 5000);
            views.forEach((view) => { view.goal.zoom = 1; });
            mark(views.at(-1)?.place);
        }
    }
    clearTimeout(slow);
    if (inside()) {
        dialog.classList.remove('is-waiting');
        busy = false;
    } else if (!dialog.open) forget(0);
}

/* The new view fades in over the old one */
async function fadeIn(view, ms, inside) {
    const began = performance.now();
    view.seen = 0;
    views.push(view);
    while (!calm && view.seen < 1 && inside()) {
        await new Promise(requestAnimationFrame);
        view.seen = Math.min(1, (performance.now() - began) / ms);
    }
    view.seen = 1;
    if (inside()) views = [view];
}

function go(to) {
    if (to === 'walk') return walk();
    return change(async (inside) => {
        const [view] = views;
        if (view.place === to) return;
        mark(to);
        speak();
        rest();
        // Turn to where you go, on the shortest way, and step forward
        const way = from(view, PLACES[to].eye);
        const turn = Math.atan2(way[0], way[1]) - view.now.turn;
        view.goal = { turn: view.now.turn + Math.atan2(Math.sin(turn), Math.cos(turn)), height: -0.05, zoom: 0.62 };
        const [pictures] = await Promise.all([prepare(to, sky), pause(420)]);
        if (!inside()) return;
        const next = makeView(to, pictures);
        next.now.zoom = calm ? 1 : 1.3;
        makeButtons(to);
        await fadeIn(next, 420, inside);
        if (to === 'nurse' && inside()) speak('student');
    });
}

/* Into the monitor: you fly to the login page on it until it fills the window, and then it is the page itself */
let flight;
const FLIGHT = 1400; // ms

async function logIn() {
    if (busy || !views.length) return;
    busy = true; // until the clinic is closed
    const mine = visit;
    speak();
    rest();
    world.focus({ preventScroll: true });
    dialog.classList.add('is-through', 'has-looked', 'has-walked'); // no more tips on how to move
    await pause(Math.max(0, opened + 900 - performance.now())); // the page is not on the monitor before that
    if (mine !== visit) return;

    let [view] = views;
    if (!view.live && clinic && clinic.sky === sky) { // you cannot fly through a picture, so the live clinic takes over
        you.who = '';
        view = { place: 'walk', live: true, eye: view.eye, seen: 0, now: view.now, goal: view.goal };
        views.push(view);
    }
    page.style.willChange = 'transform'; // drawn once in full size, so that every step of the flight is quick
    await new Promise((arrive) => { flight = { view, eye: view.eye, from: { ...view.now }, time: 0, share: 0, blend: 0, arrive }; });

    const top = landing();
    dialog.close();
    freePage();
    scrollTo(0, top);
    form.querySelector('h1').focus({ preventScroll: true }); // the next Tab is the first way to log in
}

function fly(ms) {
    const smooth = (from, to) => { const t = Math.min(Math.max((flight.time - from) / (to - from), 0), 1); return t * t * t * (t * (t * 6 - 15) + 10); };
    flight.time = calm ? 1 : Math.min(1, flight.time + Math.min(ms, 50) / FLIGHT); // a slow moment does not make you jump
    const { view, eye, from: begin } = flight;
    const share = flight.share = smooth(0, 1);
    const close = pageSize()[1] / lens(); // from here the page is exactly as large as the window
    const far = Math.max(Math.hypot(...from({ eye }, MONITOR.middle)), close * 1.01);

    // It grows evenly: every moment by the same factor, and not by the same distance
    if (view.live) {
        const left = (far * (close / far) ** share - close) / (far - close);
        view.eye = eye.map((value, i) => { const end = MONITOR.middle[i] + MONITOR.faces[i] * close; return end + (value - end) * left; });
        view.now.zoom = begin.zoom ** (1 - share);
        view.seen = calm ? 1 : Math.min(1, flight.time / 0.28);
        if (view.seen === 1) views = [view];
        flight.blend = smooth(0.7, 1);
        canvas.style.opacity = 1 - smooth(0.88, 1); // the laptop would still cover a few pixels at the edge
    } else { // the live clinic did not load: the picture gets bigger, and goes away while the page takes its own shape
        view.now.zoom = begin.zoom * (close / far / begin.zoom) ** share;
        flight.blend = smooth(0.5, 1);
        view.seen = 1 - smooth(0.4, 0.9);
    }
    const [x, y, z] = from(view, MONITOR.middle);
    const turned = smooth(0, 0.65);
    view.now.turn = begin.turn + nearer(begin.turn, Math.atan2(x, y)) * turned;
    view.now.height = begin.height + (Math.atan2(z, Math.hypot(x, y)) - begin.height) * turned;
    Object.assign(view.goal, view.now);
    if (flight.time === 1) flight.arrive();
}

function nextSky() {
    return change(async (inside) => {
        const next = SKIES[(SKIES.indexOf(sky) + 1) % SKIES.length];
        const [view] = views;
        if (view.live) {
            const put = await prepareClinic(next);
            canvas.style.opacity = 0;
            await pause(240);
            if (!inside()) return;
            put();
            showSky(next);
            tellPage(next);
            canvas.style.opacity = 1;
            return;
        }
        const pictures = await prepare(view.place, next);
        if (!inside()) return;
        showSky(next);
        tellPage(next); // so that the login page has the same sky when you come back
        await fadeIn({ ...view, pictures }, 700, inside); // it shares its direction with the old view
        if (clinic) getReady();
    });
}

function showSky(next) {
    sky = next;
    dialog.dataset.sky = sky;
    skyButton.querySelector('img').src = `${dialog.dataset.pictures}/orb-${sky}.webp?v=${dialog.dataset.version}`;
}


/* Looking around: drag, keys, and the wheel or two fingers to come closer. Walking: keys, the stick, or a press on the ground. ---- */

const fingers = new Map();
let dragged = 0;
let speed = [0, 0];

/* x and y are pixels: the picture moves with your finger */
function turnBy(x, y) {
    const { goal, high } = views.at(-1);
    const each = 2 * high / canvas.clientHeight;
    goal.turn -= x * each / Math.max(0.5, Math.cos(goal.height));
    goal.height = Math.min(Math.max(goal.height + y * each, -75 * RAD), 75 * RAD);
}

function zoomBy(factor) {
    const { goal } = views.at(-1);
    goal.zoom = Math.min(Math.max(goal.zoom * factor, 0.45), 1.35);
}

world.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    if (!fingers.size) dragged = 0;
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    speed = [0, 0];
});

world.addEventListener('pointermove', (event) => {
    const start = fingers.get(event.pointerId);
    if (!start || !views.length) return;
    const [x, y] = [event.clientX - start[0], event.clientY - start[1]];
    if (dragged < 5) {
        dragged = Math.hypot(x, y);
        if (dragged < 5) return; // still a press
        world.setPointerCapture(event.pointerId);
        dialog.classList.add('has-looked');
    }
    const apart = () => { const [a, b] = [...fingers.values()]; return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); };
    const before = fingers.size === 2 && apart();
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    if (before) zoomBy(before / apart());
    turnBy(x / fingers.size, y / fingers.size);
    speed = [speed[0] * 0.7 + x * 0.3, speed[1] * 0.7 + y * 0.3];
});

for (const name of ['pointerup', 'pointercancel']) {
    world.addEventListener(name, (event) => {
        if (fingers.delete(event.pointerId) && !fingers.size && dragged >= 5 && !calm && views.length) turnBy(speed[0] * 9, speed[1] * 5); // rolls on a little
    });
}

world.addEventListener('click', (event) => {
    if (dragged >= 5 && event.detail) event.stopPropagation(); // the end of a drag, not a press. The keyboard has detail 0.
    else if (event.target === canvas && views.length) {
        speak();
        const spot = clinic && clinic.sky === sky && !busy && under(event);
        if (spot) views[0].live ? walkTo(spot) : walk(spot);
    }
}, true);

world.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (views.length) zoomBy(Math.exp(event.deltaY * 0.0012));
}, { passive: false });

dialog.addEventListener('keydown', (event) => {
    if (!views.length || event.ctrlKey || event.metaKey || event.altKey) return;
    fast = event.shiftKey;
    const { live } = views.at(-1);
    if (canWalk && (/^Key[WASD]$|^Arrow(Up|Down)$/.test(event.code) || (live && /^Arrow/.test(event.code)))) {
        event.preventDefault();
        keys.add(event.code);
        if (!live) walk();
        return;
    }
    const far = canvas.clientHeight * 0.16;
    const act = {
        ArrowLeft: () => turnBy(far, 0), ArrowRight: () => turnBy(-far, 0), ArrowUp: () => turnBy(0, far), ArrowDown: () => turnBy(0, -far),
        PageUp: () => turnBy(0, far), PageDown: () => turnBy(0, -far),
        '+': () => zoomBy(0.85), '=': () => zoomBy(0.85), '-': () => zoomBy(1.18),
    }[event.key];
    if (!act) return;
    event.preventDefault();
    dialog.classList.add('has-looked');
    act();
});
addEventListener('keyup', (event) => {
    keys.delete(event.code);
    fast = event.shiftKey;
});
addEventListener('blur', () => keys.clear());

/* The stick for your thumb */
function push(event) {
    const box = stick.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];
    const long = Math.max(1, Math.hypot(x, y) / (box.width * 0.34));
    thumb = [x / long / (box.width * 0.34), -y / long / (box.width * 0.34)];
    fast = false;
    stick.firstElementChild.style.translate = `${x / long}px ${y / long}px`;
}
stick.addEventListener('pointerdown', (event) => {
    stick.setPointerCapture(event.pointerId);
    push(event);
});
stick.addEventListener('pointermove', (event) => { if (stick.hasPointerCapture(event.pointerId)) push(event); });
stick.addEventListener('lostpointercapture', () => {
    thumb = [0, 0];
    stick.firstElementChild.style.translate = '';
});


/* Coming in and going out -------------------------------------------------------------------------------- */

let panel; // the picture on the login page, where you come from
let tellPage;

/* Where the panel is on the screen: the clinic opens from there, and closes to there */
function measure() {
    const box = panel.getBoundingClientRect();
    dialog.style.setProperty('--from', `${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px`);
}

/* Opens the clinic. login.js already zooms in on the nurse. changeSky is called when you pick another sky here. */
export async function open(side, changeSky) {
    if (!gl || gl.isContextLost()) throw new Error('This browser cannot draw it');
    panel = side;
    tellPage = changeSky;
    showSky(panel.dataset.sky);
    measure();
    dialog.classList.remove('has-looked', 'has-walked');
    you.gone = 0;
    dialog.showModal();
    world.focus({ preventScroll: true });

    const mine = visit;
    await change(async (inside) => {
        const [pictures] = await Promise.all([prepare('desk', sky), pause(800)]);
        if (!inside()) return;
        const view = makeView('desk', pictures);
        if (!calm) Object.assign(view.now, { turn: 12 * RAD, height: 3 * RAD, zoom: 0.42 }); // from her face you step back
        views = [view];
        mark('desk');
        makeButtons('desk');
        frame ||= requestAnimationFrame(step);
        dialog.classList.add('is-in');
        opened = performance.now();
    });
    if (mine !== visit) return;
    if (!views.length) { // it did not load: time to read that, and back to the page
        await new Promise((resolve) => { setTimeout(resolve, 3000); });
        if (mine === visit) dialog.close();
        return;
    }
    await pause(900);
    if (mine !== visit) return;
    if (views[0].place === 'desk') speak('nurse');
    // Get the other places while you look around, but not on a connection that should save data
    if (navigator.connection?.saveData) return;
    if (canWalk) await getReady();
    ['chair', 'nurse'].flatMap((place) => filesOf(place, sky)).forEach((file) => get(file).catch(() => {}));
}

async function leave() {
    if (dialog.classList.contains('is-through')) return; // on your way to the page already
    const mine = visit;
    if (dialog.classList.contains('is-in')) {
        freePage();
        measure();
        speak();
        views.at(-1).goal.zoom = 0.6;
        dialog.classList.remove('is-in');
        panel.classList.remove('is-entering');
        await pause(560);
    }
    if (mine === visit) dialog.close();
}

dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    leave();
});

dialog.addEventListener('close', () => {
    visit++;
    busy = false;
    flight = null;
    stop();
    freePage();
    speak();
    dialog.classList.remove('is-in', 'is-waiting', 'is-lost', 'is-walking', 'is-through');
    canvas.style.opacity = '';
    monitor.style.visibility = '';
    rest();
    panel.classList.remove('is-entering');
    views = [];
    fingers.clear();
    forget(0);
});

// The graphics chip can lose everything, for example when a phone was asleep. Then you are back on the page, and can come in again.
canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    ready.clear();
    [clinic, coming] = [];
    if (dialog.open) dialog.close();
});
canvas.addEventListener('webglcontextrestored', setUp);

dialog.querySelector('.pov-leave').addEventListener('click', leave);
skyButton.addEventListener('click', nextSky);
monitor.addEventListener('click', logIn);
bar.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) go(button.dataset.place);
});
