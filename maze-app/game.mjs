/* What the Android app (build.mjs) and the website (site.mjs) share: the game out of the clinic, with small changes, and its page. It only reads the clinic. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const here = import.meta.dirname;
export const clinic = join(here, '..');
const read = (...path) => readFileSync(join(...path), 'utf8').replaceAll('\r\n', '\n');

/* Every change must fit exactly once. When the game changes and one does not fit any more, this stops instead of making half a game. */
export function change(text, list, where) {
    for (const [from, to] of list) {
        const many = typeof from === 'string' ? text.split(from).length - 1 : [...text.matchAll(new RegExp(from, `${from.flags}g`))].length;
        if (many !== 1) throw new Error(`${where}: found ${many} times instead of once: ${from}`);
        text = text.replace(from, () => to);
    }
    return text;
}

/* The words for a touch screen, and less to draw */
export const TOUCH = {
    ui: [
        ["graphics: 'medium'", "graphics: 'low'"],
        ["'R|Load the tranq gun'", "'Load|the tranq gun'"],
        ["'3|Put in new batteries'", "'Batteries|Tap to put them in'"],
        ['`E|${prompt}`', '`Take|${prompt}`'],
    ],
    gun: [
        ['Press R.', 'Press Load.'],
        ['It is loaded. Click to shoot.', 'It is loaded. Press Shoot.'],
        ['You have no other bullets. Click to shoot.', 'You have no other bullets. Press Shoot.'],
        ['Loaded. Click to shoot.', 'Loaded. Press Shoot.'],
    ],
    main: [
        ['Hold M to see all of it.', 'Hold Map to see all of it.'],
        ['Press R to load it.', 'Press Load.'],
        ['Press 1 to use it.', 'Tap it below to use it.'],
        ['Press 2 to take them.', 'Tap them below to take them.'],
        ['Press 3 to put them in your flashlight.', 'Tap them below to put them in your flashlight.'],
        ['Press 4 when you are out of breath.', 'Tap it below when you are out of breath.'],
        ['Press 3 for new batteries.', 'Tap Batteries.'],
        ['Click in this window to walk here.', 'Tap the game to walk here.'],
    ],
};
/* A run stays when the app or the tab is closed */
export const STAYS = {
    main: [
        ['JSON.parse(sessionStorage.getItem(saveName()))', 'JSON.parse(localStorage.getItem(saveName()))'],
        ['sessionStorage.removeItem(saveName())', 'localStorage.removeItem(saveName())'],
        ['sessionStorage.setItem(saveName()', 'localStorage.setItem(saveName()'],
    ],
};
export const KEYS = { 'Left stick': 'Walk', 'Drag anywhere': 'Look around', Run: 'Press once to run, once more to walk. She hears it while your flashlight is on.', Low: 'Crouch. She hears almost nothing.', Take: 'Take things, open and close doors, or hide in a locker. A locked door needs a key.', 'Light off': 'Switches your flashlight off, and on again. She only sees you when you shine it on her. Switch it off, and she loses you.', 'Your things': 'They are at the bottom. Tap a health pack, pills, batteries or an inhaler to use it.', Map: 'Hold to look at the map. You must find it first.', 'Load, Shoot': 'The tranq gun. It is in the locked chest, and more bullets lie in the maze. A bullet stops her or a child for 3 seconds, and one in her head stops her for 10.', Pause: 'Or the Back button of your phone' };
export const keyList = (keys, name = 'keys') => `<dl class="${name}">${Object.entries(keys).map(([key, what]) => `<div><dt><kbd>${key}</kbd></dt><dd>${what}</dd></div>`).join('')}</dl>`;

/* The scripts of the game, in this folder */
export function scripts(to, ...patches) {
    mkdirSync(to, { recursive: true });
    const source = join(clinic, 'resources/js/maze');
    for (const file of readdirSync(source).filter((name) => name.endsWith('.js'))) writeFileSync(join(to, file), change(read(source, file), patches.flatMap((one) => one[file.slice(0, -3)] ?? []), file));
}

/* The page of the game, as somebody without an account sees it */
export function page(list) {
    const text = change(execFileSync('php', [join(here, 'page.php')], { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 }).toString().replaceAll('\r\n', '\n'), [
        [/<script src="[^"]*hall\.js[^"]*">/, '<script src="hall.js">'],
        [/<title>[^<]*<\/title>/, '<title>The Nurse in the Maze</title>'],
        [/<a class="to-library"[^>]*>[^<]*<\/a>\s*/, ''], // that mode asks the server for its medicines

        ['Mouse speed', 'Look speed'],
        ...list,
    ], 'maze.blade.php');
    const outside = text.match(/(?:href|src|action|data-[a-z]+)="https?:[^"]*"/g);
    if (outside) throw new Error(`The page still wants something from outside: ${outside}`);
    return text;
}
