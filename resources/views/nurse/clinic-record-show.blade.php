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
                @if($record->visit_type)
                    <x-detail label="Type of visit" :value="ucfirst($record->visit_type)" />
                    <x-detail label="Time in" :value="$record->time_in ? \Carbon\Carbon::parse($record->time_in)->format('g:i A') : null" />
                    <x-detail label="Time out" :value="$record->time_out ? \Carbon\Carbon::parse($record->time_out)->format('g:i A') : null" />
                @endif
                @foreach($record->noteDetails() as $label => $value)
                    <x-detail :label="$label" :value="$value" />
                @endforeach
                <x-detail label="Recorded" :value="$record->created_at?->format('F j, Y g:i A')" />
                <x-detail label="Recorded by" :value="$record->nurse?->name" />
            </dl>
        </section>

        @if($record->visit_type)
            <section class="card">
                <div class="card-head"><h2>{{ $record->visit_type === 'injury' ? 'General observations' : 'Vital signs' }}</h2></div>
                <dl class="card-body details">
                    @foreach($record->visitDetails() as $label => $value)
                        <x-detail :label="$label" :value="$value" />
                    @endforeach
                </dl>
            </section>
        @endif

        @if($record->appointment)
            <section class="card">
                <div class="card-head">
                    <h2>{{ $record->appointment->walk_in ? 'Walk-in visit' : 'Appointment' }}</h2>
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

        @if($record->corrections->isNotEmpty())
            <section class="card">
                <div class="card-head"><h2>Changes to this record</h2></div>
                @foreach($record->corrections as $correction)
                    <div class="card-body">
                        <p><strong>{{ $correction->user?->name ?? 'Unknown nurse' }}</strong> <span class="muted">{{ $correction->created_at->format('F j, Y g:i A') }}</span></p>
                        <dl class="details details-list">
                            @foreach($correction->details as $item)
                                <x-detail :label="$item['label']" :value="'From “' . ($item['from'] ?? 'empty') . '” to “' . ($item['to'] ?? 'empty') . '”'" />
                            @endforeach
                        </dl>
                    </div>
                @endforeach
            </section>
        @endif
    </div>

    <aside class="card">
        <div class="card-head">
            <x-person :name="$record->student->name ?? 'Unknown student'" :note="'ID: ' . ($record->student->student_id ?? '—')" :photo="$record->student?->profile_photo" />
            @if($record->student && ! $record->student->position)
                <x-class-edit :student="$record->student" />
            @endif
        </div>
        <dl class="card-body details details-list">
            @if($record->student?->position)
                <x-detail label="Position" :value="$record->student?->position" />
            @else
                <x-detail label="Course" :value="$record->student?->course" />
                <x-detail label="Year level" :value="$record->student?->year_level" />
                <x-detail label="Section" :value="$record->student?->section" />
            @endif
            <x-detail label="Contact number" :value="$record->student?->contact_number" />
        </dl>
    </aside>
</div>
@endsection
