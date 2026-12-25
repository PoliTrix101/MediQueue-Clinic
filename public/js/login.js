/* Login page: depth of the clinic scene, nurse's eyes, wall clock, sky, Caps Lock warning,
   the login itself and Doctor Bear, who answers to a right or wrong password. */
(() => {
    const side = document.querySelector('.auth-side');
    const pupils = side.querySelector('.pupils');
    const nurse = side.querySelector('.nurse');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Depth and eyes: each frame moves part of the way to the target, and stops when it arrives */
    const now = { x: 0, y: 0, eyeX: 0, eyeY: 0 };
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
        pupils.setAttribute('transform', `translate(${now.eyeX * 2.4} ${now.eyeY * 2.4})`);
        frame = moving && !calm ? requestAnimationFrame(step) : 0;
    }

    function aim(next) {
        target = { ...target, ...next };
        frame ||= requestAnimationFrame(step);
    }

    addEventListener('pointermove', (event) => {
        const face = nurse.getBoundingClientRect();
        const dx = event.clientX - (face.left + face.width * 0.4);
        const dy = event.clientY - (face.top + face.height * 0.3);
        const length = Math.hypot(dx, dy) || 1;

        aim({
            eyeX: dx / length,
            eyeY: dy / length,
            x: event.clientX / innerWidth * 2 - 1,
            y: event.clientY / innerHeight * 2 - 1,
        });
    }, { passive: true });

    document.documentElement.addEventListener('pointerleave', () => aim(rest));

    /* The nurse looks away while you type your password */
    const password = document.getElementById('password');
    password.addEventListener('focus', () => nurse.classList.add('not-looking'));
    password.addEventListener('blur', () => nurse.classList.remove('not-looking'));
    if (document.activeElement === password) nurse.classList.add('not-looking'); // after a wrong password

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
        side.querySelector('.hand-minute').setAttribute('transform', `rotate(${minutes * 6} 366 114)`);
        side.querySelector('.hand-hour').setAttribute('transform', `rotate(${(time.getHours() % 12) * 30 + minutes / 2} 366 114)`);
    }
    tick();
    setInterval(tick, 15000);

    /* The sky starts at the real time (login.blade.php). A click on the sun or the moon shows the next one. */
    const skies = ['day', 'dusk', 'night'];
    side.querySelector('.orb').addEventListener('click', () => {
        const change = () => { side.dataset.sky = skies[(skies.indexOf(side.dataset.sky) + 1) % skies.length]; };
        if (document.startViewTransition) document.startViewTransition(change); // fades from one to the other
        else change();
    });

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
