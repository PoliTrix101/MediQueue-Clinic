@extends('layouts.app')

@section('title', 'Nurse Details')

@section('content')
<x-back :href="route('admin.nurses.index')">Back to nurses</x-back>

<section class="card profile-head">
    <x-avatar :name="$nurse->name ?? ''" :photo="$nurse->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $nurse->name ?? 'Unknown nurse' }}</h2>
        <p class="muted">{{ $nurse->email }}</p>
    </div>
    <x-role value="nurse" />
</section>

<section class="card">
    <div class="card-head"><h2>Account information</h2></div>
    <dl class="card-body details">
        <x-detail label="User ID" :value="$nurse->id" />
        <x-detail label="Position" :value="$nurse->nurse_position" />
        <x-detail label="Email status"><x-verified :value="$nurse->email_verified_at" /></x-detail>
        <x-detail label="Registered" :value="$nurse->created_at?->format('F j, Y g:i A')" />
        <x-detail label="Last updated" :value="$nurse->updated_at?->format('F j, Y g:i A')" />
    </dl>
</section>

<section class="card">
    <div class="card-head"><h2>What this nurse can manage</h2></div>
    <div class="card-body tiles">
        @foreach(['calendar' => 'Appointments', 'ticket' => 'Queue', 'stethoscope' => 'Consultations', 'record' => 'Clinic records', 'users' => 'Student information', 'clock' => 'Nurse schedule', 'user' => 'Own profile'] as $icon => $label)
            <div class="tile"><x-icon :name="$icon" /> {{ $label }}</div>
        @endforeach
    </div>
</section>

<div class="alert"><x-icon name="alert" /> <span>This page is view only. Nurses manage their own profile, schedule and clinic work.</span></div>
@endsection
