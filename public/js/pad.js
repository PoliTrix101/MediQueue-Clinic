/* The paper on the desk of the clinic: you write and draw on it with the pens from the cup. pov.js loads this when you press the paper the
   first time, and puts what you drew on the paper in the clinic. Nothing is saved or sent: the drawing is gone when you leave the page. */

const PENS = { blue: '#1d4fd7', red: '#dc2f41', green: '#128a65', black: '#2b2e38' };
const WIDE = 1050; // 5 dots for every millimetre of the paper
const HIGH = 1485;
const LINE = 5.2; // how wide a pen writes, in dots
const RUBBER = 64;

/* section: .pov-pad. scribble: makes the sound of the pen. Every page of the notebooks (.pov-page) is a paper of its own. */
export function makePad(section, scribble) {
    const canvas = section.querySelector('canvas');
    const pen = canvas.getContext('2d');
    const nib = section.querySelector('.pov-nib');
    const [undoButton, newButton] = ['undo', 'new'].map((name) => section.querySelector(`[data-do="${name}"]`));
    const tools = [...section.querySelectorAll('[data-pen]')];
    let tool = 'blue';
    let lines = []; // everything since the page loaded. A new paper is a line too, so that you can undo it.
    const papers = { desk: lines };
    const pages = [...section.querySelectorAll('.pov-page')];
    const [sheet, turns, count] = ['.pov-sheet', '.pov-turns', '.pov-turns output'].map((name) => section.querySelector(name));
    let [book, page] = ['', 0]; // the notebook that is open, and its page
    let line; // the one that you draw now
    Object.assign(canvas, { width: WIDE, height: HIGH });

    /* Draws the last part of a line: from the middle between two points to the next middle, so that corners become round */
    function stroke({ tool: by, points }, i) {
        const [a, b, c] = [points[Math.max(i - 2, 0)], points[Math.max(i - 1, 0)], points[i]];
        pen.globalCompositeOperation = by === 'rubber' ? 'destination-out' : 'source-over';
        pen.strokeStyle = PENS[by] ?? '#000';
        pen.lineCap = pen.lineJoin = 'round';
        pen.lineWidth = c[2];
        pen.beginPath();
        pen.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        pen.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2);
        pen.stroke();
    }

    /* The end of a line, from the last middle to where you lift the pen. A line of one point is a dot. */
    function finish({ tool: by, points }) {
        const [b, c] = [points.at(-2) ?? points[0], points.at(-1)];
        stroke({ tool: by, points: [b, c, c] }, 2);
    }

    function redraw() {
        pen.clearRect(0, 0, WIDE, HIGH);
        for (const one of lines.slice(lines.findLastIndex(({ tool: by }) => by === 'new') + 1)) {
            one.points.forEach((_, i) => stroke(one, i));
            finish(one);
        }
        showButtons();
    }

    const isEmpty = () => !lines.length || lines.at(-1).tool === 'new';

    function showButtons() {
        undoButton.disabled = !lines.length;
        newButton.disabled = isEmpty();
    }

    function pick(name) {
        tool = name;
        tools.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.pen === name)));
        nib.classList.toggle('is-rubber', name === 'rubber');
        section.style.setProperty('--pen', PENS[name] ?? '#fff');
    }

    /* The pen in the picture goes where your hand is */
    function follow(event, box) {
        nib.style.translate = `${event.clientX - box.left}px ${event.clientY - box.top}px`;
    }

    function add(event, box) {
        const [x, y] = [(event.clientX - box.left) / box.width * WIDE, (event.clientY - box.top) / box.height * HIGH];
        const before = line.points.at(-1);
        const far = before ? Math.hypot(x - before[0], y - before[1]) : 0;
        if (before && far < 1.5) return;
        const fast = Math.min(far / Math.max(event.timeStamp - line.time, 1) / 5, 1); // 1 is a quick line across the paper
        const pressed = event.pointerType === 'pen' && event.pressure ? 0.55 + 0.9 * event.pressure : 1;
        const wide = tool === 'rubber' ? RUBBER : LINE * pressed * (1.15 - 0.4 * fast); // ink runs out thinner when you are quick
        line.points.push([x, y, before ? before[2] * 0.7 + wide * 0.3 : wide]);
        line.time = event.timeStamp;
        if (before) scribble(fast, tool === 'rubber');
        stroke(line, line.points.length - 1);
    }

    canvas.addEventListener('pointerdown', (event) => {
        if (event.button || line) return; // only one finger draws
        event.preventDefault();
        section.focus({ preventScroll: true });
        canvas.setPointerCapture(event.pointerId);
        line = { tool, points: [], id: event.pointerId, time: event.timeStamp };
        const box = canvas.getBoundingClientRect();
        nib.classList.add('is-down');
        follow(event, box);
        add(event, box);
        finish(line);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (line && event.pointerId !== line.id) return;
        const box = canvas.getBoundingClientRect();
        follow(event, box);
        if (!line) return;
        const all = event.getCoalescedEvents?.() ?? [];
        (all.length ? all : [event]).forEach((one) => add(one, box));
    });
    canvas.addEventListener('lostpointercapture', (event) => {
        if (!line || event.pointerId !== line.id) return;
        finish(line);
        lines.push(line);
        line = null;
        nib.classList.remove('is-down');
        showButtons();
    });

    function undo() {
        if (line || !lines.length) return;
        lines.pop();
        redraw();
        if (undoButton.disabled && document.activeElement === undoButton) section.focus({ preventScroll: true });
    }

    for (const button of tools) {
        button.style.setProperty('--pen', PENS[button.dataset.pen] ?? '#fff');
        button.addEventListener('click', () => pick(button.dataset.pen));
    }
    undoButton.addEventListener('click', undo);
    newButton.addEventListener('click', () => {
        lines.push({ tool: 'new', points: [] });
        redraw();
        section.focus({ preventScroll: true });
    });
    /* Opens a notebook at the page where you left it, or without a name the paper of the desk */
    const left = {};
    function open(name = '', to = left[name] ?? 0) {
        const mine = pages.filter((one) => one.dataset.book === name);
        [book, page] = [name, Math.min(Math.max(to, 0), Math.max(mine.length - 1, 0))];
        left[name] = page;
        pages.forEach((one) => { one.hidden = one !== mine[page]; });
        section.classList.toggle('is-book', Boolean(name));
        section.setAttribute('aria-label', name ? section.dataset.book : section.dataset.desk);
        turns.hidden = !name;
        count.textContent = `${page + 1} / ${mine.length}`;
        turns.querySelectorAll('button').forEach((button) => { button.disabled = Number(button.dataset.turn) < 0 ? !page : page === mine.length - 1; });
        lines = papers[name ? `${name} ${page}` : 'desk'] ??= [];
        redraw();
    }

    function turn(by) {
        const mine = pages.filter((one) => one.dataset.book === book);
        if (!book || line || !mine[page + by]) return;
        open(book, page + by);
        scribble(1, true);
        sheet.getAnimations().forEach((one) => one instanceof CSSTransition || one.cancel());
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) sheet.animate([{ transform: `perspective(1600px) rotateY(${by * 38}deg)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'ease-out' });
        if (document.activeElement.disabled || document.activeElement === document.body) section.focus({ preventScroll: true });
    }
    turns.addEventListener('click', (event) => { const button = event.target.closest('button'); if (button) turn(Number(button.dataset.turn)); });

    pick(tool);
    open();

    return { undo, open, turn, picture: () => { if (book) open(); return isEmpty() ? null : canvas; } };
}
