/* The server of the website, for two players. It only passes on what they tell each other (rooms.js). Vercel runs it as /api/line, see
   https://vercel.com/docs/functions/websockets. LINE_LIFE is only for tests: seconds that a connection lives. */
import { AsyncLocalStorage } from 'node:async_hooks';
import { createServer } from 'node:http';
import { getCache } from '@vercel/functions';
import { WebSocketServer } from 'ws';
import { makeRooms } from './rooms.js';

/* What all servers can read, for the codes: https://vercel.com/docs/runtime-cache */
const store = getCache({ namespace: 'maze-codes' });
const share = { get: (code) => store.get(code), set: (code, what, seconds) => store.set(code, what, { ttl: seconds, name: 'a code of the maze' }) };
const rooms = makeRooms({ life: Number(process.env.LINE_LIFE ?? 300), share });
const server = createServer((request, response) => { response.writeHead(426, { 'Content-Type': 'text/plain' }); response.end('This is only for the game.'); });

/* Only the game itself may come in, not the page of somebody else */
const ours = ({ origin, req: { headers } }) => { try { return [headers.host, headers['x-forwarded-host']].includes(new URL(origin).host); } catch { return false; } };
const line = new WebSocketServer({ server, verifyClient: ours, maxPayload: 8192, perMessageDeflate: false });

let beat = null;
line.on('connection', (ws, request) => {
    const inside = AsyncLocalStorage.snapshot(); // Vercel only opens the store while a visitor is answered. A message that comes later must count as that too.
    const socket = { get open() { return ws.readyState === 1; }, send: (text) => ws.send(text), close: () => { ws.close(); setTimeout(() => ws.terminate(), 2000).unref(); } };
    rooms.come(socket, request.headers['x-real-ip'] ?? request.socket.remoteAddress);
    beat ??= setInterval(() => rooms.pulse(), 5000);
    ws.on('message', (data, binary) => { if (binary) ws.terminate(); else inside(() => rooms.hear(socket, data.toString())); });
    ws.on('error', () => {}); // then it closes too
    ws.on('close', () => { rooms.gone(socket); if (!rooms.size) { clearInterval(beat); beat = null; } });
});

export default server;
