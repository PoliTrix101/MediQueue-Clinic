{{-- Inside the clinic: a 360° view that opens when somebody presses the nurse on the login page, and that you can walk through (walk.js).
     Its storage room shows the medicines of the clinic (store.js, MedicineRoomController), and sound.js makes everything that you hear.
     The scripts and their files load only then. campus.blade.php has it too, for who is logged in: $home is their dashboard. The places, the people and what they say are in pov.js. The pictures come from Blender (design/login-scene/pov.py). --}}
@php
    $home ??= null;
    $script = fn (string $name) => asset("js/{$name}.js") . '?v=' . filemtime(public_path("js/{$name}.js"));
    $paper = 'The paper from the desk. Write or draw on it with the mouse, a pen or your finger.';
    // The notebooks on the shelf of the desk. things.js knows which one stands where.
    $books = [
        'aid' => [
            ['First aid', 'What to do first. After that, go to the nurse.', ['A small cut: page 2', 'A nosebleed: page 3', 'A sprained ankle: page 4']],
            ['A small cut', null, ['Wash your hands.', 'Hold the cut under clean water.', 'Press a clean cloth on it until the bleeding stops.', 'Cover it with a plaster.', 'It is deep, or it does not stop? Get help at once.']],
            ['A nosebleed', null, ['Sit down and lean forward a little.', 'Hold the soft part of your nose shut for 10 minutes.', 'Breathe through your mouth.', 'It still bleeds after 20 minutes? Get help.']],
            ['A sprained ankle', null, ['Rest, and do not walk on it.', 'Put ice in a cloth on it for 15 minutes.', 'Put a bandage around it, not too tight.', 'Keep your foot up.', 'You cannot stand on it? Let the nurse look at it.']],
        ],
        'healthy' => [
            ['Clean hands', 'Soap and water keep many illnesses away.', ['Wash them for 20 seconds.', 'Before you eat.', 'After you use the toilet.', 'After you cough or sneeze.']],
            ['Eat and drink', null, ['Drink water all day, and more when it is hot.', 'Eat fruit and vegetables every day.', 'Start the day with breakfast.']],
            ['Sleep and move', null, ['Most adults need 7 hours of sleep or more.', 'Walk or play for 30 minutes on most days.', 'You read or work on a screen? Look far away now and then.']],
        ],
        'notes' => [['Notes', null, []], [null, null, []], [null, null, []], [null, null, []]],
    ];
