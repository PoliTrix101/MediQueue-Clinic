/* The carnival sign over the path to the school. It invites you to the horror game behind the front door, and the board next to it warns you.
   pov.js loads this file together with walk.js, which draws it. Nothing here comes from Blender: the shapes are counted, and the words are
   written on a canvas, so you can change them in WORDS without rendering anything.
   Metres, as in walk.js: x goes right, y goes into the clinic and z goes up. The sign looks to the clinic, so on the sign itself s goes to
   the right of whoever reads it, and that is where x gets smaller. */

const RAD = Math.PI / 180;

const WORDS = {
    ask: 'Bored waiting in the queue?',
    play: 'PLAY THE',
    game: 'HORROR GAME',
    kind: 'EDUCATIONAL HORROR GAME',
    risk: 'ENTER AT YOUR OWN RISK!',
    warning: 'WARNING',
    advice: ['If you get nightmares, or', 'something here makes you', 'uncomfortable, please', 'do not play this game.'],
};

const MIDDLE = 5.5; // over the middle of the path
const FACE = -152.5; // where it stands: at the end of the main road, before the school
const WIDE = 7.6;
const [LOW, SHOULDER, ARCH, CREST] = [3.1, 6.45, 2.7, 0.95]; // the lower edge, the upper one, and the arch on top of that: half as wide, and how high
const TOP = SHOULDER + CREST;
const THICK = 0.14; // half of it
const POLES = 2.3; // how far they are from the middle
const PLANK = { wide: 4.2, high: 0.44, z: 2.78 }; // hangs under the sign. z: its middle
const BOARD = { at: [11.6, -151.6], turn: 16 * RAD, wide: 3, high: 2.2, z: 2.0 }; // the warning, on the lawn next to the path

const SHEET = 2048; // the picture with all words, and where on it each board is: left, top, wide and high
const AREAS = { sign: [0, 0, 2048, 1159], board: [0, 1168, 1100, 807], plank: [1112, 1168, 936, 98] };

/* How bright it is under each sky: the light from everywhere, the sun and where it is, the bulbs on what is near them, their glow, and the
   shadow on the ground. */
const SKIES = {
    day: { air: [0.50, 0.56, 0.68], sun: [1.9, 1.7, 1.35], from: [-0.455, -0.669, 0.588], bulbs: 0.10, glow: 0.10, shadow: 0.42 },
    dusk: { air: [0.30, 0.25, 0.30], sun: [0.05, 0.05, 0.07], from: [0.485, -0.621, 0.616], bulbs: 0.42, glow: 0.42, shadow: 0 },
    night: { air: [0.16, 0.18, 0.27], sun: [0.05, 0.06, 0.08], from: [-0.812, -0.199, 0.549], bulbs: 0.55, glow: 0.55, shadow: 0 },
};


/* Shapes ------------------------------------------------------------------------------------------------- */

const ring = ([x, z], r, from, to, parts) => Array.from({ length: parts + 1 }, (_, i) => { const a = (from + (to - from) * i / parts) * RAD; return [x + r * Math.cos(a), z + r * Math.sin(a)]; });

/* The edge of the sign, once around it from the lower left corner. inset: how far inside. */
function outline(inset = 0) {
    const [half, r] = [WIDE / 2 - inset, Math.max(0.24 - inset, 0.05)];
    const [low, high] = [LOW + inset, SHOULDER - inset];
    return [
        ...ring([-half + r, low + r], r, 180, 270, 6), ...ring([half - r, low + r], r, 270, 360, 6), ...ring([half - r, high - r], r, 0, 90, 6),
        ...Array.from({ length: 41 }, (_, i) => { const a = Math.PI * i / 40; return [(ARCH - inset) * Math.cos(a), high + CREST * Math.sin(a)]; }),
        ...ring([-half + r, high - r], r, 90, 180, 6),
    ];
}

/* The arrow: it starts at the sign, swings out to the side, and points at the door. Its middle line, and its head for some width. */
const [SWING, TIP] = [[[3.35, 6.0], [6.1, 6.1], [6.0, 2.9], [3.75, 2.25]], 0.85]; // a curve with four points, and how long the head is
const spine = Array.from({ length: 31 }, (_, i) => {
    const [t, u] = [i / 30, 1 - i / 30];
    const [p, way] = [0, 1].map((k) => k).reduce(([at, go], k) => {
        const [a, b, c, d] = SWING.map((point) => point[k]);
        return [[...at, u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d], [...go, u * u * (b - a) + 2 * u * t * (c - b) + t * t * (d - c)]];
    }, [[], []]);
    const long = Math.hypot(...way);
    return { p, way: way.map((value) => value / long) };
});
function head(inset = 0) {
    const { p, way: [a, b] } = spine.at(-1);
    const corners = [[0, 0.66], [TIP, 0], [0, -0.66]].map(([ahead, side]) => [p[0] + a * ahead - b * side, p[1] + b * ahead + a * side]);
    const middle = [0, 1].map((k) => corners.reduce((sum, corner) => sum + corner[k] / 3, 0));
    const share = 1 - inset / 0.31; // from its middle to its sides
    return corners.map((corner) => corner.map((value, k) => middle[k] + (value - middle[k]) * share));
}

