{{-- Educational Horror Mode: ghosts ask about the medicines in the books. It opens from the menu of the maze (maze.blade.php), and its page uses
     the same style sheet. The game is in resources/js/library, and LibraryController sends it only to accounts. --}}
@php
    $sliders = ['master' => ['Volume', 0, 100], 'mouse' => ['Look speed', 10, 200], 'light' => ['Brightness', 60, 180]];
    $book = ['drug_class' => 'Drug class', 'definition' => 'Definition', 'common_use' => 'Common use'];
    $lives = '<p class="lives" role="img" aria-label="Lives: 3">' . str_repeat('<svg viewBox="0 0 24 22"><path d="M12 21C5 15.4 1 11.6 1 7a6 6 0 0 1 11-3.3A6 6 0 0 1 23 7c0 4.6-4 8.4-11 14Z"/></svg>', 3) . '</p>';
    $keys = ['W A S D' => 'Walk', 'Mouse' => 'Look around', 'Shift' => 'Run', 'E' => 'Open the book or take the map in front of you. A click on it works too.', 'I' => 'Your bag, to read your books again', 'M' => 'The whole map, once you have found it. M closes it again.', 'F' => 'Flashlight', 'A B C D' => 'Answer a ghost. A click or a tap works too.', 'Esc' => 'Pause'];
    $touch = ['Left stick' => 'Walk', 'Drag' => 'Look around', 'Take' => 'Open the book or take the map in front of you. A tap on it works too.', 'Bag' => 'Read your books again', 'Map' => 'The whole map, once you have found it. Press again to close it.', 'Light' => 'Flashlight', 'Run' => 'Press once to run, once more to walk'];
@endphp
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="robots" content="noindex">
    <title>Educational Horror Mode - MediQueue</title>
    <link rel="icon" href="{{ asset('favicon.svg') }}?v={{ filemtime(public_path('favicon.svg')) }}" type="image/svg+xml">
    <link rel="stylesheet" href="{{ asset('css/maze.css') }}?v={{ filemtime(public_path('css/maze.css')) }}">
    <link rel="stylesheet" href="{{ asset('css/library.css') }}?v={{ filemtime(public_path('css/library.css')) }}">
</head>
<body data-game="{{ route('library.game') }}" data-pack="{{ route('maze.pack', ['v' => filemtime(resource_path('maze/house.pack'))]) }}" data-medicines="{{ route('library.medicines') }}" data-finish="{{ route('library.finish') }}" data-login="{{ route('maze') }}" data-token="{{ csrf_token() }}">
<svg width="0" height="0" aria-hidden="true"><filter id="torn" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".035 .09" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter></svg>

<canvas class="view" tabindex="-1" aria-label="The library"></canvas>
<div class="fog" aria-hidden="true"><i></i></div>
<canvas class="smoke" aria-hidden="true" hidden></canvas>
<div class="veil" aria-hidden="true"></div>

<div class="hud">
    <div class="hud-top"><p class="hud-books"><span>Books</span> <b>0 / 10</b></p><p class="hud-score">Score <b>0</b></p>{!! $lives !!}</div>
    <div class="hud-left"><p class="hud-goal"></p><p class="hud-code" role="img" hidden></p></div>
    <canvas class="near" width="224" height="224" aria-hidden="true"></canvas>
    <div class="hud-items">
        <button type="button" data-do="bag" tabindex="-1"><kbd>I</kbd> Bag</button>
        <button type="button" class="is-none" data-do="map" tabindex="-1"><kbd>M</kbd> Map</button>
        <button type="button" data-do="torch" tabindex="-1"><kbd>F</kbd> Flashlight</button>
    </div>
    <i class="hud-dot" aria-hidden="true"></i>
    <p class="hud-prompt"></p>
</div>
<canvas class="map" width="560" height="560" data-do="map" role="img" aria-label="The map of the library"></canvas>
<p class="note" role="status"></p>
<p class="whisper" aria-hidden="true"></p>
<div class="touch">
    <div class="touch-stick"><i></i></div>
    <div class="touch-acts"><button type="button" class="is-none" data-key="KeyM">Map</button><button type="button" data-key="KeyI">Bag</button><button type="button" data-key="KeyF">Light</button><button type="button" data-key="ShiftLeft">Run</button><button type="button" data-key="KeyE">Take</button></div>
    <button type="button" class="touch-pause" data-key="Escape">Pause</button>
