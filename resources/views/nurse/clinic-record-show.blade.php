@extends('layouts.app')

@section('title', 'Clinic Record')
@section('subtitle', 'Visit on ' . ($record->visit_date?->format('F j, Y') ?? 'an unknown date'))

@section('content')
<x-back :href="route('nurse.clinic.records')">Back to clinic records</x-back>

<div class="split">
    <div class="stack">
        <section class="card">
            <div class="card-head"><h2>Medical information</h2></div>
            <dl class="card-body details">
                <x-detail label="Symptoms" :value="$record->symptoms" />
                <x-detail label="Diagnosis" :value="$record->assessment" />
                <x-detail label="Treatment" :value="$record->treatment" />
                <x-detail label="Additional notes" :value="$record->notes" />
                <x-detail label="Recorded" :value="$record->created_at?->format('F j, Y g:i A')" />
            </dl>
        </section>

        @if($record->appointment)
            <section class="card">
                <div class="card-head">
                    <h2>Appointment</h2>
                    <x-status :value="$record->appointment->status" />
                </div>
                <dl class="card-body details">
                    <x-detail label="Date" :value="$record->appointment->appointment_date?->format('F j, Y')" />
                    <x-detail label="Time" :value="$record->appointment->appointment_time ? \Carbon\Carbon::parse($record->appointment->appointment_time)->format('g:i A') : null" />
                    <x-detail label="Reason for visit" :value="$record->appointment->reason" />
                    @if($record->appointment->status === 'completed' && $record->student && ! $record->student->position)
                        <div class="span-all"><a href="{{ route('nurse.appointment.letter', $record->appointment->id) }}" class="btn btn-secondary btn-sm">Excuse letter</a></div>
                    @endif
                </dl>
            </section>
        @endif
    </div>

    <aside class="card">
        <div class="card-head">
            <x-person :name="$record->student->name ?? 'Unknown student'" :note="'ID: ' . ($record->student->student_id ?? '—')" :photo="$record->student?->profile_photo" />
        </div>
        <dl class="card-body details details-list">
            @if($record->student?->position)
                <x-detail label="Position" :value="$record->student?->position" />
            @else
                <x-detail label="Course" :value="$record->student?->course" />
                <x-detail label="Year level" :value="$record->student?->year_level" />
            @endif
            <x-detail label="Contact number" :value="$record->student?->contact_number" />
        </dl>
    </aside>
</div>
@endsection
