/* Inside the clinic: what opens when somebody presses the nurse on the login page. login.js loads this file only then.
   Blender made the 360° pictures (design/login-scene/pov.py), and WebGL shows the part of them that you look at.
   When you start to walk, the same clinic is drawn live (walk.js), so that you can go wherever you want, also into the storage room
   with the medicines (store.js). What you hear comes from sound.js. */

const dialog = document.getElementById('inside');
const world = dialog.querySelector('.pov-world');
const canvas = world.querySelector('canvas');
const says = world.querySelector('.pov-says');
const bar = dialog.querySelector('.pov-places');
const skyButton = dialog.querySelector('.pov-sky');
const stick = dialog.querySelector('.pov-stick');
const crouchButton = dialog.querySelector('.pov-crouch');
const ring = world.querySelector('.pov-ring');
const monitor = world.querySelector('.pov-monitor');
const soundButton = dialog.querySelector('.pov-sound');
const card = dialog.querySelector('.pov-card'); // what you read about the medicine in your hands
const shelfNote = dialog.querySelector('.pov-shelves');
const page = document.querySelector('.auth'); // the login page behind the clinic. The monitor at the desk shows it.
const form = page.querySelector('.login');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SKIES = ['day', 'dusk', 'night'];
const RAD = Math.PI / 180;
const sound = await import(dialog.dataset.sound).catch(() => null); // without it the clinic is only quiet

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
        ways: { paper: [5.86, 0.82, 1.17], chair: [1.17, 2.3, 0.62], nurse: [3.86, 1.12, 0.97] },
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
        ways: { paper: [5.86, 0.82, 1.17], desk: [3.42, -0.35, 0.75], chair: [1.17, 2.3, 0.62], store: [9.36, 2.1, 1.2] },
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
    ways: { paper: [5.86, 0.82, 1.17], chair: [1.17, 2.3, 0.62], store: [9.36, 2.1, 1.2], out: [9.5, 2.1, 1.2], school: [5.5, -161.65, 1.55], drawer: [0, 0, 0], book: [0, 0, 0], seat: [0, 0, 0] }, // the last three go where these things are
};

/* Who is logged in comes from the dashboard, to play the horror game (campus.blade.php). They start before the gate of the college, in the
   middle of the road that ends at the door of the game. The student at the gate who looks at them says so (GROUPS in town.js puts him there). */
const { home } = dialog.dataset;
const START = { spot: [5.5, -2], look: [180, 7] };
const PASSED = -12.5; // here you are next to the student, and know the way
const THROWN = { spot: [5.5, -150.3], look: [180, 0] }; // whoever turned around in there lands before the door, out of its light
if (home) {
    PLACES.walk.people.guide = [2, -12.07, -0.12, 1.72, 'Ask the student at the gate', 'The horror game? Just go straight!'];
    for (const { people } of [PLACES.desk, PLACES.walk]) people.nurse[5] = 'Hello! On your dashboard you can book a visit or see when I am in.';
}

const CLOCK = [3.83, 2.952, 2.335]; // on the wall behind the nurse. Its hands are drawn here, because they show the real time.

/* The monitor at the desk shows the real login page: the clinic has an opening there, and the page lies behind it, as small and as
   slanted as the screen. The numbers come from clinic.py and inside.py. The lid of the laptop stands in front of a corner of it. */
const MONITOR = slanted([4.829, 0.829, 1.206], -4, -5, [0.303, 0.186]);
const LID = slanted([4.359, 0.842, 1.071], 176, -22, [0.17, 0.113]);
const FRAME = [[-0.32, 0.2], [0.32, 0.2], [0.32, -0.2], [-0.32, -0.2]].map(([x, y]) => onMonitor(x, y)); // its corners

/* The top one of the papers on the desk, and the cup with the pens. half: half as wide and half as high as it is. */
const PAPER = { middle: [5.86, 0.82, 0.9615], turn: 20 * RAD, half: [0.105, 0.1485] };
const CUP = [5.42, 0.86];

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

/* What hangs on the walls: the photo of the team behind the nurse, and outside the logo of the college. They are drawn here and not by
   Blender, so you can change a picture without rendering anything. middle: in metres. light: how bright they are under each sky.
   names: the tags over the heads, and where the middle of their lower edge is, in pixels of the photo. */
const WALL = {
    photo: { file: 'photo.webp', names: { ALCOS: [150, 502], POLINAR: [424, 662], HIYAS: [564, 472], FAUSTORILLA: [609, 708], DIOLA: [727, 526], ABINGKE: [860, 452] }, middle: [4.06, 2.955, 1.5], light: { day: [0.97, 0.98, 1], dusk: [0.93, 0.87, 0.88], night: [0.88, 0.87, 0.9] } },
    logo: { file: '../llcc.webp', middle: [11.0, -0.085, 1.4], light: { day: [1, 1, 1], dusk: [0.95, 0.9, 0.92], night: [0.9, 0.9, 0.95] }, halo: { day: 0, dusk: 0.3, night: 0.5 } },
    crest: { file: 'crest.webp', light: { day: [1, 1, 1], dusk: [0.9, 0.84, 0.86], night: [0.82, 0.8, 0.84] } }, // on the gate of the college and on EDUC, only while you walk. campus.py says where, and crest.py cuts it out of the logo.
};

/* The wind. The trees move with it (walk.js) and you hear it (sound.js), so both always fit together. It comes from the sea, and its gusts
   cross the garden: a tree that stands further away gets each of them later. way: where it blows. pace: metres a second.
   waves: gusts of different lengths on top of each other: how strong, how fast, and when they begin. */
const WIND = { way: [0.42, -0.9075], pace: 9, waves: [[0.5, 0.47, 0], [0.32, 0.83, 1.3], [0.22, 1.57, 4.1], [0.12, 2.9, 0.7]] };
const seconds = (time) => (time / 1000) % 10000; // more would be too long for the numbers of a graphics chip

/* How strong the wind is at a place, from 0 to 1. The shader of the plants in walk.js counts the same. */
WIND.at = (x, y, now) => {
    const when = now - (x * WIND.way[0] + y * WIND.way[1]) / WIND.pace;
    return (0.5 + 0.43 * WIND.waves.reduce((sum, [strong, fast, begin]) => sum + strong * Math.sin(fast * when + begin), 0)) ** 1.6;
};

