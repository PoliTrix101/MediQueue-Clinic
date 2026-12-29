{{-- Illness or injury, with its icon. Records from before the visit form have no type. --}}
@props(['value'])
@if($value)
    <span @class(['log-type', 'is-injury' => $value === 'injury'])><x-icon :name="$value === 'injury' ? 'bandage' : 'thermometer'" /> {{ ucfirst($value) }}</span>
@endif
