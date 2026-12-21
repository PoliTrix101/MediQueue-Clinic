@extends('layouts.app')

@section('title', 'Medical History')
@section('subtitle', 'Your past consultations and treatments')

@section('content')
<section class="card">
    <div class="card-head">
        <h2>My medical records</h2>
        <p>{{ $records->count() }} {{ Str::plural('visit', $records->count()) }}</p>
    </div>

    @forelse($records as $record)
        <article class="record">
            <div class="record-head">
                <h3>{{ $record->visit_date->format('F j, Y') }}</h3>
                <span class="muted">{{ $record->appointment?->service?->name ?? 'Clinic consultation' }}</span>
            </div>
            <dl class="details">
                @foreach(['Symptoms' => $record->symptoms, 'Diagnosis' => $record->assessment, 'Treatment' => $record->treatment, 'Notes' => $record->notes] as $label => $value)
                    @if($value)<x-detail :label="$label" :value="$value" />@endif
                @endforeach
            </dl>
        </article>
    @empty
        <x-empty title="No medical records yet">
            <p>Your consultation history will show up here after a clinic visit.</p>
        </x-empty>
    @endforelse
</section>
@endsection
