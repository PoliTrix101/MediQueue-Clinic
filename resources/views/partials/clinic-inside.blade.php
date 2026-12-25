{{-- Inside the clinic: a 360° view that opens when somebody presses the nurse on the login page, and that you can walk through (walk.js).
     The scripts and their files load only then. The places, the people and what they say are in pov.js. The pictures come from Blender (design/login-scene/pov.py). --}}
<dialog class="pov" id="inside" aria-label="Inside the clinic" data-script="{{ asset('js/pov.js') }}?v={{ filemtime(public_path('js/pov.js')) }}" data-walk="{{ asset('js/walk.js') }}?v={{ filemtime(public_path('js/walk.js')) }}" data-pictures="{{ asset('images/clinic') }}" data-version="{{ $version }}">
    <div class="pov-world" tabindex="-1" role="group" aria-label="The clinic around you. Walk with the up and down arrow keys, and turn with left and right.">
        <canvas></canvas>
        <i class="pov-ring" aria-hidden="true"></i>
        {{-- Lies on the monitor at the desk, which shows the login page behind this dialog. It takes you into that page. --}}
        <button type="button" class="pov-monitor"><span><x-icon name="user" /> Log in</span></button>
        <p class="pov-says" role="status"></p>
    </div>

    <div class="pov-top">
        <button type="button" class="pov-leave"><x-icon name="back" /> Back to log in</button>
        <button type="button" class="pov-sky" aria-label="Change the time of day" title="Change the time of day"><img src="{{ asset("images/clinic/orb-{$sky}.webp") }}?v={{ $version }}" alt="" width="256" height="256" loading="lazy"></button>
    </div>
    <p class="pov-note pov-hint"><x-icon name="prev" /> Drag to look around <x-icon name="next" /></p>
    <p class="pov-note pov-how"><span>Walk with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys, or press the ground</span> <span>Walk with the round stick, or tap the ground</span></p>
    <p class="pov-note pov-wait" role="status">Opening the clinic…</p>
    <p class="pov-note pov-lost" role="status">The picture did not load. Check your internet, then try again.</p>

    <div class="pov-stick" aria-hidden="true"><i></i></div>

    {{-- data-go is the name of the round button inside the picture --}}
    <div class="pov-places" role="group" aria-label="Your place">
        <button type="button" data-place="desk" data-go="Go to the desk"><x-icon name="student" /> <span>At the desk</span></button>
        <button type="button" data-place="chair" data-go="Sit down"><x-icon name="chair" /> <span>On the chair</span></button>
        <button type="button" data-place="nurse" data-go="Be the nurse"><x-icon name="stethoscope" /> <span>Nurse’s view</span></button>
        <button type="button" data-place="walk" data-go="Walk"><x-icon name="walk" /> <span>Walk around</span></button>
    </div>
</dialog>
