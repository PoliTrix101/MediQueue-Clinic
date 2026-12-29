@extends('layouts.app')

@section('title', 'Dashboard')
@section('subtitle', 'Overview of the MediQueue clinic system')

@section('content')
@if($backupProblem)
    <div class="alert alert-bad" role="alert"><x-icon name="alert" /> <span><strong>Check the backups.</strong> {{ $backupProblem }}</span></div>
@endif

<dl class="stats">
    <x-stat label="Users" :value="number_format($totalUsers)" icon="users" :href="route('admin.users.index')" />
    <x-stat label="Students" :value="number_format($totalStudents)" icon="student" :href="route('admin.students.index')" />
    <x-stat label="Staff" :value="number_format($totalStaff)" icon="user" :href="route('admin.users.index', ['role' => 'staff'])" />
    <x-stat label="Nurses" :value="number_format($totalNurses)" icon="stethoscope" :href="route('admin.nurses.index')" />
</dl>

{{-- The year is for all three graphs under it --}}
<div class="section-head">
    <div>
        <h2>Clinic appointments</h2>
        <p>{{ number_format($totalVisits) }} in {{ $year }}, cancelled ones included</p>
    </div>
    @if(count($years) > 1)
        <nav class="tabs" aria-label="Year">
            @foreach($years as $choice)
                <a href="{{ route('admin.dashboard', ['year' => $choice]) }}" class="tab" @if($choice === $year) aria-current="page" @endif>{{ $choice }}</a>
            @endforeach
        </nav>
    @endif
</div>

@if($totalVisits === 0)
    <section class="card"><x-empty icon="chart" title="No appointments in {{ $year }}"><p>The graphs show up here after the first booking or walk-in.</p></x-empty></section>
@else
    <section class="card">
        <div class="card-head"><h3>Appointments per month</h3></div>
        <x-graph-columns class="card-body" :columns="$months" :series="['Booked', 'Walk-in']" name="Month" unit="appointment" />
    </section>

    <div class="halves halves-even">
        <section class="card">
            <div class="card-head"><h3>What happened to them</h3></div>
            <x-graph-bars class="card-body" :rows="$statuses" name="Status" unit="appointment" />
        </section>
        <section class="card">
            <div class="card-head"><h3>Busiest days of the week</h3></div>
            <x-graph-bars class="card-body" :rows="$weekdays" name="Day" unit="appointment" />
        </section>
    </div>
@endif

<div class="section-head"><h2>Right now</h2></div>

<div class="halves">
    <section class="card">
        <div class="card-head"><h3>Students in each course</h3></div>
        @if($courses)
            <x-graph-bars class="card-body lying-long" :rows="$courses" name="Course" unit="student" />
        @else
            <x-empty icon="student" title="No students yet" />
        @endif
    </section>

    <section class="card">
        <div class="card-head"><h3>Newest appointments</h3></div>
        @if($recentAppointments->isEmpty())
            <x-empty icon="calendar" title="No appointments yet" />
        @else
            <ul class="list">
                @foreach($recentAppointments as $appointment)
                    <li>
                        <div><strong>#{{ $appointment->id }}</strong> <span class="muted">{{ $appointment->appointment_date?->format('D, M j, Y') ?? '—' }}</span></div>
                        <x-status :value="$appointment->shownStatus()" />
                    </li>
                @endforeach
            </ul>
        @endif
    </section>
</div>

@if($backups)
    {{-- No link to the file: it has the medical records, which the admin may not see. --}}
    <section class="card">
        <div class="card-head">
            <div>
                <h3>Database backups</h3>
                <p>
                    @if($last = $backups->first())
                        Last one: {{ $last['made_at']->isToday() ? 'today' : $last['made_at']->format('F j, Y') }} at {{ $last['made_at']->format('g:i A') }}. {{ $backups->count() }} kept on this computer.
                    @else
                        There is no backup yet.
                    @endif
                    {{ config('backup.copy_to') ? 'A locked copy also goes to a second place.' : 'There is no copy outside this computer yet.' }}
                </p>
            </div>
            <form method="POST" action="{{ route('admin.backup.store') }}" data-once>
                @csrf
                <button type="submit" class="btn btn-secondary btn-sm">Back up now</button>
            </form>
        </div>
    </section>
@endif
@endsection
