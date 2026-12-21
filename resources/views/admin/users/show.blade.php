@extends('layouts.app')

@section('title', 'User Details')

@section('content')
<x-back :href="route('admin.users.index')">Back to users</x-back>

@include('partials.temporary-password')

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
            'staff' => ['Staff', 'Appointment and clinic service requests'],
        ][$user->role] ?? ['Student', 'Appointment and clinic service requests'])
        <x-detail label="Access level" :value="$level" />
        <x-detail label="Main responsibility" :value="$work" />
    </dl>
</section>

@if($user->role === 'staff')
    <section class="card">
        <div class="card-head"><h2>Staff information</h2></div>
        <div class="card-body">
            <dl class="details">
                <x-detail label="Staff ID" :value="$user->student?->student_id" />
                <x-detail label="Position" :value="$user->student?->position" />
                <x-detail label="Contact number" :value="$user->student?->contact_number" />
                <x-detail label="Password"><x-password-state :temporary="$user->must_change_password" /></x-detail>
            </dl>
            <form method="POST" action="{{ route('admin.users.temporary-password', $user) }}" class="form-actions" data-confirm="Create a new temporary password?" data-confirm-text="The password {{ $user->name }} uses now will stop working." data-confirm-button="Create password" data-confirm-safe>
                @csrf
                <button type="submit" class="btn btn-secondary">New temporary password</button>
            </form>
        </div>
    </section>
@endif

<div class="alert"><x-icon name="alert" /> <span>Consultations, the queue and nurse schedules are managed by the nurse.</span></div>
@endsection
