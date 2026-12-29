{{-- Boxes for the allergies and health conditions of somebody. $person is null for a new student.
     $flag: red when there is something to know, for the visit form. --}}
@props(['person' => null, 'required' => false, 'flag' => false])
@foreach([
    'allergies' => 'e.g. Penicillin, peanuts',
    'health_conditions' => 'e.g. Asthma, heart condition, epilepsy',
] as $column => $example)
    <div class="field">
        <label for="{{ $column }}">{{ \App\Models\Student::HEALTH[$column] }}@if($required) <span class="required" aria-hidden="true">*</span>@endif</label>
        <textarea id="{{ $column }}" name="{{ $column }}" @class(['input input-short', 'input-risk' => $flag && isset($person?->healthRisks()[$column])]) maxlength="500" placeholder="{{ $example }}" autocomplete="off"
            @required($required) @error($column) aria-invalid="true" aria-describedby="{{ $column }}-error" @enderror>{{ old($column, $person?->$column) }}</textarea>
        @error($column)<p class="field-error" id="{{ $column }}-error">{{ $message }}</p>@enderror
        {{-- What the box had when the page opened, see Student::changedHealth --}}
        <input type="hidden" name="health_shown[{{ $column }}]" value="{{ old("health_shown.$column", $person?->$column) }}">
    </div>
@endforeach
