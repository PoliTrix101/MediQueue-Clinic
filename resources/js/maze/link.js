/* The line between two players. One of them makes a room and gets a code of six numbers, the other types it in. A code works once: as soon as somebody
   is in, it opens nothing any more. For now the line goes from one window to another in the same browser, without a server. To play over the internet
   only this file has to change, and then the server has to check the code and stop whoever guesses. */

const LINE = 'nurse-in-the-maze';
const ANSWER = 1500; // milliseconds in which a room answers
export const LONG = 6; // numbers in a code

const numbers = (many) => Array.from(crypto.getRandomValues(new Uint32Array(many)), (v) => v % 10).join('');

/* Two who have found each other. What comes before somebody listens is kept: one of the two is always ready first. */
function connect(line, me, other, first) {
    const early = [];
    let ear = (...what) => early.push(what);
    let on = true;
    const hangUp = () => { on = false; line.close(); globalThis.removeEventListener?.('pagehide', leave); };
    const leave = () => link.close();
    const link = {
        first, // did you make the room?
        send(what) { if (on) line.postMessage({ to: other, from: me, what }); },
        /* hear(what): the other one said something. left(why): "left", or "out" when they found the way out. */
        listen(hear, left) {
            ear = (kind, what) => (kind === 'left' ? left(what) : hear(what));
            for (const one of early.splice(0)) ear(...one);
        },
        close(why = 'left') { if (on) { line.postMessage({ to: other, from: me, bye: why }); hangUp(); } },
    };
    line.onmessage = ({ data }) => {
        if (data?.to !== me || data.from !== other) return;
        if (data.bye) { hangUp(); ear('left', data.bye); } else if (data.what) ear('heard', data.what);
    };
    globalThis.addEventListener?.('pagehide', leave);
    return link;
}

/* Makes a room. start(link) when somebody came in. seed: of the maze, so that both get the same one. */
export function makeRoom({ seed, start }) {
    const [me, code, line] = [numbers(16), numbers(LONG), new BroadcastChannel(LINE)];
    let asks = null; // who is at the door
    line.onmessage = ({ data }) => {
        if (data?.code === code) {
            if (asks && Date.now() - asks.since < ANSWER) return; // somebody else was faster
            asks = { who: data.from, since: Date.now() };
            line.postMessage({ to: asks.who, from: me, seed });
        } else if (data?.to === me && data.in && data.from === asks?.who) start(connect(line, me, asks.who, true));
    };
    return { code, close: () => line.close() };
}

/* Goes into a room. start(link, seed) when it opens, wrong() when no room has this code. */
export function enterRoom(code, { start, wrong }) {
    const [me, line] = [numbers(16), new BroadcastChannel(LINE)];
    const late = setTimeout(() => { line.close(); wrong(); }, ANSWER);
    line.onmessage = ({ data }) => {
        if (data?.to !== me || !Number.isInteger(data.seed)) return;
        clearTimeout(late);
        line.postMessage({ to: data.from, from: me, in: true });
        start(connect(line, me, data.from, false), data.seed);
    };
    line.postMessage({ code, from: me });
    return { close() { clearTimeout(late); line.close(); } };
}
