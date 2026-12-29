{{-- The course and year lists, and section if asked for, to put inside a filter form. --}}
@props(['section' => false, 'year' => true])
@php($lists = [
    'course' => ['Course', 'All courses', \App\Models\Student::choicesFor('course')],
] + ($year ? ['year' => ['Year level', 'All years', \App\Models\Student::choicesFor('year_level')]] : []) + ($section ? ['section' => ['Section', 'All sections', \App\Models\Student::choicesFor('section')]] : []))
@foreach($lists as $name => [$label, $all, $choices])
    <div class="field">
        <label for="{{ $name }}">{{ $label }}</label>
        <select id="{{ $name }}" name="{{ $name }}" class="input">
            <option value="">{{ $all }}</option>
            @foreach($choices as $choice)
                <option value="{{ $choice }}" @selected(mb_strtolower($choice) === mb_strtolower((string) request($name)))>{{ $choice }}</option>
            @endforeach
            @if($choices->isEmpty())
                <option disabled>No student has filled this in yet</option>
            @endif
        </select>
    </div>
@endforeach
