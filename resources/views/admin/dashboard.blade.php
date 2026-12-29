@extends('layouts.app')

@section('title', 'Dashboard')
@section('subtitle', 'Overview of the MediQueue clinic system')

@section('content')
<dl class="stats">
    <x-stat label="Users" :value="$totalUsers" icon="users" />
    <x-stat label="Students" :value="$totalStudents" icon="student" />
    <x-stat label="Staff" :value="$totalStaff" icon="user" />
    <x-stat label="Nurses" :value="$totalNurses" icon="stethoscope" />
</dl>

<div class="split">
    <section class="card">
        <div class="card-head">
            <h2>Appointments per month</h2>
            <p>{{ now()->year }}</p>
        </div>
        <div class="card-body">
            @php($highest = max(1, ...$monthData))
            <ol class="bars">
                @foreach($monthLabels as $i => $label)
                    <li>
                        <div><b>{{ $monthData[$i] ?: '' }}</b><i style="height: {{ round($monthData[$i] / $highest * 85, 1) }}%"></i></div>
                        <span aria-hidden="true">{{ substr($label, 0, 1) }}</span>
                        <span class="sr-only">{{ $label }}: {{ $monthData[$i] }}</span>
                    </li>
                @endforeach
            </ol>
        </div>
    </section>

    <section class="card">
        <div class="card-head">
            <h2>Appointment status</h2>
            <p>{{ $totalAppointments }} total</p>
        </div>
        <ul class="list">
            <li><x-status value="pending" /> <strong class="num">{{ $pendingAppointments }}</strong></li>
            <li><x-status value="approved" /> <strong class="num">{{ $approvedAppointments }}</strong></li>
            <li><x-status value="in_consultation" /> <strong class="num">{{ $inConsultationAppointments }}</strong></li>
            <li><x-status value="completed" /> <strong class="num">{{ $completedAppointments }}</strong></li>
            <li><x-status value="cancelled" /> <strong class="num">{{ $cancelledAppointments }}</strong></li>
            <li><x-status value="no_show" /> <strong class="num">{{ $noShowAppointments }}</strong></li>
        </ul>
    </section>
</div>

<section class="card">
    <div class="card-head"><h2>Recent appointments</h2></div>
    @if($recentAppointments->isEmpty())
        <x-empty icon="calendar" title="No appointments yet" />
    @else
        <ul class="list">
            @foreach($recentAppointments as $appointment)
                <li>
                    <div><strong>#{{ $appointment->id }}</strong> <span class="muted">{{ $appointment->appointment_date?->format('M d, Y') ?? '—' }}</span></div>
                    <x-status :value="$appointment->shownStatus()" />
                </li>
            @endforeach
        </ul>
    @endif
</section>
@endsection