</div>

{{-- A ghost and its question. The five seconds only begin when all of it can be seen. --}}
<p class="cry" aria-live="assertive"></p>
<section class="ask" role="dialog" aria-modal="true" aria-labelledby="askText" hidden>
    <div class="ask-top"><p class="ask-round"></p>{!! $lives !!}<p class="ask-seconds">5.0</p></div>
    <div class="ask-bar" aria-hidden="true"><b></b></div>
    <h2 class="ask-text" id="askText"></h2>
    <p class="ask-quote" hidden></p>
    <div class="ask-choices">
        @foreach(['A', 'B', 'C', 'D'] as $letter)
            <button type="button"><kbd>{{ $letter }}</kbd> <span></span></button>
        @endforeach
    </div>
</section>

<section class="page" data-page="menu" aria-labelledby="menuTitle">
    <h1 class="torn" id="menuTitle">Educational<br>Horror Mode</h1>
    <p class="page-note">You are locked in the library of the old hospital. Read the ten glowing books and remember them. Something in here will ask.</p>
    <p class="trouble" role="alert" hidden></p>
    <nav>
        <button type="button" data-do="warning">Start</button>
        <button type="button" data-do="options">Settings</button>
        <button type="button" data-do="controls">How to play</button>
        <a href="{{ route('maze') }}">Leave</a>
    </nav>
    <div class="record" hidden>
        <p>Your best score: <b class="record-best">0</b></p>
        <p class="record-study">Read these again: <span class="record-missed"></span></p>
    </div>
</section>

<section class="page" data-page="warning" aria-labelledby="warningTitle" hidden>
    <h2 class="torn" id="warningTitle">Before you go in</h2>
    <ul class="warnings">
        <li><b>Jumpscares.</b> The nurse and three children can run or leap at you at any time. While you think, their faces slowly open. After a mistake one jumps at you and fills the screen.</li>
        <li><b>Blood.</b> Torn faces, and your own body on the floor when your last life is gone. Low-scare mode leaves this out.</li>
        <li><b>Loud sounds.</b> Screams come out of silence. Turn your volume down first.</li>
        <li><b>Flashing lights.</b> They can cause seizures in people with photosensitive epilepsy.</li>
    </ul>
    <p class="page-note">Settings has less flashing and a low-scare mode. You can stop at any time.</p>
    <nav>
        <button type="button" data-do="begin">I understand, go in</button>
        <button type="button" data-do="options">Settings</button>
        <button type="button" data-do="menu">Go back</button>
    </nav>
</section>

<section class="page" data-page="options" aria-labelledby="optionsTitle" hidden>
    <h2 class="torn" id="optionsTitle">Settings</h2>
    <form class="options">
        <label class="tick"><input type="checkbox" name="calm"> <span>Reduced flashing <small>No flicker and no shaking</small></span></label>
        <label class="tick"><input type="checkbox" name="gentle"> <span>Low-scare mode <small>The ghosts walk up to you quietly. Nobody screams, and no face opens.</small></span></label>
        @foreach($sliders as $name => [$label, $min, $max])
            <label>{{ $label }} <input type="range" name="{{ $name }}" min="{{ $min }}" max="{{ $max }}"><output></output></label>
        @endforeach
        <label>Graphics <select name="graphics"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    </form>
    <button type="button" class="page-back" data-do="back">Back</button>
</section>

<section class="page" data-page="controls" aria-labelledby="controlsTitle" hidden>
    <h2 class="torn" id="controlsTitle">How to play</h2>
    <ol class="rules">
        <li>Find the glowing books. Read the page, and remember it.</li>
        <li>A map lies in the library too. It shows every wall, the other books, the toy blocks and the chest.</li>
        <li>The last book is in a locked chest. Five toy blocks have its code, and each one finds its own place in it. The chest opens when you have all five and the other books.</li>
        <li>After three books they come, one every 20 to 45 seconds: the nurse, the girl, the boy or the doll. They run or leap at you, and then ask about a book that you have.</li>
        <li>You have five seconds, and with each one the face in front of you comes closer and opens further. A right answer gives 100 points, and up to 50 more for speed.</li>
        <li>A wrong answer, or none, costs one of your three lives and takes you back to the start. You keep your books. Without lives the game is over.</li>
        <li>When you have all books, they want five right answers, one question after the other. Then you are free.</li>
    </ol>
    @foreach(['for-keys' => $keys, 'for-touch' => $touch] as $for => $list)
        <dl class="keys {{ $for }}">
            @foreach($list as $key => $what)
                <div><dt><kbd>{{ $key }}</kbd></dt><dd>{{ $what }}</dd></div>
            @endforeach
        </dl>
    @endforeach
    <button type="button" class="page-back" data-do="back">Back</button>
