{{-- The clinic by the sea behind the login text, with the Mactan bridge outside. It was modelled and rendered in Blender by day, at
     sunset and at night. Decoration, except for the nurse: she is a button that takes you inside (clinic-inside.blade.php).
     Places and motion are in mediqueue.css. The nurse, clock, sky and depth are in login.js, which changes -day, -dusk or -night in
     these file names when the sky changes. --}}
@php
    $file = fn (string $name, string $size = '') => asset("images/clinic/{$name}-{$sky}{$size}.webp") . "?v={$version}";
@endphp
<div class="orb" aria-hidden="true">
    <img class="orb-face" src="{{ $file('orb') }}" alt="" width="256" height="256">
    <img class="orb-cloud" src="{{ $file('cloud1') }}" alt="" width="560" height="291" loading="lazy">
</div>
<div class="scene">
    <div class="stage">
        <span class="haze"></span>

        {{-- Far away: moves a little against the clinic when the cursor moves --}}
        <div class="far">
            <img class="cloud cloud-a" src="{{ $file('cloud2') }}" alt="" width="480" height="250" loading="lazy">
            <img class="cloud cloud-b" src="{{ $file('cloud1') }}" alt="" width="560" height="291" loading="lazy">
            <img class="cloud cloud-c" src="{{ $file('cloud2') }}" alt="" width="480" height="250" loading="lazy">
            <img class="sea" src="{{ $file('far', '-small') }}" srcset="{{ $file('far', '-small') }} 960w, {{ $file('far') }} 1536w" sizes="110vh" alt="" width="960" height="380" loading="lazy">
            <span class="cars"></span>
            <span class="cars cars-away"></span>
            <img class="boat" src="{{ $file('boat') }}" alt="" width="160" height="171" loading="lazy">
        </div>
        <img class="cloud cloud-high" src="{{ $file('cloud2') }}" alt="" width="480" height="250" loading="lazy">
        <img class="plane" src="{{ $file('plane') }}" alt="" width="256" height="118" loading="lazy">

        {{-- The clinic itself. Phones get a low picture of the nurse at her desk. --}}
        <picture>
            <source media="(max-width: 860px)" srcset="{{ $file('banner') }}">
            <img class="clinic" src="{{ $file('clinic', '-small') }}" srcset="{{ $file('clinic', '-small') }} 1560w, {{ $file('clinic') }} 2496w" sizes="175vh" alt="" width="1560" height="560" fetchpriority="high">
        </picture>

        {{-- They cover her head and her hand in that picture: 36 ways to look, and 9 places of the hand --}}
        <img class="nurse-head" src="{{ $file('head') }}" alt="" loading="lazy">
        <img class="nurse-hand" src="{{ $file('wave') }}" alt="">

        {{-- The real time on the clock, and a heartbeat on the screen --}}
        <svg class="clock" viewBox="-20 -20 40 40" aria-hidden="true"><path class="hand-hour" d="M0 0v-8" stroke-width="2.6" /><path class="hand-minute" d="M0 0v-12.4" stroke-width="1.7" /><circle r="1.5" fill="#e5384a" stroke="none" /></svg>
        <svg class="pulse" viewBox="0 0 74 40" aria-hidden="true"><path d="M6 21h16l5-11 8 23 7-17 4 5h22" /></svg>

        <img class="doctor" src="{{ $file('doctor') }}" alt="" loading="lazy">

        {{-- login.js shows it, if the browser can draw the inside --}}
        <button type="button" class="enter" aria-haspopup="dialog" hidden><span><x-icon name="eye" /> <b>Look inside</b></span></button>
    </div>
</div>
