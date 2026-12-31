{{-- The horror game behind the front door of the school (public/js/pov.js leads here). Guests get only the login on the right.
     The game is in resources/js/maze, and MazeController sends it only to accounts. --}}
@php
    $modes = [
        'none' => ['No Ghost', 'Nobody else is in here. Find the way out.', 'No books'],
        'easy' => ['Easy', 'She is slow, and she forgets you. The children are patient.', '7 books'],
        'medium' => ['Medium', 'She listens better. The children want more from you.', '8 books'],
        'hard' => ['Hard', 'She hits harder, and rests less. The doll runs faster.', '9 books'],
        'extreme' => ['Extreme', 'You cannot outrun her for long. The children come often.', '10 books'],
        'nightmare' => ['Nightmare', 'Almost no medicine. She knows. The children do not let go.', '15 books'],
    ];
    // The same picture as in MediQueue: nurses and admins have it on their account, everybody else on the student record
    $photo = in_array($user?->role, ['admin', 'nurse'], true) ? $user->profile_photo : $user?->student?->profile_photo;
    $sliders = ['master' => ['Master volume', 0, 100], 'ambient' => ['Ambient and music', 0, 100], 'effects' => ['Sound effects', 0, 100], 'mouse' => ['Mouse speed', 10, 200], 'light' => ['Brightness', 60, 180]];
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="robots" content="noindex">
    <title>The Nurse in the Maze - MediQueue</title>
    <link rel="icon" href="{{ asset('favicon.svg') }}?v={{ filemtime(public_path('favicon.svg')) }}" type="image/svg+xml">
    <link rel="stylesheet" href="{{ asset('css/maze.css') }}?v={{ filemtime(public_path('css/maze.css')) }}">
</head>
<body class="{{ $user ? 'is-checking' : 'is-guest' }}" @if($user) data-verify="{{ route('maze.verify') }}" data-game="{{ route('maze.game') }}" data-pack="{{ route('maze.pack', ['v' => filemtime(resource_path('maze/house.pack'))]) }}" data-login="{{ route('maze') }}" @endif>
<svg width="0" height="0" aria-hidden="true"><filter id="torn" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".035 .09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
    {{-- Tears the card like a bad tape: every row goes its own way, and the colours come apart. hall.js turns it on for a moment. --}}
    <filter id="tear" x="-25%" y="-5%" width="150%" height="110%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".0001 .045" numOctaves="2" seed="1"/>
        <feColorMatrix values="1.6 0 0 0 -.3  0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 1" result="rows"/>
        <feDisplacementMap in="SourceGraphic" in2="rows" scale="0" xChannelSelector="R" yChannelSelector="G" result="torn"/>
        <feColorMatrix in="torn" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/><feOffset dx="0" result="red"/>
        <feColorMatrix in="torn" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/><feOffset dx="0" result="blue"/>
        <feBlend in="red" in2="blue" mode="screen"/>
    </filter>
</svg>

<div class="hall" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>

