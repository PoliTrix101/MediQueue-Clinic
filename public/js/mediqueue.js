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
        pending?.submit();
    });

    /* <button type="button" form="formId" data-send-to="url"> sends the form to another address as it is, without
       checks or questions. The address is put back, so that the form still works after going back to this page. */
    document.querySelectorAll('[data-send-to]').forEach((button) => {
        button.addEventListener('click', () => {
            const action = button.form.getAttribute('action');
            button.form.setAttribute('action', button.dataset.sendTo);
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

    /* Notification bell of students and staff */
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
