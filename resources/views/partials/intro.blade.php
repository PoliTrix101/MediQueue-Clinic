{{-- The opening of the website: both logos pop in, then the view flies between them to the login page.
     It waits in a template, so nothing loads or shows unless intro.js decides to play it. --}}
<template id="introTemplate">
    <div class="intro" aria-hidden="true">
        <div class="intro-pair">
            <span class="intro-logo"><img src="{{ asset('images/llcc.webp') }}?v={{ filemtime(public_path('images/llcc.webp')) }}" alt="" width="1024" height="1024"></span>
            <svg class="intro-line" viewBox="0 0 120 60" fill="none"><path pathLength="1" d="M0 30H30L38 22L46 30H52L61 5L72 55L80 30H120" /></svg>
            <span class="intro-logo intro-logo-b"><img src="{{ asset('images/logo.svg') }}?v={{ filemtime(public_path('images/logo.svg')) }}" alt="" width="572" height="572"></span>
        </div>
    </div>
</template>
{{-- Not at the end of the page like the other scripts: it must run before the login page is painted. --}}
<script src="{{ asset('js/intro.js') }}?v={{ filemtime(public_path('js/intro.js')) }}"></script>
