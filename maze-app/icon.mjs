/* The icon: the cross of the clinic, with blood that runs down. One drawing, for Android (vector) and to look at (svg). 108 x 108; a phone shows the middle 72. */
const dot = (x, y, r, tall = 1) => `M${x - r},${y} a${r},${r * tall} 0 1,0 ${r * 2},0 a${r},${r * tall} 0 1,0 ${-r * 2},0 z`;
const CROSS = 'M44,28 q0,-2 2,-2 h16 q2,0 2,2 v16 h16 q2,0 2,2 v16 q0,2 -2,2 h-16 v16 q0,2 -2,2 h-16 q-2,0 -2,-2 v-16 h-16 q-2,0 -2,-2 v-16 q0,-2 2,-2 h16 z';
const BLOOD = [
    'M44,28 q0,-2 2,-2 h16 q2,0 2,2 V39 c0,3 -3.4,3 -3.4,0 V36 c0,-2 -2.6,-2 -2.6,0 V53 c0,3.6 -4.4,3.6 -4.4,0 V39 c0,-2.2 -3,-2.2 -3,0 V44 c0,2.8 -3.4,2.8 -3.4,0 V37 c0,-1.8 -3.2,-1.8 -3.2,0 z',
    'M26,46 q0,-2 2,-2 H44 V50 c0,2 -2.6,2 -2.6,0 V49.5 c0,-1.8 -2.4,-1.8 -2.4,0 V70 c0,3.8 -4.6,3.8 -4.6,0 V51 c0,-2 -2.6,-2 -2.6,0 V58 c0,2.6 -3,2.6 -3,0 V50 c0,-1.8 -2.8,-1.8 -2.8,0 z',
    'M64,44 H80 q2,0 2,2 V57 c0,2.8 -3.2,2.8 -3.2,0 V50 c0,-1.8 -2.6,-1.8 -2.6,0 V73 c0,3.8 -4.6,3.8 -4.6,0 V51 c0,-2 -3,-2 -3,0 V55 c0,2.6 -4.6,2.6 -4.6,0 z',
    'M44,75 c3,-2.4 5,1.4 9,-.2 c4,-1.8 7,-1 11,1 V80 q0,2 -2,2 H61.4 V85 c0,3.2 -4.2,3.2 -4.2,0 V82 H50.6 V83.6 c0,2.4 -3,2.4 -3,0 V82 H46 q-2,0 -2,-2 z',
    dot(36.7, 78.4, 1.5, 1.35), dot(73.9, 81, 1.4, 1.35), dot(60, 60, 1.5), dot(56.6, 63.6, 0.8), dot(48.4, 58, 1.1), dot(47, 67.6, 1.7, 0.9), dot(50.4, 70.4, 0.7), dot(61.4, 68, 0.9), dot(86, 41, 1), dot(24, 40.6, 0.8), dot(68, 37, 0.9), dot(40, 33.4, 1.2), dot(37.4, 36.6, 0.6),
].join(' ');
const DARK = 'M44,28 q0,-2 2,-2 h16 q2,0 2,2 v1.6 c-6,2.6 -13,-.8 -20,1.4 z M26,46 q0,-2 2,-2 h16 v2.2 c-6,1.6 -12,-.6 -18,1.4 z M64,44 h16 q2,0 2,2 v1.6 c-6,1.4 -12,-1.4 -18,.6 z M44,80 v-1 c7,1.6 13,-1.4 20,.4 v.6 q0,2 -2,2 h-16 q-2,0 -2,-2 z';
const SHINE = 'M55,41 V52 M36,53 V69 M73.2,54 V72 M48.4,39.5 V43.4 M79.9,51 V56 M30,51.5 V57'; // wet light on the drops
const DIRT = 'M46,46.4 c2,3 .4,7 1.4,12 M62.6,47 c-1.6,5 .6,9 -.8,14 M45.6,66 c1,3 0,5 .8,8 M66,60.6 c5,1 9,-.6 14,.6 M41,61.8 c-3,-.8 -7,.6 -13,0';

const fade = (name, kind, stops) => `<aapt:attr name="android:${name}"><gradient ${kind}>${stops.map(([at, colour]) => `<item android:offset="${at}" android:color="${colour}"/>`).join('')}</gradient></aapt:attr>`;
const whole = (text) => text.replace(/pathData="[^"]*"/g, (d) => d.replace(/(^|[^\d])\.(\d)/g, '$10.$2'));
const vector = (inside) => `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">${whole(inside)}</vector>\n`;
const line = (d, colour, wide) => `<path android:pathData="${d}" android:strokeColor="${colour}" android:strokeWidth="${wide}" android:strokeLineCap="round"/>`;
const PAPER = [[0, '#fff3ebda'], [0.55, '#ffd8cbb3'], [1, '#ff9d8d74']];
const RED = [[0, '#ff8f0b08'], [0.45, '#ffc3140d'], [1, '#ff7d0806']];
const NIGHT = [[0, '#ff4a0907'], [0.6, '#ff1c0504'], [1, '#ff080303']];

export const back = vector(`<path android:pathData="M0,0h108v108h-108z">${fade('fillColor', 'android:type="radial" android:centerX="54" android:centerY="50" android:gradientRadius="58"', NIGHT)}</path>`);
export const front = vector(`<path android:pathData="${CROSS}">${fade('fillColor', 'android:startX="34" android:startY="26" android:endX="72" android:endY="84"', PAPER)}</path>${line(DIRT, '#4d5a3a22', 1.1)}<path android:pathData="${BLOOD}">${fade('fillColor', 'android:startX="54" android:startY="26" android:endX="54" android:endY="86"', RED)}</path><path android:pathData="${DARK}" android:fillColor="#73400303"/>${line(SHINE, '#8cff6a58', 0.8)}`);

const stops = (list) => list.map(([at, colour]) => `<stop offset="${at}" stop-color="#${colour.slice(3)}"/>`).join('');
export const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 18 72 72"><defs><radialGradient id="n" gradientUnits="userSpaceOnUse" cx="54" cy="50" r="58">${stops(NIGHT)}</radialGradient><linearGradient id="p" gradientUnits="userSpaceOnUse" x1="34" y1="26" x2="72" y2="84">${stops(PAPER)}</linearGradient><linearGradient id="r" gradientUnits="userSpaceOnUse" x1="54" y1="26" x2="54" y2="86">${stops(RED)}</linearGradient></defs><path d="M0,0h108v108h-108z" fill="url(#n)"/><path d="${CROSS}" fill="url(#p)"/><path d="${DIRT}" fill="none" stroke="#5a3a22" stroke-opacity=".3" stroke-width="1.1" stroke-linecap="round"/><path d="${BLOOD}" fill="url(#r)"/><path d="${DARK}" fill="#400303" fill-opacity=".45"/><path d="${SHINE}" fill="none" stroke="#ff6a58" stroke-opacity=".55" stroke-width=".8" stroke-linecap="round"/></svg>`;
