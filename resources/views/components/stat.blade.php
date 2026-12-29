{{-- One big number. With href, the whole card is a link. --}}
@props(['label', 'value', 'icon', 'note' => null, 'href' => null])
<div class="card stat">
    <div>
        <dt>@if($href)<a href="{{ $href }}">{{ $label }}</a>@else{{ $label }}@endif</dt>
        <dd>{{ $value }}@if($note)<small>{{ $note }}</small>@endif</dd>
    </div>
    <x-icon :name="$icon" />
</div>