/* The photo in its frame. p: metres from its middle. size: how large a pixel is there. alpha is also the shadow on the wall. */
const FRAMED = `
    const vec2 HALF = vec2(.375, .5); const float PAPER = .032, WOOD = .05;
    float shadow(vec2 p) {
        vec2 over = abs(p + vec2(0, .024)) - HALF - PAPER - WOOD;
        return .45 * (1. - smoothstep(-.012, .065, length(max(over, 0.)) + min(max(over.x, over.y), 0.)));
    }
    vec4 framed(sampler2D photo, vec2 p, float size, vec3 shade) {
        vec2 away = abs(p) - HALF; float over = max(away.x, away.y), wood = (over - PAPER) / WOOD;
        vec3 seen = textureLod(photo, vec2(p.x, -p.y) / HALF * .5 + .5, max(log2(size * 1280.) - .35, 0.)).rgb;
        seen = mix(seen, vec3(.96, .95, .92) * (1. - .22 * smoothstep(.55, 1., over / PAPER)), smoothstep(-size, size, over));
        float side = away.x > away.y ? (p.x > 0. ? .8 : 1.1) : (p.y > 0. ? 1.3 : .68); // the light comes from above
        vec3 bar = mix(vec3(.95, .76, .40) * mix(1., side, .6), vec3(.42, .235, .12) * side * (.8 + .55 * smoothstep(.2, .5, wood) * (1. - smoothstep(.62, 1., wood))), smoothstep(.17, .23, wood));
        bar *= .94 + .12 * sin((away.x > away.y ? p.x : p.y) * 900. + 2.5 * sin((away.x > away.y ? p.y : p.x) * 21.));
        seen = mix(seen, bar, smoothstep(-size, size, over - PAPER)) * shade;
        float cover = 1. - smoothstep(-size, size, over - PAPER - WOOD);
        return vec4(seen * cover, cover + shadow(p) * (1. - cover));
    }`;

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
    uniform sampler2D ink; uniform vec3 desk; uniform vec4 lies; uniform float inked; // the paper on the desk: its middle from your eyes, how it is turned, and half its size
    uniform sampler2D photo; uniform vec3 hangs, shade; uniform float hung; // the photo on the wall: its middle from your eyes, and if it is there (2: somebody stands before it)
    in vec2 here; out vec4 colour;
    ${FRAMED}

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
    vec3 look(vec2 spot) { // the picture, with whoever moves in it
        vec3 paint = textureLod(picture, spot, 0.).rgb;
        for (int i = 0; i < 4; i++) {
            vec2 part = (spot - spots[i].xy) / spots[i].zw;
            if (frames[i].z > 0. && part.x > 0. && part.y > 0. && part.x < 1. && part.y < 1.) paint = textureLod(life, frames[i].xy + part * frames[i].zw, 0.).rgb;
        }
        return paint;
    }
    float isWall(vec3 paint) { // only the wall is as blue as this
        return smoothstep(.16, .26, paint.b - paint.r) * smoothstep(.05, .11, paint.b - paint.g) * smoothstep(.4, .5, paint.b);
    }
    void main() {
        vec3 ray = normalize(ahead + right * here.x + up * here.y);
        vec2 spot = vec2(atan(ray.x, ray.y) / 6.28318531 + .5, acos(ray.z) / 3.14159265);
        vec3 paint = look(spot);
        if (hung > 0. && ray.y > .01) {
            float far = hangs.y / ray.y; vec2 p = (ray * far - hangs).xz;
            if (abs(p.x) < .56 && abs(p.y) < .7) {
                float free = 1.;
                if (hung > 1.5) { // whoever stands before the wall stays in front of the photo, without the blue line that the wall leaves around them
                    vec2 pixel = 2. / vec2(textureSize(picture, 0));
                    free = isWall(paint);
                    for (int i = 0; i < 8; i++) free = max(free, isWall(look(spot + pixel * vec2(cos(float(i) * .7854), sin(float(i) * .7854)))));
                }
                vec4 over = framed(photo, p, fine * far / max(ray.y, .35), shade);
                paint = mix(paint, over.rgb + paint * (1. - over.a), free);
            }
        }
        if (inked > 0. && ray.z < -.01) { // what you wrote on the paper on the desk
            vec2 p = ray.xy * (desk.z / ray.z) - desk.xy;
            p = vec2(p.x * lies.x + p.y * lies.y, p.y * lies.x - p.x * lies.y) / lies.zw;
            if (abs(p.x) < 1. && abs(p.y) < 1.) { vec4 over = texture(ink, vec2(.5, -.5) * p + .5); paint *= 1. - over.a + over.rgb; }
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

let pictures = {}; // what hangs on the walls, when it is there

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
    gl.uniform1i(at.photo, 8);
    gl.uniform1i(at.ink, 13);
    pictures = {};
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


/* The name tags look like the ones over the players in Minecraft. A letter is 7 rows of 5 dots, and each sign here is one row: its dots
   are a number with base 32, so v is all five and h only the first and the last. That way there is no font to load. */
const LETTERS = {
    A: 'ehvhhhh', B: 'uhuhhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgsgggv', F: 'vgsgggg', G: 'fgjhhhe', H: 'hhvhhhh', I: 's88888s',
    J: '11111he', K: 'hisihhh', L: 'ggggggv', M: 'hrlhhhh', N: 'hpljhhh', O: 'ehhhhhe', P: 'uhugggg', Q: 'ehhhhid', R: 'uhuhhhh',
    S: 'fge11he', T: 'v444444', U: 'hhhhhhe', V: 'hhhhaa4', W: 'hhhhlrh', X: 'ha4ahhh', Y: 'ha44444', Z: 'v1248gv',
};
const DOT = 4; // how many pixels of the photo a dot is wide

/* The photo with a name tag over every head */
function withNames(photo, names) {
    const paper = Object.assign(document.createElement('canvas'), { width: photo.width, height: photo.height });
    const pen = paper.getContext('2d');
    pen.drawImage(photo, 0, 0);
    photo.close();
    for (const [name, [x, y]] of Object.entries(names)) {
        const dots = [];
        let wide = 0;
        for (const letter of name) {
            [...LETTERS[letter] ?? ''].forEach((row, down) => {
                for (let i = 0; i < 5; i++) if (parseInt(row, 32) & (16 >> i)) dots.push([wide + i, down]);
            });
            wide += letter === 'I' || letter === ' ' ? 4 : 6;
        }
        const [left, top] = [Math.round(x - (wide + 2) * DOT / 2), y - 10 * DOT];
        const put = (colour, by) => {
            pen.fillStyle = colour;
            for (const [right, down] of dots) pen.fillRect(left + (right + by) * DOT, top + (down + by) * DOT, DOT, DOT);
        };
        pen.fillStyle = 'rgb(0 0 0 / 50%)';
        pen.fillRect(left, top, (wide + 2) * DOT, 10 * DOT);
        put('#3f3f3f', 2); // the shadow of the letters
        put('#fff', 1);
    }
    return createImageBitmap(paper);
}

/* Gets what hangs on the walls. Until it is there, the walls are empty. */
function hangUp() {
    const mine = pictures;
    for (const [name, { file, names }] of Object.entries(WALL)) {
        if (name in mine) continue;
        mine[name] = null;
        get(file).then((blob) => createImageBitmap(blob, { premultiplyAlpha: 'none' })).then((image) => (names ? withNames(image, names) : image)).then((image) => {
            if (mine !== pictures) return; // the graphics chip lost everything
            gl.activeTexture(gl.TEXTURE8);
            const made = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, made);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.generateMipmap(gl.TEXTURE_2D);
            for (const [key, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], value);
            image.close();
            mine[name] = made;
        }).catch(() => { delete mine[name]; }); // it tries again when you come in the next time
    }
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
    return { place, sky, pictures, eye: PLACES[place].eye, seen: 1, now, goal: { ...now }, born: performance.now(), blinks: {} };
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
    if (view.tilt) { // your head, over to one side
        const [sine, cosine, { right, up }] = [Math.sin(view.tilt), Math.cos(view.tilt), view];
        view.right = right.map((value, i) => value * cosine + up[i] * sine);
        view.up = up.map((value, i) => value * cosine - right[i] * sine);
    }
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
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, pictures.photo ?? null);
    gl.uniform1f(at.hung, !pictures.photo ? 0 : view.place === 'desk' ? 2 : 1); // from the desk the nurse stands before it
    gl.uniform3fv(at.hangs, from(view, WALL.photo.middle));
    gl.uniform3fv(at.shade, WALL.photo.light[view.sky]);
    const inked = pictures.ink && view.place !== 'chair'; // from the chair the desk hides the paper
    gl.uniform1f(at.inked, Number(Boolean(inked)));
    if (inked) {
        gl.activeTexture(gl.TEXTURE13);
        gl.bindTexture(gl.TEXTURE_2D, pictures.ink);
        gl.uniform3fv(at.desk, from(view, PAPER.middle));
        gl.uniform4f(at.lies, Math.cos(PAPER.turn), Math.sin(PAPER.turn), ...PAPER.half);
    }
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
    if (writing && time > writing + 900 && time - last < 240) return; // the paper covers the clinic, so your pen gets the whole computer
    const live = views.find((view) => view.live);
    const ms = Math.min(time - last, 150); // slow computers walk just as fast
    if (live && views.length === 1 && document.visibilityState === 'visible') {
        slowness = Math.max(0, slowness + (time - last > 200 ? 0 : ms - 27));
        if (slowness > 500 && fine > 0.5) [fine, slowness] = [fine * 0.84, 0];
    }
    const density = live ? Math.min(devicePixelRatio, clinic?.LEVELS[quality].fine ?? 2) * fine : Math.min(devicePixelRatio, 2);
    const [wide, high] = [canvas.clientWidth, canvas.clientHeight].map((pixels) => Math.round(pixels * density));
    if (!wide || !high) return;
    if (canvas.width !== wide || canvas.height !== high) {
        [canvas.width, canvas.height] = [wide, high];
        gl.viewport(0, 0, wide, high);
    }
    const share = calm ? 1 : 1 - Math.exp(-ms / 85);
    last = time;
    if (flight) fly(ms);
    else if (taken && clinic) taken.out ? tumble(live, ms) : drag(live, time);
    else if (live) move(live, ms);
    for (const view of views) {
        for (const key in view.now) view.now[key] += (view.goal[key] - view.now[key]) * share;
        aim(view, time);
    }
    showPage(time, ms);
    const { eye, now } = views.at(-1);
    const strong = WIND.at(eye[0], eye[1], seconds(time));
    sound?.listen(eye, now.turn, live ? clinic.door.share : 0, { strong, plane: live ? clinic.plane() : undefined, leaves: clinic?.rustle(eye, now.turn, seconds(time)) ?? [strong * 0.5, 0] });
    if (live) {
        carry(live, ms);
        useThings(live, ms);
        clinic.live(ms, time, live.eye, calm, ({ x, y }) => sound?.honk(Math.hypot(x - live.eye[0], y - live.eye[1]), Math.sin(Math.atan2(x - live.eye[0], y - live.eye[1]) - now.turn)));
        sound?.life(clinic.heard, now.turn, live.eye, sky);
        goesOn(live, ms);
        live.ms = ms;
        hearDoctor(live);
        clinic.draw(live, time, you.who, { ...MONITOR, page: pageSize(), lit }, pictures);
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
        ...Object.entries(ways).filter(([to]) => canWalk || !DOORS[to] || to === 'paper').map(([to, point]) => {
            if (DOORS[to]) {
                const button = doorButtons.querySelector(`[data-way="${to}"]`).cloneNode(true);
                button.addEventListener('click', DOORS[to]);
                return { button, point, way: to };
            }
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
    const inStore = Boolean(view.live && clinic.stores(...view.eye));
    if (view.live) reach(view);

    // Puts a button over something flat. Returns its corners, seen from the corner of the button.
    const cover = (button, corners) => {
        const spots = corners.map(place);
        const [left, top] = [0, 1].map((i) => Math.min(...spots.map((spot) => spot[i])));
        const [right, bottom] = [0, 1].map((i) => Math.max(...spots.map((spot) => spot[i])));
        button.style.width = `${right - left}px`;
        button.style.height = `${bottom - top}px`;
        button.style.translate = `${left}px ${top}px`;
        return spots.map(([x, y]) => [x - left, y - top]);
    };

    for (const one of buttons) {
        if (view.live && one.who === 'doctor') { // he walks around
            const [x, y] = clinic.people.doctor.place;
            [one.low, one.point] = [[x, y, one.low[2]], [x, y, one.point[2]]];
        }
        const { button, who, low, point } = one;
        const top = project(view, point);
        const [dx, dy] = from(view, point);
        const near = !view.live || (one.way ? doorNear(one.way, view.eye) : Math.hypot(dx, dy) < PLACES.walk.near && !inStore && (who === 'doctor' || view.eye[1] < 3)); // not through the wall
        const shown = near && !held && seen(top, who ? 2 : 1.1);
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
    const near = !held && !inStore && (!view.live || Math.hypot(...from(view, MONITOR.middle)) < PLACES.walk.near);
    const shown = near && facing(view) > 0.2 && corners.every(({ deep }) => deep > 0.15) && corners.some((corner) => seen(corner, 1));
    monitor.style.visibility = shown ? 'visible' : 'hidden';
    if (shown) {
        const spots = cover(monitor, corners);
        monitor.style.zIndex = layer(project(view, MONITOR.middle));
        monitor.style.setProperty('--shape', `polygon(${spots.map(([x, y]) => `${x}px ${y}px`)})`);
    }
    for (const { button, corners: ends, middle } of goods) {
        const spot = inStore && !held && project(view, middle);
        const all = spot && seen(spot, 1.1) ? ends.map((corner) => project(view, corner)) : [];
        const on = all.length && all.every(({ deep }) => deep > 0.15);
        button.style.visibility = on ? 'visible' : 'hidden';
        if (!on) continue;
        cover(button, all);
        button.style.zIndex = layer(spot);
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

/* Somebody says something for 7 seconds, in a robot voice. Without a name everybody is quiet. Who shows you the way goes on until you have passed. */
function speak(who) {
    clearTimeout(quiet);
    speaker = buttons.find((one) => who && one.who === who);
    says.classList.toggle('is-on', Boolean(speaker));
    if (!speaker) return sound?.hush();
    const { x, deep } = project(views.at(-1), speaker.point);
    const starts = sound?.say(speaker.words, who, deep > 0 ? x * 0.6 : 0);
    if (starts && !calm) { // every word comes when the robot voice says it
        says.replaceChildren(...speaker.words.split(' ').flatMap((word, i) => {
            const span = Object.assign(document.createElement('span'), { textContent: word });
            span.style.animationDelay = `${starts[i]}ms`;
            return [span, ' '];
        }));
    } else says.textContent = speaker.words;
    if (who !== 'guide') quiet = setTimeout(speak, Math.max(7000, (starts?.at(-1) ?? 0) + 3000));
}


/* Walking: walk.js draws the clinic live as soon as its files are there ------------------------------------- */

const HIGH = 1.6; // your eyes above the ground
const DUCK = 0.7; // how much lower they are when you crouch
const LEAP = 3; // how fast you leave the ground when you jump. With FALL that is 41 cm high, so your head stays under the door.
const FALL = 11;
// air: how far a jump has taken you up. rise: how fast. low: how far you crouch, from 0 to 1
const you = { who: '', spot: [0, 0], speed: [0, 0], high: HIGH, shift: [0, 0, 0], gone: 0, stuck: 0, step: 0.5, alone: 0, flies: false, air: 0, rise: 0, low: 0 };
const keys = new Set();
let fast = false;
let tabbed = false; // you go from button to button with Tab. Then the space bar presses a button, and does not make you jump.
let thumb = [0, 0]; // the stick on phones: to the right and ahead
let way = []; // the corners on the way to a spot that you pressed
let goal; // that spot
let then; // what happens when you are there
let met = new Set(); // who already said something
let clinic;
let coming; // the same while it loads
let script = dialog.dataset.walk;
let { things, sign, shine, town } = dialog.dataset;
let onSign; // from sign.js: whether a press is on the carnival sign before the school
const canWalk = Boolean(gl && window.DecompressionStream && window.OffscreenCanvas);
if (!canWalk) bar.querySelector('[data-place="walk"]').remove();

/* Loads the live clinic with the light of one sky. Returns what puts that light in place. */
async function prepareClinic(next) {
    coming ??= Promise.all([import(script), import(things), import(sign), import(shine), import(town)]).then(async ([{ load }, tools, board, look, life]) => {
        ({ onSign } = board);
        const made = await load(gl, get, isSmall(), WALL, FRAMED, WIND, PAPER, { ...tools, ...board, ...look, ...life });
        made.level = quality;
        return made;
    }).catch((error) => {
        coming = null;
        script = `${dialog.dataset.walk}&again=${Date.now()}`; // a browser never asks twice for a script that did not load
        things = `${dialog.dataset.things}&again=${Date.now()}`;
        sign = `${dialog.dataset.sign}&again=${Date.now()}`;
        shine = `${dialog.dataset.shine}&again=${Date.now()}`;
        town = `${dialog.dataset.town}&again=${Date.now()}`;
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
    for (const key of keys) if (key !== 'KeyC') keys.delete(key); // you stay low until you let go of it
    [way, goal, then, thumb] = [[], null, null, [0, 0]];
    if (clinic) clinic.things.chair.held = false;
}

/* Puts you on your feet. eye: where your eyes were before. */
function stand(spot, eye) {
    you.spot = spot;
    you.high = clinic.ground(...spot) + HIGH;
    you.shift = eye ? [eye[0] - spot[0], eye[1] - spot[1], eye[2] - you.high] : [0, 0, 0];
    Object.assign(you, { speed: [0, 0], flies: false, air: 0, rise: 0, low: 0 });
    crouch(false);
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
        let spot = [x, y];
        for (let far = 0; clinic.room(...spot) < 0.3 && far < 2; far += 0.02) spot = [x + far * Math.sin(far * 120), y - far * Math.cos(far * 120)];
        stand(spot, view.eye);
        if (bar.contains(document.activeElement)) world.focus({ preventScroll: true }); // so that the space bar makes you jump
        met = new Set(view.place === 'desk' ? ['nurse', 'student'] : ['nurse', 'student', 'waiting']);
        makeButtons('walk');
        stock();
        view.goal.zoom = 1;
        if (to) walkTo(to);
        await fadeIn({ place: 'walk', live: true, eye: [...view.eye], seen: 1, now: view.now, goal: view.goal }, 380, inside);
    });
}

function walkTo(spot, next = null) {
    way = clinic.route(you.spot, spot);
    [goal, then] = way.length ? [spot, next] : [];
    you.stuck = 0;
}

/* The spot on the ground under the pointer */
const under = (event) => clinic.pointed(views.at(-1).eye, towards(event));

/* The direction of a press */
function towards(event) {
    const view = views.at(-1);
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width * 2 - 1) * view.wide;
    const y = (1 - (event.clientY - box.top) / box.height * 2) * view.high;
    return view.ahead.map((value, i) => value + view.right[i] * x + view.up[i] * y);
}

function jump() {
    if (you.flies || held || flight || !views.at(-1)?.live) return;
    Object.assign(you, { flies: true, rise: LEAP });
    sound?.step(sound.groundAt(...you.spot, clinic.paved));
}

/* The button for touch screens: you stay low until the next press. With the key you stay low as long as you hold it. */
function crouch(low) {
    crouchButton.setAttribute('aria-pressed', String(low));
}

/* Up and down: jumping, knees that catch you when you land, and crouching */
function hop(ms) {
    if (keys.has('Space')) jump(); // again and again while you hold it
    for (let left = ms / 1000; left > 0 && (you.flies || you.air); left -= 0.008) {
        const t = Math.min(left, 0.008);
        you.rise -= (you.flies ? FALL : you.air * 200 + you.rise * 28) * t;
        you.air += you.rise * t;
        if (you.flies && you.rise < 0 && you.air <= 0) {
            you.flies = false;
            if (calm) you.air = 0;
            for (const later of [0, 0.03]) sound?.step(sound.groundAt(...you.spot, clinic.paved), true, 0, 0, later); // both feet
        } else if (!you.flies && you.rise > 0 && you.air > -0.001) you.air = 0;
    }
    const low = keys.has('KeyC') || crouchButton.getAttribute('aria-pressed') === 'true';
    you.low += (low - you.low) * (calm ? 1 : 1 - Math.exp(-ms / 90));
}

const nearer = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // the shortest way from one direction to another

const SPRINT = 8.5; // metres a second when you run outside. The college is large, and nobody wants to walk for minutes.

function move(view, ms) {
    const held = (...names) => Number(names.some((name) => keys.has(name)));
    const turn = view.now.turn;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    let side = thumb[0] + held('KeyD') - held('KeyA');
    let ahead = thumb[1] + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    view.goal.turn += (held('ArrowRight') - held('ArrowLeft')) * ms * 0.0019;

    hop(ms);
    let wish = [0, 0];
    const outside = you.spot[1] < -0.2;
    const strong = Math.hypot(side, ahead);
    if (strong > 0.08) {
        [way, goal, then] = [[], null, null];
        [side, ahead] = [side, ahead].map((value) => value / Math.max(strong, 1) * (fast && you.low < 0.5 ? (outside ? SPRINT : 4.4) : 2));
        wish = [ahead * s + side * c, ahead * c - side * s];
    } else if (way.length) {
        const [dx, dy] = [way[0][0] - you.spot[0], way[0][1] - you.spot[1]];
        const far = Math.hypot(dx, dy);
        if (far < (way.length > 1 ? 0.24 : 0.12)) { // a corner does not need to be exact, and in a narrow gap you cannot get there
            way.shift();
            if (!way.length) {
                const next = then;
                [goal, then] = [null, null];
                next?.();
            }
        } else if (you.stuck > 900) [way, goal, then] = [[], null, null];
        else {
            const most = outside && way.length + far > 6 ? 5 : 2.5; // a long way outside goes faster
            const pace = way.length > 1 ? most : Math.min(most, 0.5 + far * 2);
            wish = [dx / far * pace, dy / far * pace];
            if (!fingers.size && far > 0.4) view.goal.turn += nearer(view.goal.turn, Math.atan2(dx, dy)) * (1 - Math.exp(-ms / 700));
        }
    }
    wish = wish.map((value) => value * (1 - you.low / 2)); // nobody is fast on bent knees
    const share = 1 - Math.exp(-ms / 110);
    you.speed = you.speed.map((value, i) => value + (wish[i] - value) * share);
    if (way.length) { // on a slow computer one step could go past the corner
        const far = Math.hypot(way[0][0] - you.spot[0], way[0][1] - you.spot[1]);
        const long = Math.min(1, (far + 0.02) / (Math.hypot(...you.speed) * ms / 1000 || 1));
        you.speed = you.speed.map((value) => value * long);
    }
    const before = you.spot;
    if (Math.hypot(...you.speed) > 0.01) you.spot = clinic.walk(before, you.speed.map((value) => value * ms / 1000));
    const gone = Math.hypot(you.spot[0] - before[0], you.spot[1] - before[1]);
    you.stuck = way.length && gone < ms * 0.0003 ? you.stuck + ms : 0;
    you.gone += gone;
    if (you.gone > 2.5) dialog.classList.add('has-walked');
    you.high += (clinic.ground(...you.spot) + HIGH - you.high) * (1 - Math.exp(-ms / 120));
    you.shift = you.shift.map((value) => value * (calm ? 0 : Math.exp(-ms / 230)));
    const pace = Math.hypot(...you.speed);
    const running = pace > 2.8;
    if (pace < 0.15) you.step = 0.5; // the next step comes soon after you start again
    if (!you.flies) you.step += gone / (running ? Math.max(1.3, pace * 0.27) : 0.78);
    if (you.step >= 1) { // your foot is down, and your head as low as it gets
        you.step %= 1;
        sound?.step(sound.groundAt(...you.spot, clinic.paved), running, you.low * 1.6); // quieter when you are low
    }
    const bob = calm ? 0 : (running ? -0.03 : -0.014) * Math.cos(you.step * 2 * Math.PI) * Math.min(1, pace / 2);
    useDoor(wish, ms);
    view.eye = [you.spot[0] + you.shift[0], you.spot[1] + you.shift[1], you.high + you.shift[2] + bob + you.air - DUCK * you.low];

    if (speaker?.who === 'guide' && you.spot[1] < PASSED) speak();
    if (you.spot[1] < -40) lure();
    if (grab?.inLight(you.spot)) enterSchool();

    // Whoever you come close to says something, once
    for (const { who, point } of buttons) {
        if (!who || clinic.stores(...you.spot)) continue;
        const far = Math.hypot(point[0] - you.spot[0], point[1] - you.spot[1]);
        if (far > 6) met.delete(who);
        else if (far < 1.7 && !met.has(who) && !speaker && you.spot[1] < 3) {
            met.add(who);
            speak(who);
        }
    }
}


/* You hear the doctor walk when he is near */
let stood;
function hearDoctor(view) {
    const { place, phase, pace } = clinic.people.doctor;
    const foot = Math.floor(phase * 2);
    if (foot !== stood && pace > 0.3 && sound) {
        const [x, y] = [place[0] - view.eye[0], place[1] - view.eye[1]];
        const far = Math.hypot(x, y);
        const wall = clinic.stores(...view.eye) ? 3 : 0;
        if (far < 9) sound.step(sound.groundAt(...place, clinic.paved), false, far + wall, Math.sin(Math.atan2(x, y) - view.now.turn) * 0.7);
    }
    stood = foot;
}


/* The storage room: its door opens for you, and store.js puts the medicines on the shelves ----------------- */

const doorButtons = dialog.querySelector('.pov-doors').content;
const DOORS = { store: enterStore, out: leaveStore, school: goInside, paper: () => startWriting(), drawer: () => useThing('drawer'), book: () => useThing('book'), seat: () => useThing('seat') };
const STAND = [10.55, 1.58]; // from here you see all shelves

/* Whether you can use the button on the door from where you are: store is the one outside, and out the one inside */
function doorNear(name, eye) {
    if (name in close) return Boolean(close[name]);
    if (name === 'paper') return nearPaper(eye);
    if (name === 'school') return eye[1] > GATE.y && Math.hypot(eye[0] - 5.5, eye[1] - GATE.y) < 13;
    const [x, y] = clinic.store.door;
    if (clinic.stores(...eye)) return name === 'out';
    return name === 'store' && eye[0] > 0 && eye[0] < x && eye[1] > -2.5 && eye[1] < 3 && Math.hypot(eye[0] - x, eye[1] - y) < 8;
}

async function enterStore() {
    if (!views[0]?.live) await walk();
    if (!views[0]?.live || busy) return;
    speak();
    walkTo(STAND, () => face([12.26, 1.55, 1.42]));
}

function leaveStore() {
    walkTo([7.9, 2.05]);
}

/* The front door of the school, where the walk ends (school in inside.py, TOP in campus.py). Behind it is the horror game, which has its own page and login. */
const GATE = { y: -161.65, from: 3.9, to: 7.1, high: 2.6 };
function onGate(event) {
    const { live, eye } = views.at(-1);
    if (!live || !doorNear('school', eye)) return false;
    const way = towards(event);
    const long = (GATE.y - eye[1]) / way[1];
    const [x, z] = [eye[0] + way[0] * long, eye[2] + way[2] * long];
    return long > 0 && x > GATE.from && x < GATE.to && z > -0.1 && z < GATE.high;
}

/* The carnival sign over the path (sign.js). A press on it takes you to that door and in. On the way you can still change your mind. */
function pressSign(event) {
    const { live, eye } = views.at(-1);
    if (!live || eye[1] > -0.1 || !onSign(eye, towards(event))) return false;
    goInside();
    return true;
}
function goInside() { walkTo([5.5, GATE.y + 1.2], enterSchool); }

/* In the light on the ground before that door, the arms of the nurse take you and pull you in (grab.js). It loads on your way there. */
let grab = null;
let luring;
let taken = null; // from when on and from where she pulls you
function lure() {
    luring ??= Promise.all([import(dialog.dataset.grab), get('grab.bin')]).then(async ([tools, file]) => {
        const made = await tools.load(gl, file);
        if (!clinic) return; // the graphics chip lost everything
        grab = { ...tools, made };
        clinic.grab = { made, s: 2.7, tries: true };
    }).catch(() => { setTimeout(() => { luring = null; }, 6000); }); // without it the door only gets dark
    return luring;
}
const jolts = (s, shake) => (fast) => shake * (Math.sin(s * fast) + Math.sin(s * fast * 1.7 + 2)) / 2;
function drag(view, time) {
    const s = Math.max(0, time - taken.time) / 1000;
    const { share, low, tilt, shake } = grab.pull(s);
    const { spot: [x, y], turn } = taken;
    const jolt = jolts(s, shake);
    you.spot = [x + (5.5 - x) * Math.min(1, share * 1.4), y + (GATE.y + 0.1 - y) * share];
    view.eye = [you.spot[0] + 0.04 * jolt(41), you.spot[1], clinic.ground(...you.spot) + HIGH - low + 0.035 * jolt(53)];
    view.tilt = tilt + 0.03 * jolt(37);
    const far = Math.max(view.eye[1] - GATE.y, 0.8);
    Object.assign(view.goal, { turn: turn + Math.atan2(view.eye[0] - 5.5, far) + 0.03 * jolt(47), height: Math.atan2(1.35 - view.eye[2], far) + 0.03 * jolt(59), zoom: 1 });
    clinic.grab = { made: grab.made, s };
    if (s > grab.LONG) taken.done();
}
/* The other way: she throws you out, you roll over the road, and get up (thrown in grab.js) */
function tumble(view, ms) {
    const before = taken.s;
    taken.s += Math.min(ms, 100) / 1000; // the first pictures take long, and nothing may be missed
    const s = Math.max(0, taken.s);
    if (before <= 0 && s > 0) sound?.thrown();
    const { spot, high, height, turn, tilt, shake, arms, gone, chase } = grab.thrown(s);
    const jolt = jolts(s, shake);
    you.spot = spot;
    view.eye = [spot[0] + 0.05 * jolt(41), spot[1], clinic.ground(...spot) + Math.max(high + 0.05 * jolt(53), 0.12)];
    view.tilt = tilt + 0.06 * jolt(37);
    view.now = { turn: Math.PI + turn + 0.04 * jolt(47), height: height + 0.04 * jolt(59), zoom: 1 };
    view.goal = { ...view.now };
    clinic.grab = { made: grab.made, s: arms, beat: s, gone, chase };
    if (s > grab.UP) taken.done();
}
function letGo() {
    taken = null;
    if (clinic) clinic.grab = null;
}

async function enterSchool() {
    if (busy) return;
    busy = true;
    const mine = visit;
    speak();
    rest();
    if (grab && !calm) {
        dialog.classList.add('is-through'); // no buttons, and no way back
        sound?.grab();
        const { goal } = views.at(-1);
        await new Promise((done) => { taken = { time: performance.now(), spot: you.spot, turn: goal.turn + nearer(goal.turn, Math.PI), done }; });
        dialog.classList.add('is-entering-school');
    } else {
        sound?.door(true);
        face([5.5, GATE.y, 1.3]);
        views.at(-1).goal.zoom = 0.5; // the dark comes closer
        dialog.classList.add('is-entering-school');
        await pause(1100);
    }
    if (mine === visit) location.assign(dialog.dataset.maze);
}
addEventListener('pageshow', (event) => { // back from there with the button of the browser
    if (!event.persisted || !dialog.classList.contains('is-entering-school')) return;
    dialog.classList.remove('is-entering-school', 'is-through');
    letGo();
    busy = false;
    if (!views.length) return;
    views.at(-1).goal.zoom = 1;
    views.at(-1).tilt = 0;
    stand([5.5, -150]); // before the light, or she takes you again
});

/* Turns you to a point */
function face(point) {
    const view = views.at(-1);
    const [x, y, z] = from(view, point);
    view.goal.turn += nearer(view.goal.turn, Math.atan2(x, y));
    view.goal.height = Math.atan2(z, Math.hypot(x, y));
}

/* It opens when you want to go through or walk against it, and shuts behind you when you have left. wish: where you walk */
function useDoor(wish, ms) {
    const { door, store: { door: [x, y] } } = clinic;
    const [far, inside] = [Math.hypot(you.spot[0] - x, you.spot[1] - y), clinic.stores(...you.spot)];
    const through = goal && clinic.stores(...goal) !== inside;
    const against = you.spot[0] < x && far < 0.95 && Math.abs(you.spot[1] - y) < 0.5 && wish[0] > 0.4;
    you.alone = inside || through || against || far < 1.25 ? 0 : you.alone + ms;
    const open = inside || (door.open ? you.alone < 700 : (through && far < 2.1) || against);
    if (open !== door.open) {
        door.open = open;
        sound?.door(open, far);
    }
    const lacks = inside && !goods.length;
    shelfNote.classList.toggle('is-on', lacks);
    if (lacks) {
        stock(); // tries again when it did not work
        const text = shelfNote.dataset[stocked];
        if (shelfNote.textContent !== text) shelfNote.textContent = text;
    }
}

let goods = []; // the medicines on the shelves, with a button for each of them
let shelves;
let stocked = 'loading'; // or empty, or lost
let stocking;
let store = dialog.dataset.store;
let tried = 0;

/* Gets the medicines of the clinic and puts them on the shelves */
function stock() {
    if (stocking || shelves || performance.now() < tried + 4000) return;
    stocked = 'loading';
    tried = performance.now();
    const mine = clinic;
    const list = fetch(dialog.dataset.medicines, { headers: { Accept: 'application/json' } }).then((answer) => {
        if (!answer.ok) throw new Error('The medicines did not load');
        return answer.json();
    });
    stocking = Promise.all([list, import(store)]).then(([medicines, { fill }]) => {
        if (mine !== clinic) return; // the graphics chip lost everything
        shelves = fill(gl, clinic, medicines);
        clinic.fill(shelves);
        stocked = 'empty';
        goods = shelves.list.map((one) => {
            const { name, strength } = one.medicine;
            const button = Object.assign(document.createElement('button'), { type: 'button', className: 'pov-good' });
            button.setAttribute('aria-label', `Look at ${[name, strength].filter(Boolean).join(' ')}`);
            button.style.visibility = 'hidden';
            const good = { ...one, button };
            button.addEventListener('click', () => take(good));
            return good;
        });
        says.before(...goods.map(({ button }) => button));
    }).catch(() => {
        stocked = 'lost';
        store = `${dialog.dataset.store}&again=${Date.now()}`;
    }).finally(() => { stocking = null; });
}


/* A medicine comes into your hands. You can turn it, and read about it on the card. -------------------------- */

let held; // good: which one. share: how far it has come. spin: how you turned it, in degrees.

function take(good) {
    if (busy || held) return;
    rest();
    speak();
    held = { good, share: 0, here: true, spin: [-14, 5] };
    face(good.middle);
    views.at(-1).goal.zoom = 1;
    write(good.medicine);
    dialog.classList.add('is-holding');
    card.inert = false;
    card.scrollTop = 0;
    card.focus({ preventScroll: true });
    sound?.take();
}

function putBack() {
    if (!held?.here) return;
    held.here = false;
    dialog.classList.remove('is-holding');
    if (card.contains(document.activeElement)) world.focus({ preventScroll: true });
    card.inert = true;
    sound?.take(true);
}

function carry(view, ms) {
    if (!held) return;
    held.share = calm ? Number(held.here) : Math.min(Math.max(held.share + (held.here ? ms / 620 : -ms / 420), 0), 1);
    if (!held.here && !held.share) {
        const { button } = held.good;
        const back = document.activeElement === world;
        held = null;
        shelves?.hold(null);
        moveButtons();
        if (back) button?.focus({ preventScroll: true }); // so that Tab goes on from there
        return;
    }
    // The card takes a part of the screen: the right side, or on phones the lower half. The medicine is in the middle of the rest.
    const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    const beside = card.offsetWidth < wide * 0.7;
    const [w, top, bottom] = beside ? [card.offsetLeft, 0, high] : [wide, 64, card.offsetTop];
    const t = held.share;
    held.room = [w / wide - 1, 1 - (top + bottom) / high, w / wide, (bottom - top) / high];
    shelves.hold({ one: held.good, share: t * t * (3 - 2 * t), spin: held.spin, room: held.room });
}

/* Whether a press is on the medicine in your hands, and not beside it */
function onHeld(event) {
    const [x, y, w, h] = held.room;
    const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
    return Math.abs(event.clientX / wide * 2 - 1 - x) < w * 0.75 && Math.abs(1 - event.clientY / high * 2 - y) < h * 0.6;
}

function turnHeld(x, y) {
    held.spin = [held.spin[0] + x, Math.min(Math.max(held.spin[1] + y, -70), 70)];
}

/* What the card says. Medicines without a detail do not show its title. */
function write(medicine) {
    const { name, strength, form, available } = medicine;
    card.querySelector('h2').textContent = name;
    card.querySelector('.pov-form').textContent = [strength, form].filter(Boolean).join(' · ');
    const badge = card.querySelector('.badge');
    badge.className = `badge ${available ? 'badge-ok' : ''}`;
    badge.textContent = available ? 'The clinic has it' : 'Not available right now';
    for (const box of card.querySelectorAll('[data-field]')) {
        const text = medicine[box.dataset.field];
        box.hidden = !text;
        box.querySelector('dd').textContent = text ?? '';
    }
    card.querySelector('.pov-ask').hidden = Boolean(medicine.how_to_take);
}


/* The drawers, the notebooks on the shelf of the desk, and the chair (things.js) ------------------------------ */

let close = { drawer: null, book: null, seat: null }; // which of them you can reach, for their buttons

/* Puts the buttons where these things are now */
function reach(view) {
    close = clinic.things.facing(view.eye, view.ahead);
    const { drawer, book, seat } = close;
    for (const one of buttons) {
        if (!(one.way in close) || !close[one.way]) continue;
        if (one.way === 'drawer') one.point = drawer.at.back([0, -(drawer.pulled ?? 0) - 0.03, drawer.high_ - 0.06]);
        if (one.way === 'book') one.point = [book.middle[0], 1.02, book.middle[2] + 0.06];
        if (one.way === 'seat') one.point = [...seat.place, seat.held ? 0.8 : 1.12];
        const words = one.button.dataset[drawer?.open && one.way === 'drawer' ? 'on' : seat?.held && one.way === 'seat' ? 'on' : 'off'];
        const text = one.button.querySelector('span');
        if (text.textContent !== words) text.textContent = words;
    }
}

/* Every frame while you walk */
function useThings(view, ms) {
    const { chair, step } = clinic.things;
    chair.nobody = you.who;
    const spot = step(ms, you.spot, { spot: you.spot, turn: view.now.turn });
    if (spot !== you.spot) you.spot = clinic.walk(you.spot, spot.map((value, i) => value - you.spot[i])); // a drawer needs room to open
    sound?.roll(chair.rolls);
}

/* You do something at a spot. When you are further away than near, you go there first. */
function comeTo(spot, act, near = 1.2) {
    const far = Math.hypot(you.spot[0] - spot[0], you.spot[1] - spot[1]);
    if (far > near) walkTo(spot, act);
    if (far <= near || (!way.length && far < 2.5)) act(); // or something stands in the way, and you reach it from here
}

/* what: drawer, inside (a row in an open drawer), book or seat. The buttons use the one that you can reach. */
function useThing(what, one = close[what], row = 0) {
    if (!one || busy || held || writing || !views.at(-1)?.live) return;
    if (what === 'book') return comeTo([one.at.x, 1.62], () => startWriting(one));
    if (what === 'inside') {
        const good = shelves?.rows.find((each) => each.drawer === one && each.row === row);
        if (good?.real) take(good);
        return;
    }
    if (what === 'seat') {
        if (one.held) one.held = false;
        else {
            const away = [0, 1].map((i) => you.spot[i] - one.place[i]);
            const far = Math.hypot(...away) || 1;
            comeTo(one.place.map((value, i) => value + away[i] / far * 0.75), () => { rest(); one.held = true; });
        }
        return;
    }
    comeTo(one.at.back([0, -one.pull - 0.4, 0]), () => {
        stock(); // tries again when the medicines did not load
        clinic.things.toggle(one);
        sound?.drawer(one.open);
        if (one.open) face(one.at.back([0, -one.pull * 0.6, one.floor]));
    }, one.open ? 2.5 : 0.5); // from close by you see what is in it
}

/* Whether a press is on one of these things. Then it does what you want. */
function onThing(event) {
    const view = views.at(-1);
    if (!view.live) return false;
    const way = towards(event);
    const hit = clinic.things.press(view.eye, way);
    if (!hit || hit.far * Math.hypot(...way) > 4.5) return false;
    useThing(hit.what === 'chair' ? 'seat' : hit.what, hit.one, hit.row);
    return true;
}


/* The paper on the desk: you take a pen and write (pad.js). ------------------------------------------------- */

const padBox = dialog.querySelector('.pov-pad');
let pad;
let writing; // since when you write
let reading = null; // the notebook that is open

const nearPaper = ([x, y]) => (!clinic || !clinic.stores(x, y)) && y < 3 && Math.hypot(x - PAPER.middle[0], y - PAPER.middle[1]) < 2.4;

/* Whether a press is on the papers or on the cup with the pens */
function onPaper(event) {
    const view = views.at(-1);
    if (view.place === 'chair' || (view.live && !nearPaper(view.eye))) return false;
    const way = towards(event);
    const spot = (height) => (way[2] < -0.02 ? [0, 1].map((i) => view.eye[i] + way[i] * (height - view.eye[2]) / way[2]) : [99, 99]);
    const far = (height, [x, y]) => { const [a, b] = spot(height); return Math.hypot(a - x, b - y); };
    return far(PAPER.middle[2], PAPER.middle) < 0.17 || far(1.03, CUP) < 0.09;
}

/* book: the notebook that you took from the shelf, or nothing for the paper */
async function startWriting(book = null) {
    if (busy || held || writing || flight || !views.length) return;
    writing = performance.now();
    if (book) [reading, book.out] = [book, true];
    try {
        pad ??= (await import(dialog.dataset.pad)).makePad(padBox, (...how) => sound?.scribble(...how));
        if (book && !calm) await pause(260); // it comes from the shelf first
    } catch {
        writing = null;
    }
    if (!writing || !dialog.open) { // it did not load, or you left already
        if (book) [reading, book.out] = [null, false];
        return;
    }
    pad.open(book?.name);
    rest();
    speak();
    keys.clear();
    face(book?.middle ?? PAPER.middle);
    views.at(-1).goal.zoom = 0.7;
    dialog.classList.add('is-writing');
    for (const one of dialog.children) if (one !== padBox && one !== card) one.inert = true;
    padBox.inert = false;
    padBox.focus({ preventScroll: true });
    sound?.take();
}

/* You put the pen back, and the paper on the desk shows what you wrote */
function stopWriting() {
    if (!writing) return;
    writing = null;
    const from_ = reading ? 'book' : 'paper';
    if (reading) [reading.out, reading] = [false, null];
    dialog.classList.remove('is-writing');
    for (const one of dialog.children) if (one !== padBox && one !== card) one.inert = false;
    padBox.inert = true;
    showInk();
    if (!views.length) return;
    views.at(-1).goal.zoom = 1;
    sound?.take(true);
    moveButtons();
    (buttons.find(({ way, button }) => way === from_ && button.style.visibility === 'visible')?.button ?? world).focus({ preventScroll: true });
}

function showInk() {
    if (gl.isContextLost()) return;
    if (pictures.ink) gl.deleteTexture(pictures.ink);
    pictures.ink = null;
    const picture = pad?.picture();
    if (!picture) return;
    pictures.ink = gl.createTexture();
    gl.activeTexture(gl.TEXTURE13);
    gl.bindTexture(gl.TEXTURE_2D, pictures.ink);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [key, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], value);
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
        putBack();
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

    if (home) return location.assign(home);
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
            if (!inside()) return;
            if (calm) canvas.style.opacity = 0;
            else await clinic.keep(); // the old picture fades away over the new one
            put();
            hours = 0;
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

/* While you walk around, the time goes on by itself: after the day comes the evening, then the night, and then the day again. */
const HOURS = { day: 240000, dusk: 150000, night: 210000 };
let hours = 0;
function goesOn(live, ms) {
    if (calm || views.length > 1 || flight || writing || busy) return;
    hours += ms;
    if (hours > HOURS[sky]) { hours = 0; nextSky(); }
}

/* How much the computer has to draw. It stays like that for the next time. */
const QUALITIES = { low: 'Low', medium: 'Medium', high: 'High' };
const qualityButton = dialog.querySelector('.pov-quality');
let quality = 'medium';
try { quality = Object.keys(QUALITIES).includes(localStorage.getItem('clinic-quality')) ? localStorage.getItem('clinic-quality') : isSmall() ? 'low' : 'medium'; } catch { /* then it is only not remembered */ }
function showQuality() {
    qualityButton.querySelector('b').textContent = QUALITIES[quality];
    qualityButton.setAttribute('aria-label', `Picture quality: ${QUALITIES[quality]}. Press to change it.`);
}
showQuality();
qualityButton.addEventListener('click', () => {
    const names = Object.keys(QUALITIES);
    quality = names[(names.indexOf(quality) + 1) % names.length];
    try { localStorage.setItem('clinic-quality', quality); } catch { /* it is only not remembered */ }
    [fine, slowness] = [1, 0];
    if (clinic) clinic.level = quality;
    showQuality();
});

function showSky(next) {
    sky = next;
    dialog.dataset.sky = sky;
    skyButton.querySelector('img').src = `${dialog.dataset.pictures}/orb-${sky}.webp?v=${dialog.dataset.version}`;
}


/* Looking around: drag, keys, and the wheel or two fingers to come closer. Walking: keys, the stick, or a press on the ground. Jumping and crouching: keys, or two buttons on touch screens. ---- */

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
    if (held?.here) return turnHeld(x * 0.45 / fingers.size, y * 0.45 / fingers.size);
    if (before) zoomBy(before / apart());
    turnBy(x / fingers.size, y / fingers.size);
    speed = [speed[0] * 0.7 + x * 0.3, speed[1] * 0.7 + y * 0.3];
});

for (const name of ['pointerup', 'pointercancel']) {
    world.addEventListener(name, (event) => {
        if (fingers.delete(event.pointerId) && !fingers.size && dragged >= 5 && !calm && !held && views.length) turnBy(speed[0] * 9, speed[1] * 5); // rolls on a little
    });
}

world.addEventListener('click', (event) => {
    if (dragged >= 5 && event.detail) event.stopPropagation(); // the end of a drag, not a press. The keyboard has detail 0.
    else if (event.target === canvas && held) {
        if (held.here && !onHeld(event)) putBack();
    } else if (event.target === canvas && views.length && onPaper(event)) {
        startWriting();
    } else if (event.target === canvas && views.length && onGate(event)) {
        goInside();
    } else if (event.target === canvas && views.length && pressSign(event)) {
        speak();
    } else if (event.target === canvas && views.length && onThing(event)) {
        speak();
    } else if (event.target === canvas && views.length) {
        if (speaker?.who !== 'guide') speak();
        const spot = clinic && clinic.sky === sky && !busy && under(event);
        if (spot) views[0].live ? walkTo(spot) : walk(spot);
    }
}, true);

world.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (views.length && !held) zoomBy(Math.exp(event.deltaY * 0.0012));
}, { passive: false });

dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') tabbed = true;
    if (writing) {
        const undoes = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z';
        const turns = reading && { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1 }[event.key];
        if (event.key !== 'Escape' && !undoes && !turns) return;
        event.preventDefault();
        if (turns) return pad?.turn(turns);
        return undoes ? pad?.undo() : stopWriting();
    }
    if (!views.length || event.ctrlKey || event.metaKey || event.altKey) return;
    fast = event.shiftKey;
    if (held?.here) {
        if (event.key === 'Escape') { // here and not only in cancel, because browsers may close the clinic without asking
            event.preventDefault();
            return putBack();
        }
        const turn = { ArrowLeft: [-18, 0], ArrowRight: [18, 0] }[event.key];
        if (turn) {
            event.preventDefault();
            turnHeld(...turn);
        }
        if (!/^Key[WASD]$/.test(event.code)) return; // the other keys belong to the card. Who walks on puts it back.
        putBack();
    }
    const { live } = views.at(-1);
    const jumps = event.code === 'Space' && !(tabbed && event.target.closest('button'));
    if (canWalk && (jumps || /^Key[WASDC]$|^Arrow(Up|Down)$/.test(event.code) || (live && /^Arrow/.test(event.code)))) {
        event.preventDefault();
        if (jumps) world.focus({ preventScroll: true }); // or it would also press the button that you clicked last
        keys.add(event.code);
        if (!live) walk();
        else if (jumps && !event.repeat) jump(); // here too, because a slow computer can miss a short press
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
dialog.addEventListener('pointerdown', () => { tabbed = false; });

/* The buttons for touch screens. You jump when your finger is down, not when it leaves. The keyboard has detail 0. */
const jumpButton = dialog.querySelector('.pov-jump');
jumpButton.addEventListener('pointerdown', jump);
jumpButton.addEventListener('click', (event) => { if (!event.detail) jump(); });
crouchButton.addEventListener('click', () => crouch(crouchButton.getAttribute('aria-pressed') !== 'true'));

/* The stick for your thumb */
function push(event) {
    const box = stick.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];
    const long = Math.max(1, Math.hypot(x, y) / (box.width * 0.34));
    thumb = [x / long / (box.width * 0.34), -y / long / (box.width * 0.34)];
    fast = Math.hypot(x, y) > box.width * 0.62; // your thumb is outside of the stick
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
    sound?.start();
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
        hangUp();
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

/* Opens the live campus before the gate of the college. When that cannot work, it throws, and the page goes on to the game.
   thrown: you come out of the game instead, through the door of the school. changeSky is called when you pick another sky here. */
export async function arrive(side, { thrown = false, changeSky = () => {} } = {}) {
    if (!canWalk || gl.isContextLost()) throw new Error('This browser cannot draw it');
    panel = side;
    tellPage = changeSky;
    showSky(panel.dataset.sky);
    if (thrown) get('grab.bin').catch(() => {}); // already now, because the rest takes a while
    (await prepareClinic(sky))(); // the page stays there until then, because its links are quicker than a slow connection
    if (thrown) await lure();

    measure();
    sound?.start();
    dialog.showModal();
    world.focus({ preventScroll: true });
    you.who = '';
    you.gone = 0;
    met = new Set(['doctor']); // he walks by here, and lets the student talk
    const place = thrown ? THROWN : START;
    stand([...place.spot]);
    const [turn, height] = place.look.map((angle) => angle * RAD);
    const now = { turn, height, zoom: calm ? 1 : 1.3 };
    views = [{ place: 'walk', live: true, eye: [...place.spot, you.high], seen: 1, now, goal: { ...now, zoom: 1 } }];
    mark('walk');
    makeButtons('walk');
    const mine = visit;
    const lands = thrown && grab && !calm && new Promise((done) => { taken = { out: true, s: -0.9, done }; }); // until then it is black
    busy = Boolean(lands);
    dialog.classList.toggle('is-through', busy);
    frame ||= requestAnimationFrame(step);
    dialog.classList.add('is-in');
    opened = performance.now();
    hangUp();
    stock();

    if (thrown) {
        await lands;
        if (!lands || mine !== visit) return;
        letGo();
        busy = false;
        dialog.classList.remove('is-through');
        Object.assign(views.at(-1), { tilt: 0, goal: { turn, height, zoom: 1 } });
        return stand([...THROWN.spot]);
    }
    await pause(1100);
    if (mine === visit && you.spot[1] > PASSED) speak('guide');
}

async function leave() {
    if (dialog.classList.contains('is-through')) return; // on your way to the page already
    if (home) {
        sound?.stop();
        return location.assign(home);
    }
    const mine = visit;
    if (dialog.classList.contains('is-in')) {
        freePage();
        measure();
        speak();
        putBack();
        sound?.stop();
        views.at(-1).goal.zoom = 0.6;
        dialog.classList.remove('is-in');
        panel.classList.remove('is-entering');
        await pause(560);
    }
    if (mine === visit) dialog.close();
}

dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (writing) stopWriting();
    else if (held?.here) putBack();
    else leave();
});

