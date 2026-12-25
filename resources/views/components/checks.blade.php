{{-- A group of tick boxes: <x-checks name="skin" label="Skin" :options="['Warm', 'Cold']" :selected="$record?->skin" /> --}}
@props(['name', 'label', 'options', 'selected' => null])
{{-- After an error, no old value means that every box was unticked. --}}
@php($ticked = (array) (session()->hasOldInput() ? old($name, []) : $selected))
<fieldset {{ $attributes->class('field') }}>
    <legend>{{ $label }}</legend>
    <div class="checks">
        @foreach($options as $option)
            <label class="check"><input type="checkbox" name="{{ $name }}[]" value="{{ $option }}" @checked(in_array($option, $ticked, true))> {{ $option }}</label>
        @endforeach
    </div>
    @error($name . '.*')<p class="field-error">{{ $message }}</p>@enderror
</fieldset>
