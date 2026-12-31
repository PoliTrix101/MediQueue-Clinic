/* The line between two players on the website. It does the same as resources/js/maze/link.js, but over the internet, and site.mjs puts it in its place.
   The server only passes on what they say (line.js, rooms.js). A connection never lives long: after some minutes Vercel closes it, and a phone does when you
   look at a message. So the game opens a new one before the old one ends, and when it broke, it goes on trying for a while before it gives up.
   There can be several servers, and nobody can choose one. When the two are not on the same, who made the room stays, and the other one hangs up and calls again
   until it is the right one. That takes some tries, a moment each. */

export const LONG = 6; // numbers in a code
const OPEN = 290e3; // milliseconds that a room waits for somebody
const PATIENT = 45e3; // so long the other one may be away
const FIRST = 150e3; // and so long at the very start, because they just sent you the code from another app
const SILENT = 13e3; // the server says something every five seconds
const KNOCK = 30e3; // so long you look for the server with the room of your code
const DOUBT = 3; // so often a server must say that it does not know the code. One of them alone can be wrong.
const HASTE = 40; // so many quick tries to find the other one, and then slower
const BOTH = 3000; // the old connection still works a moment next to the new one, for what is on its way
const address = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/line`;

/* Your place at the server. hello: the first thing to say. hear: { made, inside, no, here, gone, what, bye }, what comes from there. */
function takePlace(hello, place, hear) {
    let on = true;
    let key = null;
    let line = null; // the connection in use
    let next = null; // a new one that is not ready yet
    let friend = false; // is the other one on the same server?
    let code = null; // of the room you made, as long as it waits for somebody
    let quest = null; // the next try to find the other one
    let [born, heard, life, tries, look, went, doubts] = [0, 0, 300, 0, 0, 0, 0];
    let found = false; // did a server say that the room is there?
    const since = Date.now();

    const met = (there) => { if (there) { went = 0; clearTimeout(quest); } if (friend === there) return; friend = there; if (there) hear.here(); else hear.gone?.(); };
    const hang = (socket) => { socket.onclose = null; socket.close(); };
    /* The other one is not here. Who made the room mostly stays where they are, and the other one goes and looks. */
    function later(ms = place ? (went < HASTE ? 100 : 2500) : 8000) {
        clearTimeout(quest);
        quest = setTimeout(() => {
            if (!on || friend || hear.waits || !line) return;
            went++;
            if (place) { hang(line); line = null; } // a call that is still open keeps the new one from getting there
            dial();
        }, ms * (1 + Math.random() * 0.5));
    }
    function dial() {
        if (!on || next) return;
        const socket = next = new WebSocket(address());
        const still = friend && line?.readyState === 1; // this one only takes the place of the old one if the other player is there too
        const fails = setTimeout(() => socket.close(), 9000);
        const retry = (ms) => { clearTimeout(fails); next = null; hang(socket); clearTimeout(quest); quest = setTimeout(dial, ms + Math.random() * 80); };
        const ready = () => {
            clearTimeout(fails);
            if (next === socket) next = null;
            const old = line;
            if (old && old !== socket) setTimeout(() => hang(old), BOTH);
            line = socket;
            [born, heard, tries] = [Date.now(), Date.now(), 0];
        };
        socket.onopen = () => socket.send(JSON.stringify(key ? { again: key, place, ...(still ? { still } : {}), ...(code && hear.waits ? { code } : {}) } : hello));
        socket.onmessage = ({ data }) => {
            if (!on) return;
            heard = Date.now();
            if (data === '.') return socket.send('.');
            let what;
            try { what = JSON.parse(data[0] === '>' ? data.slice(1) : data); } catch { return; }
            if (data[0] === '>') { if (what && typeof what === 'object') hear.what(what); return; }
            if (what.key) { ({ key } = what); }
            if (what.life) ({ life } = what);
            if (what.find || (what.no === 'code' && !what.sure && (found || ++doubts < DOUBT))) { // the room is on another server, or this one just does not know
                found ||= Boolean(what.find);
                if (Date.now() - since > KNOCK) { stop(); return hear.no('line'); }
                return retry(60);
            }
            if (what.no) { stop(); return hear.no(what.no); }
            if (what.made) { ready(); code = what.made; return hear.made(code); }
            if ('in' in what) { ready(); hear.inside(what.in); if (!what.here) later(1500); return met(what.here); }
            if ('again' in what) {
                if (!what.again && (still || (friend && line?.readyState === 1))) { // another server. The friend is still on the old one, so try again.
                    look = Date.now() + 1000 + Math.random() * 1000;
                    clearTimeout(fails);
                    next = null;
                    hang(socket);
                    if (!friend && line) later();
                    return;
                }
                ready();
                look = 0;
                if (hear.waits && !what.again && !what.waits) {
                    if (++doubts > DOUBT) return hear.late();
                    line = null;
                    return retry(300);
                }
                if (what.again && friend) hear.here(); // the friend did not notice, but tell them everything once more
                met(what.again);
                if (!what.again) later();
                return;
            }
            if (socket !== line && !what.bye) return; // an old connection knows nothing new
            if (what.here) return met(true);
            if (what.gone) { met(false); return later(place ? 2500 : 8000); } // mostly they are back in a moment
            if (what.bye) { stop(); hear.bye(what.bye); }
        };
        socket.onclose = () => {
            clearTimeout(fails);
            if (next === socket) next = null; else if (line !== socket) return;
            if (line === socket) line = null;
            if (!on) return;
            if (!key) { stop(); return hear.no('line'); } // it never worked
            if (!line) met(false);
            tries++;
            setTimeout(() => { if (!line) dial(); }, Math.min(300 * 2 ** (tries - 1), 4000));
        };
    }
    const tick = () => {
        if (!on || !key) return;
        const now = Date.now();
        if (line && now - heard > SILENT) { const dead = line; line = null; dead.onclose = null; dead.close(); met(false); }
        if (!line) return dial();
        if (now > look && now - born > life * 750) { look = now + 7000; dial(); }
    };
    const clock = setInterval(tick, 1000);
    const wake = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', tick);
    function stop() {
        on = false;
        clearInterval(clock);
        clearTimeout(quest);
        document.removeEventListener('visibilitychange', wake);
        removeEventListener('online', tick);
        for (const one of [line, next]) if (one) hang(one);
    }
    dial();
    return {
        hear, stop,
        get friend() { return friend; },
        send(what) { if (line?.readyState === 1 && !(what.kind === 'at' && line.bufferedAmount > 3000)) line.send(`>${JSON.stringify(what)}`); }, // a slow line gets fewer places, not old ones
        bye(why) { if (line?.readyState === 1) line.send(JSON.stringify({ bye: why })); stop(); },
    };
}

/* Two who have found each other. What comes before somebody listens is kept: one of the two is always ready first. */
function connect(at, first, met) {
    const early = [];
    let ear = (...what) => early.push(what);
    let on = true;
    let since = Date.now(); // the other one is away since then
    let known = false; // and you were told
    let ever = met;
    const finish = (why) => { if (!on) return; on = false; clearInterval(clock); removeEventListener('pagehide', leave); ear('left', why); };
    const leave = () => link.close();
    const clock = setInterval(() => {
        if (at.friend) return;
        const away = Date.now() - since;
        if (away > 2500 && !known) { known = true; ear('line', 'gone'); }
        if (away > (ever ? PATIENT : FIRST)) { at.bye('left'); finish('left'); }
    }, 500);
    Object.assign(at.hear, {
        waits: false,
        what: (what) => ear('heard', what),
        here() { ever = true; ear('line', 'back', known); known = false; },
        gone() { since = Date.now(); },
        bye: finish,
        no: () => finish('left'),
    });
    const link = {
        first, // did you make the room?
        send(what) { if (on) at.send(what); },
        /* hear(what): the other one said something. left(why): "left", or "out" when they found the way out. line(how, known): "gone" or "back". known: "gone" came before. */
        listen(hear, left, line = () => {}) {
            ear = (kind, ...what) => ({ heard: hear, left, line })[kind](...what);
            for (const one of early.splice(0)) ear(...one);
        },
        close(why = 'left') { if (on) { on = false; clearInterval(clock); removeEventListener('pagehide', leave); at.bye(why); } },
    };
    addEventListener('pagehide', leave);
    return link;
}

/* Makes a room. code: a promise of its six numbers. start(link) when somebody came in, late() when nobody did. seed: of the maze, so that both get the same one. */
export function makeRoom({ seed, start, late }) {
    let at;
    let closes;
    const over = () => { clearTimeout(closes); at.stop(); late(); };
    const code = new Promise((made, no) => {
        at = takePlace({ make: seed }, 0, { waits: true, made, no: () => no(new Error('no line')), late: over, here() { clearTimeout(closes); start(connect(at, true, true)); } });
    });
    code.catch(() => {}); // main.js says it
    closes = setTimeout(over, OPEN);
    return { code, close() { clearTimeout(closes); at.stop(); } };
}

/* Goes into a room. start(link, seed) when it opens, wrong(why) when it does not: "code", "many" or "line". */
export function enterRoom(code, { start, wrong }) {
    const at = takePlace({ enter: code }, 1, { no: wrong, inside: (seed) => start(connect(at, false, false), seed), here() {}, what() {}, bye() {} });
    return { close: at.stop };
}
