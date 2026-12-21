{{-- Same as x-input, for longer text. --}}
@props(['name', 'label', 'value' => null, 'placeholder' => null, 'maxlength' => 2000])
<div {{ $attributes->class('field') }}>
    <label for="{{ $name }}">{{ $label }}</label>
    <textarea id="{{ $name }}" name="{{ $name }}" class="input" maxlength="{{ $maxlength }}" placeholder="{{ $placeholder }}" @error($name) aria-invalid="true" aria-describedby="{{ $name }}-error" @enderror>{{ old($name, $value) }}</textarea>
    @error($name)<p class="field-error" id="{{ $name }}-error">{{ $message }}</p>@enderror
</div>
