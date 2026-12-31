/* Cuts what comes out of the door of the school (public/js/grab.js) out of the horror game: node design/login-scene/grab.mjs
   An arm of the nurse with her hand, her head, and the long mouth behind her face. Guests must not get the whole game before they log in, and it is 23 MB.
   This writes public/images/clinic/grab.bin. Run it again when the nurse changes. The pictures are cut with PowerShell, so it needs Windows. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { HELD, makeMaw } from '../../resources/js/maze/maw.js';
import { M, Shape } from '../../resources/js/maze/models.js';

const root = join(import.meta.dirname, '../..');
const pack = readFileSync(join(root, 'resources/maze/house.pack'));
const long = pack.readUInt32LE(0);
const { files, nurse } = JSON.parse(pack.subarray(4, 4 + long));
const start = 4 + long + ((4 - (long % 4)) % 4);
const file = (name) => pack.subarray(start + files[name][0], start + files[name][0] + files[name][1]);

const CUT = [0.555, 0.1, 0.445, 0.9]; // the part of her skin that is needed: her left arm and her head
export const KIND = { skin: 0, eye: 1, teeth: 2, hair: 3, meat: 4, cap: 5, fang: 6, wet: 7, tube: 8 };
const { abs, atan2, cos, hypot, max, min, PI, sign, sin } = Math;
const minus = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const unit = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };

/* All points of her, close up */
const [{ from, points, faces }] = nurse.lods;
const body = file('nurse');
const view = new DataView(body.buffer, body.byteOffset + from, points * 44 + faces * 4);
const all = Array.from({ length: points }, (_, i) => {
    const at = i * 44;
    return {
        p: [0, 4, 8].map((k) => view.getFloat32(at + k, true)), n: [12, 13, 14].map((k) => view.getInt8(at + k) / 127), shade: view.getInt8(at + 15) / 127,
        uv: [16, 20].map((k) => view.getFloat32(at + k, true)), kind: view.getUint8(at + 24), low: view.getUint8(at + 25) / 255,
    };
});
const corners = Uint32Array.from({ length: faces }, (_, i) => view.getUint32(points * 44 + i * 4, true));

/* Takes the faces whose three corners are wanted */
function take(wanted) {
    const [spots, made, number] = [[], [], new Map()];
    for (let i = 0; i < faces; i += 3) {
        const three = [...corners.subarray(i, i + 3)];
        if (!three.every((k) => wanted(all[k]))) continue;
        for (const k of three) { if (!number.has(k)) { number.set(k, spots.length); spots.push({ ...all[k] }); } made.push(number.get(k)); }
    }
    return { spots, made };
}

/* 1. The arm, laid along its own axes: across the hand, out of the palm, and along the fingers. The wrist is at 0. */
const [elbow, wrist] = [[0.219, 1.1, 0], [0.257, 0.875, 0.012]];
const along = unit(minus(wrist, elbow));
const FROM = -0.19;
const arm = take(({ p, kind }) => kind === 0 && p[0] > 0.17 && p[1] < 1.09 && dot(minus(p, wrist), along) > FROM);
{
    // Out of the palm is where the hand is thinnest
    const hand = arm.spots.map(({ p }) => minus(p, wrist)).filter((d) => dot(d, along) > 0.02);
    const flat = hand.map((d) => minus(d, along.map((v) => v * dot(d, along))));
    const middle = [0, 1, 2].map((k) => flat.reduce((sum, d) => sum + d[k], 0) / flat.length);
    const side = unit(cross(along, [0, 0, 1]));
    const other = cross(along, side);
    let best = [Infinity];
    for (let a = 0; a < PI; a += PI / 360) {
        const way = side.map((v, i) => v * cos(a) + other[i] * sin(a));
        const wide = flat.reduce((sum, d) => sum + dot(minus(d, middle), way) ** 2, 0);
        if (wide < best[0]) best = [wide, way];
    }
    let [, out] = best;
    const mean = (low, high) => { const some = hand.filter((d) => dot(d, along) > low && dot(d, along) < high); return some.reduce((sum, d) => sum + dot(d, out), 0) / some.length; };
    if (mean(0.15, 0.3) < mean(0.03, 0.08)) out = out.map((v) => -v); // relaxed fingers bend to the palm
    const across = cross(out, along);
    for (const one of arm.spots) { const d = minus(one.p, wrist); [one.p, one.n] = [[dot(d, across), dot(d, out), dot(d, along)], [dot(one.n, across), dot(one.n, out), dot(one.n, along)]]; }
}
const longest = max(...arm.spots.map(({ p }) => p[2]));
const cut_ = arm.spots.filter(({ p }) => p[2] < FROM + 0.03);
const [middleU, middleV] = [0, 1].map((k) => (max(...cut_.map(({ p }) => p[k])) + min(...cut_.map(({ p }) => p[k]))) / 2);
const [wideU, wideV] = [0, 1].map((k) => (max(...cut_.map(({ p }) => p[k])) - min(...cut_.map(({ p }) => p[k]))) / 2);