@guest
    <main class="gate">
        <header class="gate-title">
            <h1 class="torn">The Nurse<br>in the Maze</h1>
            <p>The night shift never ended.</p>
        </header>
        <section class="slip" aria-labelledby="gateTitle">
            <h2 id="gateTitle">Who goes in?</h2>
            <p class="slip-note">Sign in first. She likes to know the names.</p>
            <p class="slip-error" role="alert">{{ $errors->first() }}</p>
            <a class="act" href="{{ route('google.redirect', ['to' => 'maze']) }}">Continue with Google</a>
            <p class="slip-or"><span>or use a MediQueue password</span></p>
            <form method="POST" action="{{ route('login') }}">
                @csrf
                <label for="email">Email</label>
                <input type="email" id="email" name="email" autocomplete="username" required>
                <label for="password">Password</label>
                <input type="password" id="password" name="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
                <button class="act act-main"><span>Sign in</span></button>
            </form>
            <a class="slip-back" href="{{ route('login') }}#thrown-out">Turn around and leave</a>
        </section>
    </main>
    <script>
        (() => {
            const form = document.querySelector('.slip form');
            const [button, error] = [form.querySelector('button'), document.querySelector('.slip-error')];
            const say = (text, busy) => { button.disabled = busy; button.firstElementChild.textContent = busy ? text : 'Sign in'; if (!busy) error.textContent = text; };
            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                error.textContent = '';
                document.body.classList.remove('is-refused');
                say('Checking…', true);
                try {
                    const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, redirect: 'manual' });
                    const answer = await response.json().catch(() => null);
                    if (response.ok && answer?.redirect) {
                        document.body.classList.add('is-let-in');
                        setTimeout(() => location.replace(@json(route('maze'))), 900);
                        return;
                    }
                    if (response.status === 419) return location.reload();
                    say(answer?.errors ? Object.values(answer.errors)[0][0] : 'It did not work. Try again.', false);
                } catch {
                    say('No answer. Check your internet, then try again.', false);
                }
                document.body.classList.add('is-refused');
                form.password.select();
            });
        })();
    </script>