/* Spots along a line, all equally far from each other. closed: the end is where it began. */
function along(points, step, closed) {
    const line = closed ? [...points, points[0]] : points;
    const parts = line.slice(1).map((point, i) => Math.hypot(point[0] - line[i][0], point[1] - line[i][1]));
    const all = parts.reduce((sum, part) => sum + part, 0);
    const count = Math.round(all / step / 3) * 3; // three groups of bulbs take turns, so it has to fit
    return Array.from({ length: count }, (_, k) => {
        let left = all * k / (closed ? count : count - 1);
        let i = 0;
        while (i < parts.length - 1 && left > parts[i]) left -= parts[i++];
        const share = Math.min(left / (parts[i] || 1), 1);
        return line[i].map((value, c) => value + (line[i + 1][c] - value) * share);
    });
}

/* What a part looks like. The shader has the same numbers. */
const LOOKS = { words: 0, pole: 1, gold: 2, planks: 3, iron: 4, red: 5, yellow: 6 };

function build() {
    const [points, ways, looks] = [[], [], []];
    const [c, s] = [Math.cos(BOARD.turn), Math.sin(BOARD.turn)];
    // Two places: over the path, and on the lawn. Each takes to the right, up, and to whoever reads it.
    const PLACES = {
        path: [([a, z, out]) => [MIDDLE - a, FACE + out, z], ([a, z, out]) => [-a, out, z]],
        lawn: [([a, z, out]) => [BOARD.at[0] - c * a - s * out, BOARD.at[1] - s * a + c * out, z], ([a, z, out]) => [-c * a - s * out, -s * a + c * out, z]],
    };
    let [put, lean] = PLACES.path;
    const corner = (p, n, look, u = 0, v = 0) => { points.push(...put(p)); ways.push(...lean(n)); looks.push(LOOKS[look], u, v); };
    const three = (list, n, look, spot = () => []) => list.forEach((p) => corner(p, n, look, ...spot(p)));
    const flat = (a, b, c_, d, n, look, spot) => { three([a, b, c_], n, look, spot); three([a, c_, d], n, look, spot); };
    const box = ([a0, z0, y0], [a1, z1, y1], look, spot) => {
        flat([a0, z0, y1], [a1, z0, y1], [a1, z1, y1], [a0, z1, y1], [0, 0, 1], look, spot);
        flat([a0, z0, y0], [a1, z0, y0], [a1, z1, y0], [a0, z1, y0], [0, 0, -1], look, spot);
        flat([a0, z0, y0], [a0, z0, y1], [a0, z1, y1], [a0, z1, y0], [-1, 0, 0], look, spot);
        flat([a1, z0, y0], [a1, z0, y1], [a1, z1, y1], [a1, z1, y0], [1, 0, 0], look, spot);
        flat([a0, z0, y0], [a1, z0, y0], [a1, z0, y1], [a0, z0, y1], [0, -1, 0], look, spot);
        flat([a0, z1, y0], [a1, z1, y0], [a1, z1, y1], [a0, z1, y1], [0, 1, 0], look, spot);
    };
    /* The sides of a flat shape, from y0 to y1 */
    const sides = (edge, y0, y1, look) => edge.forEach(([a, z], i) => {
        const [b, w] = edge[(i + 1) % edge.length];
        const long = Math.hypot(b - a, w - z);
        if (long > 1e-6) flat([a, z, y0], [b, w, y0], [b, w, y1], [a, z, y1], [(w - z) / long, -(b - a) / long, 0], look);
    });
    const fan = (edge, middle, out, n, look, spot) => edge.forEach((one, i) => three([middle, one, edge[(i + 1) % edge.length]].map(([a, z]) => [a, z, out]), n, look, spot));
    /* Where a point is on its part of the picture. a and z: the left and the upper edge. */
    const on = ([left, top, wide, high], a, z, w, h) => ([p, q]) => [(left + (p - a) / w * wide) / SHEET, (top + (z - q) / h * high) / SHEET];
    const plain = ([a, z]) => [a, z];

    // The sign
    const edge = outline();
    fan(edge, [0, 4.8], THICK, [0, 0, 1], 'words', on(AREAS.sign, -WIDE / 2, TOP, WIDE, TOP - LOW));
    fan(edge, [0, 4.8], -THICK, [0, 0, -1], 'planks', plain);
    sides(edge, -THICK, THICK, 'gold');

    // The poles behind it, and the plank on its chains
    for (const side of [-1, 1]) {
        const [a, y, r] = [side * POLES, -0.29, 0.13];
        for (let i = 0; i < 20; i++) {
            const [from, to] = [i, i + 1].map((k) => k / 20 * 2 * Math.PI);
            const list = [[from, -0.1], [to, -0.1], [to, 6.3], [from, 6.3]];
            [0, 1, 2, 0, 2, 3].map((k) => list[k]).forEach(([angle, z]) => corner([a + r * Math.cos(angle), z, y + r * Math.sin(angle)], [Math.cos(angle), 0, Math.sin(angle)], 'pole', angle / 2 / Math.PI, z));
        }
        box([a - 0.22, -0.12, y - 0.22], [a + 0.22, 0.2, y + 0.22], 'iron');
        box([side * 1.8 - 0.015, PLANK.z, -0.015], [side * 1.8 + 0.015, LOW + 0.05, 0.015], 'iron');
    }
    const [half, high] = [PLANK.wide / 2, PLANK.high / 2];
    box([-half, PLANK.z - high, -0.035], [half, PLANK.z + high, 0.035], 'planks', plain);
    flat([-half, PLANK.z - high, 0.045], [half, PLANK.z - high, 0.045], [half, PLANK.z + high, 0.045], [-half, PLANK.z + high, 0.045], [0, 0, 1], 'words', on(AREAS.plank, -half, PLANK.z + high, PLANK.wide, PLANK.high));

    // The arrow: a red one, and a smaller yellow one on it
    for (const [inset, out, look] of [[0, 0.34, 'red'], [0.08, 0.352, 'yellow']]) {
        const wide = 0.25 - inset;
        const rims = [1, -1].map((side) => spine.map(({ p, way: [a, b] }) => [p[0] - b * side * wide, p[1] + a * side * wide]));
        if (inset) for (const rim of rims) rim[0] = rim[0].map((value, k) => value + spine[0].way[k] * inset);
        for (let i = 0; i < spine.length - 1; i++) flat(...[rims[0][i], rims[0][i + 1], rims[1][i + 1], rims[1][i]].map((p) => [...p, out]), [0, 0, 1], look);
        const tip = head(inset);
        if (inset) { // the yellow of the line goes on into the head
            const ends = [rims[0].at(-1), rims[1].at(-1)];
            const more = ends.map((p) => p.map((value, k) => value + spine.at(-1).way[k] * 0.2));
            flat(...[ends[0], more[0], more[1], ends[1]].map((p) => [...p, out]), [0, 0, 1], look);
        }
        three(tip.map((p) => [...p, out]), [0, 0, 1], look);
        if (inset) continue;
        const body = [...rims[0], ...tip, ...[...rims[1]].reverse()];
        sides(body, 0.2, out, 'gold');
        for (let i = 0; i < spine.length - 1; i++) flat(...[rims[0][i], rims[0][i + 1], rims[1][i + 1], rims[1][i]].map((p) => [...p, 0.2]), [0, 0, -1], 'iron');
        three(tip.map((p) => [...p, 0.2]), [0, 0, -1], 'iron');
    }
    box([3.5, 5.7, -0.05], [4.5, 5.8, 0.2], 'iron'); // what holds it
    box([3.5, 3.5, -0.05], [5.35, 3.6, 0.2], 'iron');

    // The warning
    [put, lean] = PLACES.lawn;
    const [w, h] = [BOARD.wide / 2, BOARD.high / 2];
    box([-w, BOARD.z - h, -0.05], [w, BOARD.z + h, 0], 'planks', plain);
    flat([-w, BOARD.z - h, 0.01], [w, BOARD.z - h, 0.01], [w, BOARD.z + h, 0.01], [-w, BOARD.z + h, 0.01], [0, 0, 1], 'words', on(AREAS.board, -w, BOARD.z + h, BOARD.wide, BOARD.high));
    for (const side of [-1, 1]) box([side * 1.1 - 0.06, -0.12, -0.17], [side * 1.1 + 0.06, BOARD.z + h + 0.05, -0.05], 'planks', plain);
    const lawn = put;

    // The bulbs: x, y and z, which one it is in its row, its colour (0 warm, 1 orange) and how large it is
    [put, lean] = PLACES.path;
    const bulbs = [
        ...along(outline(0.15), 0.27, true).map((p, i) => [...put([...p, THICK + 0.05]), i, 0, 0.055]),
        ...along(spine.slice(2).map(({ p }) => p), 0.3).map((p, i) => [...put([...p, 0.4]), -i, 0, 0.05]),
        ...head(0.13).map((p) => [...put([...p, 0.4]), 0, 0, 0.05]),
        ...[-1, 1].map((side) => [...lawn([side * 1.1, BOARD.z + h + 0.13, -0.05]), side, 1, 0.09]),
    ];
    return { points, ways, looks, bulbs: bulbs.flat(), count: points.length / 3, many: bulbs.length };
}


