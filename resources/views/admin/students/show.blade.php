@extends('layouts.app')

@section('title', 'Student Details')

@section('content')
<x-back :href="route('admin.students.index')">Back to students</x-back>

<section class="card profile-head">
    <x-avatar :name="$student->name" :photo="$student->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $student->name ?: 'Unknown student' }}</h2>
        <p class="muted">ID: {{ $student->student_id ?? '—' }}</p>
    </div>
</section>

<section class="card">
    <div class="card-head"><h2>Student information</h2></div>
    <dl class="card-body details">
        <x-detail label="Course" :value="$student->course" />
        <x-detail label="Year level" :value="$student->year_level" />
        <x-detail label="Section" :value="$student->section" />
        <x-detail label="Contact number" :value="$student->contact_number" />
        <x-detail label="Date of birth" :value="$student->date_of_birth?->format('F j, Y')" />
        <x-detail label="Address" :value="$student->address" />
    </dl>
</section>

<section class="card">
    <div class="card-head"><h2>Correct the name</h2></div>
    <form method="POST" action="{{ route('admin.students.name', $student) }}" class="card-body">
        @csrf
        @method('PUT')
        <div class="form-grid">
            <x-input name="first_name" label="First name" :value="$student->first_name" maxlength="100" autocomplete="off" required />
            <x-input name="last_name" label="Last name" :value="$student->last_name" maxlength="100" autocomplete="off" required />
        </div>
        <p class="hint">Check the school ID first. This name is printed on excuse letters.</p>
        <div class="form-actions"><button type="submit" class="btn btn-primary">Save name</button></div>
    </form>
</section>

@include('partials.contact-details')

<section class="card">
    <div class="card-head"><h2>Account information</h2></div>
    <dl class="card-body details">
        <x-detail label="Account name" :value="$student->user?->name" />
        <x-detail label="Email address" :value="$student->user?->email" />
        <x-detail label="Email status"><x-verified :value="$student->user?->email_verified_at" /></x-detail>
        <x-detail label="Linked user ID" :value="$student->user_id" />
        <x-detail label="Student record ID" :value="$student->id" />
        <x-detail label="Record created" :value="$student->created_at?->format('F j, Y g:i A')" />
        <x-detail label="Last updated" :value="$student->updated_at?->format('F j, Y g:i A')" />
    </dl>
</section>

<div class="alert"><x-icon name="alert" /> <span>Only the name can be changed here. Consultations, the queue and medical assessments are managed by the nurse.</span></div>
@endsection
