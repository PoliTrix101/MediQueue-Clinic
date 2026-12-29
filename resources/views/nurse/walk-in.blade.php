@extends('layouts.app')

@section('title', 'New Walk-in')
@section('subtitle', 'For somebody who came without booking')

{{-- What a student with an account has not filled in about their class --}}
@php($missing = $student && ! $student->position ? array_values(array_filter(array_keys(\App\Models\Student::CLASS_RULES), fn ($column) => blank($student->$column))) : [])

@section('content')
@if(! $student && ! $isNew)
    <form method="GET" action="{{ route('nurse.walk-in.create') }}" class="toolbar">
        <div class="search">
            <x-icon name="search" />
            <input type="search" name="search" class="input" value="{{ $search }}" maxlength="100" placeholder="Name or ID" aria-label="Search by name or ID" autocomplete="off" autofocus>
        </div>
        <button type="submit" class="btn btn-primary">Search</button>
        <a href="{{ route('nurse.walk-in.create', array_filter(['new' => 1, 'search' => $search])) }}" class="btn btn-secondary">No account</a>
    </form>

    <section class="card">
        <div class="card-head"><h2>Who came in?</h2></div>
        @if($matches === null)
            <x-empty icon="walk" title="Find the student or staff member">
                <p>Search by name or ID. If they have no MediQueue account, choose No account.</p>
            </x-empty>
        @elseif($matches->isEmpty())
            <x-empty icon="users" title="Nobody found">
                <p>Nobody matches “{{ $search }}”. Check the spelling, or add this person without an account.</p>
                <a href="{{ route('nurse.walk-in.create', ['new' => 1, 'search' => $search]) }}" class="btn btn-primary">Add without an account</a>
            </x-empty>
        @else
            <ul class="list">
                @foreach($matches as $match)
                    <li>
                        <x-person :name="$match->name" :note="collect(['ID: ' . $match->student_id, $match->position ?: $match->course, $match->year_level, $match->user_id ? null : 'No account yet', $match->user?->isArchived() ? 'Account in the archive' : null])->filter()->implode(' · ')" :photo="$match->profile_photo" />
                        <a href="{{ route('nurse.walk-in.create', ['student' => $match->id]) }}" class="btn btn-primary btn-sm" aria-label="Choose {{ $match->name }}">Choose</a>
                    </li>
                @endforeach
            </ul>
        @endif
    </section>
@else
    <x-back :href="route('nurse.walk-in.create', array_filter(['search' => $search]))">Choose somebody else</x-back>

    @if($bookedVisit)
        <div class="alert" role="status"><x-icon name="calendar" /> <span><strong>{{ $student->first_name }} has a booked visit today at {{ $bookedVisit->startsAt()->format('g:i A') }}.</strong> If they came for that one, <a href="{{ route('nurse.consultation', $bookedVisit->id) }}">open the booked visit</a> instead.</span></div>
    @endif

    <div @class(['split' => $student])>
        <section class="card">
            <div class="card-head"><h2>{{ $student ? 'Why did they come?' : 'Person without an account' }}</h2></div>
            <form method="POST" action="{{ route('nurse.walk-in.store') }}" class="card-body" data-once>
                @csrf
                <div class="form-grid">
                    @if($student)
                        <input type="hidden" name="student" value="{{ $student->id }}">
                    @else
                        @include('nurse.walk-in-person', ['person' => $typed])
                    @endif
                    <fieldset class="field span-all">
                        <legend>Reason for visit <span class="required" aria-hidden="true">*</span></legend>
                        <div class="choices">
                            @foreach(['illness' => ['Illness', 'Feeling sick'], 'injury' => ['Injury', 'Accident or wound']] as $value => [$label, $note])
                                <label class="choice"><input type="radio" name="visit_type" value="{{ $value }}" required @checked(old('visit_type') === $value)><strong>{{ $label }}</strong><small>{{ $note }}</small></label>
                            @endforeach
                        </div>
                        @error('visit_type')<p class="field-error">{{ $message }}</p>@enderror
                    </fieldset>
                    <div class="span-all"><x-input name="reason" label="What happened? (optional)" maxlength="255" autocomplete="off" placeholder="e.g. Fainted in class" hint="A few words are enough. The details come on the next page." /></div>
                    @if($missing)
                        <p class="hint span-all">This is still missing for {{ $student->first_name }}. Fill it in if they can tell you.</p>
                        <x-class-inputs :only="$missing" />
                    @endif
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn btn-primary">Start consultation</button>
                </div>
            </form>
        </section>

        @if($student)
            <aside class="card">
                <div class="card-head">
                    <x-person :name="$student->name" :note="'ID: ' . $student->student_id" :photo="$student->profile_photo" />
                </div>
                <dl class="card-body details details-list">
                    @if($student->position)
                        <x-detail label="Position" :value="$student->position" />
                    @else
                        <x-detail label="Course" :value="$student->course" />
                        <x-detail label="Year level" :value="$student->year_level" />
                        <x-detail label="Section" :value="$student->section" />
                    @endif
                    <x-detail label="Contact number" :value="$student->contact_number" />
                    @unless($student->position)
                        <x-detail label="Emergency contact" :value="implode(', ', array_filter([$student->emergency_name, $student->emergency_relationship, $student->emergency_contact]))" />
                    @endunless
                    @unless($student->user_id)
                        <x-detail label="Account" value="No account yet" />
                    @endunless
                    @if($student->user?->isArchived())
                        <x-detail label="Account" value="In the archive" />
                    @endif
                </dl>
            </aside>
        @endif
    </div>
@endif
@endsection
