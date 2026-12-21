@props(['value'])
@php([$label, $tone] = ['admin' => ['Admin', 'badge-info'], 'nurse' => ['Nurse', 'badge-ok']][$value] ?? ['Student', ''])
<span class="badge badge-plain {{ $tone }}">{{ $label }}</span>
