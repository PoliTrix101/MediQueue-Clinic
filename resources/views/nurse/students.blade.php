@extends('layouts.app')

@section('title', 'Students')
@section('subtitle', 'Registered students and staff')

@section('content')
<form method="GET" action="{{ route('nurse.students') }}" class="toolbar">
    <div class="search">
        <x-icon name="search" />
        <input type="search" name="search" class="input" value="{{ request('search') }}" placeholder="ID, name, course or position" aria-label="Search students">
    </div>
    <button type="submit" class="btn btn-primary">Search</button>
    @if(request('search'))
        <a href="{{ route('nurse.students') }}" class="btn btn-secondary">Clear</a>
    @endif
</form>

<section class="card">
    <div class="card-head">
        <h2>Student and staff list</h2>
        <p>{{ $students->count() }} found</p>
    </div>

    @if($students->isEmpty())
        <x-empty icon="users" title="No students found">
            <p>{{ request('search') ? 'No student matches “' . request('search') . '”.' : 'There are no registered students yet.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Student</th><th>Course or position</th><th>Year level</th><th>Contact</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($students as $student)
                        <tr>
                            <td><x-person :name="$student->name" :note="'ID: ' . $student->student_id" :photo="$student->profile_photo" /></td>
                            <td>{{ $student->position ?: $student->course ?: '—' }}</td>
                            <td>{{ $student->year_level ?: '—' }}</td>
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
