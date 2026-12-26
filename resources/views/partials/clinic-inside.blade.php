{{-- Inside the clinic: a 360° view that opens when somebody presses the nurse on the login page, and that you can walk through (walk.js).
     Its storage room shows the medicines of the clinic (store.js, MedicineRoomController), and sound.js makes everything that you hear.
     The scripts and their files load only then. The places, the people and what they say are in pov.js. The pictures come from Blender (design/login-scene/pov.py). --}}
@php($script = fn (string $name) => asset("js/{$name}.js") . '?v=' . filemtime(public_path("js/{$name}.js")))
<dialog class="pov" id="inside" aria-label="Inside the clinic" data-script="{{ $script('pov') }}" data-walk="{{ $script('walk') }}" data-store="{{ $script('store') }}" data-sound="{{ $script('sound') }}" data-medicines="{{ route('clinic.medicines') }}" data-pictures="{{ asset('images/clinic') }}" data-version="{{ $version }}">
    <div class="pov-world" tabindex="-1" role="group" aria-label="The clinic around you. Walk with the up and down arrow keys, and turn with left and right.">
        <canvas></canvas>
        <i class="pov-ring" aria-hidden="true"></i>
        {{-- Lies on the monitor at the desk, which shows the login page behind this dialog. It takes you into that page. --}}
        <button type="button" class="pov-monitor"><span><x-icon name="user" /> Log in</span></button>
        <p class="pov-says" role="status"></p>
    </div>

    <div class="pov-top">
        <button type="button" class="pov-leave"><x-icon name="back" /> Back to log in</button>
        <button type="button" class="pov-sound" aria-label="Sound" title="Sound on or off" aria-pressed="true"><x-icon name="sound" /><x-icon name="sound-off" /></button>
        <button type="button" class="pov-sky" aria-label="Change the time of day" title="Change the time of day"><img src="{{ asset("images/clinic/orb-{$sky}.webp") }}?v={{ $version }}" alt="" width="256" height="256" loading="lazy"></button>
    </div>
    <p class="pov-note pov-hint"><x-icon name="prev" /> Drag to look around <x-icon name="next" /></p>
    <p class="pov-note pov-how"><span>Walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys, or press the ground. Hold <kbd>Shift</kbd> to run.</span> <span>Walk with the round stick, or tap the ground. Push the stick further to run.</span></p>
    <p class="pov-note pov-wait" role="status">Opening the clinic…</p>
    <p class="pov-note pov-lost" role="status">The picture did not load. Check your internet, then try again.</p>
    <p class="pov-note pov-shelves" role="status" data-loading="Getting the medicines…" data-empty="There are no medicines in the storage room yet." data-lost="The medicines did not load. Check your internet. It tries again by itself."></p>

    {{-- The buttons on the door of the storage room. pov.js puts them there. --}}
    <template class="pov-doors">
        <button type="button" class="pov-way" data-way="store"><x-icon name="door" /> <span>Open the storage room</span></button>
        <button type="button" class="pov-way" data-way="out"><x-icon name="back" /> <span>Back to the clinic</span></button>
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

    <div class="pov-stick" aria-hidden="true"><i></i></div>

    {{-- data-go is the name of the round button inside the picture --}}
    <div class="pov-places" role="group" aria-label="Your place">
        <button type="button" data-place="desk" data-go="Go to the desk"><x-icon name="student" /> <span>At the desk</span></button>
        <button type="button" data-place="chair" data-go="Sit down"><x-icon name="chair" /> <span>On the chair</span></button>
        <button type="button" data-place="nurse" data-go="Be the nurse"><x-icon name="stethoscope" /> <span>Nurse’s view</span></button>
        <button type="button" data-place="walk" data-go="Walk"><x-icon name="walk" /> <span>Walk around</span></button>
    </div>
</dialog>
