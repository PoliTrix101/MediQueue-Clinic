@extends('layouts.base')

@section('title', 'Change password')

@section('body')
<main class="auth-form auth-alone">
    <div>
        <h1>{{ $temporary ? 'Set your own password' : 'Change password' }}</h1>
        <p class="muted">{{ $temporary ? 'You logged in with a temporary password. Choose your own to continue.' : 'You will use the new password the next time you log in.' }}</p>

        <form method="POST" action="{{ route('password.update') }}">
            @csrf
            @method('PUT')
            <x-input name="current_password" :label="$temporary ? 'Temporary password' : 'Current password'" type="password" autocomplete="current-password" required autofocus />
            <x-input name="password" label="New password" type="password" hint="At least 8 characters." minlength="8" autocomplete="new-password" required />
            <x-input name="password_confirmation" label="New password again" type="password" minlength="8" autocomplete="new-password" required />
            <button type="submit" class="btn btn-primary btn-block">Save password</button>
        </form>

        @if($temporary)
            <form method="POST" action="{{ route('logout') }}">
                @csrf
                <button type="submit" class="btn btn-secondary btn-block">Log out</button>
            </form>
        @else
            <a href="{{ route(['admin' => 'admin.dashboard', 'nurse' => 'nurse.profile'][auth()->user()->role] ?? 'student.profile') }}" class="btn btn-secondary btn-block">Cancel</a>
        @endif
    </div>
</main>
@endsection