@else
    <canvas class="view" tabindex="-1" aria-label="The maze"></canvas>
    <div class="veil" aria-hidden="true"></div>

    {{-- Slides in on the right: who you are, and whether the clinic knows you --}}
    <aside class="card" role="status" data-state="checking">
        <p class="card-top"><span>Patient admission</span></p>
        <span class="card-face" aria-hidden="true">{{ Str::upper(Str::substr($user->name, 0, 1)) }}@if($photo && Storage::disk('public')->exists($photo))<img src="{{ asset('storage/' . $photo) }}" alt="">@endif</span>
        <dl>
            <div><dt>Name</dt><dd data-card="name">&nbsp;</dd></div>
            <div><dt>Account</dt><dd data-card="email">&nbsp;</dd></div>
            <div><dt>Admitted as</dt><dd data-card="role">&nbsp;</dd></div>
        </dl>
        <p class="card-state"><i></i> <span>Checking your account…</span></p>
        <b class="card-stamp" aria-hidden="true">Verified</b>
    </aside>
    <div class="vhs" aria-hidden="true"><i></i></div>

    <div class="hud with-bars" aria-hidden="true">
        <div class="hud-top"><p class="hud-books"><span>Books collected</span> <b>0 / 0</b></p><p class="hud-mode"></p></div>
        <div class="hud-left"><p class="hud-goal"></p><p class="hud-code" hidden></p></div>
        <div class="hud-task" hidden><span></span><i><b></b></i></div>
        <canvas class="near" width="224" height="224"></canvas>
        <div class="hud-bars">
            @foreach(['health' => 'Health', 'stamina' => 'Stamina', 'sanity' => 'Sanity'] as $bar => $label)
                <div class="bar bar-{{ $bar }}"><span>{{ $label }}</span><i><b></b></i></div>
            @endforeach
        </div>
        <div class="hud-items">
            <button type="button" data-use="medkit" tabindex="-1"><kbd>1</kbd> Health pack <b>0</b></button>
            <button type="button" data-use="pills" tabindex="-1"><kbd>2</kbd> Insanity pills <b>0</b></button>
            <button type="button" data-use="spare" tabindex="-1"><kbd>3</kbd> Batteries <b>0</b></button>
            <button type="button" data-use="inhaler" tabindex="-1"><kbd>4</kbd> Inhaler <b>0</b></button>
            <button type="button" data-use="key" tabindex="-1"><kbd>E</kbd> Key <b>0</b></button>
            <button type="button" data-use="gun" tabindex="-1" hidden><kbd>R</kbd> <span>Tranq gun</span> <b>0 / 3</b></button>
            <button type="button" data-use="map" tabindex="-1"><kbd>M</kbd> Map <b>0</b></button>
            <button type="button" data-use="torch" tabindex="-1"><kbd>F</kbd> Flashlight <b class="cell" data-level="3"><i></i><i></i><i></i></b></button>
        </div>
        <i class="hud-dot"></i>
        <p class="hud-prompt"></p>
    </div>
    <div class="tape" aria-hidden="true"><b>PLAY</b><i>SP</i><span>WARD 3<br>OCT. 31 1994</span><time></time></div>
    <p class="note" role="status"></p>
    <p class="whisper" aria-hidden="true"></p>
    <canvas class="map" width="560" height="560" aria-hidden="true"></canvas>
    <div class="slats" aria-hidden="true"></div>
    <div class="watch"><p>You are dead. You see what your friend sees.</p><button type="button" data-do="halt">Menu</button></div>
    <div class="touch with-bars" aria-hidden="true">
        <div class="touch-stick"><i></i></div>
        <div class="touch-acts"><button type="button" class="touch-gun" data-key="Gun" hidden>Load</button><button type="button" class="touch-light" data-key="KeyF">Light off</button><button type="button" data-key="KeyM">Map</button><button type="button" data-key="KeyC">Low</button><button type="button" data-key="ShiftLeft">Run</button><button type="button" data-key="KeyE">Take</button></div>
        <button type="button" class="touch-pause" data-key="Escape">Pause</button>
    </div>

    <section class="page" data-page="menu" aria-labelledby="menuTitle" hidden>
        <h1 class="torn" id="menuTitle">The Nurse<br>in the Maze</h1>
        <nav>
            <button type="button" data-do="continue" hidden>Continue</button>
            <button type="button" data-do="modes">New game</button>
            <button type="button" data-do="friend">Two players</button>
            <a class="to-library" href="{{ route('library') }}">Educational Horror Mode</a>
            <button type="button" data-do="options">Options</button>
            <button type="button" data-do="controls">Controls</button>
            <a href="{{ route($user->dashboardRoute()) }}">Leave</a>
        </nav>
        <p class="page-note">Flickering lights, loud sounds, jumpscares and a lot of blood. Wear headphones. You can turn the flashing down in Options.</p>
    </section>

    <section class="page" data-page="modes" aria-labelledby="modesTitle" hidden>
        <h2 class="torn" id="modesTitle">How brave are you?</h2>
        <div class="modes">
            @foreach($modes as $mode => [$title, $words, $books])
                <button type="button" data-mode="{{ $mode }}"><b>{{ $title }}</b><span>{{ $words }}</span><em>{{ $books }}</em></button>
            @endforeach
        </div>
        <button type="button" class="page-back" data-do="back">Back</button>
    </section>

    <section class="page" data-page="friend" aria-labelledby="friendTitle" hidden>
        <h2 class="torn" id="friendTitle">Two players</h2>
        <p class="page-note">For now both of you play on this computer. Open the game in a second window, and put the two windows next to each other. Nobody comes for the player in the window that you do not use. Who dies watches the other one, and it is over when both of you are dead.</p>
        <div class="rooms">
            <div class="host">
                <label for="roomMode">How brave are you?</label>
                <select id="roomMode" autocomplete="off">
                    @foreach($modes as $mode => [$title, , $books])
                        <option value="{{ $mode }}" @selected($mode === 'easy')>{{ $title }}, {{ lcfirst($books) }}</option>
                    @endforeach
                </select>
                <button type="button" class="act act-main" data-do="room">Make a room</button>
            </div>
            <form class="join">
                <label for="roomCode">Or type in the code of a room</label>
                <input id="roomCode" name="code" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="000 000">
                <button class="act">Go in</button>
            </form>
        </div>
        <output class="room-code" hidden></output>
        <p class="room-says" role="status"></p>
        <button type="button" class="page-back" data-do="back">Back</button>
    </section>

    <section class="page" data-page="options" aria-labelledby="optionsTitle" hidden>
        <h2 class="torn" id="optionsTitle">Options</h2>
        <form class="options">
            @foreach($sliders as $name => [$label, $min, $max])
                <label>{{ $label }} <input type="range" name="{{ $name }}" min="{{ $min }}" max="{{ $max }}"><output></output></label>
            @endforeach
            <label>Graphics <select name="graphics"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            <label class="tick"><input type="checkbox" name="calm"> Less flashing and shaking</label>
        </form>
        <button type="button" class="page-back" data-do="back">Back</button>
    </section>

    <section class="page" data-page="controls" aria-labelledby="controlsTitle" hidden>
        <h2 class="torn" id="controlsTitle">Controls</h2>
        <dl class="keys">
            @foreach(['W A S D' => 'Walk', 'Mouse' => 'Look around', 'Shift' => 'Run. She hears it while your flashlight is on.', 'C' => 'Crouch. She hears almost nothing.', 'E' => 'Take things, open and close doors, or hide in a locker. A locked door needs a key.', 'F' => 'Flashlight. She only sees you when you shine it on her. Switch it off, and she loses you, even when she is next to you.', '1' => 'Use a health pack', '2' => 'Take insanity pills', '3' => 'Put new batteries in the flashlight. Find them first.', '4' => 'Use an inhaler. It gives you breath to run.', 'M' => 'Hold to look at the map. You must find it first.', 'R' => 'Load the tranq gun. It is in the locked chest, and more bullets lie in the maze.', 'Click' => 'Shoot. Space works too. A bullet stops her or a child for 3 seconds, and one in her head stops her for 10.', 'Esc' => 'Pause'] as $key => $what)
                <div><dt><kbd>{{ $key }}</kbd></dt><dd>{{ $what }}</dd></div>
            @endforeach
        </dl>
        <button type="button" class="page-back" data-do="back">Back</button>
    </section>

    <section class="page" data-page="pause" aria-labelledby="pauseTitle" hidden>
        <h2 class="torn" id="pauseTitle">Paused</h2>
        <nav>
            <button type="button" data-do="resume">Go on</button>
            <button type="button" data-do="options">Options</button>
            <button type="button" data-do="controls">Controls</button>
            <button type="button" data-do="menu">Main menu</button>
        </nav>
    </section>

    <section class="page page-over" data-page="over" aria-labelledby="overTitle" hidden>
        <h2 class="torn glitch" id="overTitle" data-text="GAME OVER">GAME OVER</h2>
        <p class="over-words"></p>
        <nav>
            <button type="button" data-do="retry">Retry</button>
            <button type="button" data-do="menu">Main menu</button>
        </nav>
    </section>

    <section class="page page-end" data-page="end" aria-labelledby="endTitle" hidden>
        <h2 class="torn glitch" id="endTitle" data-text="THANKS FOR PLAYING">THANKS FOR PLAYING</h2>
        <p class="torn glitch" data-text="PLEASE SEND FEEDBACK TO OUR CLINIC">PLEASE SEND FEEDBACK TO OUR CLINIC</p>
        <p class="torn glitch" data-text="TY &lt;3">TY &lt;3</p>
        <p class="end-time"></p>
        <nav><button type="button" data-do="menu">Main menu</button></nav>
    </section>

    <p class="loading" role="status">The doors are closing…</p>
    @include('partials.clinic-turn')
    <script type="module">
        const body = document.body;
        const lose = (text) => { const card = document.querySelector('.card'); card.dataset.state = 'refused'; card.querySelector('.card-state span').textContent = text; };
        try {
            const answer = await fetch(body.dataset.game);
            if (!answer.ok) throw new Error(`The game: ${answer.status}`);
            const files = await answer.json();
            const ready = {};
            const open = (name) => (ready[name] ??= URL.createObjectURL(new Blob([files[name].replace(/from '\.\/(\w+)\.js'/g, (all, other) => `from '${open(other)}'`)], { type: 'text/javascript' }))); // each file knows the address of the others
            const { start } = await import(open('main'));
            await start();
        } catch (error) {
            console.error(error);
            lose(error.words ?? 'The game did not load. Check your internet, then reload the page.');
        }
    </script>
@endguest
<script src="{{ asset('js/hall.js') }}?v={{ filemtime(public_path('js/hall.js')) }}"></script>
</body>
</html>
