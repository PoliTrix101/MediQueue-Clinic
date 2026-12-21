{{-- The eye inside a password box. Put both in <div class="password-box">. "for" is the id of the box. --}}
@props(['for', 'label' => 'password'])
<button type="button" class="password-eye" data-show-password="{{ $for }}" aria-controls="{{ $for }}" aria-pressed="false" aria-label="Show {{ Str::lower($label) }}" title="Show or hide">
    <x-icon name="eye" /><x-icon name="eye-off" />
</button>
