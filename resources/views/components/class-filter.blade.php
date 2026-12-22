{{-- Course and year lists that filter every page of an admin list, not only the rows on screen. --}}
@props(['action', 'filtered'])
@php($lists = [
    'course' => ['Course', 'All courses', \App\Models\Student::choicesFor('course')],
    'year' => ['Year level', 'All years', \App\Models\Student::choicesFor('year_level')],
])
<form method="GET" action="{{ $action }}">
    @foreach($lists as $name => [$label, $all, $choices])
        <div class="field">
            <label for="{{ $name }}">{{ $label }}</label>
            <select id="{{ $name }}" name="{{ $name }}" class="input">
                <option value="">{{ $all }}</option>
                @foreach($choices as $choice)
                    <option value="{{ $choice }}" @selected(mb_strtolower($choice) === mb_strtolower((string) request($name)))>{{ $choice }}</option>
                @endforeach
            </select>
        </div>
    @endforeach
    <button type="submit" class="btn btn-primary">Filter</button>
    @if($filtered)
        <a href="{{ $action }}" class="btn btn-secondary">Clear</a>
    @endif
</form>
