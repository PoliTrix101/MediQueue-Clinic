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
            <p class="muted">Use your authorized LLCC account.</p>

            @if($errors->any())
                <div class="alert alert-bad" role="alert"><x-icon name="alert" /> {{ $errors->first() }}</div>
            @endif

            <form method="POST" action="{{ route('login') }}">
                @csrf
                <div class="field">
                    <label for="email">LLCC email</label>
                    <input type="email" id="email" name="email" class="input" placeholder="yourname@llcc.edu.ph" value="{{ old('email') }}" autocomplete="username" required autofocus>
                </div>
                <div class="field">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" class="input" autocomplete="current-password" required>
                </div>
                <button type="submit" class="btn btn-primary btn-block">Log in</button>
            </form>

            <div class="divider">or</div>
            <a href="{{ route('google.redirect') }}" class="btn btn-secondary btn-block">Continue with Google</a>
        </div>
    </main>
</div>
@endsection

@push('scripts')
<script src="{{ asset('js/login.js') }}?v={{ filemtime(public_path('js/login.js')) }}"></script>
@endpush
