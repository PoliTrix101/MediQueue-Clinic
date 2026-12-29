@extends('layouts.app')

@section('title', 'Nurse Details')

@section('content')
<x-back :href="route('admin.nurses.index')">Back to nurses</x-back>
@include('partials.temporary-password', ['receiver' => 'nurse'])
<x-archived :user="$nurse" />

<section class="card profile-head">
    <x-avatar :name="$nurse->name ?? ''" :photo="$nurse->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $nurse->name ?? 'Unknown nurse' }}</h2>
        <p class="muted">{{ $nurse->nurse_position ?: 'Nurse' }}</p>
    </div>
    <x-availability :value="$nurse->nurse_status" />
</section>

<div @class(['split' => ! $nurse->isArchived()])>
    <div class="stack">
        <section class="card">
            <div class="card-head"><h2>Account</h2></div>
            <dl class="card-body details">
                <x-detail label="Email address" :value="$nurse->email" />
                <x-detail label="Email status"><x-verified :value="$nurse->email_verified_at" /></x-detail>
                <x-detail label="Registered" :value="$nurse->created_at?->format('F j, Y g:i A')" />
                <x-detail label="Last updated" :value="$nurse->updated_at?->format('F j, Y g:i A')" />
                <x-detail label="User number" :value="$nurse->id" />
            </dl>
        </section>

        @unless($nurse->isArchived())
        <section class="card">
            <div class="card-head"><h2>What this nurse can manage</h2></div>
            <div class="card-body tiles">
                @foreach(['calendar' => 'Appointments', 'ticket' => 'Queue', 'stethoscope' => 'Consultations', 'record' => 'Clinic records', 'users' => 'Student information', 'clock' => 'Nurse schedule', 'user' => 'Own profile'] as $icon => $label)
                    <div class="tile"><x-icon :name="$icon" /> {{ $label }}</div>
                @endforeach
            </div>
        </section>
        @endunless
    </div>

    @unless($nurse->isArchived())
        <div class="stack">
            <x-password-reset :user="$nurse" owner="nurse" />
            <x-archive-account :user="$nurse" />
        </div>
    @endunless
</div>

@unless($nurse->isArchived())
<div class="alert"><x-icon name="alert" /> <span>Here you can create a new temporary password or archive the account. Nurses manage their own profile, schedule and clinic work.</span></div>
@endunless
@endsection
