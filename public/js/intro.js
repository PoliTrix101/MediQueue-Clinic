/* Login page: the opening with both logos. It plays once per browser tab, when someone opens the website.
   Any click or key skips it. The animations and their timing are under "Intro" in mediqueue.css. */
(() => {
    const LEAVE_AFTER = 2900; // ms: both logos are in and have beaten once
    const LOAD_LIMIT = 4000; // ms: on a very slow connection, go straight to the login page

    // Not for someone who was already on the website, for example after logging out.
    if (document.referrer.startsWith(`${location.origin}/`)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
        if (sessionStorage.getItem('introSeen')) return;
        sessionStorage.setItem('introSeen', '1');
    } catch {
        return; // storage is blocked: without it the intro would play on every visit
    }

    document.body.prepend(document.getElementById('introTemplate').content.cloneNode(true));
    const intro = document.querySelector('.intro');
    let timer = 0;

    function leave() {
        clearTimeout(timer);
        removeEventListener('keydown', leave);
        intro.classList.add('is-playing', 'is-leaving');
    }

    function remove() {
        clearTimeout(timer);
        removeEventListener('keydown', leave);
        intro.remove();
    }

    intro.addEventListener('click', leave);
    addEventListener('keydown', leave);
    intro.addEventListener('animationend', (event) => {
        if (event.animationName === 'intro-zoom') remove();
    });

    // A tab opened in the background waits until someone looks at it.
    const visible = new Promise((resolve) => {
        if (!document.hidden) resolve();
        else document.addEventListener('visibilitychange', resolve, { once: true });
    });

    const loaded = Promise.all([...intro.querySelectorAll('img')].map((image) => image.decode()));
    const tooSlow = new Promise((resolve, reject) => { setTimeout(reject, LOAD_LIMIT); });

    Promise.race([loaded, tooSlow]).then(() => visible).then(() => {
        if (intro.classList.contains('is-leaving')) return; // skipped while loading
        intro.classList.add('is-playing');
        timer = setTimeout(leave, LEAVE_AFTER);
    }).catch(remove);
})();
