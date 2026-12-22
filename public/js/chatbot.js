/* The student chatbot, "Doctor Cat". Answers come from the server; see ClinicChatbot.php. */
(() => {
    const box = document.querySelector('.chatbot');
    if (!box) return;

    const start = JSON.parse(box.dataset.start);
    const opener = box.querySelector('.chatbot-button');
    const panel = box.querySelector('.chatbot-window');
    const log = box.querySelector('.chatbot-log');
    const form = box.querySelector('.chatbot-form');
    const input = form.querySelector('input');
    const send = form.querySelector('button');
    const languages = [...box.querySelectorAll('[data-language]')];

    const cat = opener.querySelector('.doctor-cat');
    const bigCat = panel.querySelector('.chatbot-stage .doctor-cat');
    const bubble = box.querySelector('.chatbot-bubble');

    // Little things the cat does by herself, and for how long. A yawn ends in a nap.
    const routines = { waving: 1800, reading: 5200, dressing: 4400, dancing: 4500, yawning: 3000, napping: 4800 };
    const actions = ['thinking', 'happy', ...Object.keys(routines)].map((name) => `is-${name}`);

    /* Without a time, the action goes on until the next call. */
    const timers = new WeakMap();
    function act(who, action, time) {
        clearTimeout(timers.get(who));
        who.classList.remove(...actions);
        if (!action) return;
        who.getBoundingClientRect(); // lets the same movement start again
        who.classList.add(`is-${action}`);
        if (time) timers.set(who, setTimeout(() => (action === 'yawning' ? act(who, 'napping', routines.napping) : act(who)), time));
    }

    // Each routine has its turn before the first one comes back.
    const order = ['reading', 'dancing', 'dressing', 'yawning', 'waving'];
    function nextRoutine(who) {
        const routine = order.shift();
        order.push(routine);
        act(who, routine, routines[routine]);
    }

    // The chat itself is never stored, because school computers are shared.
    let language = 'en';
    try { language = localStorage.getItem('chatbot-language') ?? 'en'; } catch { /* storage is blocked */ }
    if (!start[language]) language = 'en';

    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        return node;
    };

    function add(message, className) {
        message.classList.add('chatbot-message', className);
        log.append(message);
        // A long answer is shown from its first line.
        log.scrollTop = Math.min(log.scrollHeight, message.offsetTop - log.offsetTop - 12);
        return message;
    }

    function addAnswer({ text, note, urgent, links = [], suggestions = [] }) {
        const message = element('div', urgent ? 'is-urgent' : '');
        message.append(element('p', '', text));
        if (note) message.append(element('p', 'chatbot-note', note));

        if (links.length) {
            const row = element('div', 'chatbot-choices');
            links.forEach(({ label, url }) => {
                const link = element('a', '', label);
                link.href = url;
                row.append(link);
            });
            message.append(row);
        }

        if (suggestions.length) {
            const row = element('div', 'chatbot-choices');
            suggestions.forEach(({ topic, text: question }) => {
                const choice = element('button', '', question);
                choice.type = 'button';
                choice.addEventListener('click', () => ask(question, topic));
                row.append(choice);
            });
            message.append(row);
        }

        add(message, 'from-cat');
    }

    async function ask(message, topic = null) {
        if (send.disabled) return;
        send.disabled = true;
        add(element('p', '', message), 'from-me');

        act(bigCat, 'thinking');
        const waiting = element('p', 'chatbot-waiting');
        waiting.append(element('span', 'sr-only', 'Doctor Cat is answering'), element('i', ''), element('i', ''), element('i', ''));
        add(waiting, 'from-cat');

        let answer;
        try {
            const response = await fetch(box.dataset.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': box.dataset.token },
                body: JSON.stringify({ message, topic, language }),
            });

            if (response.ok && !response.redirected) answer = await response.json();
            else if (response.status === 429) answer = { failed: true, text: 'That was a lot of questions. Please wait one minute, then try again.' };
            else answer = { failed: true, text: 'This page was open for too long. Please reload it and ask again.' };
        } catch {
            answer = { failed: true, text: 'I cannot reach MediQueue right now. Please check your connection and try again.' };
        }

        waiting.remove();
        send.disabled = false;
        addAnswer(answer);
        // The cat stays calm when something is wrong.
        act(bigCat, answer.urgent || answer.failed ? null : 'happy', 900);
    }

    function setLanguage(code) {
        language = code;
        try { localStorage.setItem('chatbot-language', code); } catch { /* storage is blocked */ }
        languages.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.language === code)));
    }

    const hello = () => addAnswer({ text: start[language].hello, suggestions: start[language].suggestions });

    // A small "Hi!" beside the button, once for each student who logs in.
    function greet() {
        act(cat, 'waving', 2600);

        try {
            if (sessionStorage.getItem('chatbot-greeted') === box.dataset.student) return;
            sessionStorage.setItem('chatbot-greeted', box.dataset.student);
        } catch { return; /* storage is blocked, so it would show on every page */ }

        bubble.textContent = start[language].bubble;
        bubble.hidden = false;
        setTimeout(() => { bubble.hidden = true; }, 7000);
    }

    function setOpen(open) {
        panel.hidden = !open;
        opener.setAttribute('aria-expanded', String(open));
        bubble.hidden = true;
        if (open) {
            if (!log.childElementCount) hello();
            act(bigCat, 'waving', 3000);
            input.focus();
        } else {
            opener.focus();
        }
    }

    setLanguage(language);
    languages.forEach((button) => button.addEventListener('click', () => {
        if (button.dataset.language === language) return;
        setLanguage(button.dataset.language);
        hello();
    }));

    setTimeout(() => { if (panel.hidden) greet(); }, 900);
    // The cat that is on screen does something every few seconds.
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    setInterval(() => {
        const who = panel.hidden ? cat : bigCat;
        const busy = actions.some((name) => who.classList.contains(name));
        if (!busy && !document.hidden && !still.matches) nextRoutine(who);
    }, 12000);
    opener.addEventListener('mouseenter', () => act(cat, 'waving', routines.waving));
    bigCat.addEventListener('click', () => nextRoutine(bigCat)); // shows the next routine
    bubble.addEventListener('click', () => setOpen(true));

    opener.addEventListener('click', () => setOpen(panel.hidden));
    box.querySelector('.chatbot-close').addEventListener('click', () => setOpen(false));
    panel.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const message = input.value.trim();
        if (!message || send.disabled) return;
        input.value = '';
        ask(message);
    });
})();
