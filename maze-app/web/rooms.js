/* The rooms of the players on the website. A socket is anything with send(text), close() and open: line.js gives it real ones, tests/js/online.test.mjs
   gives it pretended ones. A room is only in the memory of this server. Nothing about the players is written down.

   There can be more servers than one, and nobody can choose where a connection ends up. So the codes that wait for somebody are also in a small store that all
   of them can read (share, see line.js): which room it is, and which server has it. Who comes with a code to the wrong server hears that the room is somewhere
   else, and tries again until it is the right one (link.js). The store can forget, and when it cannot answer, it says that it does not know the code. So that is
   asked more than once, here and by the player. If the store does not work at all, a code is only good on its own server.

   A room has two places, and a secret key that only its two players know. A connection lives five minutes at most (that is how long Vercel lets it), so a
   player comes back again and again with the key and the number of the place. After a while that can be another server that knows nothing of the room.
   Then the room is made there again, and the players look for each other (link.js). */
import { randomBytes, randomInt } from 'node:crypto';

const MOST = 400; // rooms at once
const OPEN = 5 * 60; // seconds in which a code works
const SILENT = 20; // seconds without a sign of life, and somebody is gone
const FAST = 90; // messages in a second. The game sends about 21.
const BOTH = 3; // seconds in which the old connection still works next to the new one, for what is on its way
const TRIES = [24, 60]; // so many wrong answers in so many seconds, to one address. A wrong code gets three of them (link.js).
const LATE = 1500; // milliseconds that the store may take
const AGAIN = 120; // milliseconds until it is asked once more
const NOTHING = { get: async () => null, set: async () => {} };

