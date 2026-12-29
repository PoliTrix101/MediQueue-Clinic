@extends('layouts.app')

@section('title', 'Dashboard')
@section('subtitle', 'Hello, ' . ($student->first_name ?: 'student') . '. Here is your clinic overview.')

@section('content')
@if($appointment?->isOnHold())
    <div class="alert alert-warn" role="status"><x-icon name="clock" /> <span><strong>The nurse has an emergency, please wait.</strong> Your visit is on hold and not cancelled. The nurse will continue with you after it.</span></div>
@endif

@if($runningLate)
    <div class="alert" role="status"><x-icon name="clock" /> <span><strong>The clinic is running late, please wait.</strong> Your schedule is still saved.</span></div>
@endif

@if($cancelledVisit)
    <div class="alert alert-bad" role="alert"><x-icon name="alert" /> <span><strong>The nurse cancelled your visit on {{ $cancelledVisit->appointment_date->format('l, F j') }} at {{ $cancelledVisit->startsAt()->format('g:i A') }}.</strong> {{ $cancelledVisit->cancel_reason ? 'Message: ' . $cancelledVisit->cancel_reason : 'Please book another time.' }}</span></div>
@endif

@if($nurseOut)
    <div class="alert alert-bad" role="alert"><x-icon name="alert" /> <span><strong>No nurse is available on {{ $appointment->appointment_date->format('l, F j') }}.</strong> Please wait for a new schedule from the clinic before you go.</span></div>
@endif

{{-- The next visit, drawn like a clinic queue ticket --}}
<section class="ticket" aria-label="Next visit">
    <div class="ticket-main">
        @if($appointment)
            <p>Your next visit</p>
            <h2 class="ticket-date">{{ $appointment->appointment_date->format('l, F j') }}<br>{{ \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A') }}</h2>
            <p>{{ Str::limit($appointment->reason ?: 'Clinic consultation', 120) }}</p>
            @if($appointment->rescheduled_from)
                <p><strong>Rescheduled by the nurse</strong> from {{ $appointment->rescheduled_from->format('F j, g:i A') }}{{ $appointment->reschedule_reason ? ': ' . $appointment->reschedule_reason : '.' }}</p>
            @endif
            <div class="row">
                <x-status :value="$appointment->shownStatus()" />
                <a href="{{ route('student.appointments') }}" class="btn btn-sm">View appointment</a>
            </div>
        @else
            <p>Your next visit</p>
            <h2 class="ticket-date">Nothing booked yet</h2>
            <p>Pick a date and time, and the clinic nurse will see your request.</p>
            <div class="row"><a href="{{ route('student.appointments.create') }}" class="btn"><x-icon name="plus" /> Book appointment</a></div>
        @endif
    </div>
    <div class="ticket-stub">
        @if($queue)
            <span>Your queue number</span>
            <strong>{{ $queue->queue_number }}</strong>
            <span class="small">{{ $appointment->isOnHold() ? 'On hold, please wait' : ($queue->status === 'in_consultation' ? 'It is your turn' : ($peopleAhead ? $peopleAhead . ' ahead of you' : 'You are next')) }}</span>
            @if($currentQueue && $currentQueue->isNot($queue))<span class="small">Now serving {{ $currentQueue->queue_number }}</span>@endif
        @elseif($appointment)
            <span>Queue number</span>
            <strong>—</strong>
            <span class="small">Given once approved</span>
        @else
            <span>Total visits booked</span>
            <strong>{{ $appointments }}</strong>
        @endif
    </div>
</section>

{{-- The way into the horror game for who is logged in: the big sign is only on the login page. Not while the nurse waits for this student. --}}
@if($queue?->status !== 'in_consultation')
    <section class="game-card" aria-labelledby="gameTitle">
        <div>
            <h2 id="gameTitle">Bored waiting in the queue?</h2>
            <p>Play the horror game. A message comes up in it when it is your turn.</p>
            <p class="small"><strong>Enter at your own risk!</strong> It has jumpscares, blood, loud sounds and flashing lights. If you get nightmares, or something here makes you uncomfortable, please do not play this game.</p>
        </div>
        <a href="{{ route('maze') }}" class="btn">Play the horror game</a>
    </section>
@endif

<div class="split">
    <section class="card">
        <div class="card-head"><h2>Quick actions</h2></div>
        <div class="card-body tiles">
            <a href="{{ route('student.appointments.create') }}" class="tile"><x-icon name="plus" /> Book an appointment</a>
            <a href="{{ route('student.appointments') }}" class="tile"><x-icon name="calendar" /> My appointments</a>
            <a href="{{ route('student.history') }}" class="tile"><x-icon name="record" /> Medical history</a>
            <a href="{{ route('student.profile') }}" class="tile"><x-icon name="user" /> My profile</a>
        </div>
    </section>

    <section class="card">
        <div class="card-head">
            <h2>Clinic nurses</h2>
            <a href="{{ route('student.nurse.schedule') }}" class="small">See schedule</a>
        </div>
        @if($nurses->isEmpty())
            <x-empty icon="stethoscope" title="No nurse listed yet" />
        @else
            <ul class="list">
                @foreach($nurses as $nurse)
                    <li>
                        <x-person :name="$nurse->name" :note="$nurse->nurse_position ?: 'School nurse'" :photo="$nurse->profile_photo" />
                        <x-availability :value="$nurse->nurse_status" />
                    </li>
                @endforeach
            </ul>
        @endif
    </section>
</div>

<div class="alert"><x-icon name="clock" /> <span>The clinic is open Monday to Friday. Please arrive on time, and check your appointment status for updates.</span></div>
@endsection
