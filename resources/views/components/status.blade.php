{{-- The only place that decides the wording and colour of an appointment status. --}}
@props(['value'])
@php
    [$label, $tone] = [
        'pending' => ['Pending', 'warn'],
        'waiting' => ['Waiting', 'warn'],
        'approved' => ['Approved', 'info'],
        'called' => ['Called', 'info'],
        'in_consultation' => ['In consultation', 'info'],
        'on_hold' => ['On hold', 'warn'],
        'completed' => ['Completed', 'ok'],
        'cancelled' => ['Cancelled', 'bad'],
        'no_show' => ['No-show', 'bad'],
        'not_closed' => ['Not closed yet', 'none'],
    ][$value] ?? [ucfirst(str_replace('_', ' ', $value ?: 'Unknown')), 'none'];
@endphp
<span class="badge badge-{{ $tone }}">{{ $label }}</span>
