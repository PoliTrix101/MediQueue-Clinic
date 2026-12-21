@extends('layouts.app')

@section('title', 'Queue')
@section('subtitle', "Today's and upcoming appointments")

@section('content')
<dl class="stats">
    <x-stat label="Total" :value="$appointments->count()" icon="calendar" />
    <x-stat label="Needs approval" :value="$appointments->where('status', 'pending')->count()" icon="clock" />
    <x-stat label="Approved" :value="$appointments->where('status', 'approved')->count()" icon="ticket" />
    <x-stat label="Completed" :value="$appointments->where('status', 'completed')->count()" icon="check" />
</dl>

<section class="card">
    <div class="card-head">
        <h2>Appointment queue</h2>
        <p>{{ now()->format('F j, Y') }}</p>
    </div>
    @include('nurse.appointment-table', [
        'numbered' => true,
        'emptyTitle' => 'The queue is empty',
        'emptyText' => 'There are no upcoming appointments.',
    ])
</section>
@endsection
