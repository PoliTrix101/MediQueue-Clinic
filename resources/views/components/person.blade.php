{{-- Avatar, name and one line under it. Used in every table. --}}
@props(['name', 'note' => null, 'photo' => null])
<div {{ $attributes->class('person') }}>
    <x-avatar :name="$name" :photo="$photo" />
    <div>
        <strong>{{ trim($name) ?: 'Unknown' }}</strong>
        @if($note)<small>{{ $note }}</small>@endif
    </div>
</div>
