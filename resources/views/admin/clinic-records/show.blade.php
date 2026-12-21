@extends('layouts.app')

@section('title', 'Clinic Record #' . $clinicRecord->id)

@section('content')
<x-back :href="route('admin.clinic-records.index')">Back to clinic records</x-back>

<div class="halves">
    <section class="card">
        <div class="card-head"><h2>Student</h2></div>
        <div class="card-body stack">
            <x-person :name="$clinicRecord->student->name ?? 'Unknown student'" :note="'ID: ' . ($clinicRecord->student->student_id ?? '—')" :photo="$clinicRecord->student?->profile_photo" />
            <dl class="details">
                <x-detail label="Course" :value="$clinicRecord->student?->course" />
                <x-detail label="Year level" :value="$clinicRecord->student?->year_level" />
            </dl>
        </div>
    </section>

    <section class="card">
        <div class="card-head"><h2>Visit</h2></div>
        <dl class="card-body details">
            <x-detail label="Visit date" :value="$clinicRecord->visit_date?->format('F j, Y')" />
            <x-detail label="Created" :value="$clinicRecord->created_at?->format('F j, Y g:i A')" />
            <x-detail label="Last updated" :value="$clinicRecord->updated_at?->format('F j, Y g:i A')" />
        </dl>
    </section>
</div>

@if($clinicRecord->notes || $clinicRecord->remarks)
    <section class="card">
        <div class="card-head"><h2>Notes</h2></div>
        <dl class="card-body details">
            @if($clinicRecord->notes)<x-detail label="Notes" :value="$clinicRecord->notes" />@endif
            @if($clinicRecord->remarks)<x-detail label="Remarks" :value="$clinicRecord->remarks" />@endif
        </dl>
    </section>
@endif

<div class="alert"><x-icon name="alert" /> <span>This record is view only. The nurse manages the patient's clinical information.</span></div>
@endsection
