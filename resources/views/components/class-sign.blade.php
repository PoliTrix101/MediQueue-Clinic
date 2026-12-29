{{-- The section of a student as a classroom sign, with the year and course under it. Staff get their position. --}}
@props(['student'])
<div {{ $attributes->class('log-class') }}>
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