/* The words ------------------------------------------------------------------------------------------------ */

const LOUD = 'Impact, Haettenschweiler, "Anton", "Roboto Condensed", "Arial Narrow", "Arial Black", sans-serif';
const HAND = '"Cooper Black", "Bodoni MT Black", Rockwell, "Roboto Slab", Georgia, serif';

/* Paints all boards on one picture. Returns it, and a second one that says where the red letters glow. */
function paint(size) {
    const canvas = new OffscreenCanvas(size, size);
    const pen = canvas.getContext('2d');
    const shine = new OffscreenCanvas(size / 2, size / 4);
    const light = shine.getContext('2d');
    let seed = 11;
    const any = (low, high) => { seed = (seed * 16807) % 2147483647; return low + seed / 2147483647 * (high - low); };

    /* Letters with their middle at x and their feet at y. high: how high a capital is. They get narrower when there is more than wide. */
    function text(to, words, x, y, high, wide, paints, font = LOUD, weight = 900) {
        to.save();
        to.font = `${weight} 100px ${font}`;
        const { actualBoundingBoxAscent: tall } = to.measureText('H');
        const grow = high / tall;
        const squeeze = Math.min(1, wide / (to.measureText(words).width * grow));
        to.translate(x, y);
        to.scale(grow * squeeze, grow);
        to.textAlign = 'center';
        to.lineJoin = 'round';
        paints((dx, dy) => to.fillText(words, dx / grow / squeeze, dy / grow), (thick) => { to.lineWidth = thick / grow; to.strokeText(words, 0, 0); });
        to.restore();
        return to.measureText(words).width;
    }
    const shape = (to, points) => { to.beginPath(); points.forEach(([x, y]) => to.lineTo(x, y)); to.closePath(); };
    const star = (x, y, r, colour) => { shape(pen, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2; const far = i % 2 ? r * 0.45 : r; return [x + far * Math.cos(a), y + far * Math.sin(a)]; })); pen.fillStyle = colour; pen.fill(); };

    pen.scale(size / SHEET, size / SHEET);

    /* The sign, in centimetres from its middle, and from the ground up */
    pen.save();
    const each = AREAS.sign[2] / WIDE / 100;
    const place = (to, much) => { to.scale(much, much); to.translate(WIDE * 50, TOP * 100); };
    place(pen, each);
    const rim = (inset) => shape(pen, outline(inset).map(([a, z]) => [a * 100, -z * 100]));
    pen.fillStyle = '#e8a92c';
    pen.fillRect(-WIDE * 50, -TOP * 100, WIDE * 100, (TOP - LOW) * 100);
    rim(0.045);
    pen.fillStyle = '#b81220';
    pen.fill();
    rim(0.255);
    pen.fillStyle = '#f2b838';
    pen.fill();
    rim(0.29);
    pen.fillStyle = '#25060f';
    pen.fill();
    pen.save();
    pen.clip();
    for (let i = 0; i < 40; i += 2) { // rays from behind the name of the game
        const [a, b] = [i, i + 1].map((k) => k / 40 * 2 * Math.PI);
        shape(pen, [[0, -490], [600 * Math.cos(a), -490 + 600 * Math.sin(a)], [600 * Math.cos(b), -490 + 600 * Math.sin(b)]]);
        pen.fillStyle = '#5b0d1c';
        pen.fill();
    }
    const dark = pen.createRadialGradient(0, -490, 60, 0, -490, 420);
    dark.addColorStop(0, 'rgb(255 90 40 / 34%)');
    dark.addColorStop(0.5, 'rgb(120 10 20 / 12%)');
    dark.addColorStop(1, 'rgb(10 0 6 / 60%)');
    pen.fillStyle = dark;
    pen.fillRect(-WIDE * 50, -TOP * 100, WIDE * 100, (TOP - LOW) * 100);
    pen.restore();

    // The question follows the arch, so every letter has its own turn
    pen.save();
    pen.font = `700 100px ${HAND}`;
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    const tall = pen.measureText('B').actualBoundingBoxAscent;
    const letters = [...WORDS.ask].map((letter, i, all) => [letter, pen.measureText(all.slice(0, i).join('')).width + pen.measureText(letter).width / 2]);
    const long = pen.measureText(WORDS.ask).width;
    const grow = Math.min(40 / tall, 455 / long);
    const round = 640; // the circle that they stand on
    for (const outlined of [true, false]) for (const [letter, at] of letters) {
        pen.save();
        pen.translate(0, -662 + round);
        pen.rotate((at - long / 2) * grow / round);
        pen.translate(0, -round);
        pen.scale(grow, grow);
        pen.fillStyle = outlined ? '#14040a' : '#fff3d6';
        pen.strokeStyle = '#14040a';
        pen.lineWidth = 26;
        if (outlined) pen.strokeText(letter, 0, 0);
        pen.fillText(letter, 0, outlined ? 9 : 0);
        pen.restore();
    }
    pen.restore();

    text(pen, WORDS.play, 0, -577, 40, 210, (fill, line) => {
        pen.strokeStyle = '#14040a';
        line(9);
        pen.fillStyle = '#ffd25a';
        fill(0, 0);
    });
    for (const side of [-1, 1]) [[132, 13], [170, 9], [202, 6]].forEach(([far, r]) => star(side * far, -597, r, '#ffd25a'));

    /* The name of the game: letters that are full of blood, and it runs down from them */
    const [feet, cap, room] = [-424, 130, 624];
    const drops = [];
    {
        const test = new OffscreenCanvas(700, 12); // where a letter stands on the ground
        const look = test.getContext('2d', { willReadFrequently: true });
        text(look, WORDS.game, 350, 8, cap, room, (fill) => fill(0, 0));
        const dots = look.getImageData(0, 4, 700, 1).data;
        for (let x = 20; x < 680; x += any(17, 40)) {
            const spot = Math.round(x);
            const [left, right] = [-5, 5].map((by) => dots[(spot + by) * 4 + 3]);
            if (left > 200 && right > 200) drops.push([spot - 350, any(3, 5.4), any(9, 44)]);
        }
    }
    const drip = (to, more = 0) => {
        for (const [x, r, deep] of drops) {
            to.beginPath();
            to.moveTo(x - r * 2 - more, feet - 2);
            to.quadraticCurveTo(x - r - more, feet + 1, x - r * 0.8 - more, feet + deep * 0.6);
            to.arc(x, feet + deep, r + more, Math.PI, 0, true);
            to.quadraticCurveTo(x + r + more, feet + 1, x + r * 2 + more, feet - 2);
            to.closePath();
            to.fill();
        }
    };
    pen.fillStyle = '#12030a';
    drip(pen, 3.4);
    text(pen, WORDS.game, 0, feet, cap, room, (fill, line) => {
        pen.fillStyle = pen.strokeStyle = '#12030a';
        for (let i = 9; i > 0; i--) fill(i * 0.8, i);
        line(13);
    });
    const layer = new OffscreenCanvas(size, size); // the letters with their paint, before they go on the sign
    const over = layer.getContext('2d');
    over.scale(size / SHEET, size / SHEET);
    place(over, each);
    const blood = over.createLinearGradient(0, feet - cap, 0, feet);
    [[0, '#ffe58a'], [0.4, '#ffb52e'], [0.62, '#ff7a14'], [1, '#f04a10']].forEach(([at, colour]) => blood.addColorStop(at, colour));
    text(over, WORDS.game, 0, feet, cap, room, (fill) => { over.fillStyle = '#fff'; fill(0, 0); });
    over.globalCompositeOperation = 'source-in';
    over.fillStyle = blood;
    over.fillRect(-380, feet - cap - 10, 760, cap + 20);
    over.globalCompositeOperation = 'source-atop';
    over.fillStyle = '#c00812';
    over.beginPath();
    over.moveTo(-380, feet + 10);
    for (let x = -380; x <= 380; x += 4) over.lineTo(x, feet - 45 - 9 * Math.sin(x * 0.043) - 7 * Math.sin(x * 0.101 + 1) - 4 * Math.sin(x * 0.23));
    over.lineTo(380, feet + 10);
    over.fill();
    over.globalCompositeOperation = 'source-over';
    over.fillStyle = '#c00812';
    drip(over);
    over.fillStyle = 'rgb(255 190 180 / 85%)'; // wet
    for (const [x, r, deep] of drops) { over.beginPath(); over.ellipse(x - r * 0.35, feet + deep - 1, r * 0.22, r * 0.55, 0, 0, 7); over.fill(); }
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(layer, 0, 0);
    pen.restore();

    // What kind of game it is, on a ribbon
    const [y, half] = [-352, 262];
    for (const side of [-1, 1]) {
        shape(pen, [[side * 318, y - 14], [side * (half - 24), y - 14], [side * (half - 24), y + 34], [side * 318, y + 34], [side * 296, y + 10]]);
        pen.fillStyle = '#0a4a46';
        pen.fill();
        shape(pen, [[side * (half - 24), y + 24], [side * half, y + 24], [side * (half - 24), y + 34]]);
        pen.fillStyle = '#04211f';
        pen.fill();
    }
    pen.fillStyle = '#0f8478';
    pen.fillRect(-half, y - 24, half * 2, 48);
    pen.fillStyle = '#ffd25a';
    for (const by of [-20, 17.5]) pen.fillRect(-half, y + by, half * 2, 2.5);
    text(pen, WORDS.kind, 0, y + 12.5, 25, 480, (fill) => { pen.fillStyle = '#04211f'; fill(1.5, 2); pen.fillStyle = '#fff6df'; fill(0, 0); });
    pen.restore();

    /* The plank and the board with the warning: yellow and black, so that nobody misses them */
    const stripes = (x, y_, w, h, wide) => {
        pen.save();
        pen.beginPath();
        pen.rect(x, y_, w, h);
        pen.clip();
        pen.fillStyle = '#f7c21b';
        pen.fillRect(x, y_, w, h);
        pen.fillStyle = '#15120d';
        for (let at = x - h - wide; at < x + w + h; at += wide * 2) { shape(pen, [[at, y_ + h], [at + wide, y_ + h], [at + wide + h, y_], [at + h, y_]]); pen.fill(); }
        pen.restore();
    };
    const triangle = (x, foot, high) => { // with the "!"
        const wide = high * 0.58;
        pen.lineJoin = 'round';
        shape(pen, [[x - wide, foot], [x + wide, foot], [x, foot - high]]);
        pen.fillStyle = pen.strokeStyle = '#15120d';
        pen.lineWidth = high * 0.12;
        pen.fill();
        pen.stroke();
        pen.fillStyle = '#f7c21b';
        shape(pen, [[x - high * 0.075, foot - high * 0.68], [x + high * 0.075, foot - high * 0.68], [x + high * 0.04, foot - high * 0.28], [x - high * 0.04, foot - high * 0.28]]);
        pen.fill();
        pen.beginPath();
        pen.arc(x, foot - high * 0.14, high * 0.07, 0, 7);
        pen.fill();
    };

    const [px, py, pw, ph] = AREAS.plank;
    stripes(px, py, pw, ph, 34);
    pen.fillStyle = '#f7c21b';
    pen.fillRect(px + 74, py, pw - 148, ph);
    text(pen, WORDS.risk, px + pw / 2, py + ph / 2 + 30, 60, pw - 330, (fill) => { pen.fillStyle = '#15120d'; fill(0, 0); });
    for (const side of [-1, 1]) triangle(px + pw / 2 + side * (pw / 2 - 122), py + 79, 58);

    const [bx, by, bw, bh] = AREAS.board;
    const middle = bx + bw / 2;
    stripes(bx, by, bw, bh, 52);
    pen.fillStyle = '#f7c21b';
    pen.fillRect(bx + 46, by + 46, bw - 92, bh - 92);
    text(pen, WORDS.warning, middle, by + 212, 118, 560, (fill) => { pen.fillStyle = '#15120d'; fill(0, 0); });
    for (const side of [-1, 1]) triangle(middle + side * 392, by + 208, 122);
    pen.fillStyle = '#c1121f';
    pen.fillRect(bx + 46, by + 246, bw - 92, 118);
    text(pen, WORDS.risk, middle, by + 338, 66, bw - 190, (fill) => { pen.fillStyle = '#fff6df'; fill(0, 0); });
    WORDS.advice.forEach((line, i) => text(pen, line, middle, by + 450 + i * 88, 52, bw - 170, (fill) => { pen.fillStyle = '#15120d'; fill(0, 0); }, 'Arial, Roboto, Helvetica, sans-serif', 700));

    /* The red letters again, only as light */
    light.fillStyle = '#000';
    light.fillRect(0, 0, size, size);
    light.scale(size / 2 / SHEET, size / 2 / SHEET);
    place(light, each);
    light.filter = `blur(${size / 180}px)`;
    light.fillStyle = 'rgb(255 255 255 / 60%)';
    text(light, WORDS.game, 0, feet, cap, room, (fill) => fill(0, 0));
    light.filter = 'none';
    light.fillStyle = 'rgb(255 255 255 / 80%)';
    text(light, WORDS.game, 0, feet, cap, room, (fill) => fill(0, 0));
    drip(light);
    return [canvas, shine];
}


