/* Login page: cursor light, nurse's eyes, wall clock, Caps Lock warning and the waiting state of the buttons. */
(() => {
    const side = document.querySelector('.auth-side');
    const pupils = side.querySelector('.pupils');
    const nurse = side.querySelector('.nurse');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* Light and eyes: each frame moves part of the way to the target, and stops when it arrives */
    const now = { x: 0.72, y: 0.72, eyeX: 0, eyeY: 0 };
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
        side.style.setProperty('--light-x', `${now.x * 100}%`);
        side.style.setProperty('--light-y', `${now.y * 100}%`);
        pupils.setAttribute('transform', `translate(${now.eyeX * 2.4} ${now.eyeY * 2.4})`);
        frame = moving && !calm ? requestAnimationFrame(step) : 0;
    }

    function aim(next) {
        target = { ...target, ...next };
        frame ||= requestAnimationFrame(step);
    }

    addEventListener('pointermove', (event) => {
        const box = side.getBoundingClientRect();
        const face = nurse.getBoundingClientRect();

        const dx = event.clientX - (face.left + face.width * 0.4);
        const dy = event.clientY - (face.top + face.height * 0.3);
        const length = Math.hypot(dx, dy) || 1;
        const inside = event.clientX <= box.right && event.clientY <= box.bottom;

        aim({
            eyeX: dx / length,
            eyeY: dy / length,
            x: inside ? (event.clientX - box.left) / box.width : rest.x,
            y: inside ? (event.clientY - box.top) / box.height : rest.y,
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

    form.addEventListener('submit', () => {
        wait(submit, 'Logging in…');
        submit.disabled = true;
    });

    google.addEventListener('click', (event) => {
        // With these keys the link opens in another tab, and this page stays.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        wait(google, 'Opening Google…');
    });

    // Coming back with the browser's Back button
    addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
        document.body.classList.remove('logging-in');
        submit.disabled = false;
        labels.forEach((text, button) => {
            button.removeAttribute('aria-busy');
            button.querySelector('span').textContent = text;
        });
    });
})();
