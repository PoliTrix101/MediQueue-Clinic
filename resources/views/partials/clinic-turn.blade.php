{{-- The real clinic, over both horror games: "It is your turn", or "Time to go to the clinic". It looks like MediQueue and not like the game, so that
     nobody takes it for a scare. Only for accounts that can have a visit. The words come from ClinicTurnController, and resources/js/maze/turn.js opens it. --}}
@if($user->student)
    <link rel="stylesheet" href="{{ asset('css/turn.css') }}?v={{ filemtime(public_path('css/turn.css')) }}">
    <dialog class="turn" data-url="{{ route('clinic.turn') }}" aria-labelledby="turnTitle" aria-describedby="turnText turnReal">
        <div class="turn-main">
            <p class="turn-from"><img src="{{ asset('images/logo.svg') }}?v={{ filemtime(public_path('images/logo.svg')) }}" alt="" width="40" height="40"> <span><strong>MediQueue</strong> LLCC School Clinic</span></p>
            <h2 id="turnTitle" tabindex="-1" autofocus></h2>
            <p class="turn-text" id="turnText"></p>
            <p class="turn-number">Your queue number <strong></strong></p>
            <p class="turn-real" id="turnReal">This is a real message from your clinic. It is not part of the game.</p>
        </div>
        <div class="turn-acts">
            <a href="{{ route($user->dashboardRoute()) }}">Leave the game</a>
            <button type="button">Stay in the game</button>
        </div>
    </dialog>
@endif
