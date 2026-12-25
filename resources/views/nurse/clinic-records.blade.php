@extends('layouts.app')

@section('title', 'Clinic Records')
@section('subtitle', 'Past visits and treatments')

@section('content')
<form action="{{ route('nurse.clinic.records') }}" method="GET" class="toolbar">
    <div class="search">
        <x-icon name="search" />
        <input type="search" name="search" value="{{ $search ?? '' }}" class="input" placeholder="Student name or ID" aria-label="Search by student name or ID">
    </div>
    <button type="submit" class="btn btn-primary">Search</button>
    @if(!empty($search))
        <a href="{{ route('nurse.clinic.records') }}" class="btn btn-secondary">Clear</a>
    @endif
</form>

<section class="card">
    <div class="card-head">
        <h2>Visit records</h2>
        <p>{{ $records->total() }} found</p>
    </div>

    @if($records->isEmpty())
        <x-empty title="No clinic records found">
            <p>{{ empty($search) ? 'Completed consultations will show up here.' : 'No records match “' . $search . '”.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Student</th><th>Date</th><th>Type</th><th>Complaint</th><th>Assessment</th><th>Treatment</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($records as $record)
                        <tr>
                            <td><x-person :name="$record->student->name ?? 'Unknown student'" :note="'ID: ' . ($record->student->student_id ?? '—')" :photo="$record->student?->profile_photo" /></td>
                            <td class="nowrap">{{ $record->created_at?->format('M d, Y') ?? '—' }}</td>
                            <td>{{ $record->visit_type ? ucfirst($record->visit_type) : '—' }}</td>
                            <td class="cell-text">{{ Str::limit($record->symptoms ?: '—', 40) }}</td>
                            <td class="cell-text">{{ $record->assessment ?: '—' }}</td>
                            <td class="cell-text">{{ Str::limit($record->treatment ?: '—', 40) }}</td>
                            <td><a href="{{ route('nurse.clinic.records.show', $record->id) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $records->links('partials.pagination') }}
    @endif
</section>
@endsection