/* Drawing -------------------------------------------------------------------------------------------------- */

const HERE = `const float MIDDLE = ${MIDDLE.toFixed(2)}, FACE = ${FACE.toFixed(2)};
    float onSign(vec2 p) { // how far it is to the edge of the sign, and less than 0 beside it. p: to the right of whoever reads it, and up
        float arch = abs(p.x) < ${ARCH.toFixed(2)} ? ${CREST.toFixed(2)} * sqrt(1. - p.x * p.x / ${(ARCH * ARCH).toFixed(4)}) : 0.;
        return min(${(WIDE / 2).toFixed(2)} - abs(p.x), min(p.y - ${LOW.toFixed(2)}, ${SHOULDER.toFixed(2)} + arch - p.y));
    }`;

const shaders = (HEAD) => ({
    sign: [`#version 300 es
        layout(location = 0) in vec3 point; layout(location = 1) in vec3 way; layout(location = 2) in vec3 look; uniform mat4 clip;
        out vec3 at, normal; out vec2 spot; flat out int kind;
        void main() { at = point; normal = way; spot = look.yz; kind = int(look.x + .5); gl_Position = clip * vec4(point, 1); }`, `${HEAD}
        in vec3 at, normal; in vec2 spot; flat in int kind; uniform sampler2D words, shine; uniform vec3 air, sun, from; uniform float bulbs, moves;
        vec3 hex(int v) { return pow(vec3(v >> 16 & 255, v >> 8 & 255, v & 255) / 255., vec3(2.2)); }
        void main() {
            vec3 n = normalize(normal), paint, extra = vec3(0); vec2 gloss = vec2(.063, .35);
            float worn = texture(grain, vec2(at.x + at.y, at.z) * .31).r;
            if (kind == 0) {
                paint = pow(texture(words, spot).rgb, vec3(2.2));
                if (spot.y < ${(AREAS.sign[3] / SHEET).toFixed(4)}) { // the name of the game glows. Now and then its light fails for a moment.
                    float when = mod(time, 9.), breath = 1. - moves * (.14 + .14 * sin(time * 1.7) + .55 * (exp(-pow((when - 4.) / .07, 2.)) + exp(-pow((when - 4.5) / .1, 2.))));
                    extra = vec3(1., .10, .02) * texture(shine, spot * vec2(1, 2)).r * bulbs * .55 * breath;
                }
            } else if (kind == 1) { // red and white, around and up
                float turn = spot.x + spot.y * .9, wide = fwidth(spot.y) * .9 + .004, f = abs(fract(turn) - .5);
                paint = mix(hex(0xc4141f), hex(0xf6ead2), smoothstep(.25 - wide, .25 + wide, f));
            } else if (kind == 2) { paint = hex(0xd9982a); gloss = vec2(.4, .3); }
            else if (kind == 3) {
                float board = spot.y * 4.5, line = smoothstep(.0, .06, abs(fract(board) - .5));
                paint = mix(hex(0x2c1a12), hex(0x6b452c), .25 + .6 * texture(grain, vec2(spot.x * .13, spot.y * 2.1 + floor(board + .5) * .37)).g) * mix(.35, 1., line);
                gloss = vec2(0, 1);
            } else if (kind == 4) { paint = hex(0x23222b); gloss = vec2(.12, .4); }
            else paint = kind == 5 ? hex(0xb81220) : hex(0xffc83c);
            paint *= mix(.84, 1.08, worn);
            float near = at.z > ${LOW.toFixed(2)} ? 1. : exp((at.z - ${LOW.toFixed(2)}) * .55); // the bulbs hang up there, so it gets darker below them
            vec3 lit = air * (.86 + .14 * n.z) + sun * max(dot(n, from), 0.) + vec3(1., .76, .46) * bulbs * near * (n.y > -.5 ? 1. : .12);
            colour = vec4(tone(shiny(paint * lit, at, n, gloss, dot(lit, vec3(.6))) + extra), 1);
        }`],

    /* The bulbs with the glow around them. Three groups take turns, slowly enough for everybody's eyes. */
    bulbs: [`#version 300 es
        layout(location = 0) in vec2 corner; layout(location = 1) in vec4 bulb; layout(location = 2) in vec2 look; uniform mat4 clip; uniform vec3 right, up, eye; uniform float time, moves;
        out vec2 here; flat out float level, large, hue;
        void main() {
            hue = look.x; large = look.y; here = corner * large * 7.;
            float wave = .5 + .5 * sin(6.28318 * (hue > .5 ? time * .6 + bulb.w * .25 : bulb.w / 3. - time * .7));
            level = mix(.85, mix(.3, 1., smoothstep(.15, .85, wave)), moves);
            vec3 at = bulb.xyz + normalize(eye - bulb.xyz) * .1;
            gl_Position = clip * vec4(at + (normalize(right) * here.x + normalize(up) * here.y), 1);
        }`, `#version 300 es
        precision highp float; in vec2 here; flat in float level, large, hue; out vec4 colour; uniform float glow, air;
        void main() {
            float far = length(here), wide = fwidth(here.x) * .75, core = 1. - smoothstep(large - wide, large + wide, far), halo = max(1. - far / large / 7., 0.);
            vec3 tint = hue > .5 ? vec3(1., .46, .08) : vec3(1., .74, .36);
            vec3 glass = mix(tint * .95, vec3(1., .97, .86), smoothstep(large, 0., far) * (hue > .5 ? .5 : 1.)) * mix(.45 + .25 * air, 1., level);
            colour = vec4(glass * core + tint * halo * halo * halo * glow * level * (1. - core), core);
        }`],

    /* What the sign does to the ground: its shadow, the light of its bulbs, and on the tiles of the path you see it once more */
    pool: [`#version 300 es
        layout(location = 0) in vec2 corner; uniform mat4 clip; out vec3 at;
        ${HERE}
        void main() { at = vec3(MIDDLE + corner.x * 9., FACE + 3.5 + corner.y * 9.5, .07); gl_Position = clip * vec4(at, 1); }`, `${HEAD}
        ${HERE}
        in vec3 at; uniform sampler2D words; uniform vec3 from; uniform float shadow, bulbs;
        void main() {
            float dark = 0.;
            if (shadow > 0.) for (int i = 0; i < 9; i++) { // soft at its edge
                vec3 to = from + vec3(ivec3(i % 3 - 1, 0, i / 3 - 1)) * .014;
                vec3 hit = at + to * (FACE - at.y) / to.y;
                if (at.y > FACE && onSign(vec2(MIDDLE - hit.x, hit.z)) > 0.) dark += shadow / 9.;
            }
            vec2 away = (at.xy - vec2(MIDDLE, FACE + 1.6)) / vec2(6.2, 5.4);
            vec3 more = vec3(1., .52, .2) * pow(max(1. - dot(away, away), 0.), 2.) * bulbs * .2;
            vec3 way = normalize(at - eye), back = vec3(way.xy, -way.z);
            float path = 1. - smoothstep(1.5, 1.6, abs(at.x - MIDDLE)), reach = (FACE - at.y) / back.y;
            if (path > 0. && reach > 0. && at.y > FACE) {
                vec3 hit = at + back * reach; vec2 p = vec2(MIDDLE - hit.x, hit.z) + (texture(grain, at.xy * .7).rg - .5) * .25;
                more += smoothstep(0., .9, onSign(p)) * pow(textureLod(words, vec2(p.x / ${WIDE.toFixed(2)} + .5, (${TOP.toFixed(2)} - p.y) / ${(WIDE / AREAS.sign[2] * SHEET).toFixed(4)}), 5.5).rgb, vec3(1.3)) * path * bulbs * (.10 + .7 * pow(1. - abs(way.z), 4.));
            }
            colour = vec4(more, dark);
        }`],
});

