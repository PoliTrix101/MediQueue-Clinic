{{-- What is wrong with the schedule, on the nurse's dashboard and on My Schedule. $schedule: see ClinicSchedule::problems. --}}
@php($here = request()->routeIs('nurse.schedule'))
@if(! $schedule['last'])
    <div class="alert alert-bad" role="alert"><x-icon name="calendar" /> <span><strong>Students cannot book right now.</strong> No nurse is in on any coming day. {{ $here ? 'Save your weekly days below.' : '' }} @unless($here)<a href="{{ route('nurse.schedule') }}">Set my weekly days</a>@endunless</span></div>
@elseif($schedule['soon'])
    <div class="alert alert-warn" role="status"><x-icon name="calendar" /> <span><strong>Students can only book until {{ $schedule['last']->format('l, F j') }}.</strong> {{ $here ? 'Save your weekly days, or set more dates in the calendar.' : 'Set your weekly days, or more dates.' }} @unless($here)<a href="{{ route('nurse.schedule') }}">Open My Schedule</a>@endunless</span></div>
@endif

@if($schedule['visits']->isNotEmpty())
    <div class="alert alert-warn" role="status"><x-icon name="clock" /> <span><strong>{{ $schedule['visits']->sum() }} booked {{ $schedule['visits']->sum() === 1 ? 'visit is on a day' : 'visits are on days' }} without a nurse.</strong> Reschedule or cancel {{ $schedule['visits']->sum() === 1 ? 'it' : 'them' }}:
        @foreach($schedule['visits'] as $date => $count)<a href="{{ route('nurse.appointments', ['date' => $date]) }}">{{ \Carbon\Carbon::parse($date)->format('D, M j') }} ({{ $count }})</a>{{ $loop->last ? '' : ', ' }}@endforeach</span></div>
@endif
