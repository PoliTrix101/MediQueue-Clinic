@extends('layouts.app')

@section('title', 'Check a Letter')
@section('subtitle', 'See if an excuse letter really came from the clinic')

@section('content')
<form method="GET" action="{{ route('nurse.letters') }}" class="toolbar">
    <div class="field letter-number">
        <label for="number">Letter number</label>
        <div class="search">
            <x-icon name="search" />
            <input type="text" id="number" name="number" class="input" value="{{ $typed }}" maxlength="40" placeholder="e.g. {{ now()->year }}-00012" aria-describedby="number-hint" autocomplete="off" required @if(! $visit) autofocus @endif>
        </div>
    </div>
    <button type="submit" class="btn btn-primary">Check</button>
    <p class="hint" id="number-hint">It is at the top right of the letter, below the clinic's name.</p>
</form>

@if($typed === '')
    <section class="card">
        <x-empty icon="paper" title="Is this letter real?">
            <p>Type the letter number from the paper. You will see whose letter it is, and the date and time it must say.</p>
        </x-empty>
    </section>
@elseif(! $isNumber)
    <div class="alert alert-warn" role="alert"><x-icon name="alert" /> <span><strong>Type the whole number.</strong> It has the year and five digits, such as {{ now()->year }}-00012.</span></div>
@elseif(! $visit)
    <div class="alert alert-bad" role="alert">
        <x-icon name="close" />
        <span><strong>No letter has this number.</strong> Check that you typed “{{ $typed }}” the same as on the paper. If it is the same, this letter did not come from MediQueue.</span>
    </div>
@else
    <div class="alert alert-ok" role="status">
        <x-icon name="check" />
        <span><strong>This number is real.</strong> Now compare the paper with the details below, because somebody can copy a real number.</span>
    </div>

    <section class="card">
        <div class="card-head">
            <h2>Letter no. {{ $visit->letterNumber() }}</h2>
            <a href="{{ route('nurse.appointment.letter', [$visit->id, 'check' => 1]) }}" class="btn btn-secondary btn-sm">Open the letter</a>
        </div>
        <div class="card-body stack">
            <dl class="details">
                <x-detail label="Student" :value="$visit->student->name" />
                <x-detail label="Student ID" :value="$visit->student->student_id" />
                <x-detail label="Course and year" :value="collect([$visit->student->course, $visit->student->year_level])->filter()->implode(', ')" />
                <x-detail label="Date of the visit" :value="$start->format('l, F j, Y')" />
                @if($visit->walk_in)
                    <x-detail label="Time of the visit" :value="$start->format('g:i A') . ($end ? ' to ' . $end->format('g:i A') : '')" />
                @else
                    <x-detail label="Booked time" :value="$start->format('g:i A') . ' to ' . $end->format('g:i A')" />
                    @if($seenAt)
                        <x-detail label="Attended to" :value="$seenAt->format('g:i A') . ($seenUntil ? ' to ' . $seenUntil->format('g:i A') : '')" />
                    @endif
                @endif
            </dl>

            @if($oldTimes->isNotEmpty())
                <div class="alert alert-warn">
                    <x-icon name="clock" />
                    <div>
                        <strong>The clinic corrected the times.</strong> A letter printed before that has the old ones:
                        <ul>
                            @foreach($oldTimes as $change)
                                <li>{{ $change['label'] }}: {{ $change['from'] ?? 'nothing' }}, until {{ $change['date']->format('M j, Y, g:i A') }}</li>
                            @endforeach
                        </ul>
                    </div>
                </div>
            @endif

            <div class="letter-tips">
                <h3>What to look at</h3>
                <ul>
                    <li>The name, ID, date and time must be the same as here.</li>
                    <li>Both the Head Nurse and the Dean must have signed it.</li>
                    <li>An older letter can show an old name, course or year level, if it was changed after printing.</li>
                </ul>
            </div>
        </div>
    </section>
@endif
@endsection
