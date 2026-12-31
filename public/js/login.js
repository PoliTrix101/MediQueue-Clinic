/* Login page: depth of the clinic scene, the nurse, wall clock, sky, the way inside (pov.js), Caps Lock warning,
   the login itself and Doctor Bear, who answers to a right or wrong password. */
(() => {
    const side = document.querySelector('.auth-side');
    const nurse = side.querySelector('.nurse-head');
    const inside = document.getElementById('inside');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Depth and the nurse's head: each frame moves part of the way to the target, and stops when it arrives */
    const now = { x: 0, y: 0, headX: 0, headY: 0 };
    const rest = { ...now };
    let target = { ...rest };
    let frame = 0;

    function step() {
        let moving = false;
        for (const key in now) {
            const gap = target[key] - now[key];
            now[key] += calm ? gap : gap * 0.12;
            if (Math.abs(gap) > 0.001) moving = true;
        }
        if (!calm) {
            side.style.setProperty('--look-x', now.x);
            side.style.setProperty('--look-y', now.y);
        }
        turnHead();
        frame = moving && !calm ? requestAnimationFrame(step) : 0;
    }

    function aim(next) {
        target = { ...target, ...next };
        if (away) target.headX = -0.6;
        frame ||= requestAnimationFrame(step);
    }

    addEventListener('pointermove', (event) => {
        if (inside.open) return; // nobody sees this page now
        const face = nurse.getBoundingClientRect();
        const reach = (far) => Math.max(-1, Math.min(1, far / (face.width * 11 || 1)));

        aim({
            headX: reach(event.clientX - (face.left + face.width / 2)),
            headY: reach(event.clientY - (face.top + face.height / 2)),
            x: event.clientX / innerWidth * 2 - 1,
            y: event.clientY / innerHeight * 2 - 1,
        });
    }, { passive: true });

    document.documentElement.addEventListener('pointerleave', () => aim(rest));

    /* The nurse: 9 pictures from left to right, first looking up, then straight, down, and with closed eyes.
       She blinks, and she looks away while you type your password. */
    const password = document.getElementById('password');
    let away = document.activeElement === password; // after a wrong password the cursor is already in the box
    let blinking = false;

    function turnHead() {
        const row = away || blinking ? 3 : now.headY < -0.35 ? 0 : now.headY > 0.35 ? 2 : 1;
        nurse.style.setProperty('--pose', row * 9 + Math.round(4 + now.headX * 4));
    }
    password.addEventListener('focus', () => { away = true; aim({}); });
    password.addEventListener('blur', () => { away = false; aim({ headX: 0, headY: 0 }); });
    if (away) aim({});

    function blink() {
        blinking = !blinking;
        turnHead();
        setTimeout(blink, blinking ? 140 : 2400 + Math.random() * 3600);
    }
    if (!calm) setTimeout(blink, 2000);

    /* Caps Lock warning. Autofill also sends key events, but without getModifierState. */
    const capsLock = document.querySelector('.caps-lock');
    const warn = (event) => { capsLock.textContent = event.getModifierState?.('CapsLock') ? 'Caps Lock is on' : ''; };
    password.addEventListener('keydown', warn);
    password.addEventListener('keyup', warn);
    password.addEventListener('blur', () => { capsLock.textContent = ''; });

    /* Wall clock */
    function tick() {
        const time = new Date();
        const minutes = time.getMinutes();
        side.querySelector('.hand-minute').setAttribute('transform', `rotate(${minutes * 6})`);
        side.querySelector('.hand-hour').setAttribute('transform', `rotate(${(time.getHours() % 12) * 30 + minutes / 2})`);
    }
    tick();
    setInterval(tick, 15000);

    /* The sky starts at the real time (login.blade.php). A click on the sun or the moon shows the next one. */
    const skies = ['day', 'dusk', 'night'];
    const orb = side.querySelector('.orb');
    let wanted = side.dataset.sky;
    let changing = false;

    async function showSky(sky, fade) {
        const inSky = (names) => names.replace(/-(day|dusk|night)(?=[-.])/g, `-${sky}`);
        const shown = [...side.querySelectorAll('.orb img, .stage img')].filter((picture) => picture.currentSrc);
        const loaded = (pictures) => Promise.allSettled(pictures.map((picture) => picture.decode()));

        // First load the pictures of the next sky, so that all of them change at the same moment.
        await loaded(shown.map((picture) => Object.assign(new Image(), { src: inSky(picture.currentSrc) })));
        const change = () => {
            side.dataset.sky = sky;
            for (const picture of side.querySelectorAll('.orb img, .stage :is(img, source)')) {
                for (const name of ['src', 'srcset']) {
                    if (picture.hasAttribute(name)) picture.setAttribute(name, inSky(picture.getAttribute(name)));
                }
            }
            return loaded(shown);
        };
        await (fade && document.startViewTransition ? document.startViewTransition(change).updateCallbackDone : change());
    }

    async function pickSky(sky, fade = false) {
        wanted = sky;
        if (changing) return;
        changing = true;
        while (side.dataset.sky !== wanted) await showSky(wanted, fade); // it can change again while the pictures load
        changing = false;
    }

    orb.addEventListener('click', () => {
        if (!changing) pickSky(skies[(skies.indexOf(side.dataset.sky) + 1) % skies.length], true);
    });

    /* The nurse takes you inside the clinic. What that needs loads only when somebody points at her. */
    const enter = side.querySelector('.enter');
    const label = enter.querySelector('b');
    let script = inside.dataset.script;
    const load = () => import(script).catch((error) => {
        script = `${inside.dataset.script}&again=${Date.now()}`; // a browser never asks twice for a script that did not load
        throw error;
    });

    enter.hidden = !window.WebGL2RenderingContext;
    for (const name of ['pointerenter', 'focus']) enter.addEventListener(name, () => load().catch(() => {}), { once: true });
    enter.addEventListener('click', async () => {
        if (side.classList.contains('is-entering')) return;
        side.classList.add('is-entering'); // comes closer to her while it loads
        label.textContent = 'Look inside';
        try {
            const { open } = await load();
            await open(side, pickSky);
        } catch {
            side.classList.remove('is-entering');
            label.textContent = 'It did not open';
        }
    });

    /* Who turns around at the door of the horror game (maze.blade.php) gets thrown out of it, and lands on the road before the school. A black page covers this one until then. */
    const thrown = document.getElementById('thrown-out');
    if (location.hash === '#thrown-out') {
        thrown.classList.add('is-on');
        history.replaceState(null, '', location.pathname + location.search); // so that it does not happen again when the page loads again
        (enter.hidden ? Promise.reject() : load().then(({ arrive }) => arrive(side, { thrown: true, changeSky: pickSky }))).catch(() => {}).finally(() => thrown.remove());
    }

    /* Lights on and a waiting button while the server or Google answers */
    const form = document.querySelector('.auth-form form');
    const submit = form.querySelector('[type=submit]');
    const google = document.querySelector('.btn-google');
    const labels = new Map([submit, google].map((button) => [button, button.querySelector('span').textContent]));

    function wait(button, text) {
        document.body.classList.add('logging-in');
        button.setAttribute('aria-busy', 'true');
        button.querySelector('span').textContent = text;
    }

    function ready() {
        document.body.classList.remove('logging-in');
        submit.disabled = false;
        submit.classList.remove('is-checking', 'is-right');
        labels.forEach((text, button) => {
            button.removeAttribute('aria-busy');
            button.querySelector('span').textContent = text;
        });
    }

    /* Doctor Bear: he pops up on the password box, and each wrong password makes him angrier */
    const bear = form.querySelector('.login-bear');
    const says = bear.querySelector('.login-says');
    const moods = [['sad', 'Oops!'], ['cross', 'Hey!'], ['angry', 'Grrr!']];
    let wrongs = bear.classList.contains('is-open') ? 1 : 0; // the page can already open with an error

    function showBear(mood, title, text) {
        bear.classList.remove('is-open', 'is-tapping');
        void bear.offsetWidth; // starts his animations again
        bear.dataset.mood = mood;
        says.setAttribute('role', mood === 'happy' ? 'status' : 'alert');
        says.querySelector('strong').textContent = title;
        says.querySelector('span').textContent = text;
        bear.classList.add('is-open');
    }

    function tap() {
        bear.classList.add('is-tapping');
        password.setAttribute('aria-invalid', 'true');
        password.setAttribute('aria-describedby', 'loginError');
    }
    if (wrongs) tap();

    function wrong(text) {
        const [mood, title] = moods[Math.min(wrongs, moods.length - 1)];
        wrongs++;
        ready();
        showBear(mood, title, text);
        tap();
        submit.classList.add('is-wrong');
        password.focus();
        password.select();
    }

    submit.addEventListener('animationend', (event) => {
        if (event.animationName === 'login-shake') submit.classList.remove('is-wrong');
    });

    // He stops tapping when you try again.
    form.addEventListener('input', () => {
        bear.classList.remove('is-tapping');
        password.removeAttribute('aria-invalid');
    });

    /* Log in without leaving the page, so that the button and the bear can answer first */
    const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, calm ? ms / 2 : ms); });

    submit.addEventListener('pointerdown', (event) => {
        const box = submit.getBoundingClientRect();
        submit.style.setProperty('--x', `${event.clientX - box.left}px`);
        submit.style.setProperty('--y', `${event.clientY - box.top}px`);
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (submit.disabled) return;
        wait(submit, 'Checking…');
        submit.disabled = true;
        submit.classList.remove('is-wrong');
        submit.classList.add('is-checking');

        let response;
        try {
            [response] = await Promise.all([
                fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, redirect: 'manual' }),
                pause(600), // time for the green to be seen
            ]);
        } catch {
            ready();
            showBear('sad', 'Oops!', 'MediQueue did not answer. Check your internet, then try again.');
            submit.focus();
            return;
        }

        const answer = await response.json().catch(() => null);
        if (response.status === 422 && answer?.errors) {
            wrong(Object.values(answer.errors)[0][0]);
        } else if (response.ok && answer?.redirect) {
            submit.removeAttribute('aria-busy');
            submit.classList.add('is-right');
            submit.querySelector('span').textContent = 'Welcome!';
            password.removeAttribute('aria-invalid');
            showBear('happy', 'Yay!', 'That is correct. Come in!');
            await pause(1300);
            location.assign(answer.redirect);
        } else {
            form.submit(); // anything else, such as a page that was open too long: the normal way shows it
        }
    });

    google.addEventListener('click', (event) => {
        // With these keys the link opens in another tab, and this page stays.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        wait(google, 'Opening Google…');
    });

    // Coming back with the browser's Back button
    addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
        ready();
        bear.classList.remove('is-open', 'is-tapping');
        wrongs = 0;
    });
})();
