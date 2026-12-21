@extends('layouts.app')

@section('title', 'Clinic Records')
@section('subtitle', 'View only. Nurses create and manage these records.')

@section('content')
<x-filter table="#listTable" label="Filter records on this page" />

<section class="card">
    <div class="card-head">
        <h2>Visit records</h2>
        <p>{{ $records->total() }} total</p>
    </div>

    @if($records->isEmpty())
        <x-empty icon="record" title="Nothing here yet"><p>There are no clinic records.</p></x-empty>
    @else
        <div class="table-wrap">
            <table class="table" id="listTable">
                <thead>
                    <tr><th>Student</th><th>Record</th><th>Visit date</th><th>Created</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($records as $record)
                        <tr>
                            <td><x-person :name="$record->student->name ?? 'Unknown student'" :note="'ID: ' . ($record->student->student_id ?? '—')" :photo="$record->student?->profile_photo" /></td>
                            <td class="num">#{{ $record->id }}</td>
                            <td class="nowrap">{{ ($record->visit_date ?? $record->created_at)?->format('M d, Y') ?? '—' }}</td>
                            <td class="nowrap">{{ $record->created_at?->format('M d, Y') ?? '—' }}</td>
                            <td><a href="{{ route('admin.clinic-records.show', $record) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        <x-empty icon="search" title="No matches on this page" data-filter-empty hidden><p>Try a different word.</p></x-empty>
        {{ $records->links('partials.pagination') }}
    @endif
</section>
@endsection
