@extends('layouts.app')

@section('title', 'User Details')

@section('content')
<x-back :href="route('admin.users.index')">Back to users</x-back>

<section class="card profile-head">
    <x-avatar :name="$user->name ?? ''" class="avatar-lg" />
    <div>
        <h2>{{ $user->name ?? 'Unknown user' }}</h2>
        <p class="muted">{{ $user->email }}</p>
    </div>
    <x-role :value="$user->role" />
</section>

<section class="card">
    <div class="card-head"><h2>Account information</h2></div>
    <dl class="card-body details">
        <x-detail label="User ID" :value="$user->id" />
        <x-detail label="Email status"><x-verified :value="$user->email_verified_at" /></x-detail>
        <x-detail label="Registered" :value="$user->created_at?->format('F j, Y g:i A')" />
        <x-detail label="Last updated" :value="$user->updated_at?->format('F j, Y g:i A')" />
    </dl>
</section>

<section class="card">
    <div class="card-head"><h2>Role and access</h2></div>
    <dl class="card-body details">
        @php([$level, $work] = [
            'admin' => ['System administrator', 'System and user management'],
            'nurse' => ['Clinic nurse', 'Clinic operations and student healthcare'],
        ][$user->role] ?? ['Student', 'Appointment and clinic service requests'])
        <x-detail label="Access level" :value="$level" />
        <x-detail label="Main responsibility" :value="$work" />
    </dl>
</section>

<div class="alert"><x-icon name="alert" /> <span>This page is view only. Consultations, the queue and nurse schedules are managed by the nurse.</span></div>
@endsection
