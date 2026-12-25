@extends('layouts.app')

@section('title', 'Patient Profile')

@section('content')
<x-back :href="route('nurse.students')">Back to students and staff</x-back>

<section class="card profile-head">
    <x-avatar :name="$student->name" :photo="$student->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $student->name }}</h2>
        <p class="muted">ID: {{ $student->student_id }}</p>
    </div>
</section>

<section class="card">
    <div class="card-head"><h2>{{ $student->position ? 'Staff' : 'Student' }} information</h2></div>
    <dl class="card-body details">
        @if($student->position)
            <x-detail label="Position" :value="$student->position" />
        @else
            <x-detail label="Course" :value="$student->course" />
            <x-detail label="Year level" :value="$student->year_level" />
            <x-detail label="Section" :value="$student->section" />
        @endif
        <x-detail label="Contact number" :value="$student->contact_number" />
        <x-detail label="Email" :value="$student->user?->email" />
        <x-detail label="Date of birth" :value="$student->date_of_birth?->format('F j, Y')" />
        <x-detail label="Address" :value="$student->address" />
    </dl>
</section>

@unless($student->position)
    @include('partials.contact-details')
@endunless
@endsection
