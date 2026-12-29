/* The page gets all scripts of a game in one answer, and gives every file the address of the others (maze.blade.php, library.blade.php).
   That only works when no two files need each other, and when no name is there twice: node --test tests/js/loads.test.mjs */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const scripts = (folder) => readdirSync(new URL(`resources/js/${folder}/`, root)).filter((name) => name.endsWith('.js')).map((name) => [name.slice(0, -3), readFileSync(new URL(`resources/js/${folder}/${name}`, root), 'utf8')]);

for (const [first, view, folders] of [['main', 'maze', ['maze']], ['library', 'library', ['maze', 'library']]]) test(`${view}: the page can put its scripts together`, () => {
    const page = readFileSync(new URL(`resources/views/${view}.blade.php`, root), 'utf8');
    const [, pattern] = page.match(/files\[name\]\.replace\(\/(.+?)\/g, \(all, other\)/);
    const all = folders.flatMap(scripts);
    const files = Object.fromEntries(all);
    assert.equal(Object.keys(files).length, all.length, 'two files have the same name');
    const done = new Set();
    const open = (name, way) => {
        assert.ok(!way.includes(name), `they need each other: ${[...way, name].join(' > ')}`);
        assert.ok(files[name], `${way.at(-1)} needs ${name}, which is not there`);
        if (done.has(name)) return;
        const left = files[name].replace(new RegExp(pattern, 'g'), (_, other) => { open(other, [...way, name]); return 'from "ready"'; });
        assert.doesNotMatch(left, /^(?:import|export)\b[^;]*from '\.|^import '/m, `${name} imports something that the page does not find`);
        done.add(name);
    };
    open(first, []);
    assert.ok(done.has('back') && done.has('chest'));
});
