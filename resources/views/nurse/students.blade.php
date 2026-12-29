@extends('layouts.app')

@section('title', 'Students and Staff')
@section('subtitle', 'Everyone in MediQueue, and walk-ins without an account')

@php
    $search = request('search');
    $tabs = ['all' => 'All', 'students' => 'Students', 'staff' => 'Staff'];
    $link = fn ($tab, $search = null) => route('nurse.students', array_filter(['group' => $tab === 'all' ? null : $tab, 'search' => $search]));
    $title = ['all' => 'Student and staff list', 'students' => 'Student list', 'staff' => 'Staff list'][$group];
    $people = ['all' => 'students or staff', 'students' => 'students', 'staff' => 'staff'][$group];
@endphp

@section('content')
<nav class="tabs" aria-label="Show students or staff">
    @foreach($tabs as $tab => $label)
        <a href="{{ $link($tab, $search) }}" class="tab" @if($tab === $group) aria-current="page" @endif>{{ $label }} <span>{{ $counts[$tab] }}</span></a>
    @endforeach
</nav>

<form method="GET" action="{{ route('nurse.students') }}" class="toolbar">
    @if($group !== 'all')
        <input type="hidden" name="group" value="{{ $group }}">
    @endif
    <div class="search">
        <x-icon name="search" />
        <input type="search" name="search" class="input" value="{{ $search }}" placeholder="{{ ['all' => 'ID, name, course or position', 'students' => 'ID or name', 'staff' => 'ID, name or position'][$group] }}" aria-label="Search {{ $people }}">
    </div>
    @if($group === 'students')
        <x-class-fields section />
    @endif
    <button type="submit" class="btn btn-primary">Search</button>
    @if($search || $byClass)
        <a href="{{ $link($group) }}" class="btn btn-secondary">Clear</a>
    @endif
</form>

<section class="card">
    <div class="card-head">
        <h2>{{ $title }}</h2>
        <p>{{ $students->count() }} found</p>
    </div>

    @if($students->isEmpty())
        <x-empty icon="users" :title="'No ' . $people . ' found'">
            <p>{{ $byClass ? 'Try another course, year level or section, or clear the filters.' : ($search ? 'No ' . $people . ' match “' . $search . '”.' : 'There are no registered ' . $people . ' yet.') }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th>{{ ['all' => 'Name', 'students' => 'Student', 'staff' => 'Staff'][$group] }}</th>
                        <th>{{ ['all' => 'Course or position', 'students' => 'Course', 'staff' => 'Position'][$group] }}</th>
                        @if($group !== 'staff')
                            <th>Year level</th>
                        @endif
                        @if($group === 'students')
                            <th>Section</th>
                        @endif
                        <th>Contact</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($students as $student)
                        <tr>
                            <td><x-person :name="$student->name" :note="'ID: ' . $student->student_id . ($student->user_id ? '' : ' · No account yet')" :photo="$student->profile_photo" /></td>
                            <td>{{ $student->position ?: $student->course ?: '—' }}</td>
                            @if($group !== 'staff')
                                <td>{{ $student->year_level ?: '—' }}</td>
                            @endif
                            @if($group === 'students')
                                <td>{{ $student->section ?: '—' }}</td>
                            @endif
                            <td class="num">{{ $student->contact_number ?: '—' }}</td>
                            <td><a href="{{ route('nurse.students.show', $student) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</section>
@endsection