/* share: { get(code), set(code, what, seconds) }, the same for all servers. what: { key, seed, since, at, used }. at: the server that has the room. */
export function makeRooms({ life = 300, share = NOTHING, now = () => Date.now() / 1000 } = {}) {
    const me = randomBytes(8).toString('hex'); // this server
    const rooms = new Map(); // by the key
    const codes = new Map(); // the ones that still wait for somebody
    const wrong = new Map(); // address: when it had a wrong code
    const all = new Set(); // sockets

    const tell = (socket, what) => { if (socket?.open) socket.send(JSON.stringify(what)); };
    const other = ({ room, place }) => room?.places[1 - place];
    const drop = (room) => { rooms.delete(room.key); if (codes.get(room.code) === room) codes.delete(room.code); };
    const sit = (socket, room, place) => {
        const before = room.places[place];
        room.places[place] = socket;
        Object.assign(socket, { room, place });
        if (before && before !== socket) before.ends = now() + BOTH; // the new connection is there before the old one ends, so nothing gets lost
    };
    /* The store. It is never waited for too long, and it may fail. */
    const soon = async (what) => { let ends; try { return await Promise.race([what(), new Promise((done) => { ends = setTimeout(done, LATE, null); })]); } catch { return null; } finally { clearTimeout(ends); } };
    const look = async (code, times = 2) => {
        for (let k = 0; k < times; k++) {
            if (k) await new Promise((done) => { setTimeout(done, AGAIN); });
            const what = await soon(() => share.get(code));
            if (what) return now() - what.since < OPEN ? what : null;
        }
        return null;
    };
    const put = (room, code, used = false) => soon(() => share.set(code, { key: room.key, seed: room.seed, since: room.since, at: me, used }, Math.max(1, Math.ceil(OPEN - (now() - room.since)))));
    const tidy = () => {
        for (const room of rooms.values()) {
            if (codes.get(room.code) === room && now() - room.since > OPEN) codes.delete(room.code);
            if (!room.places[0] && !room.places[1] && now() - room.left > OPEN) drop(room);
        }
        for (const [who, times] of wrong) if (now() - times.at(-1) > TRIES[1]) wrong.delete(who);
    };

    const DO = {
        /* Somebody makes a room for this maze */
        async make(socket, seed) {
            if (socket.room || !Number.isInteger(seed) || seed < 0 || seed > 1e9) return socket.close();
            tidy();
            if (rooms.size >= MOST) return tell(socket, { no: 'line' });
            let code;
            do code = String(randomInt(1e6)).padStart(6, '0'); while (codes.has(code) || await look(code, 1));
            if (!socket.open) return;
            const room = { key: randomBytes(16).toString('hex'), code, seed, since: now(), left: now(), places: [null, null] };
            rooms.set(room.key, room);
            codes.set(code, room);
            sit(socket, room, 0);
            await put(room, code);
            tell(socket, { made: code, key: room.key, life });
        },
        /* Somebody knows a code. It works once. */
        async enter(socket, code) {
            if (socket.room || typeof code !== 'string') return socket.close();
            tidy();
            const wrongs = () => (wrong.get(socket.who) ?? []).filter((at) => now() - at < TRIES[1]);
            if (wrongs().length >= TRIES[0]) return tell(socket, { no: 'many' });
            let known = null;
            if (!codes.get(code)?.places[0]) { // who made the room is not here
                known = /^\d{6}$/.test(code) ? await look(code) : null;
                if (!socket.open) return;
                if (known && !known.used && known.at !== me) return tell(socket, { find: true });
                if (known?.used) codes.delete(code); // on another server
            }
            const room = codes.get(code);
            if (!room) { wrong.set(socket.who, [...wrongs(), now()]); return tell(socket, { no: 'code', sure: Boolean(known?.used) }); }
            codes.delete(code);
            room.code = null;
            put(room, code, true);
            sit(socket, room, 1);
            tell(socket, { in: room.seed, key: room.key, life, here: Boolean(room.places[0]) }); // who made it can be away for a moment, to send the code to a friend
            tell(room.places[0], { here: true });
        },
        /* Somebody comes back. code: only from who made the room, while it waits for somebody. The code moves here with them.
           still: they are together on another connection that ends soon, and only want this one if the other player is here for good. */
        async again(socket, key, { place, code, still }) {
            if (socket.room || !/^[0-9a-f]{32}$/.test(key) || ![0, 1].includes(place)) return socket.close();
            if (still && !rooms.get(key)?.places[1 - place]?.open) return tell(socket, { again: false, waits: false, life });
            let known = null;
            if (place === 0 && typeof code === 'string' && /^\d{6}$/.test(code)) {
                known = await look(code, 3);
                if (!socket.open) return;
                if (known?.key !== key) known = null;
            }
            let room = rooms.get(key);
            if (!room) {
                tidy();
                if (rooms.size >= MOST) return socket.close();
                room = { key, code: null, seed: 0, since: now(), left: now(), places: [null, null] };
                rooms.set(key, room);
            }
            if (known && !known.used && !room.places[1] && (known.at !== me || room.code !== code) && [undefined, room].includes(codes.get(code))) {
                Object.assign(room, { code, seed: known.seed, since: known.since });
                codes.set(code, room);
                sit(socket, room, place);
                await put(room, code);
                if (!socket.open) return;
            } else sit(socket, room, place);
            const friend = other(socket);
            tell(socket, { again: Boolean(friend), waits: codes.get(room.code) === room || Boolean(known?.used), life }); // waits: the code still works, or somebody used it and is on the way
            tell(friend, { here: true });
        },
        /* Somebody leaves for good */
        bye(socket, why) {
            const { room } = socket;
            if (!room) return;
            tell(other(socket), { bye: why === 'out' ? 'out' : 'left' });
            for (const one of room.places) if (one) one.room = null;
            drop(room);
        },
    };

    return {
        rooms,
        /* A new connection. who: the address it comes from, only to count wrong codes. */
        come(socket, who) { all.add(Object.assign(socket, { who, asked: false, room: null, place: 0, heard: now(), second: 0, many: 0, ends: Infinity })); },
        hear(socket, text) {
            const second = Math.floor(now());
            if (socket.second !== second) Object.assign(socket, { second, many: 0 });
            if (++socket.many > FAST) return socket.close();
            socket.heard = now();
            if (text === '.') return;
            if (text[0] === '>') { const friend = other(socket); if (friend?.open) friend.send(text); return; } // for the other player, as it is
            let what;
            try { what = JSON.parse(text); } catch { return socket.close(); }
            const name = ['make', 'enter', 'again', 'bye'].find((one) => Object.hasOwn(Object(what), one));
            if (!name || (name !== 'bye' && socket.asked)) return socket.close(); // one question for one connection
            if (name !== 'bye') socket.asked = true;
            DO[name](socket, what[name], what)?.catch(() => socket.close());
        },
        gone(socket) {
            all.delete(socket);
            const { room, place } = socket;
            if (room?.places[place] !== socket) return;
            room.places[place] = null;
            room.left = now();
            tell(room.places[1 - place], { gone: true });
        },
        /* Every five seconds: is everybody still there? */
        pulse() { for (const socket of all) if (now() - socket.heard > SILENT || now() > socket.ends) socket.close(); else if (socket.open) socket.send('.'); },
        get size() { return all.size; },
    };
}
