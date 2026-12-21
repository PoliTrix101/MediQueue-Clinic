@extends('layouts.base')

@section('title', 'Log in')

@section('body')
<div class="auth">
    <div class="auth-side">
        @include('partials.clinic-scene')
        <div class="auth-light"></div>
        <x-brand />
        <div class="auth-text">
            <h2>Your clinic visit, without the wait.</h2>
            <p>Book a visit, see when the nurse is in, and keep your clinic records in one place.</p>
        </div>
    </div>

    <main class="auth-form">
        <div>
            <h1>Log in</h1>
            <p class="muted">Use your MediQueue password here. Students with a school account log in with Google below.</p>

            @if($errors->any())
                <div class="alert alert-bad" role="alert"><x-icon name="alert" /> {{ $errors->first() }}</div>
            @endif

            <form method="POST" action="{{ route('login') }}">
                @csrf
                <div class="field">
                    <label for="email">Email</label>
                    <input type="email" id="email" name="email" class="input" placeholder="yourname@llcc.edu.ph" value="{{ old('email') }}" autocomplete="username" required autofocus>
                </div>
                <div class="field">
                    <label for="password">Password</label>
                    <div class="password-box">
                        <input type="password" id="password" name="password" class="input" autocomplete="current-password" required>
                        <x-show-password for="password" />
                    </div>
                </div>
                <button type="submit" class="btn btn-primary btn-block">Log in</button>
            </form>

            <div class="divider">or</div>
            <a href="{{ route('google.redirect') }}" class="btn btn-secondary btn-block">Continue with Google</a>
            <p class="auth-help">New student? Continue with Google and choose your {{ '@' . config('services.google.student_domain') }} account.</p>

            <p class="auth-help">Are you Admin Staff with no account in LLCC? <button type="button" class="link-btn" data-open="staffHelp">Click here</button></p>
        </div>
    </main>
</div>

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
