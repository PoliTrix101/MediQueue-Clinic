@extends('layouts.base')

@section('title', 'Log in')

@php
    // Only the password form sends its values back, so an error without them came from Google.
    $passwordFailed = $errors->any() && session()->hasOldInput();
    $googleFailed = $errors->any() && ! $passwordFailed;

    // The sky around the clinic follows the time in Lapu-Lapu City, like the clock on the wall.
    $time = now()->format('H:i');
    $sky = match (true) {
        $time >= '07:00' && $time < '16:30' => 'day',
        $time >= '05:00' && $time < '18:30' => 'dusk',
        default => 'night',
    };
    $version = max(array_map('filemtime', glob(public_path('images/clinic/*.webp')))); // of the pictures of the clinic
@endphp

@section('body')
@unless($errors->any())
    @include('partials.intro')
@endunless

<div class="auth">
    <div class="auth-side" data-sky="{{ $sky }}">
        @include('partials.clinic-scene')
        <x-brand />
        <div class="auth-text">
            <p class="auth-tagline">Your clinic visit, without the wait.</p>
            <p>Book a visit, see when the nurse is in, and keep your clinic records in one place.</p>
        </div>
    </div>

    <main class="auth-form login">
        <span class="login-shapes" aria-hidden="true">
            @foreach(['cross', 'heart', 'pill', 'cross', 'heart', 'pill'] as $shape)<x-icon :name="$shape" />@endforeach
        </span>
        <div>
            <h1 tabindex="-1">Log in</h1>
            <p class="muted"><strong>Students:</strong> use your {{ '@' . config('services.google.student_domain') }} account. New here? This also creates your account.</p>

            @if($googleFailed)
                <div class="alert alert-bad" role="alert"><x-icon name="alert" /> {{ $errors->first() }}</div>
            @endif

            <a href="{{ route('google.redirect') }}" class="btn btn-google btn-block"><x-google-logo /> <span>Continue with Google</span></a>

            <div class="divider">or use a MediQueue password</div>

            <form method="POST" action="{{ route('login') }}">
                @csrf
                <div class="field">
                    <label for="email">Email</label>
                    <div class="login-box">
                        <input type="email" id="email" name="email" class="input" placeholder="name@example.com" value="{{ old('email') }}" autocomplete="username" required>
                        <x-icon name="mail" class="login-icon" />
                        <x-icon name="check" class="login-tick" />
                    </div>
                </div>
                {{-- Doctor Bear stands on the password box and says what went wrong. js/login.js opens this and sets his mood. --}}
                <div @class(['login-bear', 'is-open' => $passwordFailed]) data-mood="sad">
                    <p class="login-says" id="loginError" @if($passwordFailed) role="alert" @endif><strong>{{ $passwordFailed ? 'Oops!' : '' }}</strong> <span>{{ $passwordFailed ? $errors->first() : '' }}</span></p>
                    <x-doctor-bear />
                </div>
                <div class="field">
                    <label for="password">Password</label>
                    <div class="login-box password-box">
                        <input type="password" id="password" name="password" class="input" autocomplete="current-password" autocapitalize="none" spellcheck="false" required @if($passwordFailed) autofocus aria-describedby="loginError" @endif>
                        <x-icon name="lock" class="login-icon" />
                        <x-show-password for="password" />
                    </div>
                </div>
                <div class="auth-row">
                    <span class="caps-lock" role="status"></span>
                    <button type="button" class="link-btn" data-open="passwordHelp">Forgot password?</button>
                </div>
                <button type="submit" class="btn btn-primary btn-block login-button"><x-icon name="check" /> <span>Log in</span></button>
            </form>

            <p class="auth-help">Are you Admin Staff with no account in LLCC? <button type="button" class="link-btn" data-open="staffHelp">See how to get one</button><br><a href="{{ route('privacy') }}">Privacy notice</a></p>
        </div>
    </main>
</div>

@include('partials.clinic-inside')

<dialog class="dialog" id="passwordHelp" aria-labelledby="passwordHelpTitle">
    <h2 id="passwordHelpTitle">Forgot your password?</h2>
    <p>Students do not need one. Everyone else can try this:</p>
    <ol class="steps">
        <li><strong>Try Continue with Google</strong><span>It needs no MediQueue password. It works if your email here is a school or Gmail account.</span></li>
        <li><strong>Ask the admin</strong><span>Go to the admin who manages this system. They can give staff a new temporary password.</span></li>
    </ol>
    <div class="form-actions"><button type="button" class="btn btn-primary" data-close>OK, got it</button></div>
</dialog>

<dialog class="dialog" id="staffHelp" aria-labelledby="staffHelpTitle">
    <h2 id="staffHelpTitle">How to get a staff account</h2>
    <p>For admin staff and janitors who have no LLCC account.</p>
    <ol class="steps">
        <li><strong>Go to the admin building</strong><span>Or go to the admin who manages this system.</span></li>
        <li><strong>Bring 1 valid ID</strong><span>It must show that you are LLCC staff.</span></li>
        <li><strong>Wait for your account</strong><span>The admin creates it and gives you a temporary password.</span></li>
    </ol>
    <div class="alert"><x-icon name="alert" /> <span>Log in here with the temporary password. You will then set your own password.</span></div>
    <div class="form-actions"><button type="button" class="btn btn-primary" data-close>OK, got it</button></div>
</dialog>
@endsection

@push('scripts')
<script src="{{ asset('js/login.js') }}?v={{ filemtime(public_path('js/login.js')) }}"></script>
@endpush
