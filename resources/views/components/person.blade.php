{{-- Avatar, name and one line under it. Used in every table. With href, the name is a link. --}}
@props(['name', 'note' => null, 'photo' => null, 'href' => null])
<div {{ $attributes->class('person') }}>
    <x-avatar :name="$name" :photo="$photo" />
    <div>
        <strong>@if($href)<a href="{{ $href }}">{{ trim($name) ?: 'Unknown' }}</a>@else{{ trim($name) ?: 'Unknown' }}@endif</strong>
        @if($note)<small>{{ $note }}</small>@endif
    </div>
</div>
