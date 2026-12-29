@extends('layouts.app')

@section('title', 'Monthly Report')
@section('subtitle', 'Totals to print for the school')

@section('content')
@php($complaints = $report->complaints())
@php($unsorted = $report->unsorted())
@php($given = $report->given())
<form method="GET" action="{{ route('nurse.report') }}" class="toolbar report-bar">
    <div class="field">
        <label for="month">Month</label>
        <select id="month" name="month" class="input" autocomplete="off">
            @foreach($months as $value => $label)
                <option value="{{ $value }}" @selected($value === $month)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <button type="submit" class="btn btn-secondary">Show</button>
    <button type="button" class="btn btn-primary" onclick="window.print()">Print or save as PDF</button>
</form>

@unless($report->isOver())
    <div class="alert report-bar" role="status"><x-icon name="clock" /> <span><strong>This month is not over yet.</strong> The numbers go up to today. Print it again after the last visit of the month.</span></div>
@endunless

{{-- Totals only: this paper goes to people who may not know who was sick. --}}
<article class="letter report" aria-labelledby="reportTitle">
    <header class="letter-head">
        <img src="{{ asset('images/logo.svg') }}?v={{ filemtime(public_path('images/logo.svg')) }}" alt="" class="brand-mark" width="52" height="52">
        <div>
            <strong>{{ config('clinic.school') }}</strong>
            <span>School Clinic</span>
        </div>
    </header>

    <h2 id="reportTitle" class="report-title">Monthly Clinic Report</h2>
    <p class="report-period">{{ $report->period() }}</p>

    <h3>Visits</h3>
    <dl class="report-totals">
        @foreach($report->totals() as $label => $number)
            <div><dt>{{ $label }}</dt><dd>{{ number_format($number) }}</dd></div>
        @endforeach
    </dl>

    <h3>Common complaints</h3>
    @if($complaints->isEmpty() && $unsorted->isEmpty())
        <p>No finished visits in this month.</p>
    @else
        <table>
            <thead><tr><th scope="col">Complaint</th><th scope="col">Visits</th></tr></thead>
            <tbody>
                @foreach($complaints as $name => $visits)
                    <tr><th scope="row">{{ $name }}</th><td>{{ number_format($visits) }}</td></tr>
                @endforeach
                @if($unsorted->isNotEmpty())
                    <tr><th scope="row">Other</th><td>{{ number_format($unsorted->count()) }}</td></tr>
                @endif
            </tbody>
        </table>
        <p class="report-note">A visit with two complaints, such as fever and cough, is counted in both.</p>
    @endif

    <h3>Medicine and supplies given</h3>
    @if($given->isEmpty())
        <p>Nothing was taken from storage for a visit in this month.</p>
    @else
        <table>
            <thead><tr><th scope="col">Item</th><th scope="col">Given</th><th scope="col">Visits</th></tr></thead>
            <tbody>
                @foreach($given as $item)
                    <tr><th scope="row">{{ $item['name'] }}</th><td>{{ $item['amount'] }}</td><td>{{ number_format($item['visits']) }}</td></tr>
                @endforeach
            </tbody>
        </table>
    @endif
    @if($typed = $report->typedMedicine())
        <p class="report-note">In {{ $typed }} {{ Str::plural('visit', $typed) }}, the nurse wrote other medication that did not come from storage. It is not counted here.</p>
    @endif

    <div class="letter-signatures">
        <div>
            <span class="letter-line">{{ auth()->user()->name }}</span>
            <strong>Prepared by</strong>
            <small>{{ auth()->user()->nurse_position ?: 'Nurse' }}</small>
        </div>
        <div>
            <span class="letter-line"></span>
            <strong>Noted by</strong>
            <small>Write the name and sign above</small>
        </div>
    </div>

    <p class="letter-note">Printed on {{ today()->format('F j, Y') }}. This report has totals only, and no names of students or staff.</p>
</article>

@if($unsorted->isNotEmpty())
    <details class="card report-bar report-unsorted">
        <summary>What is under “Other”? ({{ $unsorted->count() }}, not printed)</summary>
        <ul class="list">
            @foreach($unsorted as $record)
                <li><a href="{{ route('nurse.clinic.records.show', $record->id) }}">{{ Str::limit($record->symptoms ?: 'No complaint written', 120) }}</a><span class="muted nowrap">{{ $record->visit_date->format('F j') }}</span></li>
            @endforeach
        </ul>
    </details>
@endif
@endsection