/* The rest of the arm is as long as it must be. x and y go around it, and z from 0 (in the dark) to 1 (where the real arm begins). */
{
    const [rings, sides, first] = [90, 14, arm.spots.length];
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
        const a = j / sides * 2 * PI;
        arm.spots.push({ p: [cos(a), sin(a), i / rings], n: [cos(a), sin(a), 0], shade: 1, uv: [CUT[0], CUT[1]], kind: KIND.tube, low: 0 });
        if (i && j) { const k = first + i * (sides + 1) + j; arm.made.push(k - sides - 2, k - sides - 1, k - 1, k - sides - 1, k, k - 1); }
    }
}

/* 2. The head */
const head = take(({ p, kind }) => (kind <= 2 || kind === 5) && p[1] > 1.452 && abs(p[0]) < 0.12);
const outline = new Map(); // how far her face stands out along the middle, as in flesh.js
for (const { p: [x, y, z], kind } of all) {
    if (kind || abs(x) > 0.0016 || y < 1.47 || y > 1.746 || z < 0) continue;
    const step = Math.round(y / 0.004);
    if (!(outline.get(step)?.[1] > z)) outline.set(step, [y, z]);
}
Shape.prototype.pack = function pack() { return this; };
const maw = makeMaw([...outline.values()].sort((a, b) => a[0] - b[0]));
{
    const first = head.spots.length;
    for (let i = 0; i < maw.points.length / 13; i++) {
        const [x, y, z, nx, ny, nz, u, v, , , , made, shade] = maw.points.slice(i * 13, i * 13 + 13);
        const cell = Array.isArray(maw.cells[i]) ? maw.cells[i] : [maw.cells[i], maw.cells[i], 255, 0];
        head.spots.push({ p: [x, y, z], n: unit([nx, ny, nz]), shade, uv: [u, v], kind: made === M.enamel ? KIND.fang : made === M.meat ? KIND.meat : KIND.wet, low: 0, part: cell[0], other: cell[1], share: cell[2] / 255, maw: true });
    }
    head.made.push(...maw.faces.map((k) => k + first));
}
/* Her hair hangs down, and at the front it goes to the sides. In the game it moves, and here it only hangs. */
let seed = 7;
const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (const [x, y, z] of nurse.roots) for (let k = 0; k < 3; k++) {
    const [turn, long_, wide, away, first] = [atan2(x, z), 0.24 + 0.24 * roll(), 0.006 + 0.007 * roll(), 0.004 + 0.022 * roll(), head.spots.length];
    const to = abs(turn) < 1.05 ? (sign(turn) || (roll() < 0.5 ? 1 : -1)) * (1.05 + 0.35 * roll()) : turn + (roll() - 0.5) * 0.3;
    const id = roll();
    for (let i = 0; i <= 9; i++) {
        const t = i / 9;
        const a = turn + (to - turn) * min(1, t * 3.2) + 0.05 * sin(t * 9 + id * 40);
        const grow = min(1, t * 5);
        const r = [0.088 + away + 0.02 * t, 0.102 + away + 0.012 * t];
        const middle = [x + (sin(a) * r[0] - x) * grow, y + 0.012 * sin(min(1, t * 5) * PI) - long_ * t ** 1.15, z + (cos(a) * r[1] - 0.012 - z) * grow];
        for (const s of [-1, 1]) head.spots.push({ p: [middle[0] + cos(a) * wide * s, middle[1], middle[2] - sin(a) * wide * s], n: [sin(a), 0.15, cos(a)], shade: t, uv: [id, (s + 1) / 2], kind: KIND.hair, low: 0 });
        if (i) { const v = first + i * 2; head.made.push(v - 2, v - 1, v, v - 1, v + 1, v); }
    }
}

