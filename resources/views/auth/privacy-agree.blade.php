@extends('layouts.base')

@section('title', 'Your privacy')

@section('body')
<main class="auth-form auth-alone">
    <div>
        <h1>Your privacy</h1>
        <p class="muted">MediQueue keeps personal and health information, so the clinic needs your permission. You are asked only once.</p>

        <ul class="privacy-points">
            <li><x-icon name="record" /> <span><strong>What we keep:</strong> your details, your allergies and health conditions, and the notes of your visits.</span></li>
            <li><x-icon name="stethoscope" /> <span><strong>Who sees your health information:</strong> only you and the clinic nurse. The admin cannot open it in MediQueue.</span></li>
            <li><x-icon name="lock" /> <span><strong>What we use it for:</strong> to treat you safely and to run the clinic. We do not sell it.</span></li>
        </ul>

        <form method="POST" action="{{ route('privacy.agree') }}">
            @csrf
            @include('partials.privacy-check')
            <button type="submit" class="btn btn-primary btn-block">Agree and continue</button>
        </form>

        <form method="POST" action="{{ route('logout') }}">
            @csrf
            <button type="submit" class="btn btn-secondary btn-block">Not now, log out</button>
        </form>
        <p class="auth-help">You can still go to the clinic without agreeing here. The nurse will help you in person.</p>
    </div>
</main>
@endsection
