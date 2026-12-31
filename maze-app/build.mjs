/* Makes the Android app of the horror game: node build.mjs
   It only reads the clinic (resources/js/maze, resources/maze, public/css/maze.css, public/js/hall.js, the page) and writes in maze-app/build. No Gradle and no downloads:
   the tools come from Android Studio. key/ holds the signature. Keep it: without it a phone will not take a new version over the old one. */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clinic, here, keyList, KEYS, page, scripts, STAYS, TOUCH } from './game.mjs';

const VERSION = { code: 2, name: '1.1' };
const build = join(here, 'build');
const web = join(build, 'assets');
const sdk = process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA, 'Android/Sdk');
const jdk = join(process.env.STUDIO_JDK ?? 'C:/Program Files/Android/Android Studio/jbr', 'bin');
const newest = (dir) => join(dir, readdirSync(dir).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
const tools = newest(join(sdk, 'build-tools'));
const jar = join(newest(join(sdk, 'platforms')), 'android.jar');
const run = (program, ...how) => execFileSync(program, how, { cwd: build, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 }).toString();

rmSync(build, { recursive: true, force: true });
mkdirSync(web, { recursive: true }); // no folders in it: on Windows aapt2 names their files with \, and then Android does not find them

/* 1. The game, with the words for a touch screen, and without the account */
const APP = {
    ui: [[/export async function verify\(\) \{[\s\S]*?\n\}\n/, "export async function verify() { return { id: 'app', name: 'Visitor' }; }\n"]],
    main: [['The graphics of this computer stopped. Close all windows of the browser, open it again and come back.', 'The graphics of this phone stopped. Close the app and open it again.']],
    engine: [
        ['Your browser has switched off its 3D graphics. Close all its windows, open it again and come back.', 'The 3D graphics are switched off. Close the app and open it again.'],
        ['This browser cannot draw the maze. Try a newer Chrome, Edge or Firefox.', 'This phone cannot draw the maze. Update Android System WebView in the Play Store, then try again.'],
    ],
};
scripts(web, APP, TOUCH, STAYS);
copyFileSync(join(clinic, 'resources/maze/house.pack'), join(web, 'house.pack'));
copyFileSync(join(clinic, 'public/css/maze.css'), join(web, 'maze.css'));
copyFileSync(join(clinic, 'public/js/hall.js'), join(web, 'hall.js'));
for (const file of ['app.css', 'app.js']) copyFileSync(join(here, 'web', file), join(web, file));

/* 2. The page */
const text = page([
    [/<link rel="icon"[^>]*>\s*/, ''],
    [/<link rel="stylesheet"[^>]*>/, '<link rel="stylesheet" href="maze.css">\n    <link rel="stylesheet" href="app.css">'],
    [/<body [^>]*>/, '<body class="is-checking is-touch" data-pack="house.pack">'],
    [/<a href="[^"]*">Leave<\/a>/, '<a href="/leave">Leave</a>'],
    [/<dl class="keys">[\s\S]*?<\/dl>/, keyList(KEYS)],
    [/<button type="button" data-do="friend">[^<]*<\/button>\s*/, ''], // two players: only on the website, which has a server for it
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
]);
writeFileSync(join(web, 'index.html'), text);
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
