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
    <a href="{{ route('nurse.walk-in.create', ['student' => $student->id]) }}" class="btn btn-secondary btn-sm"><x-icon name="plus" /> New walk-in</a>
</section>

@if($student->user?->isArchived())
    <div class="alert" role="status"><x-icon name="archive" /> <span><strong>The admin archived this account on {{ $student->user->archived_at->format('F j, Y') }}.</strong> {{ $student->first_name }} is not in your list any more, but the clinic records are kept.</span></div>
@endif

@unless($student->user_id)
    <div class="alert" role="status"><x-icon name="user" /> <span><strong>{{ $student->first_name }} has no MediQueue account yet.</strong> These visits connect by themselves when they get an account with this ID and this name, so please make sure that both are right.</span></div>
@endunless

<section class="card">
    <div class="card-head">
        <h2>Health information</h2>
        <x-health-edit :student="$student" />
    </div>
    <dl class="card-body details">
        @foreach(\App\Models\Student::HEALTH as $column => $label)
            <x-detail :label="$label" :value="$student->$column ?? 'Nobody has asked yet'" @class(['is-risk' => isset($student->healthRisks()[$column])]) />
        @endforeach
    </dl>
</section>

<section class="card">
    <div class="card-head">
        <h2>{{ $student->position ? 'Staff' : 'Student' }} information</h2>
        {{-- Without an account, the form below corrects the class too. --}}
        @if(! $student->position && $student->user_id)
            <x-class-edit :student="$student" />
        @endif
    </div>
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

@if(! $student->position && $student->user_id)
    @include('partials.contact-details')
@endif

@unless($student->user_id)
    <section class="card">
        <div class="card-head"><h2>Correct the details</h2></div>
        <form method="POST" action="{{ route('nurse.walk-in.person', $student) }}" class="card-body">
            @csrf
            @method('PUT')
            <div class="form-grid">
                @include('nurse.walk-in-person', ['person' => $student->toArray()])
            </div>
            <div class="form-actions"><button type="submit" class="btn btn-primary">Save details</button></div>
        </form>
    </section>
@endunless
@endsection
