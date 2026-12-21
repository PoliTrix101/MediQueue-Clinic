@extends('layouts.app')

@section('title', 'Nurse Schedule')
@section('subtitle', 'See when a nurse is at the clinic')

@section('content')
<div class="split">
    <section class="card">
        <div class="card-head"><h2>Scheduled dates</h2></div>
        @if($schedules->isEmpty())
            <x-empty icon="calendar" title="No schedule yet"><p>The clinic nurse has not posted a schedule.</p></x-empty>
        @else
            <ul class="list">
                @foreach($schedules as $schedule)
                    @php($date = \Carbon\Carbon::parse($schedule->schedule_date))
                    <li>
                        <div>
                            <strong>{{ $date->format('l, F j, Y') }}</strong><br>
                            <span class="muted small">{{ $schedule->nurse_name }}</span>
                        </div>
                        <x-availability :value="$schedule->status" />
                    </li>
                @endforeach
            </ul>
        @endif
    </section>

    <section class="card">
        <div class="card-head"><h2>Right now</h2></div>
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
@endsection
