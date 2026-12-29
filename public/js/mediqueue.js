/* Shared behaviour for every MediQueue page. */
(() => {
    /* Mobile menu */
    const toggle = document.querySelector('.menu-toggle');
    const scrim = document.querySelector('.scrim');

    const setMenu = (open) => {
        document.body.classList.toggle('nav-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        scrim.hidden = !open;
        if (open) document.querySelector('.nav-link')?.focus();
    };

    if (toggle && scrim) {
        toggle.addEventListener('click', () => setMenu(!document.body.classList.contains('nav-open')));
        scrim.addEventListener('click', () => setMenu(false));
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {
                setMenu(false);
                toggle.focus();
            }
        });
    }

    /* On phones table rows become cards, so each cell needs its heading */
    document.querySelectorAll('.table').forEach((table) => {
        const headings = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
        table.querySelectorAll('tbody tr').forEach((row) => {
            [...row.cells].forEach((cell, i) => { cell.dataset.label = headings[i] ?? ''; });
        });
    });

    /* <input data-filter="#table"> hides the rows that do not match */
    document.querySelectorAll('[data-filter]').forEach((input) => {
        const table = document.querySelector(input.dataset.filter);
        const none = document.querySelector('[data-filter-empty]');
        if (!table) return; // the list is empty
        input.addEventListener('input', () => {
            const term = input.value.trim().toLowerCase();
            let visible = 0;
            table.querySelectorAll('tbody tr').forEach((row) => {
                row.hidden = !row.textContent.toLowerCase().includes(term);
                if (!row.hidden) visible++;
            });
            table.hidden = visible === 0;
            none.hidden = visible > 0;
        });
    });

    /* <span data-preview="field" data-empty="Name"> shows what is typed in that field */
    document.querySelectorAll('[data-preview]').forEach((place) => {
        const input = document.querySelector(`[name="${place.dataset.preview}"]`);
        const show = () => { place.textContent = input.value.trim() || place.dataset.empty; };
        input.addEventListener('input', show);
        show();
    });

    /* The eye that shows a password: <x-show-password for="inputId" /> */
    document.querySelectorAll('[data-show-password]').forEach((eye) => {
        const input = document.getElementById(eye.dataset.showPassword);
        const show = (visible) => {
            input.type = visible ? 'text' : 'password';
            eye.setAttribute('aria-pressed', String(visible));
        };
        eye.addEventListener('mousedown', (event) => event.preventDefault()); // typing can go on
        eye.addEventListener('click', () => show(input.type === 'password'));
        // Browsers only treat hidden boxes as passwords, so hide it before sending.
        input.form.addEventListener('submit', () => show(false));
    });

    /* <button data-open="dialogId"> */
    document.querySelectorAll('[data-open]').forEach((button) => {
        button.addEventListener('click', () => document.getElementById(button.dataset.open).showModal());
    });

    /* Dialogs close on the backdrop and on [data-close] */
    document.querySelectorAll('dialog').forEach((dialog) => {
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
        });
    });

    /* Visit form: a mistake in a box that is now hidden must not stop the form from saving */
    document.querySelectorAll('.visit-form').forEach((form) => {
        const update = () => form.querySelectorAll('.for-illness, .for-injury').forEach((part) => {
            part.querySelectorAll('input, select, textarea').forEach((box) => { box.disabled = part.getClientRects().length === 0; });
        });
        form.addEventListener('change', update);
        update();
    });

    /* <x-from-storage>: every item is on the page already, and Add shows the chosen one.
       The box of an item that is not shown is disabled, so it is not sent. */
    document.querySelectorAll('[data-given]').forEach((given) => {
        const select = given.querySelector('select');
        const show = (row, visible) => {
            const box = row.querySelector('input');
            row.hidden = !visible;
            box.disabled = !visible;
            box.value = 1;
            select.querySelector(`option[value="${row.dataset.item}"]`).disabled = visible;
            given.dispatchEvent(new Event('input', { bubbles: true })); // the notes save by themselves
        };
        given.addEventListener('click', (event) => {
            const button = event.target.closest('button');
            const row = button?.closest('[data-item]');
            if (row) {
                show(row, false);
                select.focus();
            } else if (button && select.value) {
                const chosen = given.querySelector(`[data-item="${select.value}"]`);
                show(chosen, true);
                select.value = '';
                chosen.querySelector('input').select();
            } else if (button) {
                select.focus();
            }
        });
    });

    /* The visit form: <form data-login-check="url" data-autosave>
       data-autosave sends the notes to that address while the nurse types, and when the page is left.
       Before the form itself is sent, the same address tells if the login still works. If it ended, the form stays
       on the screen with everything in it. */
    const loginChecks = new WeakMap(); // form => a function that gives true when it can be sent
    document.querySelectorAll('form[data-login-check]').forEach((form) => {
        const autosave = form.hasAttribute('data-autosave');
        const status = document.querySelector('[data-save-status]');
        let changed = form.hasAttribute('data-unsaved'); // it came back with a mistake to correct
        let failed = false;
        let sending = false;
        let timer = null;

        const say = (text, isBad = false) => {
            status.textContent = text;
            status.classList.toggle('is-bad', isBad);
        };
        const later = () => {
            if (autosave && !sending) timer ??= setTimeout(save, failed ? 15000 : 3000);
        };

        async function save(keepalive = false) {
            clearTimeout(timer);
            timer = null;
            const data = new FormData(form);
            const headers = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
            // The cookie has the newest token, also after a new login in another tab.
            const cookie = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
            if (cookie) {
                data.delete('_token');
                headers['X-XSRF-TOKEN'] = decodeURIComponent(cookie[1]);
            }
            const hadChanges = changed;
            if (autosave) changed = false;
            let problem = 'Check the connection.';
            try {
                const response = await fetch(form.dataset.loginCheck, { method: 'POST', body: data, headers, keepalive: keepalive === true });
                if (response.status === 409) {
                    say('This visit is not open any more.', true);
                    return true; // sending the form tells why
                }
                if (response.ok && !response.redirected) {
                    const { saved, token } = await response.json();
                    form.elements._token.value = token;
                    failed = false;
                    say(saved ? `Notes saved at ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '');
                    // What the health boxes have now is what the server has, see Student::changedHealth.
                    if (saved) form.querySelectorAll('[name^="health_shown["]').forEach((shown) => { shown.value = data.get(shown.name.slice(13, -1)) ?? ''; });
                    return true;
                }
                if ([401, 403, 419].includes(response.status) || response.redirected) problem = 'You were logged out. Log in again in another tab, then come back here.';
            } catch { /* no connection */ }
            changed ||= hadChanges;
            failed = true;
            say(`Not saved. ${problem}`, true);
            if (changed) later();
            return false;
        }
        loginChecks.set(form, save);

        form.addEventListener('input', () => { changed = true; later(); });
        const leave = () => { if (autosave && changed && !sending) save(true); };
        addEventListener('pagehide', leave);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) leave();
            else if (failed) save();
        });
        addEventListener('beforeunload', (event) => {
            if (changed && !sending && (failed || !autosave)) event.preventDefault();
        });
        form.addEventListener('sending', () => { sending = true; });
        addEventListener('pageshow', () => { sending = false; }); // also after going back to this page

        // First the login, then the question of data-confirm.
        let checking = false;
        let checked = false;
        form.addEventListener('submit', async (event) => {
            if (checked) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (checking) return;
            checking = true;
            checked = await save();
            checking = false;
            if (checked) form.requestSubmit();
            checked = false;
        });
        if (changed) later();
    });

    /* <form data-confirm="Question?" data-confirm-button="Yes, cancel it">
       data-confirm-note="field" also asks for a message, and puts it in that hidden field. */
    const confirmDialog = document.getElementById('confirmDialog');
    const confirmNote = document.getElementById('confirmNote');
    const confirmNoteText = document.getElementById('confirmNoteText');
    let pending = null;

    document.querySelectorAll('form[data-confirm]').forEach((form) => {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            pending = form;
            const yes = confirmDialog.querySelector('[data-yes]');
            confirmDialog.querySelector('h2').textContent = form.dataset.confirm;
            confirmDialog.querySelector('p').textContent = form.dataset.confirmText ?? '';
            yes.textContent = form.dataset.confirmButton ?? 'Yes, continue';
            yes.className = 'btn ' + (form.hasAttribute('data-confirm-safe') ? 'btn-primary' : 'btn-danger-solid');
            confirmNote.hidden = !form.dataset.confirmNote;
            confirmNoteText.value = '';
            confirmDialog.showModal();
        });
    });

    confirmDialog?.querySelector('[data-yes]').addEventListener('click', () => {
        confirmDialog.close();
        if (pending?.dataset.confirmNote) pending.elements[pending.dataset.confirmNote].value = confirmNoteText.value;
        pending?.dispatchEvent(new Event('sending'));
        pending?.submit();
    });

    /* <button type="button" form="formId" data-send-to="url"> sends the form to another address as it is, without
       checks or questions. The address is put back, so that the form still works after going back to this page. */
    document.querySelectorAll('[data-send-to]').forEach((button) => {
        button.addEventListener('click', async () => {
            const check = loginChecks.get(button.form);
            if (check && !(await check())) return;
            const action = button.form.getAttribute('action');
            button.form.setAttribute('action', button.dataset.sendTo);
            button.form.dispatchEvent(new Event('sending'));
            button.form.submit();
            button.form.setAttribute('action', action);
        });
    });

    /* <form data-once> ignores a double click. After a moment it can be sent again, for example after going back. */
    document.querySelectorAll('form[data-once]').forEach((form) => {
        let sentAt = -Infinity;
        form.addEventListener('submit', (event) => {
            if (event.timeStamp - sentAt < 3000) return event.preventDefault();
            sentAt = event.timeStamp;
        });
    });

    /* <button data-reason="long text"> shows the whole text */
    const textDialog = document.getElementById('textDialog');
    document.querySelectorAll('[data-reason]').forEach((button) => {
        button.addEventListener('click', () => {
            textDialog.querySelector('h2').textContent = button.dataset.reasonTitle ?? 'Reason for visit';
            textDialog.querySelector('p').textContent = button.dataset.reason;
            textDialog.showModal();
        });
    });

    /* Notification bell of students, staff and nurses */
    const bell = document.querySelector('.bell');
    if (bell) {
        const button = bell.querySelector('.bell-button');
        const count = bell.querySelector('.bell-count');
        const panel = bell.querySelector('.bell-panel');
        const body = bell.querySelector('.bell-body');
        let latest = 0;

        const setCount = (unread) => {
            count.hidden = unread === 0;
            count.textContent = unread > 9 ? '9+' : unread;
            button.setAttribute('aria-label', 'Notifications' + (unread ? `, ${unread} new` : ''));
        };

        // Only the newest request may change the list, so a slow old one never brings back read items.
        const load = async (url, method) => {
            const turn = ++latest;
            try {
                const response = await fetch(url, { method, headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-TOKEN': bell.dataset.token } });
                if (!response.ok || response.redirected) return;
                const list = await response.text();
                if (turn !== latest) return;
                body.innerHTML = list;
                setCount(method === 'POST' ? 0 : Number(body.firstElementChild.dataset.unread));
            } catch { /* offline: the next check tries again */ }
        };
        const check = () => {
            if (!document.hidden && panel.hidden) load(bell.dataset.url, 'GET');
        };

        const setBell = (open) => {
            panel.hidden = !open;
            button.setAttribute('aria-expanded', String(open));
            if (open) load(bell.dataset.readUrl, 'POST');
        };
        button.addEventListener('click', () => setBell(panel.hidden));
        document.addEventListener('click', (event) => {
            if (!panel.hidden && !event.composedPath().includes(bell)) setBell(false);
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !panel.hidden) {
                setBell(false);
                button.focus();
            }
        });

        // Look for news every minute, but only for an hour: each check keeps the login alive,
        // and a page left open on a shared computer must still log out by itself.
        let checks = 60;
        const timer = setInterval(() => {
            check();
            if (--checks === 0) clearInterval(timer);
        }, 60000);
        document.addEventListener('visibilitychange', check);
    }

    /* The page change effect is only for logging in and out */
    addEventListener('pageswap', (event) => {
        const next = event.activation?.entry?.url;
        const isLogin = (url) => new URL(url).pathname === '/login';
        if (event.viewTransition && !(next && isLogin(location.href) !== isLogin(next))) event.viewTransition.skipTransition();
    });
})();
