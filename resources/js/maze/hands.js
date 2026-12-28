/* Your hands in the house. The left one always holds the flashlight, the right one comes up with the gun (gun.js). They are small and close, so that they
   never go into a wall. Your flashlight does not shine on them, only what comes back from the walls does. */

import { aim, aimed } from './engine.js';

const SIZE = 0.5;

export function makeHands({ maze, you }) {
    const hands = { up: 0, wall: 3, sway: 0 };
    /* show: may you see them. way: where the flashlight points. beam: how bright it is. busy: 0 to 1, while they load the gun. Gives back the things to draw. */
    hands.live = (s, { show, way, beam, busy, time }) => {
        hands.up += ((show ? 1 : 0) - hands.up) * (1 - Math.exp(-s * (show ? 7 : 14)));
        // How far away it shines on something: from there the light comes back
        const [flat, down] = [Math.hypot(you.ahead[0], you.ahead[2]), you.ahead[1]];
        let far = 0.4;
        while (far < 6 && maze.sees(you.x, you.z, you.x + you.ahead[0] * far, you.z + you.ahead[2] * far)) far *= 1.25;
        far = Math.min(far / Math.max(flat, 0.05), Math.abs(down) > 0.02 ? (down < 0 ? you.eye[1] : 2.75 - you.eye[1]) / Math.abs(down) : 9);
        hands.wall += (far - hands.wall) * (1 - Math.exp(-s * 8));
        const [right, up] = aim(you.ahead);
        const back = you.ahead.map((v, i) => v * 0.9 + up[i] * 0.42 - right[i] * 0.12);
        const long = Math.hypot(...back);
        hands.bounce = [...back.map((v) => v / long), beam * (0.05 + 0.34 / (0.7 + hands.wall * hands.wall * 0.55))];
        if (hands.up < 0.02) return [];
        hands.sway += ((you.running ? 1 : 0) - hands.sway) * (1 - Math.exp(-s * 6));
        const step = Math.sin((you.gait + (you.side > 0 ? 1 : 0)) * Math.PI);
        const [x, y, z] = [
            -0.118 + step * (0.003 + 0.008 * hands.sway) + busy * 0.085,
            -0.088 - (1 - hands.up) * 0.2 + Math.abs(step) * 0.004 * (1 + hands.sway) + you.bob * 0.1 + Math.sin(time * 1.25) * 0.0012 - hands.sway * 0.012 - busy * 0.02,
            0.2 - hands.sway * 0.012 - busy * 0.01,
        ];
        const at = you.eye.map((v, i) => v + right[i] * x + up[i] * y + you.ahead[i] * z);
        const to = way.map((v, i) => v + right[i] * (0.05 + busy * 0.5) + up[i] * (0.02 + busy * 0.35 - hands.sway * 0.1));
        return [{ what: 'carry', home: aimed(at, to, SIZE), held: true, loose: true }];
    };
    return hands;
}