</section>

<section class="page page-book" data-page="book" aria-labelledby="bookTitle" hidden>
    <article class="leaf">
        <p class="book-count"></p>
        <h2 id="bookTitle" data-book="name"></h2>
        <dl>
            @foreach($book as $part => $label)
                <div><dt>{{ $label }}</dt><dd data-book="{{ $part }}"></dd></div>
            @endforeach
        </dl>
        <button type="button" class="leaf-close" data-do="closeBook">Close the book <kbd>E</kbd></button>
    </article>
</section>

<section class="page page-book" data-page="bag" aria-labelledby="bagTitle" hidden>
    <div class="bag">
        <div class="bag-side">
            <h2 class="torn" id="bagTitle">Your bag</h2>
            <div class="bag-list"></div>
            <button type="button" class="page-back" data-do="closeBag">Back to the library <kbd>I</kbd></button>
        </div>
        <p class="bag-none">There is no book in it yet.</p>
        <article class="leaf bag-page" aria-live="polite" hidden>
            <h2 data-book="name"></h2>
            <dl>
                @foreach($book as $part => $label)
                    <div><dt>{{ $label }}</dt><dd data-book="{{ $part }}"></dd></div>
                @endforeach
            </dl>
        </article>
    </div>
</section>

<section class="page" data-page="pause" aria-labelledby="pauseTitle" hidden>
    <h2 class="torn" id="pauseTitle">Paused</h2>
    <nav>
        <button type="button" data-do="resume">Go on</button>
        <button type="button" data-do="options">Settings</button>
        <button type="button" data-do="controls">How to play</button>
        <button type="button" data-do="menu">Main menu</button>
    </nav>
</section>

<section class="page page-over" data-page="over" aria-labelledby="overTitle" hidden>
    <h2 class="torn glitch" id="overTitle" data-text="GAME OVER">GAME OVER</h2>
    <p class="over-why"></p>
    <div class="over-book">
        <p>The right answer</p>
        <h3 data-book="name"></h3>
        <p data-book="drug_class"></p>
        <p data-book="definition"></p>
    </div>
    <dl class="totals"><div><dt>Score</dt><dd data-total="score">0</dd></div><div><dt>Books</dt><dd data-total="books">0</dd></div></dl>
    <p class="end-saved" role="status"></p>
    <nav>
        <button type="button" data-do="retry">Retry</button>
        <a href="{{ route('maze') }}">Exit</a>
    </nav>
</section>

<section class="page page-won" data-page="won" aria-labelledby="wonTitle" hidden>
    <h2 class="torn" id="wonTitle">The door is open</h2>
    <p>Five right answers. They have nothing left to ask you.</p>
    <dl class="totals"><div><dt>Score</dt><dd data-total="score">0</dd></div><div><dt>Books</dt><dd data-total="books">0</dd></div></dl>
    <p class="end-saved" role="status"></p>
    <nav>
        <button type="button" data-do="retry">Play again</button>
        <a href="{{ route('maze') }}">Exit</a>
    </nav>
</section>

<p class="loading" role="status">The library opens…</p>
@include('partials.clinic-turn')
<script type="module">
    const body = document.body;
    try {
        const answer = await fetch(body.dataset.game);
        if (!answer.ok) throw new Error(`The game: ${answer.status}`);
        const files = await answer.json();
        const ready = {};
        const open = (name) => (ready[name] ??= URL.createObjectURL(new Blob([files[name].replace(/from '[./]+(?:maze\/)?(\w+)\.js'/g, (all, other) => `from '${open(other)}'`)], { type: 'text/javascript' }))); // each file knows the address of the others
        const { start } = await import(open('library'));
        await start();
    } catch (error) {
        console.error(error);
        const box = document.querySelector('.trouble');
        box.hidden = false;
        box.textContent = error.words ?? 'The game did not load. Check your internet, then reload the page.';
    }
</script>
</body>
</html>
