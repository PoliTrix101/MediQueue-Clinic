@extends('layouts.app')

@section('title', 'Clinic Records')
@section('subtitle', 'The clinic logbook: who came, from which class, and what was done')

@php
    $page = route('nurse.clinic.records');
    $tabs = ['all' => 'All visits', 'illness' => 'Illness', 'injury' => 'Injury'];
    $periods = collect(['today' => 'Today', 'week' => 'This week'])->union($months);

    // What the list is filtered by now. Each one can be taken off by itself.
    $filters = collect([
        'search' => request('search') ? '“' . request('search') . '”' : null,
        'course' => request('course'),
        'year' => request('year'),
        'section' => request('section') ? 'Section ' . request('section') : null,
        'when' => $periods[request('when')] ?? null,
    ])->filter();
    $link = fn (array $change) => route('nurse.clinic.records', array_filter($change + request()->only(['search', 'course', 'year', 'section', 'when', 'type'])));
@endphp

@section('content')
<div>
    <nav class="log-tabs" aria-label="Type of visit">
        @foreach($tabs as $tab => $label)
            <a href="{{ $link(['type' => $tab === 'all' ? null : $tab]) }}" @if($tab === $type) aria-current="page" @endif>{{ $label }} <span>{{ $counts[$tab] }}</span></a>
        @endforeach
    </nav>

    <section class="log" aria-label="Visit records">
        <form action="{{ $page }}" method="GET" class="toolbar log-filters">
            @if($type !== 'all')
                <input type="hidden" name="type" value="{{ $type }}">
            @endif
            <div class="field log-search">
                <label for="search">Student</label>
                <div class="search">
                    <x-icon name="search" />
                    <input type="search" id="search" name="search" value="{{ request('search') }}" class="input" placeholder="Name or ID">
                </div>
            </div>
            <x-class-fields section />
            <div class="field">
                <label for="when">Date</label>
                <select id="when" name="when" class="input">
                    <option value="">Any date</option>
                    @foreach($periods as $value => $label)
                        <option value="{{ $value }}" @selected($value === request('when'))>{{ $label }}</option>
                    @endforeach
                </select>
            </div>
            <button type="submit" class="btn btn-primary">Show</button>
        </form>

        @if($filters->isNotEmpty())
            <div class="log-chips">
                <span>{{ $records->total() }} {{ Str::plural('visit', $records->total()) }} for</span>
                @foreach($filters as $name => $label)
                    <a href="{{ $link([$name => null]) }}" class="chip" aria-label="Remove the filter {{ $label }}">{{ $label }} <x-icon name="close" /></a>
                @endforeach
                <a href="{{ $link($filters->map(fn () => null)->all()) }}">Clear all</a>
            </div>
        @endif

        @forelse($records->groupBy(fn ($record) => $record->visit_date->toDateString()) as $visits)
            @php($date = $visits[0]->visit_date)
            <section class="log-day">
                <h2 class="log-date">
                    <strong>{{ $date->format('j') }}</strong>
                    <span>{{ $date->format('F Y') }}</span>
                    <small>{{ $date->isToday() ? 'Today' : ($date->isYesterday() ? 'Yesterday' : $date->format('l')) }}</small>
                </h2>
                <ul class="log-visits">
                    @foreach($visits as $record)
                        @php($student = $record->student)
                        <li class="log-visit">
                            <div class="person">
                                <x-avatar :name="$student->name ?? ''" :photo="$student?->profile_photo" />
                                <div>
                                    <a href="{{ route('nurse.clinic.records.show', $record->id) }}">{{ $student->name ?? 'Unknown student' }}</a>
                                    <small>{{ $student->student_id ?? 'No ID' }}</small>
                                </div>
                            </div>

                            <div class="log-class">
                                @if($student?->position)
                                    <span class="section-sign"><span>Staff</span> <b>{{ $student->position }}</b></span>
                                @else
                                    @if($student?->section)
                                        <span class="section-sign"><span>Section</span> <b>{{ $student->section }}</b></span>
                                    @else
                                        <span class="section-sign is-missing">No section yet</span>
                                    @endif
                                    <small>{{ collect([$student?->year_level, $student?->course])->filter()->implode(' · ') ?: 'No course or year yet' }}</small>
                                @endif
                            </div>

                            <div class="log-notes">
                                <h3>{{ $record->symptoms ?: 'No complaint written' }}</h3>
                                <dl>
                                    <div><dt>Assessment</dt><dd>{{ $record->assessment ?: '—' }}</dd></div>
                                    <div><dt>Treatment</dt><dd>{{ $record->treatment ?: '—' }}</dd></div>
                                </dl>
                            </div>

                            <div class="log-when">
                                @if($record->visit_type)
                                    <span @class(['log-type', 'is-injury' => $record->visit_type === 'injury'])><x-icon :name="$record->visit_type === 'injury' ? 'bandage' : 'thermometer'" /> {{ ucfirst($record->visit_type) }}</span>
                                @endif
                                @if($record->time_in)
                                    <time>{{ \Carbon\Carbon::parse($record->time_in)->format('g:i A') }}</time>
                                @endif
                            </div>
                            <x-icon name="next" class="log-open" />
                        </li>
                    @endforeach
                </ul>
            </section>
        @empty
            <x-empty title="No clinic records found">
                @if($filters->isNotEmpty() || $type !== 'all')
                    <p>No visit fits all of these filters. Take one off, or start again.</p>
                    <a href="{{ $page }}" class="btn btn-secondary">Show all visits</a>
                @else
                    <p>Completed consultations will show up here.</p>
                @endif
            </x-empty>
        @endforelse

        {{ $records->links('partials.pagination') }}
    </section>
</div>
@endsection
