{{-- Nurse availability: in, out or busy. --}}
@props(['value'])
@php
    [$label, $tone] = [
        'in' => ['In – available', 'ok'],
        'busy' => ['Busy – with a student', 'warn'],
        'out' => ['Out – unavailable', 'bad'],
    ][$value] ?? ['Unknown', 'none'];
@endphp
<span class="badge badge-{{ $tone }}">{{ $label }}</span>
