{{-- Label, text box, hint and error in one line: <x-input name="course" label="Course" /> --}}
@props(['name', 'label', 'value' => null, 'type' => 'text', 'hint' => null])
@php($describedBy = trim(($hint ? "$name-hint " : '') . ($errors->has($name) ? "$name-error" : '')))
<div class="field">
    <label for="{{ $name }}">{{ $label }}@if($attributes->has('required')) <span class="required" aria-hidden="true">*</span>@endif</label>
    @if($type === 'password')<div class="password-box">@endif
    <input type="{{ $type }}" id="{{ $name }}" value="{{ old($name, $value) }}" @unless($attributes->has('readonly')) name="{{ $name }}" @endunless
        @if($describedBy) aria-describedby="{{ $describedBy }}" @endif @error($name) aria-invalid="true" @enderror {{ $attributes->class('input') }}>
    @if($type === 'password')<x-show-password :for="$name" :label="$label" /></div>@endif
    @if($hint)<p class="hint" id="{{ $name }}-hint">{{ $hint }}</p>@endif
    @error($name)<p class="field-error" id="{{ $name }}-error">{{ $message }}</p>@enderror
</div>