/* 3. All of it as small numbers, 20 bytes for one point */
function small({ spots, made }) {
    if (spots.length > 65535) throw new Error(`${spots.length} points are too many`);
    const [lo, hi] = [min, max].map((which) => [0, 1, 2].map((k) => spots.reduce((v, { p }) => which(v, p[k]), which === min ? Infinity : -Infinity)));
    const bytes = Buffer.alloc(spots.length * 20);
    spots.forEach(({ p, n, shade, uv, kind, low, part = 0, other = 0, share = 1, maw: inner }, i) => {
        const at = i * 20;
        p.forEach((v, k) => bytes.writeUInt16LE(Math.round((v - lo[k]) / (hi[k] - lo[k]) * 65535), at + k * 2));
        bytes.writeUInt8(kind, at + 6);
        bytes.writeUInt8(part + other * 4 + (inner ? 16 : 0), at + 7);
        n.forEach((v, k) => bytes.writeInt8(Math.round(max(-1, min(1, v)) * 127), at + 8 + k));
        bytes.writeInt8(Math.round(max(0, min(1, shade)) * 127), at + 11);
        const on = kind === KIND.skin ? [(uv[0] - CUT[0]) / CUT[2], (uv[1] - CUT[1]) / CUT[3]] : uv;
        on.forEach((v, k) => bytes.writeInt16LE(Math.round(max(-4, min(4, v)) * 8191), at + 12 + k * 2)); // from -4 to 4
        bytes.writeUInt8(Math.round(low * 255), at + 16);
        bytes.writeUInt8(Math.round(share * 255), at + 17);
    });
    return { lo, hi, points: spots.length, faces: made.length, bytes: Buffer.concat([bytes, Buffer.from(Uint16Array.from(made).buffer)]) };
}

/* 4. The pictures of her skin: its colour, and how deep a spot lies */
const place = mkdtempSync(join(tmpdir(), 'grab-'));
writeFileSync(join(place, 'colour.webp'), file('nurse_skin.a'));
writeFileSync(join(place, 'deep.webp'), file('nurse_skin.d'));
execFileSync('powershell', ['-NoProfile', '-Command', `
    $ErrorActionPreference = 'Stop'; Add-Type -AssemblyName PresentationCore
    foreach ($one in @('colour', 0, 0, 1, 74), @('deep', 0.5, 0.5, 0.5, 70)) {
        $all = [System.Windows.Media.Imaging.BitmapFrame]::Create([Uri]"${place}\\$($one[0]).webp", 'None', 'OnLoad'); $wide = $all.PixelWidth
        $size = $wide * $one[3]
        $box = New-Object System.Windows.Int32Rect ([int]($wide * $one[1] + $size * ${CUT[0]})), ([int]($wide * $one[2] + $size * ${CUT[1]})), ([int][Math]::Floor($size * ${CUT[2]})), ([int][Math]::Floor($size * ${CUT[3]}))
        $part = New-Object System.Windows.Media.Imaging.CroppedBitmap $all, $box
        if ($one[0] -eq 'deep') { $part = New-Object System.Windows.Media.Imaging.FormatConvertedBitmap $part, ([System.Windows.Media.PixelFormats]::Gray8), $null, 0 }
        $to = New-Object System.Windows.Media.Imaging.JpegBitmapEncoder; $to.QualityLevel = $one[4]; $to.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($part))
        $file = [IO.File]::Create("${place}\\$($one[0]).jpg"); $to.Save($file); $file.Close()
    }`], { stdio: 'inherit' });
const pictures = { colour: readFileSync(join(place, 'colour.jpg')), deep: readFileSync(join(place, 'deep.jpg')), parts: file('nurse_parts.a') };
rmSync(place, { recursive: true });

/* 5. One file: four bytes with the length of the list, the list, the pictures, and the shapes, which are zipped */
const shapes = { arm: small(arm), head: small(head) };
const list = { long: longest, from: FROM, cut: [middleU, middleV, wideU, wideV], eye: nurse.eyes[0], jaw: nurse.jaw, held: HELD, files: {}, shapes: {} };
let at = 0;
const pieces = [];
for (const [name, bytes] of Object.entries(pictures)) { list.files[name] = [at, bytes.length]; pieces.push(bytes); at += bytes.length; }
let inside = 0;
for (const [name, { bytes, ...rest }] of Object.entries(shapes)) { const gap = (4 - (bytes.length % 4)) % 4; list.shapes[name] = { ...rest, from: inside }; shapes[name].bytes = Buffer.concat([bytes, Buffer.alloc(gap)]); inside += bytes.length + gap; }
const zipped = gzipSync(Buffer.concat(Object.values(shapes).map(({ bytes }) => bytes)), { level: 9 });
list.files.shapes = [at, zipped.length];
const words = Buffer.from(JSON.stringify(list));
const size = Buffer.alloc(4);
size.writeUInt32LE(words.length);
const done = Buffer.concat([size, words, ...pieces, zipped]);
writeFileSync(join(root, 'public/images/clinic/grab.bin'), done);
console.log(`grab.bin: ${(done.length / 1e3).toFixed(0)} KB. ${Object.entries(list.files).map(([name, [, much]]) => `${name} ${(much / 1e3).toFixed(0)}`).join(', ')}. Points: ${Object.entries(list.shapes).map(([name, { points: n, faces: f }]) => `${name} ${n} (${f / 3} faces)`).join(', ')}. Hand ${longest.toFixed(3)} m, cut ${list.cut.map((v) => v.toFixed(4))}`);