@endphp
<dialog class="pov" id="inside" aria-label="Inside the clinic" data-script="{{ $script('pov') }}" data-walk="{{ $script('walk') }}" data-things="{{ $script('things') }}" data-sign="{{ $script('sign') }}" data-shine="{{ $script('shine') }}" data-town="{{ $script('town') }}" data-grab="{{ $script('grab') }}" data-store="{{ $script('store') }}" data-sound="{{ $script('sound') }}" data-pad="{{ $script('pad') }}" data-medicines="{{ route('clinic.medicines') }}" data-maze="{{ route('maze') }}" @if($home) data-home="{{ $home }}" @endif data-pictures="{{ asset('images/clinic') }}" data-version="{{ $version }}">
    <div class="pov-world" tabindex="-1" role="group" aria-label="The clinic around you. Walk with the up and down arrow keys, and turn with left and right. Jump with the space bar, and hold C to crouch.">
        <canvas></canvas>
        <i class="pov-ring" aria-hidden="true"></i>
        {{-- Lies on the monitor at the desk, which shows the login page behind this dialog. It takes you into that page. --}}
        <button type="button" class="pov-monitor"><span><x-icon name="user" /> {{ $home ? 'Dashboard' : 'Log in' }}</span></button>
        <p class="pov-says" role="status"></p>
    </div>

    <div class="pov-top">
        <button type="button" class="pov-leave"><x-icon name="back" /> {{ $home ? 'Dashboard' : 'Back to log in' }}</button>
        <button type="button" class="pov-quality" title="Picture quality. Choose Low when walking is not smooth."><span>Quality</span> <b>Medium</b></button>
        <button type="button" class="pov-sound" aria-label="Sound" title="Sound on or off" aria-pressed="true"><x-icon name="sound" /><x-icon name="sound-off" /></button>
        <button type="button" class="pov-sky" aria-label="Change the time of day" title="Change the time of day"><img src="{{ asset("images/clinic/orb-{$sky}.webp") }}?v={{ $version }}" alt="" width="256" height="256" loading="lazy"></button>
    </div>
    <p class="pov-note pov-hint"><x-icon name="prev" /> Drag to look around <x-icon name="next" /></p>
    <p class="pov-note pov-how"><span>Walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys, or press the ground. Hold <kbd>Shift</kbd> to run and <kbd>C</kbd> to crouch. Jump with <kbd>Space</kbd>.</span> <span>Walk with the round stick, or tap the ground. Push the stick further to run. Jump and crouch with the arrows.</span></p>
    <p class="pov-note pov-wait" role="status">Opening the clinic…</p>
    <p class="pov-note pov-lost" role="status">The picture did not load. Check your internet, then try again.</p>
    <p class="pov-note pov-shelves" role="status" data-loading="Getting the medicines…" data-empty="There are no medicines in the storage room yet." data-lost="The medicines did not load. Check your internet. It tries again by itself."></p>

    {{-- The buttons on the door of the storage room and over the paper on the desk. pov.js puts them there. --}}
    <template class="pov-doors">
        <button type="button" class="pov-way" data-way="store"><x-icon name="door" /> <span>Open the storage room</span></button>
        <button type="button" class="pov-way" data-way="out"><x-icon name="back" /> <span>Back to the clinic</span></button>
        <button type="button" class="pov-way" data-way="school" aria-description="Behind this door is a horror game. Enter at your own risk. If you get nightmares, or something here makes you uncomfortable, please do not play this game."><x-icon name="door" /> <span>Go inside</span></button>
        <button type="button" class="pov-way" data-way="paper"><x-icon name="pen" /> <span>Write or draw</span></button>
        <button type="button" class="pov-way" data-way="drawer" data-off="Open the drawer" data-on="Close the drawer"><x-icon name="drawer" /> <span>Open the drawer</span></button>
        <button type="button" class="pov-way" data-way="book" data-off="Read the notebook"><x-icon name="book" /> <span>Read the notebook</span></button>
        <button type="button" class="pov-way" data-way="seat" data-off="Move the chair" data-on="Let go of the chair"><x-icon name="chair" /> <span>Move the chair</span></button>
    </template>

    {{-- The medicine in your hands. pov.js fills this in, and hides what the clinic did not write down. --}}
    <section class="pov-card" tabindex="-1" aria-labelledby="medicineName" inert>
        <button type="button" class="pov-close" aria-label="Put it back" title="Put it back"><x-icon name="plus" /></button>
        <span class="badge"></span>
        <h2 id="medicineName"></h2>
        <p class="pov-form"></p>
        <dl>
            @foreach(['used_for' => 'Used for', 'how_to_take' => 'How to take it', 'side_effects' => 'Side effects', 'warnings' => 'Be careful', 'other_names' => 'Also called'] as $field => $title)
                <div data-field="{{ $field }}"><dt>{{ $title }}</dt><dd></dd></div>
            @endforeach
        </dl>
        <p class="pov-ask">Ask the nurse how to take it.</p>
        <p class="pov-only"><x-icon name="stethoscope" /> Only the nurse gives out medicine. Talk to the nurse before you take any.</p>
    </section>

    {{-- The paper from the desk, large in front of you (pad.js). What you draw stays in the browser. --}}
    <section class="pov-pad" tabindex="-1" aria-label="{{ $paper }}" data-desk="{{ $paper }}" data-book="A notebook from the shelf. You can write on every page." inert>
        <div class="pov-table">
            <div class="pov-sheet">
                @foreach($books as $book => $pages)
                    @foreach($pages as [$title, $words, $lines])
                        <article class="pov-page" data-book="{{ $book }}" hidden>
                            @if($title)<h2>{{ $title }}</h2>@endif
                            @if($words)<p>{{ $words }}</p>@endif
                            @if($lines)<ul>@foreach($lines as $line)<li>{{ $line }}</li>@endforeach</ul>@endif
                        </article>
                    @endforeach
                @endforeach
                <canvas></canvas>
                <svg class="pov-nib" viewBox="0 0 90 120" aria-hidden="true"><path d="M1 119 9 97l13 8z" fill="#c9ced9"/><path d="m1 119 3-8 5 3z" class="ink"/><path d="M9 97 66 9l13 8-57 88z" class="ink"/><path d="m66 9 4-6a4 4 0 0 1 5-1l7 4a4 4 0 0 1 1 5l-4 6z" fill="#1c2233"/><path d="m13 97 55-85 3 2-55 85z" fill="#fff" opacity=".35"/><circle cx="1" cy="119" r="26"/></svg>
            </div>
        </div>
        <div class="pov-turns" role="group" aria-label="Pages" hidden>
            <button type="button" data-turn="-1" aria-label="Page before" title="Page before"><x-icon name="next" /></button>
            <output></output>
            <button type="button" data-turn="1" aria-label="Next page" title="Next page"><x-icon name="next" /></button>
        </div>
        <div class="pov-tools" role="group" aria-label="Pens and paper">
            @foreach(['blue' => 'Blue pen', 'red' => 'Red pen', 'green' => 'Green pen', 'black' => 'Black pen'] as $pen => $title)
                <button type="button" data-pen="{{ $pen }}" aria-label="{{ $title }}" title="{{ $title }}" aria-pressed="false"><x-icon name="pen" /></button>
            @endforeach
            <button type="button" data-pen="rubber" aria-label="Eraser" title="Eraser" aria-pressed="false"><x-icon name="eraser" /></button>
            <i></i>
            <button type="button" data-do="undo" aria-label="Undo" title="Undo" disabled><x-icon name="undo" /></button>
            <button type="button" data-do="new" aria-label="New paper" title="New paper" disabled><x-icon name="paper" /></button>
            <button type="button" class="pov-done">Done</button>
        </div>
    </section>

    <div class="pov-stick" aria-hidden="true"><i></i></div>
    {{-- Also for touch screens. With a keyboard you jump with the space bar and crouch with C. --}}
    <div class="pov-acts">
        <button type="button" class="pov-jump" aria-label="Jump" title="Jump"><x-icon name="jump" /></button>
        <button type="button" class="pov-crouch" aria-label="Crouch" title="Crouch" aria-pressed="false"><x-icon name="crouch" /></button>
    </div>

    {{-- data-go is the name of the round button inside the picture --}}
    <div class="pov-places" role="group" aria-label="Your place">
        <button type="button" data-place="desk" data-go="Go to the desk"><x-icon name="student" /> <span>At the desk</span></button>
        <button type="button" data-place="chair" data-go="Sit down"><x-icon name="chair" /> <span>On the chair</span></button>
        <button type="button" data-place="nurse" data-go="Be the nurse"><x-icon name="stethoscope" /> <span>Nurse’s view</span></button>
        <button type="button" data-place="walk" data-go="Walk"><x-icon name="walk" /> <span>Walk around</span></button>
    </div>
</dialog>
