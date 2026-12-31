/* Makes the Android app of the horror game: node build.mjs
   It only reads the clinic (resources/js/maze, resources/maze, public/css/maze.css, public/js/hall.js, the page) and writes in maze-app/build. No Gradle and no downloads:
   the tools come from Android Studio. key/ holds the signature. Keep it: without it a phone will not take a new version over the old one. */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VERSION = { code: 2, name: '1.1' };
const here = import.meta.dirname;
const clinic = join(here, '..');
const build = join(here, 'build');
const web = join(build, 'assets');
const sdk = process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA, 'Android/Sdk');
const jdk = join(process.env.STUDIO_JDK ?? 'C:/Program Files/Android/Android Studio/jbr', 'bin');
const newest = (dir) => join(dir, readdirSync(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
const tools = newest(join(sdk, 'build-tools'));
const jar = join(newest(join(sdk, 'platforms')), 'android.jar');
const run = (program, ...how) => execFileSync(program, how, { cwd: build, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 }).toString();

/* Every change must fit exactly once. When the game changes and one does not fit any more, this stops instead of making half an app. */
function change(text, list, where) {
    for (const [from, to] of list) {
        const many = typeof from === 'string' ? text.split(from).length - 1 : [...text.matchAll(new RegExp(from, `${from.flags}g`))].length;
        if (many !== 1) throw new Error(`${where}: found ${many} times instead of once: ${from}`);
        text = text.replace(from, () => to);
    }
    return text;
}

rmSync(build, { recursive: true, force: true });
mkdirSync(web, { recursive: true }); // no folders in it: on Windows aapt2 names their files with \, and then Android does not find them

/* 1. The game, with the words for a touch screen, and without the account */
const PATCHES = {
    ui: [
        [/export async function verify\(\) \{[\s\S]*?\n\}\n/, "export async function verify() { return { id: 'app', name: 'Visitor' }; }\n"],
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
        ['The graphics of this computer stopped. Close all windows of the browser, open it again and come back.', 'The graphics of this phone stopped. Close the app and open it again.'],
        ['JSON.parse(sessionStorage.getItem(saveName()))', 'JSON.parse(localStorage.getItem(saveName()))'], // a run stays when the app is closed
        ['sessionStorage.removeItem(saveName())', 'localStorage.removeItem(saveName())'],
        ['sessionStorage.setItem(saveName()', 'localStorage.setItem(saveName()'],
    ],
    engine: [
        ['Your browser has switched off its 3D graphics. Close all its windows, open it again and come back.', 'The 3D graphics are switched off. Close the app and open it again.'],
        ['This browser cannot draw the maze. Try a newer Chrome, Edge or Firefox.', 'This phone cannot draw the maze. Update Android System WebView in the Play Store, then try again.'],
    ],
};
const source = join(clinic, 'resources/js/maze');
for (const file of readdirSync(source).filter((name) => name.endsWith('.js'))) writeFileSync(join(web, file), change(readFileSync(join(source, file), 'utf8').replaceAll('\r\n', '\n'), PATCHES[file.slice(0, -3)] ?? [], file));
copyFileSync(join(clinic, 'resources/maze/house.pack'), join(web, 'house.pack'));
copyFileSync(join(clinic, 'public/css/maze.css'), join(web, 'maze.css'));
copyFileSync(join(clinic, 'public/js/hall.js'), join(web, 'hall.js'));
for (const file of ['app.css', 'app.js']) copyFileSync(join(here, 'web', file), join(web, file));

/* 2. The page */
const KEYS = { 'Left stick': 'Walk', 'Drag anywhere': 'Look around', Run: 'Press once to run, once more to walk. She hears it while your flashlight is on.', Low: 'Crouch. She hears almost nothing.', Take: 'Take things, open and close doors, or hide in a locker. A locked door needs a key.', 'Light off': 'Switches your flashlight off, and on again. She only sees you when you shine it on her. Switch it off, and she loses you.', 'Your things': 'They are at the bottom. Tap a health pack, pills, batteries or an inhaler to use it.', Map: 'Hold to look at the map. You must find it first.', 'Load, Shoot': 'The tranq gun. It is in the locked chest, and more bullets lie in the maze. A bullet stops her or a child for 3 seconds, and one in her head stops her for 10.', Pause: 'Or the Back button of your phone' };
const page = change(run('php', join(here, 'page.php')).replaceAll('\r\n', '\n'), [
    [/<link rel="icon"[^>]*>\s*/, ''],
    [/<link rel="stylesheet"[^>]*>/, '<link rel="stylesheet" href="maze.css">\n    <link rel="stylesheet" href="app.css">'],
    [/<script src="[^"]*hall\.js[^"]*">/, '<script src="hall.js">'],
    [/<title>[^<]*<\/title>/, '<title>The Nurse in the Maze</title>'],
    [/<body [^>]*>/, '<body class="is-checking is-touch" data-pack="house.pack">'],
    [/<a href="[^"]*">Leave<\/a>/, '<a href="/leave">Leave</a>'],
    [/<a class="to-library"[^>]*>[^<]*<\/a>\s*/, ''], // that mode asks the server for its medicines
    ['Mouse speed', 'Look speed'],
    [/<dl class="keys">[\s\S]*?<\/dl>/, `<dl class="keys">${Object.entries(KEYS).map(([key, what]) => `<div><dt><kbd>${key}</kbd></dt><dd>${what}</dd></div>`).join('')}</dl>`],
    [/<script type="module">[\s\S]*?<\/script>/, `<script src="app.js"></script>
    <script type="module">
        try { const { start } = await import('./main.js'); await start(); }
        catch (error) {
            console.error(error);
            const card = document.querySelector('.card');
            card.dataset.state = 'refused';
            card.querySelector('.card-state span').textContent = error.words ?? 'The game did not start. Update Android System WebView in the Play Store, then open the app again.';
        }
    </script>`],
], 'maze.blade.php');
const outside = page.match(/(?:href|src|action|data-[a-z]+)="https?:[^"]*"/g);
if (outside) throw new Error(`The page still wants something from outside: ${outside}`);
writeFileSync(join(web, 'index.html'), page);
if (process.argv.includes('--web')) process.exit();

/* 3. The app */
cpSync(join(here, 'android/res'), join(build, 'res'), { recursive: true });
run(join(tools, 'aapt2.exe'), 'compile', '--dir', 'res', '-o', 'res.zip');
run(join(tools, 'aapt2.exe'), 'link', '-I', jar, '--manifest', join(here, 'android/AndroidManifest.xml'), '-A', 'assets', '-0', 'pack', '--java', 'gen', '--min-sdk-version', '26', '--target-sdk-version', '36', '--version-code', `${VERSION.code}`, '--version-name', VERSION.name, '-o', 'plain.apk', 'res.zip');
const java = 'com/mediqueue/nursemaze';
run(join(jdk, 'javac.exe'), '-Xlint:-options', '-encoding', 'UTF-8', '-source', '11', '-target', '11', '-classpath', jar, '-d', 'classes', join(here, 'android/java', java, 'MainActivity.java'), join('gen', java, 'R.java'));
run(join(jdk, 'java.exe'), '-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', jar, '--output', '.', ...readdirSync(join(build, 'classes', java)).map((name) => join('classes', java, name)));
run(join(tools, 'aapt.exe'), 'add', 'plain.apk', 'classes.dex');
run(join(tools, 'zipalign.exe'), '-f', '4', 'plain.apk', 'aligned.apk');

/* 4. The signature */
const key = join(here, 'key');
if (!existsSync(join(key, 'maze.p12'))) {
    mkdirSync(key, { recursive: true });
    writeFileSync(join(key, 'password.txt'), randomBytes(18).toString('base64url'));
    run(join(jdk, 'keytool.exe'), '-genkeypair', '-keystore', join(key, 'maze.p12'), '-storetype', 'PKCS12', '-storepass:file', join(key, 'password.txt'), '-alias', 'maze', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '12000', '-dname', 'CN=The Nurse in the Maze');
}
const inside = run(join(jdk, 'jar.exe'), '--list', '--file', 'aligned.apk').split(/\r?\n/);
for (const name of ['classes.dex', 'resources.arsc', 'AndroidManifest.xml', ...readdirSync(web).map((file) => `assets/${file}`)]) if (!inside.includes(name)) throw new Error(`Not in the app: ${name}`);
const apk = join(here, 'Nurse-in-the-Maze.apk');
run(join(jdk, 'java.exe'), '-jar', join(tools, 'lib/apksigner.jar'), 'sign', '--ks', join(key, 'maze.p12'), '--ks-pass', `file:${join(key, 'password.txt')}`, '--v4-signing-enabled', 'false', '--out', apk, 'aligned.apk');
console.log(`${apk}: ${(statSync(apk).size / 1e6).toFixed(1)} MB`);
