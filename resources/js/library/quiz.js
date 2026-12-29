/* The rules of Educational Horror Mode: which books are in a run, when the ghost comes, what she asks, the five seconds, and the points.
   Nothing in here draws, sounds or touches the page, so tests/js/quiz.test.mjs can check all of it: node --test tests/js/quiz.test.mjs */

export const RULES = {
    books: 10, // in one run
    first: 3, // she stays away until you have so many
    lives: 3, // every mistake costs one
    every: [20, 45], // seconds between two visits, by chance
    last: 12, // seconds after the last book, to read once more before the final round
    final: 5, // right answers, one question after the other
    seconds: 5, // for an answer
    choices: 4,
    points: 100,
    bonus: 50, // for an answer in no time. LibraryController checks the score with these two numbers.
};

/* How long every part of a visit takes, in seconds. `show` and `ask` are not here: they end when the question can be seen, and with the answer.
   `chase` ends when she stands in front of you. Its number is only the most that it can take. */
const LONG = { flicker: 1.1, silence: 0.8, chase: 7, right: 1.6, scare: 1.3, wrong: 2.8 };
const QUICK = { ...LONG, flicker: 0.4, silence: 0.3, right: 1.2 }; // in the final round, after the first question
const NEXT = { flicker: 'silence', silence: 'chase', chase: 'show', right: 'over', scare: 'wrong', wrong: 'over' };

const same = (text) => text.trim().toLowerCase();
const any = (list, roll) => list[Math.floor(roll() * list.length)];
export function mix(list, roll = Math.random) {
    const all = [...list];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
}

/* One question about a book that you have. all: every book of this run. not: what she asked a moment ago.
   The wrong choices are other books that you have. Only when those are too few (with your first three books) one comes from a book you have not found.
   Null when there are not enough different medicines. */
export function makeQuestion(books, all, { roll = Math.random, not = [] } = {}) {
    const fresh = books.filter(({ id }) => !not.includes(id));
    const right = any(fresh.length ? fresh : books, roll);
    const kind = roll() < 0.5 ? 'what' : 'which';
    const [about, says] = kind === 'what' ? ['name', 'definition'] : ['definition', 'name'];
    const mine = new Set(books.map(({ id }) => id));
    const others = mix(all.filter(({ id }) => id !== right.id), roll).sort((a, b) => mine.has(b.id) - mine.has(a.id));
    const used = new Set([same(right[says])]);
    const wrong = [];
    for (const one of others) {
        if (wrong.length === RULES.choices - 1) break;
        if (used.has(same(one[says])) || same(one[about]) === same(right[about])) continue; // it would be right too, or be there twice
        used.add(same(one[says]));
        wrong.push(one);
    }
    if (wrong.length < RULES.choices - 1) return null;
    const choices = mix([right, ...wrong], roll);
    return {
        kind, right, answer: choices.indexOf(right), choices: choices.map((one) => ({ id: one.id, text: one[says] })),
        text: kind === 'what' ? `What is ${right.name}?` : 'Which medicine matches this definition?', quote: kind === 'which' ? right.definition : '',
    };
}

/* What happens slowly while your time runs out, one step every second. list: where it is after 0, 1, 2, 3, 4 and 5 seconds. */
export function slowly(list, left) {
    const gone = Math.min(Math.max(RULES.seconds - left, 0), RULES.seconds) / RULES.seconds * (list.length - 1);
    const n = Math.min(Math.floor(gone), list.length - 2);
    const k = Math.min((gone - n) / 0.92, 1);
    return list[n] + (list[n + 1] - list[n]) * k * k * (3 - 2 * k);
}

export const pointsFor = (left) => RULES.points + Math.round(RULES.bonus * Math.min(Math.max(left / RULES.seconds, 0), 1));

/* The five seconds. It starts once, ends once, and is never below 0. It also ends while the tab is hidden, so nobody can look the answer up. */
export function makeCountdown(seconds, end, { now = () => performance.now(), later = (act, ms) => setTimeout(act, ms), cancel = (id) => clearTimeout(id) } = {}) {
    let [from, left, alarm, over] = [null, seconds, null, false];
    const look = () => { if (from !== null && !over) left = Math.min(Math.max(seconds - (now() - from) / 1000, 0), seconds); return left; };
    const ring = () => { if (over || from === null) return; [over, left] = [true, 0]; cancel(alarm); end(); };
    return {
        get left() { return look(); },
        get running() { return from !== null && !over; },
        start() { if (from !== null || over) return false; from = now(); alarm = later(ring, seconds * 1000); return true; },
        stop() { look(); over = true; cancel(alarm); return left; },
        tick() { if (from !== null && !over && look() <= 0) ring(); },
    };
}

