@extends('layouts.base')

@section('title', 'Your student details')

@section('body')
<main class="auth-form auth-alone">
    <div>
        <h1>Your student details</h1>
        <p class="muted">You are logged in as {{ auth()->user()->email }}. {{ $student ? 'The clinic needs a few more details to keep you safe. Fill in what is missing and check the rest. You only do this once.' : 'The clinic needs these details before you can book a visit.' }}</p>

        <form method="POST" action="{{ route('student.details.store') }}">
            @csrf
            @unless($student)
                <x-input name="student_id" label="Student ID" maxlength="50" hint="Copy it from your school ID. You cannot change it later." autocomplete="off" required autofocus />
                <x-input name="first_name" label="First name" hint="Use the name on your school ID. You cannot change it later." :value="$name['first_name'] ?? null" maxlength="100" autocomplete="given-name" required />
                <x-input name="last_name" label="Last name" :value="$name['last_name'] ?? null" maxlength="100" autocomplete="family-name" required />
                <x-input name="course" label="Course" maxlength="100" placeholder="e.g. Hospitality Management" />
                <x-input name="year_level" label="Year level" maxlength="50" placeholder="e.g. 1st Year" />
                <x-input name="section" label="Section" maxlength="50" placeholder="e.g. A" />
            @endunless
            @include('partials.health-fields')
            @include('partials.contact-fields')
            @unless(auth()->user()->privacy_agreed_at)
                @include('partials.privacy-check')
            @endunless
            <button type="submit" class="btn btn-primary btn-block">Save and continue</button>
        </form>

        <form method="POST" action="{{ route('logout') }}">
            @csrf
            <button type="submit" class="btn btn-secondary btn-block">Log out</button>
        </form>
    </div>
</main>
@endsection
