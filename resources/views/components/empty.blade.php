{{-- Shown when a list has nothing in it. --}}
@props(['icon' => 'record', 'title'])
<div {{ $attributes->class('empty') }}>
    <x-icon :name="$icon" />
    <h3>{{ $title }}</h3>
    {{ $slot }}
</div>
