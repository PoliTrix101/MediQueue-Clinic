{{-- Boxes for the course, year level and section of a student. They suggest what other students have,
     so that everyone writes it the same way and the filters find them. $only: the columns to ask for. --}}
@props(['person' => [], 'only' => array_keys(\App\Models\Student::CLASS_RULES)])
@foreach([
    'course' => ['Course', 100, 'e.g. Hospitality Management'],
    'year_level' => ['Year level', 50, 'e.g. 1st Year'],
    'section' => ['Section', 50, 'e.g. A'],
] as $column => [$label, $max, $example])
    @continue(! in_array($column, $only, true))
    <div class="if-student">
        <x-input :name="$column" :label="$label . ' (optional)'" :value="$person[$column] ?? null" :maxlength="$max" :placeholder="$example" :list="$column . '-choices'" autocomplete="off" />
        <datalist id="{{ $column }}-choices">
            @foreach(\App\Models\Student::choicesFor($column) as $choice)
                <option value="{{ $choice }}"></option>
            @endforeach
        </datalist>
    </div>
@endforeach