dialog.addEventListener('close', () => {
    visit++;
    busy = false;
    flight = null;
    letGo();
    stop();
    freePage();
    speak();
    sound?.stop();
    held = null;
    shelves?.hold(null);
    stopWriting();
    card.inert = true;
    if (clinic) Object.assign(clinic.door, { open: false, share: 0 });
    shelfNote.classList.remove('is-on');
    dialog.classList.remove('is-in', 'is-waiting', 'is-lost', 'is-walking', 'is-through', 'is-holding', 'is-entering-school');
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
    if (dialog.open) dialog.close();
    [clinic, coming, shelves, grab, luring] = [];
    goods.forEach(({ button }) => button.remove());
    goods = [];
});
canvas.addEventListener('webglcontextrestored', () => {
    setUp();
    showInk();
});

dialog.querySelector('.pov-leave').addEventListener('click', leave);
skyButton.addEventListener('click', nextSky);
card.querySelector('.pov-close').addEventListener('click', putBack);
padBox.querySelector('.pov-done').addEventListener('click', stopWriting);

/* Sound: on until you switch it off. Browsers allow it only after a press or a key. */
if (!sound) soundButton.hidden = true;
const showSound = () => soundButton.setAttribute('aria-pressed', String(Boolean(sound?.isOn())));
showSound();
soundButton.addEventListener('click', () => {
    sound.turn(!sound.isOn());
    showSound();
});
for (const name of ['pointerdown', 'keydown']) dialog.addEventListener(name, () => sound?.wake());
document.addEventListener('visibilitychange', () => {
    if (dialog.open) document.hidden ? sound?.stop() : sound?.start();
});
monitor.addEventListener('click', logIn);
bar.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (button) go(button.dataset.place);
});
