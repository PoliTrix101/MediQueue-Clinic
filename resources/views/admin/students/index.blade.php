@extends('layouts.app')

@section('title', 'Students')
@section('subtitle', 'Student information registered in MediQueue')

@php
    $search = request('search');
    $year = Str::lower(trim((string) request('year')));
    $link = fn (?string $tab) => route('admin.students.index', array_filter(['year' => $tab] + request()->only(['search', 'course', 'section'])));
@endphp

@section('content')
<nav class="tabs" aria-label="Year level">
    <a href="{{ $link(null) }}" class="tab" @if($year === '') aria-current="page" @endif>All years <span>{{ $counts->sum() }}</span></a>
    @foreach($years as $choice)
        <a href="{{ $link($choice) }}" class="tab" @if($year === Str::lower($choice)) aria-current="page" @endif>{{ $choice }} <span>{{ $counts[Str::lower($choice)] ?? 0 }}</span></a>
    @endforeach
</nav>

<section class="log" aria-label="Students">
    <form method="GET" action="{{ route('admin.students.index') }}" class="toolbar log-filters">
        @if($year !== '')
            <input type="hidden" name="year" value="{{ request('year') }}">
        @endif
        <div class="field log-search">
            <label for="search">Search</label>
            <div class="search">
                <x-icon name="search" />
                <input type="search" id="search" name="search" class="input" value="{{ $search }}" maxlength="100" placeholder="Name or student ID" autocomplete="off">
            </div>
        </div>
        <x-class-fields section :year="false" />
        <button type="submit" class="btn btn-primary">Show</button>
    </form>

    <x-filter-chips route="admin.students.index" :filters="['search' => $search ? '“' . $search . '”' : null, 'course' => request('course'), 'section' => request('section') ? 'Section ' . request('section') : null, 'year' => request('year')]" :total="$students->total()" noun="student" />
    <x-in-archive :count="$inArchive" :search="$search" />

    @if($students->isEmpty())
        <x-empty icon="student" title="No students found">
            <p>{{ request()->anyFilled(['search', 'course', 'year', 'section']) ? 'No student fits this. Check the spelling, or take a filter off.' : 'Students show up here after their first login.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table table-open">
                <thead>
                    <tr><th>Student</th><th>Student ID</th><th>Class</th><th class="cell-extra">Contact number</th><th><span class="sr-only">Open</span></th></tr>
                </thead>
                <tbody>
                    @foreach($students as $student)
                        <tr>
                            <td><x-person :name="$student->name" :note="$student->user?->email" :photo="$student->profile_photo" :href="route('admin.students.show', $student)" /></td>
                            <td class="num nowrap">{{ $student->student_id ?: '—' }}</td>
                            <td><x-class-sign :student="$student" /></td>
                            <td class="num cell-extra">{{ $student->contact_number ?: '—' }}</td>
                            <td><x-icon name="next" /></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $students->links('partials.pagination') }}
    @endif
</section>
@endsection
