{{-- One label and value inside <dl class="details">. --}}
@props(['label', 'value' => null])
<div {{ $attributes }}>
    <dt>{{ $label }}</dt>
    <dd>@if($slot->isNotEmpty()){!! trim($slot) !!}@else{{ filled($value) ? $value : '—' }}@endif</dd>
</div>
