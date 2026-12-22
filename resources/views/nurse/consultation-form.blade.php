@extends('layouts.app')

@php($isDone = $appointment->status === 'completed')

@section('title', 'Consultation')
@section('subtitle', 'Record the visit for this student')

@section('content')
<x-back :href="route('nurse.consultations')">Back to consultations</x-back>

<div class="split">
    <section class="card">
        <div class="card-head">
            <h2>Consultation notes</h2>
            <x-status :value="$appointment->status" />
        </div>
        <form action="{{ route('nurse.consultation.complete', $appointment->id) }}" method="POST" class="card-body"
            data-confirm="{{ $isDone ? 'Save changes to this record?' : 'Complete this consultation?' }}"
            data-confirm-text="The notes will be saved to the student's clinic record."
            data-confirm-button="{{ $isDone ? 'Save changes' : 'Complete consultation' }}" data-confirm-safe>
            @csrf
            <div class="form-grid">
                @foreach([
                    ['symptoms', 'Symptoms', 'symptoms', 'What the student is feeling'],
                    ['diagnosis', 'Diagnosis', 'assessment', 'Your assessment'],
                    ['treatment', 'Treatment', 'treatment', 'Treatment or medicine instructions'],
                    ['notes', 'Additional notes', 'notes', 'Follow-up or reminders'],
                ] as [$field, $label, $column, $placeholder])
                    <div class="field">
                        <label for="{{ $field }}">{{ $label }}</label>
                        <textarea id="{{ $field }}" name="{{ $field }}" class="input" placeholder="{{ $placeholder }}">{{ old($field, $clinicRecord->$column ?? '') }}</textarea>
                    </div>
                @endforeach
            </div>
            <div class="form-actions">
                <a href="{{ route('nurse.consultations') }}" class="btn btn-secondary">Back</a>
                <button type="submit" class="btn btn-primary">{{ $isDone ? 'Save changes' : 'Complete consultation' }}</button>
            </div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head">
            <x-person :name="$appointment->first_name . ' ' . $appointment->last_name" :note="'ID: ' . ($appointment->student_number ?? '—')" />
        </div>
        <dl class="card-body details details-list">
            <x-detail label="Reason for visit" :value="$appointment->reason" />
            <x-detail label="Appointment" :value="\Carbon\Carbon::parse($appointment->appointment_date)->format('F j, Y') . ', ' . \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A')" />
            @if($appointment->position)
                <x-detail label="Position" :value="$appointment->position" />
            @else
                <x-detail label="Course" :value="$appointment->course" />
                <x-detail label="Year level" :value="$appointment->year_level" />
            @endif
            <x-detail label="Contact number" :value="$appointment->contact_number" />
            @unless($appointment->position)
                <x-detail label="Emergency contact" :value="implode(', ', array_filter([$appointment->emergency_name, $appointment->emergency_relationship, $appointment->emergency_contact]))" />
                <x-detail label="Parent / Guardian" :value="implode(', ', array_filter([$appointment->guardian_name, $appointment->guardian_contact]))" />
            @endunless
        </dl>
    </aside>
</div>
@endsection
