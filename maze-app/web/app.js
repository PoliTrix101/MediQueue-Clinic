/* What only the app needs, next to the game: the Back button of the phone, and silence when the app is not in front. */
{
    if (location.search === '?low') { // the last try was too much for this phone
        try { localStorage.setItem('maze-options', JSON.stringify({ ...JSON.parse(localStorage.getItem('maze-options') ?? '{}'), graphics: 'low' })); } catch { /* then as before */ }
    }
    const { body } = document;
    const open = () => document.querySelector('.page:not([hidden])');

    /* Answers "leave" when the app may close */
    window.back = () => {
        const page = open();
        if (!page) {
            if (body.classList.contains('is-playing')) document.querySelector('.touch-pause').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
            return body.classList.contains('is-ready') ? 'stay' : 'leave';
        }
        if (page.dataset.page === 'menu') return 'leave';
        page.querySelector('.page-back, [data-do="resume"], [data-do="menu"]').click();
        return 'stay';
    };

    let sound;
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...how) { super(...how); sound = this; } };
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) sound?.suspend();
        else if (open()?.dataset.page !== 'pause') sound?.resume();
    });
    document.addEventListener('contextmenu', (event) => event.preventDefault());
}
