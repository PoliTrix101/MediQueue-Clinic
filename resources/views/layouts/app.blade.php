{{--
    Shared page frame for students, nurses and admins.
    Sections: title, subtitle (optional), content.
--}}
@extends('layouts.base')

@php
    $user = auth()->user();
    $photo = in_array($user->role, ['admin', 'nurse'], true) ? $user->profile_photo : $user->student?->profile_photo;
    $roleName = ['admin' => 'Administrator', 'nurse' => $user->nurse_position ?: 'Nurse', 'staff' => $user->student?->position ?: 'Staff'][$user->role] ?? 'Student';
    // Students and staff have the bell and the chatbot, but not before they changed a temporary password.
    $isPatient = in_array($user->role, ['user', 'staff'], true) && $user->student && ! $user->must_change_password;
    $hasBell = $isPatient || ($user->role === 'nurse' && ! $user->must_change_password);
    $profileRoute = ['admin' => 'admin.dashboard', 'nurse' => 'nurse.profile'][$user->role] ?? 'student.profile';
@endphp

@section('body')
    <a href="#content" class="skip-link">Skip to content</a>

    @include('partials.sidebar', ['role' => $user->role])
    <div class="scrim" hidden></div>

    <main class="main">
        <header class="topbar">
            <button type="button" class="menu-toggle" aria-label="Menu" aria-controls="sidebar" aria-expanded="false">
                <x-icon name="menu" />
            </button>

            <div class="topbar-title">
                <h1>@yield('title')</h1>
                @hasSection('subtitle')
                    <p>@yield('subtitle')</p>
                @endif
            </div>

            @if($hasBell)
                <x-bell :user="$user" />
            @endif

            <a href="{{ route($profileRoute) }}" class="user-chip">
                <x-avatar :name="$user->name" :photo="$photo" />
                <div>
                    <strong>{{ $user->name }}</strong>
                    <small>{{ $roleName }}</small>
                </div>
            </a>
        </header>

        <div class="content" id="content">
            @if(session('success'))
                <div class="alert alert-ok" role="status"><x-icon name="check" /> {{ session('success') }}</div>
            @endif

            @if(session('error'))
                <div class="alert alert-bad" role="alert"><x-icon name="alert" /> {{ session('error') }}</div>
            @endif

            {{-- Who still waits after an emergency. Not while the nurse writes notes: the link would leave them. --}}
            @if($user->role === 'nurse' && ! request()->routeIs('nurse.consultation'))
                @foreach(\App\Models\Appointment::onHold()->with('student')->oldest('held_at')->get() as $held)
                    <div class="alert alert-warn" role="status">
                        <x-icon name="clock" />
                        <span><strong>{{ $held->student?->name ?? 'A student' }} is on hold</strong> since {{ $held->held_at->format('g:i A') }}. <a href="{{ route('nurse.consultation', $held->id) }}">Continue the visit</a></span>
                    </div>
                @endforeach
            @endif

            @if($errors->any())
                <div class="alert alert-bad" role="alert">
                    <x-icon name="alert" />
                    <div>
                        <strong>Please check the following:</strong>
                        <ul>
                            @foreach($errors->all() as $error)
                                <li>{{ $error }}</li>
                            @endforeach
                        </ul>
                    </div>
                </div>
            @endif

            @yield('content')
        </div>
    </main>

    @if($isPatient)
        <x-chatbot :student="$user->student" />
    @endif
@endsection
