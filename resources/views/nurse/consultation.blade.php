@extends('layouts.app')

@section('title', 'Consultations')
@section('subtitle', 'Approved students, and those already in a consultation')

@section('content')
<section class="card">
    <div class="card-head">
        <h2>Ready for consultation</h2>
        <p>{{ $appointments->count() }} {{ Str::plural('appointment', $appointments->count()) }}</p>
    </div>
    @include('nurse.appointment-table', [
        'numbered' => true,
        'emptyTitle' => 'No students waiting',
        'emptyText' => 'There are no approved or ongoing consultations.',
    ])
</section>
@endsection
