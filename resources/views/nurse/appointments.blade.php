@extends('layouts.app')

@section('title', 'Appointments')
@section('subtitle', 'Review and manage student appointments')

@section('content')
<form method="GET" action="{{ route('nurse.appointments') }}" class="toolbar">
    <div class="field">
        <label for="status">Status</label>
        <select name="status" id="status" class="input">
            @foreach(['all' => 'All statuses', 'pending' => 'Pending', 'approved' => 'Approved', 'in_consultation' => 'In consultation', 'completed' => 'Completed', 'cancelled' => 'Cancelled', 'no_show' => 'No-show'] as $value => $label)
                <option value="{{ $value }}" @selected(request('status', 'all') === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div class="field">
        <label for="date">Date</label>
        <input type="date" name="date" id="date" class="input" value="{{ request('date') }}">
    </div>
    <button type="submit" class="btn btn-primary">Filter</button>
    @if(request()->hasAny(['status', 'date']))
        <a href="{{ route('nurse.appointments') }}" class="btn btn-secondary">Clear</a>
    @endif
</form>

<section class="card">
    <div class="card-head">
        <h2>All appointments</h2>
        <p>{{ $appointments->count() }} found</p>
    </div>
    @include('nurse.appointment-table', [
        'canManage' => true,
        'numbered' => true,
        'emptyTitle' => 'No appointments found',
        'emptyText' => 'No appointments match these filters.',
    ])
</section>
@endsection
