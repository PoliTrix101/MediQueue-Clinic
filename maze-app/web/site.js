/* What only the website needs, next to the game: is this a phone, and how much of the house is here */
{
    const { body } = document;
    if (matchMedia('(pointer: coarse)').matches) body.classList.add('is-touch');
    document.addEventListener('contextmenu', (event) => { if (body.classList.contains('is-touch')) event.preventDefault(); }); // who holds Map or Take wants no menu

    /* real.js reads the pack with this. 23 MB take a while on mobile data, and then you want to see that it goes on. */
    const line = document.querySelector('.loading');
    const words = line.textContent;
    window.counted = async (answer) => {
        const bytes = new Uint8Array(Number(body.dataset.size));
        const reader = answer.body.getReader();
        let at = 0;
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
            bytes.set(part.value, at);
            at += part.value.length;
            const now = `Loading the maze… ${Math.floor(at / bytes.length * 20) * 5}%`; // in steps, because a screen reader says each one
            if (line.textContent !== now) line.textContent = now;
        }
        line.textContent = words;
        if (at !== bytes.length) throw new Error(`The pack has ${at} bytes instead of ${bytes.length}`);
        return bytes.buffer;
    };
}
