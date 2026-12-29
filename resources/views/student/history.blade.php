@extends('layouts.app')

@section('title', 'Medical History')
@section('subtitle', 'Your past consultations and treatments')

@section('content')
@php($missing = collect(\App\Models\Student::HEALTH)->keys()->contains(fn ($column) => blank($student->$column)))
<section class="card health-card" aria-labelledby="healthTitle">
    <div>
        <h2 id="healthTitle">My health information</h2>
        <p>The nurse checks this before giving you medicine.</p>
    </div>
    <dl>
        @foreach(\App\Models\Student::HEALTH as $column => $label)
            <div>
                <dt>{{ $label }}</dt>
                <dd @class(['is-missing' => blank($student->$column)])>{{ filled($student->$column) ? $student->$column : 'Not written yet' }}</dd>
            </div>
        @endforeach
    </dl>
    <a href="{{ route('student.profile') }}#allergies" @class(['btn btn-sm', $missing ? 'btn-primary' : 'btn-secondary'])><x-icon name="pen" /> {{ $missing ? 'Add' : 'Edit' }}</a>
</section>

<section class="log" aria-labelledby="recordsTitle">
    <div class="card-head">
        <h2 id="recordsTitle">My medical records</h2>
        <p>{{ $records->count() }} {{ Str::plural('visit', $records->count()) }}</p>
    </div>

    @forelse($records->groupBy(fn ($record) => $record->visit_date->toDateString()) as $sameDay)
        <div class="log-day">
            <x-log-date :date="$sameDay[0]->visit_date" />
            <ul class="log-visits">
                @foreach($sameDay as $record)
                    @php($kind = $record->appointment?->walk_in ? 'Walk-in visit' : $record->appointment?->service?->name)
                    <li class="visit visit-record">
                        <time>{{ $record->startedAt()?->format('g:i A') ?? '—' }}</time>
                        <div class="visit-text">
                            <h3>{{ Str::limit($record->symptoms ?: ($kind ?? 'Clinic consultation'), 160) }}</h3>
                            @if(mb_strlen((string) $record->symptoms) > 160)
                                <button type="button" class="link-btn small" data-reason="{{ $record->symptoms }}" data-reason-title="What you told the nurse">Read all</button>
                            @endif
                            @if($kind && $record->symptoms)<p>{{ $kind }}</p>@endif
                        </div>
                        <x-visit-type :value="$record->visit_type" />
                        @if($notes = $record->notesForPatient())
                            <dl>
                                @foreach($notes as $column => $note)
                                    <div @class(['is-medicine' => $column === 'medicine_given'])>
                                        <dt>@if($column === 'medicine_given')<x-icon name="pill" /> @endif{{ $note['label'] }}</dt>
                                        <dd>{{ $note['text'] }}</dd>
                                    </div>
                                @endforeach
                            </dl>
                        @endif
                    </li>
                @endforeach
            </ul>
        </div>
    @empty
        <x-empty title="No medical records yet">
            <p>What the nurse writes down will show up here after your first visit.</p>
        </x-empty>
    @endforelse
</section>

@include('partials.text-dialog')
@endsection
