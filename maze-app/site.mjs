/* Makes the website of the horror game: node site.mjs
   No accounts and nothing from the clinic. It writes in maze-app/site, and "vercel deploy --prod" there puts it online. All of it is only files, except for
   two players: what they tell each other goes through a small server, api/line.js. Vercel runs that too.
   The scripts are in it twice: keys/ for a computer and touch/ for a phone, because the game says which button to press. A visitor loads only one of them. */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { change, clinic, here, keyList, KEYS, page, scripts, STAYS, TOUCH } from './game.mjs';

const site = join(here, 'site');
mkdirSync(site, { recursive: true });
for (const name of readdirSync(site)) if (name !== '.vercel') rmSync(join(site, name), { recursive: true }); // .vercel knows which project this is

/* 1. The scripts */
const VISITOR = {
    ui: [
        [/const stop = \(words\)[\s\S]*?if \(!user\?\.verified\)[^\n]*\n/, "const user = { id: 'web', name: 'Visitor', role: 'Patient' }; // nobody has an account here\n    await wait(1900);\n"],
        ["['name', 'email', 'role']", "['name', 'role']"],
        ['Account verified. You may go in.', 'On the list. You may go in.'],
    ],
    real: [['await answer.arrayBuffer()', 'await window.counted(answer)']], // site.js: how much of it is here
    main: [['Type this code in the other window. It works once.', 'Send this code to your friend, and stay here. It works once, for the next 5 minutes.']],
};
scripts(join(site, 'keys'), STAYS, VISITOR);
scripts(join(site, 'touch'), TOUCH, STAYS, VISITOR);
for (const name of ['keys', 'touch']) copyFileSync(join(here, 'web/link.js'), join(site, name, 'link.js')); // over the internet, and not from window to window

/* And the server for two players. A file with a _ is not a page of its own for Vercel. */
mkdirSync(join(site, 'api'));
writeFileSync(join(site, 'api/line.js'), change(readFileSync(join(here, 'web/line.js'), 'utf8'), [["'./rooms.js'", "'./_rooms.js'"]], 'line.js'));
copyFileSync(join(here, 'web/rooms.js'), join(site, 'api/_rooms.js'));
writeFileSync(join(site, 'package.json'), JSON.stringify({ private: true, type: 'module', dependencies: { '@vercel/functions': '4.0.10', ws: '8.23.4' } }, null, 4));

/* 2. The pictures of the house. The name changes when they change, so a browser can keep them for good: they are 23 MB. */
const pack = readFileSync(join(clinic, 'resources/maze/house.pack'));
const house = `house.${createHash('sha256').update(pack).digest('hex').slice(0, 10)}.pack`;
writeFileSync(join(site, house), pack);
const server = { regions: ['sin1'], functions: { 'api/line.js': { maxDuration: 300 } } }; // in Singapore, because the players are in Asia and every step goes there and back
writeFileSync(join(site, 'vercel.json'), JSON.stringify({ ...server, headers: [{ source: '/(.*)\\.pack', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }] }, null, 4));

/* 3. How it looks: like in the clinic, and on a small screen like the app */
copyFileSync(join(clinic, 'public/css/maze.css'), join(site, 'maze.css'));
copyFileSync(join(clinic, 'public/js/hall.js'), join(site, 'hall.js'));
copyFileSync(join(here, 'web/site.js'), join(site, 'site.js'));
copyFileSync(join(here, 'android/res/mipmap-xxxhdpi/icon_front.webp'), join(site, 'icon.webp'));
writeFileSync(join(site, 'site.css'), change(readFileSync(join(here, 'web/app.css'), 'utf8').replaceAll('\r\n', '\n'), [
    [/^\/\*.*\*\/\n/, '/* On top of maze.css. Made by maze-app/site.mjs out of web/app.css. */\n'],
    [/^:root .*\n/m, ':root { --type: "Courier Prime", "serif-monospace", "Cutive Mono", "Courier New", monospace; --loud: "Bodoni MT Condensed", "Bodoni 72", "Playfair Display", "Noto Serif", Georgia, serif; } /* phones have other fonts */\n'],
    [/^\.card\[data-state="checking"\].*\n/m, ''], // here the card says hello
    [/^\.is-checking \.loading .*\n/m, ''],
    [/^\.torn /m, '.is-touch .torn '],
    [/$/, '.is-touch .keys-computer, body:not(.is-touch) .keys-phone { display: none; }\n'],
], 'app.css'));

/* 4. The page */
const text = page([
    [/<link rel="icon"[^>]*>/, '<link rel="icon" href="icon.webp" type="image/webp">\n    <meta name="description" content="A horror game in your browser. Find the books, find the way out, and do not shine your light on her.">'],
    [/<link rel="stylesheet"[^>]*>/, '<link rel="stylesheet" href="maze.css">\n    <link rel="stylesheet" href="site.css">'],
    [/<body [^>]*>/, `<body class="is-checking" data-pack="${house}" data-size="${pack.length}">`],
    [/<div><dt>Account<\/dt>.*<\/div>\s*/, ''],
    ['Checking your account…', 'Looking for your name…'],
    ['>Verified</b>', '>Admitted</b>'],
    ['For now both of you play on this computer. Open the game in a second window, and put the two windows next to each other. Nobody comes for the player in the window that you do not use.', 'You and a friend, each on your own computer or phone. One of you makes a room and sends the code to the other.'],
    [/<a href="[^"]*">Leave<\/a>\s*/, ''], // a website is left by closing it
    ['<dl class="keys">', `${keyList({ ...KEYS, Pause: 'Stops the game until you come back' }, 'keys keys-phone')}\n        <dl class="keys keys-computer">`],
    [/<script type="module">[\s\S]*?<\/script>/, `<script src="site.js"></script>
    <script type="module">
        try { const { start } = await import(document.body.classList.contains('is-touch') ? './touch/main.js' : './keys/main.js'); await start(); }
        catch (error) {
            console.error(error);
            const card = document.querySelector('.card');
            card.dataset.state = 'refused';
            card.querySelector('.card-state span').textContent = error.words ?? 'The game did not load. Check your internet, then reload the page.';
        }
    </script>`],
]);
writeFileSync(join(site, 'index.html'), text);
console.log(`${site}: ready. ${house} is ${(pack.length / 1e6).toFixed(1)} MB.`);
