@extends('layouts.app')

@section('title', 'My Appointments')
@section('subtitle', 'Your next visit and the ones before it')

@section('content')
@if($appointment)
    @php
        $message = match (true) {
            $appointment->isOnHold() => 'The nurse has an emergency, please wait. Your visit is not cancelled.',
            $appointment->status === 'in_consultation' => 'It is your turn. The nurse is ready for you.',
            $nurseOut => 'No nurse is available on this day. Please wait for a new schedule from the clinic before you go.',
            $runningLate => 'The clinic is running late, please wait. Your schedule is still saved.',
            $appointment->hasEnded() => $appointment->status === 'approved'
                ? 'Your time is over. Go to the clinic if you still need help, or book a new visit.'
                : 'The nurse did not answer in time. You can book a new visit.',
            $appointment->status === 'approved' => 'The nurse approved your visit. Please arrive on time.',
            default => 'Your request was sent. We will tell you when the nurse approves it.',
        };
        $steps = ['pending' => 'Request sent', 'approved' => 'Approved', 'in_consultation' => 'With the nurse', 'completed' => 'Finished'];
        $reached = array_search($appointment->status, array_keys($steps));
    @endphp
    <section class="ticket" aria-label="Next visit">
        <div class="ticket-main">
            <p>Your next visit</p>
            <h2 class="ticket-date">{{ $appointment->appointment_date->isToday() ? 'Today' : $appointment->appointment_date->format('l, F j') }}<br>{{ $appointment->startsAt()->format('g:i A') }}</h2>
            <p>{{ Str::limit($appointment->reason ?: 'Clinic consultation', 120) }}</p>
            @if($appointment->rescheduled_from)
                <p><strong>Moved by the nurse</strong> from {{ $appointment->rescheduled_from->format('F j, g:i A') }}{{ $appointment->reschedule_reason ? ': ' . $appointment->reschedule_reason : '.' }}</p>
            @endif
            <ol class="ticket-steps" aria-label="Progress of this visit">
                @foreach(array_values($steps) as $i => $step)
                    <li @class(['is-done' => $i <= $reached]) @if($i === $reached) aria-current="step" @endif>{{ $step }}</li>
                @endforeach
            </ol>
            <div class="row"><p role="status"><strong>{{ $message }}</strong></p></div>
            @if($canBook || $appointment->studentCanCancel())
                <div class="row">
                    @if($canBook)<a href="{{ route('student.appointments.create') }}" class="btn btn-sm"><x-icon name="plus" /> Book a new visit</a>@endif
                    @if($appointment->studentCanCancel())<x-cancel-visit :visit="$appointment" />@endif
                </div>
            @endif
        </div>
        <div class="ticket-stub">@include('partials.ticket-number')</div>
    </section>
@else
    <section class="ticket ticket-blank" aria-label="Next visit">
        <div class="ticket-main">
            <p>Your next visit</p>
            <h2 class="ticket-date">Nothing booked yet</h2>
            <p>Not feeling well? Pick a date and time, and the clinic nurse will see your request.</p>
        </div>
        <div class="ticket-stub"><a href="{{ route('student.appointments.create') }}" class="btn"><x-icon name="plus" /> Book a visit</a></div>
    </section>
@endif

<section class="log" aria-labelledby="historyTitle">
    <div class="card-head">
        <h2 id="historyTitle">Visit history</h2>
        <p>{{ $visits->count() }} {{ Str::plural('visit', $visits->count()) }}</p>
    </div>

    @forelse($visits->groupBy(fn ($visit) => $visit->appointment_date->toDateString()) as $sameDay)
        <div class="log-day">
            <x-log-date :date="$sameDay[0]->appointment_date" />
            <ul class="log-visits">
                @foreach($sameDay as $visit)
                    @php($kind = $visit->walk_in ? 'Walk-in visit' : ($visit->service?->name ?? 'Clinic consultation'))
                    <li class="visit">
                        <time datetime="{{ $visit->startsAt()->format('Y-m-d\TH:i') }}">{{ $visit->startsAt()->format('g:i A') }}</time>
                        <div class="visit-text">
                            <h3>{{ Str::limit($visit->reason ?: $kind, 100) }}</h3>
                            @if(mb_strlen((string) $visit->reason) > 100)
                                <button type="button" class="link-btn small" data-reason="{{ $visit->reason }}">Read all</button>
                            @endif
                            @if($visit->reason && ($visit->walk_in || $visit->service))<p>{{ $kind }}</p>@endif
                            @if($visit->rescheduled_from)<p>Moved from {{ $visit->rescheduled_from->format('F j, g:i A') }}</p>@endif
                            @if($visit->rescheduled_from && $visit->reschedule_reason)
                                <p class="visit-note"><strong>Why the nurse moved it:</strong> {{ $visit->reschedule_reason }}</p>
                            @endif
                            @if($visit->cancel_reason)
                                <p class="visit-note"><strong>Why it was cancelled:</strong> {{ $visit->cancel_reason }}</p>
                            @endif
                            @if($visit->isLeftOpen())
                                <p class="visit-note">The nurse has not closed this visit yet.{{ $canBook ? ' If you still need help, you can book a new one.' : '' }}</p>
                            @endif
                        </div>
                        <x-status :value="$visit->isLeftOpen() ? 'not_closed' : $visit->shownStatus()" />
                        <div class="visit-action">@if($visit->studentCanCancel())<x-cancel-visit :visit="$visit" class="btn-danger" />@elseif($visit->status === 'completed' && $getsLetter)<a href="{{ route('student.appointments.letter', $visit->id) }}" class="btn btn-secondary btn-sm"><x-icon name="paper" /> Excuse letter</a>@endif</div>
                    </li>
                @endforeach
            </ul>
        </div>
    @empty
        <x-empty icon="calendar" title="No visits here yet">
            <p>Your visits will show up here after you have been to the clinic.</p>
        </x-empty>
    @endforelse
</section>

@include('partials.text-dialog')
@endsection
