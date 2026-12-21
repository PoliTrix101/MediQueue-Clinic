@extends('layouts.app')

@section('title', 'Student Profile')

@section('content')
<x-back :href="route('nurse.students')">Back to students</x-back>

<section class="card profile-head">
    <x-avatar :name="$student->name" :photo="$student->profile_photo" class="avatar-lg" />
    <div>
        <h2>{{ $student->name }}</h2>
        <p class="muted">ID: {{ $student->student_id }}</p>
    </div>
</section>

<section class="card">
    <div class="card-head"><h2>Student information</h2></div>
    <dl class="card-body details">
        <x-detail label="Course" :value="$student->course" />
        <x-detail label="Year level" :value="$student->year_level" />
        <x-detail label="Contact number" :value="$student->contact_number" />
        <x-detail label="Email" :value="$student->user?->email" />
        <x-detail label="Date of birth" :value="$student->date_of_birth?->format('F j, Y')" />
        <x-detail label="Address" :value="$student->address" />
    </dl>
</section>
@endsection