/* One visit: flicker, silence, chase (she runs or leaps at you), show, ask. Then right, or scare (now she is in your face) and wrong. And over.
   changed(phase) is called every time it goes on. longer: other seconds for some of the parts.
   In `show` it waits until the page says that the question and all four choices can be seen (shown). Only that starts the five seconds. */
export function makeVisit(question, changed, { quick = false, longer = {}, clock } = {}) {
    const long = { ...(quick ? QUICK : LONG), ...longer };
    const visit = { question, phase: 'flicker', time: 0, long, picked: null, right: false, points: 0 };
    const timer = makeCountdown(RULES.seconds, () => settle(null), clock);
    const go = (phase) => { Object.assign(visit, { phase, time: 0 }); changed(phase); };
    function settle(k) { // k: the choice, or null when the time is up
        if (visit.phase !== 'ask') return false;
        const left = timer.stop();
        visit.picked = k;
        visit.right = k === question.answer;
        visit.points = visit.right ? pointsFor(left) : 0;
        go(visit.right ? 'right' : 'scare');
        return true;
    }
    Object.defineProperty(visit, 'left', { get: () => timer.left });
    return Object.assign(visit, {
        live(s) {
            visit.time += s;
            if (visit.phase === 'ask') timer.tick();
            else if (visit.time >= (long[visit.phase] ?? Infinity)) go(NEXT[visit.phase]);
        },
        here() { if (visit.phase !== 'chase') return false; go('show'); return true; },
        shown() { if (visit.phase !== 'show') return false; go('ask'); return timer.start(); },
        answer(k) { return Number.isInteger(k) && k >= 0 && k < question.choices.length && settle(k); }, // only the first one counts
        end() { timer.stop(); visit.phase = 'over'; },
    });
}

/* A new run. Retry makes another one, so nothing of the old run is left. medicines: everything that the admin has put in. */
export function makeRun(medicines, roll = Math.random) {
    const shelf = mix(medicines, roll).slice(0, RULES.books);
    const run = { shelf, books: [], score: 0, correct: 0, lives: RULES.lives, asked: [], final: null, missed: null, misses: [], visit: null }; // missed: the last one
    let wait = null; // seconds until she comes
    Object.defineProperty(run, 'wait', { get: () => wait, enumerable: true });
    return Object.assign(run, {
        /* Closing a book puts it into your bag. The last one begins the final round. */
        collect(book) {
            if (run.books.includes(book) || !shelf.includes(book)) return false;
            run.books.push(book);
            if (run.books.length === shelf.length) { run.final = { done: 0, asked: [] }; wait = RULES.last; }
            return true;
        },
        /* Only called while you walk around, so she never comes while a book, the bag or the menu is open. True: now she comes. */
        due(s) {
            if (run.books.length < Math.min(RULES.first, shelf.length)) return false;
            wait ??= RULES.every[0] + roll() * (RULES.every[1] - RULES.every[0]);
            wait -= s;
            if (wait > 0) return false;
            wait = null;
            return true;
        },
        ask() {
            const { final } = run;
            const question = makeQuestion(run.books, shelf, { roll, not: final ? final.asked : run.asked.slice(-2) });
            (final ? final.asked : run.asked).push(question.right.id);
            return question;
        },
        /* After an answer. Returns what is next: 'walk', 'again' (the final round goes on), 'won' or 'lost'. */
        settle({ right, points, question }) {
            if (!right) {
                run.missed = question.right;
                run.misses.push(question.right.id);
                return --run.lives <= 0 ? 'lost' : run.final ? 'again' : 'walk';
            }
            run.score += points;
            run.correct++;
            if (!run.final) return 'walk';
            return ++run.final.done >= RULES.final ? 'won' : 'again';
        },
    });
}

/* Whether every medicine can be asked about */
export const enough = (medicines) => medicines.length >= RULES.choices && new Set(medicines.map(({ name }) => same(name))).size >= RULES.choices && new Set(medicines.map(({ definition }) => same(definition))).size >= RULES.choices;
