@props(['label', 'value', 'icon', 'note' => null])
<div class="card stat">
    <div>
        <dt>{{ $label }}</dt>
        <dd>{{ $value }}@if($note)<small>{{ $note }}</small>@endif</dd>
    </div>
    <x-icon :name="$icon" />
</div>