/* Puts the sign into the clinic that walk.js draws */
export function raise(gl, { compile, bundle, HEAD, small }) {
    compile(shaders(HEAD));
    const { points, ways, looks, bulbs, count, many } = build();
    const shapes = bundle([[new Float32Array(points), 3], [new Float32Array(ways), 3], [new Float32Array(looks), 3]]);
    const row = (from, wide) => new Float32Array(Array.from({ length: many }, (_, i) => bulbs.slice(i * 6 + from, i * 6 + from + wide)).flat());
    const lamps = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2], [row(0, 4), 4], [row(4, 2), 2]]);
    gl.bindVertexArray(lamps);
    for (const i of [1, 2]) gl.vertexAttribDivisor(i, 1);
    gl.bindVertexArray(null);
    const square = bundle([[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);

    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const [words, shine] = paint(small ? SHEET / 2 : SHEET).map((canvas) => {
        const made = gl.createTexture();
        gl.activeTexture(gl.TEXTURE15);
        gl.bindTexture(gl.TEXTURE_2D, made);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [name, value] of [['MIN_FILTER', gl.LINEAR_MIPMAP_LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], value);
        if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        return made;
    });
    const pictures = (at) => [['words', words, 15], ['shine', shine, 1]].forEach(([name, picture, unit]) => { // 1 belongs to the 360° pictures, which put theirs back
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, picture);
        gl.uniform1i(at[name], unit);
    });

    const here = (seen) => seen([MIDDLE - 1, FACE, 3.8], 7.5);
    return {
        /* The sign itself */
        draw({ use, light, seen, moves }) {
            if (!here(seen)) return;
            const { air, sun, from, bulbs: power } = SKIES[light.sky];
            const at = use('sign');
            pictures(at);
            gl.uniform3fv(at.air, air);
            gl.uniform3fv(at.sun, sun);
            gl.uniform3fv(at.from, from);
            gl.uniform1f(at.bulbs, power);
            gl.uniform1f(at.moves, moves);
            gl.bindVertexArray(shapes);
            gl.drawArrays(gl.TRIANGLES, 0, count);
        },
        /* Its light, after everything that is not see-through. walk.js has set up blending already. */
        shine({ use, light, seen, right, up, moves }) {
            if (!here(seen) && !seen([MIDDLE, FACE + 3.5, 0], 13)) return;
            const { from, bulbs: power, glow, shadow, air } = SKIES[light.sky];
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            let at = use('pool');
            pictures(at);
            gl.uniform3fv(at.from, from);
            gl.uniform1f(at.shadow, shadow);
            gl.uniform1f(at.bulbs, power);
            gl.bindVertexArray(square);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            at = use('bulbs');
            gl.uniform3fv(at.right, right);
            gl.uniform3fv(at.up, up);
            gl.uniform1f(at.glow, glow);
            gl.uniform1f(at.air, air[1]);
            gl.uniform1f(at.moves, moves);
            gl.bindVertexArray(lamps);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many);
        },
    };
}


