{{-- The only place that decides the wording and colour of stock and expiry labels. --}}
@props(['value'])
@php
    [$label, $tone] = [
        'in_stock' => ['In stock', 'ok'],
        'low' => ['Low stock', 'warn'],
        'out' => ['Out of stock', 'bad'],
        'expiring' => ['Expires soon', 'warn'],
        'expired' => ['Expired', 'bad'],
    ][$value];
@endphp
<span class="badge badge-{{ $tone }}">{{ $label }}</span>
