/* The old books on the shelves. They do not glow, so nobody can read them. Of each one only what you can see is made: its back, its sides and its top. */

import { H } from '../maze/real.js';

const BOARDS = [[0.096, 0.2], [0.34, 0.2], [0.583, 0.21], [0.836, 0.23], [1.114, 0.29], [1.445, 0.3]]; // of the shelf in the pack: how high, and how much room is over it
const [LEFT, RIGHT, FRONT] = [-0.47, 0.47, 0.13];
const LEATHER = [0x61281f, 0x54211c, 0x344630, 0x2b3a27, 0x634a30, 0x4a3623, 0x2f384a, 0x302e2b, 0x6e6047, 0x565042];
const [PAPER, GOLD] = [0x94896a, 0x8f7238];

/* What stands on one shelf. at: from house.js, puts the next pieces somewhere on it. */
export function fillShelf({ solid, at, roll }) {
    const book = (wide, tall, deep) => {
        const leather = LEATHER[Math.floor(roll() * LEATHER.length)];
        const back = (y0, y1, colour) => solid.look(H.wire, colour).sheet([0, y0, 0], [wide, 0, 0], [0, y1 - y0, 0], [0, 0, 1]);
        if (roll() < 0.35) { // with a golden band
            const y = tall * (0.62 + 0.2 * roll());
            back(0, y, leather); back(y, y + 0.012, GOLD); back(y + 0.012, tall, leather);
        } else back(0, tall, leather);
        solid.look(H.wire, leather).sheet([0, 0, -deep], [0, 0, deep], [0, tall, 0], [-1, 0, 0]).sheet([wide, 0, -deep], [0, 0, deep], [0, tall, 0], [1, 0, 0]);
        solid.look(H.wire, PAPER).sheet([0, tall - 0.003, -deep], [wide, 0, 0], [0, 0, deep], [0, 1, 0]);
    };
    for (const [y, room] of BOARDS) {
        let x = LEFT + roll() * 0.05;
        const end = roll() < 0.14 ? x : RIGHT - (roll() < 0.4 ? roll() * 0.5 : 0); // somebody took a few, or all of them
        while (x < end - 0.07) {
            if (roll() < 0.07) { // a small pile that lies on its side
                const wide = 0.13 + roll() * 0.04;
                if (x + wide > end) break;
                for (let k = 0, up = y; k < 3; k++) { const thick = 0.022 + roll() * 0.02; at(x + wide, up, FRONT - roll() * 0.03, 0, 0, Math.PI / 2); book(thick, wide - roll() * 0.02, 0.2); up += thick; }
                x += wide + 0.012;
                continue;
            }
            const [wide, tall] = [0.026 + roll() * 0.034, room * (0.68 + 0.26 * roll())];
            const lean = roll() < 0.1 ? -0.16 - roll() * 0.1 : 0; // against the one before it
            const foot = lean ? tall * Math.sin(-lean) : 0;
            if (x + foot + wide > end) break;
            at(x + foot, y, FRONT - roll() * 0.035, 0, 0, -lean);
            book(wide, tall, 0.2 - roll() * 0.03);
            x += foot + wide + 0.002 + (roll() < 0.12 ? roll() * 0.06 : 0);
        }
    }
    solid.move = null;
}