/* Walking and pressing ------------------------------------------------------------------------------------- */

/* The map of the walls does not know the sign yet: you cannot walk through its poles, the head of the arrow and the board with the warning.
   Each is a line on the ground from one spot to another, and half as thick as it is. */
export function block(walls, [x0, y0, cell, wide, high]) {
    const [c, s] = [Math.cos(BOARD.turn), Math.sin(BOARD.turn)];
    const lines = [
        ...[-1, 1].map((side) => [[MIDDLE + side * POLES, FACE - 0.29], [MIDDLE + side * POLES, FACE - 0.29], 0.22]),
        [[MIDDLE - 3.2, FACE + 0.27], [MIDDLE - 4.4, FACE + 0.27], 0.1],
        [[BOARD.at[0] - c * 1.5, BOARD.at[1] - s * 1.5], [BOARD.at[0] + c * 1.5, BOARD.at[1] + s * 1.5], 0.12],
    ];
    for (const [[ax, ay], [bx, by], thick] of lines) {
        const reach = 255 * 0.02 + thick; // further away the map does not count
        const [i0, i1] = [Math.min(ax, bx) - reach, Math.max(ax, bx) + reach].map((x) => Math.min(Math.max(Math.round((x - x0) / cell), 0), wide));
        const [j0, j1] = [Math.min(ay, by) - reach, Math.max(ay, by) + reach].map((y) => Math.min(Math.max(Math.round((y - y0) / cell), 0), high));
        const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
            const [x, y] = [x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell];
            const part = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long, 0), 1);
            const far = Math.max(Math.hypot(x - ax - part * (bx - ax), y - ay - part * (by - ay)) - thick, 0);
            walls[j * wide + i] = Math.min(walls[j * wide + i], Math.round(far / 0.02));
        }
    }
}

/* Whether somebody who stands at eye and presses in the direction way presses the sign, the plank under it or the arrow */
export function onSign([ex, ey, ez], [x, y, z]) {
    const long = (FACE + THICK - ey) / y;
    if (!(long > 0) || ey < FACE) return false;
    const [a, up] = [MIDDLE - ex - x * long, ez + z * long];
    if (Math.abs(a) < WIDE / 2 && up > LOW && up < SHOULDER + (Math.abs(a) < ARCH ? CREST * Math.sqrt(1 - (a / ARCH) ** 2) : 0)) return true;
    if (Math.abs(a) < PLANK.wide / 2 && Math.abs(up - PLANK.z) < PLANK.high / 2) return true;
    return spine.some(({ p }) => Math.hypot(a - p[0], up - p[1]) < 0.4) || head().some((p) => Math.hypot(a - p[0], up - p[1]) < 0.4);
}
