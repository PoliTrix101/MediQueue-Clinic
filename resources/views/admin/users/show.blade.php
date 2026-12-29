@extends('layouts.app')

@section('title', 'User Details')

@php
    // What each kind of account can do, for an admin who is not sure.
    $can = [
        'admin' => ['Create accounts for staff and nurses', 'Archive the accounts of people who left', 'Correct the name and ID of a student', 'Change the medicines in the game', 'See how many appointments there are, but no medical records'],
        'nurse' => ['Run the queue and take walk-ins', 'Write and read clinic records', 'Keep count of the medicine in storage', 'Set their schedule'],
        'staff' => ['Book clinic visits', 'See their own medical history'],
    ][$user->role] ?? ['Book clinic visits', 'See their own medical history', 'Print their own excuse letters'];
    $page = match (true) {
        $user->role === 'nurse' => [route('admin.nurses.show', $user), 'Open nurse details'],
        $user->role === 'user' && $user->student !== null => [route('admin.students.show', $user->student), 'Open student details'],
        default => null,
    };
@endphp

@section('content')
<x-back :href="route('admin.users.index')">Back to users</x-back>
@include('partials.temporary-password')
<x-archived :user="$user" />

<section class="card profile-head">
    <x-avatar :name="$user->name ?? ''" class="avatar-lg" />
    <div>
        <h2>{{ $user->name ?? 'Unknown user' }}</h2>
        <p class="muted">{{ $user->email }}</p>
    </div>
    <x-role :value="$user->role" />
    @if($page)
        <a href="{{ $page[0] }}" class="btn btn-secondary">{{ $page[1] }}</a>
    @endif
</section>

<div @class(['split' => ! $user->isArchived()])>
    <div class="stack">
        @if($user->role === 'staff')
            <section class="card">
                <div class="card-head"><h2>Staff information</h2></div>
                <dl class="card-body details">
                    <x-detail label="Staff ID" :value="$user->student?->student_id" />
                    <x-detail label="Position" :value="$user->student?->position" />
                    <x-detail label="Contact number" :value="$user->student?->contact_number" />
                </dl>
            </section>
        @endif

        <section class="card">
            <div class="card-head"><h2>Account</h2></div>
            <dl class="card-body details">
                <x-detail label="Logs in with"><x-login-way :user="$user" /></x-detail>
                <x-detail label="Email status"><x-verified :value="$user->email_verified_at" /></x-detail>
                <x-detail label="Registered" :value="$user->created_at?->format('F j, Y g:i A')" />
                @if(in_array($user->role, ['user', 'staff'], true))
                    <x-detail label="Privacy notice" :value="$user->privacy_agreed_at ? 'Agreed on ' . $user->privacy_agreed_at->format('F j, Y') : 'Not agreed yet'" />
                @endif
                <x-detail label="Last updated" :value="$user->updated_at?->format('F j, Y g:i A')" />
                <x-detail label="User number" :value="$user->id" />
            </dl>
        </section>
    </div>

    @unless($user->isArchived())
    <div class="stack">
        @if($user->role === 'staff')
            <x-password-reset :user="$user" owner="staff" />
        @endif

        <section class="card">
            <div class="card-head"><h2>What this account can do</h2></div>
            <ul class="card-body ticks">
                @foreach($can as $thing)
                    <li><x-icon name="check" /> {{ $thing }}</li>
                @endforeach
            </ul>
        </section>

        <x-archive-account :user="$user" />
    </div>
    @endunless
</div>
@endsection
