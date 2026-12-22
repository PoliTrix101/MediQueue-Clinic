@extends('layouts.app')

@section('title', 'Students')
@section('subtitle', 'Student information registered in MediQueue')

@section('content')
<div class="toolbar">
    <x-filter table="#listTable" label="Filter students on this page" />
    <x-class-filter :action="route('admin.students.index')" :filtered="$filtered" />
</div>

<section class="card">
    <div class="card-head">
        <h2>Registered students</h2>
        <p>{{ $students->total() }} {{ $filtered ? 'found' : 'total' }}</p>
    </div>

    @if($students->isEmpty())
        <x-empty :icon="$filtered ? 'search' : 'student'" :title="$filtered ? 'No students found' : 'Nothing here yet'">
            <p>{{ $filtered ? 'No student matches this course and year.' : 'There are no registered students.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table" id="listTable">
                <thead>
                    <tr><th>Student</th><th>Student ID</th><th>Course</th><th>Year level</th><th>Contact</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($students as $student)
                        <tr>
                            <td><x-person :name="$student->name" :note="$student->user?->email" :photo="$student->profile_photo" /></td>
                            <td class="num">{{ $student->student_id ?: '—' }}</td>
                            <td>{{ $student->course ?: '—' }}</td>
                            <td>{{ $student->year_level ?: '—' }}</td>
                            <td class="num">{{ $student->contact_number ?: '—' }}</td>
                            <td><a href="{{ route('admin.students.show', $student) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        <x-empty icon="search" title="No matches on this page" data-filter-empty hidden><p>Try a different word.</p></x-empty>
        {{ $students->links('partials.pagination') }}
    @endif
</section>
@endsection
